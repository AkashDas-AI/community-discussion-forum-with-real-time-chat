import { z } from 'zod';
import { objectIdSchema } from './discussion.validators.js';

export const discussionIdParamSchema = z.object({
  discussionId: objectIdSchema,
});

export const discussionCommentParamSchema = z.object({
  discussionId: objectIdSchema,
  commentId: objectIdSchema,
});

export const createCommentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, 'Comment cannot be empty.')
    .max(2000, 'Comment cannot exceed 2000 characters.'),
});

export const listCommentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  sort: z.enum(['oldest', 'newest']).default('oldest'),
});
