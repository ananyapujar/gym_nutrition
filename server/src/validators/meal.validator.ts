import { z } from 'zod';
import { mealCategoryEnum } from './food.validator.js';

export const createMealSchema = z.object({
  name: z.string().trim().min(2).max(140),
  mealType: mealCategoryEnum,
  items: z
    .array(
      z.object({
        foodId: z.string().min(1),
        grams: z.number().positive().max(5000),
      }),
    )
    .min(1, 'At least one food item is required'),
  isTemplate: z.boolean().default(true),
});

export const updateMealSchema = createMealSchema.partial();
