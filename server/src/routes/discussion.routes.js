import { Router } from 'express';
import {
  create,
  getById,
  list,
  remove,
  update,
} from '../controllers/discussion.controller.js';
import { requireAuth, requireVerifiedEmail } from '../middleware/auth.middleware.js';
import { requireCsrf } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createDiscussionSchema,
  discussionIdParamSchema,
  listDiscussionsQuerySchema,
  updateDiscussionSchema,
} from '../validators/discussion.validators.js';
import commentRoutes from './comment.routes.js';

const router = Router();

// All discussion endpoints require an authenticated session
router.use(requireAuth);

router.use('/:discussionId/comments', commentRoutes);

router.get('/', validate({ query: listDiscussionsQuerySchema }), list);
router.get('/:id', validate({ params: discussionIdParamSchema }), getById);

router.post(
  '/',
  requireCsrf,
  requireVerifiedEmail,
  validate({ body: createDiscussionSchema }),
  create
);

router.patch(
  '/:id',
  requireCsrf,
  requireVerifiedEmail,
  validate({ params: discussionIdParamSchema, body: updateDiscussionSchema }),
  update
);

router.delete(
  '/:id',
  requireCsrf,
  requireVerifiedEmail,
  validate({ params: discussionIdParamSchema }),
  remove
);

export default router;
