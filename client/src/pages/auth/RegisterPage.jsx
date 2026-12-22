import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Input } from '../../components/common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { isValidEmail } from '../../utils/validation.js';

const USERNAME_REGEX = /^[a-z0-9_]+$/;

export default function RegisterPage() {
  const { register } = useAuth();

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!form.fullName.trim()) {
      nextErrors.fullName = 'Full name is required.';
    } else if (form.fullName.trim().length < 2) {
      nextErrors.fullName = 'Full name must be at least 2 characters.';
    }

    const username = form.username.trim().toLowerCase();
    if (!username) {
      nextErrors.username = 'Username is required.';
    } else if (username.length < 3 || username.length > 30) {
      nextErrors.username = 'Username must be between 3 and 30 characters.';
    } else if (!USERNAME_REGEX.test(username)) {
      nextErrors.username = 'Use only lowercase letters, numbers, and underscores.';
    }

    if (!form.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!isValidEmail(form.email)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!form.password) {
      nextErrors.password = 'Password is required.';
    } else if (form.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    } else if (form.password.length > 72) {
      nextErrors.password = 'Password cannot exceed 72 characters.';
    } else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(form.password)) {
      nextErrors.password = 'Include uppercase, lowercase, and a number.';
    }

    if (!form.confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password.';
    } else if (form.confirmPassword !== form.password) {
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
      const result = await register({
        fullName: form.fullName.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      if (!result.ok) {
        setSubmitError(result.error?.message || 'Registration failed.');
        return;
      }

      setSuccessMessage('Account created successfully. You can now sign in.');
      setForm({
        fullName: '',
        username: '',
        email: '',
        password: '',
        confirmPassword: '',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Badge tone="primary">Get Started</Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Create your account
        </h1>
        <p className="text-sm text-[#64748B]">
          Join communities, start discussions, and message members.
        </p>
      </div>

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

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Full Name"
          type="text"
          placeholder="Akash Das"
          value={form.fullName}
          onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
          error={errors.fullName}
          autoComplete="name"
          disabled={isSubmitting}
        />

        <Input
          label="Username"
          type="text"
          placeholder="akash_das"
          value={form.username}
          onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))}
          error={errors.username}
          autoComplete="username"
          disabled={isSubmitting}
        />

        <Input
          label="Email"
          type="email"
          placeholder="akash.das@example.com"
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
          error={errors.email}
          autoComplete="email"
          disabled={isSubmitting}
        />

        <Input
          label="Password"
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
          value={form.password}
          onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
          error={errors.password}
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        <Input
          label="Confirm Password"
          type={showPassword ? 'text' : 'password'}
          placeholder="Re-enter your password"
          value={form.confirmPassword}
          onChange={(e) =>
            setForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
          }
          error={errors.confirmPassword}
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        <Button type="submit" fullWidth loading={isSubmitting}>
          Create Account
        </Button>
      </form>

      <p className="text-center text-xs text-[#64748B]">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-[#4F46E5] hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
