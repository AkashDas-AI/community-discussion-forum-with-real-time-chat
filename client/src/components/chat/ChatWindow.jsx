import { useEffect, useRef, useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  Modal,
} from '../common/index.js';
import { formatTime } from '../../data/mockData.js';
import { cn } from '../../utils/cn.js';
import {
  DELETED_MESSAGE_PLACEHOLDER,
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
  isEmailVerified = true,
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
  onEditMessage,
  onDeleteMessage,
  onRetryMessage,
  onTypingStart,
  onTypingStop,
  onBackMobile,
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const endRef = useRef(null);

  const conversationKey = conversation?.conversationKey || null;

  useEffect(() => {
    setDraft('');
    setError('');
    setEditingMsgId(null);
    setEditDraft('');
    setEditError('');
    setDeleteTarget(null);
    setDeleteError('');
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

  const canSend =
    isEmailVerified && connectionStatus === 'connected' && Boolean(peer.id);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!canSend) return;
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

  const handleStartEdit = (msg) => {
    setEditingMsgId(msg.id);
    setEditDraft(msg.content || '');
    setEditError('');
  };

  const handleSaveEdit = async (event, msgId) => {
    event.preventDefault();
    if (isSavingEdit || !onEditMessage) return;

    const validation = validateMessageContent(editDraft);
    if (!validation.isValid) {
      setEditError(validation.error);
      return;
    }

    setEditError('');
    setIsSavingEdit(true);
    try {
      const result = await onEditMessage(conversationKey, msgId, validation.content);
      if (result?.ok) {
        setEditingMsgId(null);
        setEditDraft('');
      } else {
        setEditError(result?.error || 'Unable to edit message.');
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (isDeleting || !deleteTarget || !onDeleteMessage) return;
    setDeleteError('');
    setIsDeleting(true);
    try {
      const result = await onDeleteMessage(conversationKey, deleteTarget.id);
      if (result?.ok) {
        setDeleteTarget(null);
        if (editingMsgId === deleteTarget.id) {
          setEditingMsgId(null);
        }
      } else {
        setDeleteError(result?.error || 'Unable to delete message.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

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
            const isDeleted = Boolean(msg.isDeleted);
            const senderName = isOwn ? 'You' : peerName;
            const statusLabel = isOwn && !isDeleted ? getMessageStatusLabel(msg.status) : '';
            const canModify =
              isOwn &&
              isEmailVerified &&
              !isDeleted &&
              Boolean(msg.id) &&
              msg.status !== 'pending' &&
              msg.status !== 'failed';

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
                    isDeleted
                      ? 'bg-slate-100 text-[#64748B] border border-[#E2E8F0]'
                      : isOwn
                        ? msg.status === 'failed'
                          ? 'bg-red-50 text-red-900 border border-red-200 rounded-br-xs'
                          : 'bg-[#4F46E5] text-white rounded-br-xs'
                        : 'bg-white text-[#0F172A] border border-[#E2E8F0] rounded-bl-xs'
                  )}
                >
                  {editingMsgId === msg.id ? (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, msg.id)}
                      className="space-y-2 min-w-[210px]"
                    >
                      <input
                        type="text"
                        value={editDraft}
                        maxLength={MESSAGE_CONTENT_MAX}
                        onChange={(e) => {
                          setEditDraft(e.target.value);
                          if (editError) setEditError('');
                        }}
                        disabled={isSavingEdit}
                        aria-label="Edit message"
                        className="w-full h-9 px-2.5 text-sm bg-white text-[#0F172A] border border-[#E2E8F0] rounded-lg"
                      />
                      {editError && (
                        <p className="text-[11px] text-red-200">{editError}</p>
                      )}
                      <div className="flex justify-end gap-2 text-[11px]">
                        <button
                          type="button"
                          disabled={isSavingEdit}
                          onClick={() => {
                            setEditingMsgId(null);
                            setEditError('');
                          }}
                          className="underline text-indigo-100 hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSavingEdit}
                          className="font-semibold underline text-white cursor-pointer"
                        >
                          {isSavingEdit ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p
                      className={cn(
                        'whitespace-pre-line break-words',
                        isDeleted && 'italic'
                      )}
                    >
                      {isDeleted ? DELETED_MESSAGE_PLACEHOLDER : msg.content}
                    </p>
                  )}

                  <div
                    className={cn(
                      'flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]',
                      isDeleted
                        ? 'text-[#64748B]'
                        : isOwn
                          ? msg.status === 'failed'
                            ? 'text-red-700 justify-end'
                            : 'text-indigo-100 justify-end'
                          : 'text-[#64748B]'
                    )}
                  >
                    <span>{msg.createdAt ? formatTime(msg.createdAt) : ''}</span>
                    {!isDeleted && msg.editedAt && <span>· Edited</span>}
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
                    {canModify && editingMsgId !== msg.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStartEdit(msg)}
                          className="underline hover:text-white cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteTarget(msg);
                          }}
                          className="underline hover:text-white cursor-pointer"
                        >
                          Delete
                        </button>
                      </>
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
              !isEmailVerified
                ? 'Verify your email to send messages'
                : !peer.id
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

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
        title="Delete Message"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#0F172A]">
            Are you sure you want to delete this message? Its content will be replaced
            with <strong>{DELETED_MESSAGE_PLACEHOLDER}</strong> for both participants.
          </p>
          {deleteError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {deleteError}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={isDeleting}
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={isDeleting}
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
