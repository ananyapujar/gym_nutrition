import mongoose from 'mongoose';
import { NutritionRecord } from '../models/NutritionRecord.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import {
  calculateMacroPercentages,
  formatDateYYYYMMDD,
} from '../utils/nutrition.js';

export interface DailySeriesPoint {
  date: string;
  label: string;
  actualCalories: number;
  targetCalories: number;
  protein: number;
  carbs: number;
  fat: number;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  adherenceScore: number;
  waterIntakeMl: number;
}

export interface AnalyticsReport {
  days: number;
  memberId: string;
  startDate: string;
  endDate: string;
  series: DailySeriesPoint[];
  summary: {
    loggedDays: number;
    avgCalories: number;
    avgTargetCalories: number;
    avgProtein: number;
    avgCarbs: number;
    avgFat: number;
    avgAdherenceScore: number;
    currentStreakDays: number;
    longestStreakDays: number;
    macroPercentages: {
      proteinPct: number;
      carbsPct: number;
      fatPct: number;
    };
  };
}

export async function generateAnalyticsReport(
  userId: string,
  days: number,
): Promise<AnalyticsReport> {
  const userObjId = new mongoose.Types.ObjectId(userId);
  const user = await User.findById(userObjId).select('dailyTargets').lean();
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  const today = new Date();
  const dateStrings: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dateStrings.push(formatDateYYYYMMDD(d));
  }

  const startDate = dateStrings[0];
  const endDate = dateStrings[dateStrings.length - 1];

  const records = await NutritionRecord.find({
    userId: userObjId,
    date: { $gte: startDate, $lte: endDate },
  })
    .sort({ date: 1 })
    .lean();

  const recordMap = new Map(records.map((r) => [r.date, r]));

  const series: DailySeriesPoint[] = dateStrings.map((dateStr) => {
    const rec = recordMap.get(dateStr);
    const protein = rec?.totalProtein ?? 0;
    const carbs = rec?.totalCarbs ?? 0;
    const fat = rec?.totalFat ?? 0;
    const actualCalories = rec?.totalCalories ?? 0;
    const targetCalories =
      rec?.targetCaloriesSnapshot ?? user.dailyTargets.calories;
    const pct = calculateMacroPercentages(protein, carbs, fat);

    return {
      date: dateStr,
      label: dateStr.slice(5), // MM-DD
      actualCalories,
      targetCalories,
      protein,
      carbs,
      fat,
      proteinPct: pct.proteinPct,
      carbsPct: pct.carbsPct,
      fatPct: pct.fatPct,
      adherenceScore: rec?.adherenceScore ?? 0,
      waterIntakeMl: rec?.waterIntakeMl ?? 0,
    };
  });

  const activeDays = series.filter((s) => s.actualCalories > 0);
  const loggedCount = activeDays.length;

  const totalCal = activeDays.reduce((a, b) => a + b.actualCalories, 0);
  const totalTarget = activeDays.reduce((a, b) => a + b.targetCalories, 0);
  const totalPro = activeDays.reduce((a, b) => a + b.protein, 0);
  const totalCarbs = activeDays.reduce((a, b) => a + b.carbs, 0);
  const totalFat = activeDays.reduce((a, b) => a + b.fat, 0);
  const totalAdherence = activeDays.reduce((a, b) => a + b.adherenceScore, 0);

  // Consistency streaks: consecutive days with adherenceScore >= 70
  let currentStreakDays = 0;
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i].adherenceScore >= 70) {
      currentStreakDays += 1;
    } else if (i === series.length - 1 && series[i].actualCalories === 0) {
      // Allow today not yet logged to preserve yesterday's active streak
      continue;
    } else {
      break;
    }
  }

  let longestStreakDays = 0;
  let running = 0;
  for (const pt of series) {
    if (pt.adherenceScore >= 70) {
      running += 1;
      if (running > longestStreakDays) longestStreakDays = running;
    } else {
      running = 0;
    }
  }

  const macroPercentages = calculateMacroPercentages(
    totalPro,
    totalCarbs,
    totalFat,
  );

  return {
    days,
    memberId: userId,
    startDate,
    endDate,
    series,
    summary: {
      loggedDays: loggedCount,
      avgCalories: loggedCount ? Math.round(totalCal / loggedCount) : 0,
      avgTargetCalories: loggedCount
        ? Math.round(totalTarget / loggedCount)
        : user.dailyTargets.calories,
      avgProtein: loggedCount ? Math.round(totalPro / loggedCount) : 0,
      avgCarbs: loggedCount ? Math.round(totalCarbs / loggedCount) : 0,
      avgFat: loggedCount ? Math.round(totalFat / loggedCount) : 0,
      avgAdherenceScore: loggedCount
        ? Math.round(totalAdherence / loggedCount)
        : 0,
      currentStreakDays,
      longestStreakDays,
      macroPercentages,
    },
  };
}

export function analyticsToCsv(report: AnalyticsReport): string {
  const header = [
    'Date',
    'ActualCalories',
    'TargetCalories',
    'Protein_g',
    'Carbs_g',
    'Fat_g',
    'ProteinPct',
    'CarbsPct',
    'FatPct',
    'AdherenceScore',
    'WaterIntakeMl',
  ].join(',');

  const rows = report.series.map((s) =>
    [
      s.date,
      s.actualCalories,
      s.targetCalories,
      s.protein,
      s.carbs,
      s.fat,
      s.proteinPct,
      s.carbsPct,
      s.fatPct,
      s.adherenceScore,
      s.waterIntakeMl,
    ].join(','),
  );

  return [header, ...rows].join('\n');
}
