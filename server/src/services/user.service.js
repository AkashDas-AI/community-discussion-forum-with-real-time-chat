import { User } from '../models/index.js';
import { sanitizePublicUser } from '../utils/tokens.js';
import { isUserOnline } from '../sockets/presence.js';

const PUBLIC_USER_FIELDS =
  'fullName username role headline bio avatarUrl isOnline lastSeenAt createdAt isDeleted isActive';

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listDiscoverableUsers({
  currentUserId,
  page = 1,
  limit = 10,
  q = '',
  onlineCheck = isUserOnline,
}) {
  const filter = {
    _id: { $ne: currentUserId },
    isDeleted: false,
    isActive: { $ne: false },
  };

  const trimmedQuery = String(q || '').trim();
  if (trimmedQuery) {
    const safeRegex = new RegExp(escapeRegex(trimmedQuery), 'i');
    filter.$or = [{ fullName: safeRegex }, { username: safeRegex }];
  }

  const skip = (page - 1) * limit;

  const [docs, totalItems] = await Promise.all([
    User.find(filter)
      .select(PUBLIC_USER_FIELDS)
      .sort({ fullName: 1, username: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const items = docs.map((doc) => {
    const publicUser = sanitizePublicUser(doc);
    publicUser.isOnline = Boolean(onlineCheck(publicUser.id));
    return publicUser;
  });

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    items,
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
