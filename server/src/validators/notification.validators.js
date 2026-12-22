import { z } from 'zod';
import { objectIdSchema } from './discussion.validators.js';

export const notificationIdParamSchema = z.object({
  id: objectIdSchema,
});

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
  unreadOnly: z
    .preprocess((val) => {
      if (val === undefined || val === null || val === '') return false;
      if (typeof val === 'boolean') return val;
      const normalized = String(val).trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') return true;
      if (normalized === 'false' || normalized === '0') return false;
      return val;
    }, z.boolean())
    .default(false),
});
