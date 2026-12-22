import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildSeedDiscussions,
  executeSeed,
  getSeedDatasetSummary,
  parseArgs,
  validateAuthor,
  validateSeedEnvironment,
} from '../../scripts/seed-discussions.js';
import { COMMUNITY_CATEGORIES, Discussion } from '../src/models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VALID_AUTHOR_ID = '507f1f77bcf86cd799439011';

const SAFE_CONFIG = {
  nodeEnv: 'development',
  mongodb: {
    uri: 'mongodb+srv://user:pass@cluster.example.net/community_forum',
    dbName: 'community_forum',
  },
};

const VALID_AUTHOR = {
  _id: VALID_AUTHOR_ID,
  fullName: 'Akash Das',
  username: 'akashdas',
  email: 'akash@example.com',
  emailVerified: true,
  isActive: true,
  isDeleted: false,
  role: 'user',
};

const SILENT_LOGGER = {
  log: () => {},
  error: () => {},
};

function createFakeModels({ author = VALID_AUTHOR, initialDocs = [], createImpl = null } = {}) {
  const store = new Map(initialDocs.map((doc) => [String(doc._id), doc]));
  let createCalls = 0;

  const userModel = {
    findOne: () => ({
      select: () => ({
        lean: async () => author,
      }),
    }),
  };

  const discussionModel = {
    find: (filter) => ({
      select: () => ({
        lean: async () => {
          const ids = filter?._id?.$in || [];
          return ids
            .map((id) => store.get(String(id)))
            .filter(Boolean)
            .map((doc) => ({ _id: doc._id }));
        },
      }),
    }),
    create: async (doc) => {
      createCalls += 1;
      if (createImpl) {
        return createImpl(doc, store);
      }
      store.set(String(doc._id), { ...doc });
      return doc;
    },
  };

  return {
    store,
    userModel,
    discussionModel,
    getCreateCalls: () => createCalls,
  };
}

describe('Discussion seed dataset & Mongoose validation', () => {
  it('provides 35 valid discussions covering all 7 categories with unique deterministic ObjectIds', () => {
    const summary = getSeedDatasetSummary();
    assert.ok(summary.total >= 30 && summary.total <= 40);
    assert.equal(summary.total, 35);

    for (const category of COMMUNITY_CATEGORIES) {
      assert.equal(summary.byCategory[category], 5, `Expected 5 items for ${category}`);
    }

    const records = buildSeedDiscussions({ authorId: VALID_AUTHOR_ID });
    const idSet = new Set();

    for (const record of records) {
      assert.match(record._id, /^[0-9a-f]{24}$/);
      assert.equal(idSet.has(record._id), false, `Duplicate seed _id: ${record._id}`);
      idSet.add(record._id);

      const { seedKey: _seedKey, ...schemaDoc } = record;
      const doc = new Discussion(schemaDoc);
      const validationError = doc.validateSync();
      assert.equal(
        validationError,
        undefined,
        `Validation failed for ${record.seedKey}: ${validationError?.message}`
      );
    }
  });

  it('contains no destructive database operations in scripts/seed-discussions.js', () => {
    const source = fs.readFileSync(
      path.resolve(__dirname, '../../scripts/seed-discussions.js'),
      'utf8'
    );
    assert.doesNotMatch(source, /\.(deleteMany|deleteOne|dropDatabase|replaceOne)\s*\(/);
    assert.doesNotMatch(source, /\.drop\s*\(/);
  });
});

describe('Discussion seed environment & CLI safeguards', () => {
  it('rejects production mode, missing/invalid URI, and unexpected database names', () => {
    assert.throws(
      () => validateSeedEnvironment({ ...SAFE_CONFIG, nodeEnv: 'production' }, 'production'),
      /production/i
    );
    assert.throws(
      () => validateSeedEnvironment(SAFE_CONFIG, 'production'),
      /production/i
    );
    assert.throws(
      () => validateSeedEnvironment({ nodeEnv: 'development', mongodb: { uri: '', dbName: 'community_forum' } }, 'development'),
      /MONGODB_URI/i
    );
    assert.throws(
      () => validateSeedEnvironment({ nodeEnv: 'development', mongodb: { uri: 'https://bad.url', dbName: 'community_forum' } }, 'development'),
      /MONGODB_URI/i
    );
    assert.throws(
      () => validateSeedEnvironment({ nodeEnv: 'development', mongodb: { uri: SAFE_CONFIG.mongodb.uri, dbName: 'other_db' } }, 'development'),
      /unexpected database/i
    );
    assert.throws(
      () => validateSeedEnvironment({ nodeEnv: 'development', mongodb: { uri: SAFE_CONFIG.mongodb.uri, dbName: '' } }, 'development'),
      /could not be determined/i
    );
  });

  it('parses CLI flags cleanly', () => {
    assert.deepEqual(parseArgs(['--dry-run', '--author', 'USER@Example.com', '--yes']), {
      dryRun: true,
      yes: true,
      help: false,
      authorEmail: 'user@example.com',
    });
    assert.throws(() => parseArgs(['--unknown']), /Unknown option/);
  });

  it('disconnects cleanly if connected database name mismatches community_forum', async () => {
    let disconnected = false;
    await assert.rejects(
      () =>
        executeSeed({
          authorEmail: VALID_AUTHOR.email,
          config: SAFE_CONFIG,
          runtimeNodeEnv: 'development',
          connect: async () => ({ name: 'wrong_database' }),
          disconnect: async () => {
            disconnected = true;
          },
          logger: SILENT_LOGGER,
        }),
      /unexpected database/i
    );
    assert.equal(disconnected, true);
  });
});

describe('Discussion seed dry-run, idempotency, author checks, and cleanup', () => {
  it('dry-run previews counts without writing and disconnects cleanly', async () => {
    const fakes = createFakeModels();
    let disconnected = false;

    const report = await executeSeed({
      authorEmail: VALID_AUTHOR.email,
      dryRun: true,
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {
        disconnected = true;
      },
      userModel: fakes.userModel,
      discussionModel: fakes.discussionModel,
      logger: SILENT_LOGGER,
    });

    assert.equal(report.mode, 'dry-run');
    assert.equal(report.created, 0);
    assert.equal(report.skipped, 0);
    assert.equal(fakes.getCreateCalls(), 0);
    assert.equal(disconnected, true);
  });

  it('creates missing seed records, leaves non-seed discussions untouched, and skips duplicates on rerun', async () => {
    const sampleSeed = buildSeedDiscussions({ authorId: VALID_AUTHOR_ID })[0];
    const manualDiscussion = {
      _id: '507f1f77bcf86cd799439099',
      title: sampleSeed.title, // Same title, different _id — must remain untouched!
      content: 'Manually created user discussion that shares a title.',
      author: VALID_AUTHOR_ID,
    };

    const fakes = createFakeModels({ initialDocs: [manualDiscussion] });
    let disconnects = 0;

    // Run 1: creates all 35 seed discussions alongside the manual discussion
    const run1 = await executeSeed({
      authorEmail: VALID_AUTHOR.email,
      confirm: true,
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {
        disconnects += 1;
      },
      userModel: fakes.userModel,
      discussionModel: fakes.discussionModel,
      logger: SILENT_LOGGER,
    });

    assert.equal(run1.created, 35);
    assert.equal(run1.skipped, 0);
    assert.equal(run1.failed, 0);
    assert.equal(fakes.store.size, 36);
    assert.deepEqual(fakes.store.get(manualDiscussion._id), manualDiscussion);

    // Run 2: skips all 35 previously seeded records, creates 0 duplicates
    const run2 = await executeSeed({
      authorEmail: VALID_AUTHOR.email,
      confirm: true,
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {
        disconnects += 1;
      },
      userModel: fakes.userModel,
      discussionModel: fakes.discussionModel,
      logger: SILENT_LOGGER,
    });

    assert.equal(run2.created, 0);
    assert.equal(run2.skipped, 35);
    assert.equal(run2.failed, 0);
    assert.equal(fakes.getCreateCalls(), 35);
    assert.equal(disconnects, 2);
  });

  it('rejects missing, deleted, inactive, or unverified authors and still closes connection', async () => {
    assert.throws(() => validateAuthor(null), /not found/i);
    assert.throws(() => validateAuthor({ ...VALID_AUTHOR, isDeleted: true }), /not found/i);
    assert.throws(() => validateAuthor({ ...VALID_AUTHOR, isActive: false }), /deactivated/i);
    assert.throws(() => validateAuthor({ ...VALID_AUTHOR, emailVerified: false }), /not verified/i);

    let disconnected = false;
    const fakes = createFakeModels({ author: null });
    await assert.rejects(
      () =>
        executeSeed({
          authorEmail: 'missing@example.com',
          config: SAFE_CONFIG,
          runtimeNodeEnv: 'development',
          connect: async () => ({ name: 'community_forum' }),
          disconnect: async () => {
            disconnected = true;
          },
          userModel: fakes.userModel,
          discussionModel: fakes.discussionModel,
          logger: SILENT_LOGGER,
        }),
      /not found/i
    );
    assert.equal(disconnected, true);
  });

  it('aborts cleanly when interactive confirmation is declined and counts partial failures accurately', async () => {
    const fakes = createFakeModels();
    const cancelled = await executeSeed({
      authorEmail: VALID_AUTHOR.email,
      confirm: false,
      promptFn: async () => 'NO',
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {},
      userModel: fakes.userModel,
      discussionModel: fakes.discussionModel,
      logger: SILENT_LOGGER,
    });
    assert.equal(cancelled.aborted, true);
    assert.equal(cancelled.created, 0);
    assert.equal(fakes.getCreateCalls(), 0);

    let idx = 0;
    const partialFakes = createFakeModels({
      createImpl: async (doc, store) => {
        idx += 1;
        if (idx === 1) {
          const dup = new Error('Duplicate key');
          dup.code = 11000;
          throw dup;
        }
        if (idx === 2) {
          throw new Error('Validation failed');
        }
        store.set(String(doc._id), doc);
        return doc;
      },
    });

    const partialReport = await executeSeed({
      authorEmail: VALID_AUTHOR.email,
      confirm: true,
      config: SAFE_CONFIG,
      runtimeNodeEnv: 'development',
      connect: async () => ({ name: 'community_forum' }),
      disconnect: async () => {},
      userModel: partialFakes.userModel,
      discussionModel: partialFakes.discussionModel,
      logger: SILENT_LOGGER,
    });

    assert.equal(partialReport.skipped, 1);
    assert.equal(partialReport.failed, 1);
    assert.equal(partialReport.created, 33);
  });
});
