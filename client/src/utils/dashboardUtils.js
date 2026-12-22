export function formatDashboardCount(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return '0';
  return Math.floor(num).toLocaleString();
}

export function formatRelativeTime(dateInput, nowMs = Date.now()) {
  if (!dateInput) return '';
  const time = new Date(dateInput).getTime();
  if (!Number.isFinite(time)) return '';

  const diffSeconds = Math.floor((nowMs - time) / 1000);
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;

  return new Date(time).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function truncateSnippet(text, maxLength = 96) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

export function getDiscussionAuthorName(author) {
  return author?.fullName || author?.username || 'Deleted User';
}

export function normalizeDashboardPayload(data) {
  const stats = data?.stats || {};
  return {
    stats: {
      totalDiscussions: Number(stats.totalDiscussions) || 0,
      userDiscussions: Number(stats.userDiscussions) || 0,
      totalComments: Number(stats.totalComments) || 0,
      userComments: Number(stats.userComments) || 0,
      activeMembers: Number(stats.activeMembers) || 0,
      unreadMessages: Number(stats.unreadMessages) || 0,
      conversationCount: Number(stats.conversationCount) || 0,
    },
    recentDiscussions: Array.isArray(data?.recentDiscussions)
      ? data.recentDiscussions
      : [],
    topDiscussions: Array.isArray(data?.topDiscussions)
      ? data.topDiscussions
      : [],
    recentActivity: Array.isArray(data?.recentActivity)
      ? data.recentActivity
      : [],
    recentConversations: Array.isArray(data?.recentConversations)
      ? data.recentConversations
      : [],
  };
}
