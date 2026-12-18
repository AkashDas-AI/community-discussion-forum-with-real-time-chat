import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionHeader,
  Textarea,
} from '../../components/common/index.js';
import CommentItem from '../../components/comments/CommentItem.jsx';
import {
  MOCK_CURRENT_USER,
  MOCK_DISCUSSIONS,
  formatRelativeDate,
  getCommentsByDiscussionId,
  getCommunityById,
  getDiscussionById,
  getUserById,
} from '../../data/mockData.js';

export default function DiscussionDetailPage() {
  const { id } = useParams();
  const initialDiscussion = getDiscussionById(id);

  const [liked, setLiked] = useState(initialDiscussion?.likedByCurrentUser || false);
  const [likeCount, setLikeCount] = useState(initialDiscussion?.likes || 0);
  const [localComments, setLocalComments] = useState(() =>
    initialDiscussion ? getCommentsByDiscussionId(initialDiscussion.id) : []
  );
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');

  useEffect(() => {
    setLiked(initialDiscussion?.likedByCurrentUser || false);
    setLikeCount(initialDiscussion?.likes || 0);
    setLocalComments(
      initialDiscussion ? getCommentsByDiscussionId(initialDiscussion.id) : []
    );
    setCommentText('');
    setCommentError('');
  }, [id, initialDiscussion]);

  const relatedDiscussions = useMemo(() => {
    if (!initialDiscussion) return [];
    return MOCK_DISCUSSIONS.filter(
      (d) => d.id !== initialDiscussion.id && d.category === initialDiscussion.category
    ).slice(0, 3);
  }, [initialDiscussion]);

  if (!initialDiscussion) {
    return (
      <div className="space-y-6">
        <PageHeader title="Discussion Not Found" />
        <EmptyState
          title="We couldn't find that discussion"
          description={`No mock discussion matches ID "${id}".`}
          action={
            <Link to="/discussions">
              <Button size="sm">Back to Discussions</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const author = getUserById(initialDiscussion.authorId);
  const community = getCommunityById(initialDiscussion.communityId);

  const topLevelComments = localComments.filter((c) => !c.parentId);
  const repliesByParent = localComments.reduce((acc, item) => {
    if (item.parentId) {
      acc[item.parentId] = acc[item.parentId] || [];
      acc[item.parentId].push(item);
    }
    return acc;
  }, {});

  const handleToggleLike = () => {
    setLiked((prev) => {
      const next = !prev;
      setLikeCount((count) => (next ? count + 1 : count - 1));
      return next;
    });
  };

  const handleAddComment = (event) => {
    event.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed) {
      setCommentError('Please write a comment before posting.');
      return;
    }
    setCommentError('');
    setLocalComments((prev) => [
      ...prev,
      {
        id: `temp-${Date.now()}`,
        discussionId: initialDiscussion.id,
        authorId: MOCK_CURRENT_USER.id,
        parentId: null,
        content: trimmed,
        createdAt: new Date().toISOString(),
        likes: 0,
      },
    ]);
    setCommentText('');
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-2 text-xs text-[#64748B]">
        <Link to="/discussions" className="hover:text-[#4F46E5] no-underline">
          Discussions
        </Link>
        <span>/</span>
        <span className="text-[#0F172A] font-medium truncate">
          {initialDiscussion.title}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={author.name} size="md" online={author.online} />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{author.name}</p>
                  <p className="text-xs text-[#64748B]">
                    {author.role} · {formatRelativeDate(initialDiscussion.createdAt)}
                  </p>
                </div>
              </div>
              <Badge tone="primary">{initialDiscussion.category}</Badge>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {initialDiscussion.title}
            </h1>

            <p className="text-sm sm:text-base text-[#0F172A] leading-relaxed whitespace-pre-line">
              {initialDiscussion.content}
            </p>

            {initialDiscussion.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {initialDiscussion.tags.map((tag) => (
                  <Badge key={tag} tone="neutral">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}

            <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Button
                  size="sm"
                  variant={liked ? 'primary' : 'secondary'}
                  onClick={handleToggleLike}
                  aria-pressed={liked}
                >
                  {liked ? 'Liked' : 'Like'} ({likeCount})
                </Button>
                <span className="text-xs text-[#64748B]">
                  {localComments.length} comments
                </span>
              </div>
              <span className="text-[11px] text-[#64748B]">
                Client-side preview only
              </span>
            </div>
          </Card>

          <section className="space-y-4">
            <SectionHeader
              title="Comments"
              count={localComments.length}
              description="Temporary UI comments are not persisted until Phase 7."
            />

            <Card>
              <form onSubmit={handleAddComment} className="space-y-3">
                <Textarea
                  label="Add a comment"
                  rows={3}
                  placeholder="Share your thoughts (local UI preview)..."
                  value={commentText}
                  onChange={(e) => {
                    setCommentText(e.target.value);
                    if (commentError) setCommentError('');
                  }}
                  error={commentError}
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm">
                    Post Comment
                  </Button>
                </div>
              </form>
            </Card>

            {topLevelComments.length === 0 ? (
              <EmptyState
                title="No comments yet"
                description="Be the first to share a comment in this thread."
              />
            ) : (
              <div className="space-y-4">
                {topLevelComments.map((comment) => (
                  <CommentItem
                    key={comment.id}
                    comment={comment}
                    replies={repliesByParent[comment.id] || []}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          {community && (
            <Card className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Community
              </p>
              <h2 className="text-base font-bold text-[#0F172A]">{community.name}</h2>
              <p className="text-xs text-[#64748B]">{community.description}</p>
              <Link
                to={`/communities/${community.id}`}
                className="inline-block text-xs font-semibold text-[#4F46E5] hover:underline no-underline"
              >
                Visit community →
              </Link>
            </Card>
          )}

          <Card className="space-y-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Related Discussions
            </h2>
            {relatedDiscussions.length === 0 ? (
              <p className="text-xs text-[#64748B]">No related discussions found.</p>
            ) : (
              <div className="space-y-3 divide-y divide-[#E2E8F0]">
                {relatedDiscussions.map((rel) => (
                  <div key={rel.id} className="pt-2 first:pt-0">
                    <Link
                      to={`/discussions/${rel.id}`}
                      className="text-sm font-medium text-[#0F172A] hover:text-[#4F46E5] no-underline block"
                    >
                      {rel.title}
                    </Link>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {rel.likes} likes · {rel.commentCount} comments
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
