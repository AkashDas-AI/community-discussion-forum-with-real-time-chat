import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Input } from '../../components/common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { isValidEmail } from '../../utils/validation.js';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from?.pathname || '/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!form.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!isValidEmail(form.email)) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!form.password) {
      nextErrors.password = 'Password is required.';
    }
    return nextErrors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const validationErrors = validate();
    setErrors(validationErrors);
    setSubmitError('');
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      const result = await login({
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });

      if (!result.ok) {
        setSubmitError(result.error?.message || 'Invalid email or password.');
        return;
      }

      navigate(fromPath, { replace: true });
    } finally {
      setIsSubmitting(false);
    }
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

      {submitError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {submitError}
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
          placeholder="Enter your password"
          value={form.password}
          onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
          error={errors.password}
          autoComplete="current-password"
          disabled={isSubmitting}
        />

        <Button type="submit" fullWidth loading={isSubmitting}>
          Sign In
        </Button>
      </form>

      <div className="text-center text-xs text-[#64748B] space-y-2">
        <p>
          <Link to="/forgot-password" className="font-medium text-[#4F46E5] hover:underline">
            Forgot your password?
          </Link>
        </p>
        <p>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-[#4F46E5] hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
