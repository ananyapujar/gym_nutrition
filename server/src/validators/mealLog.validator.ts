import { z } from 'zod';
import { mealCategoryEnum } from './food.validator.js';
import { isDateAfterToday } from '../utils/nutrition.js';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine((val) => !isDateAfterToday(val), {
    message: 'Cannot log or query future dates beyond today',
  });

export const createMealLogSchema = z
  .object({
    date: dateStringSchema,
    mealType: mealCategoryEnum,
    foodId: z.string().min(1).optional().nullable(),
    mealId: z.string().min(1).optional().nullable(),
    quantityMultiplier: z.number().positive().min(0.05).max(50).optional(),
    grams: z.number().positive().min(1).max(5000).optional(),
  })
  .refine((d) => Boolean(d.foodId || d.mealId), {
    message: 'Either foodId or mealId must be provided',
  })
  .refine((d) => Boolean(d.quantityMultiplier || d.grams), {
    message: 'Either quantityMultiplier or grams (> 0) must be provided',
  });

export const updateMealLogSchema = z.object({
  mealType: mealCategoryEnum.optional(),
  quantityMultiplier: z.number().positive().min(0.05).max(50).optional(),
  grams: z.number().positive().min(1).max(5000).optional(),
});

export const logPlanMealSchema = z.object({
  date: dateStringSchema,
  mealType: mealCategoryEnum,
  dietPlanId: z.string().min(1),
});

export const updateWaterSchema = z.object({
  date: dateStringSchema,
  waterIntakeMl: z.number().min(0).max(20000),
});
