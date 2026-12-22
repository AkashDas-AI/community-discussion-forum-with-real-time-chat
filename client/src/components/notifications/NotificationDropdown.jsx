import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar, Button, ErrorState, LoadingIndicator } from '../common/index.js';
import { useNotifications } from '../../context/NotificationContext.jsx';
import { formatRelativeTime } from '../../utils/dashboardUtils.js';
import {
  formatUnreadBadge,
  getNotificationActorName,
  resolveNotificationRoute,
} from '../../utils/notificationUtils.js';
import { cn } from '../../utils/cn.js';

export default function NotificationDropdown() {
  const [open, setOpen] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  const {
    notifications,
    unreadCount,
    isLoading,
    error,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  useEffect(() => {
    if (!open) return undefined;

    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const badgeText = formatUnreadBadge(unreadCount);

  const handleNotificationClick = async (item) => {
    const targetRoute = resolveNotificationRoute(item);
    setOpen(false);
    if (!item.isRead) {
      await markAsRead(item);
    }
    if (targetRoute) {
      navigate(targetRoute);
    }
  };

  const handleMarkAll = async () => {
    if (isMarkingAll || unreadCount === 0) return;
    setIsMarkingAll(true);
    try {
      await markAllAsRead();
    } finally {
      setIsMarkingAll(false);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50 transition-colors cursor-pointer"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2a2 2 0 01-.6 1.4L4 17h5m6 0a3 3 0 11-6 0"
          />
        </svg>
        {badgeText && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center rounded-full bg-[#4F46E5] text-white text-[10px] font-semibold leading-none"
          >
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-96 z-40 rounded-xl border border-[#E2E8F0] bg-white/95 backdrop-blur-md shadow-[var(--shadow-float)] overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">Notifications</h3>
              <p className="text-[11px] text-[#64748B]">
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              loading={isMarkingAll}
              disabled={unreadCount === 0 || isMarkingAll}
              onClick={handleMarkAll}
            >
              Mark all read
            </Button>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-[#E2E8F0]">
            {isLoading && notifications.length === 0 ? (
              <div className="p-6 flex justify-center">
                <LoadingIndicator label="Loading notifications..." />
              </div>
            ) : error && notifications.length === 0 ? (
              <div className="p-4">
                <ErrorState
                  title="Could not load notifications"
                  message={error}
                  onRetry={refreshNotifications}
                />
              </div>
            ) : notifications.length === 0 ? (
              <p className="p-6 text-center text-sm text-[#64748B]">
                No notifications yet.
              </p>
            ) : (
              notifications.map((item) => {
                const actorName = getNotificationActorName(item.actor);
                const isUnread = !item.isRead;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={cn(
                      'w-full px-4 py-3 text-left flex items-start gap-3 transition-colors cursor-pointer hover:bg-slate-50',
                      isUnread && 'bg-[#4F46E5]/5'
                    )}
                  >
                    <Avatar name={actorName} size="sm" />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs text-[#0F172A] leading-snug break-words">
                          {item.message}
                        </p>
                        {isUnread && (
                          <span
                            aria-label="Unread"
                            className="mt-1 h-2 w-2 rounded-full bg-[#4F46E5] shrink-0"
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        {formatRelativeTime(item.createdAt)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
