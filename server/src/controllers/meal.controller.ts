import type { Response } from 'express';
import { Food } from '../models/Food.js';
import { Meal } from '../models/Meal.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { calculateAtwaterCalories, round1 } from '../utils/nutrition.js';

async function computeMealTotalNutrition(
  items: Array<{ foodId: string; grams: number }>,
) {
  const foodIds = items.map((i) => i.foodId);
  const foods = await Food.find({ _id: { $in: foodIds } }).lean();
  const foodMap = new Map(foods.map((f) => [f._id.toString(), f]));

  let protein = 0;
  let carbs = 0;
  let fat = 0;

  for (const item of items) {
    const food = foodMap.get(item.foodId);
    if (!food) {
      throw new AppError(
        `Referenced food ${item.foodId} not found`,
        404,
        'FOOD_NOT_FOUND',
      );
    }
    const mult = item.grams / food.servingSizeGrams;
    protein += food.nutritionPerServing.protein * mult;
    carbs += food.nutritionPerServing.carbs * mult;
    fat += food.nutritionPerServing.fat * mult;
  }

  const rProtein = round1(protein);
  const rCarbs = round1(carbs);
  const rFat = round1(fat);
  const calories = calculateAtwaterCalories(rProtein, rCarbs, rFat);

  return {
    calories,
    protein: rProtein,
    carbs: rCarbs,
    fat: rFat,
  };
}

export const listMeals = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const filter: Record<string, unknown> = {
      $or: [
        { isTemplate: true },
        ...(req.user ? [{ createdBy: req.user._id }] : []),
      ],
    };

    if (req.query.mealType && req.query.mealType !== 'All') {
      filter.mealType = req.query.mealType;
    }

    const meals = await Meal.find(filter)
      .populate('items.foodId', 'name brand servingSizeGrams nutritionPerServing category')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: meals });
  },
);

export const createMeal = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const { name, mealType, items, isTemplate } = req.body;

    const totalNutrition = await computeMealTotalNutrition(items);

    const meal = await Meal.create({
      name,
      mealType,
      items,
      totalNutrition,
      isTemplate,
      createdBy: req.user._id,
    });

    const populated = await meal.populate(
      'items.foodId',
      'name brand servingSizeGrams nutritionPerServing category',
    );

    res.status(201).json({ success: true, data: populated });
  },
);

export const deleteMeal = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const meal = await Meal.findById(req.params.id);
    if (!meal) {
      throw new AppError('Meal template not found', 404, 'MEAL_NOT_FOUND');
    }

    if (
      meal.createdBy.toString() !== req.user._id.toString() &&
      req.user.role === 'member'
    ) {
      throw new AppError('Not allowed to delete this meal', 403, 'FORBIDDEN');
    }

    await meal.deleteOne();
    res.json({ success: true, message: 'Meal deleted' });
  },
);
