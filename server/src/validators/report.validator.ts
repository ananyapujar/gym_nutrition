import { z } from 'zod';

export const analyticsQuerySchema = z.object({
  days: z.coerce.number().int().refine((v) => v === 7 || v === 30, {
    message: 'days must be 7 or 30',
  }).default(7),
  memberId: z.string().optional(),
});

export const exportQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
  format: z.enum(['json', 'csv']).default('json'),
  memberId: z.string().optional(),
});
