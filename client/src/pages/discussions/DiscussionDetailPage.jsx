import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingIndicator,
  Modal,
  PageHeader,
  Textarea,
} from '../../components/common/index.js';
import CommentsSection from '../../components/comments/CommentsSection.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatRelativeDate } from '../../data/mockData.js';
import {
  deleteDiscussionRequest,
  formatDiscussionError,
  getDiscussionRequest,
  updateDiscussionRequest,
} from '../../services/discussionService.js';
import {
  DISCUSSION_CATEGORIES,
  DISCUSSION_CONTENT_MAX,
  DISCUSSION_TITLE_MAX,
  canManageDiscussion,
  validateDiscussionForm,
} from '../../utils/discussionUtils.js';

export default function DiscussionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [discussion, setDiscussion] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isNotFound, setIsNotFound] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [notice, setNotice] = useState(location.state?.notice || '');

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    category: DISCUSSION_CATEGORIES[0],
    content: '',
    tags: '',
  });
  const [editErrors, setEditErrors] = useState({});
  const [editSubmitError, setEditSubmitError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setIsEditOpen(false);
    setIsDeleteOpen(false);
    setEditErrors({});
    setEditSubmitError('');
    setDeleteError('');
    setNotice(location.state?.notice || '');
  }, [id, location.state]);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchDiscussion() {
      setIsLoading(true);
      setError('');
      setIsNotFound(false);

      try {
        const result = await getDiscussionRequest(id, {
          signal: controller.signal,
        });
        if (!result) {
          setIsNotFound(true);
          setDiscussion(null);
          return;
        }
        setDiscussion(result);
      } catch (err) {
        const parsed = formatDiscussionError(
          err,
          'Unable to load this discussion. Please try again.'
        );
        if (parsed.isCanceled) return;
        if (parsed.status === 404 || parsed.code === 'DISCUSSION_NOT_FOUND') {
          setIsNotFound(true);
        } else {
          setError(parsed.message);
        }
        setDiscussion(null);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchDiscussion();
    return () => controller.abort();
  }, [id, reloadTick]);

  const canManage = canManageDiscussion(discussion, user);
  const isEmailVerified = Boolean(user?.emailVerified);

  const handleCommentAdded = useCallback(() => {
    setDiscussion((prev) =>
      prev ? { ...prev, commentCount: (prev.commentCount ?? 0) + 1 } : prev
    );
  }, []);

  const handleCommentDeleted = useCallback(() => {
    setDiscussion((prev) =>
      prev
        ? { ...prev, commentCount: Math.max(0, (prev.commentCount ?? 0) - 1) }
        : prev
    );
  }, []);

  const openEditModal = () => {
    if (!discussion) return;
    setEditForm({
      title: discussion.title || '',
      category: discussion.category || DISCUSSION_CATEGORIES[0],
      content: discussion.content || '',
      tags: Array.isArray(discussion.tags) ? discussion.tags.join(', ') : '',
    });
    setEditErrors({});
    setEditSubmitError('');
    setIsEditOpen(true);
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    if (isSaving || !discussion) return;

    const validation = validateDiscussionForm(editForm);
    setEditErrors(validation.errors);
    setEditSubmitError('');
    if (!validation.isValid) return;

    setIsSaving(true);
    try {
      const updated = await updateDiscussionRequest(discussion.id, validation.payload);
      if (!updated) {
        setEditSubmitError(
          'Unable to confirm the updated discussion. Please refresh and try again.'
        );
        return;
      }
      setDiscussion(updated);
      setNotice('Discussion updated successfully.');
      setIsEditOpen(false);
    } catch (err) {
      const parsed = formatDiscussionError(
        err,
        'Unable to update discussion. Please try again.'
      );
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setEditErrors(parsed.fieldErrors);
      }
      setEditSubmitError(parsed.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (isDeleting || !discussion) return;

    setDeleteError('');
    setIsDeleting(true);
    try {
      await deleteDiscussionRequest(discussion.id);
      navigate('/discussions', { replace: true });
    } catch (err) {
      const parsed = formatDiscussionError(
        err,
        'Unable to delete discussion. Please try again.'
      );
      setDeleteError(parsed.message);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-16 flex justify-center">
        <LoadingIndicator label="Loading discussion..." />
      </div>
    );
  }

  if (isNotFound) {
    return (
      <div className="space-y-6">
        <PageHeader title="Discussion Not Found" />
        <EmptyState
          title="We couldn't find that discussion"
          description="It may have been deleted or the link may be invalid."
          action={
            <Link to="/discussions">
              <Button size="sm">Back to Discussions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (error || !discussion) {
    return (
      <div className="space-y-6">
        <PageHeader title="Discussion" />
        <ErrorState
          title="Unable to load discussion"
          message={error || 'An unexpected error occurred.'}
          onRetry={() => setReloadTick((prev) => prev + 1)}
        />
      </div>
    );
  }

  const authorName =
    discussion.author?.fullName || discussion.author?.username || 'Deleted User';
  const authorRole = discussion.author?.id ? discussion.author.role : 'Former Member';

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-[#64748B]">
        <Link to="/discussions" className="hover:text-[#4F46E5] no-underline">
          Discussions
        </Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium truncate">
          {discussion.title}
        </span>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 px-4 py-2.5 text-sm text-[#16A34A]"
        >
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar
                  name={authorName}
                  size="md"
                  online={Boolean(discussion.author?.isOnline)}
                />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {authorName}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {authorRole} · {formatRelativeDate(discussion.createdAt)}
                    {discussion.editedAt
                      ? ` · Edited ${formatRelativeDate(discussion.editedAt)}`
                      : ''}
                  </p>
                </div>
              </div>
              <Badge tone="primary">{discussion.category}</Badge>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {discussion.title}
            </h1>

            <p className="text-sm sm:text-base text-[#0F172A] leading-relaxed whitespace-pre-line">
              {discussion.content}
            </p>

            {discussion.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {discussion.tags.map((tag) => (
                  <Badge key={tag} tone="neutral">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 text-xs text-[#64748B]">
                <span>{discussion.likeCount ?? 0} likes</span>
                <span>{discussion.commentCount ?? 0} comments</span>
              </div>

              {canManage && (
                <div className="flex items-center gap-2">
                  {!isEmailVerified && (
                    <Link
                      to="/verify-email"
                      className="text-xs font-medium text-amber-700 hover:underline mr-1"
                    >
                      Verify email to edit/delete
                    </Link>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!isEmailVerified}
                    onClick={openEditModal}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={!isEmailVerified}
                    onClick={() => {
                      setDeleteError('');
                      setIsDeleteOpen(true);
                    }}
                  >
                    Delete
                  </Button>
                </div>
              )}
            </div>
          </Card>

          <CommentsSection
            discussionId={discussion.id}
            commentCount={discussion.commentCount ?? 0}
            onCommentAdded={handleCommentAdded}
            onCommentDeleted={handleCommentDeleted}
          />
        </div>

        <aside className="space-y-6">
          {discussion.community && (
            <Card className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Community
              </p>
              <h2 className="text-base font-bold text-[#0F172A]">
                {discussion.community.name}
              </h2>
              <Badge tone="neutral">{discussion.community.category}</Badge>
            </Card>
          )}

          <Card className="space-y-2 text-xs text-[#64748B]">
            <p className="font-semibold uppercase tracking-wide text-[#0F172A]">
              Thread Info
            </p>
            <p>Posted: {formatRelativeDate(discussion.createdAt)}</p>
            {discussion.editedAt && (
              <p>Last edited: {formatRelativeDate(discussion.editedAt)}</p>
            )}
            <Link
              to="/discussions"
              className="inline-block pt-2 font-semibold text-[#4F46E5] hover:underline no-underline"
            >
              ← Back to all discussions
            </Link>
          </Card>
        </aside>
      </div>

      <Modal
        isOpen={isEditOpen}
        onClose={() => {
          if (!isSaving) setIsEditOpen(false);
        }}
        title="Edit Discussion"
      >
        <form onSubmit={handleSaveEdit} noValidate className="space-y-4">
          {editSubmitError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {editSubmitError}
            </div>
          )}

          <Input
            label="Title"
            value={editForm.title}
            maxLength={DISCUSSION_TITLE_MAX}
            onChange={(e) => {
              setEditForm((prev) => ({ ...prev, title: e.target.value }));
              if (editErrors.title) setEditErrors((prev) => ({ ...prev, title: '' }));
            }}
            error={editErrors.title}
            disabled={isSaving}
          />

          <div className="space-y-1.5">
            <label
              htmlFor="edit-discussion-category"
              className="block text-xs font-semibold uppercase tracking-wide text-[#0F172A]"
            >
              Category
            </label>
            <select
              id="edit-discussion-category"
              value={editForm.category}
              onChange={(e) =>
                setEditForm((prev) => ({ ...prev, category: e.target.value }))
              }
              disabled={isSaving}
              className="w-full h-10 px-3 text-sm bg-white text-[#0F172A] border border-[#E2E8F0] rounded-lg"
            >
              {DISCUSSION_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>

          <Textarea
            label="Content"
            rows={6}
            value={editForm.content}
            maxLength={DISCUSSION_CONTENT_MAX}
            onChange={(e) => {
              setEditForm((prev) => ({ ...prev, content: e.target.value }));
              if (editErrors.content) setEditErrors((prev) => ({ ...prev, content: '' }));
            }}
            error={editErrors.content}
            disabled={isSaving}
          />

          <Input
            label="Tags (Optional)"
            value={editForm.tags}
            onChange={(e) => {
              setEditForm((prev) => ({ ...prev, tags: e.target.value }));
              if (editErrors.tags) setEditErrors((prev) => ({ ...prev, tags: '' }));
            }}
            error={editErrors.tags}
            hint="Comma-separated, up to 5 tags"
            disabled={isSaving}
          />

          <div className="pt-2 flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={isSaving}
              onClick={() => setIsEditOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={isSaving} disabled={isSaving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isDeleteOpen}
        onClose={() => {
          if (!isDeleting) setIsDeleteOpen(false);
        }}
        title="Delete Discussion"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#0F172A]">
            Are you sure you want to delete this discussion? This action will remove
            the thread from the community feed.
          </p>

          {deleteError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {deleteError}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={isDeleting}
              onClick={() => setIsDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={isDeleting}
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              Delete Discussion
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
