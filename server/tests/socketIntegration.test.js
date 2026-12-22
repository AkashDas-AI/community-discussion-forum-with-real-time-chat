import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { io as createClient } from '../../client/node_modules/socket.io-client/build/esm/index.js';
import { env } from '../src/config/env.js';
import { Session, User } from '../src/models/index.js';
import {
  buildConversationKey,
  getConversationRoom,
  getUserRoom,
} from '../src/services/chat.service.js';
import {
  closeSocketServer,
  getSocketServer,
  initSocketServer,
} from '../src/sockets/index.js';
import {
  isUserOnline,
  resetPresenceForTesting,
} from '../src/sockets/presence.js';
import { signAccessToken } from '../src/utils/tokens.js';

const USER_A = '507f1f77bcf86cd799439011';
const USER_B = '507f1f77bcf86cd799439012';
const USER_C = '507f1f77bcf86cd799439013';
const SESSION_A1 = '507f1f77bcf86cd799439101';
const SESSION_A2 = '507f1f77bcf86cd799439102';
const SESSION_B = '507f1f77bcf86cd799439103';
const SESSION_C = '507f1f77bcf86cd799439104';
const SESSION_REVOKED = '507f1f77bcf86cd799439199';
const CONV_KEY = buildConversationKey(USER_A, USER_B);

const USERS_BY_ID = new Map([
  [
    USER_A,
    {
      _id: USER_A,
      fullName: 'Akash Das',
      username: 'akash',
      email: 'akash@example.com',
      role: 'user',
      isActive: true,
      isDeleted: false,
    },
  ],
  [
    USER_B,
    {
      _id: USER_B,
      fullName: 'Bob Dev',
      username: 'bob',
      email: 'bob@example.com',
      role: 'user',
      isActive: true,
      isDeleted: false,
    },
  ],
  [
    USER_C,
    {
      _id: USER_C,
      fullName: 'Cara Outsider',
      username: 'cara',
      email: 'cara@example.com',
      role: 'user',
      isActive: true,
      isDeleted: false,
    },
  ],
]);

const VALID_SESSIONS = new Set([SESSION_A1, SESSION_A2, SESSION_B, SESSION_C]);

function makeCookieHeader(userId, sessionId) {
  const token = signAccessToken({ userId, sessionId });
  return `${env.auth.accessCookieName}=${token}`;
}

function waitForEvent(socket, eventName, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, onEvent);
      reject(new Error(`Timed out waiting for event "${eventName}" after ${timeoutMs}ms`));
    }, timeoutMs);
    const onEvent = (payload) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(eventName, onEvent);
  });
}

function expectNoEvent(socket, eventName, waitMs = 150) {
  return new Promise((resolve, reject) => {
    const onEvent = (payload) => {
      clearTimeout(timer);
      reject(
        new Error(
          `Expected no "${eventName}" event within ${waitMs}ms, but received: ${JSON.stringify(payload)}`
        )
      );
    };
    const timer = setTimeout(() => {
      socket.off(eventName, onEvent);
      resolve();
    }, waitMs);
    socket.once(eventName, onEvent);
  });
}

function emitWithAck(socket, eventName, payload, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for ack on "${eventName}" after ${timeoutMs}ms`));
    }, timeoutMs);
    socket.emit(eventName, payload, (ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

function connectSocket(baseUrl, { origin = env.clientUrl, cookie = '' } = {}, activeClients = []) {
  const extraHeaders = {};
  if (origin !== null && origin !== undefined) {
    extraHeaders.origin = origin;
  }
  if (cookie) {
    extraHeaders.cookie = cookie;
  }

  const client = createClient(baseUrl, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    timeout: 3000,
    extraHeaders,
  });
  activeClients.push(client);
  return client;
}

function waitForConnect(client, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    if (client.connected) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Socket connect timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    const onConnect = () => {
      cleanup();
      resolve();
    };
    const onError = (err) => {
      cleanup();
      reject(err);
    };
    const cleanup = () => {
      clearTimeout(timer);
      client.off('connect', onConnect);
      client.off('connect_error', onError);
    };
    client.once('connect', onConnect);
    client.once('connect_error', onError);
  });
}

function waitForConnectError(client, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Expected connect_error within ${timeoutMs}ms`));
    }, timeoutMs);
    const onError = (err) => {
      cleanup();
      resolve(err);
    };
    const onConnect = () => {
      cleanup();
      reject(new Error('Expected connection rejection, but socket connected'));
    };
    const cleanup = () => {
      clearTimeout(timer);
      client.off('connect_error', onError);
      client.off('connect', onConnect);
    };
    client.once('connect_error', onError);
    client.once('connect', onConnect);
  });
}

function disconnectClient(client) {
  return new Promise((resolve) => {
    if (!client) {
      resolve();
      return;
    }
    if (!client.connected) {
      client.removeAllListeners();
      client.close();
      resolve();
      return;
    }
    client.once('disconnect', () => {
      client.removeAllListeners();
      resolve();
    });
    client.disconnect();
  });
}

describe('Live Socket.IO integration tests', () => {
  let httpServer;
  let baseUrl;
  let origSessionFindOne;
  let origUserFindById;
  const activeClients = [];

  before(async () => {
    resetPresenceForTesting();
    origSessionFindOne = Session.findOne;
    origUserFindById = User.findById;

    Session.findOne = (filter) => ({
      lean: async () =>
        VALID_SESSIONS.has(String(filter?._id))
          ? { _id: String(filter._id), user: String(filter.user), isRevoked: false }
          : null,
    });
    User.findById = async (id) => USERS_BY_ID.get(String(id)) || null;

    httpServer = http.createServer();
    initSocketServer(httpServer);
    await new Promise((resolve, reject) => {
      httpServer.once('error', reject);
      httpServer.listen(0, '127.0.0.1', () => {
        const { port } = httpServer.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    while (activeClients.length > 0) {
      const client = activeClients.pop();
      await disconnectClient(client);
    }
    await closeSocketServer();
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(() => resolve()));
    }
    Session.findOne = origSessionFindOne;
    User.findById = origUserFindById;
    resetPresenceForTesting();
  });

  it('rejects untrusted Origin, missing cookie, and revoked session handshakes', async () => {
    const badOrigin = connectSocket(
      baseUrl,
      { origin: 'https://attacker.example', cookie: makeCookieHeader(USER_A, SESSION_A1) },
      activeClients
    );
    await waitForConnectError(badOrigin);
    assert.equal(badOrigin.connected, false);

    const missingCookie = connectSocket(baseUrl, { origin: env.clientUrl }, activeClients);
    const missingErr = await waitForConnectError(missingCookie);
    assert.equal(missingErr.data?.code, 'AUTHENTICATION_REQUIRED');

    const revoked = connectSocket(
      baseUrl,
      { origin: env.clientUrl, cookie: makeCookieHeader(USER_A, SESSION_REVOKED) },
      activeClients
    );
    const revokedErr = await waitForConnectError(revoked);
    assert.equal(revokedErr.data?.code, 'SESSION_INVALID');

    await disconnectClient(badOrigin);
    await disconnectClient(missingCookie);
    await disconnectClient(revoked);
  });

  it('handles multi-tab presence, personal-room notifications, chat broadcasts, leave isolation, and reconnect', async () => {
    const clientA1 = connectSocket(
      baseUrl,
      { origin: env.clientUrl, cookie: makeCookieHeader(USER_A, SESSION_A1) },
      activeClients
    );
    const clientA2 = connectSocket(
      baseUrl,
      { origin: env.clientUrl, cookie: makeCookieHeader(USER_A, SESSION_A2) },
      activeClients
    );
    const clientB = connectSocket(
      baseUrl,
      { origin: env.clientUrl, cookie: makeCookieHeader(USER_B, SESSION_B) },
      activeClients
    );
    const clientC = connectSocket(
      baseUrl,
      { origin: env.clientUrl, cookie: makeCookieHeader(USER_C, SESSION_C) },
      activeClients
    );

    await Promise.all([
      waitForConnect(clientA1),
      waitForConnect(clientA2),
      waitForConnect(clientB),
      waitForConnect(clientC),
    ]);

    assert.equal(isUserOnline(USER_A), true);
    assert.equal(isUserOnline(USER_B), true);
    assert.equal(isUserOnline(USER_C), true);

    const io = getSocketServer();

    // 1. Personal-room notification delivery reaches both tabs of USER_A only
    const notifNew = {
      id: '507f1f77bcf86cd799439201',
      type: 'comment',
      message: 'Bob commented on your discussion',
      entityType: 'Discussion',
      entityId: '507f1f77bcf86cd799439031',
      isRead: false,
      readAt: null,
    };
    const pNewA1 = waitForEvent(clientA1, 'notification:new');
    const pNewA2 = waitForEvent(clientA2, 'notification:new');
    const pNoNewB = expectNoEvent(clientB, 'notification:new');
    io.to(getUserRoom(USER_A)).emit('notification:new', notifNew);
    const [rNewA1, rNewA2] = await Promise.all([pNewA1, pNewA2, pNoNewB]);
    assert.equal(rNewA1.id, notifNew.id);
    assert.equal(rNewA2.id, notifNew.id);

    const pReadA1 = waitForEvent(clientA1, 'notification:read');
    const pReadA2 = waitForEvent(clientA2, 'notification:read');
    io.to(getUserRoom(USER_A)).emit('notification:read', {
      notificationId: notifNew.id,
      readAt: '2026-12-23T00:00:00.000Z',
    });
    const [rReadA1, rReadA2] = await Promise.all([pReadA1, pReadA2]);
    assert.equal(rReadA1.notificationId, notifNew.id);
    assert.equal(rReadA2.notificationId, notifNew.id);

    const pAllA1 = waitForEvent(clientA1, 'notification:all_read');
    const pAllA2 = waitForEvent(clientA2, 'notification:all_read');
    io.to(getUserRoom(USER_A)).emit('notification:all_read', {
      modifiedCount: 1,
      readAt: '2026-12-23T00:01:00.000Z',
    });
    const [rAllA1, rAllA2] = await Promise.all([pAllA1, pAllA2]);
    assert.equal(rAllA1.modifiedCount, 1);
    assert.equal(rAllA2.modifiedCount, 1);

    // 2. Conversation join authorization & room-scoped message broadcasts
    const rejectAck = await emitWithAck(clientC, 'conversation:join', {
      conversationKey: CONV_KEY,
    });
    assert.equal(rejectAck.ok, false);
    assert.equal(rejectAck.error.code, 'FORBIDDEN');

    const [joinA1, joinA2, joinB] = await Promise.all([
      emitWithAck(clientA1, 'conversation:join', { conversationKey: CONV_KEY }),
      emitWithAck(clientA2, 'conversation:join', { conversationKey: CONV_KEY }),
      emitWithAck(clientB, 'conversation:join', { conversationKey: CONV_KEY }),
    ]);
    assert.equal(joinA1.ok, true);
    assert.equal(joinA2.ok, true);
    assert.equal(joinB.ok, true);

    const editedPayload = {
      id: '507f1f77bcf86cd799439301',
      conversationKey: CONV_KEY,
      content: 'Edited live message',
      editedAt: '2026-12-23T00:02:00.000Z',
      isDeleted: false,
    };
    const pUpdA1 = waitForEvent(clientA1, 'message:updated');
    const pUpdB = waitForEvent(clientB, 'message:updated');
    const pNoUpdC = expectNoEvent(clientC, 'message:updated');
    io.to(getConversationRoom(CONV_KEY)).emit('message:updated', editedPayload);
    const [rUpdA1, rUpdB] = await Promise.all([pUpdA1, pUpdB, pNoUpdC]);
    assert.equal(rUpdA1.content, editedPayload.content);
    assert.equal(rUpdB.content, editedPayload.content);

    // Leaving room prevents subsequent room broadcasts from reaching clientB
    const leaveAck = await emitWithAck(clientB, 'conversation:leave', {
      conversationKey: CONV_KEY,
    });
    assert.equal(leaveAck.ok, true);

    const deletedPayload = {
      id: '507f1f77bcf86cd799439301',
      conversationKey: CONV_KEY,
      content: 'This message was deleted',
      isDeleted: true,
    };
    const pDelA1 = waitForEvent(clientA1, 'message:deleted');
    const pNoDelB = expectNoEvent(clientB, 'message:deleted');
    io.to(getConversationRoom(CONV_KEY)).emit('message:deleted', deletedPayload);
    const [rDelA1] = await Promise.all([pDelA1, pNoDelB]);
    assert.equal(rDelA1.isDeleted, true);

    // 3. Disconnecting one of two tabs keeps USER_A online; closing final tab emits offline
    const pNoOffline = expectNoEvent(clientB, 'presence:update');
    await disconnectClient(clientA1);
    await pNoOffline;
    assert.equal(isUserOnline(USER_A), true);

    const pOffline = waitForEvent(clientB, 'presence:update');
    await disconnectClient(clientA2);
    const offlineEvent = await pOffline;
    assert.equal(offlineEvent.userId, USER_A);
    assert.equal(offlineEvent.isOnline, false);
    assert.equal(isUserOnline(USER_A), false);

    // 4. Reconnecting a new socket for USER_A authenticates cleanly
    const reconnectedA = connectSocket(
      baseUrl,
      { origin: env.clientUrl, cookie: makeCookieHeader(USER_A, SESSION_A1) },
      activeClients
    );
    await waitForConnect(reconnectedA);
    assert.equal(isUserOnline(USER_A), true);

    await disconnectClient(reconnectedA);
    await disconnectClient(clientB);
    await disconnectClient(clientC);
  });
});
