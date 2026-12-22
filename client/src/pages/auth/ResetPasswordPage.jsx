import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Button, Input } from '../../components/common/index.js';
import { extractApiError, resetPasswordRequest } from '../../services/authService.js';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!token) {
      nextErrors.token = 'Reset token is missing from the link.';
    }
    if (!password) {
      nextErrors.password = 'New password is required.';
    } else if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    } else if (password.length > 72) {
      nextErrors.password = 'Password cannot exceed 72 characters.';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      nextErrors.password = 'Include uppercase, lowercase, and a number.';
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your new password.';
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validate();
    setErrors(validationErrors);
    setSubmitError('');
    setSuccessMessage('');
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const res = await resetPasswordRequest({ token, password });
      setSuccessMessage(
        res?.message || 'Password reset successfully. Please sign in again.'
      );
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setSubmitError(
        extractApiError(err, 'Password reset link is invalid or expired.').message
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Badge tone="primary">Password Reset</Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Choose a new password
        </h1>
        <p className="text-sm text-[#64748B]">
          All existing sessions will be signed out once your password is updated.
        </p>
      </div>

      {!token && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          Missing reset token. Please use the link from your password reset email or{' '}
          <Link to="/forgot-password" className="underline font-semibold">
            request a new one
          </Link>
          .
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {submitError}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 px-3.5 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          {successMessage}{' '}
          <Link to="/login" className="underline font-semibold">
            Sign in →
          </Link>
        </div>
      )}

      {!successMessage && (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            label="New Password"
            labelAction={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            }
            type={showPassword ? 'text' : 'password'}
            placeholder="Min 8 chars, upper, lower & number"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            autoComplete="new-password"
            disabled={isSubmitting || !token}
          />

          <Input
            label="Confirm New Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={errors.confirmPassword}
            autoComplete="new-password"
            disabled={isSubmitting || !token}
          />

          <Button type="submit" fullWidth loading={isSubmitting} disabled={!token}>
            Reset Password
          </Button>
        </form>
      )}

      <p className="text-center text-xs text-[#64748B]">
        <Link to="/login" className="font-semibold text-[#4F46E5] hover:underline">
          Back to Sign In
        </Link>
      </p>
    </div>
  );
}
