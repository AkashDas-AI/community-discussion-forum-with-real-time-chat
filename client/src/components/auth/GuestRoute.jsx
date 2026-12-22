import { Navigate, Outlet } from 'react-router-dom';
import { LoadingIndicator } from '../common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';

export default function GuestRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <LoadingIndicator label="Loading..." size="lg" />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return <Outlet />;
}
