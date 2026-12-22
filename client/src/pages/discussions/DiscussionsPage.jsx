import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingIndicator,
  PageHeader,
  SearchField,
} from '../../components/common/index.js';
import DiscussionCard from '../../components/discussions/DiscussionCard.jsx';
import {
  formatDiscussionError,
  listDiscussionsRequest,
} from '../../services/discussionService.js';
import {
  DISCUSSION_CATEGORIES,
  DISCUSSION_SORTS,
} from '../../utils/discussionUtils.js';

const PAGE_LIMIT = 10;
const FILTER_CATEGORIES = ['All', ...DISCUSSION_CATEGORIES];

export default function DiscussionsPage() {
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  const [discussions, setDiscussions] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    if (q) {
      setSearchInput(q);
      setDebouncedQuery(q);
      setPage(1);
    }
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setDebouncedQuery((prev) => {
        if (prev !== next) {
          setPage(1);
          return next;
        }
        return prev;
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const requestId = ++requestSeqRef.current;

    async function fetchDiscussions() {
      setIsLoading(true);
      setError('');
      try {
        const result = await listDiscussionsRequest(
          {
            page,
            limit: PAGE_LIMIT,
            q: debouncedQuery,
            category: selectedCategory,
            sort: sortBy,
          },
          { signal: controller.signal }
        );

        if (requestId !== requestSeqRef.current) return;
        setDiscussions(result.discussions);
        setPagination(result.pagination);
      } catch (err) {
        const parsed = formatDiscussionError(
          err,
          'Unable to load discussions. Please try again.'
        );
        if (parsed.isCanceled || requestId !== requestSeqRef.current) return;
        setError(parsed.message);
        setDiscussions([]);
      } finally {
        if (requestId === requestSeqRef.current) {
          setIsLoading(false);
        }
      }
    }

    fetchDiscussions();
    return () => controller.abort();
  }, [page, debouncedQuery, selectedCategory, sortBy, reloadTick]);

  const handleResetFilters = useCallback(() => {
    setSearchInput('');
    setDebouncedQuery('');
    setSelectedCategory('All');
    setSortBy('newest');
    setPage(1);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Forum Feed"
        title="Discussions"
        description="Browse technical threads, search topics, and start a new conversation."
        actions={
          <Link to="/discussions/create">
            <Button size="sm">Create Discussion</Button>
          </Link>
        }
      />

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <SearchField
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onClear={() => {
            setSearchInput('');
            setDebouncedQuery('');
            setPage(1);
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
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="h-10 px-3 text-sm bg-white text-[#0F172A] border border-[#E2E8F0] rounded-lg"
          >
            {DISCUSSION_SORTS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Category filters">
        {FILTER_CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => {
                setSelectedCategory(category);
                setPage(1);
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

      {isLoading ? (
        <div className="py-12 flex justify-center">
          <LoadingIndicator label="Loading discussions..." />
        </div>
      ) : error ? (
        <ErrorState
          title="Could not load discussions"
          message={error}
          onRetry={() => setReloadTick((prev) => prev + 1)}
        />
      ) : discussions.length === 0 ? (
        <EmptyState
          title="No matching discussions"
          description={
            debouncedQuery || selectedCategory !== 'All'
              ? 'Try clearing your search query or switching to another category.'
              : 'Be the first member to start a discussion.'
          }
          action={
            debouncedQuery || selectedCategory !== 'All' ? (
              <Button variant="secondary" size="sm" onClick={handleResetFilters}>
                Reset Filters
              </Button>
            ) : (
              <Link to="/discussions/create">
                <Button size="sm">Create Discussion</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {discussions.map((discussion) => (
            <DiscussionCard key={discussion.id} discussion={discussion} />
          ))}

          {pagination.totalPages > 1 && (
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#E2E8F0]">
              <p className="text-xs text-[#64748B]">
                Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems}{' '}
                {pagination.totalItems === 1 ? 'discussion' : 'discussions'})
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!pagination.hasPrevPage}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setPage((prev) => prev + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
