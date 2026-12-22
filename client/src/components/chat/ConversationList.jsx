import { Avatar, Button, ErrorState, LoadingIndicator, SearchField } from '../common/index.js';
import { formatTime } from '../../data/mockData.js';
import { DELETED_MESSAGE_PLACEHOLDER } from '../../utils/chatUtils.js';
import { cn } from '../../utils/cn.js';

export default function ConversationList({
  conversations = [],
  activeConversationKey,
  searchQuery,
  isLoading = false,
  error = '',
  canInitiate = true,
  onRetry,
  onNewChat,
  onSearchChange,
  onClearSearch,
  onSelectConversation,
}) {
  return (
    <div className="flex flex-col h-full border-r border-[#E2E8F0] bg-white">
      <div className="p-4 border-b border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">Conversations</h2>
            <span className="text-xs text-[#64748B]">{conversations.length}</span>
          </div>
          {onNewChat && (
            <Button
              size="sm"
              variant="secondary"
              disabled={!canInitiate}
              onClick={onNewChat}
            >
              New Chat
            </Button>
          )}
        </div>
        <SearchField
          value={searchQuery}
          onChange={onSearchChange}
          onClear={onClearSearch}
          placeholder="Search people..."
          label="Search conversations"
        />
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#E2E8F0]">
        {isLoading ? (
          <div className="p-6 flex justify-center">
            <LoadingIndicator label="Loading conversations..." />
          </div>
        ) : error ? (
          <div className="p-4">
            <ErrorState
              title="Could not load conversations"
              message={error}
              onRetry={onRetry}
            />
          </div>
        ) : conversations.length === 0 ? (
          <p className="p-6 text-center text-sm text-[#64748B]">
            {searchQuery
              ? 'No conversations match your search.'
              : 'No conversations yet.'}
          </p>
        ) : (
          conversations.map((conv) => {
            const peer = conv.peer || {
              fullName: 'Deleted User',
              username: 'deleted_user',
              isOnline: false,
            };
            const peerName = peer.fullName || peer.username || 'Deleted User';
            const lastMessage = conv.lastMessage;
            const isActive = conv.conversationKey === activeConversationKey;

            return (
              <button
                key={conv.conversationKey}
                type="button"
                onClick={() => onSelectConversation(conv.conversationKey)}
                className={cn(
                  'w-full p-3.5 text-left flex items-start gap-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#4F46E5] cursor-pointer',
                  isActive ? 'bg-[#4F46E5]/8' : 'hover:bg-slate-50'
                )}
              >
                <Avatar name={peerName} size="md" online={Boolean(peer.isOnline)} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {peerName}
                    </p>
                    <span className="text-[11px] text-[#64748B] shrink-0">
                      {lastMessage?.createdAt ? formatTime(lastMessage.createdAt) : ''}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p
                      className={cn(
                        'text-xs truncate',
                        lastMessage?.isDeleted
                          ? 'italic text-[#64748B]/80'
                          : 'text-[#64748B]'
                      )}
                    >
                      {lastMessage?.isDeleted
                        ? DELETED_MESSAGE_PLACEHOLDER
                        : lastMessage?.content || 'No messages yet'}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span
                        aria-label={`${conv.unreadCount} unread messages`}
                        className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[#4F46E5] text-white shrink-0"
                      >
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
