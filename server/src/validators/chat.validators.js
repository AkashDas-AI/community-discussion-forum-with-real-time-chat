import { z } from 'zod';
import { objectIdSchema } from './discussion.validators.js';

const CONVERSATION_KEY_REGEX = /^([0-9a-f]{24}):([0-9a-f]{24})$/;

export function isValidCanonicalConversationKey(value) {
  const match = CONVERSATION_KEY_REGEX.exec(String(value || '').trim().toLowerCase());
  if (!match) return false;
  return match[1] < match[2];
}

export const conversationKeySchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(
    isValidCanonicalConversationKey,
    'Conversation key must be two distinct sorted ObjectIds separated by ":".'
  );

export const conversationKeyParamSchema = z.object({
  conversationKey: conversationKeySchema,
});

export const listMessagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

export const initiateConversationSchema = z.object({
  recipientId: objectIdSchema,
});

export const conversationMessageParamSchema = z.object({
  conversationKey: conversationKeySchema,
  messageId: objectIdSchema,
});

export const editMessageBodySchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(4000, 'Message cannot exceed 4000 characters.'),
});

export const socketEditMessageSchema = z.object({
  conversationKey: conversationKeySchema,
  messageId: objectIdSchema,
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(4000, 'Message cannot exceed 4000 characters.'),
});

export const socketDeleteMessageSchema = z.object({
  conversationKey: conversationKeySchema,
  messageId: objectIdSchema,
});

export const socketConversationSchema = z.object({
  conversationKey: conversationKeySchema,
});

export const socketSendMessageSchema = z.object({
  conversationKey: conversationKeySchema,
  content: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(4000, 'Message cannot exceed 4000 characters.'),
  clientMessageId: z
    .string()
    .trim()
    .min(1, 'clientMessageId cannot be empty.')
    .max(100, 'clientMessageId cannot exceed 100 characters.')
    .optional(),
});

export const socketDeliveredSchema = z.object({
  conversationKey: conversationKeySchema,
  messageId: objectIdSchema,
});

export const socketMarkReadSchema = z.object({
  conversationKey: conversationKeySchema,
  messageIds: z.array(objectIdSchema).max(100).optional(),
});
