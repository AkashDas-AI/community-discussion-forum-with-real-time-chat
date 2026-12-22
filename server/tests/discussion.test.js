import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Community, Discussion } from '../src/models/index.js';
import {
  createDiscussion,
  deleteDiscussion,
  getDiscussionById,
  listDiscussions,
  serializeDiscussion,
  updateDiscussion,
} from '../src/services/discussion.service.js';
import {
  create as createController,
  list as listController,
} from '../src/controllers/discussion.controller.js';
import {
  createDiscussionSchema,
  discussionIdParamSchema,
  listDiscussionsQuerySchema,
  updateDiscussionSchema,
} from '../src/validators/discussion.validators.js';
import { requireAuth, requireVerifiedEmail } from '../src/middleware/auth.middleware.js';
import { requireCsrf } from '../src/middleware/csrf.middleware.js';

const VALID_ID_1 = '507f1f77bcf86cd799439011';
const VALID_ID_2 = '507f1f77bcf86cd799439012';
const VALID_ID_3 = '507f1f77bcf86cd799439013';

function runMiddleware(mw, req) {
  return new Promise((resolve) => {
    mw(req, {}, (err) => resolve(err || null));
  });
}

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function makeFakeAuthor(overrides = {}) {
  return {
    _id: VALID_ID_1,
    fullName: 'Akash Das',
    username: 'akashdas',
    email: 'akash@example.com',
    pendingEmail: 'pending@example.com',
    passwordHash: '$2a$12$secret',
    role: 'user',
    headline: 'Builder',
    bio: 'Full-stack dev',
    avatarUrl: '',
    isOnline: true,
    lastSeenAt: null,
    isDeleted: false,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...overrides,
  };
}

describe('Discussion Zod 4 validators', () => {
  it('validates and normalizes valid discussion creation payloads', () => {
    const parsed = createDiscussionSchema.parse({
      title: '  How to structure modular Express APIs  ',
      content: 'Let us discuss best practices for structuring routes, controllers, and services cleanly.',
      community: '',
      category: 'Backend',
      tags: ['Express', '  express  ', 'NodeJS'],
    });

    assert.equal(parsed.title, 'How to structure modular Express APIs');
    assert.equal(parsed.community, null);
    assert.equal(parsed.category, 'Backend');
    assert.deepEqual(parsed.tags, ['express', 'nodejs']);
  });

  it('rejects invalid titles, short content, unknown categories, too many tags, and bad ObjectIds', () => {
    assert.equal(
      createDiscussionSchema.safeParse({
        title: 'Short',
        content: 'Too short',
        category: 'Backend',
      }).success,
      false
    );
    assert.equal(
      createDiscussionSchema.safeParse({
        title: 'Valid discussion title here',
        content: 'Valid discussion content with more than twenty characters.',
        category: 'UnknownCategory',
      }).success,
      false
    );
    assert.equal(
      createDiscussionSchema.safeParse({
        title: 'Valid discussion title here',
        content: 'Valid discussion content with more than twenty characters.',
        tags: ['a', 'b', 'c', 'd', 'e', 'f'],
      }).success,
      false
    );
    assert.equal(discussionIdParamSchema.safeParse({ id: 'not-an-objectid' }).success, false);
    assert.equal(discussionIdParamSchema.safeParse({ id: VALID_ID_1 }).success, true);
  });

  it('requires at least one field in updateDiscussionSchema', () => {
    assert.equal(updateDiscussionSchema.safeParse({}).success, false);
    const partial = updateDiscussionSchema.parse({ title: 'Updated valid discussion title' });
    assert.equal(partial.title, 'Updated valid discussion title');
    assert.equal(partial.community, undefined);
  });

  it('validates list query defaults, max limit, sort allowlist, and filter IDs', () => {
    const defaults = listDiscussionsQuerySchema.parse({});
    assert.equal(defaults.page, 1);
    assert.equal(defaults.limit, 10);
    assert.equal(defaults.sort, 'newest');

    assert.equal(listDiscussionsQuerySchema.safeParse({ limit: 100 }).success, false);
    assert.equal(listDiscussionsQuerySchema.safeParse({ sort: 'evil' }).success, false);
    assert.equal(listDiscussionsQuerySchema.safeParse({ community: 'bad-id' }).success, false);

    const parsed = listDiscussionsQuerySchema.parse({
      page: '2',
      limit: '20',
      q: '  socket.io  ',
      community: VALID_ID_2,
      category: 'Real-Time',
      tag: '  WebSockets ',
      sort: 'popular',
    });
    assert.equal(parsed.page, 2);
    assert.equal(parsed.limit, 20);
    assert.equal(parsed.q, 'socket.io');
    assert.equal(parsed.tag, 'websockets');
    assert.equal(parsed.sort, 'popular');
  });
});

describe('Discussion auth, CSRF, and email-verification guards', () => {
  it('blocks unauthenticated access with 401 AUTHENTICATION_REQUIRED', async () => {
    const err = await runMiddleware(requireAuth, { cookies: {} });
    assert.equal(err?.statusCode, 401);
    assert.equal(err?.code, 'AUTHENTICATION_REQUIRED');
  });

  it('blocks unverified accounts from discussion write operations with 403 EMAIL_NOT_VERIFIED', async () => {
    const err = await runMiddleware(requireVerifiedEmail, {
      user: { id: VALID_ID_1, emailVerified: false, role: 'user' },
    });
    assert.equal(err?.statusCode, 403);
    assert.equal(err?.code, 'EMAIL_NOT_VERIFIED');
  });

  it('blocks state-changing discussion requests without valid CSRF token', async () => {
    const err = await runMiddleware(requireCsrf, {
      cookies: {},
      headers: {},
      get: () => undefined,
    });
    assert.equal(err?.statusCode, 403);
    assert.equal(err?.code, 'INVALID_CSRF_TOKEN');
  });
});

describe('Discussion service CRUD, authorization, and privacy', () => {
  it('creates a discussion, verifies community reference, and strips private author fields', async () => {
    const origCommunityFindById = Community.findById;
    const origDiscussionCreate = Discussion.create;

    try {
      Community.findById = () => ({ select: () => ({ lean: async () => ({ _id: VALID_ID_2 }) }) });

      const createdDoc = {
        _id: VALID_ID_3,
        title: 'Designing scalable WebSocket rooms',
        content: 'Sharing our approach for organizing Socket.IO rooms and events cleanly.',
        author: makeFakeAuthor(),
        community: {
          _id: VALID_ID_2,
          name: 'Real-Time Systems',
          slug: 'real-time-systems',
          category: 'Real-Time',
          accentColor: 'from-indigo-600 to-indigo-500',
        },
        category: 'Real-Time',
        tags: ['socketio', 'nodejs'],
        likes: [VALID_ID_1],
        likeCount: 1,
        commentCount: 0,
        editedAt: null,
        createdAt: new Date('2026-12-22T00:00:00.000Z'),
        updatedAt: new Date('2026-12-22T00:00:00.000Z'),
        populate: async function () {
          return this;
        },
      };

      Discussion.create = async () => createdDoc;

      const result = await createDiscussion({
        authorId: VALID_ID_1,
        title: createdDoc.title,
        content: createdDoc.content,
        community: VALID_ID_2,
        category: 'Real-Time',
        tags: ['socketio', 'nodejs'],
      });

      assert.equal(result.id, VALID_ID_3);
      assert.equal(result.author.username, 'akashdas');
      assert.equal(result.author.email, undefined);
      assert.equal(result.author.pendingEmail, undefined);
      assert.equal(result.author.passwordHash, undefined);
      assert.equal(result.community.slug, 'real-time-systems');
      assert.equal(result.isLikedByCurrentUser, true);
      assert.equal(result.likes, undefined);
    } finally {
      Community.findById = origCommunityFindById;
      Discussion.create = origDiscussionCreate;
    }
  });

  it('rejects creation when referenced community does not exist', async () => {
    const origCommunityFindById = Community.findById;
    try {
      Community.findById = () => ({ select: () => ({ lean: async () => null }) });
      await assert.rejects(
        () =>
          createDiscussion({
            authorId: VALID_ID_1,
            title: 'Valid discussion title here',
            content: 'Valid discussion content that exceeds twenty characters.',
            community: VALID_ID_2,
          }),
        (err) => err.statusCode === 404 && err.code === 'COMMUNITY_NOT_FOUND'
      );
    } finally {
      Community.findById = origCommunityFindById;
    }
  });

  it('retrieves a discussion by ID, handles deleted author safely, and returns 404 when missing', async () => {
    const origFindOne = Discussion.findOne;
    try {
      Discussion.findOne = () => ({
        populate: () => ({
          populate: async () => ({
            _id: VALID_ID_3,
            title: 'Discussion from deleted user',
            content: 'This content remains preserved after author account anonymization.',
            author: makeFakeAuthor({ isDeleted: true }),
            community: null,
            category: 'General',
            tags: [],
            likes: [],
            likeCount: 0,
            commentCount: 0,
          }),
        }),
      });

      const found = await getDiscussionById({
        discussionId: VALID_ID_3,
        currentUserId: VALID_ID_1,
      });
      assert.equal(found.author.fullName, 'Deleted User');
      assert.equal(found.author.id, null);

      Discussion.findOne = () => ({
        populate: () => ({
          populate: async () => null,
        }),
      });

      await assert.rejects(
        () => getDiscussionById({ discussionId: VALID_ID_3 }),
        (err) => err.statusCode === 404 && err.code === 'DISCUSSION_NOT_FOUND'
      );
    } finally {
      Discussion.findOne = origFindOne;
    }
  });

  it('builds safe filter, sort, search, and pagination metadata when listing discussions', async () => {
    const origFind = Discussion.find;
    const origCount = Discussion.countDocuments;
    let capturedFilter = null;
    let capturedSort = null;
    let capturedSkip = null;
    let capturedLimit = null;

    try {
      Discussion.find = (filter) => {
        capturedFilter = filter;
        return {
          sort(spec) {
            capturedSort = spec;
            return this;
          },
          skip(n) {
            capturedSkip = n;
            return this;
          },
          limit(n) {
            capturedLimit = n;
            return this;
          },
          populate() {
            return this;
          },
          then(resolve) {
            return resolve([
              {
                _id: VALID_ID_3,
                title: 'Popular MongoDB indexing tips',
                content: 'How compound and text indexes speed up discussion queries.',
                author: makeFakeAuthor(),
                community: null,
                category: 'Database',
                tags: ['mongodb'],
                likes: [],
                likeCount: 42,
                commentCount: 7,
              },
            ]);
          },
        };
      };
      Discussion.countDocuments = async () => 25;

      const result = await listDiscussions({
        page: 2,
        limit: 10,
        q: 'indexing',
        community: VALID_ID_2,
        category: 'Database',
        author: VALID_ID_1,
        tag: 'mongodb',
        sort: 'popular',
        currentUserId: VALID_ID_1,
      });

      assert.deepEqual(capturedFilter, {
        isDeleted: false,
        community: VALID_ID_2,
        category: 'Database',
        author: VALID_ID_1,
        tags: 'mongodb',
        $text: { $search: 'indexing' },
      });
      assert.deepEqual(capturedSort, { likeCount: -1, createdAt: -1, _id: -1 });
      assert.equal(capturedSkip, 10);
      assert.equal(capturedLimit, 10);
      assert.equal(result.items.length, 1);
      assert.deepEqual(result.pagination, {
        page: 2,
        limit: 10,
        totalItems: 25,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: true,
      });
    } finally {
      Discussion.find = origFind;
      Discussion.countDocuments = origCount;
    }
  });

  it('enforces ownership, elevated roles, and atomic soft-delete safety on update and delete', async () => {
    const origFindOne = Discussion.findOne;
    const origFindOneAndUpdate = Discussion.findOneAndUpdate;
    const origCommunityFindById = Community.findById;

    const mockExisting = (authorId = VALID_ID_1) => ({
      select: () => ({
        lean: async () => ({ _id: VALID_ID_3, author: authorId }),
      }),
    });

    const mockUpdateResult = (doc) => ({
      populate() {
        return this;
      },
      lean: async () => doc,
      then(resolve) {
        return resolve(doc);
      },
    });

    let capturedUpdateFilter = null;
    let capturedUpdateDoc = null;

    try {
      // Unauthorized user cannot update or delete
      Discussion.findOne = () => mockExisting(VALID_ID_1);
      await assert.rejects(
        () =>
          updateDiscussion({
            discussionId: VALID_ID_3,
            user: { id: VALID_ID_2, role: 'user' },
            updates: { title: 'Hijacked discussion title' },
          }),
        (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
      );
      await assert.rejects(
        () =>
          deleteDiscussion({
            discussionId: VALID_ID_3,
            user: { id: VALID_ID_2, role: 'user' },
          }),
        (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
      );

      // Author can update own discussion atomically (filter includes isDeleted:false & author)
      Discussion.findOneAndUpdate = (filter, update) => {
        capturedUpdateFilter = filter;
        capturedUpdateDoc = update;
        return mockUpdateResult({
          _id: VALID_ID_3,
          author: makeFakeAuthor(),
          title: update.$set.title,
          content: 'Original discussion content with enough length to pass rules.',
          community: null,
          category: update.$set.category || 'General',
          tags: ['init'],
          likes: [],
          likeCount: 0,
          commentCount: 0,
          editedAt: update.$set.editedAt,
        });
      };

      const updated = await updateDiscussion({
        discussionId: VALID_ID_3,
        user: { id: VALID_ID_1, role: 'user' },
        updates: { title: 'Author updated discussion title', category: 'Backend' },
      });
      assert.deepEqual(capturedUpdateFilter, {
        _id: VALID_ID_3,
        isDeleted: false,
        author: VALID_ID_1,
      });
      assert.ok(capturedUpdateDoc.$set.editedAt instanceof Date);
      assert.equal(updated.title, 'Author updated discussion title');
      assert.equal(updated.category, 'Backend');

      // Moderator can edit another user's discussion (filter omits author restriction)
      await updateDiscussion({
        discussionId: VALID_ID_3,
        user: { id: VALID_ID_2, role: 'moderator' },
        updates: { title: 'Moderator edited discussion title' },
      });
      assert.deepEqual(capturedUpdateFilter, {
        _id: VALID_ID_3,
        isDeleted: false,
      });
      assert.equal(capturedUpdateDoc.$set.title, 'Moderator edited discussion title');

      // Admin can soft-delete another user's discussion atomically
      const deleted = await deleteDiscussion({
        discussionId: VALID_ID_3,
        user: { id: VALID_ID_2, role: 'admin' },
      });
      assert.deepEqual(capturedUpdateDoc, { $set: { isDeleted: true } });
      assert.deepEqual(deleted, { id: VALID_ID_3, deleted: true });

      // Concurrent soft-delete race: findOneAndUpdate returns null -> 404
      Discussion.findOneAndUpdate = () => mockUpdateResult(null);
      await assert.rejects(
        () =>
          updateDiscussion({
            discussionId: VALID_ID_3,
            user: { id: VALID_ID_1, role: 'user' },
            updates: { title: 'Race condition update title' },
          }),
        (err) => err.statusCode === 404 && err.code === 'DISCUSSION_NOT_FOUND'
      );
      await assert.rejects(
        () =>
          deleteDiscussion({
            discussionId: VALID_ID_3,
            user: { id: VALID_ID_1, role: 'user' },
          }),
        (err) => err.statusCode === 404 && err.code === 'DISCUSSION_NOT_FOUND'
      );

      // Missing community on update returns 404
      Community.findById = () => ({ select: () => ({ lean: async () => null }) });
      await assert.rejects(
        () =>
          updateDiscussion({
            discussionId: VALID_ID_3,
            user: { id: VALID_ID_1, role: 'user' },
            updates: { community: VALID_ID_2 },
          }),
        (err) => err.statusCode === 404 && err.code === 'COMMUNITY_NOT_FOUND'
      );
    } finally {
      Discussion.findOne = origFindOne;
      Discussion.findOneAndUpdate = origFindOneAndUpdate;
      Community.findById = origCommunityFindById;
    }
  });

  it('serializeDiscussion safely handles null input', () => {
    assert.equal(serializeDiscussion(null), null);
  });
});

describe('Discussion controller response contracts', () => {
  it('returns 201 on create and 200 with meta.pagination on list', async () => {
    const origCreate = Discussion.create;
    const origFind = Discussion.find;
    const origCount = Discussion.countDocuments;

    try {
      Discussion.create = async () => ({
        _id: VALID_ID_3,
        title: 'Controller test discussion title',
        content: 'Testing controller create response envelope and status code.',
        author: makeFakeAuthor(),
        community: null,
        category: 'General',
        tags: [],
        likes: [],
        likeCount: 0,
        commentCount: 0,
        populate: async function () {
          return this;
        },
      });

      const createRes = createMockRes();
      await createController(
        {
          user: { id: VALID_ID_1 },
          validated: {
            body: {
              title: 'Controller test discussion title',
              content: 'Testing controller create response envelope and status code.',
              community: null,
              category: 'General',
              tags: [],
            },
          },
        },
        createRes,
        (err) => {
          throw err;
        }
      );

      assert.equal(createRes.statusCode, 201);
      assert.equal(createRes.body.success, true);
      assert.equal(createRes.body.data.discussion.id, VALID_ID_3);

      Discussion.find = () => ({
        sort() {
          return this;
        },
        skip() {
          return this;
        },
        limit() {
          return this;
        },
        populate() {
          return this;
        },
        then(resolve) {
          return resolve([]);
        },
      });
      Discussion.countDocuments = async () => 0;

      const listRes = createMockRes();
      await listController(
        {
          user: { id: VALID_ID_1 },
          validated: { query: { page: 1, limit: 10, sort: 'newest' } },
        },
        listRes,
        (err) => {
          throw err;
        }
      );

      assert.equal(listRes.statusCode, 200);
      assert.equal(listRes.body.success, true);
      assert.deepEqual(listRes.body.data.discussions, []);
      assert.equal(listRes.body.meta.pagination.totalItems, 0);
      assert.equal(listRes.body.meta.pagination.totalPages, 0);
    } finally {
      Discussion.create = origCreate;
      Discussion.find = origFind;
      Discussion.countDocuments = origCount;
    }
  });
});
