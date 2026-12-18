import { Link, Outlet } from 'react-router-dom';
import { Card } from '../components/common/index.js';

export default function AuthLayout() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col justify-between p-4 sm:p-6">
      <header className="mx-auto w-full max-w-md flex items-center justify-between pt-2">
        <Link to="/dashboard" className="flex items-center gap-2.5 text-[#0F172A] no-underline">
          <span className="h-8 w-8 rounded-lg bg-[#4F46E5] text-white flex items-center justify-center font-bold text-sm">
            CF
          </span>
          <span className="text-sm font-bold tracking-tight">Community Forum</span>
        </Link>
        <Link
          to="/dashboard"
          className="text-xs font-medium text-[#64748B] hover:text-[#4F46E5] no-underline"
        >
          Back to App
        </Link>
      </header>

      <main className="my-auto py-8 mx-auto w-full max-w-md">
        <Card padding="lg">
          <Outlet />
        </Card>
      </main>

      <footer className="mx-auto w-full max-w-md text-center pb-2">
        <p className="text-xs text-[#64748B]">
          Community Discussion Forum with Real-Time Chat
        </p>
      </footer>
    </div>
  );
}
