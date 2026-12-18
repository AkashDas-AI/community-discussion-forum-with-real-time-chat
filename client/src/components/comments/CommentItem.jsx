import { Avatar } from '../common/index.js';
import { formatRelativeDate, getUserById } from '../../data/mockData.js';

export default function CommentItem({ comment, replies = [] }) {
  const author = getUserById(comment.authorId);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Avatar name={author.name} size="sm" online={author.online} />
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">{author.name}</p>
              <p className="text-xs text-[#64748B]">
                {author.role} · {formatRelativeDate(comment.createdAt)}
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-[#64748B]">
            {comment.likes} likes
          </span>
        </div>

        <p className="text-sm text-[#0F172A] leading-relaxed">{comment.content}</p>
      </div>

      {replies.length > 0 && (
        <div className="pl-5 sm:pl-8 border-l-2 border-[#E2E8F0] space-y-3">
          {replies.map((reply) => {
            const replyAuthor = getUserById(reply.authorId);
            return (
              <div
                key={reply.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Avatar name={replyAuthor.name} size="xs" online={replyAuthor.online} />
                    <span className="text-xs font-semibold text-[#0F172A]">
                      {replyAuthor.name}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      {formatRelativeDate(reply.createdAt)}
                    </span>
                  </div>
                  <span className="text-xs text-[#64748B]">{reply.likes} likes</span>
                </div>
                <p className="text-sm text-[#0F172A]">{reply.content}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
