import { useEffect, useState } from 'react';
import {
  Avatar,
  Badge,
  ErrorState,
  LoadingIndicator,
  Modal,
  SearchField,
} from '../common/index.js';
import { listUsersRequest } from '../../services/userService.js';
import { formatChatError } from '../../services/chatService.js';

export default function NewConversationModal({
  isOpen,
  onClose,
  onSelectUser,
  isStarting = false,
  startError = '',
}) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setSearchInput('');
      setDebouncedQuery('');
      setError('');
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();

    async function loadMembers() {
      setIsLoading(true);
      setError('');
      try {
        const result = await listUsersRequest(
          { q: debouncedQuery, page: 1, limit: 15 },
          { signal: controller.signal }
        );
        if (!controller.signal.aborted) {
          setUsers(result.users);
        }
      } catch (err) {
        const parsed = formatChatError(err, 'Unable to load community members.');
        if (!parsed.isCanceled && !controller.signal.aborted) {
          setError(parsed.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadMembers();
    return () => controller.abort();
  }, [isOpen, debouncedQuery, reloadTick]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isStarting) onClose?.();
      }}
      title="Start a Conversation"
    >
      <div className="space-y-4">
        <SearchField
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onClear={() => setSearchInput('')}
          placeholder="Search members by name or username..."
          label="Search members"
        />

        {startError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {startError}
          </div>
        )}

        <div className="max-h-72 overflow-y-auto divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
          {isLoading ? (
            <div className="p-6 flex justify-center">
              <LoadingIndicator label="Searching members..." />
            </div>
          ) : error ? (
            <div className="p-4">
              <ErrorState
                title="Could not load members"
                message={error}
                onRetry={() => setReloadTick((t) => t + 1)}
              />
            </div>
          ) : users.length === 0 ? (
            <p className="p-6 text-center text-sm text-[#64748B]">
              {debouncedQuery
                ? 'No members match your search.'
                : 'No other active members available.'}
            </p>
          ) : (
            users.map((member) => (
              <button
                key={member.id}
                type="button"
                disabled={isStarting}
                onClick={() => onSelectUser?.(member)}
                className="w-full p-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 disabled:opacity-60 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    name={member.fullName || member.username}
                    size="sm"
                    online={Boolean(member.isOnline)}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {member.fullName}
                    </p>
                    <p className="text-xs text-[#64748B] truncate">
                      @{member.username}
                    </p>
                  </div>
                </div>
                <Badge tone="neutral">{member.role || 'user'}</Badge>
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
