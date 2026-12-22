import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DELETED_COMMENT_TEXT,
  appendUniqueComments,
  applyDeletedComment,
  attachReplyToComment,
  buildListCommentsParams,
  canDeleteComment,
  canEditComment,
  insertCreatedComment,
  resolveCommentAuthor,
  updateCommentInList,
  validateCommentContent,
} from '../src/utils/commentUtils.js';

describe('commentUtils', () => {
  it('validates and trims comment/reply content against the 1-2000 character rule', () => {
    const valid = validateCommentContent('  Helpful explanation!  ');
    assert.equal(valid.isValid, true);
    assert.equal(valid.content, 'Helpful explanation!');
    assert.equal(valid.error, '');

    assert.equal(validateCommentContent('   ').isValid, false);
    assert.equal(validateCommentContent('').isValid, false);
    assert.equal(validateCommentContent('x'.repeat(2001)).isValid, false);
    assert.equal(validateCommentContent('x'.repeat(2000)).isValid, true);
  });

  it('builds safe pagination and sort query parameters', () => {
    assert.deepEqual(buildListCommentsParams({}), {
      page: 1,
      limit: 20,
      sort: 'oldest',
    });
    assert.deepEqual(
      buildListCommentsParams({ page: -3, limit: 500, sort: 'invalid' }),
      { page: 1, limit: 20, sort: 'oldest' }
    );
    assert.deepEqual(
      buildListCommentsParams({ page: 2, limit: 10, sort: 'newest' }),
      { page: 2, limit: 10, sort: 'newest' }
    );
  });

  it('resolves active and deleted/missing authors safely', () => {
    assert.deepEqual(
      resolveCommentAuthor({
        author: { id: 'u1', fullName: 'Akash Das', role: 'admin', isOnline: true },
      }),
      { name: 'Akash Das', role: 'admin', online: true, isDeleted: false }
    );

    assert.deepEqual(
      resolveCommentAuthor({
        author: { id: null, fullName: 'Deleted User', isOnline: true },
      }),
      { name: 'Deleted User', role: 'Former Member', online: false, isDeleted: true }
    );

    assert.deepEqual(resolveCommentAuthor({}), {
      name: 'Deleted User',
      role: 'Former Member',
      online: false,
      isDeleted: true,
    });
  });

  it('appends paginated comments without duplicate IDs', () => {
    const existing = [{ id: 'c1' }, { id: 'c2' }];
    const incoming = [{ id: 'c2' }, { id: 'c3' }];
    assert.deepEqual(
      appendUniqueComments(existing, incoming).map((c) => c.id),
      ['c1', 'c2', 'c3']
    );
  });

  it('inserts newly created top-level comments according to active sort order without duplicates', () => {
    const existing = [{ id: 'c1' }, { id: 'c2' }];
    assert.deepEqual(
      insertCreatedComment(existing, { id: 'c3' }, 'oldest').map((c) => c.id),
      ['c1', 'c2', 'c3']
    );
    assert.deepEqual(
      insertCreatedComment(existing, { id: 'c3' }, 'newest').map((c) => c.id),
      ['c3', 'c1', 'c2']
    );
    assert.deepEqual(
      insertCreatedComment(existing, { id: 'c2' }, 'newest').map((c) => c.id),
      ['c1', 'c2']
    );
  });

  it('attaches newly created replies to the matching parent comment immutably', () => {
    const initial = [
      { id: 'c1', replies: [{ id: 'r1' }] },
      { id: 'c2', replies: [] },
    ];
    const updated = attachReplyToComment(initial, 'c1', { id: 'r2' });

    assert.deepEqual(updated[0].replies.map((r) => r.id), ['r1', 'r2']);
    assert.deepEqual(updated[1].replies, []);
    assert.deepEqual(initial[0].replies.map((r) => r.id), ['r1']);

    // Duplicate reply skipped
    const deduped = attachReplyToComment(updated, 'c1', { id: 'r2' });
    assert.deepEqual(deduped[0].replies.map((r) => r.id), ['r1', 'r2']);
  });

  it('enforces edit (author-only) and delete (author/mod/admin) permissions and skips deleted items', () => {
    const comment = { id: 'c1', author: { id: 'u1' }, isDeleted: false };
    const deleted = { id: 'c2', author: { id: 'u1' }, isDeleted: true };

    assert.equal(canEditComment(comment, { id: 'u1', role: 'user' }), true);
    assert.equal(canEditComment(comment, { id: 'u2', role: 'moderator' }), false);
    assert.equal(canEditComment(deleted, { id: 'u1', role: 'user' }), false);

    assert.equal(canDeleteComment(comment, { id: 'u1', role: 'user' }), true);
    assert.equal(canDeleteComment(comment, { id: 'u2', role: 'user' }), false);
    assert.equal(canDeleteComment(comment, { id: 'u2', role: 'moderator' }), true);
    assert.equal(canDeleteComment(comment, { id: 'u2', role: 'admin' }), true);
    assert.equal(canDeleteComment(deleted, { id: 'u2', role: 'admin' }), false);
  });

  it('updates top-level comments and replies immutably on edit', () => {
    const list = [
      { id: 'c1', content: 'Old', replies: [{ id: 'r1', content: 'Old reply' }] },
    ];
    const editedTop = updateCommentInList(list, { id: 'c1', content: 'New', editedAt: '2026-12-22' });
    assert.equal(editedTop[0].content, 'New');
    assert.equal(editedTop[0].replies.length, 1);

    const editedReply = updateCommentInList(editedTop, { id: 'r1', content: 'New reply' });
    assert.equal(editedReply[0].replies[0].content, 'New reply');
    assert.equal(list[0].replies[0].content, 'Old reply');
  });

  it('removes childless deleted comments, replaces parent with placeholder when replies exist, and removes deleted replies', () => {
    const withReplies = [
      { id: 'c1', content: 'Parent', replies: [{ id: 'r1', content: 'Child' }] },
      { id: 'c2', content: 'Alone', replies: [] },
    ];

    const removedAlone = applyDeletedComment(withReplies, { id: 'c2', hasActiveReplies: false });
    assert.deepEqual(removedAlone.map((c) => c.id), ['c1']);

    const placeholderParent = applyDeletedComment(removedAlone, { id: 'c1', hasActiveReplies: true });
    assert.equal(placeholderParent[0].isDeleted, true);
    assert.equal(placeholderParent[0].content, DELETED_COMMENT_TEXT);
    assert.equal(placeholderParent[0].author.id, null);
    assert.equal(placeholderParent[0].replies.length, 1);

    const removedReply = applyDeletedComment(placeholderParent, { id: 'r1', parentComment: 'c1' });
    assert.deepEqual(removedReply[0].replies, []);
  });
});
