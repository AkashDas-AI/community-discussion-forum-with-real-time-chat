import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Comment, Discussion, Message, User } from '../src/models/index.js';
import { getDashboardSummary } from '../src/services/dashboard.service.js';
import { getDashboard } from '../src/controllers/dashboard.controller.js';
import dashboardRoutes from '../src/routes/dashboard.routes.js';
import { DELETED_MESSAGE_PLACEHOLDER } from '../src/services/chat.service.js';

const USER_A = '507f1f77bcf86cd799439011';
const USER_B = '507f1f77bcf86cd799439012';
const DISC_1 = '507f1f77bcf86cd799439031';
const DISC_2 = '507f1f77bcf86cd799439032';
const MSG_1 = '507f1f77bcf86cd799439041';

function createQueryChain(result) {
  const chain = {
    sort() {
      return chain;
    },
    limit() {
      return chain;
    },
    select() {
      return chain;
    },
    populate() {
      return chain;
    },
    lean: async () => result,
  };
  return chain;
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

describe('Dashboard API (GET /api/v1/dashboard)', () => {
  it('mounts requireAuth middleware on dashboard router', () => {
    const hasAuthLayer = dashboardRoutes.stack.some(
      (layer) => layer.name === 'requireAuth'
    );
    assert.equal(hasAuthLayer, true);
  });

  it('returns scoped stats, sanitized public authors, skips deleted discussions, and redacts deleted message previews', async () => {
    const origDiscCount = Discussion.countDocuments;
    const origDiscFind = Discussion.find;
    const origCommCount = Comment.countDocuments;
    const origCommFind = Comment.find;
    const origUserCount = User.countDocuments;
    const origUserFind = User.find;
    const origMsgCount = Message.countDocuments;
    const origMsgFind = Message.find;

    const capturedFilters = [];
    const discFindResults = [
      // recentDiscussions
      [
        {
          _id: DISC_1,
          title: 'Active Discussion One',
          category: 'General',
          commentCount: 4,
          likeCount: 0,
          author: {
            _id: USER_B,
            fullName: 'Bob Dev',
            username: 'bobdev',
            email: 'bob@private.example',
            passwordHash: 'secret-hash',
            role: 'user',
            isDeleted: false,
          },
          editedAt: new Date('2026-12-22T10:00:00.000Z'),
          createdAt: new Date('2026-12-22T09:00:00.000Z'),
        },
        {
          _id: DISC_2,
          title: 'Deleted Author Discussion',
          category: 'Technology',
          commentCount: 1,
          likeCount: 0,
          author: { _id: USER_B, isDeleted: true },
          editedAt: null,
          createdAt: new Date('2026-12-21T09:00:00.000Z'),
        },
      ],
      // topDiscussions
      [
        {
          _id: DISC_1,
          title: 'Active Discussion One',
          category: 'General',
          commentCount: 4,
          likeCount: 0,
          author: {
            _id: USER_B,
            fullName: 'Bob Dev',
            username: 'bobdev',
            role: 'user',
            isDeleted: false,
          },
          createdAt: new Date('2026-12-22T09:00:00.000Z'),
        },
      ],
    ];
    let discFindCall = 0;

    try {
      Discussion.countDocuments = async (filter) => {
        capturedFilters.push({ model: 'Discussion', filter });
        return filter.author ? 2 : 10;
      };
      Comment.countDocuments = async (filter) => {
        capturedFilters.push({ model: 'Comment', filter });
        return filter.author ? 3 : 15;
      };
      User.countDocuments = async (filter) => {
        capturedFilters.push({ model: 'User', filter });
        return 7;
      };
      Message.countDocuments = async (filter) => {
        capturedFilters.push({ model: 'Message', filter });
        return 1;
      };
      Discussion.find = () => createQueryChain(discFindResults[discFindCall++] || []);
      Comment.find = () =>
        createQueryChain([
          {
            _id: '507f1f77bcf86cd799439051',
            content: 'Helpful comment on active thread',
            parentComment: null,
            author: {
              _id: USER_B,
              fullName: 'Bob Dev',
              username: 'bobdev',
              email: 'bob@private.example',
              role: 'user',
              isDeleted: false,
            },
            discussion: {
              _id: DISC_1,
              title: 'Active Discussion One',
              category: 'General',
              isDeleted: false,
            },
            createdAt: new Date('2026-12-22T11:00:00.000Z'),
          },
          {
            _id: '507f1f77bcf86cd799439052',
            content: 'Should be skipped because parent discussion is deleted',
            parentComment: '507f1f77bcf86cd799439051',
            author: {
              _id: USER_B,
              fullName: 'Bob Dev',
              username: 'bobdev',
              role: 'user',
              isDeleted: false,
            },
            discussion: {
              _id: DISC_2,
              title: 'Deleted Discussion',
              category: 'General',
              isDeleted: true,
            },
            createdAt: new Date('2026-12-22T10:30:00.000Z'),
          },
        ]);
      Message.find = () =>
        createQueryChain([
          {
            _id: MSG_1,
            conversationKey: `${USER_A}:${USER_B}`,
            sender: USER_B,
            recipient: USER_A,
            content: 'SECRET DELETED MESSAGE',
            isDeleted: true,
            deletedAt: new Date('2026-12-22T11:05:00.000Z'),
            readAt: null,
            createdAt: new Date('2026-12-22T11:00:00.000Z'),
          },
        ]);
      User.find = () =>
        createQueryChain([
          {
            _id: USER_B,
            fullName: 'Bob Dev',
            username: 'bobdev',
            email: 'bob@private.example',
            role: 'user',
            isDeleted: false,
          },
        ]);

      const summary = await getDashboardSummary(USER_A);

      assert.deepEqual(summary.stats, {
        totalDiscussions: 10,
        userDiscussions: 2,
        totalComments: 15,
        userComments: 3,
        activeMembers: 7,
        unreadMessages: 1,
        conversationCount: 1,
      });

      // Scoped queries include author/recipient and exclude soft-deleted items
      assert.ok(
        capturedFilters.some(
          (f) => f.model === 'Discussion' && f.filter.author === USER_A
        )
      );
      assert.ok(
        capturedFilters.some(
          (f) =>
            f.model === 'Message' &&
            f.filter.recipient === USER_A &&
            f.filter.isDeleted?.$ne === true
        )
      );

      // Private fields stripped & deleted author handled safely
      assert.equal(summary.recentDiscussions[0].author.email, undefined);
      assert.equal(summary.recentDiscussions[0].author.passwordHash, undefined);
      assert.equal(summary.recentDiscussions[1].author.fullName, 'Deleted User');

      // Comments belonging to soft-deleted discussions excluded
      assert.equal(summary.recentActivity.length, 1);
      assert.equal(summary.recentActivity[0].discussion.id, DISC_1);
      assert.equal(summary.recentActivity[0].author.email, undefined);

      // Deleted conversation preview redacted
      assert.equal(
        summary.recentConversations[0].lastMessage.content,
        DELETED_MESSAGE_PLACEHOLDER
      );
      assert.equal(summary.recentConversations[0].peer.email, undefined);

      // Controller returns 200 envelope
      const res = createMockRes();
      await getDashboard({ user: { id: USER_A } }, res, (err) => {
        throw err;
      });
      assert.equal(res.statusCode, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.stats.totalDiscussions, 10);
    } finally {
      Discussion.countDocuments = origDiscCount;
      Discussion.find = origDiscFind;
      Comment.countDocuments = origCommCount;
      Comment.find = origCommFind;
      User.countDocuments = origUserCount;
      User.find = origUserFind;
      Message.countDocuments = origMsgCount;
      Message.find = origMsgFind;
    }
  });

  it('handles an empty database gracefully with zero stats and empty arrays', async () => {
    const origDiscCount = Discussion.countDocuments;
    const origDiscFind = Discussion.find;
    const origCommCount = Comment.countDocuments;
    const origCommFind = Comment.find;
    const origUserCount = User.countDocuments;
    const origMsgCount = Message.countDocuments;
    const origMsgFind = Message.find;

    try {
      Discussion.countDocuments = async () => 0;
      Comment.countDocuments = async () => 0;
      User.countDocuments = async () => 0;
      Message.countDocuments = async () => 0;
      Discussion.find = () => createQueryChain([]);
      Comment.find = () => createQueryChain([]);
      Message.find = () => createQueryChain([]);

      const summary = await getDashboardSummary(USER_A);
      assert.deepEqual(summary, {
        stats: {
          totalDiscussions: 0,
          userDiscussions: 0,
          totalComments: 0,
          userComments: 0,
          activeMembers: 0,
          unreadMessages: 0,
          conversationCount: 0,
        },
        recentDiscussions: [],
        topDiscussions: [],
        recentActivity: [],
        recentConversations: [],
      });
    } finally {
      Discussion.countDocuments = origDiscCount;
      Discussion.find = origDiscFind;
      Comment.countDocuments = origCommCount;
      Comment.find = origCommFind;
      User.countDocuments = origUserCount;
      Message.countDocuments = origMsgCount;
      Message.find = origMsgFind;
    }
  });
});
