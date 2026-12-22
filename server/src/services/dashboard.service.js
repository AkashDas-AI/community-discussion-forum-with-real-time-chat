import { Comment, Discussion, Message, User } from '../models/index.js';
import { sanitizePublicUser } from '../utils/tokens.js';
import { listConversations } from './chat.service.js';

const AUTHOR_POPULATE_FIELDS =
  'fullName username role headline bio avatarUrl isOnline lastSeenAt createdAt isDeleted';

const DELETED_USER_PLACEHOLDER = {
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

const RECENT_DISCUSSIONS_LIMIT = 5;
const TOP_DISCUSSIONS_LIMIT = 3;
const RECENT_ACTIVITY_LIMIT = 5;
const RECENT_CONVERSATIONS_LIMIT = 3;

function safePublicAuthor(authorDoc) {
  if (!authorDoc || typeof authorDoc !== 'object' || !authorDoc.username || authorDoc.isDeleted) {
    return { ...DELETED_USER_PLACEHOLDER };
  }
  return sanitizePublicUser(authorDoc);
}

function serializeDashboardDiscussion(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(obj._id || obj.id),
    title: obj.title,
    category: obj.category,
    commentCount: Number(obj.commentCount) || 0,
    likeCount: Number(obj.likeCount) || 0,
    author: safePublicAuthor(obj.author),
    editedAt: obj.editedAt || null,
    createdAt: obj.createdAt || null,
  };
}

function serializeDashboardActivity(commentDoc) {
  if (!commentDoc) return null;
  const obj = typeof commentDoc.toObject === 'function' ? commentDoc.toObject() : commentDoc;
  const discussion = obj.discussion;
  if (!discussion || typeof discussion !== 'object' || discussion.isDeleted) {
    return null;
  }
  return {
    id: String(obj._id || obj.id),
    content: obj.content,
    isReply: Boolean(obj.parentComment),
    author: safePublicAuthor(obj.author),
    discussion: {
      id: String(discussion._id || discussion.id),
      title: discussion.title,
      category: discussion.category,
    },
    createdAt: obj.createdAt || null,
  };
}

export async function getDashboardSummary(userId) {
  const [
    totalDiscussions,
    userDiscussions,
    totalComments,
    userComments,
    activeMembers,
    unreadMessages,
    recentDiscussionDocs,
    topDiscussionDocs,
    recentCommentDocs,
    conversations,
  ] = await Promise.all([
    Discussion.countDocuments({ isDeleted: { $ne: true } }),
    Discussion.countDocuments({ author: userId, isDeleted: { $ne: true } }),
    Comment.countDocuments({ isDeleted: { $ne: true } }),
    Comment.countDocuments({ author: userId, isDeleted: { $ne: true } }),
    User.countDocuments({ isDeleted: { $ne: true }, isActive: { $ne: false } }),
    Message.countDocuments({
      recipient: userId,
      readAt: null,
      isDeleted: { $ne: true },
    }),
    Discussion.find({ isDeleted: { $ne: true } })
      .sort({ createdAt: -1, _id: -1 })
      .limit(RECENT_DISCUSSIONS_LIMIT)
      .select('title category commentCount likeCount author editedAt createdAt')
      .populate('author', AUTHOR_POPULATE_FIELDS)
      .lean(),
    Discussion.find({ isDeleted: { $ne: true } })
      .sort({ commentCount: -1, createdAt: -1, _id: -1 })
      .limit(TOP_DISCUSSIONS_LIMIT)
      .select('title category commentCount likeCount author editedAt createdAt')
      .populate('author', AUTHOR_POPULATE_FIELDS)
      .lean(),
    Comment.find({ isDeleted: { $ne: true } })
      .sort({ createdAt: -1, _id: -1 })
      .limit(RECENT_ACTIVITY_LIMIT * 2)
      .select('content parentComment author discussion createdAt')
      .populate('author', AUTHOR_POPULATE_FIELDS)
      .populate('discussion', 'title category isDeleted')
      .lean(),
    listConversations({ userId }),
  ]);

  const recentDiscussions = recentDiscussionDocs
    .map(serializeDashboardDiscussion)
    .filter(Boolean);

  const topDiscussions = topDiscussionDocs
    .map(serializeDashboardDiscussion)
    .filter(Boolean);

  const recentActivity = recentCommentDocs
    .map(serializeDashboardActivity)
    .filter(Boolean)
    .slice(0, RECENT_ACTIVITY_LIMIT);

  const conversationList = Array.isArray(conversations) ? conversations : [];

  return {
    stats: {
      totalDiscussions,
      userDiscussions,
      totalComments,
      userComments,
      activeMembers,
      unreadMessages,
      conversationCount: conversationList.length,
    },
    recentDiscussions,
    topDiscussions,
    recentActivity,
    recentConversations: conversationList.slice(0, RECENT_CONVERSATIONS_LIMIT),
  };
}
