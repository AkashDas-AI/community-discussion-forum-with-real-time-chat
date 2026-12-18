import { useMemo, useState } from 'react';
import {
  Button,
  EmptyState,
  PageHeader,
  SearchField,
} from '../../components/common/index.js';
import CommunityCard from '../../components/communities/CommunityCard.jsx';
import { MOCK_COMMUNITIES } from '../../data/mockData.js';

export default function CommunitiesPage() {
  const [communities, setCommunities] = useState(MOCK_COMMUNITIES);
  const [searchQuery, setSearchQuery] = useState('');

  const handleToggleJoin = (communityId) => {
    setCommunities((prev) =>
      prev.map((c) =>
        c.id === communityId
          ? {
              ...c,
              joined: !c.joined,
              memberCount: c.joined ? c.memberCount - 1 : c.memberCount + 1,
            }
          : c
      )
    );
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return communities;
    return communities.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [communities, searchQuery]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Spaces"
        title="Communities"
        description="Discover topic-focused developer spaces. Membership toggles are client-side only."
      />

      <SearchField
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onClear={() => setSearchQuery('')}
        placeholder="Search communities by name, topic, or description..."
        label="Search communities"
        className="max-w-md"
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="No communities found"
          description="Try searching with a different keyword."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSearchQuery('')}
            >
              Clear Search
            </Button>
          }
        />
      ) : (
        <div className="bento-grid">
          {filtered.map((community) => (
            <CommunityCard
              key={community.id}
              community={community}
              onToggleJoin={handleToggleJoin}
            />
          ))}
        </div>
      )}
    </div>
  );
}
