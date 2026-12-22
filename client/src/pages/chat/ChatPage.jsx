import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, PageHeader } from '../../components/common/index.js';
import ChatWindow from '../../components/chat/ChatWindow.jsx';
import ConversationList from '../../components/chat/ConversationList.jsx';
import NewConversationModal from '../../components/chat/NewConversationModal.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  formatChatError,
  initiateConversationRequest,
  listConversationsRequest,
  listMessagesRequest,
} from '../../services/chatService.js';
import { connectChatSocket } from '../../sockets/socketClient.js';
import {
  MESSAGES_PAGE_LIMIT,
  applyDeletedMessage,
  applyDeliveryReceipt,
  applyEditedMessage,
  applyReadReceipt,
  clearConversationUnread,
  generateClientMessageId,
  mergeMessage,
  mergeMessageHistory,
  updateConversationLastMessage,
  updateConversationPresence,
  updateConversationWithMessage,
  upsertConversation,
} from '../../utils/chatUtils.js';

export default function ChatPage() {
  const { user, isAuthenticated } = useAuth();
  const currentUserId = user?.id || null;
  const isEmailVerified = Boolean(user?.emailVerified);

  const [conversations, setConversations] = useState([]);
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [conversationsError, setConversationsError] = useState('');
  const [convReloadTick, setConvReloadTick] = useState(0);

  const [activeConversationKey, setActiveConversationKey] = useState(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [messagesByConv, setMessagesByConv] = useState({});
  const [paginationByConv, setPaginationByConv] = useState({});
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [messagesError, setMessagesError] = useState('');
  const [msgReloadTick, setMsgReloadTick] = useState(0);

  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [socketNotice, setSocketNotice] = useState('');
  const [typingByConv, setTypingByConv] = useState({});
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [isStartingChat, setIsStartingChat] = useState(false);
  const [startChatError, setStartChatError] = useState('');

  const socketRef = useRef(null);
  const activeKeyRef = useRef(null);
  const prevRoomRef = useRef(null);
  const historySeqRef = useRef(0);
  const ackedDeliveredIdsRef = useRef(new Set());
  const ackedReadIdsRef = useRef(new Set());

  useEffect(() => {
    activeKeyRef.current = activeConversationKey;
  }, [activeConversationKey]);

  // 1. Fetch conversation list from REST API
  useEffect(() => {
    if (!isAuthenticated) return;
    const controller = new AbortController();

    async function fetchConversations() {
      setIsLoadingConversations(true);
      setConversationsError('');
      try {
        const list = await listConversationsRequest({ signal: controller.signal });
        if (controller.signal.aborted) return;
        setConversations(list);
        setActiveConversationKey((prev) =>
          prev && list.some((c) => c.conversationKey === prev)
            ? prev
            : list[0]?.conversationKey || null
        );
      } catch (err) {
        const parsed = formatChatError(err, 'Unable to load conversations.');
        if (parsed.isCanceled) return;
        setConversationsError(parsed.message);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingConversations(false);
        }
      }
    }

    fetchConversations();
    return () => controller.abort();
  }, [isAuthenticated, convReloadTick]);

  // 2. Attach chat-specific listeners to the shared authenticated socket singleton
  // (AppLayout / NotificationProvider owns connect/disconnect lifecycle.)
  useEffect(() => {
    if (!isAuthenticated || !currentUserId) {
      socketRef.current = null;
      setConnectionStatus('disconnected');
      return undefined;
    }

    setConnectionStatus('connecting');
    setSocketNotice('');
    const socket = connectChatSocket();
    socketRef.current = socket;

    const handleConnect = () => {
      setConnectionStatus('connected');
      setSocketNotice('');
      if (activeKeyRef.current) {
        socket.emit('conversation:join', { conversationKey: activeKeyRef.current });
      }
      // Reconcile latest state after reconnect
      setConvReloadTick((t) => t + 1);
      if (activeKeyRef.current) {
        setMsgReloadTick((t) => t + 1);
      }
    };

    const handleDisconnect = () => {
      setConnectionStatus('disconnected');
    };

    const handleReconnectAttempt = () => {
      setConnectionStatus('reconnecting');
    };

    const handleConnectError = () => {
      setConnectionStatus('disconnected');
      setSocketNotice('Unable to connect to real-time chat. Retrying automatically...');
    };

    const handleChatError = (err) => {
      if (err?.message) {
        setSocketNotice(err.message);
      }
    };

    const handleNewMessage = (message) => {
      if (!message?.conversationKey) return;
      const isIncoming = String(message.senderId) !== String(currentUserId);
      const isViewing =
        message.conversationKey === activeKeyRef.current &&
        (typeof document === 'undefined' || document.visibilityState === 'visible');

      setMessagesByConv((prev) => ({
        ...prev,
        [message.conversationKey]: mergeMessage(
          prev[message.conversationKey] || [],
          message
        ),
      }));

      setConversations((prev) =>
        updateConversationWithMessage(
          prev,
          message,
          currentUserId,
          isViewing ? activeKeyRef.current : null
        )
      );

      if (isIncoming && message.id && !ackedDeliveredIdsRef.current.has(message.id)) {
        ackedDeliveredIdsRef.current.add(message.id);
        socket.emit('message:delivered', {
          conversationKey: message.conversationKey,
          messageId: message.id,
        });
      }

      if (isIncoming && isViewing && message.id && !ackedReadIdsRef.current.has(message.id)) {
        ackedReadIdsRef.current.add(message.id);
        socket.emit('message:read', {
          conversationKey: message.conversationKey,
          messageIds: [message.id],
        });
      }
    };

    const handleMessageAck = (ack) => {
      if (!ack?.conversationKey || !ack?.messageId) return;
      setMessagesByConv((prev) => ({
        ...prev,
        [ack.conversationKey]: mergeMessage(prev[ack.conversationKey] || [], {
          id: ack.messageId,
          clientMessageId: ack.clientMessageId,
          conversationKey: ack.conversationKey,
          status: ack.status || 'sent',
        }),
      }));
    };

    const handleDeliveryReceipt = (receipt) => {
      if (!receipt?.conversationKey) return;
      setMessagesByConv((prev) => ({
        ...prev,
        [receipt.conversationKey]: applyDeliveryReceipt(
          prev[receipt.conversationKey] || [],
          receipt
        ),
      }));
    };

    const handleReadReceipt = (receipt) => {
      if (!receipt?.conversationKey) return;
      setMessagesByConv((prev) => ({
        ...prev,
        [receipt.conversationKey]: applyReadReceipt(
          prev[receipt.conversationKey] || [],
          receipt,
          currentUserId
        ),
      }));
    };

    const handleTypingStart = ({ conversationKey, userId }) => {
      if (!conversationKey || String(userId) === String(currentUserId)) return;
      setTypingByConv((prev) => ({ ...prev, [conversationKey]: true }));
    };

    const handleTypingStop = ({ conversationKey, userId }) => {
      if (!conversationKey || String(userId) === String(currentUserId)) return;
      setTypingByConv((prev) => ({ ...prev, [conversationKey]: false }));
    };

    const handlePresenceUpdate = (presence) => {
      setConversations((prev) => updateConversationPresence(prev, presence));
    };

    const handleMessageUpdated = (message) => {
      if (!message?.conversationKey) return;
      setMessagesByConv((prev) => ({
        ...prev,
        [message.conversationKey]: applyEditedMessage(
          prev[message.conversationKey] || [],
          message
        ),
      }));
      setConversations((prev) => updateConversationLastMessage(prev, message));
    };

    const handleMessageDeleted = (message) => {
      if (!message?.conversationKey) return;
      setMessagesByConv((prev) => ({
        ...prev,
        [message.conversationKey]: applyDeletedMessage(
          prev[message.conversationKey] || [],
          message
        ),
      }));
      setConversations((prev) => updateConversationLastMessage(prev, message));
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('reconnect_attempt', handleReconnectAttempt);
    socket.on('connect_error', handleConnectError);
    socket.on('chat:error', handleChatError);
    socket.on('message:new', handleNewMessage);
    socket.on('message:ack', handleMessageAck);
    socket.on('message:updated', handleMessageUpdated);
    socket.on('message:deleted', handleMessageDeleted);
    socket.on('message:receipt', handleDeliveryReceipt);
    socket.on('message:read_receipt', handleReadReceipt);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    socket.on('presence:update', handlePresenceUpdate);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('reconnect_attempt', handleReconnectAttempt);
      socket.off('connect_error', handleConnectError);
      socket.off('chat:error', handleChatError);
      socket.off('message:new', handleNewMessage);
      socket.off('message:ack', handleMessageAck);
      socket.off('message:updated', handleMessageUpdated);
      socket.off('message:deleted', handleMessageDeleted);
      socket.off('message:receipt', handleDeliveryReceipt);
      socket.off('message:read_receipt', handleReadReceipt);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      socket.off('presence:update', handlePresenceUpdate);
      socketRef.current = null;
    };
  }, [isAuthenticated, currentUserId]);

  // 3. Room join/leave & message history load when active conversation changes
  useEffect(() => {
    const socket = socketRef.current;

    if (prevRoomRef.current && prevRoomRef.current !== activeConversationKey) {
      socket?.emit('conversation:leave', { conversationKey: prevRoomRef.current });
      setTypingByConv((prev) => ({ ...prev, [prevRoomRef.current]: false }));
    }

    prevRoomRef.current = activeConversationKey;
    if (!activeConversationKey || !isAuthenticated) return undefined;

    if (socket?.connected) {
      socket.emit('conversation:join', { conversationKey: activeConversationKey });
    }

    const controller = new AbortController();
    const seq = ++historySeqRef.current;

    async function fetchHistory() {
      setIsLoadingMessages(true);
      setMessagesError('');
      try {
        const result = await listMessagesRequest(
          activeConversationKey,
          { page: 1, limit: MESSAGES_PAGE_LIMIT },
          { signal: controller.signal }
        );
        if (seq !== historySeqRef.current) return;

        setMessagesByConv((prev) => ({
          ...prev,
          [activeConversationKey]: mergeMessageHistory(
            prev[activeConversationKey] || [],
            result.messages
          ),
        }));
        setPaginationByConv((prev) => ({
          ...prev,
          [activeConversationKey]: result.pagination,
        }));

        // Mark viewed unread incoming messages as read explicitly
        const unreadIds = result.messages
          .filter(
            (m) =>
              String(m.recipientId) === String(currentUserId) &&
              m.status !== 'read' &&
              m.id &&
              !ackedReadIdsRef.current.has(m.id)
          )
          .map((m) => m.id);

        if (
          unreadIds.length > 0 &&
          socketRef.current?.connected &&
          (typeof document === 'undefined' || document.visibilityState === 'visible')
        ) {
          unreadIds.forEach((id) => ackedReadIdsRef.current.add(id));
          socketRef.current.emit('message:read', {
            conversationKey: activeConversationKey,
            messageIds: unreadIds,
          });
          setConversations((prev) =>
            clearConversationUnread(prev, activeConversationKey)
          );
        }
      } catch (err) {
        const parsed = formatChatError(err, 'Unable to load message history.');
        if (parsed.isCanceled || seq !== historySeqRef.current) return;
        setMessagesError(parsed.message);
      } finally {
        if (seq === historySeqRef.current) {
          setIsLoadingMessages(false);
        }
      }
    }

    fetchHistory();
    return () => controller.abort();
  }, [activeConversationKey, isAuthenticated, currentUserId, msgReloadTick]);

  const handleLoadMoreMessages = async () => {
    const convKey = activeConversationKey;
    const pagination = convKey ? paginationByConv[convKey] : null;
    if (!convKey || !pagination?.hasNextPage || isLoadingMore) return;

    const seq = ++historySeqRef.current;
    setIsLoadingMore(true);
    try {
      const result = await listMessagesRequest(convKey, {
        page: pagination.page + 1,
        limit: MESSAGES_PAGE_LIMIT,
      });
      if (seq !== historySeqRef.current) return;
      setMessagesByConv((prev) => ({
        ...prev,
        [convKey]: mergeMessageHistory(prev[convKey] || [], result.messages),
      }));
      setPaginationByConv((prev) => ({ ...prev, [convKey]: result.pagination }));
    } catch (err) {
      const parsed = formatChatError(err, 'Unable to load earlier messages.');
      if (seq === historySeqRef.current) {
        setMessagesError(parsed.message);
      }
    } finally {
      if (seq === historySeqRef.current) {
        setIsLoadingMore(false);
      }
    }
  };

  const emitOutgoingMessage = useCallback(
    (conversationKey, content, clientMessageId) => {
      const socket = socketRef.current;
      const optimistic = {
        id: null,
        clientMessageId,
        conversationKey,
        senderId: currentUserId,
        content,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [conversationKey]: mergeMessage(prev[conversationKey] || [], optimistic),
      }));

      if (!socket?.connected) {
        setMessagesByConv((prev) => ({
          ...prev,
          [conversationKey]: mergeMessage(prev[conversationKey] || [], {
            ...optimistic,
            status: 'failed',
          }),
        }));
        return;
      }

      socket.emit(
        'message:send',
        { conversationKey, content, clientMessageId },
        (ack) => {
          if (ack?.ok && ack?.data?.message) {
            const persisted = ack.data.message;
            setMessagesByConv((prev) => ({
              ...prev,
              [conversationKey]: mergeMessage(
                prev[conversationKey] || [],
                persisted
              ),
            }));
            setConversations((prev) =>
              updateConversationWithMessage(
                prev,
                persisted,
                currentUserId,
                activeKeyRef.current
              )
            );
          } else {
            setMessagesByConv((prev) => ({
              ...prev,
              [conversationKey]: mergeMessage(prev[conversationKey] || [], {
                ...optimistic,
                status: 'failed',
              }),
            }));
            if (ack?.error?.message) {
              setSocketNotice(ack.error.message);
            }
          }
        }
      );
    },
    [currentUserId]
  );

  const handleSendMessage = useCallback(
    (conversationKey, content) => {
      const clientMessageId = generateClientMessageId();
      emitOutgoingMessage(conversationKey, content, clientMessageId);
    },
    [emitOutgoingMessage]
  );

  const handleRetryMessage = useCallback(
    (conversationKey, failedMsg) => {
      const clientMessageId = failedMsg.clientMessageId || generateClientMessageId();
      emitOutgoingMessage(conversationKey, failedMsg.content, clientMessageId);
    },
    [emitOutgoingMessage]
  );

  const handleTypingStart = useCallback((conversationKey) => {
    socketRef.current?.emit('typing:start', { conversationKey });
  }, []);

  const handleTypingStop = useCallback((conversationKey) => {
    socketRef.current?.emit('typing:stop', { conversationKey });
  }, []);

  const handleStartConversation = useCallback(async (member) => {
    if (!member?.id || isStartingChat || !isEmailVerified) return;
    setStartChatError('');
    setIsStartingChat(true);
    try {
      const conversation = await initiateConversationRequest(member.id);
      if (!conversation?.conversationKey) {
        setStartChatError('Unable to open conversation. Please try again.');
        return;
      }
      setConversations((prev) => upsertConversation(prev, conversation));
      setActiveConversationKey(conversation.conversationKey);
      setMobileShowChat(true);
      setIsNewChatOpen(false);
    } catch (err) {
      const parsed = formatChatError(err, 'Unable to start conversation.');
      setStartChatError(parsed.message);
    } finally {
      setIsStartingChat(false);
    }
  }, [isStartingChat, isEmailVerified]);

  const handleEditMessage = useCallback(
    (conversationKey, messageId, content) =>
      new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket?.connected) {
          resolve({ ok: false, error: 'You are disconnected from chat. Please try again.' });
          return;
        }
        socket.emit('message:edit', { conversationKey, messageId, content }, (ack) => {
          if (ack?.ok && ack?.data?.message) {
            const updated = ack.data.message;
            setMessagesByConv((prev) => ({
              ...prev,
              [conversationKey]: applyEditedMessage(prev[conversationKey] || [], updated),
            }));
            setConversations((prev) => updateConversationLastMessage(prev, updated));
            resolve({ ok: true });
          } else {
            resolve({ ok: false, error: ack?.error?.message || 'Unable to edit message.' });
          }
        });
      }),
    []
  );

  const handleDeleteMessage = useCallback(
    (conversationKey, messageId) =>
      new Promise((resolve) => {
        const socket = socketRef.current;
        if (!socket?.connected) {
          resolve({ ok: false, error: 'You are disconnected from chat. Please try again.' });
          return;
        }
        socket.emit('message:delete', { conversationKey, messageId }, (ack) => {
          if (ack?.ok && ack?.data?.message) {
            const deleted = ack.data.message;
            setMessagesByConv((prev) => ({
              ...prev,
              [conversationKey]: applyDeletedMessage(prev[conversationKey] || [], deleted),
            }));
            setConversations((prev) => updateConversationLastMessage(prev, deleted));
            resolve({ ok: true });
          } else {
            resolve({ ok: false, error: ack?.error?.message || 'Unable to delete message.' });
          }
        });
      }),
    []
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const name = String(conv.peer?.fullName || conv.peer?.username || '').toLowerCase();
      const role = String(conv.peer?.role || '').toLowerCase();
      return name.includes(q) || role.includes(q);
    });
  }, [conversations, searchQuery]);

  const activeConversation =
    conversations.find((c) => c.conversationKey === activeConversationKey) || null;
  const activePagination = activeConversationKey
    ? paginationByConv[activeConversationKey]
    : null;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Messaging"
        title="Private Chat"
        description="Real-time 1-on-1 conversations powered by Socket.IO."
      />

      {!isEmailVerified && isAuthenticated && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span>
            You can view existing conversations and search members, but you must verify
            your email address before starting conversations or sending messages.
          </span>
          <Link
            to="/verify-email"
            className="font-semibold text-[#4F46E5] hover:underline whitespace-nowrap"
          >
            Verify Email →
          </Link>
        </div>
      )}

      {socketNotice && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900"
        >
          {socketNotice}
        </div>
      )}

      <Card
        padding="none"
        className="overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-14.5rem)] min-h-[460px]"
      >
        <div
          className={`md:col-span-4 lg:col-span-4 h-full min-h-0 ${
            mobileShowChat ? 'hidden md:block' : 'block'
          }`}
        >
          <ConversationList
            conversations={filteredConversations}
            activeConversationKey={activeConversationKey}
            searchQuery={searchQuery}
            isLoading={isLoadingConversations}
            error={conversationsError}
            canInitiate={isEmailVerified}
            onRetry={() => setConvReloadTick((t) => t + 1)}
            onNewChat={() => {
              if (!isEmailVerified) return;
              setStartChatError('');
              setIsNewChatOpen(true);
            }}
            onSearchChange={(e) => setSearchQuery(e.target.value)}
            onClearSearch={() => setSearchQuery('')}
            onSelectConversation={(key) => {
              setActiveConversationKey(key);
              setMobileShowChat(true);
            }}
          />
        </div>

        <div
          className={`md:col-span-8 lg:col-span-8 h-full min-h-0 min-w-0 ${
            mobileShowChat ? 'block' : 'hidden md:block'
          }`}
        >
          <ChatWindow
            conversation={activeConversation}
            currentUserId={currentUserId}
            isEmailVerified={isEmailVerified}
            messages={
              activeConversation
                ? messagesByConv[activeConversation.conversationKey] || []
                : []
            }
            isLoadingMessages={isLoadingMessages}
            isLoadingMore={isLoadingMore}
            hasMoreMessages={Boolean(activePagination?.hasNextPage)}
            messagesError={messagesError}
            connectionStatus={connectionStatus}
            peerIsTyping={Boolean(
              activeConversation && typingByConv[activeConversation.conversationKey]
            )}
            onLoadMore={handleLoadMoreMessages}
            onRetryLoad={() => setMsgReloadTick((t) => t + 1)}
            onSendMessage={handleSendMessage}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onRetryMessage={handleRetryMessage}
            onTypingStart={handleTypingStart}
            onTypingStop={handleTypingStop}
            onBackMobile={() => setMobileShowChat(false)}
          />
        </div>
      </Card>

      <NewConversationModal
        isOpen={isNewChatOpen}
        onClose={() => setIsNewChatOpen(false)}
        onSelectUser={handleStartConversation}
        isStarting={isStartingChat}
        startError={startChatError}
      />
    </div>
  );
}
