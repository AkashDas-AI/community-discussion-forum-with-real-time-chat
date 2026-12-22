export const COMMENT_CONTENT_MIN = 1;
export const COMMENT_CONTENT_MAX = 2000;
export const COMMENTS_PAGE_LIMIT = 20;

export const COMMENT_SORTS = [
  { value: 'oldest', label: 'Oldest First' },
  { value: 'newest', label: 'Newest First' },
];

export function validateCommentContent(rawContent = '') {
  const content = String(rawContent ?? '').trim();
  if (!content || content.length < COMMENT_CONTENT_MIN) {
    return {
      isValid: false,
      error: 'Comment cannot be empty.',
      content,
    };
  }
  if (content.length > COMMENT_CONTENT_MAX) {
    return {
      isValid: false,
      error: `Comment cannot exceed ${COMMENT_CONTENT_MAX} characters.`,
      content,
    };
  }
  return {
    isValid: true,
    error: '',
    content,
  };
}

export function buildListCommentsParams({
  page = 1,
  limit = COMMENTS_PAGE_LIMIT,
  sort = 'oldest',
} = {}) {
  const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
  const safeLimit =
    Number.isInteger(limit) && limit >= 1 && limit <= 50 ? limit : COMMENTS_PAGE_LIMIT;
  const safeSort = sort === 'newest' ? 'newest' : 'oldest';

  return {
    page: safePage,
    limit: safeLimit,
    sort: safeSort,
  };
}

export function resolveCommentAuthor(comment) {
  const author = comment?.author;
  if (!author || typeof author !== 'object') {
    return {
      name: 'Deleted User',
      role: 'Former Member',
      online: false,
      isDeleted: true,
    };
  }

  const isDeleted = !author.id;
  return {
    name: author.fullName || author.username || 'Deleted User',
    role: isDeleted ? 'Former Member' : author.role || 'user',
    online: Boolean(!isDeleted && author.isOnline),
    isDeleted,
  };
}

export function appendUniqueComments(existing = [], incoming = []) {
  const seen = new Set(existing.map((item) => String(item.id)));
  const additions = incoming.filter((item) => !seen.has(String(item.id)));
  return [...existing, ...additions];
}

export function insertCreatedComment(existing = [], createdComment, sort = 'oldest') {
  if (!createdComment) return existing;
  if (existing.some((item) => String(item.id) === String(createdComment.id))) {
    return existing;
  }
  return sort === 'newest'
    ? [createdComment, ...existing]
    : [...existing, createdComment];
}

export function attachReplyToComment(comments = [], parentCommentId, reply) {
  if (!reply || !parentCommentId) return comments;
  return comments.map((comment) => {
    if (String(comment.id) !== String(parentCommentId)) {
      return comment;
    }
    const existingReplies = Array.isArray(comment.replies) ? comment.replies : [];
    if (existingReplies.some((r) => String(r.id) === String(reply.id))) {
      return comment;
    }
    return {
      ...comment,
      replies: [...existingReplies, reply],
    };
  });
}

const ELEVATED_ROLES = new Set(['moderator', 'admin']);

export const DELETED_COMMENT_TEXT = '[This comment has been deleted]';

export function canEditComment(comment, user) {
  if (!comment || !user || comment.isDeleted) return false;
  const authorId = comment.author?.id;
  return Boolean(authorId && String(authorId) === String(user.id));
}

export function canDeleteComment(comment, user) {
  if (!comment || !user || comment.isDeleted) return false;
  const authorId = comment.author?.id;
  if (authorId && String(authorId) === String(user.id)) {
    return true;
  }
  return ELEVATED_ROLES.has(user.role);
}

export function updateCommentInList(comments = [], updatedComment) {
  if (!updatedComment) return comments;
  const targetId = String(updatedComment.id);

  return comments.map((comment) => {
    if (String(comment.id) === targetId) {
      return {
        ...comment,
        ...updatedComment,
        replies: Array.isArray(comment.replies) ? comment.replies : [],
      };
    }

    const replies = Array.isArray(comment.replies) ? comment.replies : [];
    if (replies.some((r) => String(r.id) === targetId)) {
      return {
        ...comment,
        replies: replies.map((r) =>
          String(r.id) === targetId ? { ...r, ...updatedComment } : r
        ),
      };
    }

    return comment;
  });
}

export function applyDeletedComment(
  comments = [],
  { id, parentComment = null, hasActiveReplies = false } = {}
) {
  if (!id) return comments;
  const targetId = String(id);

  if (parentComment) {
    return comments.map((comment) => {
      if (String(comment.id) !== String(parentComment)) return comment;
      return {
        ...comment,
        replies: (comment.replies || []).filter((r) => String(r.id) !== targetId),
      };
    });
  }

  return comments.flatMap((comment) => {
    if (String(comment.id) !== targetId) return [comment];
    const replies = Array.isArray(comment.replies) ? comment.replies : [];
    if (hasActiveReplies || replies.length > 0) {
      return [
        {
          ...comment,
          author: {
            id: null,
            fullName: 'Deleted User',
            username: 'deleted_user',
            role: 'user',
            isOnline: false,
          },
          content: DELETED_COMMENT_TEXT,
          likeCount: 0,
          isLikedByCurrentUser: false,
          isDeleted: true,
          editedAt: null,
          replies,
        },
      ];
    }
    return [];
  });
}
