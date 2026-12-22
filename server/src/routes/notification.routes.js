import { Router } from 'express';
import {
  getNotifications,
  getUnreadCount,
  markAllRead,
  markRead,
} from '../controllers/notification.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireCsrf } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  listNotificationsQuerySchema,
  notificationIdParamSchema,
} from '../validators/notification.validators.js';

const router = Router();

// Notification reads and mark-as-read do not require verified email.
router.use(requireAuth);

router.get('/', validate({ query: listNotificationsQuerySchema }), getNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/read-all', requireCsrf, markAllRead);
router.patch(
  '/:id/read',
  requireCsrf,
  validate({ params: notificationIdParamSchema }),
  markRead
);

export default router;
