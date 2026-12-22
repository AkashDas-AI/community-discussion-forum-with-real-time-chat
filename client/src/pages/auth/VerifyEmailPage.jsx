import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Button, Input, LoadingIndicator } from '../../components/common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  extractApiError,
  resendVerificationRequest,
  verifyEmailRequest,
} from '../../services/authService.js';
import { isValidEmail } from '../../utils/validation.js';
import { runSingleUseVerification } from '../../utils/verificationGuard.js';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { user, refreshUser } = useAuth();
  const refreshUserRef = useRef(refreshUser);
  const handledSuccessRef = useRef('');

  const [status, setStatus] = useState(token ? 'verifying' : 'idle');
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState(user?.email || '');
  const [resendError, setResendError] = useState('');
  const [resendSuccess, setResendSuccess] = useState('');
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    refreshUserRef.current = refreshUser;
  }, [refreshUser]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setStatus('verifying');
    setMessage('');

    runSingleUseVerification(`email-verify:${token}`, () => verifyEmailRequest(token))
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res?.message || 'Email address verified successfully.');
        if (handledSuccessRef.current !== token) {
          handledSuccessRef.current = token;
          refreshUserRef.current?.();
        }
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(extractApiError(err, 'Verification link is invalid or expired.').message);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const handleResend = async (event) => {
    event.preventDefault();
    if (isResending) return;

    const trimmed = resendEmail.trim().toLowerCase();
    if (!trimmed || !isValidEmail(trimmed)) {
      setResendError('Enter a valid email address.');
      return;
    }

    setResendError('');
    setResendSuccess('');
    setIsResending(true);
    try {
      const res = await resendVerificationRequest(trimmed);
      setResendSuccess(
        res?.message || 'If an unverified account exists, a verification link has been sent.'
      );
    } catch (err) {
      setResendError(extractApiError(err, 'Unable to send verification email.').message);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Badge tone={status === 'success' ? 'success' : 'primary'}>
          Email Verification
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Verify your email
        </h1>
      </div>

      {status === 'verifying' && (
        <div className="py-4 flex justify-center">
          <LoadingIndicator label="Verifying your email address..." />
        </div>
      )}

      {status === 'success' && (
        <div
          role="status"
          className="rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 px-3.5 py-3 text-sm text-[#16A34A]"
        >
          {message}
        </div>
      )}

      {status === 'error' && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
        >
          {message}
        </div>
      )}

      {status !== 'success' && (
        <form onSubmit={handleResend} noValidate className="space-y-4 pt-2 border-t border-[#E2E8F0]">
          <p className="text-xs text-[#64748B]">
            Need a new verification link? Enter your account email below.
          </p>

          {resendSuccess && (
            <div
              role="status"
              className="rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 px-3.5 py-2.5 text-xs font-medium text-[#16A34A]"
            >
              {resendSuccess}
            </div>
          )}

          <Input
            label="Email"
            type="email"
            placeholder="akash.das@example.com"
            value={resendEmail}
            onChange={(e) => setResendEmail(e.target.value)}
            error={resendError}
            autoComplete="email"
            disabled={isResending}
          />

          <Button type="submit" fullWidth loading={isResending}>
            Resend Verification Email
          </Button>
        </form>
      )}

      <div className="text-center text-xs text-[#64748B]">
        <Link to={user ? '/dashboard' : '/login'} className="font-semibold text-[#4F46E5] hover:underline">
          {user ? 'Return to Dashboard' : 'Back to Sign In'}
        </Link>
      </div>
    </div>
  );
}
