import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Input } from '../../components/common/index.js';
import { extractApiError, forgotPasswordRequest } from '../../services/authService.js';
import { isValidEmail } from '../../utils/validation.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError('Email address is required.');
      return;
    }
    if (!isValidEmail(trimmed)) {
      setError('Enter a valid email address.');
      return;
    }

    setError('');
    setSuccessMessage('');
    setIsSubmitting(true);
    try {
      const res = await forgotPasswordRequest(trimmed);
      setSuccessMessage(
        res?.message || 'If an account exists for that email, a password reset link has been sent.'
      );
    } catch (err) {
      setError(extractApiError(err, 'Unable to process request right now.').message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Badge tone="primary">Password Recovery</Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Forgot your password?
        </h1>
        <p className="text-sm text-[#64748B]">
          Enter your email and we&apos;ll send a single-use link to reset your password.
        </p>
      </div>

      {successMessage && (
        <div
          role="status"
          className="rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 px-3.5 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Email"
          type="email"
          placeholder="akash.das@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
          autoComplete="email"
          disabled={isSubmitting}
        />

        <Button type="submit" fullWidth loading={isSubmitting}>
          Send Reset Link
        </Button>
      </form>

      <p className="text-center text-xs text-[#64748B]">
        Remembered your password?{' '}
        <Link to="/login" className="font-semibold text-[#4F46E5] hover:underline">
          Back to Sign In
        </Link>
      </p>
    </div>
  );
}
