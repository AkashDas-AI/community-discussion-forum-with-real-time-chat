import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyAllNotificationsRead,
  applyNotificationRead,
  formatUnreadBadge,
  getNotificationActorName,
  mergeNotification,
  mergeNotificationList,
  reconcileUnreadCount,
  resolveNotificationRoute,
} from '../src/utils/notificationUtils.js';
import {
  connectChatSocket,
  disconnectChatSocket,
  resetSocketClientForTesting,
} from '../src/sockets/socketClient.js';

const DISC_ID = '507f1f77bcf86cd799439031';

describe('notificationUtils', () => {
  it('resolves actor names with Deleted User fallback', () => {
    assert.equal(getNotificationActorName({ fullName: 'Bob Dev', username: 'bob' }), 'Bob Dev');
    assert.equal(getNotificationActorName({ username: 'bob' }), 'bob');
    assert.equal(getNotificationActorName(null), 'Deleted User');
    assert.equal(getNotificationActorName({}), 'Deleted User');
  });

  it('resolves only safe Discussion routes and rejects arbitrary or invalid targets', () => {
    assert.equal(
      resolveNotificationRoute({ entityType: 'Discussion', entityId: DISC_ID }),
      `/discussions/${DISC_ID}`
    );
    assert.equal(
      resolveNotificationRoute({ entityType: 'Discussion', entityId: 'not-an-object-id' }),
      null
    );
    assert.equal(
      resolveNotificationRoute({ entityType: 'Comment', entityId: DISC_ID }),
      null
    );
    assert.equal(
      resolveNotificationRoute({ entityType: 'External', entityId: 'https://evil.example' }),
      null
    );
    assert.equal(resolveNotificationRoute(null), null);
  });

  it('deduplicates incoming notifications and sorts newest first', () => {
    const older = {
      id: 'n1',
      message: 'Older',
      isRead: false,
      createdAt: '2026-12-22T10:00:00.000Z',
    };
    const newer = {
      id: 'n2',
      message: 'Newer',
      isRead: false,
      createdAt: '2026-12-22T11:00:00.000Z',
    };

    const merged = mergeNotification([older], newer);
    assert.deepEqual(merged.map((n) => n.id), ['n2', 'n1']);

    // Duplicate ID updates in place without duplicating length
    const updated = mergeNotification(merged, { ...older, isRead: true });
    assert.equal(updated.length, 2);
    assert.equal(updated.find((n) => n.id === 'n1').isRead, true);

    const listMerged = mergeNotificationList(updated, [newer, { id: 'n3', createdAt: '2026-12-22T12:00:00.000Z' }]);
    assert.deepEqual(listMerged.map((n) => n.id), ['n3', 'n2', 'n1']);
  });

  it('applies individual read and mark-all-read updates accurately', () => {
    const list = [
      { id: 'n1', isRead: false, readAt: null },
      { id: 'n2', isRead: true, readAt: '2026-12-22T09:00:00.000Z' },
    ];

    const first = applyNotificationRead(list, {
      notificationId: 'n1',
      readAt: '2026-12-22T12:00:00.000Z',
    });
    assert.equal(first.wasUnread, true);
    assert.equal(first.notifications[0].isRead, true);

    // Repeating read on already-read item does not report wasUnread again
    const repeat = applyNotificationRead(first.notifications, {
      notificationId: 'n1',
      readAt: '2026-12-22T12:05:00.000Z',
    });
    assert.equal(repeat.wasUnread, false);

    // Mark all read preserves existing readAt timestamps
    const allRead = applyAllNotificationsRead(list, '2026-12-22T13:00:00.000Z');
    assert.equal(allRead[0].isRead, true);
    assert.equal(allRead[0].readAt, '2026-12-22T13:00:00.000Z');
    assert.equal(allRead[1].readAt, '2026-12-22T09:00:00.000Z');
  });

  it('reconciles unread counts safely and formats badge text', () => {
    assert.equal(reconcileUnreadCount(0, -1), 0);
    assert.equal(reconcileUnreadCount(3, -1), 2);
    assert.equal(reconcileUnreadCount(2, 1), 3);
    assert.equal(reconcileUnreadCount('bad', 2), 2);

    assert.equal(formatUnreadBadge(0), '');
    assert.equal(formatUnreadBadge(7), '7');
    assert.equal(formatUnreadBadge(105), '99+');
  });
});

describe('Shared Socket.IO lifecycle (notification + chat)', () => {
  it('keeps singleton connected across listener cleanup and disconnects only on logout', () => {
    resetSocketClientForTesting();
    let connected = false;
    let disconnectCalls = 0;
    const listeners = new Map();

    const fakeFactory = () => ({
      get connected() {
        return connected;
      },
      connect() {
        connected = true;
      },
      disconnect() {
        connected = false;
        disconnectCalls += 1;
      },
      on(event, fn) {
        listeners.set(event, [...(listeners.get(event) || []), fn]);
      },
      off(event, fn) {
        listeners.set(
          event,
          (listeners.get(event) || []).filter((h) => h !== fn)
        );
      },
      removeAllListeners() {
        listeners.clear();
      },
    });

    const appSocket = connectChatSocket(fakeFactory);
    const notifHandler = () => {};
    appSocket.on('notification:new', notifHandler);

    // ChatPage mounts and reuses the same connected socket
    const chatSocket = connectChatSocket(fakeFactory);
    assert.equal(chatSocket, appSocket);
    const chatHandler = () => {};
    chatSocket.on('message:new', chatHandler);

    // ChatPage unmounts: removes only its own listener, keeps socket connected
    chatSocket.off('message:new', chatHandler);
    assert.equal(connected, true);
    assert.equal(disconnectCalls, 0);
    assert.equal(listeners.get('notification:new').length, 1);
    assert.equal(listeners.get('message:new').length, 0);

    // Logout disconnects shared singleton cleanly
    disconnectChatSocket();
    assert.equal(connected, false);
    assert.equal(disconnectCalls, 1);
    assert.equal(listeners.size, 0);
  });
});
