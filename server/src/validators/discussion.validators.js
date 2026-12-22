import { z } from 'zod';
import { COMMUNITY_CATEGORIES } from '../models/index.js';

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const objectIdSchema = z
  .string()
  .trim()
  .regex(OBJECT_ID_REGEX, 'Must be a valid MongoDB ObjectId.');

export const discussionIdParamSchema = z.object({
  id: objectIdSchema,
});

const tagsSchema = z
  .array(
    z
      .string()
      .trim()
      .min(1, 'Tags cannot be empty.')
      .max(30, 'Each tag cannot exceed 30 characters.')
      .transform((val) => val.toLowerCase())
  )
  .max(5, 'A discussion may have at most 5 tags.')
  .transform((tags) => [...new Set(tags)]);

const optionalCommunitySchema = z
  .union([objectIdSchema, z.literal(''), z.null()])
  .optional()
  .transform((val) => (val === undefined ? undefined : val || null));

export const createDiscussionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(10, 'Title must be at least 10 characters.')
    .max(120, 'Title cannot exceed 120 characters.'),
  content: z
    .string()
    .trim()
    .min(20, 'Content must be at least 20 characters.')
    .max(10000, 'Content cannot exceed 10000 characters.'),
  community: optionalCommunitySchema.transform((val) => val ?? null),
  category: z.enum(COMMUNITY_CATEGORIES).default('General'),
  tags: tagsSchema.default([]),
});

export const updateDiscussionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(10, 'Title must be at least 10 characters.')
      .max(120, 'Title cannot exceed 120 characters.')
      .optional(),
    content: z
      .string()
      .trim()
      .min(20, 'Content must be at least 20 characters.')
      .max(10000, 'Content cannot exceed 10000 characters.')
      .optional(),
    community: optionalCommunitySchema,
    category: z.enum(COMMUNITY_CATEGORIES).optional(),
    tags: tagsSchema.optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.content !== undefined ||
      data.community !== undefined ||
      data.category !== undefined ||
      data.tags !== undefined,
    { message: 'At least one field must be provided for update.' }
  );

export const listDiscussionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  q: z
    .string()
    .trim()
    .max(100, 'Search query cannot exceed 100 characters.')
    .optional(),
  community: objectIdSchema.optional(),
  category: z.enum(COMMUNITY_CATEGORIES).optional(),
  author: objectIdSchema.optional(),
  tag: z
    .string()
    .trim()
    .min(1)
    .max(30, 'Tag filter cannot exceed 30 characters.')
    .transform((val) => val.toLowerCase())
    .optional(),
  sort: z.enum(['newest', 'oldest', 'popular', 'most_commented']).default('newest'),
});
