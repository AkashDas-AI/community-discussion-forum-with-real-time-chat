import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { Comment, Discussion, Message, Notification, User } from '../src/models/index.js';
import {
  createNotification,
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  serializeNotification,
} from '../src/services/notification.service.js';
import { createComment, createReply } from '../src/services/comment.service.js';
import { sendMessage } from '../src/services/chat.service.js';
import {
  getNotifications,
  getUnreadCount,
  markAllRead,
  markRead,
} from '../src/controllers/notification.controller.js';
import notificationRoutes from '../src/routes/notification.routes.js';
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from '../src/validators/notification.validators.js';
import { closeSocketServer, initSocketServer } from '../src/sockets/index.js';

const USER_A = '507f1f77bcf86cd799439011';
const USER_B = '507f1f77bcf86cd799439012';
const DISC_ID = '507f1f77bcf86cd799439031';
const COMM_ID = '507f1f77bcf86cd799439041';
const REPLY_ID = '507f1f77bcf86cd799439042';
const NOTIF_ID = '507f1f77bcf86cd799439051';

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

function createQueryChain(result) {
  const chain = {
    sort() {
      return chain;
    },
    skip() {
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

describe('Notification validators & route guards', () => {
  it('validates notification query defaults, bounds, unreadOnly coercion, and ObjectIds', () => {
    assert.deepEqual(listNotificationsQuerySchema.parse({}), {
      page: 1,
      limit: 15,
      unreadOnly: false,
    });
    assert.deepEqual(
      listNotificationsQuerySchema.parse({ page: '2', limit: '30', unreadOnly: 'true' }),
      { page: 2, limit: 30, unreadOnly: true }
    );
    assert.equal(listNotificationsQuerySchema.safeParse({ limit: 51 }).success, false);
    assert.equal(notificationIdParamSchema.safeParse({ id: NOTIF_ID }).success, true);
    assert.equal(notificationIdParamSchema.safeParse({ id: 'invalid' }).success, false);
  });

  it('requires auth, skips requireVerifiedEmail, and enforces CSRF on PATCH routes', () => {
    const names = notificationRoutes.stack
      .filter((layer) => layer.name)
      .map((layer) => layer.name);
    assert.ok(names.includes('requireAuth'));
    assert.equal(names.includes('requireVerifiedEmail'), false);

    const patchLayers = notificationRoutes.stack.filter(
      (layer) => layer.route?.methods?.patch
    );
    assert.equal(patchLayers.length, 2);
    for (const layer of patchLayers) {
      const routeMiddleware = layer.route.stack.map((s) => s.name);
      assert.ok(routeMiddleware.includes('requireCsrf'));
    }
  });
});

describe('Notification creation, validation, and Socket.IO delivery', () => {
  it('skips self-notifications, truncates long messages, and rejects invalid payloads', async () => {
    const selfResult = await createNotification({
      recipientId: USER_A,
      actorId: USER_A,
      type: 'comment',
      message: 'Should be skipped',
      entityType: 'Discussion',
      entityId: DISC_ID,
    });
    assert.equal(selfResult, null);

    await assert.rejects(
      () =>
        createNotification({
          recipientId: USER_A,
          type: 'unknown',
          message: 'Bad type',
        }),
      (err) => err.statusCode === 400 && err.code === 'INVALID_NOTIFICATION_TYPE'
    );

    await assert.rejects(
      () =>
        createNotification({
          recipientId: USER_A,
          type: 'comment',
          message: '   ',
        }),
      (err) => err.statusCode === 400 && err.code === 'INVALID_NOTIFICATION_MESSAGE'
    );

    const origCreate = Notification.create;
    try {
      let storedMessage = '';
      Notification.create = async (data) => {
        storedMessage = data.message;
        return {
          _id: NOTIF_ID,
          ...data,
          createdAt: new Date('2026-12-22T12:00:00.000Z'),
          async populate() {
            this.actor = {
              _id: USER_B,
              fullName: 'Bob Dev',
              username: 'bobdev',
              email: 'bob@private.example',
              role: 'user',
              isDeleted: false,
            };
          },
        };
      };

      const created = await createNotification({
        recipientId: USER_A,
        actorId: USER_B,
        type: 'comment',
        message: 'A'.repeat(350),
        entityType: 'Discussion',
        entityId: DISC_ID,
      });

      assert.equal(storedMessage.length, 300);
      assert.ok(storedMessage.endsWith('…'));
      assert.equal(created.actor.email, undefined);
      assert.equal(created.actor.fullName, 'Bob Dev');
    } finally {
      Notification.create = origCreate;
    }
  });

  it('emits notification:new only to recipient user room and does not emit when DB fails', async () => {
    const httpServer = http.createServer();
    const io = initSocketServer(httpServer);
    const origTo = io.to.bind(io);
    const emitted = [];
    io.to = (room) => ({
      emit(event, payload) {
        emitted.push({ room, event, payload });
      },
    });

    const origCreate = Notification.create;
    try {
      Notification.create = async (data) => ({
        _id: NOTIF_ID,
        ...data,
        createdAt: new Date('2026-12-22T12:00:00.000Z'),
        async populate() {
          this.actor = { _id: USER_B, isDeleted: true };
        },
      });

      const created = await createNotification({
        recipientId: USER_A,
        actorId: USER_B,
        type: 'reply',
        message: 'Someone replied',
        entityType: 'Discussion',
        entityId: DISC_ID,
      });

      assert.equal(created.actor.fullName, 'Deleted User');
      assert.equal(emitted.length, 1);
      assert.equal(emitted[0].room, `user:${USER_A}`);
      assert.equal(emitted[0].event, 'notification:new');
      assert.equal(emitted[0].payload.id, NOTIF_ID);

      // Persistence failure must NOT emit any socket event
      emitted.length = 0;
      Notification.create = async () => {
        throw new Error('DB write failed');
      };
      await assert.rejects(() =>
        createNotification({
          recipientId: USER_A,
          actorId: USER_B,
          type: 'comment',
          message: 'Should fail',
          entityType: 'Discussion',
          entityId: DISC_ID,
        })
      );
      assert.equal(emitted.length, 0);
    } finally {
      io.to = origTo;
      Notification.create = origCreate;
      await closeSocketServer();
    }
  });
});

describe('Notification listing, unread count, and atomic mark-as-read', () => {
  it('lists paginated/unread notifications with sanitized actors and handles controller envelopes', async () => {
    const origFind = Notification.find;
    const origCount = Notification.countDocuments;
    const capturedFilters = [];

    try {
      Notification.find = (filter) => {
        capturedFilters.push(filter);
        return createQueryChain([
          {
            _id: NOTIF_ID,
            recipient: USER_A,
            actor: {
              _id: USER_B,
              fullName: 'Bob Dev',
              username: 'bobdev',
              email: 'bob@private.example',
              role: 'user',
              isDeleted: false,
            },
            type: 'comment',
            message: 'Bob commented',
            entityType: 'Discussion',
            entityId: DISC_ID,
            isRead: false,
            readAt: null,
            createdAt: new Date('2026-12-22T12:00:00.000Z'),
          },
        ]);
      };
      Notification.countDocuments = async (filter) => {
        capturedFilters.push(filter);
        return 3;
      };

      const res = await listNotifications({
        recipientId: USER_A,
        page: 1,
        limit: 15,
        unreadOnly: true,
      });

      assert.deepEqual(capturedFilters[0], { recipient: USER_A, isRead: false });
      assert.equal(res.unreadCount, 3);
      assert.equal(res.pagination.totalItems, 3);
      assert.equal(res.items[0].actor.email, undefined);
      assert.equal(serializeNotification({ _id: NOTIF_ID, actor: null }).actor.fullName, 'Deleted User');

      const unread = await getUnreadNotificationCount(USER_A);
      assert.equal(unread, 3);

      const listRes = createMockRes();
      await getNotifications(
        { user: { id: USER_A }, validated: { query: { page: 1, limit: 15, unreadOnly: false } } },
        listRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(listRes.statusCode, 200);
      assert.equal(listRes.body.meta.unreadCount, 3);

      const countRes = createMockRes();
      await getUnreadCount({ user: { id: USER_A } }, countRes, (e) => {
        throw e;
      });
      assert.equal(countRes.statusCode, 200);
      assert.equal(countRes.body.data.unreadCount, 3);
    } finally {
      Notification.find = origFind;
      Notification.countDocuments = origCount;
    }
  });

  it('marks read atomically, stays idempotent, isolates recipients, and marks all read', async () => {
    const httpServer = http.createServer();
    const io = initSocketServer(httpServer);
    const emitted = [];
    io.to = (room) => ({
      emit(event, payload) {
        emitted.push({ room, event, payload });
      },
    });

    const origFindOneAndUpdate = Notification.findOneAndUpdate;
    const origFindOne = Notification.findOne;
    const origUpdateMany = Notification.updateMany;

    try {
      // Unread -> read succeeds and emits notification:read
      Notification.findOneAndUpdate = (filter, update) => {
        assert.deepEqual(filter, {
          _id: NOTIF_ID,
          recipient: USER_A,
          isRead: false,
        });
        return {
          populate: async () => ({
            _id: NOTIF_ID,
            recipient: USER_A,
            actor: null,
            type: 'comment',
            message: 'Bob commented',
            entityType: 'Discussion',
            entityId: DISC_ID,
            isRead: true,
            readAt: update.$set.readAt,
          }),
        };
      };

      const first = await markNotificationRead({ notificationId: NOTIF_ID, recipientId: USER_A });
      assert.equal(first.updated, true);
      assert.equal(first.notification.isRead, true);
      assert.equal(emitted.length, 1);
      assert.equal(emitted[0].room, `user:${USER_A}`);
      assert.equal(emitted[0].event, 'notification:read');

      // Repeat call on already-read notification is idempotent without re-emitting
      emitted.length = 0;
      Notification.findOneAndUpdate = () => ({ populate: async () => null });
      Notification.findOne = () =>
        createQueryChain({
          _id: NOTIF_ID,
          recipient: USER_A,
          actor: null,
          type: 'comment',
          message: 'Bob commented',
          isRead: true,
          readAt: new Date('2026-12-22T12:00:00.000Z'),
        });
      const repeat = await markNotificationRead({ notificationId: NOTIF_ID, recipientId: USER_A });
      assert.equal(repeat.updated, false);
      assert.equal(emitted.length, 0);

      // Missing / another user's notification returns 404
      Notification.findOne = () => createQueryChain(null);
      await assert.rejects(
        () => markNotificationRead({ notificationId: NOTIF_ID, recipientId: USER_B }),
        (err) => err.statusCode === 404 && err.code === 'NOTIFICATION_NOT_FOUND'
      );

      // Mark all read emits notification:all_read
      Notification.updateMany = async (filter) => {
        assert.deepEqual(filter, { recipient: USER_A, isRead: false });
        return { modifiedCount: 4 };
      };
      const allRes = createMockRes();
      await markAllRead({ user: { id: USER_A } }, allRes, (e) => {
        throw e;
      });
      assert.equal(allRes.statusCode, 200);
      assert.equal(allRes.body.data.modifiedCount, 4);
      assert.equal(emitted[0].room, `user:${USER_A}`);
      assert.equal(emitted[0].event, 'notification:all_read');
      assert.equal(emitted[0].payload.modifiedCount, 4);

      // Controller single markRead
      Notification.findOne = () =>
        createQueryChain({
          _id: NOTIF_ID,
          recipient: USER_A,
          actor: null,
          type: 'comment',
          message: 'Bob commented',
          isRead: true,
        });
      const oneRes = createMockRes();
      await markRead(
        { user: { id: USER_A }, validated: { params: { id: NOTIF_ID } } },
        oneRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(oneRes.statusCode, 200);
    } finally {
      Notification.findOneAndUpdate = origFindOneAndUpdate;
      Notification.findOne = origFindOne;
      Notification.updateMany = origUpdateMany;
      await closeSocketServer();
    }
  });
});

describe('Non-blocking triggers in comments, replies, and no chat notifications', () => {
  it('createComment and createReply succeed even when notification persistence throws', async () => {
    const origDiscFindOne = Discussion.findOne;
    const origDiscUpdateOne = Discussion.updateOne;
    const origCommFindOne = Comment.findOne;
    const origCommCreate = Comment.create;
    const origNotifCreate = Notification.create;

    try {
      Discussion.findOne = () =>
        createQueryChain({ _id: DISC_ID, author: USER_B, title: 'Hello Forum' });
      Discussion.updateOne = async () => ({ matchedCount: 1 });
      Comment.create = async (data) => ({
        _id: data.parentComment ? REPLY_ID : COMM_ID,
        ...data,
        likeCount: 0,
        likes: [],
        isDeleted: false,
        async populate() {
          this.author = {
            _id: USER_A,
            fullName: 'Akash Das',
            username: 'akash',
            role: 'user',
            isDeleted: false,
          };
        },
      });
      Notification.create = async () => {
        throw new Error('Transient notification DB failure');
      };

      const comment = await createComment({
        discussionId: DISC_ID,
        authorId: USER_A,
        content: 'Great discussion!',
      });
      assert.equal(comment.id, COMM_ID);

      Comment.findOne = () =>
        createQueryChain({
          _id: COMM_ID,
          discussion: DISC_ID,
          parentComment: null,
          author: USER_B,
        });
      const reply = await createReply({
        discussionId: DISC_ID,
        commentId: COMM_ID,
        authorId: USER_A,
        content: 'Nice reply!',
      });
      assert.equal(reply.id, REPLY_ID);
    } finally {
      Discussion.findOne = origDiscFindOne;
      Discussion.updateOne = origDiscUpdateOne;
      Comment.findOne = origCommFindOne;
      Comment.create = origCommCreate;
      Notification.create = origNotifCreate;
    }
  });

  it('sendMessage does not create Notification records', async () => {
    const origUserFindById = User.findById;
    const origMsgFindOne = Message.findOne;
    const origMsgCreate = Message.create;
    const origNotifCreate = Notification.create;
    let notifCalled = false;

    try {
      User.findById = (id) =>
        createQueryChain({
          _id: id,
          isActive: true,
          isDeleted: false,
          emailVerified: true,
        });
      Message.findOne = async () => null;
      Message.create = async (data) => ({ _id: '507f1f77bcf86cd799439099', ...data });
      Notification.create = async () => {
        notifCalled = true;
      };

      await sendMessage({
        conversationKey: `${USER_A}:${USER_B}`,
        senderId: USER_A,
        content: 'Hey there',
      });
      assert.equal(notifCalled, false);
    } finally {
      User.findById = origUserFindById;
      Message.findOne = origMsgFindOne;
      Message.create = origMsgCreate;
      Notification.create = origNotifCreate;
    }
  });
});
