import { listDiscoverableUsers } from '../services/user.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listUsers(req, res, next) {
  try {
    const { page, limit, q } = req.validated?.query || req.query;
    const result = await listDiscoverableUsers({
      currentUserId: req.user.id,
      page,
      limit,
      q,
    });
    return sendSuccess(res, {
      statusCode: 200,
      data: { users: result.items },
      meta: { pagination: result.pagination },
    });
  } catch (err) {
    return next(err);
  }
}
