import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildListDiscussionsParams,
  canManageDiscussion,
  parseDiscussionTags,
  validateDiscussionForm,
} from '../src/utils/discussionUtils.js';

describe('discussionUtils', () => {
  it('parses, normalizes, and deduplicates tags', () => {
    assert.deepEqual(parseDiscussionTags(' React, express,  REACT , NodeJS , '), [
      'react',
      'express',
      'nodejs',
    ]);
    assert.deepEqual(parseDiscussionTags(['SocketIO', '  socketio ']), ['socketio']);
  });

  it('validates valid discussion form payloads matching backend rules', () => {
    const result = validateDiscussionForm({
      title: '  Optimizing Mongoose text search queries  ',
      category: 'Database',
      content: 'Sharing practical tips for indexing and paginating MongoDB discussions safely.',
      tags: 'MongoDB, Indexing, mongodb',
    });

    assert.equal(result.isValid, true);
    assert.deepEqual(result.errors, {});
    assert.deepEqual(result.payload, {
      title: 'Optimizing Mongoose text search queries',
      category: 'Database',
      content: 'Sharing practical tips for indexing and paginating MongoDB discussions safely.',
      tags: ['mongodb', 'indexing'],
    });
  });

  it('rejects invalid titles, content, categories, excessive tags, and oversized tags', () => {
    const invalid = validateDiscussionForm({
      title: 'Too short',
      category: 'Invalid',
      content: 'Short body',
      tags: 'a, b, c, d, e, f',
    });

    assert.equal(invalid.isValid, false);
    assert.ok(invalid.errors.title);
    assert.ok(invalid.errors.category);
    assert.ok(invalid.errors.content);
    assert.ok(invalid.errors.tags);

    const longTag = validateDiscussionForm({
      title: 'Valid title length here',
      category: 'Backend',
      content: 'Valid content body with more than twenty characters.',
      tags: 'x'.repeat(31),
    });
    assert.equal(longTag.isValid, false);
    assert.ok(longTag.errors.tags);
  });

  it('evaluates author, moderator, and admin permissions accurately', () => {
    const discussion = { author: { id: 'user-1', fullName: 'Akash' } };

    assert.equal(canManageDiscussion(discussion, { id: 'user-1', role: 'user' }), true);
    assert.equal(canManageDiscussion(discussion, { id: 'user-2', role: 'user' }), false);
    assert.equal(canManageDiscussion(discussion, { id: 'user-2', role: 'moderator' }), true);
    assert.equal(canManageDiscussion(discussion, { id: 'user-2', role: 'admin' }), true);
    assert.equal(canManageDiscussion(discussion, null), false);
    assert.equal(
      canManageDiscussion({ author: { id: null } }, { id: 'user-1', role: 'user' }),
      false
    );
  });

  it('builds clean query parameters omitting empty and All defaults', () => {
    assert.deepEqual(
      buildListDiscussionsParams({
        page: 1,
        limit: 10,
        q: '   ',
        category: 'All',
        sort: 'newest',
      }),
      { page: 1, limit: 10, sort: 'newest' }
    );

    assert.deepEqual(
      buildListDiscussionsParams({
        page: 2,
        limit: 10,
        q: '  socket.io ',
        category: 'Real-Time',
        tag: ' WebSockets ',
        sort: 'popular',
      }),
      {
        page: 2,
        limit: 10,
        q: 'socket.io',
        category: 'Real-Time',
        tag: 'websockets',
        sort: 'popular',
      }
    );
  });
});
