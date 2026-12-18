import { Avatar, SearchField } from '../common/index.js';
import { formatTime, getUserById } from '../../data/mockData.js';
import { cn } from '../../utils/cn.js';

export default function ConversationList({
  conversations,
  messagesByConversation,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onClearSearch,
  onSelectConversation,
}) {
  return (
    <div className="flex flex-col h-full border-r border-[#E2E8F0] bg-white">
      <div className="p-4 border-b border-[#E2E8F0] space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A]">Conversations</h2>
          <span className="text-xs text-[#64748B]">{conversations.length}</span>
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
        {conversations.length === 0 ? (
          <p className="p-6 text-center text-sm text-[#64748B]">
            No conversations match your search.
          </p>
        ) : (
          conversations.map((conv) => {
            const peer = getUserById(conv.participantId);
            const thread = messagesByConversation[conv.id] || [];
            const lastMessage = thread[thread.length - 1];
            const isActive = conv.id === activeConversationId;

            return (
              <button
                key={conv.id}
                type="button"
                onClick={() => onSelectConversation(conv.id)}
                className={cn(
                  'w-full p-3.5 text-left flex items-start gap-3 transition-colors cursor-pointer',
                  isActive ? 'bg-[#4F46E5]/8' : 'hover:bg-slate-50'
                )}
              >
                <Avatar name={peer.name} size="md" online={peer.online} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {peer.name}
                    </p>
                    <span className="text-[11px] text-[#64748B] shrink-0">
                      {formatTime(lastMessage?.createdAt || conv.lastMessageAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className="text-xs text-[#64748B] truncate">
                      {lastMessage?.text || 'No messages yet'}
                    </p>
                    {conv.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[#4F46E5] text-white shrink-0">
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
