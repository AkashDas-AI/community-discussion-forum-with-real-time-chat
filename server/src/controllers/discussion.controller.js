import {
  createDiscussion,
  deleteDiscussion,
  getDiscussionById,
  listDiscussions,
  updateDiscussion,
} from '../services/discussion.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function create(req, res, next) {
  try {
    const body = req.validated?.body || req.body;
    const discussion = await createDiscussion({
      authorId: req.user.id,
      ...body,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Discussion created successfully.',
      data: { discussion },
    });
  } catch (err) {
    return next(err);
  }
}

export async function list(req, res, next) {
  try {
    const query = req.validated?.query || req.query;
    const result = await listDiscussions({
      ...query,
      currentUserId: req.user.id,
    });
    return sendSuccess(res, {
      statusCode: 200,
      data: { discussions: result.items },
      meta: { pagination: result.pagination },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getById(req, res, next) {
  try {
    const { id } = req.validated?.params || req.params;
    const discussion = await getDiscussionById({
      discussionId: id,
      currentUserId: req.user.id,
    });
    return sendSuccess(res, {
      statusCode: 200,
      data: { discussion },
    });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const { id } = req.validated?.params || req.params;
    const updates = req.validated?.body || req.body;
    const discussion = await updateDiscussion({
      discussionId: id,
      user: req.user,
      updates,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Discussion updated successfully.',
      data: { discussion },
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const { id } = req.validated?.params || req.params;
    const result = await deleteDiscussion({
      discussionId: id,
      user: req.user,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Discussion deleted successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
