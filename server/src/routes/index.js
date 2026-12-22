import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import discussionRoutes from './discussion.routes.js';
import chatRoutes from './chat.routes.js';
import userRoutes from './user.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import notificationRoutes from './notification.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/discussions', discussionRoutes);
router.use('/conversations', chatRoutes);
router.use('/notifications', notificationRoutes);

// Reserved for upcoming phases:
// router.use('/communities', communityRoutes);

export default router;
