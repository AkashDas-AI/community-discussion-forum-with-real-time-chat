import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  Modal,
  SectionHeader,
  Textarea,
} from '../common/index.js';
import CommentItem from './CommentItem.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  createCommentRequest,
  createReplyRequest,
  deleteCommentRequest,
  formatCommentError,
  listCommentsRequest,
  updateCommentRequest,
} from '../../services/commentService.js';
import {
  COMMENTS_PAGE_LIMIT,
  COMMENT_CONTENT_MAX,
  COMMENT_SORTS,
  appendUniqueComments,
  applyDeletedComment,
  attachReplyToComment,
  insertCreatedComment,
  updateCommentInList,
  validateCommentContent,
} from '../../utils/commentUtils.js';

export default function CommentsSection({
  discussionId,
  commentCount = 0,
  onCommentAdded,
  onCommentDeleted,
}) {
  const { user } = useAuth();
  const isAuthenticated = Boolean(user);
  const isEmailVerified = Boolean(user?.emailVerified);
  const canPost = isAuthenticated && isEmailVerified;

  const [comments, setComments] = useState([]);
  const [sortBy, setSortBy] = useState('oldest');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: COMMENTS_PAGE_LIMIT,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentNotice, setCommentNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const requestSeqRef = useRef(0);

  // Reset state whenever the active discussion changes
  useEffect(() => {
    setComments([]);
    setCommentText('');
    setCommentError('');
    setCommentNotice('');
    setLoadError('');
    setDeleteTarget(null);
    setDeleteError('');
    setPagination({
      page: 1,
      limit: COMMENTS_PAGE_LIMIT,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    });
  }, [discussionId]);

  useEffect(() => {
    if (!discussionId) return;
    const controller = new AbortController();
    const requestId = ++requestSeqRef.current;

    async function fetchComments() {
      setIsLoading(true);
      setLoadError('');
      try {
        const result = await listCommentsRequest(
          discussionId,
          { page: 1, limit: COMMENTS_PAGE_LIMIT, sort: sortBy },
          { signal: controller.signal }
        );
        if (requestId !== requestSeqRef.current) return;
        setComments(result.comments);
        setPagination(result.pagination);
      } catch (err) {
        const parsed = formatCommentError(err, 'Unable to load comments.');
        if (parsed.isCanceled || requestId !== requestSeqRef.current) return;
        setLoadError(parsed.message);
      } finally {
        if (requestId === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    }

    fetchComments();
    return () => controller.abort();
  }, [discussionId, sortBy, reloadTick]);

  const handleLoadMore = async () => {
    if (isLoadingMore || !pagination.hasNextPage) return;
    const nextPage = pagination.page + 1;
    const requestId = ++requestSeqRef.current;

    setIsLoadingMore(true);
    setLoadError('');
    try {
      const result = await listCommentsRequest(discussionId, {
        page: nextPage,
        limit: COMMENTS_PAGE_LIMIT,
        sort: sortBy,
      });
      if (requestId !== requestSeqRef.current) return;
      setComments((prev) => appendUniqueComments(prev, result.comments));
      setPagination(result.pagination);
    } catch (err) {
      const parsed = formatCommentError(err, 'Unable to load more comments.');
      if (requestId === requestSeqRef.current) {
        setLoadError(parsed.message);
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoadingMore(false);
      }
    }
  };

  const handleAddComment = async (event) => {
    event.preventDefault();
    if (isSubmitting || !canPost) return;

    const validation = validateCommentContent(commentText);
    if (!validation.isValid) {
      setCommentError(validation.error);
      return;
    }

    setCommentError('');
    setCommentNotice('');
    setIsSubmitting(true);
    try {
      const created = await createCommentRequest(discussionId, validation.content);
      if (created) {
        setComments((prev) => insertCreatedComment(prev, created, sortBy));
        setPagination((prev) => ({ ...prev, totalItems: prev.totalItems + 1 }));
        onCommentAdded?.();
        setCommentText('');
        setCommentNotice('Comment posted successfully.');
      }
    } catch (err) {
      const parsed = formatCommentError(err, 'Unable to post comment.');
      setCommentError(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReplySubmit = useCallback(
    async (parentCommentId, content) => {
      try {
        const reply = await createReplyRequest(discussionId, parentCommentId, content);
        if (!reply) {
          return { ok: false, error: 'Unable to confirm posted reply.' };
        }
        setComments((prev) => attachReplyToComment(prev, parentCommentId, reply));
        onCommentAdded?.();
        setCommentNotice('Reply posted successfully.');
        return { ok: true };
      } catch (err) {
        const parsed = formatCommentError(err, 'Unable to post reply.');
        return { ok: false, error: parsed.message };
      }
    },
    [discussionId, onCommentAdded]
  );

  const handleEditSubmit = useCallback(
    async (commentId, content) => {
      try {
        const updated = await updateCommentRequest(discussionId, commentId, content);
        if (!updated) {
          return { ok: false, error: 'Unable to confirm updated comment.' };
        }
        setComments((prev) => updateCommentInList(prev, updated));
        setCommentNotice('Comment updated successfully.');
        return { ok: true };
      } catch (err) {
        const parsed = formatCommentError(err, 'Unable to update comment.');
        return { ok: false, error: parsed.message };
      }
    },
    [discussionId]
  );

  const handleConfirmDelete = async () => {
    if (isDeleting || !deleteTarget) return;

    setDeleteError('');
    setIsDeleting(true);
    try {
      const result = await deleteCommentRequest(discussionId, deleteTarget.id);
      if (!result?.deleted) {
        setDeleteError('Unable to confirm comment deletion.');
        return;
      }
      setComments((prev) => applyDeletedComment(prev, result));
      if (!result.parentComment && !result.hasActiveReplies) {
        setPagination((prev) => ({
          ...prev,
          totalItems: Math.max(0, prev.totalItems - 1),
        }));
      }
      onCommentDeleted?.();
      setDeleteTarget(null);
      setCommentNotice('Comment deleted successfully.');
    } catch (err) {
      const parsed = formatCommentError(err, 'Unable to delete comment.');
      setDeleteError(parsed.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="space-y-4" aria-label="Comments">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionHeader
          title="Comments"
          count={commentCount}
          description="Join the discussion with a comment or reply to a thread."
        />

        <div className="flex items-center gap-2">
          <label
            htmlFor="comment-sort"
            className="text-xs font-semibold uppercase tracking-wide text-[#64748B]"
          >
            Sort
          </label>
          <select
            id="comment-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-white text-[#0F172A] border border-[#E2E8F0] rounded-lg"
          >
            {COMMENT_SORTS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!isEmailVerified && isAuthenticated && (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span>
            Please verify your email address before posting, editing, or deleting comments.
          </span>
          <Link
            to="/verify-email"
            className="font-semibold text-[#4F46E5] hover:underline whitespace-nowrap"
          >
            Verify Email →
          </Link>
        </div>
      )}

      {commentNotice && (
        <div
          role="status"
          className="rounded-lg border border-[#16A34A]/30 bg-[#16A34A]/10 px-3.5 py-2 text-xs font-medium text-[#16A34A]"
        >
          {commentNotice}
        </div>
      )}

      <Card>
        <form onSubmit={handleAddComment} noValidate className="space-y-3">
          <Textarea
            label="Add a comment"
            rows={3}
            placeholder="Share your thoughts on this discussion..."
            value={commentText}
            maxLength={COMMENT_CONTENT_MAX}
            onChange={(e) => {
              setCommentText(e.target.value);
              if (commentError) setCommentError('');
            }}
            error={commentError}
            hint={`${commentText.length}/${COMMENT_CONTENT_MAX} characters`}
            disabled={isSubmitting || !canPost}
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              loading={isSubmitting}
              disabled={isSubmitting || !canPost}
            >
              Post Comment
            </Button>
          </div>
        </form>
      </Card>

      {isLoading ? (
        <div className="py-8 flex justify-center">
          <LoadingIndicator label="Loading comments..." />
        </div>
      ) : loadError && comments.length === 0 ? (
        <ErrorState
          title="Could not load comments"
          message={loadError}
          onRetry={() => setReloadTick((prev) => prev + 1)}
        />
      ) : comments.length === 0 ? (
        <EmptyState
          title="No comments yet"
          description="Be the first member to share a comment in this discussion."
        />
      ) : (
        <div className="space-y-4">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              currentUser={user}
              isEmailVerified={isEmailVerified}
              canReply={canPost}
              onSubmitReply={handleReplySubmit}
              onSubmitEdit={handleEditSubmit}
              onRequestDelete={(target) => {
                setDeleteError('');
                setDeleteTarget(target);
              }}
            />
          ))}

          {loadError && (
            <ErrorState
              title="Could not load more comments"
              message={loadError}
              onRetry={handleLoadMore}
            />
          )}

          {pagination.hasNextPage && (
            <div className="pt-2 flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                loading={isLoadingMore}
                disabled={isLoadingMore}
                onClick={handleLoadMore}
              >
                Load More Comments
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError('');
          }
        }}
        title={deleteTarget?.parentComment ? 'Delete Reply' : 'Delete Comment'}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#0F172A]">
            Are you sure you want to delete this{' '}
            {deleteTarget?.parentComment ? 'reply' : 'comment'}? This action cannot
            be undone from your account.
            {!deleteTarget?.parentComment &&
              ' Existing replies will remain visible beneath a deleted-comment placeholder.'}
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
              onClick={() => {
                setDeleteTarget(null);
                setDeleteError('');
              }}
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
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
