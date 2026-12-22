import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);

// Reserved for upcoming phases:
// router.use('/users', userRoutes);
// router.use('/discussions', discussionRoutes);
// router.use('/comments', commentRoutes);
// router.use('/communities', communityRoutes);
// router.use('/conversations', conversationRoutes);
// router.use('/notifications', notificationRoutes);

export default router;
