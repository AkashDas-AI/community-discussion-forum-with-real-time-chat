import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Button,
  Card,
  Input,
  PageHeader,
  Textarea,
} from '../../components/common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  createDiscussionRequest,
  formatDiscussionError,
} from '../../services/discussionService.js';
import {
  DISCUSSION_CATEGORIES,
  DISCUSSION_CONTENT_MAX,
  DISCUSSION_TITLE_MAX,
  validateDiscussionForm,
} from '../../utils/discussionUtils.js';

export default function CreateDiscussionPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isEmailVerified = Boolean(user?.emailVerified);

  const [form, setForm] = useState({
    title: '',
    category: DISCUSSION_CATEGORIES[0],
    content: '',
    tags: '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || !isEmailVerified) return;

    const validation = validateDiscussionForm(form);
    setErrors(validation.errors);
    setSubmitError('');

    if (!validation.isValid) return;

    setIsSubmitting(true);
    try {
      const created = await createDiscussionRequest(validation.payload);
      if (created?.id) {
        navigate(`/discussions/${created.id}`, {
          replace: true,
          state: { notice: 'Discussion published successfully.' },
        });
      } else {
        navigate('/discussions', { replace: true });
      }
    } catch (err) {
      const parsed = formatDiscussionError(
        err,
        'Unable to publish discussion. Please try again.'
      );
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setErrors(parsed.fieldErrors);
      }
      setSubmitError(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        eyebrow="Compose"
        title="Create Discussion"
        description="Start a new technical thread for the community."
      />

      {!isEmailVerified && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span>
            Please verify your email address before creating a new discussion.
          </span>
          <Link
            to="/verify-email"
            className="font-semibold text-[#4F46E5] hover:underline whitespace-nowrap"
          >
            Verify Email →
          </Link>
        </div>
      )}

      <Card>
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {submitError}
            </div>
          )}

          <Input
            label="Discussion Title"
            placeholder="e.g., Best practices for Socket.IO room authorization"
            value={form.title}
            maxLength={DISCUSSION_TITLE_MAX}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, title: e.target.value }));
              if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
            }}
            error={errors.title}
            hint={`${form.title.length}/${DISCUSSION_TITLE_MAX} characters`}
            disabled={isSubmitting}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="discussion-category"
              className="block text-xs font-semibold uppercase tracking-wide text-[#0F172A]"
            >
              Category
            </label>
            <select
              id="discussion-category"
              value={form.category}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, category: e.target.value }))
              }
              disabled={isSubmitting}
              className="w-full h-10 px-3 text-sm bg-white text-[#0F172A] border border-[#E2E8F0] rounded-lg"
            >
              {DISCUSSION_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="text-xs text-red-600">{errors.category}</p>
            )}
          </div>

          <Textarea
            label="Content"
            rows={7}
            placeholder="Share context, architecture notes, or questions for the community..."
            value={form.content}
            maxLength={DISCUSSION_CONTENT_MAX}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, content: e.target.value }));
              if (errors.content) setErrors((prev) => ({ ...prev, content: '' }));
            }}
            error={errors.content}
            hint={`${form.content.length}/${DISCUSSION_CONTENT_MAX} characters`}
            disabled={isSubmitting}
          />

          <Input
            label="Tags (Optional)"
            placeholder="e.g., react, express, socketio"
            value={form.tags}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, tags: e.target.value }));
              if (errors.tags) setErrors((prev) => ({ ...prev, tags: '' }));
            }}
            error={errors.tags}
            hint="Comma-separated, up to 5 tags"
            disabled={isSubmitting}
          />

          <div className="pt-2 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={isSubmitting}
              onClick={() => navigate('/discussions')}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={isSubmitting}
              disabled={!isEmailVerified || isSubmitting}
            >
              Publish Discussion
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
