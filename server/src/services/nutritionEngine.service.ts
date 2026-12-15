import mongoose, { type ClientSession } from 'mongoose';
import { MealLog } from '../models/MealLog.js';
import { NutritionRecord } from '../models/NutritionRecord.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import {
  calculateAdherenceScore,
  calculateMacroPercentages,
  round1,
} from '../utils/nutrition.js';

export interface DailyTelemetrySnapshot {
  date: string;
  userId: string;
  record: {
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFat: number;
    targetCaloriesSnapshot: number;
    adherenceScore: number;
    waterIntakeMl: number;
  };
  targets: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  macroPercentages: {
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
  };
  remainingCalories: number;
  isSurplus: boolean;
}

async function runRecalculation(
  userId: string,
  date: string,
  session?: ClientSession,
): Promise<DailyTelemetrySnapshot> {
  const userObjId = new mongoose.Types.ObjectId(userId);
  const user = await User.findById(userObjId)
    .select('dailyTargets')
    .session(session ?? null);

  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const agg = MealLog.aggregate<{
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFat: number;
  }>([
    { $match: { userId: userObjId, date } },
    {
      $group: {
        _id: null,
        totalCalories: { $sum: '$loggedNutrition.calories' },
        totalProtein: { $sum: '$loggedNutrition.protein' },
        totalCarbs: { $sum: '$loggedNutrition.carbs' },
        totalFat: { $sum: '$loggedNutrition.fat' },
      },
    },
  ]);

  if (session) {
    agg.session(session);
  }

  const [totals] = await agg;

  const totalProtein = round1(totals?.totalProtein ?? 0);
  const totalCarbs = round1(totals?.totalCarbs ?? 0);
  const totalFat = round1(totals?.totalFat ?? 0);
  const totalCalories = Math.round(totals?.totalCalories ?? 0);

  const adherenceScore = calculateAdherenceScore(
    {
      calories: totalCalories,
      protein: totalProtein,
      carbs: totalCarbs,
      fat: totalFat,
    },
    user.dailyTargets,
  );

  const updatedRecord = await NutritionRecord.findOneAndUpdate(
    { userId: userObjId, date },
    {
      $set: {
        totalCalories,
        totalProtein,
        totalCarbs,
        totalFat,
        targetCaloriesSnapshot: user.dailyTargets.calories,
        adherenceScore,
      },
      $setOnInsert: {
        waterIntakeMl: 0,
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
      session: session ?? undefined,
    },
  ).lean();

  const macroPercentages = calculateMacroPercentages(
    totalProtein,
    totalCarbs,
    totalFat,
  );
  const remainingCalories = Math.round(
    user.dailyTargets.calories - totalCalories,
  );

  return {
    date,
    userId,
    record: {
      totalCalories,
      totalProtein,
      totalCarbs,
      totalFat,
      targetCaloriesSnapshot:
        updatedRecord?.targetCaloriesSnapshot ?? user.dailyTargets.calories,
      adherenceScore,
      waterIntakeMl: updatedRecord?.waterIntakeMl ?? 0,
    },
    targets: user.dailyTargets,
    macroPercentages,
    remainingCalories,
    isSurplus: totalCalories > user.dailyTargets.calories,
  };
}

/**
 * Atomically recalculates the NutritionRecord for (userId, date).
 * Uses a MongoDB multi-document transaction when running on a replica set,
 * and falls back cleanly to atomic aggregation + upsert on standalone instances.
 */
export async function recalculateDailyNutritionRecord(
  userId: string,
  date: string,
): Promise<DailyTelemetrySnapshot> {
  const session = await mongoose.startSession();
  try {
    let snapshot: DailyTelemetrySnapshot | null = null;
    await session.withTransaction(async () => {
      snapshot = await runRecalculation(userId, date, session);
    });
    if (snapshot) return snapshot;
    return await runRecalculation(userId, date);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    const isStandaloneTxError =
      msg.includes('Transaction numbers are only allowed') ||
      msg.includes('replica set');
    if (isStandaloneTxError) {
      return await runRecalculation(userId, date);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function getDailySummary(
  userId: string,
  date: string,
): Promise<
  DailyTelemetrySnapshot & {
    logs: unknown[];
  }
> {
  const [snapshot, logs] = await Promise.all([
    recalculateDailyNutritionRecord(userId, date),
    MealLog.find({ userId, date })
      .populate('foodId', 'name brand category servingSizeGrams nutritionPerServing healthScore tags')
      .populate('mealId', 'name mealType totalNutrition items')
      .sort({ loggedAt: 1 })
      .lean(),
  ]);

  return {
    ...snapshot,
    logs,
  };
}
