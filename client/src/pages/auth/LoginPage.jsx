import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Input } from '../../components/common/index.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submittedNotice, setSubmittedNotice] = useState('');

  const validate = () => {
    const nextErrors = {};
    if (!form.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.password) {
      nextErrors.password = 'Password is required.';
    }
    return nextErrors;
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setSubmittedNotice('');
      return;
    }
    setSubmittedNotice(
      'Form validated (UI preview only — authentication will be connected in Phase 5).'
    );
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Badge tone="primary">Welcome Back</Badge>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Sign in to your account
        </h1>
        <p className="text-sm text-[#64748B]">
          Join discussions and connect with community members.
        </p>
      </div>

      {submittedNotice && (
        <div
          role="status"
          className="rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 px-3.5 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          {submittedNotice}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Email"
          type="email"
          placeholder="akash.das@example.com"
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
          error={errors.email}
          autoComplete="email"
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold uppercase tracking-wide text-[#0F172A]"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="text-xs font-medium text-[#4F46E5] hover:underline cursor-pointer"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Enter your password"
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
            aria-invalid={Boolean(errors.password)}
            autoComplete="current-password"
            className={`w-full h-10 px-3 text-sm bg-white text-[#0F172A] placeholder:text-[#64748B]/70 border rounded-lg transition-colors ${
              errors.password ? 'border-red-500' : 'border-[#E2E8F0] hover:border-slate-300'
            }`}
          />
          {errors.password && (
            <p className="text-xs text-red-600">{errors.password}</p>
          )}
        </div>

        <Button type="submit" fullWidth>
          Sign In
        </Button>
      </form>

      <p className="text-center text-xs text-[#64748B]">
        Don&apos;t have an account?{' '}
        <Link to="/register" className="font-semibold text-[#4F46E5] hover:underline">
          Create one
        </Link>
      </p>
    </div>
  );
}
