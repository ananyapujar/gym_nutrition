import { z } from 'zod';
import { mealCategoryEnum } from './food.validator.js';

export const macroSplitSchema = z
  .object({
    proteinPct: z.number().int().min(5).max(80),
    carbsPct: z.number().int().min(0).max(85),
    fatPct: z.number().int().min(5).max(80),
  })
  .refine((s) => s.proteinPct + s.carbsPct + s.fatPct === 100, {
    message: 'Macro split percentages (proteinPct + carbsPct + fatPct) must sum to 100%',
  });

export const createDietPlanSchema = z.object({
  title: z.string().trim().min(2).max(140),
  memberId: z.string().min(1),
  goalType: z.enum(['cut', 'maintain', 'bulk']),
  targetCalories: z.number().int().min(800).max(10000),
  macroSplit: macroSplitSchema,
  scheduledMeals: z
    .array(
      z.object({
        mealType: mealCategoryEnum,
        recommendedFoods: z.array(
          z.object({
            foodId: z.string().min(1),
            quantity: z.number().positive().min(0.1).max(20),
          }),
        ),
      }),
    )
    .default([]),
  status: z.enum(['active', 'archived']).default('active'),
  notes: z.string().max(2000).default(''),
});

export const updateDietPlanSchema = createDietPlanSchema.partial();

export const feedbackMessageSchema = z.object({
  message: z.string().trim().min(1).max(1000),
});
