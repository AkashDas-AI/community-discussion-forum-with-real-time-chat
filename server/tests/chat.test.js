import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { env } from '../src/config/env.js';
import { Message, Session, User } from '../src/models/index.js';
import {
  assertAuthorizedConversation,
  assertVerifiedActiveUser,
  buildConversationKey,
  DELETED_MESSAGE_PLACEHOLDER,
  deleteMessage,
  editMessage,
  getConversationMetadata,
  initiateConversation,
  listConversations,
  listMessages,
  markMessageDelivered,
  markMessagesRead,
  parseConversationKey,
  sendMessage,
  serializeMessage,
} from '../src/services/chat.service.js';
import {
  deleteMessageHandler,
  editMessageHandler,
  getConversation,
  getConversations,
  getMessages,
} from '../src/controllers/chat.controller.js';
import { authenticateSocket, parseCookies } from '../src/sockets/auth.middleware.js';
import {
  addUserConnection,
  clearUserTyping,
  isUserOnline,
  removeUserConnection,
  resetPresenceForTesting,
  shouldEmitTypingStart,
  stopTyping,
} from '../src/sockets/presence.js';
import {
  closeSocketServer,
  getSocketServer,
  initSocketServer,
  isAllowedSocketOrigin,
  verifySocketOrigin,
} from '../src/sockets/index.js';
import {
  conversationKeySchema,
  conversationMessageParamSchema,
  editMessageBodySchema,
  listMessagesQuerySchema,
  socketDeleteMessageSchema,
  socketEditMessageSchema,
  socketSendMessageSchema,
} from '../src/validators/chat.validators.js';
import { signAccessToken } from '../src/utils/tokens.js';

const USER_A = '507f1f77bcf86cd799439011';
const USER_B = '507f1f77bcf86cd799439012';
const USER_C = '507f1f77bcf86cd799439013';
const MSG_ID = '507f1f77bcf86cd799439021';
const CONV_KEY = buildConversationKey(USER_B, USER_A); // sorted USER_A:USER_B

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

function runSocketAuth(socket) {
  return new Promise((resolve) => {
    authenticateSocket(socket, (err) => resolve(err || null));
  });
}

describe('Message schema & chat validators', () => {
  it('defines clientMessageId, status enum, and partial unique idempotency index', () => {
    assert.deepEqual(Message.schema.path('status').enumValues, [
      'sent',
      'delivered',
      'read',
    ]);
    assert.equal(Message.schema.path('clientMessageId').instance, 'String');

    const indexes = Message.schema.indexes();
    const idempotencyIdx = indexes.find(
      ([fields, opts]) =>
        fields.conversationKey === 1 &&
        fields.sender === 1 &&
        fields.clientMessageId === 1 &&
        opts.unique === true
    );
    assert.ok(idempotencyIdx, 'Expected unique partial idempotency index');
  });

  it('validates canonical conversation keys, message content limits, and query params', () => {
    assert.equal(CONV_KEY, `${USER_A}:${USER_B}`);
    assert.equal(conversationKeySchema.safeParse(CONV_KEY).success, true);
    assert.equal(conversationKeySchema.safeParse(`${USER_B}:${USER_A}`).success, false);
    assert.equal(conversationKeySchema.safeParse(`${USER_A}:${USER_A}`).success, false);
    assert.equal(conversationKeySchema.safeParse('invalid').success, false);

    assert.equal(
      socketSendMessageSchema.safeParse({
        conversationKey: CONV_KEY,
        content: '  Hello!  ',
        clientMessageId: 'cid-1',
      }).success,
      true
    );
    assert.equal(
      socketSendMessageSchema.safeParse({ conversationKey: CONV_KEY, content: '   ' })
        .success,
      false
    );
    assert.equal(
      socketSendMessageSchema.safeParse({
        conversationKey: CONV_KEY,
        content: 'a'.repeat(4001),
      }).success,
      false
    );

    const defaults = listMessagesQuerySchema.parse({});
    assert.deepEqual(defaults, { page: 1, limit: 30 });
    assert.equal(listMessagesQuerySchema.safeParse({ limit: 100 }).success, false);
  });
});

describe('Socket.IO handshake authentication middleware', () => {
  it('parses cookies, rejects query tokens, missing/invalid cookies, revoked sessions, and inactive users', async () => {
    assert.deepEqual(parseCookies('access_token=abc%3D123; theme=light'), {
      access_token: 'abc=123',
      theme: 'light',
    });

    // Query-string token ignored (rejected)
    const noCookieErr = await runSocketAuth({
      handshake: { headers: {}, query: { token: 'should-be-ignored' } },
    });
    assert.equal(noCookieErr?.data?.code, 'AUTHENTICATION_REQUIRED');

    // Invalid token rejected
    const badTokenErr = await runSocketAuth({
      handshake: {
        headers: { cookie: `${env.auth.accessCookieName}=not-a-jwt` },
      },
    });
    assert.equal(badTokenErr?.data?.code, 'INVALID_TOKEN');

    const origSessionFindOne = Session.findOne;
    const origUserFindById = User.findById;
    const validToken = signAccessToken({ userId: USER_A, sessionId: 's-1' });

    try {
      // Revoked/missing session
      Session.findOne = () => ({ lean: async () => null });
      const revokedErr = await runSocketAuth({
        handshake: {
          headers: { cookie: `${env.auth.accessCookieName}=${validToken}` },
        },
      });
      assert.equal(revokedErr?.data?.code, 'SESSION_INVALID');

      // Inactive account
      Session.findOne = () => ({ lean: async () => ({ _id: 's-1' }) });
      User.findById = async () => ({ _id: USER_A, isActive: false, isDeleted: false });
      const inactiveErr = await runSocketAuth({
        handshake: {
          headers: { cookie: `${env.auth.accessCookieName}=${validToken}` },
        },
      });
      assert.equal(inactiveErr?.data?.code, 'ACCOUNT_INACTIVE');

      // Valid session & active user
      User.findById = async () => ({
        _id: USER_A,
        fullName: 'Akash Das',
        username: 'akashdas',
        email: 'akash@example.com',
        role: 'user',
        isActive: true,
        isDeleted: false,
      });
      const socket = {
        handshake: {
          headers: { cookie: `${env.auth.accessCookieName}=${validToken}` },
        },
      };
      const okErr = await runSocketAuth(socket);
      assert.equal(okErr, null);
      assert.equal(socket.data.user.id, USER_A);
      assert.equal(socket.data.sessionId, 's-1');
    } finally {
      Session.findOne = origSessionFindOne;
      User.findById = origUserFindById;
    }
  });
});

describe('In-memory presence & typing tracker', () => {
  it('supports multiple tabs per user and clears typing on disconnect', () => {
    resetPresenceForTesting();

    assert.deepEqual(addUserConnection(USER_A, 'sock-1'), {
      isFirstConnection: true,
      connectionCount: 1,
    });
    assert.deepEqual(addUserConnection(USER_A, 'sock-2'), {
      isFirstConnection: false,
      connectionCount: 2,
    });
    assert.equal(isUserOnline(USER_A), true);

    assert.deepEqual(removeUserConnection(USER_A, 'sock-1'), {
      isLastConnection: false,
      connectionCount: 1,
    });
    assert.equal(isUserOnline(USER_A), true);

    assert.deepEqual(removeUserConnection(USER_A, 'sock-2'), {
      isLastConnection: true,
      connectionCount: 0,
    });
    assert.equal(isUserOnline(USER_A), false);

    // Typing throttle + disconnect clear
    assert.equal(shouldEmitTypingStart(CONV_KEY, USER_A, 1000), true);
    assert.equal(shouldEmitTypingStart(CONV_KEY, USER_A, 1100), false); // throttled
    assert.equal(shouldEmitTypingStart(CONV_KEY, USER_A, 1500), true);
    assert.deepEqual(clearUserTyping(USER_A), [CONV_KEY]);
    assert.equal(stopTyping(CONV_KEY, USER_A), false);
  });
});

describe('Chat service authorization, persistence, idempotency, and receipts', () => {
  it('enforces conversation participant authorization', () => {
    assert.deepEqual(parseConversationKey(CONV_KEY), [USER_A, USER_B]);
    assert.equal(assertAuthorizedConversation(CONV_KEY, USER_A).recipientId, USER_B);
    assert.throws(
      () => assertAuthorizedConversation(CONV_KEY, USER_C),
      (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
    );
  });

  it('initiates canonical 1:1 conversations idempotently and rejects self or unavailable targets', async () => {
    await assert.rejects(
      () => initiateConversation({ currentUserId: USER_A, recipientId: USER_A }),
      (err) => err.statusCode === 400 && err.code === 'INVALID_CONVERSATION_PARTICIPANTS'
    );

    const origUserFindById = User.findById;
    const origMsgFindOne = Message.findOne;
    const origMsgCount = Message.countDocuments;

    try {
      User.findById = () => ({ select: () => ({ lean: async () => null }) });
      await assert.rejects(
        () => initiateConversation({ currentUserId: USER_A, recipientId: USER_B }),
        (err) => err.statusCode === 404 && err.code === 'RECIPIENT_NOT_FOUND'
      );

      const peer = {
        _id: USER_B,
        fullName: 'Bob',
        username: 'bob',
        email: 'bob@secret.example',
        role: 'user',
        isActive: true,
        isDeleted: false,
      };
      User.findById = () => ({ select: () => ({ lean: async () => peer }) });
      Message.findOne = () => ({ sort: () => ({ lean: async () => null }) });
      Message.countDocuments = async () => 0;

      const conv = await initiateConversation({
        currentUserId: USER_A,
        recipientId: USER_B,
        onlineCheck: () => true,
      });
      assert.equal(conv.conversationKey, CONV_KEY);
      assert.equal(conv.peer.username, 'bob');
      assert.equal(conv.peer.email, undefined);
      assert.equal(conv.peer.isOnline, true);
      assert.equal(conv.lastMessage, null);
    } finally {
      User.findById = origUserFindById;
      Message.findOne = origMsgFindOne;
      Message.countDocuments = origMsgCount;
    }
  });

  it('persists messages with server-derived recipient and handles idempotent duplicate retries', async () => {
    const origUserFindById = User.findById;
    const origMsgFindOne = Message.findOne;
    const origMsgCreate = Message.create;

    try {
      User.findById = (id) => ({
        select: () => ({
          lean: async () =>
            String(id) === USER_A
              ? { _id: USER_A, isActive: true, isDeleted: false, emailVerified: true }
              : { _id: USER_B, isActive: true, isDeleted: false, emailVerified: true },
        }),
      });

      const stored = {
        _id: MSG_ID,
        conversationKey: CONV_KEY,
        sender: USER_A,
        recipient: USER_B,
        content: 'Hello Bob',
        clientMessageId: 'cid-123',
        status: 'sent',
        deliveredAt: null,
        readAt: null,
      };

      Message.findOne = async () => null;
      Message.create = async (data) => {
        assert.equal(data.sender, USER_A);
        assert.equal(data.recipient, USER_B);
        return stored;
      };

      const first = await sendMessage({
        conversationKey: CONV_KEY,
        senderId: USER_A,
        content: 'Hello Bob',
        clientMessageId: 'cid-123',
      });
      assert.equal(first.duplicate, false);
      assert.equal(first.message.id, MSG_ID);
      assert.equal(first.message.status, 'sent');

      // Retry returns existing message without creating duplicate
      Message.findOne = async () => stored;
      let createCalled = false;
      Message.create = async () => {
        createCalled = true;
      };
      const retry = await sendMessage({
        conversationKey: CONV_KEY,
        senderId: USER_A,
        content: 'Hello Bob',
        clientMessageId: 'cid-123',
      });
      assert.equal(retry.duplicate, true);
      assert.equal(retry.message.id, MSG_ID);
      assert.equal(createCalled, false);

      // Concurrent 11000 race falls back to existing message
      let look = 0;
      Message.findOne = async () => {
        look += 1;
        return look === 1 ? null : stored;
      };
      Message.create = async () => {
        const dup = new Error('Duplicate key');
        dup.code = 11000;
        throw dup;
      };
      const raced = await sendMessage({
        conversationKey: CONV_KEY,
        senderId: USER_A,
        content: 'Hello Bob',
        clientMessageId: 'cid-123',
      });
      assert.equal(raced.duplicate, true);
      assert.equal(raced.message.id, MSG_ID);
    } finally {
      User.findById = origUserFindById;
      Message.findOne = origMsgFindOne;
      Message.create = origMsgCreate;
    }
  });

  it('advances delivered/read status strictly for intended recipient without regression', async () => {
    const origFindOneAndUpdate = Message.findOneAndUpdate;
    const origUpdateMany = Message.updateMany;
    let capturedFilter = null;

    try {
      Message.findOneAndUpdate = (filter, update) => {
        capturedFilter = filter;
        return {
          lean: async () => ({
            _id: MSG_ID,
            sender: USER_A,
            recipient: USER_B,
            status: 'delivered',
            deliveredAt: update.$set.deliveredAt,
          }),
        };
      };

      const receipt = await markMessageDelivered({
        conversationKey: CONV_KEY,
        messageId: MSG_ID,
        recipientId: USER_B,
      });
      assert.deepEqual(capturedFilter, {
        _id: MSG_ID,
        conversationKey: CONV_KEY,
        recipient: USER_B,
        status: 'sent', // Prevents regressing 'read' -> 'delivered'
      });
      assert.equal(receipt.status, 'delivered');

      Message.updateMany = async (filter) => {
        capturedFilter = filter;
        return { modifiedCount: 2 };
      };
      const readReceipt = await markMessagesRead({
        conversationKey: CONV_KEY,
        recipientId: USER_B,
        messageIds: [MSG_ID],
      });
      assert.deepEqual(capturedFilter.status, { $in: ['sent', 'delivered'] });
      assert.equal(readReceipt.modifiedCount, 2);
      assert.equal(readReceipt.peerId, USER_A);
    } finally {
      Message.findOneAndUpdate = origFindOneAndUpdate;
      Message.updateMany = origUpdateMany;
    }
  });

  it('lists conversations, metadata, and paginated messages with safe public users', async () => {
    const origMsgFind = Message.find;
    const origMsgFindOne = Message.findOne;
    const origMsgCount = Message.countDocuments;
    const origUserFind = User.find;
    const origUserFindById = User.findById;

    const fakePeer = {
      _id: USER_B,
      fullName: 'Bob',
      username: 'bob',
      email: 'bob@secret.example',
      role: 'user',
      isDeleted: false,
    };

    try {
      Message.find = () => ({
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
        lean: async () => [
          {
            _id: MSG_ID,
            conversationKey: CONV_KEY,
            sender: USER_B,
            recipient: USER_A,
            content: 'Hi Akash',
            readAt: null,
          },
        ],
        then(resolve) {
          return resolve([
            {
              _id: MSG_ID,
              conversationKey: CONV_KEY,
              sender: fakePeer,
              recipient: USER_A,
              content: 'Hi Akash',
              readAt: null,
            },
          ]);
        },
      });
      Message.findOne = () => ({
        sort() {
          return this;
        },
        lean: async () => ({
          _id: MSG_ID,
          conversationKey: CONV_KEY,
          sender: USER_B,
          recipient: USER_A,
          content: 'Hi Akash',
        }),
      });
      Message.countDocuments = async () => 1;
      User.find = () => ({ select: () => ({ lean: async () => [fakePeer] }) });
      User.findById = () => ({ select: () => ({ lean: async () => fakePeer }) });

      const convs = await listConversations({
        userId: USER_A,
        onlineCheck: () => true,
      });
      assert.equal(convs.length, 1);
      assert.equal(convs[0].unreadCount, 1);
      assert.equal(convs[0].peer.isOnline, true);
      assert.equal(convs[0].peer.email, undefined);

      const meta = await getConversationMetadata({
        conversationKey: CONV_KEY,
        userId: USER_A,
        onlineCheck: () => false,
      });
      assert.equal(meta.peer.username, 'bob');
      assert.equal(meta.peer.email, undefined);

      const msgs = await listMessages({
        conversationKey: CONV_KEY,
        userId: USER_A,
        page: 1,
        limit: 30,
      });
      assert.equal(msgs.items.length, 1);
      assert.equal(msgs.pagination.totalItems, 1);
      assert.equal(serializeMessage(null), null);

      // Controller envelopes
      const cRes = createMockRes();
      await getConversations({ user: { id: USER_A } }, cRes, (e) => {
        throw e;
      });
      assert.equal(cRes.statusCode, 200);
      assert.equal(cRes.body.success, true);

      const mRes = createMockRes();
      await getConversation(
        { user: { id: USER_A }, validated: { params: { conversationKey: CONV_KEY } } },
        mRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(mRes.statusCode, 200);

      const hRes = createMockRes();
      await getMessages(
        {
          user: { id: USER_A },
          validated: { params: { conversationKey: CONV_KEY }, query: { page: 1, limit: 30 } },
        },
        hRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(hRes.statusCode, 200);
      assert.equal(hRes.body.meta.pagination.totalItems, 1);
    } finally {
      Message.find = origMsgFind;
      Message.findOne = origMsgFindOne;
      Message.countDocuments = origMsgCount;
      User.find = origUserFind;
      User.findById = origUserFindById;
    }
  });
});

describe('Socket.IO singleton lifecycle', () => {
  it('initializes once per server and closes cleanly', async () => {
    const httpServer = http.createServer();
    const io1 = initSocketServer(httpServer);
    const io2 = initSocketServer(httpServer);
    assert.equal(io1, io2);
    assert.equal(getSocketServer(), io1);

    await closeSocketServer();
    assert.equal(getSocketServer(), null);
  });

  it('enforces explicit Origin validation on handshakes to prevent CSWSH', () => {
    assert.equal(isAllowedSocketOrigin(env.clientUrl, env.clientUrl), true);
    assert.equal(isAllowedSocketOrigin(`${env.clientUrl}/`, env.clientUrl), true);
    assert.equal(isAllowedSocketOrigin('https://evil.example', env.clientUrl), false);
    assert.equal(
      isAllowedSocketOrigin(`${env.clientUrl}.evil.example`, env.clientUrl),
      false
    );
    assert.equal(isAllowedSocketOrigin(undefined, env.clientUrl), false);
    assert.equal(isAllowedSocketOrigin('', env.clientUrl), false);
    assert.equal(isAllowedSocketOrigin('not-a-url', env.clientUrl), false);

    // Verify allowRequest callback contract
    let allowedResult = null;
    verifySocketOrigin({ headers: { origin: env.clientUrl } }, (err, ok) => {
      allowedResult = { err, ok };
    });
    assert.deepEqual(allowedResult, { err: null, ok: true });

    let blockedResult = null;
    verifySocketOrigin({ headers: { origin: 'https://attacker.example' } }, (err, ok) => {
      blockedResult = { err, ok };
    });
    assert.equal(blockedResult.ok, false);
    assert.equal(blockedResult.err, 'Origin not allowed.');

    let missingResult = null;
    verifySocketOrigin({ headers: {} }, (err, ok) => {
      missingResult = { err, ok };
    });
    assert.equal(missingResult.ok, false);
    assert.equal(missingResult.err, 'Origin not allowed.');
  });
});

describe('Message editing, soft deletion, and email-verification enforcement', () => {
  it('validates edit/delete parameter and payload schemas', () => {
    assert.equal(
      conversationMessageParamSchema.safeParse({
        conversationKey: CONV_KEY,
        messageId: MSG_ID,
      }).success,
      true
    );
    assert.equal(
      conversationMessageParamSchema.safeParse({
        conversationKey: CONV_KEY,
        messageId: 'bad-id',
      }).success,
      false
    );
    assert.equal(editMessageBodySchema.safeParse({ content: '  Updated  ' }).success, true);
    assert.equal(editMessageBodySchema.safeParse({ content: '   ' }).success, false);
    assert.equal(
      socketEditMessageSchema.safeParse({
        conversationKey: CONV_KEY,
        messageId: MSG_ID,
        content: 'Edited text',
      }).success,
      true
    );
    assert.equal(
      socketDeleteMessageSchema.safeParse({
        conversationKey: CONV_KEY,
        messageId: MSG_ID,
      }).success,
      true
    );
  });

  it('assertVerifiedActiveUser checks live MongoDB account status and emailVerified', async () => {
    const origUserFindById = User.findById;
    try {
      User.findById = () => ({ select: () => ({ lean: async () => null }) });
      await assert.rejects(
        () => assertVerifiedActiveUser(USER_A),
        (err) => err.statusCode === 401 && err.code === 'ACCOUNT_NOT_FOUND'
      );

      User.findById = () => ({
        select: () => ({
          lean: async () => ({ _id: USER_A, isActive: false, isDeleted: false, emailVerified: true }),
        }),
      });
      await assert.rejects(
        () => assertVerifiedActiveUser(USER_A),
        (err) => err.statusCode === 401 && err.code === 'ACCOUNT_INACTIVE'
      );

      User.findById = () => ({
        select: () => ({
          lean: async () => ({ _id: USER_A, isActive: true, isDeleted: false, emailVerified: false }),
        }),
      });
      await assert.rejects(
        () => assertVerifiedActiveUser(USER_A),
        (err) => err.statusCode === 403 && err.code === 'EMAIL_NOT_VERIFIED'
      );

      User.findById = () => ({
        select: () => ({
          lean: async () => ({ _id: USER_A, isActive: true, isDeleted: false, emailVerified: true }),
        }),
      });
      const ok = await assertVerifiedActiveUser(USER_A);
      assert.equal(ok.emailVerified, true);
    } finally {
      User.findById = origUserFindById;
    }
  });

  it('blocks unverified senders from sendMessage, editMessage, and deleteMessage', async () => {
    const origUserFindById = User.findById;
    try {
      User.findById = () => ({
        select: () => ({
          lean: async () => ({ _id: USER_A, isActive: true, isDeleted: false, emailVerified: false }),
        }),
      });
      await assert.rejects(
        () =>
          sendMessage({
            conversationKey: CONV_KEY,
            senderId: USER_A,
            content: 'Blocked',
          }),
        (err) => err.statusCode === 403 && err.code === 'EMAIL_NOT_VERIFIED'
      );
      await assert.rejects(
        () =>
          editMessage({
            conversationKey: CONV_KEY,
            messageId: MSG_ID,
            senderId: USER_A,
            content: 'Blocked edit',
          }),
        (err) => err.statusCode === 403 && err.code === 'EMAIL_NOT_VERIFIED'
      );
      await assert.rejects(
        () =>
          deleteMessage({
            conversationKey: CONV_KEY,
            messageId: MSG_ID,
            senderId: USER_A,
          }),
        (err) => err.statusCode === 403 && err.code === 'EMAIL_NOT_VERIFIED'
      );
    } finally {
      User.findById = origUserFindById;
    }
  });

  it('edits own message preserving createdAt, rejects non-sender and deleted messages', async () => {
    const origUserFindById = User.findById;
    const origMsgFindOne = Message.findOne;
    const origMsgFindOneAndUpdate = Message.findOneAndUpdate;
    const createdAt = new Date('2026-12-22T09:00:00.000Z');

    try {
      User.findById = () => ({
        select: () => ({
          lean: async () => ({ _id: USER_A, isActive: true, isDeleted: false, emailVerified: true }),
        }),
      });

      // Non-sender rejected
      Message.findOne = () => ({
        select: () => ({
          lean: async () => ({ _id: MSG_ID, sender: USER_B, isDeleted: false }),
        }),
      });
      await assert.rejects(
        () =>
          editMessage({
            conversationKey: CONV_KEY,
            messageId: MSG_ID,
            senderId: USER_A,
            content: 'Nope',
          }),
        (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
      );

      // Deleted message rejected
      Message.findOne = () => ({
        select: () => ({
          lean: async () => ({ _id: MSG_ID, sender: USER_A, isDeleted: true }),
        }),
      });
      await assert.rejects(
        () =>
          editMessage({
            conversationKey: CONV_KEY,
            messageId: MSG_ID,
            senderId: USER_A,
            content: 'Nope',
          }),
        (err) => err.statusCode === 400 && err.code === 'MESSAGE_DELETED'
      );

      // Valid edit persists content + editedAt and preserves createdAt
      Message.findOne = () => ({
        select: () => ({
          lean: async () => ({ _id: MSG_ID, sender: USER_A, isDeleted: false }),
        }),
      });
      Message.findOneAndUpdate = (filter, update) => {
        assert.deepEqual(filter, {
          _id: MSG_ID,
          conversationKey: CONV_KEY,
          sender: USER_A,
          isDeleted: { $ne: true },
        });
        assert.equal(update.$set.content, 'Edited hello');
        assert.ok(update.$set.editedAt instanceof Date);
        return {
          _id: MSG_ID,
          conversationKey: CONV_KEY,
          sender: USER_A,
          recipient: USER_B,
          content: update.$set.content,
          editedAt: update.$set.editedAt,
          isDeleted: false,
          deletedAt: null,
          status: 'delivered',
          createdAt,
        };
      };

      const edited = await editMessage({
        conversationKey: CONV_KEY,
        messageId: MSG_ID,
        senderId: USER_A,
        content: 'Edited hello',
      });
      assert.equal(edited.content, 'Edited hello');
      assert.equal(edited.createdAt.toISOString(), createdAt.toISOString());
      assert.ok(edited.editedAt instanceof Date);

      // Legacy message without isDeleted field remains editable and preserves createdAt
      Message.findOne = () => ({
        select: () => ({
          lean: async () => ({ _id: MSG_ID, sender: USER_A }),
        }),
      });
      const legacyCreatedAt = new Date('2026-12-20T08:00:00.000Z');
      let legacyFilter = null;
      Message.findOneAndUpdate = (filter, update) => {
        legacyFilter = filter;
        // Simulate MongoDB semantics: isDeleted: { $ne: true } matches missing field
        const doc = { _id: MSG_ID, sender: USER_A };
        const matches = filter.isDeleted?.$ne === true && doc.isDeleted !== true;
        if (!matches) return null;
        return {
          _id: MSG_ID,
          conversationKey: CONV_KEY,
          sender: USER_A,
          recipient: USER_B,
          content: update.$set.content,
          editedAt: update.$set.editedAt,
          status: 'sent',
          createdAt: legacyCreatedAt,
        };
      };
      const legacyEdited = await editMessage({
        conversationKey: CONV_KEY,
        messageId: MSG_ID,
        senderId: USER_A,
        content: 'Updated legacy text',
      });
      assert.deepEqual(legacyFilter.isDeleted, { $ne: true });
      assert.equal(legacyEdited.content, 'Updated legacy text');
      assert.equal(legacyEdited.isDeleted, false);
      assert.equal(legacyEdited.createdAt.toISOString(), legacyCreatedAt.toISOString());
      assert.ok(legacyEdited.editedAt instanceof Date);

      // Controller 200 envelope
      const eRes = createMockRes();
      await editMessageHandler(
        {
          user: { id: USER_A },
          validated: {
            params: { conversationKey: CONV_KEY, messageId: MSG_ID },
            body: { content: 'Edited hello' },
          },
        },
        eRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(eRes.statusCode, 200);
      assert.equal(eRes.body.data.message.content, 'Edited hello');
    } finally {
      User.findById = origUserFindById;
      Message.findOne = origMsgFindOne;
      Message.findOneAndUpdate = origMsgFindOneAndUpdate;
    }
  });

  it('soft-deletes own message, redacts content, and rejects non-sender or double delete', async () => {
    const origUserFindById = User.findById;
    const origMsgFindOne = Message.findOne;
    const origMsgFindOneAndUpdate = Message.findOneAndUpdate;
    const createdAt = new Date('2026-12-22T09:00:00.000Z');

    try {
      User.findById = () => ({
        select: () => ({
          lean: async () => ({ _id: USER_A, isActive: true, isDeleted: false, emailVerified: true }),
        }),
      });

      // Non-sender rejected
      Message.findOne = () => ({
        select: () => ({
          lean: async () => ({ _id: MSG_ID, sender: USER_B, isDeleted: false }),
        }),
      });
      await assert.rejects(
        () => deleteMessage({ conversationKey: CONV_KEY, messageId: MSG_ID, senderId: USER_A }),
        (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
      );

      // Already deleted rejected
      Message.findOne = () => ({
        select: () => ({
          lean: async () => ({ _id: MSG_ID, sender: USER_A, isDeleted: true }),
        }),
      });
      await assert.rejects(
        () => deleteMessage({ conversationKey: CONV_KEY, messageId: MSG_ID, senderId: USER_A }),
        (err) => err.statusCode === 400 && err.code === 'MESSAGE_ALREADY_DELETED'
      );

      // Valid soft delete overwrites content with placeholder
      Message.findOne = () => ({
        select: () => ({
          lean: async () => ({ _id: MSG_ID, sender: USER_A, isDeleted: false }),
        }),
      });
      Message.findOneAndUpdate = (filter, update) => {
        assert.deepEqual(filter.isDeleted, { $ne: true });
        assert.equal(update.$set.isDeleted, true);
        assert.equal(update.$set.content, DELETED_MESSAGE_PLACEHOLDER);
        assert.ok(update.$set.deletedAt instanceof Date);
        return {
          _id: MSG_ID,
          conversationKey: CONV_KEY,
          sender: USER_A,
          recipient: USER_B,
          content: update.$set.content,
          isDeleted: true,
          deletedAt: update.$set.deletedAt,
          editedAt: new Date(),
          clientMessageId: 'cid-secret',
          status: 'read',
          createdAt,
        };
      };

      const deleted = await deleteMessage({
        conversationKey: CONV_KEY,
        messageId: MSG_ID,
        senderId: USER_A,
      });
      assert.equal(deleted.isDeleted, true);
      assert.equal(deleted.content, DELETED_MESSAGE_PLACEHOLDER);
      assert.equal(deleted.editedAt, null);
      assert.equal(deleted.clientMessageId, null);
      assert.equal(deleted.createdAt.toISOString(), createdAt.toISOString());

      // serializeMessage independently redacts original content if isDeleted is true
      const redacted = serializeMessage({
        _id: MSG_ID,
        conversationKey: CONV_KEY,
        sender: USER_A,
        recipient: USER_B,
        content: 'TOP SECRET ORIGINAL TEXT',
        isDeleted: true,
        deletedAt: new Date(),
        editedAt: new Date(),
        clientMessageId: 'cid-99',
      });
      assert.equal(redacted.content, DELETED_MESSAGE_PLACEHOLDER);
      assert.equal(redacted.editedAt, null);
      assert.equal(redacted.clientMessageId, null);

      // Controller 200 envelope
      const dRes = createMockRes();
      await deleteMessageHandler(
        {
          user: { id: USER_A },
          validated: { params: { conversationKey: CONV_KEY, messageId: MSG_ID } },
        },
        dRes,
        (e) => {
          throw e;
        }
      );
      assert.equal(dRes.statusCode, 200);
      assert.equal(dRes.body.data.message.content, DELETED_MESSAGE_PLACEHOLDER);
    } finally {
      User.findById = origUserFindById;
      Message.findOne = origMsgFindOne;
      Message.findOneAndUpdate = origMsgFindOneAndUpdate;
    }
  });
});
