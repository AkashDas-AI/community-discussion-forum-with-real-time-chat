import {
  createComment,
  createReply,
  deleteComment,
  listComments,
  updateComment,
} from '../services/comment.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function create(req, res, next) {
  try {
    const { discussionId } = req.validated?.params || req.params;
    const { content } = req.validated?.body || req.body;

    const comment = await createComment({
      discussionId,
      authorId: req.user.id,
      content,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Comment posted successfully.',
      data: { comment },
    });
  } catch (err) {
    return next(err);
  }
}

export async function list(req, res, next) {
  try {
    const { discussionId } = req.validated?.params || req.params;
    const query = req.validated?.query || req.query;

    const result = await listComments({
      discussionId,
      ...query,
      currentUserId: req.user.id,
    });

    return sendSuccess(res, {
      statusCode: 200,
      data: { comments: result.items },
      meta: { pagination: result.pagination },
    });
  } catch (err) {
    return next(err);
  }
}

export async function reply(req, res, next) {
  try {
    const { discussionId, commentId } = req.validated?.params || req.params;
    const { content } = req.validated?.body || req.body;

    const createdReply = await createReply({
      discussionId,
      commentId,
      authorId: req.user.id,
      content,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Reply posted successfully.',
      data: { reply: createdReply },
    });
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const { discussionId, commentId } = req.validated?.params || req.params;
    const { content } = req.validated?.body || req.body;

    const comment = await updateComment({
      discussionId,
      commentId,
      user: req.user,
      content,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Comment updated successfully.',
      data: { comment },
    });
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const { discussionId, commentId } = req.validated?.params || req.params;

    const result = await deleteComment({
      discussionId,
      commentId,
      user: req.user,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Comment deleted successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
}
