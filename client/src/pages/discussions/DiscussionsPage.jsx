import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Button,
  EmptyState,
  PageHeader,
  SearchField,
} from '../../components/common/index.js';
import DiscussionCard from '../../components/discussions/DiscussionCard.jsx';
import { MOCK_CATEGORIES, MOCK_DISCUSSIONS } from '../../data/mockData.js';

const PAGE_SIZE = 4;

export default function DiscussionsPage() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [discussions, setDiscussions] = useState(MOCK_DISCUSSIONS);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    if (q) {
      setSearchQuery(q);
      setVisibleCount(PAGE_SIZE);
    }
  }, [searchParams]);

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

  const filteredAndSorted = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = discussions.filter((d) => {
      const matchesCategory =
        selectedCategory === 'All' || d.category === selectedCategory;
      const matchesQuery =
        !query ||
        d.title.toLowerCase().includes(query) ||
        d.content.toLowerCase().includes(query) ||
        d.tags.some((t) => t.toLowerCase().includes(query));
      return matchesCategory && matchesQuery;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (sortBy === 'popular') {
        return b.likes - a.likes;
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [discussions, searchQuery, selectedCategory, sortBy]);

  const visibleDiscussions = filteredAndSorted.slice(0, visibleCount);
  const hasMore = visibleCount < filteredAndSorted.length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Forum Feed"
        title="Discussions"
        description="Browse technical threads, filter by topic, or start a new conversation."
        actions={
          <Link to="/discussions/create">
            <Button size="sm">Create Discussion</Button>
          </Link>
        }
      />

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <SearchField
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          onClear={() => {
            setSearchQuery('');
            setVisibleCount(PAGE_SIZE);
          }}
          placeholder="Search discussions by title, content, or tag..."
          label="Search discussions"
          className="w-full md:max-w-md"
        />

        <div className="flex items-center gap-2">
          <label
            htmlFor="discussion-sort"
            className="text-xs font-semibold uppercase tracking-wide text-[#64748B]"
          >
            Sort
          </label>
          <select
            id="discussion-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-10 px-3 text-sm bg-white text-[#0F172A] border border-[#E2E8F0] rounded-lg"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="popular">Most Popular</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Category filters">
        {MOCK_CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => {
                setSelectedCategory(category);
                setVisibleCount(PAGE_SIZE);
              }}
              aria-pressed={active}
              className={`px-3 py-1.5 text-xs font-medium rounded-full border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                  : 'bg-white text-[#64748B] border-[#E2E8F0] hover:text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      {visibleDiscussions.length === 0 ? (
        <EmptyState
          title="No matching discussions"
          description="Try clearing your search query or switching to another category."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {visibleDiscussions.map((discussion) => (
            <DiscussionCard
              key={discussion.id}
              discussion={discussion}
              onToggleLike={handleToggleLike}
            />
          ))}

          {hasMore && (
            <div className="pt-2 flex justify-center">
              <Button
                variant="secondary"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              >
                Load More ({filteredAndSorted.length - visibleCount} remaining)
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
