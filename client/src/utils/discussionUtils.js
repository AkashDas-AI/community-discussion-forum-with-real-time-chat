export const DISCUSSION_CATEGORIES = [
  'Architecture',
  'Frontend',
  'Backend',
  'Real-Time',
  'Database',
  'Security',
  'General',
];

export const DISCUSSION_SORTS = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'most_commented', label: 'Most Commented' },
];

export const DISCUSSION_TITLE_MIN = 10;
export const DISCUSSION_TITLE_MAX = 120;
export const DISCUSSION_CONTENT_MIN = 20;
export const DISCUSSION_CONTENT_MAX = 10000;
export const DISCUSSION_MAX_TAGS = 5;
export const DISCUSSION_TAG_MAX = 30;

const ELEVATED_ROLES = new Set(['moderator', 'admin']);

export function parseDiscussionTags(rawTags = '') {
  if (Array.isArray(rawTags)) {
    return [
      ...new Set(
        rawTags
          .map((t) => String(t).trim().toLowerCase())
          .filter(Boolean)
      ),
    ];
  }
  return [
    ...new Set(
      String(rawTags)
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    ),
  ];
}

export function validateDiscussionForm({ title = '', content = '', category = 'General', tags = '' }) {
  const errors = {};
  const trimmedTitle = String(title).trim();
  const trimmedContent = String(content).trim();
  const parsedTags = parseDiscussionTags(tags);

  if (!trimmedTitle) {
    errors.title = 'Discussion title is required.';
  } else if (trimmedTitle.length < DISCUSSION_TITLE_MIN) {
    errors.title = `Title must be at least ${DISCUSSION_TITLE_MIN} characters.`;
  } else if (trimmedTitle.length > DISCUSSION_TITLE_MAX) {
    errors.title = `Title cannot exceed ${DISCUSSION_TITLE_MAX} characters.`;
  }

  if (!DISCUSSION_CATEGORIES.includes(category)) {
    errors.category = 'Select a valid discussion category.';
  }

  if (!trimmedContent) {
    errors.content = 'Discussion content is required.';
  } else if (trimmedContent.length < DISCUSSION_CONTENT_MIN) {
    errors.content = `Content must be at least ${DISCUSSION_CONTENT_MIN} characters.`;
  } else if (trimmedContent.length > DISCUSSION_CONTENT_MAX) {
    errors.content = `Content cannot exceed ${DISCUSSION_CONTENT_MAX} characters.`;
  }

  if (parsedTags.length > DISCUSSION_MAX_TAGS) {
    errors.tags = `A discussion may have at most ${DISCUSSION_MAX_TAGS} tags.`;
  } else if (parsedTags.some((tag) => tag.length > DISCUSSION_TAG_MAX)) {
    errors.tags = `Each tag cannot exceed ${DISCUSSION_TAG_MAX} characters.`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    payload: {
      title: trimmedTitle,
      content: trimmedContent,
      category,
      tags: parsedTags,
    },
  };
}

export function canManageDiscussion(discussion, user) {
  if (!discussion || !user) return false;
  const authorId = discussion.author?.id || discussion.authorId;
  if (authorId && String(authorId) === String(user.id)) {
    return true;
  }
  return ELEVATED_ROLES.has(user.role);
}

export function buildListDiscussionsParams({
  page = 1,
  limit = 10,
  q = '',
  category = 'All',
  community = '',
  author = '',
  tag = '',
  sort = 'newest',
} = {}) {
  const params = { page, limit, sort };

  const trimmedQ = String(q || '').trim();
  if (trimmedQ) params.q = trimmedQ;
  if (category && category !== 'All') params.category = category;
  if (community) params.community = community;
  if (author) params.author = author;
  if (tag) params.tag = String(tag).trim().toLowerCase();

  return params;
}
