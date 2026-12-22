import { z } from 'zod';

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(10),
  q: z
    .string()
    .trim()
    .max(60, 'Search query cannot exceed 60 characters.')
    .optional(),
});
