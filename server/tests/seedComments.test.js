import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  TESTING_DISCUSSION_TITLE,
  buildSeededDiscussionComments,
  buildTestingDiscussionComments,
  executeCommentSeed,
  getDeterministicCommentId,
  parseArgs,
} from '../../scripts/seed-comments.js';
import { buildSeedDiscussions } from '../../scripts/seed-discussions.js';
import { Comment } from '../src/models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AUTHOR_ID = '507f1f77bcf86cd799439011';
const TESTING_DISC_ID = '507f1f77bcf86cd799439050';
const UNRELATED_DISC_ID = '507f1f77bcf86cd799439099';

const SAFE_CONFIG = {
  nodeEnv: 'development',
  mongodb: {
    uri: 'mongodb+srv://user:pass@cluster.example.net/community_forum',
    dbName: 'community_forum',
  },
};

const VALID_AUTHOR = {
  _id: AUTHOR_ID,
  fullName: 'Akash Das',
  username: 'akashdas',
  email: 'akash@example.com',
  emailVerified: true,
  isActive: true,
  isDeleted: false,
  role: 'user',
};

const SILENT_LOGGER = { log: () => {}, error: () => {} };

function createFakeStores({ discussions = [], comments = [], author = VALID_AUTHOR } = {}) {
  const discStore = new Map(discussions.map((d) => [String(d._id), { ...d }]));
  const commentStore = new Map(comments.map((c) => [String(c._id), { ...c }]));
  let createCalls = 0;
  let updateCalls = 0;

  const userModel = {
    findOne: () => ({
      select: () => ({ lean: async () => author }),
    }),
  };

  const discussionModel = {
    find: (filter) => ({
      select: () => ({
        lean: async () => {
          const ids = (filter?._id?.$in || []).map(String);
          return [...discStore.values()].filter(
            (d) => ids.includes(String(d._id)) && d.isDeleted === false
          );
        },
      }),
    }),
    findOne: (filter) => ({
      select: () => ({
        lean: async () =>
          [...discStore.values()].find(
            (d) => d.title === filter.title && d.isDeleted === false
          ) || null,
      }),
    }),
    updateOne: async (filter, update) => {
      updateCalls += 1;
      const target = discStore.get(String(filter._id));
      if (!target || target.isDeleted) return { matchedCount: 0 };
      Object.assign(target, update.$set);
      return { matchedCount: 1 };
    },
  };

  const commentModel = {
    find: (filter) => ({
      select: () => ({
        lean: async () => {
          const ids = (filter?._id?.$in || []).map(String);
          return ids
            .map((id) => commentStore.get(id))
            .filter(Boolean)
            .map((c) => ({ _id: c._id }));
        },
      }),
    }),
    countDocuments: async (filter) =>
      [...commentStore.values()].filter((c) => {
        if (String(c.discussion) !== String(filter.discussion)) return false;
        if (c.isDeleted !== filter.isDeleted) return false;
        if ('parentComment' in filter && c.parentComment !== filter.parentComment) {
          return false;
        }
        return true;
      }).length,
    create: async (doc) => {
      createCalls += 1;
      if (commentStore.has(String(doc._id))) {
        const err = new Error('Duplicate key');
        err.code = 11000;
        throw err;
      }
      commentStore.set(String(doc._id), { ...doc });
      return doc;
    },
  };

  return {
    discStore,
    commentStore,
    userModel,
    discussionModel,
    commentModel,
    getCreateCalls: () => createCalls,
    getUpdateCalls: () => updateCalls,
  };
}

describe('Comment seed dataset & Mongoose validation', () => {
  it('generates deterministic unique ObjectIds, valid 1-level replies, and schema-valid records', () => {
    assert.equal(getDeterministicCommentId('abc'), getDeterministicCommentId('abc'));
    assert.notEqual(getDeterministicCommentId('abc'), getDeterministicCommentId('def'));

    const allIds = new Set();
    const testing = buildTestingDiscussionComments({
      discussionId: TESTING_DISC_ID,
      authorId: AUTHOR_ID,
    });
    assert.equal(testing.topLevel.length, 25);
    assert.equal(testing.replies.length, 6);

    const testingTopIds = new Set(testing.topLevel.map((c) => c._id));
    for (const c of [...testing.topLevel, ...testing.replies]) {
      assert.match(c._id, /^[0-9a-f]{24}$/);
      assert.equal(allIds.has(c._id), false);
      allIds.add(c._id);

      const { seedKey: _seedKey, ...schemaDoc } = c;
      assert.equal(new Comment(schemaDoc).validateSync(), undefined);
      if (c.parentComment) {
        assert.equal(testingTopIds.has(c.parentComment), true);
        assert.equal(c.discussion, TESTING_DISC_ID);
      }
    }

    const seededDiscussions = buildSeedDiscussions({ authorId: AUTHOR_ID });
    assert.equal(seededDiscussions.length, 35);

    for (const disc of seededDiscussions) {
      const bundle = buildSeededDiscussionComments({
        discussionSeedKey: disc.seedKey,
        discussionId: disc._id,
        discussionTitle: disc.title,
        category: disc.category,
        authorId: AUTHOR_ID,
      });
      assert.equal(bundle.topLevel.length, 5);
      assert.equal(bundle.replies.length, 2);
      const topIds = new Set(bundle.topLevel.map((c) => c._id));

      for (const c of [...bundle.topLevel, ...bundle.replies]) {
        assert.equal(allIds.has(c._id), false);
        allIds.add(c._id);
        const { seedKey: _seedKey, ...schemaDoc } = c;
        assert.equal(new Comment(schemaDoc).validateSync(), undefined);
        if (c.parentComment) {
          assert.equal(topIds.has(c.parentComment), true);
          assert.equal(c.discussion, disc._id);
        }
      }
    }

    assert.equal(allIds.size, 276);
  });

  it('contains no destructive database operations in scripts/seed-comments.js', () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, '../../scripts/seed-comments.js'),
      'utf8'
    );
    assert.doesNotMatch(source, /\.(deleteMany|deleteOne|dropDatabase|replaceOne)\s*\(/);
    assert.doesNotMatch(source, /\.drop\s*\(/);
  });
});

describe('Comment seed dry-run, idempotency, count & like normalization, and safeguards', () => {
  it('parses CLI flags cleanly and rejects production mode', async () => {
    assert.deepEqual(parseArgs(['--dry-run', '--author=USER@Example.com', '-y']), {
      dryRun: true,
      yes: true,
      help: false,
      authorEmail: 'user@example.com',
    });

    await assert.rejects(
      () =>
        executeCommentSeed({
          authorEmail: VALID_AUTHOR.email,
          config: { ...SAFE_CONFIG, nodeEnv: 'production' },
          runtimeNodeEnv: 'production',
          logger: SILENT_LOGGER,
        }),
      /production/i
    );
  });

  it('dry-run writes nothing and accurately reports counts and likeCount normalization', async () => {
    const oneSeeded = buildSeedDiscussions({ authorId: AUTHOR_ID })[0];
    const fakes = createFakeStores({
      discussions: [
        {
          _id: TESTING_DISC_ID,
          title: TESTING_DISCUSSION_TITLE,
          category: 'Backend',
          commentCount: 2,
          likeCount: 15,
          isDeleted: false,
        },
        {
          _id: oneSeeded._id,
          title: oneSeeded.title,
          category: oneSeeded.category,
          commentCount: 12,
          likeCount: 54,
          isDeleted: false,
        },
      ],
      comments: [
        { _id: '507f1f77bcf86cd799439081', discussion: TESTING_DISC_ID, parentComment: null, isDeleted: false },
        { _id: '507f1f77bcf86cd799439082', discussion: TESTING_DISC_ID, parentComment: '507f1f77bcf86cd799439081', isDeleted: false },
      ],
    });

    let disconnected = false;
    const report = await executeCommentSeed({
      authorEmail: VALID_AUTHOR.email,
      dryRun: true,
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {
        disconnected = true;
      },
      ...fakes,
      logger: SILENT_LOGGER,
    });

    assert.equal(disconnected, true);
    assert.equal(fakes.getCreateCalls(), 0);
    assert.equal(fakes.getUpdateCalls(), 0);
    assert.equal(report.targetedDiscussions, 2);
    assert.equal(report.plannedTopLevel, 30); // 25 + 5
    assert.equal(report.plannedReplies, 8); // 6 + 2

    const testNorm = report.normalizations.find((n) => n.discussionId === TESTING_DISC_ID);
    assert.equal(testNorm.existingActiveTopLevel, 1);
    assert.equal(testNorm.existingActiveReplies, 1);
    assert.equal(testNorm.existingSeededSkipped, 0);
    assert.equal(testNorm.preservedManualCount, 2);
    assert.equal(testNorm.plannedNewTopLevel, 25);
    assert.equal(testNorm.plannedNewReplies, 6);
    assert.equal(testNorm.recalculatedCommentCount, 33); // 2 manual + 25 + 6
    assert.equal(testNorm.previousLikeCount, 15);
    assert.equal(testNorm.normalizedLikeCount, 0);

    assert.deepEqual(report.totals, {
      existingActiveTopLevel: 1,
      existingActiveReplies: 1,
      existingActiveTotal: 2,
      existingSeededSkipped: 0,
      existingManualPreserved: 2,
      plannedNewTopLevel: 30,
      plannedNewReplies: 8,
      expectedFinalTotal: 40,
    });
  });

  it('seeds comments, excludes soft-deleted comments from counts, normalizes only targeted likeCounts, and is idempotent on rerun', async () => {
    const oneSeeded = buildSeedDiscussions({ authorId: AUTHOR_ID })[0];
    const unrelatedDiscussion = {
      _id: UNRELATED_DISC_ID,
      title: 'Unrelated manual discussion',
      category: 'General',
      commentCount: 7,
      likeCount: 19,
      isDeleted: false,
    };

    const fakes = createFakeStores({
      discussions: [
        {
          _id: TESTING_DISC_ID,
          title: TESTING_DISCUSSION_TITLE,
          category: 'Backend',
          commentCount: 99,
          likeCount: 42,
          isDeleted: false,
        },
        {
          _id: oneSeeded._id,
          title: oneSeeded.title,
          category: oneSeeded.category,
          commentCount: 14,
          likeCount: 54,
          isDeleted: false,
        },
        unrelatedDiscussion,
      ],
      comments: [
        { _id: '507f1f77bcf86cd799439081', discussion: TESTING_DISC_ID, parentComment: null, isDeleted: false },
        { _id: '507f1f77bcf86cd799439082', discussion: TESTING_DISC_ID, parentComment: '507f1f77bcf86cd799439081', isDeleted: false },
        // Soft-deleted comment must NOT be counted
        { _id: '507f1f77bcf86cd799439083', discussion: TESTING_DISC_ID, parentComment: null, isDeleted: true },
      ],
    });

    // Run 1
    const run1 = await executeCommentSeed({
      authorEmail: VALID_AUTHOR.email,
      confirm: true,
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {},
      ...fakes,
      logger: SILENT_LOGGER,
    });

    assert.equal(run1.createdTopLevel, 30);
    assert.equal(run1.createdReplies, 8);
    assert.equal(run1.failed, 0);

    // Testing discussion: 2 active manual + 25 seeded top + 6 seeded replies = 33 (soft-deleted excluded!)
    assert.equal(fakes.discStore.get(TESTING_DISC_ID).commentCount, 33);
    assert.equal(fakes.discStore.get(TESTING_DISC_ID).likeCount, 0);
    assert.equal(fakes.discStore.get(oneSeeded._id).commentCount, 7);
    assert.equal(fakes.discStore.get(oneSeeded._id).likeCount, 0);

    // Unrelated discussion MUST be untouched
    assert.equal(fakes.discStore.get(UNRELATED_DISC_ID).commentCount, 7);
    assert.equal(fakes.discStore.get(UNRELATED_DISC_ID).likeCount, 19);

    // Run 2 (idempotent rerun)
    const run2 = await executeCommentSeed({
      authorEmail: VALID_AUTHOR.email,
      confirm: true,
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {},
      ...fakes,
      logger: SILENT_LOGGER,
    });

    assert.equal(run2.createdTopLevel, 0);
    assert.equal(run2.createdReplies, 0);
    assert.equal(run2.skipped, 38);
    assert.equal(fakes.getCreateCalls(), 38);
    assert.equal(fakes.discStore.get(TESTING_DISC_ID).commentCount, 33);
    assert.equal(fakes.discStore.get(TESTING_DISC_ID).likeCount, 0);
  });

  it('aborts cleanly on declined confirmation without writing', async () => {
    const fakes = createFakeStores({
      discussions: [
        {
          _id: TESTING_DISC_ID,
          title: TESTING_DISCUSSION_TITLE,
          category: 'Backend',
          commentCount: 0,
          likeCount: 10,
          isDeleted: false,
        },
      ],
    });

    const report = await executeCommentSeed({
      authorEmail: VALID_AUTHOR.email,
      confirm: false,
      promptFn: async () => 'cancel',
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {},
      ...fakes,
      logger: SILENT_LOGGER,
    });

    assert.equal(report.aborted, true);
    assert.equal(fakes.getCreateCalls(), 0);
    assert.equal(fakes.getUpdateCalls(), 0);
  });
});
