import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import discussionRoutes from './discussion.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/discussions', discussionRoutes);

// Reserved for upcoming phases:
// router.use('/users', userRoutes);
// router.use('/comments', commentRoutes);
// router.use('/communities', communityRoutes);
// router.use('/conversations', conversationRoutes);
// router.use('/notifications', notificationRoutes);

export default router;
