import { Navigate, Route, Routes } from 'react-router-dom';
import GuestRoute from '../components/auth/GuestRoute.jsx';
import ProtectedRoute from '../components/auth/ProtectedRoute.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import RegisterPage from '../pages/auth/RegisterPage.jsx';
import DashboardPage from '../pages/dashboard/DashboardPage.jsx';
import DiscussionsPage from '../pages/discussions/DiscussionsPage.jsx';
import DiscussionDetailPage from '../pages/discussions/DiscussionDetailPage.jsx';
import CreateDiscussionPage from '../pages/discussions/CreateDiscussionPage.jsx';
import CommunitiesPage from '../pages/communities/CommunitiesPage.jsx';
import CommunityDetailPage from '../pages/communities/CommunityDetailPage.jsx';
import ChatPage from '../pages/chat/ChatPage.jsx';
import ProfilePage from '../pages/profile/ProfilePage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      <Route element={<GuestRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/discussions" element={<DiscussionsPage />} />
          <Route path="/discussions/create" element={<CreateDiscussionPage />} />
          <Route path="/discussions/:id" element={<DiscussionDetailPage />} />
          <Route path="/communities" element={<CommunitiesPage />} />
          <Route path="/communities/:id" element={<CommunityDetailPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
