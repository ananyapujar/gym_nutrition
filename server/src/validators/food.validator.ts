import { z } from 'zod';
import { isAtwaterConsistent } from '../utils/nutrition.js';

export const mealCategoryEnum = z.enum(['Breakfast', 'Lunch', 'Dinner', 'Snack']);

export const nutritionPerServingSchema = z
  .object({
    calories: z.number().min(0).max(5000),
    protein: z.number().min(0).max(500),
    carbs: z.number().min(0).max(500),
    fat: z.number().min(0).max(500),
    fiber: z.number().min(0).max(200).default(0),
  })
  .refine(
    (data) =>
      isAtwaterConsistent(data.calories, data.protein, data.carbs, data.fat, 2),
    {
      message:
        'Calories must mathematically match Atwater formula: (Protein * 4) + (Carbs * 4) + (Fat * 9) within ±2 kcal',
    },
  );

export const createFoodSchema = z.object({
  name: z.string().trim().min(2).max(120),
  brand: z.string().trim().max(80).default('Whole Food'),
  category: mealCategoryEnum,
  servingSizeGrams: z.number().positive().max(2000),
  nutritionPerServing: nutritionPerServingSchema,
  healthScore: z.number().int().min(1).max(100).default(80),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  imageUrl: z.string().trim().max(500).optional().default(''),
});

export const updateFoodSchema = createFoodSchema.partial();

export const foodQuerySchema = z.object({
  search: z.string().trim().optional(),
  category: z.enum(['Breakfast', 'Lunch', 'Dinner', 'Snack', 'All']).optional(),
  tag: z.string().trim().optional(),
  macroDensity: z
    .enum(['all', 'high-protein', 'low-carb', 'high-fiber', 'low-fat'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
