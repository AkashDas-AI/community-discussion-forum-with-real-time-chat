import { Community, Discussion } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { sanitizePublicUser } from '../utils/tokens.js';

const AUTHOR_POPULATE_FIELDS =
  'fullName username role headline bio avatarUrl isOnline lastSeenAt createdAt isDeleted';
const COMMUNITY_POPULATE_FIELDS = 'name slug category accentColor';
const ELEVATED_ROLES = new Set(['moderator', 'admin']);

const SORT_MAP = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  popular: { likeCount: -1, createdAt: -1, _id: -1 },
  most_commented: { commentCount: -1, createdAt: -1, _id: -1 },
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

function canManageDiscussion(discussionAuthorId, user) {
  if (!user) return false;
  if (String(discussionAuthorId) === String(user.id)) return true;
  return ELEVATED_ROLES.has(user.role);
}

function serializeCommunity(communityDoc) {
  if (!communityDoc || typeof communityDoc !== 'object' || !communityDoc.name) {
    return null;
  }
  return {
    id: String(communityDoc._id || communityDoc.id),
    name: communityDoc.name,
    slug: communityDoc.slug,
    category: communityDoc.category,
    accentColor: communityDoc.accentColor,
  };
}

export function serializeDiscussion(discussionDoc, currentUserId = null) {
  if (!discussionDoc) return null;
  const obj =
    typeof discussionDoc.toObject === 'function'
      ? discussionDoc.toObject()
      : discussionDoc;

  const isAuthorObject = obj.author && typeof obj.author === 'object' && obj.author.username;
  const author =
    isAuthorObject && !obj.author.isDeleted
      ? sanitizePublicUser(obj.author)
      : { ...DELETED_AUTHOR_PLACEHOLDER };

  const likes = Array.isArray(obj.likes) ? obj.likes : [];
  const isLikedByCurrentUser = currentUserId
    ? likes.some((id) => String(id) === String(currentUserId))
    : false;

  return {
    id: String(obj._id || obj.id),
    title: obj.title,
    content: obj.content,
    author,
    community: serializeCommunity(obj.community),
    category: obj.category,
    tags: Array.isArray(obj.tags) ? obj.tags : [],
    likeCount: typeof obj.likeCount === 'number' ? obj.likeCount : 0,
    commentCount: typeof obj.commentCount === 'number' ? obj.commentCount : 0,
    isLikedByCurrentUser,
    editedAt: obj.editedAt || null,
    createdAt: obj.createdAt || null,
    updatedAt: obj.updatedAt || null,
  };
}

async function ensureCommunityExists(communityId) {
  if (!communityId) return;
  const exists = await Community.findById(communityId).select('_id').lean();
  if (!exists) {
    throw new AppError('Referenced community not found.', 404, 'COMMUNITY_NOT_FOUND');
  }
}

export async function createDiscussion({
  authorId,
  title,
  content,
  community = null,
  category = 'General',
  tags = [],
}) {
  await ensureCommunityExists(community);

  const discussion = await Discussion.create({
    title,
    content,
    author: authorId,
    community,
    category,
    tags,
  });

  await discussion.populate([
    { path: 'author', select: AUTHOR_POPULATE_FIELDS },
    { path: 'community', select: COMMUNITY_POPULATE_FIELDS },
  ]);

  return serializeDiscussion(discussion, authorId);
}

export async function getDiscussionById({ discussionId, currentUserId = null }) {
  const discussion = await Discussion.findOne({
    _id: discussionId,
    isDeleted: false,
  })
    .populate('author', AUTHOR_POPULATE_FIELDS)
    .populate('community', COMMUNITY_POPULATE_FIELDS);

  if (!discussion) {
    throw new AppError('Discussion not found.', 404, 'DISCUSSION_NOT_FOUND');
  }

  return serializeDiscussion(discussion, currentUserId);
}

export async function listDiscussions({
  page = 1,
  limit = 10,
  q,
  community,
  category,
  author,
  tag,
  sort = 'newest',
  currentUserId = null,
}) {
  const filter = { isDeleted: false };

  if (community) {
    filter.community = community;
  }
  if (category) {
    filter.category = category;
  }
  if (author) {
    filter.author = author;
  }
  if (tag) {
    filter.tags = tag;
  }
  if (q) {
    filter.$text = { $search: q };
  }

  const sortSpec = SORT_MAP[sort] || SORT_MAP.newest;
  const skip = (page - 1) * limit;

  const [docs, totalItems] = await Promise.all([
    Discussion.find(filter)
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .populate('author', AUTHOR_POPULATE_FIELDS)
      .populate('community', COMMUNITY_POPULATE_FIELDS),
    Discussion.countDocuments(filter),
  ]);

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    items: docs.map((doc) => serializeDiscussion(doc, currentUserId)),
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

export async function updateDiscussion({ discussionId, user, updates }) {
  const existing = await Discussion.findOne({
    _id: discussionId,
    isDeleted: false,
  })
    .select('_id author')
    .lean();

  if (!existing) {
    throw new AppError('Discussion not found.', 404, 'DISCUSSION_NOT_FOUND');
  }

  if (!canManageDiscussion(existing.author, user)) {
    throw new AppError(
      'You do not have permission to edit this discussion.',
      403,
      'FORBIDDEN'
    );
  }

  if (updates.community !== undefined && updates.community !== null) {
    await ensureCommunityExists(updates.community);
  }

  const updateFields = { editedAt: new Date() };
  if (updates.title !== undefined) updateFields.title = updates.title;
  if (updates.content !== undefined) updateFields.content = updates.content;
  if (updates.community !== undefined) updateFields.community = updates.community;
  if (updates.category !== undefined) updateFields.category = updates.category;
  if (updates.tags !== undefined) updateFields.tags = updates.tags;

  const filter = { _id: discussionId, isDeleted: false };
  if (!ELEVATED_ROLES.has(user.role)) {
    filter.author = user.id;
  }

  const discussion = await Discussion.findOneAndUpdate(
    filter,
    { $set: updateFields },
    { returnDocument: 'after', runValidators: true }
  )
    .populate('author', AUTHOR_POPULATE_FIELDS)
    .populate('community', COMMUNITY_POPULATE_FIELDS);

  if (!discussion) {
    throw new AppError('Discussion not found.', 404, 'DISCUSSION_NOT_FOUND');
  }

  return serializeDiscussion(discussion, user.id);
}

export async function deleteDiscussion({ discussionId, user }) {
  const existing = await Discussion.findOne({
    _id: discussionId,
    isDeleted: false,
  })
    .select('_id author')
    .lean();

  if (!existing) {
    throw new AppError('Discussion not found.', 404, 'DISCUSSION_NOT_FOUND');
  }

  if (!canManageDiscussion(existing.author, user)) {
    throw new AppError(
      'You do not have permission to delete this discussion.',
      403,
      'FORBIDDEN'
    );
  }

  const filter = { _id: discussionId, isDeleted: false };
  if (!ELEVATED_ROLES.has(user.role)) {
    filter.author = user.id;
  }

  const deleted = await Discussion.findOneAndUpdate(
    filter,
    { $set: { isDeleted: true } },
    { returnDocument: 'after' }
  ).lean();

  if (!deleted) {
    throw new AppError('Discussion not found.', 404, 'DISCUSSION_NOT_FOUND');
  }

  return {
    id: String(deleted._id),
    deleted: true,
  };
}
