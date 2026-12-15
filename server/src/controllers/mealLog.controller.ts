import type { Response } from 'express';
import { DietPlan } from '../models/DietPlan.js';
import { Food } from '../models/Food.js';
import { Meal } from '../models/Meal.js';
import { MealLog } from '../models/MealLog.js';
import { NutritionRecord } from '../models/NutritionRecord.js';
import { User } from '../models/User.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  calculateAtwaterCalories,
  getTodayDateString,
  isDateAfterToday,
  round1,
} from '../utils/nutrition.js';
import {
  getDailySummary,
  recalculateDailyNutritionRecord,
} from '../services/nutritionEngine.service.js';
import { emitNutritionUpdated } from '../socket/socketManager.js';

function scaleMacros(
  base: { protein: number; carbs: number; fat: number },
  multiplier: number,
) {
  const protein = round1(base.protein * multiplier);
  const carbs = round1(base.carbs * multiplier);
  const fat = round1(base.fat * multiplier);
  const calories = calculateAtwaterCalories(protein, carbs, fat);
  return { calories, protein, carbs, fat };
}

async function resolveTargetUserId(
  req: AuthenticatedRequest,
  requestedUserId?: string,
): Promise<{ userId: string; trainerId: string | null }> {
  if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
  if (!requestedUserId || requestedUserId === req.user._id.toString()) {
    return {
      userId: req.user._id.toString(),
      trainerId: req.user.assignedTrainerId
        ? req.user.assignedTrainerId.toString()
        : null,
    };
  }

  if (req.user.role === 'member') {
    throw new AppError('Cannot access another user logs', 403, 'FORBIDDEN');
  }

  const target = await User.findById(requestedUserId).select(
    '_id assignedTrainerId',
  );
  if (!target) {
    throw new AppError('Member not found', 404, 'USER_NOT_FOUND');
  }

  if (
    req.user.role === 'trainer' &&
    target.assignedTrainerId?.toString() !== req.user._id.toString()
  ) {
    throw new AppError(
      'Member is not assigned to you',
      403,
      'FORBIDDEN',
    );
  }

  return {
    userId: target._id.toString(),
    trainerId: target.assignedTrainerId
      ? target.assignedTrainerId.toString()
      : null,
  };
}

export const getDailyLogsAndSummary = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const date =
      (req.query.date as string | undefined) || getTodayDateString();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new AppError('Invalid date format (YYYY-MM-DD)', 400, 'BAD_DATE');
    }
    if (isDateAfterToday(date)) {
      throw new AppError(
        'Cannot inspect future dates beyond today',
        400,
        'FUTURE_DATE',
      );
    }

    const { userId } = await resolveTargetUserId(
      req,
      req.query.memberId as string | undefined,
    );
    const summary = await getDailySummary(userId, date);

    res.json({ success: true, data: summary });
  },
);

export const createMealLog = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const { date, mealType, foodId, mealId, quantityMultiplier, grams } =
      req.body;

    let resolvedMultiplier = quantityMultiplier as number | undefined;
    let loggedNutrition;

    if (foodId) {
      const food = await Food.findById(foodId).lean();
      if (!food) {
        throw new AppError('Food item not found', 404, 'FOOD_NOT_FOUND');
      }
      if (grams !== undefined) {
        resolvedMultiplier = Number(grams) / food.servingSizeGrams;
      }
      if (!resolvedMultiplier || resolvedMultiplier <= 0) {
        throw new AppError(
          'Quantity multiplier must be positive',
          400,
          'INVALID_QUANTITY',
        );
      }
      resolvedMultiplier = Math.round(resolvedMultiplier * 1000) / 1000;
      loggedNutrition = scaleMacros(
        food.nutritionPerServing,
        resolvedMultiplier,
      );
    } else if (mealId) {
      const meal = await Meal.findById(mealId).lean();
      if (!meal) {
        throw new AppError('Composite meal not found', 404, 'MEAL_NOT_FOUND');
      }
      if (!resolvedMultiplier || resolvedMultiplier <= 0) {
        resolvedMultiplier = 1;
      }
      loggedNutrition = scaleMacros(meal.totalNutrition, resolvedMultiplier);
    } else {
      throw new AppError(
        'Either foodId or mealId is required',
        400,
        'MISSING_REFERENCE',
      );
    }

    const created = await MealLog.create({
      userId: req.user._id,
      date,
      mealType,
      foodId: foodId || null,
      mealId: mealId || null,
      quantityMultiplier: resolvedMultiplier,
      loggedNutrition,
      loggedAt: new Date(),
    });

    const summary = await getDailySummary(req.user._id.toString(), date);
    const trainerId = req.user.assignedTrainerId
      ? req.user.assignedTrainerId.toString()
      : null;

    emitNutritionUpdated(req.user._id.toString(), trainerId, summary);

    res.status(201).json({
      success: true,
      data: {
        log: created,
        summary,
      },
    });
  },
);

export const updateMealLog = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const log = await MealLog.findById(req.params.id);
    if (!log) {
      throw new AppError('Meal log not found', 404, 'LOG_NOT_FOUND');
    }

    if (log.userId.toString() !== req.user._id.toString()) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const { mealType, quantityMultiplier, grams } = req.body;
    if (mealType) log.mealType = mealType;

    let newMult = quantityMultiplier as number | undefined;
    if (log.foodId) {
      const food = await Food.findById(log.foodId).lean();
      if (!food) {
        throw new AppError('Referenced food no longer exists', 404, 'FOOD_NOT_FOUND');
      }
      if (grams !== undefined) {
        newMult = Number(grams) / food.servingSizeGrams;
      }
      if (newMult !== undefined) {
        log.quantityMultiplier = Math.round(newMult * 1000) / 1000;
        log.loggedNutrition = scaleMacros(
          food.nutritionPerServing,
          log.quantityMultiplier,
        );
      }
    } else if (log.mealId && newMult !== undefined) {
      const meal = await Meal.findById(log.mealId).lean();
      if (!meal) {
        throw new AppError('Referenced meal no longer exists', 404, 'MEAL_NOT_FOUND');
      }
      log.quantityMultiplier = Math.round(newMult * 1000) / 1000;
      log.loggedNutrition = scaleMacros(
        meal.totalNutrition,
        log.quantityMultiplier,
      );
    }

    await log.save();

    const summary = await getDailySummary(req.user._id.toString(), log.date);
    const trainerId = req.user.assignedTrainerId
      ? req.user.assignedTrainerId.toString()
      : null;
    emitNutritionUpdated(req.user._id.toString(), trainerId, summary);

    res.json({
      success: true,
      data: {
        log,
        summary,
      },
    });
  },
);

export const deleteMealLog = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const log = await MealLog.findById(req.params.id);
    if (!log) {
      throw new AppError('Meal log not found', 404, 'LOG_NOT_FOUND');
    }

    if (log.userId.toString() !== req.user._id.toString()) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const logDate = log.date;
    await log.deleteOne();

    const summary = await getDailySummary(req.user._id.toString(), logDate);
    const trainerId = req.user.assignedTrainerId
      ? req.user.assignedTrainerId.toString()
      : null;
    emitNutritionUpdated(req.user._id.toString(), trainerId, summary);

    res.json({
      success: true,
      data: { summary },
    });
  },
);

export const logDietPlanMeal = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const { date, mealType, dietPlanId } = req.body;

    const plan = await DietPlan.findById(dietPlanId).lean();
    if (!plan) {
      throw new AppError('Diet plan not found', 404, 'PLAN_NOT_FOUND');
    }

    if (plan.memberId.toString() !== req.user._id.toString()) {
      throw new AppError(
        'This diet plan is not assigned to your account',
        403,
        'FORBIDDEN',
      );
    }

    const slot = plan.scheduledMeals.find((m) => m.mealType === mealType);
    if (!slot || slot.recommendedFoods.length === 0) {
      throw new AppError(
        `No recommended foods scheduled for ${mealType} in this plan`,
        400,
        'EMPTY_PLAN_SLOT',
      );
    }

    const foodIds = slot.recommendedFoods.map((rf) => rf.foodId);
    const foods = await Food.find({ _id: { $in: foodIds } }).lean();
    const foodMap = new Map(foods.map((f) => [f._id.toString(), f]));

    const docsToInsert = [];
    for (const rf of slot.recommendedFoods) {
      const food = foodMap.get(rf.foodId.toString());
      if (!food) continue;
      const loggedNutrition = scaleMacros(food.nutritionPerServing, rf.quantity);
      docsToInsert.push({
        userId: req.user._id,
        date,
        mealType,
        foodId: food._id,
        mealId: null,
        quantityMultiplier: rf.quantity,
        loggedNutrition,
        loggedAt: new Date(),
      });
    }

    if (docsToInsert.length === 0) {
      throw new AppError(
        'None of the foods in this plan slot exist anymore',
        400,
        'NO_VALID_FOODS',
      );
    }

    await MealLog.insertMany(docsToInsert);

    const summary = await getDailySummary(req.user._id.toString(), date);
    const trainerId = req.user.assignedTrainerId
      ? req.user.assignedTrainerId.toString()
      : null;
    emitNutritionUpdated(req.user._id.toString(), trainerId, summary);

    res.status(201).json({
      success: true,
      data: {
        insertedCount: docsToInsert.length,
        summary,
      },
    });
  },
);

export const updateWaterIntake = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const { date, waterIntakeMl } = req.body;

    await NutritionRecord.findOneAndUpdate(
      { userId: req.user._id, date },
      {
        $set: { waterIntakeMl },
        $setOnInsert: {
          totalCalories: 0,
          totalProtein: 0,
          totalCarbs: 0,
          totalFat: 0,
          targetCaloriesSnapshot: req.user.dailyTargets.calories,
          adherenceScore: 0,
        },
      },
      { upsert: true, new: true },
    );

    const snapshot = await recalculateDailyNutritionRecord(
      req.user._id.toString(),
      date,
    );
    const summary = await getDailySummary(req.user._id.toString(), date);
    const trainerId = req.user.assignedTrainerId
      ? req.user.assignedTrainerId.toString()
      : null;
    emitNutritionUpdated(req.user._id.toString(), trainerId, summary);

    res.json({
      success: true,
      data: snapshot,
    });
  },
);
