import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  SectionHeader,
} from '../common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  changeEmailRequest,
  changePasswordRequest,
  deactivateAccountRequest,
  deleteAccountRequest,
  extractApiError,
} from '../../services/authService.js';
import { isValidEmail } from '../../utils/validation.js';

export default function AccountSecuritySection() {
  const { user, clearSession, refreshUser } = useAuth();
  const navigate = useNavigate();

  // Password change state
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwLoading, setPwLoading] = useState(false);

  // Email change state
  const [emailForm, setEmailForm] = useState({
    newEmail: '',
    currentPassword: '',
  });
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);

  // Deactivate modal state
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivatePassword, setDeactivatePassword] = useState('');
  const [deactivateError, setDeactivateError] = useState('');
  const [deactivateLoading, setDeactivateLoading] = useState(false);

  // Delete modal state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (pwLoading) return;
    setPwError('');
    setPwSuccess('');

    if (!pwForm.currentPassword) {
      setPwError('Current password is required.');
      return;
    }
    if (
      pwForm.newPassword.length < 8 ||
      pwForm.newPassword.length > 72 ||
      !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(pwForm.newPassword)
    ) {
      setPwError('New password must be 8–72 chars with uppercase, lowercase, and a number.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwLoading(true);
    try {
      const res = await changePasswordRequest({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      setPwSuccess(res?.message || 'Password updated successfully.');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPwError(extractApiError(err, 'Failed to update password.').message);
    } finally {
      setPwLoading(false);
    }
  };

  const handleChangeEmail = async (e) => {
    e.preventDefault();
    if (emailLoading) return;
    setEmailError('');
    setEmailSuccess('');

    const normalized = emailForm.newEmail.trim().toLowerCase();
    if (!normalized || !isValidEmail(normalized)) {
      setEmailError('Enter a valid new email address.');
      return;
    }
    if (!emailForm.currentPassword) {
      setEmailError('Current password is required.');
      return;
    }

    setEmailLoading(true);
    try {
      const res = await changeEmailRequest({
        newEmail: normalized,
        currentPassword: emailForm.currentPassword,
      });
      setEmailSuccess(res?.message || 'Verification link processed for your new email.');
      setEmailForm({ newEmail: '', currentPassword: '' });
      refreshUser();
    } catch (err) {
      setEmailError(extractApiError(err, 'Failed to request email change.').message);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleDeactivate = async (e) => {
    e.preventDefault();
    if (deactivateLoading) return;
    if (!deactivatePassword) {
      setDeactivateError('Current password is required.');
      return;
    }
    setDeactivateError('');
    setDeactivateLoading(true);
    try {
      await deactivateAccountRequest(deactivatePassword);
      setDeactivateOpen(false);
      clearSession();
      navigate('/login', { replace: true });
    } catch (err) {
      setDeactivateError(extractApiError(err, 'Failed to deactivate account.').message);
    } finally {
      setDeactivateLoading(false);
    }
  };

  const handleDelete = async (e) => {
    e.preventDefault();
    if (deleteLoading) return;
    if (!deletePassword) {
      setDeleteError('Current password is required.');
      return;
    }
    if (deleteConfirmText !== 'DELETE') {
      setDeleteError('Type DELETE to confirm permanent deletion.');
      return;
    }
    setDeleteError('');
    setDeleteLoading(true);
    try {
      await deleteAccountRequest({
        currentPassword: deletePassword,
        confirmation: 'DELETE',
      });
      setDeleteOpen(false);
      clearSession();
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(extractApiError(err, 'Failed to delete account.').message);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <section className="space-y-6 pt-4 border-t border-[#E2E8F0]">
      <SectionHeader
        title="Account Security"
        description="Manage your password, email address, and account lifecycle."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <h3 className="text-sm font-semibold text-[#0F172A]">Change Password</h3>
          {pwError && (
            <p role="alert" className="text-xs text-red-600">{pwError}</p>
          )}
          {pwSuccess && (
            <p role="status" className="text-xs font-medium text-[#16A34A]">{pwSuccess}</p>
          )}
          <form onSubmit={handleChangePassword} noValidate className="space-y-3">
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              disabled={pwLoading}
            />
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 chars, upper, lower & number"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              disabled={pwLoading}
            />
            <Input
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              disabled={pwLoading}
            />
            <Button type="submit" size="sm" loading={pwLoading}>
              Update Password
            </Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0F172A]">Change Email</h3>
            {user?.pendingEmail && <Badge tone="warning">Pending Verification</Badge>}
          </div>
          <p className="text-xs text-[#64748B]">
            Current email: <span className="font-medium text-[#0F172A]">{user?.email || '—'}</span>
            {user?.pendingEmail && (
              <>
                <br />
                Pending email: <span className="font-medium text-amber-700">{user.pendingEmail}</span>
              </>
            )}
          </p>
          {emailError && (
            <p role="alert" className="text-xs text-red-600">{emailError}</p>
          )}
          {emailSuccess && (
            <p role="status" className="text-xs font-medium text-[#16A34A]">{emailSuccess}</p>
          )}
          <form onSubmit={handleChangeEmail} noValidate className="space-y-3">
            <Input
              label="New Email Address"
              type="email"
              autoComplete="email"
              value={emailForm.newEmail}
              onChange={(e) => setEmailForm((p) => ({ ...p, newEmail: e.target.value }))}
              disabled={emailLoading}
            />
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              value={emailForm.currentPassword}
              onChange={(e) => setEmailForm((p) => ({ ...p, currentPassword: e.target.value }))}
              disabled={emailLoading}
            />
            <Button type="submit" size="sm" loading={emailLoading}>
              Request Email Change
            </Button>
          </form>
        </Card>
      </div>

      <Card className="border-red-200 bg-red-50/30 space-y-4">
        <h3 className="text-sm font-semibold text-red-700">Danger Zone</h3>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-red-200/70">
          <div>
            <p className="text-sm font-medium text-[#0F172A]">Deactivate Account</p>
            <p className="text-xs text-[#64748B]">
              Signs out all sessions and prevents login. Existing discussions and comments remain intact.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setDeactivateError('');
              setDeactivatePassword('');
              setDeactivateOpen(true);
            }}
          >
            Deactivate
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[#0F172A]">Delete Account Permanently</p>
            <p className="text-xs text-[#64748B]">
              Removes personal information and revokes all sessions. Community discussions remain anonymized.
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setDeleteError('');
              setDeletePassword('');
              setDeleteConfirmText('');
              setDeleteOpen(true);
            }}
          >
            Delete Account
          </Button>
        </div>
      </Card>

      <Modal
        isOpen={deactivateOpen}
        onClose={() => setDeactivateOpen(false)}
        title="Deactivate Account"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeactivateOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" type="submit" form="deactivate-form" loading={deactivateLoading}>
              Confirm Deactivation
            </Button>
          </>
        }
      >
        <form id="deactivate-form" onSubmit={handleDeactivate} noValidate className="space-y-4">
          <p className="text-sm text-[#64748B]">
            Your account will be marked inactive and all devices will be signed out immediately.
          </p>
          <Input
            label="Current Password"
            type="password"
            autoComplete="current-password"
            value={deactivatePassword}
            onChange={(e) => setDeactivatePassword(e.target.value)}
            error={deactivateError}
            disabled={deactivateLoading}
          />
        </form>
      </Modal>

      <Modal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Permanently Delete Account"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              type="submit"
              form="delete-account-form"
              loading={deleteLoading}
            >
              Permanently Delete
            </Button>
          </>
        }
      >
        <form id="delete-account-form" onSubmit={handleDelete} noValidate className="space-y-4">
          <p className="text-sm text-red-700">
            This action is permanent and cannot be undone. Personal account details will be anonymized, sessions revoked, and tokens deleted.
          </p>
          <Input
            label="Current Password"
            type="password"
            autoComplete="current-password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            disabled={deleteLoading}
          />
          <Input
            label="Type DELETE to confirm"
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            error={deleteError}
            disabled={deleteLoading}
          />
        </form>
      </Modal>
    </section>
  );
}
