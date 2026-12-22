import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  SectionHeader,
} from '../../components/common/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  formatDashboardError,
  getDashboardRequest,
} from '../../services/dashboardService.js';
import { DELETED_MESSAGE_PLACEHOLDER } from '../../utils/chatUtils.js';
import {
  formatDashboardCount,
  formatRelativeTime,
  getDiscussionAuthorName,
  normalizeDashboardPayload,
  truncateSnippet,
} from '../../utils/dashboardUtils.js';

function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading dashboard">
      <div className="bento-grid xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="space-y-3">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="h-8 w-16 rounded bg-slate-200" />
            <div className="h-3 w-32 rounded bg-slate-100" />
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="space-y-2.5">
              <div className="h-3 w-40 rounded bg-slate-100" />
              <div className="h-5 w-3/4 rounded bg-slate-200" />
              <div className="h-3 w-28 rounded bg-slate-100" />
            </Card>
          ))}
        </div>
        <div className="space-y-3">
          <Card className="h-56 bg-slate-100/70" />
          <Card className="h-40 bg-slate-100/70" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const displayName = user?.fullName || user?.username || 'Member';
  const [dashboard, setDashboard] = useState(() => normalizeDashboardPayload(null));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    const seq = ++requestSeqRef.current;

    async function loadDashboard() {
      setIsLoading(true);
      setError('');
      try {
        const data = await getDashboardRequest({ signal: controller.signal });
        if (seq !== requestSeqRef.current || controller.signal.aborted) return;
        setDashboard(data);
      } catch (err) {
        const parsed = formatDashboardError(err);
        if (parsed.isCanceled || seq !== requestSeqRef.current || controller.signal.aborted) {
          return;
        }
        setError(parsed.message);
      } finally {
        if (seq === requestSeqRef.current && !controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadDashboard();
    return () => controller.abort();
  }, [reloadTick]);

  const { stats, recentDiscussions, topDiscussions, recentActivity, recentConversations } =
    dashboard;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Community Overview"
        title={`Welcome back, ${displayName}`}
        description="Track real-time community discussions, recent replies, and private conversations."
        actions={
          <>
            <Link to="/chat">
              <Button variant="secondary" size="sm">Open Chat</Button>
            </Link>
            <Link to="/discussions/create">
              <Button size="sm">New Discussion</Button>
            </Link>
          </>
        }
      />

      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar name={displayName} size="lg" online={true} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-semibold text-[#0F172A] truncate">
                {displayName}
              </p>
              <Badge tone="neutral">{user?.role || 'user'}</Badge>
              <Badge tone={user?.emailVerified ? 'success' : 'warning'}>
                {user?.emailVerified ? 'Verified' : 'Unverified'}
              </Badge>
            </div>
            <p className="text-xs text-[#64748B] truncate">
              @{user?.username || 'member'}
              {user?.headline ? ` · ${user.headline}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!user?.emailVerified && (
            <Link to="/verify-email">
              <Button variant="secondary" size="sm">Verify Email</Button>
            </Link>
          )}
          <Link to="/profile">
            <Button variant="ghost" size="sm">Manage Profile →</Button>
          </Link>
        </div>
      </Card>

      {isLoading ? (
        <DashboardSkeleton />
      ) : error ? (
        <ErrorState
          title="Could not load dashboard"
          message={error}
          onRetry={() => setReloadTick((t) => t + 1)}
        />
      ) : (
        <>
          <section
            aria-label="Summary statistics"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          >
            <Card>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Discussions
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-bold tracking-tight text-[#0F172A]">
                  {formatDashboardCount(stats.totalDiscussions)}
                </span>
                <Badge tone="primary">Community</Badge>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                {formatDashboardCount(stats.userDiscussions)} created by you
              </p>
            </Card>

            <Card>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Comments &amp; Replies
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-bold tracking-tight text-[#0F172A]">
                  {formatDashboardCount(stats.totalComments)}
                </span>
                <Badge tone="success">Active</Badge>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                {formatDashboardCount(stats.userComments)} posted by you
              </p>
            </Card>

            <Card>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Active Members
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-bold tracking-tight text-[#0F172A]">
                  {formatDashboardCount(stats.activeMembers)}
                </span>
                <Badge tone="accent">Registered</Badge>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Accounts active on the platform
              </p>
            </Card>

            <Card>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                Unread Messages
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-bold tracking-tight text-[#0F172A]">
                  {formatDashboardCount(stats.unreadMessages)}
                </span>
                <Link to="/chat" className="no-underline">
                  <Badge tone={stats.unreadMessages > 0 ? 'primary' : 'neutral'}>
                    {stats.unreadMessages > 0 ? 'View Chat' : 'Caught up'}
                  </Badge>
                </Link>
              </div>
              <p className="mt-1 text-xs text-[#64748B]">
                Across {formatDashboardCount(stats.conversationCount)} conversations
              </p>
            </Card>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 space-y-8">
              <section className="space-y-4">
                <SectionHeader
                  title="Recent Discussions"
                  description="Latest threads published by community members"
                  action={
                    <Link
                      to="/discussions"
                      className="text-xs font-semibold text-[#4F46E5] hover:underline no-underline"
                    >
                      View all →
                    </Link>
                  }
                />

                {recentDiscussions.length === 0 ? (
                  <EmptyState
                    title="No discussions yet"
                    description="Start the first conversation in the community forum."
                    action={
                      <Link to="/discussions/create">
                        <Button size="sm">Create Discussion</Button>
                      </Link>
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    {recentDiscussions.map((discussion) => {
                      const authorName = getDiscussionAuthorName(discussion.author);
                      return (
                        <Card key={discussion.id} hoverable className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Avatar
                                name={authorName}
                                size="xs"
                                online={Boolean(discussion.author?.isOnline)}
                              />
                              <span className="text-xs font-medium text-[#0F172A] truncate">
                                {authorName}
                              </span>
                              <span className="text-xs text-[#64748B] shrink-0">
                                · {formatRelativeTime(discussion.createdAt)}
                              </span>
                              {discussion.editedAt && (
                                <span className="text-xs text-[#64748B] shrink-0">
                                  · Edited
                                </span>
                              )}
                            </div>
                            <Badge tone="primary">{discussion.category}</Badge>
                          </div>

                          <Link
                            to={`/discussions/${discussion.id}`}
                            className="block text-base font-semibold text-[#0F172A] hover:text-[#4F46E5] no-underline"
                          >
                            {discussion.title}
                          </Link>

                          <div className="flex items-center gap-4 text-xs text-[#64748B]">
                            <span>
                              {formatDashboardCount(discussion.commentCount)}{' '}
                              {discussion.commentCount === 1 ? 'comment' : 'comments'}
                            </span>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="space-y-4">
                <SectionHeader
                  title="Most Discussed"
                  description="Active threads with the highest comment participation"
                />
                {topDiscussions.length === 0 ? (
                  <Card>
                    <p className="text-sm text-[#64748B]">
                      Popular discussions will appear here once threads are created.
                    </p>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {topDiscussions.map((discussion) => (
                      <Card
                        key={discussion.id}
                        hoverable
                        className="flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <Badge tone="neutral">{discussion.category}</Badge>
                          <Link
                            to={`/discussions/${discussion.id}`}
                            className="block text-sm font-semibold text-[#0F172A] hover:text-[#4F46E5] no-underline line-clamp-2"
                          >
                            {discussion.title}
                          </Link>
                        </div>
                        <p className="text-xs text-[#64748B]">
                          {formatDashboardCount(discussion.commentCount)}{' '}
                          {discussion.commentCount === 1 ? 'comment' : 'comments'} ·{' '}
                          {formatRelativeTime(discussion.createdAt)}
                        </p>
                      </Card>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="space-y-6">
              <section className="space-y-4">
                <SectionHeader
                  title="Recent Community Activity"
                  description="Latest comments and replies across active threads"
                />
                {recentActivity.length === 0 ? (
                  <Card>
                    <p className="text-sm text-[#64748B]">
                      No comments posted yet. Join a discussion to spark activity.
                    </p>
                  </Card>
                ) : (
                  <Card padding="none" className="divide-y divide-[#E2E8F0]">
                    {recentActivity.map((item) => {
                      const authorName = getDiscussionAuthorName(item.author);
                      return (
                        <Link
                          key={item.id}
                          to={`/discussions/${item.discussion.id}`}
                          className="block p-4 hover:bg-slate-50 transition-colors no-underline space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#0F172A] truncate">
                              {authorName}{' '}
                              <span className="font-normal text-[#64748B]">
                                {item.isReply ? 'replied in' : 'commented on'}
                              </span>
                            </span>
                            <span className="text-[11px] text-[#64748B] shrink-0">
                              {formatRelativeTime(item.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[#4F46E5] truncate">
                            {item.discussion.title}
                          </p>
                          <p className="text-xs text-[#64748B] line-clamp-2">
                            {truncateSnippet(item.content, 92)}
                          </p>
                        </Link>
                      );
                    })}
                  </Card>
                )}
              </section>

              <section className="space-y-4">
                <SectionHeader
                  title="Recent Conversations"
                  action={
                    <Link
                      to="/chat"
                      className="text-xs font-semibold text-[#4F46E5] hover:underline no-underline"
                    >
                      Open Chat →
                    </Link>
                  }
                />
                {recentConversations.length === 0 ? (
                  <Card className="space-y-3">
                    <p className="text-sm text-[#64748B]">
                      No private conversations started yet.
                    </p>
                    <Link to="/chat">
                      <Button variant="secondary" size="sm">Browse Members</Button>
                    </Link>
                  </Card>
                ) : (
                  <Card padding="none" className="divide-y divide-[#E2E8F0]">
                    {recentConversations.map((conv) => {
                      const peerName = getDiscussionAuthorName(conv.peer);
                      const lastMsg = conv.lastMessage;
                      return (
                        <Link
                          key={conv.conversationKey}
                          to="/chat"
                          className="flex items-start gap-3 p-4 hover:bg-slate-50 transition-colors no-underline"
                        >
                          <Avatar
                            name={peerName}
                            size="sm"
                            online={Boolean(conv.peer?.isOnline)}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-[#0F172A] truncate">
                                {peerName}
                              </p>
                              {conv.unreadCount > 0 && (
                                <span
                                  aria-label={`${conv.unreadCount} unread messages`}
                                  className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-[#4F46E5] text-white shrink-0"
                                >
                                  {conv.unreadCount}
                                </span>
                              )}
                            </div>
                            <p
                              className={`mt-0.5 text-xs truncate ${
                                lastMsg?.isDeleted
                                  ? 'italic text-[#64748B]/80'
                                  : 'text-[#64748B]'
                              }`}
                            >
                              {lastMsg?.isDeleted
                                ? DELETED_MESSAGE_PLACEHOLDER
                                : lastMsg?.content || 'No messages yet'}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </Card>
                )}
              </section>

              <section className="space-y-3">
                <SectionHeader title="Quick Actions" />
                <Card className="grid grid-cols-1 gap-2">
                  <Link to="/discussions/create">
                    <Button className="w-full" size="sm">Create New Discussion</Button>
                  </Link>
                  <Link to="/discussions">
                    <Button variant="secondary" className="w-full" size="sm">
                      Browse Discussions
                    </Button>
                  </Link>
                  <Link to="/chat">
                    <Button variant="secondary" className="w-full" size="sm">
                      Open Real-Time Chat
                    </Button>
                  </Link>
                  <Link to="/profile">
                    <Button variant="ghost" className="w-full" size="sm">
                      Account &amp; Security Settings
                    </Button>
                  </Link>
                </Card>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
