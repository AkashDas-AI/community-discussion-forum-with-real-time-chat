import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LoadingIndicator } from '../components/common/index.js';
import GuestRoute from '../components/auth/GuestRoute.jsx';
import ProtectedRoute from '../components/auth/ProtectedRoute.jsx';
import AppLayout from '../layouts/AppLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import LoginPage from '../pages/auth/LoginPage.jsx';
import RegisterPage from '../pages/auth/RegisterPage.jsx';
import VerifyEmailPage from '../pages/auth/VerifyEmailPage.jsx';
import VerifyEmailChangePage from '../pages/auth/VerifyEmailChangePage.jsx';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage.jsx';
import ResetPasswordPage from '../pages/auth/ResetPasswordPage.jsx';
import DashboardPage from '../pages/dashboard/DashboardPage.jsx';
import DiscussionsPage from '../pages/discussions/DiscussionsPage.jsx';
import DiscussionDetailPage from '../pages/discussions/DiscussionDetailPage.jsx';
import CreateDiscussionPage from '../pages/discussions/CreateDiscussionPage.jsx';
import CommunitiesPage from '../pages/communities/CommunitiesPage.jsx';
import CommunityDetailPage from '../pages/communities/CommunityDetailPage.jsx';
import ProfilePage from '../pages/profile/ProfilePage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';

const ChatPage = lazy(() => import('../pages/chat/ChatPage.jsx'));

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      <Route element={<AuthLayout />}>
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/verify-email-change" element={<VerifyEmailChangePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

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
          <Route
            path="/chat"
            element={
              <Suspense
                fallback={
                  <div className="py-16 flex justify-center">
                    <LoadingIndicator label="Loading chat..." />
                  </div>
                }
              >
                <ChatPage />
              </Suspense>
            }
          />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
