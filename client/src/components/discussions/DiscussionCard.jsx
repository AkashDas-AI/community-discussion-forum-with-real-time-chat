import { Link } from 'react-router-dom';
import { Avatar, Badge, Card } from '../common/index.js';
import { formatRelativeDate, getUserById } from '../../data/mockData.js';

function resolveAuthor(discussion) {
  if (discussion.author && typeof discussion.author === 'object') {
    return {
      name: discussion.author.fullName || discussion.author.username || 'Deleted User',
      online: Boolean(discussion.author.isOnline),
    };
  }
  return getUserById(discussion.authorId);
}

export default function DiscussionCard({ discussion, onToggleLike }) {
  const author = resolveAuthor(discussion);
  const likeCount =
    typeof discussion.likeCount === 'number'
      ? discussion.likeCount
      : discussion.likes ?? 0;
  const isLiked =
    typeof discussion.isLikedByCurrentUser === 'boolean'
      ? discussion.isLikedByCurrentUser
      : Boolean(discussion.likedByCurrentUser);

  return (
    <Card hoverable className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={author.name} size="sm" online={author.online} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#0F172A] truncate">
              {author.name}
            </p>
            <p className="text-xs text-[#64748B]">
              {formatRelativeDate(discussion.createdAt)}
              {discussion.editedAt ? ' · Edited' : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {discussion.community?.name && (
            <Badge tone="neutral">{discussion.community.name}</Badge>
          )}
          <Badge tone="primary">{discussion.category}</Badge>
        </div>
      </div>

      <div className="space-y-1.5">
        <Link
          to={`/discussions/${discussion.id}`}
          className="block text-base font-semibold tracking-tight text-[#0F172A] hover:text-[#4F46E5] transition-colors no-underline"
        >
          {discussion.title}
        </Link>
        <p className="text-sm text-[#64748B] line-clamp-2">
          {discussion.content}
        </p>
      </div>

      {discussion.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {discussion.tags.map((tag) => (
            <Badge key={tag} tone="neutral">
              #{tag}
            </Badge>
          ))}
        </div>
      )}

      <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
        <div className="flex items-center gap-4">
          {onToggleLike ? (
            <button
              type="button"
              onClick={() => onToggleLike(discussion.id)}
              aria-pressed={isLiked}
              className={`inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                isLiked ? 'text-[#4F46E5]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill={isLiked ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14zM7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"
                />
              </svg>
              <span>{likeCount}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[#64748B]">
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill={isLiked ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14zM7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"
                />
              </svg>
              <span>{likeCount}</span>
            </span>
          )}

          <Link
            to={`/discussions/${discussion.id}`}
            className="inline-flex items-center gap-1.5 text-[#64748B] hover:text-[#0F172A] no-underline"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 10h8M8 14h5M4 6a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H9l-5 4V6z"
              />
            </svg>
            <span>{discussion.commentCount ?? 0} comments</span>
          </Link>
        </div>

        <Link
          to={`/discussions/${discussion.id}`}
          className="font-medium text-[#4F46E5] hover:underline no-underline"
        >
          Read thread →
        </Link>
      </div>
    </Card>
  );
}
