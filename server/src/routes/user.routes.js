import { Router } from 'express';
import { listUsers } from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { listUsersQuerySchema } from '../validators/user.validators.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: listUsersQuerySchema }), listUsers);

export default router;
