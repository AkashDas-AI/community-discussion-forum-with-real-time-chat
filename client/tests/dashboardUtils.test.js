import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatDashboardCount,
  formatRelativeTime,
  getDiscussionAuthorName,
  normalizeDashboardPayload,
  truncateSnippet,
} from '../src/utils/dashboardUtils.js';

describe('dashboardUtils', () => {
  it('formats counts safely for valid, negative, and invalid inputs', () => {
    assert.equal(formatDashboardCount(0), '0');
    assert.equal(formatDashboardCount(42), '42');
    assert.equal(formatDashboardCount(1250), '1,250');
    assert.equal(formatDashboardCount(-5), '0');
    assert.equal(formatDashboardCount('invalid'), '0');
  });

  it('formats relative timestamps cleanly', () => {
    const now = Date.parse('2026-12-22T12:00:00.000Z');
    assert.equal(formatRelativeTime('2026-12-22T11:59:30.000Z', now), 'Just now');
    assert.equal(formatRelativeTime('2026-12-22T11:45:00.000Z', now), '15m ago');
    assert.equal(formatRelativeTime('2026-12-22T09:00:00.000Z', now), '3h ago');
    assert.equal(formatRelativeTime('2026-12-19T12:00:00.000Z', now), '3d ago');
    assert.equal(formatRelativeTime('', now), '');
    assert.equal(formatRelativeTime('not-a-date', now), '');
  });

  it('truncates activity snippets and resolves author names safely', () => {
    assert.equal(truncateSnippet('  Short   note  ', 40), 'Short note');
    const long = truncateSnippet('A'.repeat(120), 20);
    assert.equal(long.length, 20);
    assert.ok(long.endsWith('…'));

    assert.equal(getDiscussionAuthorName({ fullName: 'Akash Das', username: 'akash' }), 'Akash Das');
    assert.equal(getDiscussionAuthorName({ username: 'akash' }), 'akash');
    assert.equal(getDiscussionAuthorName(null), 'Deleted User');
  });

  it('normalizes missing or empty dashboard payloads defensively', () => {
    assert.deepEqual(normalizeDashboardPayload(null), {
      stats: {
        totalDiscussions: 0,
        userDiscussions: 0,
        totalComments: 0,
        userComments: 0,
        activeMembers: 0,
        unreadMessages: 0,
        conversationCount: 0,
      },
      recentDiscussions: [],
      topDiscussions: [],
      recentActivity: [],
      recentConversations: [],
    });

    const populated = normalizeDashboardPayload({
      stats: { totalDiscussions: 5, userDiscussions: 2 },
      recentDiscussions: [{ id: 'd1', title: 'Hello' }],
    });
    assert.equal(populated.stats.totalDiscussions, 5);
    assert.equal(populated.stats.userDiscussions, 2);
    assert.equal(populated.recentDiscussions.length, 1);
    assert.deepEqual(populated.recentActivity, []);
  });
});
