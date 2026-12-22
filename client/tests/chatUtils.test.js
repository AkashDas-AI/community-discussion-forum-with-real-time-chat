import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyDeletedMessage,
  applyDeliveryReceipt,
  applyEditedMessage,
  applyReadReceipt,
  clearConversationUnread,
  DELETED_MESSAGE_PLACEHOLDER,
  deriveSocketUrl,
  generateClientMessageId,
  getMessageStatusLabel,
  mergeMessage,
  mergeMessageHistory,
  updateConversationLastMessage,
  updateConversationPresence,
  updateConversationWithMessage,
  upsertConversation,
  validateMessageContent,
} from '../src/utils/chatUtils.js';
import {
  connectChatSocket,
  createChatSocketOptions,
  disconnectChatSocket,
  getChatSocket,
  resetSocketClientForTesting,
} from '../src/sockets/socketClient.js';

describe('Socket.IO client options & lifecycle', () => {
  it('derives socket origin and configures withCredentials without query tokens', () => {
    assert.equal(deriveSocketUrl('http://localhost:5000/api/v1'), 'http://localhost:5000');
    assert.equal(deriveSocketUrl('https://chat.example.com/api/v1/'), 'https://chat.example.com');

    const opts = createChatSocketOptions();
    assert.equal(opts.withCredentials, true);
    assert.equal(opts.autoConnect, false);
    assert.equal(opts.query, undefined);
  });

  it('maintains a singleton socket and cleans up listeners on disconnect', () => {
    resetSocketClientForTesting();
    let createdCount = 0;
    let connected = false;
    let listenersRemoved = false;
    let disconnected = false;

    const fakeFactory = () => {
      createdCount += 1;
      return {
        get connected() {
          return connected;
        },
        connect() {
          connected = true;
        },
        disconnect() {
          connected = false;
          disconnected = true;
        },
        removeAllListeners() {
          listenersRemoved = true;
        },
      };
    };

    const s1 = getChatSocket(fakeFactory);
    const s2 = connectChatSocket(fakeFactory);
    assert.equal(s1, s2);
    assert.equal(createdCount, 1);
    assert.equal(connected, true);

    disconnectChatSocket();
    assert.equal(listenersRemoved, true);
    assert.equal(disconnected, true);
  });
});

describe('chatUtils message merging, receipts, presence, and conversations', () => {
  it('validates message content and generates unique clientMessageIds', () => {
    assert.equal(validateMessageContent('   ').isValid, false);
    assert.equal(validateMessageContent('x'.repeat(4001)).isValid, false);
    assert.deepEqual(validateMessageContent('  Hello  '), {
      isValid: true,
      error: '',
      content: 'Hello',
    });

    const id1 = generateClientMessageId();
    const id2 = generateClientMessageId();
    assert.ok(id1 && id2 && id1 !== id2);
  });

  it('deduplicates messages, reconciles pending with persisted, sorts chronologically, and prevents status regression', () => {
    const optimistic = {
      id: null,
      clientMessageId: 'cid-1',
      conversationKey: 'a:b',
      senderId: 'a',
      content: 'Hey',
      status: 'pending',
      createdAt: '2026-12-22T10:00:00.000Z',
    };

    const persisted = {
      id: 'm1',
      clientMessageId: 'cid-1',
      conversationKey: 'a:b',
      senderId: 'a',
      content: 'Hey',
      status: 'read',
      readAt: '2026-12-22T10:00:05.000Z',
      createdAt: '2026-12-22T10:00:01.000Z',
    };

    const afterPersist = mergeMessage([optimistic], persisted);
    assert.equal(afterPersist.length, 1);
    assert.equal(afterPersist[0].id, 'm1');
    assert.equal(afterPersist[0].status, 'read');

    // Stale 'sent' ack must NOT regress 'read'
    const afterStaleAck = mergeMessage(afterPersist, {
      id: 'm1',
      clientMessageId: 'cid-1',
      status: 'sent',
    });
    assert.equal(afterStaleAck[0].status, 'read');

    // Earlier message merged into history stays chronologically sorted
    const history = mergeMessageHistory(afterStaleAck, [
      { id: 'm0', content: 'First', createdAt: '2026-12-22T09:59:00.000Z' },
    ]);
    assert.deepEqual(
      history.map((m) => m.id),
      ['m0', 'm1']
    );
  });

  it('applies delivery and read receipts without regressing read messages', () => {
    const msgs = [
      { id: 'm1', senderId: 'u1', recipientId: 'u2', status: 'sent' },
      { id: 'm2', senderId: 'u1', recipientId: 'u2', status: 'read' },
    ];

    const delivered = applyDeliveryReceipt(msgs, {
      messageId: 'm1',
      deliveredAt: '2026-12-22T10:01:00.000Z',
    });
    assert.equal(delivered[0].status, 'delivered');

    const noRegress = applyDeliveryReceipt(delivered, {
      messageId: 'm2',
      deliveredAt: '2026-12-22T10:01:00.000Z',
    });
    assert.equal(noRegress[1].status, 'read');

    const readAll = applyReadReceipt(
      noRegress,
      { readerId: 'u2', readAt: '2026-12-22T10:02:00.000Z' },
      'u1'
    );
    assert.equal(readAll[0].status, 'read');
    assert.equal(getMessageStatusLabel(readAll[0].status), 'Read');
    assert.equal(getMessageStatusLabel('failed'), 'Failed');
  });

  it('updates peer presence, conversation ordering, and unread counts accurately', () => {
    const convs = [
      {
        conversationKey: 'u1:u2',
        peer: { id: 'u2', fullName: 'Bob', isOnline: false },
        unreadCount: 0,
      },
      {
        conversationKey: 'u1:u3',
        peer: { id: 'u3', fullName: 'Cara', isOnline: false },
        unreadCount: 2,
      },
    ];

    const onlineUpdated = updateConversationPresence(convs, {
      userId: 'u2',
      isOnline: true,
      lastSeenAt: null,
    });
    assert.equal(onlineUpdated[0].peer.isOnline, true);
    assert.equal(onlineUpdated[1].peer.isOnline, false);

    // Incoming message in inactive conversation bumps unread and moves to top
    const reordered = updateConversationWithMessage(
      onlineUpdated,
      { conversationKey: 'u1:u3', senderId: 'u3', content: 'Ping' },
      'u1',
      'u1:u2'
    );
    assert.equal(reordered[0].conversationKey, 'u1:u3');
    assert.equal(reordered[0].unreadCount, 3);

    const cleared = clearConversationUnread(reordered, 'u1:u3');
    assert.equal(cleared[0].unreadCount, 0);

    // upsertConversation inserts new conversation at top and deduplicates existing ones
    const added = upsertConversation(cleared, {
      conversationKey: 'u1:u4',
      peer: { id: 'u4', fullName: 'Dev', isOnline: true },
      unreadCount: 0,
    });
    assert.equal(added.length, 3);
    assert.equal(added[0].conversationKey, 'u1:u4');

    const reused = upsertConversation(added, {
      conversationKey: 'u1:u2',
      peer: { id: 'u2', fullName: 'Bob', isOnline: true },
    });
    assert.equal(reused.length, 3);
    assert.equal(reused[0].conversationKey, 'u1:u2');
    assert.equal(reused[0].peer.isOnline, true);
  });

  it('applies edited and deleted message updates without regressing status or leaking content', () => {
    const msgs = [
      {
        id: 'm1',
        conversationKey: 'u1:u2',
        content: 'Original text',
        status: 'read',
        isDeleted: false,
        editedAt: null,
        clientMessageId: 'cid-1',
        createdAt: '2026-12-22T10:00:00.000Z',
      },
      {
        id: 'm2',
        conversationKey: 'u1:u2',
        content: DELETED_MESSAGE_PLACEHOLDER,
        status: 'delivered',
        isDeleted: true,
        deletedAt: '2026-12-22T10:05:00.000Z',
      },
    ];

    const edited = applyEditedMessage(msgs, {
      id: 'm1',
      content: 'Edited text',
      editedAt: '2026-12-22T10:02:00.000Z',
      status: 'sent',
    });
    assert.equal(edited[0].content, 'Edited text');
    assert.equal(edited[0].editedAt, '2026-12-22T10:02:00.000Z');
    assert.equal(edited[0].status, 'read'); // no regression

    // Deleted message ignores edits
    const ignoreDeletedEdit = applyEditedMessage(edited, {
      id: 'm2',
      content: 'Should not apply',
      editedAt: '2026-12-22T10:06:00.000Z',
    });
    assert.equal(ignoreDeletedEdit[1].content, DELETED_MESSAGE_PLACEHOLDER);

    // Soft-delete replaces content and clears metadata while preserving id & createdAt
    const deleted = applyDeletedMessage(ignoreDeletedEdit, {
      id: 'm1',
      deletedAt: '2026-12-22T10:10:00.000Z',
    });
    assert.equal(deleted[0].id, 'm1');
    assert.equal(deleted[0].isDeleted, true);
    assert.equal(deleted[0].content, DELETED_MESSAGE_PLACEHOLDER);
    assert.equal(deleted[0].editedAt, null);
    assert.equal(deleted[0].clientMessageId, null);
    assert.equal(deleted[0].createdAt, '2026-12-22T10:00:00.000Z');

    // Conversation lastMessage updates only when message id matches
    const convs = [
      {
        conversationKey: 'u1:u2',
        lastMessage: { id: 'm1', content: 'Original text', isDeleted: false },
      },
      {
        conversationKey: 'u1:u3',
        lastMessage: { id: 'm9', content: 'Unrelated', isDeleted: false },
      },
    ];
    const afterLastEdit = updateConversationLastMessage(convs, {
      conversationKey: 'u1:u2',
      id: 'm1',
      content: 'Edited text',
      editedAt: '2026-12-22T10:02:00.000Z',
      isDeleted: false,
    });
    assert.equal(afterLastEdit[0].lastMessage.content, 'Edited text');
    assert.equal(afterLastEdit[1].lastMessage.content, 'Unrelated');

    const afterLastDelete = updateConversationLastMessage(afterLastEdit, {
      conversationKey: 'u1:u2',
      id: 'm1',
      content: 'Original leak attempt',
      isDeleted: true,
      deletedAt: '2026-12-22T10:10:00.000Z',
    });
    assert.equal(afterLastDelete[0].lastMessage.content, DELETED_MESSAGE_PLACEHOLDER);
    assert.equal(afterLastDelete[0].lastMessage.isDeleted, true);
    assert.equal(afterLastDelete[0].lastMessage.editedAt, null);

    // Non-matching message id leaves conversation untouched
    const ignored = updateConversationLastMessage(afterLastDelete, {
      conversationKey: 'u1:u2',
      id: 'older-msg',
      content: 'Old edit',
      isDeleted: false,
    });
    assert.equal(ignored[0].lastMessage.content, DELETED_MESSAGE_PLACEHOLDER);
  });
});
