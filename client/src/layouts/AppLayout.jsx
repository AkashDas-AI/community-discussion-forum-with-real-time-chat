import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar.jsx';
import Topbar from '../components/layout/Topbar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { NotificationProvider } from '../context/NotificationContext.jsx';

export default function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user } = useAuth();

  return (
    <NotificationProvider>
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Topbar onOpenMenu={() => setMobileMenuOpen(true)} />
        {user && !user.emailVerified && (
          <div
            role="status"
            className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 text-xs text-amber-800 flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              Your email address is not verified yet. Some features may be restricted until verified.
            </span>
            <Link
              to="/verify-email"
              className="font-semibold text-amber-900 underline hover:no-underline shrink-0"
            >
              Verify Email
            </Link>
          </div>
        )}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
    </NotificationProvider>
  );
}
