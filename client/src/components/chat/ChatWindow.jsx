import { useState } from 'react';
import { Avatar, Badge, Button, EmptyState } from '../common/index.js';
import { formatTime, getUserById, MOCK_CURRENT_USER } from '../../data/mockData.js';
import { cn } from '../../utils/cn.js';

export default function ChatWindow({
  conversation,
  messages = [],
  onSendMessage,
  onBackMobile,
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  if (!conversation) {
    return (
      <div className="h-full flex items-center justify-center p-6 bg-[#F8FAFC]">
        <EmptyState
          title="Select a conversation"
          description="Choose a community member from the left panel to preview messages."
        />
      </div>
    );
  }

  const peer = getUserById(conversation.participantId);

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) {
      setError('Please enter a message before sending.');
      return;
    }
    setError('');
    onSendMessage?.(conversation.id, trimmed);
    setDraft('');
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

          <Avatar name={peer.name} size="sm" online={peer.online} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0F172A] truncate">{peer.name}</p>
            <p className="text-xs text-[#64748B] truncate">
              {peer.online ? 'Online (Mock)' : 'Offline (Mock)'} · {peer.role}
            </p>
          </div>
        </div>

        <Badge tone="neutral">UI Preview Only</Badge>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 ? (
          <EmptyState
            title="No messages yet"
            description="Send a temporary local message below to preview the chat thread."
          />
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderId === MOCK_CURRENT_USER.id;
            const sender = getUserById(msg.senderId);

            return (
              <div
                key={msg.id}
                className={cn(
                  'flex items-end gap-2 max-w-[85%] sm:max-w-[75%]',
                  isOwn ? 'ml-auto flex-row-reverse' : 'mr-auto'
                )}
              >
                <Avatar name={sender.name} size="xs" />
                <div
                  className={cn(
                    'rounded-2xl px-3.5 py-2.5 text-sm space-y-1',
                    isOwn
                      ? 'bg-[#4F46E5] text-white rounded-br-xs'
                      : 'bg-white text-[#0F172A] border border-[#E2E8F0] rounded-bl-xs'
                  )}
                >
                  <p className="break-words">{msg.text}</p>
                  <p
                    className={cn(
                      'text-[10px]',
                      isOwn ? 'text-indigo-100 text-right' : 'text-[#64748B]'
                    )}
                  >
                    {formatTime(msg.createdAt)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 bg-white border-t border-[#E2E8F0] space-y-1.5"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (error) setError('');
            }}
            placeholder={`Message ${peer.name} (local UI preview)...`}
            aria-label="Message input"
            className="flex-1 min-w-0 h-10 px-3 text-sm bg-white text-[#0F172A] placeholder:text-[#64748B]/75 border border-[#E2E8F0] rounded-lg"
          />
          <Button type="submit" size="md">
            Send
          </Button>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
      </form>
    </div>
  );
}
