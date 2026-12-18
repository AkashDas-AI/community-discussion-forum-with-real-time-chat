import { Link } from 'react-router-dom';
import {
  Avatar,
  Badge,
  Button,
  Card,
  PageHeader,
  SectionHeader,
} from '../../components/common/index.js';
import {
  MOCK_COMMENTS,
  MOCK_COMMUNITIES,
  MOCK_CURRENT_USER,
  MOCK_DISCUSSIONS,
  MOCK_NOTIFICATIONS,
  formatRelativeDate,
  getUserById,
} from '../../data/mockData.js';

export default function DashboardPage() {
  const trendingDiscussions = MOCK_DISCUSSIONS.filter((d) => d.trending).slice(0, 3);
  const recentDiscussions = [...MOCK_DISCUSSIONS]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 3);
  const popularCommunities = [...MOCK_COMMUNITIES]
    .sort((a, b) => b.memberCount - a.memberCount)
    .slice(0, 3);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Community Overview"
        title={`Welcome back, ${MOCK_CURRENT_USER.name}`}
        description="Track trending conversations, active communities, and recent activity across the platform."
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

      <section aria-label="Summary statistics" className="bento-grid">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            Total Discussions
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-[#0F172A]">
              {MOCK_DISCUSSIONS.length}
            </span>
            <Badge tone="primary">Active Feed</Badge>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            Across {MOCK_COMMUNITIES.length} topic communities
          </p>
        </Card>

        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            Comments &amp; Replies
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-[#0F172A]">
              {MOCK_COMMENTS.length}
            </span>
            <Badge tone="success">Engaged</Badge>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            Peer feedback and threaded replies
          </p>
        </Card>

        <Card className="md:col-span-2 xl:col-span-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            Communities Joined
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-[#0F172A]">
              {MOCK_COMMUNITIES.filter((c) => c.joined).length}
            </span>
            <Badge tone="accent">{MOCK_COMMUNITIES.length} total</Badge>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            Mock membership preview
          </p>
        </Card>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 space-y-4">
          <SectionHeader
            title="Trending Discussions"
            description="Most active threads in the community right now"
            action={
              <Link
                to="/discussions"
                className="text-xs font-semibold text-[#4F46E5] hover:underline no-underline"
              >
                View all →
              </Link>
            }
          />
          <div className="space-y-3">
            {trendingDiscussions.map((discussion) => {
              const author = getUserById(discussion.authorId);
              return (
                <Card key={discussion.id} hoverable className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Avatar name={author.name} size="xs" online={author.online} />
                      <span className="text-xs font-medium text-[#0F172A]">
                        {author.name}
                      </span>
                      <span className="text-xs text-[#64748B]">
                        · {formatRelativeDate(discussion.createdAt)}
                      </span>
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
                    <span>{discussion.likes} likes</span>
                    <span>{discussion.commentCount} comments</span>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <SectionHeader
            title="Recent Activity"
            description="Preview of latest updates"
          />
          <Card padding="none" className="divide-y divide-[#E2E8F0]">
            {MOCK_NOTIFICATIONS.map((item) => (
              <Link
                key={item.id}
                to={item.to}
                className="block p-4 hover:bg-slate-50 transition-colors no-underline"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-[#0F172A] leading-snug">{item.text}</p>
                  {!item.read && (
                    <span className="mt-1 h-2 w-2 rounded-full bg-[#4F46E5] shrink-0" />
                  )}
                </div>
                <p className="mt-1 text-xs text-[#64748B]">{item.time}</p>
              </Link>
            ))}
          </Card>

          <SectionHeader
            title="Popular Communities"
            action={
              <Link
                to="/communities"
                className="text-xs font-semibold text-[#4F46E5] hover:underline no-underline"
              >
                Explore →
              </Link>
            }
          />
          <Card padding="none" className="divide-y divide-[#E2E8F0]">
            {popularCommunities.map((comm) => (
              <Link
                key={comm.id}
                to={`/communities/${comm.id}`}
                className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors no-underline"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] truncate">
                    {comm.name}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {comm.memberCount.toLocaleString()} members
                  </p>
                </div>
                <Badge tone="neutral">{comm.category}</Badge>
              </Link>
            ))}
          </Card>
        </section>
      </div>

      <section className="space-y-4">
        <SectionHeader
          title="Recent Discussions"
          description="Latest posts from community members"
        />
        <div className="bento-grid">
          {recentDiscussions.map((discussion) => (
            <Card key={discussion.id} hoverable className="flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <Badge tone="neutral">{discussion.category}</Badge>
                <Link
                  to={`/discussions/${discussion.id}`}
                  className="block text-sm font-semibold text-[#0F172A] hover:text-[#4F46E5] no-underline"
                >
                  {discussion.title}
                </Link>
              </div>
              <p className="text-xs text-[#64748B]">
                {formatRelativeDate(discussion.createdAt)} · {discussion.commentCount} comments
              </p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
