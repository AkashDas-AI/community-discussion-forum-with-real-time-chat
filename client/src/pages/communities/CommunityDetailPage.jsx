import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionHeader,
} from '../../components/common/index.js';
import DiscussionCard from '../../components/discussions/DiscussionCard.jsx';
import {
  getCommunityById,
  getDiscussionsByCommunityId,
} from '../../data/mockData.js';

export default function CommunityDetailPage() {
  const { id } = useParams();
  const initialCommunity = getCommunityById(id);

  const [joined, setJoined] = useState(initialCommunity?.joined || false);
  const [memberCount, setMemberCount] = useState(initialCommunity?.memberCount || 0);
  const [discussions, setDiscussions] = useState(() =>
    initialCommunity ? getDiscussionsByCommunityId(initialCommunity.id) : []
  );

  useEffect(() => {
    setJoined(initialCommunity?.joined || false);
    setMemberCount(initialCommunity?.memberCount || 0);
    setDiscussions(
      initialCommunity ? getDiscussionsByCommunityId(initialCommunity.id) : []
    );
  }, [id, initialCommunity]);

  if (!initialCommunity) {
    return (
      <div className="space-y-6">
        <PageHeader title="Community Not Found" />
        <EmptyState
          title="We couldn't find that community"
          description={`No mock community matches ID "${id}".`}
          action={
            <Link to="/communities">
              <Button size="sm">Back to Communities</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const handleToggleJoin = () => {
    setJoined((prev) => {
      const next = !prev;
      setMemberCount((count) => (next ? count + 1 : count - 1));
      return next;
    });
  };

  const handleToggleLike = (discussionId) => {
    setDiscussions((prev) =>
      prev.map((d) =>
        d.id === discussionId
          ? {
              ...d,
              likedByCurrentUser: !d.likedByCurrentUser,
              likes: d.likedByCurrentUser ? d.likes - 1 : d.likes + 1,
            }
          : d
      )
    );
  };

  return (
    <div className="space-y-8">
      <Card padding="none" className="overflow-hidden">
        <div className={`h-24 bg-gradient-to-r ${initialCommunity.accentColor} px-6 flex items-end pb-4`}>
          <Badge tone="neutral" className="bg-white/90 text-[#0F172A] border-transparent">
            {initialCommunity.category}
          </Badge>
        </div>

        <div className="p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              {initialCommunity.name}
            </h1>
            <p className="text-sm text-[#64748B]">{initialCommunity.description}</p>
            <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
              <span>{memberCount.toLocaleString()} members</span>
              <span>{initialCommunity.weeklyPosts} posts this week</span>
              <span>Client-side membership preview</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant={joined ? 'secondary' : 'primary'}
              onClick={handleToggleJoin}
            >
              {joined ? 'Leave Community' : 'Join Community'}
            </Button>
          </div>
        </div>
      </Card>

      <section className="space-y-4">
        <SectionHeader
          title="Recent Discussions"
          count={discussions.length}
          action={
            <Link to="/discussions/create">
              <Button size="sm" variant="secondary">
                New Discussion
              </Button>
            </Link>
          }
        />

        {discussions.length === 0 ? (
          <EmptyState
            title="No discussions in this community yet"
            description="Start the first thread in this space."
          />
        ) : (
          <div className="space-y-4">
            {discussions.map((discussion) => (
              <DiscussionCard
                key={discussion.id}
                discussion={discussion}
                onToggleLike={handleToggleLike}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
