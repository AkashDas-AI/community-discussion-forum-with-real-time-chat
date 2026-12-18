import { Link } from 'react-router-dom';
import { Button, Card } from '../components/common/index.js';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <Card padding="lg" className="max-w-md w-full text-center space-y-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#4F46E5]">404</p>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Page not found</h1>
        <p className="text-sm text-[#64748B]">
          The requested page does not exist or has been moved.
        </p>
        <div className="pt-2">
          <Link to="/dashboard">
            <Button>Return to Dashboard</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
