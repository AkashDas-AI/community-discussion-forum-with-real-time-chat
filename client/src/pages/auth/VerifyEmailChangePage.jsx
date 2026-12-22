import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, LoadingIndicator } from '../../components/common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  extractApiError,
  verifyEmailChangeRequest,
} from '../../services/authService.js';
import { runSingleUseVerification } from '../../utils/verificationGuard.js';

export default function VerifyEmailChangePage() {
  const [searchParams] = useSearchParams();
  const { clearSession } = useAuth();
  const token = searchParams.get('token') || '';
  const clearSessionRef = useRef(clearSession);
  const handledSuccessRef = useRef('');

  const [status, setStatus] = useState(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(
    token ? '' : 'Missing email-change confirmation token.'
  );

  useEffect(() => {
    clearSessionRef.current = clearSession;
  }, [clearSession]);

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing email-change confirmation token.');
      return;
    }

    let active = true;
    setStatus('verifying');
    setMessage('');

    runSingleUseVerification(`email-change:${token}`, () =>
      verifyEmailChangeRequest(token)
    )
      .then((res) => {
        if (!active) return;
        if (handledSuccessRef.current !== token) {
          handledSuccessRef.current = token;
          clearSessionRef.current?.();
        }
        setStatus('success');
        setMessage(
          res?.message || 'Email address updated successfully. Please sign in again.'
        );
      })
      .catch((err) => {
        if (!active) return;
        setStatus('error');
        setMessage(
          extractApiError(err, 'Email change link is invalid or has expired.').message
        );
      });

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Badge tone={status === 'success' ? 'success' : 'primary'}>
          Email Change
        </Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Confirm new email address
        </h1>
      </div>

      {status === 'verifying' && (
        <div className="py-4 flex justify-center">
          <LoadingIndicator label="Confirming email change..." />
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

      <p className="text-center text-xs text-[#64748B]">
        <Link to="/login" className="font-semibold text-[#4F46E5] hover:underline">
          Go to Sign In
        </Link>
      </p>
    </div>
  );
}
