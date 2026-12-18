import { Link } from 'react-router-dom';
import { Badge, Button } from '../../components/common/index.js';

export default function RegisterPage() {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Badge tone="primary">Auth Shell</Badge>
        <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">Create account</h1>
        <p className="text-sm text-[#64748B]">
          Registration interface will be built in Task 2.
        </p>
      </div>
      <div className="pt-2 flex items-center justify-between text-xs text-[#64748B]">
        <Link to="/login" className="font-medium text-[#4F46E5] hover:underline">
          Already have an account?
        </Link>
        <Link to="/dashboard">
          <Button variant="secondary" size="sm">Open Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
