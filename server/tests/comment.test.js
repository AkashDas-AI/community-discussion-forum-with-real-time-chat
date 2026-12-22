import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Comment, Discussion } from '../src/models/index.js';
import {
  createComment,
  createReply,
  listComments,
  serializeComment,
} from '../src/services/comment.service.js';
import {
  create as createController,
  list as listController,
  reply as replyController,
} from '../src/controllers/comment.controller.js';
import {
  createCommentSchema,
  discussionCommentParamSchema,
  discussionIdParamSchema,
  listCommentsQuerySchema,
} from '../src/validators/comment.validators.js';
import { requireAuth, requireVerifiedEmail } from '../src/middleware/auth.middleware.js';
import { requireCsrf } from '../src/middleware/csrf.middleware.js';

const DISC_ID = '507f1f77bcf86cd799439011';
const OTHER_DISC_ID = '507f1f77bcf86cd799439012';
const COMMENT_ID = '507f1f77bcf86cd799439013';
const REPLY_ID = '507f1f77bcf86cd799439014';
const USER_ID = '507f1f77bcf86cd799439015';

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
    _id: USER_ID,
    fullName: 'Akash Das',
    username: 'akashdas',
    email: 'akash@example.com',
    pendingEmail: 'new@example.com',
    passwordHash: '$2a$12$secret',
    role: 'user',
    headline: 'Builder',
    bio: 'Dev',
    avatarUrl: '',
    isOnline: true,
    lastSeenAt: null,
    isDeleted: false,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...overrides,
  };
}

function mockActiveDiscussion(found = true) {
  return () => ({
    select: () => ({
      lean: async () => (found ? { _id: DISC_ID } : null),
    }),
  });
}

describe('Comment Zod 4 validators', () => {
  it('validates content trimming, length limits, ObjectIds, and list query defaults', () => {
    assert.equal(createCommentSchema.parse({ content: '  Great post!  ' }).content, 'Great post!');
    assert.equal(createCommentSchema.safeParse({ content: '   ' }).success, false);
    assert.equal(createCommentSchema.safeParse({ content: 'a'.repeat(2001) }).success, false);

    assert.equal(discussionIdParamSchema.safeParse({ discussionId: 'bad-id' }).success, false);
    assert.equal(
      discussionCommentParamSchema.safeParse({ discussionId: DISC_ID, commentId: COMMENT_ID }).success,
      true
    );

    const defaults = listCommentsQuerySchema.parse({});
    assert.equal(defaults.page, 1);
    assert.equal(defaults.limit, 20);
    assert.equal(defaults.sort, 'oldest');
    assert.equal(listCommentsQuerySchema.safeParse({ limit: 100 }).success, false);
    assert.equal(listCommentsQuerySchema.safeParse({ sort: 'popular' }).success, false);
  });
});

describe('Comment auth, CSRF, and email-verification guards', () => {
  it('blocks unauthenticated, unverified, and missing-CSRF requests', async () => {
    const authErr = await runMiddleware(requireAuth, { cookies: {} });
    assert.equal(authErr?.statusCode, 401);
    assert.equal(authErr?.code, 'AUTHENTICATION_REQUIRED');

    const verifyErr = await runMiddleware(requireVerifiedEmail, {
      user: { id: USER_ID, emailVerified: false },
    });
    assert.equal(verifyErr?.statusCode, 403);
    assert.equal(verifyErr?.code, 'EMAIL_NOT_VERIFIED');

    const csrfErr = await runMiddleware(requireCsrf, {
      cookies: {},
      headers: {},
      get: () => undefined,
    });
    assert.equal(csrfErr?.statusCode, 403);
    assert.equal(csrfErr?.code, 'INVALID_CSRF_TOKEN');
  });
});

describe('Comment and reply service flows', () => {
  it('creates a top-level comment, increments commentCount, and strips private author fields', async () => {
    const origDiscFindOne = Discussion.findOne;
    const origDiscUpdateOne = Discussion.updateOne;
    const origCommentCreate = Comment.create;
    let incCalled = false;

    try {
      Discussion.findOne = mockActiveDiscussion(true);
      Discussion.updateOne = async (filter, update) => {
        assert.deepEqual(filter, { _id: DISC_ID, isDeleted: false });
        assert.deepEqual(update, { $inc: { commentCount: 1 } });
        incCalled = true;
        return { matchedCount: 1 };
      };
      Comment.create = async (data) => ({
        _id: COMMENT_ID,
        ...data,
        author: makeFakeAuthor(),
        likes: [USER_ID],
        likeCount: 1,
        editedAt: null,
        createdAt: new Date('2026-12-22T00:00:00.000Z'),
        updatedAt: new Date('2026-12-22T00:00:00.000Z'),
        populate: async function () {
          return this;
        },
      });

      const created = await createComment({
        discussionId: DISC_ID,
        authorId: USER_ID,
        content: 'Very helpful breakdown!',
      });

      assert.equal(incCalled, true);
      assert.equal(created.id, COMMENT_ID);
      assert.equal(created.parentComment, null);
      assert.equal(created.author.username, 'akashdas');
      assert.equal(created.author.email, undefined);
      assert.equal(created.author.pendingEmail, undefined);
      assert.equal(created.author.passwordHash, undefined);
      assert.equal(created.isLikedByCurrentUser, true);
      assert.equal(created.likes, undefined);
      assert.deepEqual(created.replies, []);
    } finally {
      Discussion.findOne = origDiscFindOne;
      Discussion.updateOne = origDiscUpdateOne;
      Comment.create = origCommentCreate;
    }
  });

  it('rejects comment creation for missing/deleted discussion and cleans up on concurrent delete race', async () => {
    const origDiscFindOne = Discussion.findOne;
    const origDiscUpdateOne = Discussion.updateOne;
    const origCommentCreate = Comment.create;
    const origCommentUpdateOne = Comment.updateOne;
    let orphanCleaned = false;

    try {
      Discussion.findOne = mockActiveDiscussion(false);
      await assert.rejects(
        () => createComment({ discussionId: DISC_ID, authorId: USER_ID, content: 'Hello' }),
        (err) => err.statusCode === 404 && err.code === 'DISCUSSION_NOT_FOUND'
      );

      Discussion.findOne = mockActiveDiscussion(true);
      Comment.create = async (data) => ({ _id: COMMENT_ID, ...data });
      Discussion.updateOne = async () => ({ matchedCount: 0 });
      Comment.updateOne = async (filter, update) => {
        if (String(filter._id) === COMMENT_ID && update.$set.isDeleted === true) {
          orphanCleaned = true;
        }
      };

      await assert.rejects(
        () => createComment({ discussionId: DISC_ID, authorId: USER_ID, content: 'Race' }),
        (err) => err.statusCode === 404 && err.code === 'DISCUSSION_NOT_FOUND'
      );
      assert.equal(orphanCleaned, true);
    } finally {
      Discussion.findOne = origDiscFindOne;
      Discussion.updateOne = origDiscUpdateOne;
      Comment.create = origCommentCreate;
      Comment.updateOne = origCommentUpdateOne;
    }
  });

  it('creates a valid reply and rejects missing, cross-discussion, or nested parent comments', async () => {
    const origDiscFindOne = Discussion.findOne;
    const origDiscUpdateOne = Discussion.updateOne;
    const origCommentFindOne = Comment.findOne;
    const origCommentCreate = Comment.create;

    try {
      Discussion.findOne = mockActiveDiscussion(true);
      Discussion.updateOne = async () => ({ matchedCount: 1 });

      // Missing/deleted parent
      Comment.findOne = () => ({ select: () => ({ lean: async () => null }) });
      await assert.rejects(
        () =>
          createReply({
            discussionId: DISC_ID,
            commentId: COMMENT_ID,
            authorId: USER_ID,
            content: 'Reply to missing',
          }),
        (err) => err.statusCode === 404 && err.code === 'COMMENT_NOT_FOUND'
      );

      // Cross-discussion parent
      Comment.findOne = () => ({
        select: () => ({
          lean: async () => ({
            _id: COMMENT_ID,
            discussion: OTHER_DISC_ID,
            parentComment: null,
          }),
        }),
      });
      await assert.rejects(
        () =>
          createReply({
            discussionId: DISC_ID,
            commentId: COMMENT_ID,
            authorId: USER_ID,
            content: 'Cross reply',
          }),
        (err) => err.statusCode === 400 && err.code === 'INVALID_PARENT_COMMENT'
      );

      // Nested reply depth > 1 rejected
      Comment.findOne = () => ({
        select: () => ({
          lean: async () => ({
            _id: REPLY_ID,
            discussion: DISC_ID,
            parentComment: COMMENT_ID,
          }),
        }),
      });
      await assert.rejects(
        () =>
          createReply({
            discussionId: DISC_ID,
            commentId: REPLY_ID,
            authorId: USER_ID,
            content: 'Too deep',
          }),
        (err) => err.statusCode === 400 && err.code === 'NESTED_REPLY_NOT_ALLOWED'
      );

      // Valid reply
      Comment.findOne = () => ({
        select: () => ({
          lean: async () => ({
            _id: COMMENT_ID,
            discussion: DISC_ID,
            parentComment: null,
          }),
        }),
      });
      Comment.create = async (data) => ({
        _id: REPLY_ID,
        ...data,
        author: makeFakeAuthor(),
        likes: [],
        likeCount: 0,
        populate: async function () {
          return this;
        },
      });

      const createdReply = await createReply({
        discussionId: DISC_ID,
        commentId: COMMENT_ID,
        authorId: USER_ID,
        content: 'Agree with this point!',
      });
      assert.equal(createdReply.id, REPLY_ID);
      assert.equal(createdReply.parentComment, COMMENT_ID);
      assert.equal(createdReply.discussion, DISC_ID);
    } finally {
      Discussion.findOne = origDiscFindOne;
      Discussion.updateOne = origDiscUpdateOne;
      Comment.findOne = origCommentFindOne;
      Comment.create = origCommentCreate;
    }
  });

  it('lists paginated top-level comments with grouped replies, excludes deleted, and handles deleted authors', async () => {
    const origDiscFindOne = Discussion.findOne;
    const origCommentFind = Comment.find;
    const origCommentCount = Comment.countDocuments;
    const capturedFilters = [];
    let capturedSort = null;

    try {
      Discussion.findOne = mockActiveDiscussion(true);
      Comment.find = (filter) => {
        capturedFilters.push(filter);
        const isTopLevel = filter.parentComment === null;
        return {
          sort(spec) {
            if (isTopLevel) capturedSort = spec;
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
            if (isTopLevel) {
              return resolve([
                {
                  _id: COMMENT_ID,
                  discussion: DISC_ID,
                  parentComment: null,
                  author: makeFakeAuthor({ isDeleted: true }),
                  content: 'Top-level comment from deleted author',
                  likes: [],
                  likeCount: 0,
                },
              ]);
            }
            return resolve([
              {
                _id: REPLY_ID,
                discussion: DISC_ID,
                parentComment: COMMENT_ID,
                author: makeFakeAuthor(),
                content: 'Reply attached to parent',
                likes: [],
                likeCount: 2,
              },
            ]);
          },
        };
      };
      Comment.countDocuments = async () => 1;

      const result = await listComments({
        discussionId: DISC_ID,
        page: 1,
        limit: 20,
        sort: 'newest',
        currentUserId: USER_ID,
      });

      assert.equal(capturedFilters[0].isDeleted, false);
      assert.equal(capturedFilters[1].isDeleted, false);
      assert.deepEqual(capturedSort, { createdAt: -1, _id: -1 });
      assert.equal(result.items.length, 1);
      assert.equal(result.items[0].author.fullName, 'Deleted User');
      assert.equal(result.items[0].author.id, null);
      assert.equal(result.items[0].replies.length, 1);
      assert.equal(result.items[0].replies[0].id, REPLY_ID);
      assert.deepEqual(result.pagination, {
        page: 1,
        limit: 20,
        totalItems: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });
    } finally {
      Discussion.findOne = origDiscFindOne;
      Comment.find = origCommentFind;
      Comment.countDocuments = origCommentCount;
    }
  });

  it('serializeComment safely handles null', () => {
    assert.equal(serializeComment(null), null);
  });
});

describe('Comment controller response contracts', () => {
  it('returns 201 on create/reply and 200 with meta.pagination on list', async () => {
    const origDiscFindOne = Discussion.findOne;
    const origDiscUpdateOne = Discussion.updateOne;
    const origCommentFindOne = Comment.findOne;
    const origCommentCreate = Comment.create;
    const origCommentFind = Comment.find;
    const origCommentCount = Comment.countDocuments;

    try {
      Discussion.findOne = mockActiveDiscussion(true);
      Discussion.updateOne = async () => ({ matchedCount: 1 });
      Comment.findOne = () => ({
        select: () => ({
          lean: async () => ({
            _id: COMMENT_ID,
            discussion: DISC_ID,
            parentComment: null,
          }),
        }),
      });
      Comment.create = async (data) => ({
        _id: data.parentComment ? REPLY_ID : COMMENT_ID,
        ...data,
        author: makeFakeAuthor(),
        likes: [],
        likeCount: 0,
        populate: async function () {
          return this;
        },
      });
      Comment.find = () => ({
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
      Comment.countDocuments = async () => 0;

      const createRes = createMockRes();
      await createController(
        {
          user: { id: USER_ID },
          validated: { params: { discussionId: DISC_ID }, body: { content: 'First!' } },
        },
        createRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(createRes.statusCode, 201);
      assert.equal(createRes.body.data.comment.id, COMMENT_ID);

      const replyRes = createMockRes();
      await replyController(
        {
          user: { id: USER_ID },
          validated: {
            params: { discussionId: DISC_ID, commentId: COMMENT_ID },
            body: { content: 'Nice!' },
          },
        },
        replyRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(replyRes.statusCode, 201);
      assert.equal(replyRes.body.data.reply.id, REPLY_ID);

      const listRes = createMockRes();
      await listController(
        {
          user: { id: USER_ID },
          validated: {
            params: { discussionId: DISC_ID },
            query: { page: 1, limit: 20, sort: 'oldest' },
          },
        },
        listRes,
        (err) => {
          throw err;
        }
      );
      assert.equal(listRes.statusCode, 200);
      assert.deepEqual(listRes.body.data.comments, []);
      assert.equal(listRes.body.meta.pagination.totalItems, 0);
    } finally {
      Discussion.findOne = origDiscFindOne;
      Discussion.updateOne = origDiscUpdateOne;
      Comment.findOne = origCommentFindOne;
      Comment.create = origCommentCreate;
      Comment.find = origCommentFind;
      Comment.countDocuments = origCommentCount;
    }
  });
});
