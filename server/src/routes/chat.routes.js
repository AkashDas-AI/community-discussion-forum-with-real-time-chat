import { Router } from 'express';
import {
  getConversation,
  getConversations,
  getMessages,
  startConversation,
} from '../controllers/chat.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireCsrf } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  conversationKeyParamSchema,
  initiateConversationSchema,
  listMessagesQuerySchema,
} from '../validators/chat.validators.js';

const router = Router();

router.use(requireAuth);

router.get('/', getConversations);

router.post(
  '/',
  requireCsrf,
  validate({ body: initiateConversationSchema }),
  startConversation
);

router.get(
  '/:conversationKey',
  validate({ params: conversationKeyParamSchema }),
  getConversation
);

router.get(
  '/:conversationKey/messages',
  validate({ params: conversationKeyParamSchema, query: listMessagesQuerySchema }),
  getMessages
);

export default router;
