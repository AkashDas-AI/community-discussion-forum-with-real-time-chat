import { useState } from 'react';
import { Avatar, Button, Textarea } from '../common/index.js';
import { formatRelativeDate } from '../../data/mockData.js';
import {
  COMMENT_CONTENT_MAX,
  DELETED_COMMENT_TEXT,
  canDeleteComment,
  canEditComment,
  resolveCommentAuthor,
  validateCommentContent,
} from '../../utils/commentUtils.js';

function InlineCommentEditor({
  initialContent,
  label,
  onSave,
  onCancel,
}) {
  const [text, setText] = useState(initialContent || '');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSaving) return;

    const validation = validateCommentContent(text);
    if (!validation.isValid) {
      setError(validation.error);
      return;
    }

    setError('');
    setIsSaving(true);
    try {
      const result = await onSave(validation.content);
      if (!result?.ok) {
        setError(result?.error || 'Unable to update comment.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="pt-2 space-y-2.5 border-t border-[#E2E8F0]">
      <Textarea
        label={label}
        rows={3}
        value={text}
        maxLength={COMMENT_CONTENT_MAX}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError('');
        }}
        error={error}
        hint={`${text.length}/${COMMENT_CONTENT_MAX} characters`}
        disabled={isSaving}
      />
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isSaving}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={isSaving} disabled={isSaving}>
          Save
        </Button>
      </div>
    </form>
  );
}

export default function CommentItem({
  comment,
  currentUser = null,
  isEmailVerified = false,
  canReply = false,
  onSubmitReply,
  onSubmitEdit,
  onRequestDelete,
}) {
  const isDeleted = Boolean(comment.isDeleted);
  const author = resolveCommentAuthor(comment);
  const replies = Array.isArray(comment.replies) ? comment.replies : [];

  const allowEdit = canEditComment(comment, currentUser);
  const allowDelete = canDeleteComment(comment, currentUser);

  const [isReplying, setIsReplying] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const [editingId, setEditingId] = useState(null);

  const handleCloseReply = () => {
    if (isSubmittingReply) return;
    setIsReplying(false);
    setReplyText('');
    setReplyError('');
  };

  const handleSubmitReply = async (event) => {
    event.preventDefault();
    if (isSubmittingReply || !onSubmitReply) return;

    const validation = validateCommentContent(replyText);
    if (!validation.isValid) {
      setReplyError(validation.error);
      return;
    }

    setReplyError('');
    setIsSubmittingReply(true);
    try {
      const result = await onSubmitReply(comment.id, validation.content);
      if (result?.ok) {
        setReplyText('');
        setIsReplying(false);
      } else {
        setReplyError(result?.error || 'Unable to post reply.');
      }
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleSaveEdit = async (targetId, content) => {
    if (!onSubmitEdit) return { ok: false, error: 'Editing is unavailable.' };
    const result = await onSubmitEdit(targetId, content);
    if (result?.ok) {
      setEditingId(null);
    }
    return result;
  };

  return (
    <div className="space-y-3">
      <div
        className={`rounded-xl border border-[#E2E8F0] p-4 space-y-2.5 ${
          isDeleted ? 'bg-[#F8FAFC]' : 'bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={author.name} size="sm" online={author.online} />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F172A] truncate">
                {author.name}
              </p>
              <p className="text-xs text-[#64748B]">
                {author.role} · {formatRelativeDate(comment.createdAt)}
                {comment.editedAt ? ' · Edited' : ''}
              </p>
            </div>
          </div>
          {!isDeleted && (
            <span className="text-xs font-medium text-[#64748B] shrink-0">
              {comment.likeCount ?? 0} likes
            </span>
          )}
        </div>

        {editingId === comment.id ? (
          <InlineCommentEditor
            initialContent={comment.content}
            label="Edit comment"
            onSave={(content) => handleSaveEdit(comment.id, content)}
            onCancel={() => setEditingId(null)}
          />
        ) : (
          <p
            className={`text-sm leading-relaxed whitespace-pre-line break-words ${
              isDeleted ? 'italic text-[#64748B]' : 'text-[#0F172A]'
            }`}
          >
            {isDeleted ? DELETED_COMMENT_TEXT : comment.content}
          </p>
        )}

        {!isDeleted && editingId !== comment.id && (canReply || allowEdit || allowDelete) && (
          <div className="pt-1 flex flex-wrap items-center gap-4">
            {canReply && (
              <button
                type="button"
                onClick={() => (isReplying ? handleCloseReply() : setIsReplying(true))}
                className="text-xs font-semibold text-[#4F46E5] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] rounded cursor-pointer"
              >
                {isReplying ? 'Cancel reply' : 'Reply'}
              </button>
            )}
            {allowEdit && (
              <button
                type="button"
                disabled={!isEmailVerified}
                onClick={() => {
                  setIsReplying(false);
                  setEditingId(comment.id);
                }}
                className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] rounded cursor-pointer"
              >
                Edit
              </button>
            )}
            {allowDelete && (
              <button
                type="button"
                disabled={!isEmailVerified}
                onClick={() => onRequestDelete?.(comment)}
                className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 rounded cursor-pointer"
              >
                Delete
              </button>
            )}
          </div>
        )}

        {isReplying && (
          <form onSubmit={handleSubmitReply} noValidate className="pt-2 space-y-2.5 border-t border-[#E2E8F0]">
            <Textarea
              label={`Reply to ${author.name}`}
              rows={2}
              placeholder="Write a helpful reply..."
              value={replyText}
              maxLength={COMMENT_CONTENT_MAX}
              onChange={(e) => {
                setReplyText(e.target.value);
                if (replyError) setReplyError('');
              }}
              error={replyError}
              hint={`${replyText.length}/${COMMENT_CONTENT_MAX} characters`}
              disabled={isSubmittingReply}
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isSubmittingReply}
                onClick={handleCloseReply}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                loading={isSubmittingReply}
                disabled={isSubmittingReply}
              >
                Post Reply
              </Button>
            </div>
          </form>
        )}
      </div>

      {replies.length > 0 && (
        <div className="pl-4 sm:pl-8 border-l-2 border-[#E2E8F0] space-y-3">
          {replies.map((reply) => {
            const replyAuthor = resolveCommentAuthor(reply);
            const allowReplyEdit = canEditComment(reply, currentUser);
            const allowReplyDelete = canDeleteComment(reply, currentUser);

            return (
              <div
                key={reply.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar name={replyAuthor.name} size="xs" online={replyAuthor.online} />
                    <span className="text-xs font-semibold text-[#0F172A] truncate">
                      {replyAuthor.name}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      {formatRelativeDate(reply.createdAt)}
                      {reply.editedAt ? ' · Edited' : ''}
                    </span>
                  </div>
                  <span className="text-xs text-[#64748B] shrink-0">
                    {reply.likeCount ?? 0} likes
                  </span>
                </div>

                {editingId === reply.id ? (
                  <InlineCommentEditor
                    initialContent={reply.content}
                    label="Edit reply"
                    onSave={(content) => handleSaveEdit(reply.id, content)}
                    onCancel={() => setEditingId(null)}
                  />
                ) : (
                  <p className="text-sm text-[#0F172A] whitespace-pre-line break-words">
                    {reply.content}
                  </p>
                )}

                {editingId !== reply.id && (allowReplyEdit || allowReplyDelete) && (
                  <div className="flex items-center gap-4">
                    {allowReplyEdit && (
                      <button
                        type="button"
                        disabled={!isEmailVerified}
                        onClick={() => setEditingId(reply.id)}
                        className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] rounded cursor-pointer"
                      >
                        Edit
                      </button>
                    )}
                    {allowReplyDelete && (
                      <button
                        type="button"
                        disabled={!isEmailVerified}
                        onClick={() => onRequestDelete?.(reply)}
                        className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 rounded cursor-pointer"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
