import { z } from 'zod';

export const biometricsSchema = z.object({
  age: z.number().int().min(13).max(120),
  gender: z.enum(['male', 'female', 'other']),
  heightCm: z.number().min(100).max(260),
  weightKg: z.number().min(30).max(350),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'active', 'athlete']),
  fitnessGoal: z.enum(['cut', 'maintain', 'bulk']),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128),
  role: z.enum(['member', 'trainer']).default('member'),
  assignedTrainerId: z.string().optional().nullable(),
  biometrics: biometricsSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const updateBiometricsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  assignedTrainerId: z.string().optional().nullable(),
  biometrics: biometricsSchema.optional(),
  recalculateTargets: z.boolean().default(true),
  dailyTargets: z
    .object({
      calories: z.number().min(800).max(10000),
      protein: z.number().min(20).max(600),
      carbs: z.number().min(0).max(1200),
      fat: z.number().min(10).max(400),
    })
    .optional(),
});

export const assignMemberSchema = z
  .object({
    memberId: z.string().min(1).optional(),
    email: z.string().trim().email().toLowerCase().optional(),
  })
  .refine((d) => Boolean(d.memberId || d.email), {
    message: 'Provide either memberId or email',
  });

export const trainerUpdateMemberSchema = z.object({
  weightKg: z.number().min(30).max(350).optional(),
  activityLevel: z
    .enum(['sedentary', 'light', 'moderate', 'active', 'athlete'])
    .optional(),
  fitnessGoal: z.enum(['cut', 'maintain', 'bulk']).optional(),
  recalculateTargets: z.boolean().default(false),
  dailyTargets: z
    .object({
      calories: z.number().min(800).max(10000),
      protein: z.number().min(20).max(600),
      carbs: z.number().min(0).max(1200),
      fat: z.number().min(10).max(400),
    })
    .optional(),
});
