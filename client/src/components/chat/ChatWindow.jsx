import { useEffect, useRef, useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingIndicator,
} from '../common/index.js';
import { formatTime } from '../../data/mockData.js';
import { cn } from '../../utils/cn.js';
import {
  MESSAGE_CONTENT_MAX,
  TYPING_STOP_DELAY_MS,
  getMessageStatusLabel,
  validateMessageContent,
} from '../../utils/chatUtils.js';

const CONNECTION_BADGES = {
  connected: { label: 'Connected', tone: 'success' },
  connecting: { label: 'Connecting...', tone: 'warning' },
  reconnecting: { label: 'Reconnecting...', tone: 'warning' },
  disconnected: { label: 'Disconnected', tone: 'neutral' },
};

export default function ChatWindow({
  conversation,
  currentUserId,
  messages = [],
  isLoadingMessages = false,
  isLoadingMore = false,
  hasMoreMessages = false,
  messagesError = '',
  connectionStatus = 'disconnected',
  peerIsTyping = false,
  onLoadMore,
  onRetryLoad,
  onSendMessage,
  onRetryMessage,
  onTypingStart,
  onTypingStop,
  onBackMobile,
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const endRef = useRef(null);

  const conversationKey = conversation?.conversationKey || null;

  useEffect(() => {
    setDraft('');
    setError('');
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    isTypingRef.current = false;
  }, [conversationKey]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, peerIsTyping, conversationKey]);

  if (!conversation) {
    return (
      <div className="h-full flex items-center justify-center p-6 bg-[#F8FAFC]">
        <EmptyState
          title="Select a conversation"
          description="Choose a conversation from the left panel to view and send real-time messages."
        />
      </div>
    );
  }

  const peer = conversation.peer || {
    fullName: 'Deleted User',
    username: 'deleted_user',
    role: 'Former Member',
    isOnline: false,
  };
  const peerName = peer.fullName || peer.username || 'Deleted User';
  const badgeMeta = CONNECTION_BADGES[connectionStatus] || CONNECTION_BADGES.disconnected;

  const stopTypingNow = () => {
    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
    }
    if (isTypingRef.current) {
      isTypingRef.current = false;
      onTypingStop?.(conversationKey);
    }
  };

  const handleDraftChange = (e) => {
    const value = e.target.value;
    setDraft(value);
    if (error) setError('');

    if (!value.trim()) {
      stopTypingNow();
      return;
    }

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      onTypingStart?.(conversationKey);
    }

    if (typingTimerRef.current) {
      clearTimeout(typingTimerRef.current);
    }
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false;
      onTypingStop?.(conversationKey);
    }, TYPING_STOP_DELAY_MS);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validation = validateMessageContent(draft);
    if (!validation.isValid) {
      setError(validation.error);
      return;
    }
    setError('');
    stopTypingNow();
    onSendMessage?.(conversationKey, validation.content);
    setDraft('');
  };

  const canSend = connectionStatus === 'connected' && Boolean(peer.id);

  return (
    <div className="flex flex-col h-full bg-[#F8FAFC] min-w-0">
      <div className="px-4 py-3 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to conversations"
            className="md:hidden h-8 w-8 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] hover:bg-slate-50 cursor-pointer shrink-0"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <Avatar name={peerName} size="sm" online={Boolean(peer.isOnline)} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0F172A] truncate">{peerName}</p>
            <p className="text-xs text-[#64748B] truncate">
              {peerIsTyping
                ? 'Typing...'
                : peer.isOnline
                  ? 'Online'
                  : 'Offline'}{' '}
              · {peer.role || 'member'}
            </p>
          </div>
        </div>

        <Badge tone={badgeMeta.tone}>{badgeMeta.label}</Badge>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3" aria-live="polite">
        {hasMoreMessages && !isLoadingMessages && (
          <div className="flex justify-center pb-1">
            <Button
              variant="secondary"
              size="sm"
              loading={isLoadingMore}
              disabled={isLoadingMore}
              onClick={onLoadMore}
            >
              Load earlier messages
            </Button>
          </div>
        )}

        {isLoadingMessages ? (
          <div className="h-full flex items-center justify-center">
            <LoadingIndicator label="Loading messages..." />
          </div>
        ) : messagesError && messages.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <ErrorState
              title="Could not load messages"
              message={messagesError}
              onRetry={onRetryLoad}
            />
          </div>
        ) : messages.length === 0 ? (
          <EmptyState
            title="No messages yet"
            description="Send a message below to start the conversation."
          />
        ) : (
          messages.map((msg) => {
            const isOwn = String(msg.senderId) === String(currentUserId);
            const senderName = isOwn ? 'You' : peerName;
            const statusLabel = isOwn ? getMessageStatusLabel(msg.status) : '';

            return (
              <div
                key={msg.id || msg.clientMessageId}
                className={cn(
                  'flex items-end gap-2 max-w-[85%] sm:max-w-[75%]',
                  isOwn ? 'ml-auto flex-row-reverse' : 'mr-auto'
                )}
              >
                <Avatar name={senderName} size="xs" />
                <div
                  className={cn(
                    'rounded-2xl px-3.5 py-2.5 text-sm space-y-1',
                    isOwn
                      ? msg.status === 'failed'
                        ? 'bg-red-50 text-red-900 border border-red-200 rounded-br-xs'
                        : 'bg-[#4F46E5] text-white rounded-br-xs'
                      : 'bg-white text-[#0F172A] border border-[#E2E8F0] rounded-bl-xs'
                  )}
                >
                  <p className="whitespace-pre-line break-words">{msg.content}</p>
                  <div
                    className={cn(
                      'flex items-center gap-2 text-[10px]',
                      isOwn
                        ? msg.status === 'failed'
                          ? 'text-red-700 justify-end'
                          : 'text-indigo-100 justify-end'
                        : 'text-[#64748B]'
                    )}
                  >
                    <span>{msg.createdAt ? formatTime(msg.createdAt) : ''}</span>
                    {statusLabel && <span>· {statusLabel}</span>}
                    {isOwn && msg.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => onRetryMessage?.(conversationKey, msg)}
                        className="underline font-semibold cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {peerIsTyping && (
          <p className="text-xs italic text-[#64748B] pl-2">{peerName} is typing...</p>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 bg-white border-t border-[#E2E8F0] space-y-1.5"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            maxLength={MESSAGE_CONTENT_MAX}
            onChange={handleDraftChange}
            disabled={!canSend}
            placeholder={
              !peer.id
                ? 'This user account is no longer available'
                : connectionStatus !== 'connected'
                  ? 'Reconnecting to chat server...'
                  : `Message ${peerName}...`
            }
            aria-label="Message input"
            className="flex-1 min-w-0 h-10 px-3 text-sm bg-white text-[#0F172A] placeholder:text-[#64748B]/75 border border-[#E2E8F0] rounded-lg disabled:bg-slate-50 disabled:text-[#64748B]"
          />
          <Button type="submit" size="md" disabled={!canSend}>
            Send
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-red-600">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
