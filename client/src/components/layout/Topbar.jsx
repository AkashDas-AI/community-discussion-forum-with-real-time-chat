import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Dropdown, SearchField } from '../common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { MOCK_NOTIFICATIONS } from '../../data/mockData.js';

export default function Topbar({ onOpenMenu }) {
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const { user, logout, logoutAll } = useAuth();
  const displayName = user?.fullName || 'Member';

  const notificationItems =
    MOCK_NOTIFICATIONS.length > 0
      ? MOCK_NOTIFICATIONS.map((item) => ({
          key: item.id,
          label: `${item.read ? '' : '• '}${item.text}`,
          onClick: () => navigate(item.to),
        }))
      : [
          {
            key: 'notif-empty',
            label: 'No new notifications',
            onClick: () => navigate('/dashboard'),
          },
        ];

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(
      trimmed
        ? `/discussions?q=${encodeURIComponent(trimmed)}`
        : '/discussions'
    );
  };

  const userMenuItems = [
    {
      key: 'profile',
      label: 'Profile',
      onClick: () => navigate('/profile'),
    },
    {
      key: 'logout',
      label: 'Sign Out',
      onClick: async () => {
        await logout();
        navigate('/login', { replace: true });
      },
    },
    {
      key: 'logout-all',
      label: 'Sign Out All Devices',
      danger: true,
      onClick: async () => {
        await logoutAll();
        navigate('/login', { replace: true });
      },
    },
  ];

  return (
    <header className="sticky top-0 z-20 h-16 surface-glass border-b">
      <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 max-w-md">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-slate-50 cursor-pointer"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>

          <form onSubmit={handleSearchSubmit} className="w-full hidden sm:block">
            <SearchField
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery('')}
              placeholder="Search discussions or communities..."
              label="Global search"
              className="w-full"
            />
          </form>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/chat"
            aria-label="Open real-time chat"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50 transition-colors"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
            </svg>
          </Link>

          <Dropdown
            align="right"
            items={notificationItems}
            trigger={
              <span
                aria-label="Notifications"
                className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#64748B] hover:text-[#0F172A] hover:bg-slate-50 transition-colors"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 10-12 0v3.2a2 2 0 01-.6 1.4L4 17h5m6 0a3 3 0 11-6 0" />
                </svg>
              </span>
            }
          />

          <Dropdown
            align="right"
            items={userMenuItems}
            trigger={
              <span className="inline-flex items-center gap-2 pl-1 pr-2 py-1 rounded-full border border-[#E2E8F0] bg-white hover:bg-slate-50 transition-colors">
                <Avatar name={displayName} size="sm" online={user?.isOnline ?? true} />
                <span className="hidden md:inline text-xs font-medium text-[#0F172A]">
                  {displayName}
                </span>
              </span>
            }
          />
        </div>
      </div>
    </header>
  );
}
