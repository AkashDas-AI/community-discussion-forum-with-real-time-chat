import { Router } from 'express';
import {
  getConversation,
  getConversations,
  getMessages,
} from '../controllers/chat.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  conversationKeyParamSchema,
  listMessagesQuerySchema,
} from '../validators/chat.validators.js';

const router = Router();

router.use(requireAuth);

router.get('/', getConversations);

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
