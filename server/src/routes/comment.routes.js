import { Router } from 'express';
import {
  create,
  list,
  remove,
  reply,
  update,
} from '../controllers/comment.controller.js';
import { requireAuth, requireVerifiedEmail } from '../middleware/auth.middleware.js';
import { requireCsrf } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createCommentSchema,
  discussionCommentParamSchema,
  discussionIdParamSchema,
  listCommentsQuerySchema,
} from '../validators/comment.validators.js';

const router = Router({ mergeParams: true });

router.use(requireAuth);

router.get(
  '/',
  validate({ params: discussionIdParamSchema, query: listCommentsQuerySchema }),
  list
);

router.post(
  '/',
  requireCsrf,
  requireVerifiedEmail,
  validate({ params: discussionIdParamSchema, body: createCommentSchema }),
  create
);

router.post(
  '/:commentId/replies',
  requireCsrf,
  requireVerifiedEmail,
  validate({ params: discussionCommentParamSchema, body: createCommentSchema }),
  reply
);

router.patch(
  '/:commentId',
  requireCsrf,
  requireVerifiedEmail,
  validate({ params: discussionCommentParamSchema, body: createCommentSchema }),
  update
);

router.delete(
  '/:commentId',
  requireCsrf,
  requireVerifiedEmail,
  validate({ params: discussionCommentParamSchema }),
  remove
);

export default router;
