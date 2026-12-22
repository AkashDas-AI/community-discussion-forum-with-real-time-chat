import { useState } from 'react';
import { Avatar, Button, Textarea } from '../common/index.js';
import { formatRelativeDate } from '../../data/mockData.js';
import {
  COMMENT_CONTENT_MAX,
  resolveCommentAuthor,
  validateCommentContent,
} from '../../utils/commentUtils.js';

export default function CommentItem({
  comment,
  canReply = false,
  onSubmitReply,
}) {
  const author = resolveCommentAuthor(comment);
  const replies = Array.isArray(comment.replies) ? comment.replies : [];

  const [isReplying, setIsReplying] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCloseReply = () => {
    if (isSubmitting) return;
    setIsReplying(false);
    setReplyText('');
    setReplyError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || !onSubmitReply) return;

    const validation = validateCommentContent(replyText);
    if (!validation.isValid) {
      setReplyError(validation.error);
      return;
    }

    setReplyError('');
    setIsSubmitting(true);
    try {
      const result = await onSubmitReply(comment.id, validation.content);
      if (result?.ok) {
        setReplyText('');
        setIsReplying(false);
      } else {
        setReplyError(result?.error || 'Unable to post reply.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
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
          <span className="text-xs font-medium text-[#64748B] shrink-0">
            {comment.likeCount ?? 0} likes
          </span>
        </div>

        <p className="text-sm text-[#0F172A] leading-relaxed whitespace-pre-line break-words">
          {comment.content}
        </p>

        {canReply && (
          <div className="pt-1 flex items-center">
            <button
              type="button"
              onClick={() => (isReplying ? handleCloseReply() : setIsReplying(true))}
              className="text-xs font-semibold text-[#4F46E5] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] rounded cursor-pointer"
            >
              {isReplying ? 'Cancel reply' : 'Reply'}
            </button>
          </div>
        )}

        {isReplying && (
          <form onSubmit={handleSubmit} noValidate className="pt-2 space-y-2.5 border-t border-[#E2E8F0]">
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
              disabled={isSubmitting}
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isSubmitting}
                onClick={handleCloseReply}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" loading={isSubmitting} disabled={isSubmitting}>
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
            return (
              <div
                key={reply.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5"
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
                <p className="text-sm text-[#0F172A] whitespace-pre-line break-words">
                  {reply.content}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
