import { Router } from 'express';
import {
  deleteMessageHandler,
  editMessageHandler,
  getConversation,
  getConversations,
  getMessages,
  startConversation,
} from '../controllers/chat.controller.js';
import { requireAuth, requireVerifiedEmail } from '../middleware/auth.middleware.js';
import { requireCsrf } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  conversationKeyParamSchema,
  conversationMessageParamSchema,
  editMessageBodySchema,
  initiateConversationSchema,
  listMessagesQuerySchema,
} from '../validators/chat.validators.js';

const router = Router();

router.use(requireAuth);

router.get('/', getConversations);

router.post(
  '/',
  requireCsrf,
  requireVerifiedEmail,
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

router.patch(
  '/:conversationKey/messages/:messageId',
  requireCsrf,
  requireVerifiedEmail,
  validate({ params: conversationMessageParamSchema, body: editMessageBodySchema }),
  editMessageHandler
);

router.delete(
  '/:conversationKey/messages/:messageId',
  requireCsrf,
  requireVerifiedEmail,
  validate({ params: conversationMessageParamSchema }),
  deleteMessageHandler
);

export default router;
