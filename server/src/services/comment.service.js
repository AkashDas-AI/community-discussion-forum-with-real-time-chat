import { Comment, Discussion } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sanitizePublicUser } from '../utils/tokens.js';
import { createNotificationSafely } from './notification.service.js';

const AUTHOR_POPULATE_FIELDS =
  'fullName username role headline bio avatarUrl isOnline lastSeenAt createdAt isDeleted';
const ELEVATED_ROLES = new Set(['moderator', 'admin']);

const SORT_MAP = {
  oldest: { createdAt: 1, _id: 1 },
  newest: { createdAt: -1, _id: -1 },
};

const DELETED_AUTHOR_PLACEHOLDER = {
  id: null,
  fullName: 'Deleted User',
  username: 'deleted_user',
  role: 'user',
  headline: '',
  bio: '',
  avatarUrl: '',
  isOnline: false,
  lastSeenAt: null,
  createdAt: null,
};

const DELETED_COMMENT_PLACEHOLDER_TEXT = '[This comment has been deleted]';

function canDeleteComment(commentAuthorId, user) {
  if (!user) return false;
  if (String(commentAuthorId) === String(user.id)) return true;
  return ELEVATED_ROLES.has(user.role);
}

export function serializeComment(commentDoc, currentUserId = null, replies = undefined) {
  if (!commentDoc) return null;
  const obj =
    typeof commentDoc.toObject === 'function' ? commentDoc.toObject() : commentDoc;

  if (obj.isDeleted) {
    const placeholder = {
      id: String(obj._id || obj.id),
      discussion: obj.discussion ? String(obj.discussion) : null,
      author: { ...DELETED_AUTHOR_PLACEHOLDER },
      parentComment: obj.parentComment ? String(obj.parentComment) : null,
      content: DELETED_COMMENT_PLACEHOLDER_TEXT,
      likeCount: 0,
      isLikedByCurrentUser: false,
      isDeleted: true,
      editedAt: null,
      createdAt: obj.createdAt || null,
      updatedAt: obj.updatedAt || null,
    };
    if (Array.isArray(replies)) {
      placeholder.replies = replies;
    }
    return placeholder;
  }

  const isAuthorObject =
    obj.author && typeof obj.author === 'object' && obj.author.username;
  const author =
    isAuthorObject && !obj.author.isDeleted
      ? sanitizePublicUser(obj.author)
      : { ...DELETED_AUTHOR_PLACEHOLDER };

  const likes = Array.isArray(obj.likes) ? obj.likes : [];
  const isLikedByCurrentUser = currentUserId
    ? likes.some((id) => String(id) === String(currentUserId))
    : false;

  const serialized = {
    id: String(obj._id || obj.id),
    discussion: obj.discussion ? String(obj.discussion) : null,
    author,
    parentComment: obj.parentComment ? String(obj.parentComment) : null,
    content: obj.content,
    likeCount: typeof obj.likeCount === 'number' ? obj.likeCount : 0,
    isLikedByCurrentUser,
    isDeleted: false,
    editedAt: obj.editedAt || null,
    createdAt: obj.createdAt || null,
    updatedAt: obj.updatedAt || null,
  };

  if (Array.isArray(replies)) {
    serialized.replies = replies;
  }

  return serialized;
}

async function ensureActiveDiscussion(discussionId) {
  const discussion = await Discussion.findOne({
    _id: discussionId,
    isDeleted: false,
  })
    .select('_id author title')
    .lean();

  if (!discussion) {
    throw new AppError('Discussion not found.', 404, 'DISCUSSION_NOT_FOUND');
  }

  return discussion;
}

async function incrementDiscussionCommentCount(discussionId, createdCommentId) {
  const result = await Discussion.updateOne(
    { _id: discussionId, isDeleted: false },
    { $inc: { commentCount: 1 } }
  );

  // If the discussion was deleted concurrently, soft-delete the orphaned comment
  if (result && result.matchedCount === 0) {
    await Comment.updateOne(
      { _id: createdCommentId },
      { $set: { isDeleted: true } }
    );
    throw new AppError('Discussion not found.', 404, 'DISCUSSION_NOT_FOUND');
  }
}

export async function createComment({ discussionId, authorId, content }) {
  const discussion = await ensureActiveDiscussion(discussionId);

  const comment = await Comment.create({
    discussion: discussionId,
    author: authorId,
    parentComment: null,
    content,
  });

  await incrementDiscussionCommentCount(discussionId, comment._id);
  await comment.populate('author', AUTHOR_POPULATE_FIELDS);

  const serialized = serializeComment(comment, authorId, []);

  if (discussion.author && String(discussion.author) !== String(authorId)) {
    const actorLabel = serialized?.author?.fullName || serialized?.author?.username || 'Someone';
    const targetTitle = discussion.title ? `"${discussion.title}"` : 'your discussion';
    await createNotificationSafely({
      recipientId: discussion.author,
      actorId: authorId,
      type: 'comment',
      message: `${actorLabel} commented on ${targetTitle}`,
      entityType: 'Discussion',
      entityId: discussionId,
    });
  }

  return serialized;
}

export async function createReply({ discussionId, commentId, authorId, content }) {
  const discussion = await ensureActiveDiscussion(discussionId);

  const parent = await Comment.findOne({
    _id: commentId,
    isDeleted: false,
  })
    .select('_id discussion parentComment author')
    .lean();

  if (!parent) {
    throw new AppError('Parent comment not found.', 404, 'COMMENT_NOT_FOUND');
  }

  if (String(parent.discussion) !== String(discussionId)) {
    throw new AppError(
      'Parent comment does not belong to this discussion.',
      400,
      'INVALID_PARENT_COMMENT'
    );
  }

  if (parent.parentComment !== null && parent.parentComment !== undefined) {
    throw new AppError(
      'Replies to nested replies are not supported. Reply to the top-level comment instead.',
      400,
      'NESTED_REPLY_NOT_ALLOWED'
    );
  }

  const reply = await Comment.create({
    discussion: discussionId,
    author: authorId,
    parentComment: commentId,
    content,
  });

  await incrementDiscussionCommentCount(discussionId, reply._id);
  await reply.populate('author', AUTHOR_POPULATE_FIELDS);

  const serialized = serializeComment(reply, authorId);

  if (parent.author && String(parent.author) !== String(authorId)) {
    const actorLabel = serialized?.author?.fullName || serialized?.author?.username || 'Someone';
    const targetTitle = discussion.title ? `"${discussion.title}"` : 'a discussion';
    await createNotificationSafely({
      recipientId: parent.author,
      actorId: authorId,
      type: 'reply',
      message: `${actorLabel} replied to your comment in ${targetTitle}`,
      entityType: 'Discussion',
      entityId: discussionId,
    });
  }

  return serialized;
}

export async function updateComment({ discussionId, commentId, user, content }) {
  await ensureActiveDiscussion(discussionId);

  const existing = await Comment.findOne({
    _id: commentId,
    isDeleted: false,
  })
    .select('_id discussion author parentComment')
    .lean();

  if (!existing) {
    throw new AppError('Comment not found.', 404, 'COMMENT_NOT_FOUND');
  }

  if (String(existing.discussion) !== String(discussionId)) {
    throw new AppError(
      'Comment does not belong to this discussion.',
      400,
      'COMMENT_DISCUSSION_MISMATCH'
    );
  }

  if (String(existing.author) !== String(user.id)) {
    throw new AppError(
      'Only the comment author can edit this comment.',
      403,
      'FORBIDDEN'
    );
  }

  const updated = await Comment.findOneAndUpdate(
    {
      _id: commentId,
      discussion: discussionId,
      author: user.id,
      isDeleted: false,
    },
    {
      $set: {
        content,
        editedAt: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true }
  ).populate('author', AUTHOR_POPULATE_FIELDS);

  if (!updated) {
    throw new AppError('Comment not found.', 404, 'COMMENT_NOT_FOUND');
  }

  return serializeComment(updated, user.id);
}

export async function deleteComment({ discussionId, commentId, user }) {
  await ensureActiveDiscussion(discussionId);

  const existing = await Comment.findOne({
    _id: commentId,
    isDeleted: false,
  })
    .select('_id discussion author parentComment')
    .lean();

  if (!existing) {
    throw new AppError('Comment not found.', 404, 'COMMENT_NOT_FOUND');
  }

  if (String(existing.discussion) !== String(discussionId)) {
    throw new AppError(
      'Comment does not belong to this discussion.',
      400,
      'COMMENT_DISCUSSION_MISMATCH'
    );
  }

  if (!canDeleteComment(existing.author, user)) {
    throw new AppError(
      'You do not have permission to delete this comment.',
      403,
      'FORBIDDEN'
    );
  }

  const filter = {
    _id: commentId,
    discussion: discussionId,
    isDeleted: false,
  };
  if (!ELEVATED_ROLES.has(user.role)) {
    filter.author = user.id;
  }

  const deleted = await Comment.findOneAndUpdate(
    filter,
    { $set: { isDeleted: true } },
    { returnDocument: 'after' }
  ).lean();

  if (!deleted) {
    throw new AppError('Comment not found.', 404, 'COMMENT_NOT_FOUND');
  }

  // Decrement exactly once because atomic isDeleted:false -> true succeeded for this caller
  await Discussion.updateOne(
    { _id: discussionId, commentCount: { $gt: 0 } },
    { $inc: { commentCount: -1 } }
  );

  let hasActiveReplies = false;
  if (!deleted.parentComment) {
    const activeReplyCount = await Comment.countDocuments({
      discussion: discussionId,
      parentComment: commentId,
      isDeleted: false,
    });
    hasActiveReplies = activeReplyCount > 0;
  }

  return {
    id: String(deleted._id),
    discussion: String(discussionId),
    parentComment: deleted.parentComment ? String(deleted.parentComment) : null,
    deleted: true,
    hasActiveReplies,
  };
}

export async function listComments({
  discussionId,
  page = 1,
  limit = 20,
  sort = 'oldest',
  currentUserId = null,
}) {
  await ensureActiveDiscussion(discussionId);

  const activeReplyParentIds =
    typeof Comment.distinct === 'function'
      ? await Comment.distinct('parentComment', {
          discussion: discussionId,
          parentComment: { $ne: null },
          isDeleted: false,
        })
      : [];

  const topLevelFilter = {
    discussion: discussionId,
    parentComment: null,
    $or: [
      { isDeleted: false },
      ...(activeReplyParentIds.length > 0
        ? [{ _id: { $in: activeReplyParentIds } }]
        : []),
    ],
  };

  const sortSpec = SORT_MAP[sort] || SORT_MAP.oldest;
  const skip = (page - 1) * limit;

  const [topLevelDocs, totalItems] = await Promise.all([
    Comment.find(topLevelFilter)
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .populate('author', AUTHOR_POPULATE_FIELDS),
    Comment.countDocuments(topLevelFilter),
  ]);

  const parentIds = topLevelDocs.map((doc) => doc._id);
  const replyDocs =
    parentIds.length > 0
      ? await Comment.find({
          discussion: discussionId,
          parentComment: { $in: parentIds },
          isDeleted: false,
        })
          .sort({ createdAt: 1, _id: 1 })
          .populate('author', AUTHOR_POPULATE_FIELDS)
      : [];

  const repliesByParent = new Map();
  for (const replyDoc of replyDocs) {
    const parentKey = String(replyDoc.parentComment);
    if (!repliesByParent.has(parentKey)) {
      repliesByParent.set(parentKey, []);
    }
    repliesByParent.get(parentKey).push(serializeComment(replyDoc, currentUserId));
  }

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    items: topLevelDocs.map((doc) =>
      serializeComment(doc, currentUserId, repliesByParent.get(String(doc._id)) || [])
    ),
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1 && totalPages > 0,
    },
  };
}
