export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'athlete';

export type FitnessGoal = 'cut' | 'maintain' | 'bulk';
export type Gender = 'male' | 'female' | 'other';

export interface BiometricsInput {
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  fitnessGoal: FitnessGoal;
}

export interface DailyTargets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

export const WORKOUT_HYDRATION_BONUS_ML: Record<ActivityLevel, number> = {
  sedentary: 0,
  light: 250,
  moderate: 500,
  active: 650,
  athlete: 900,
};

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Atwater calculation: (Protein * 4) + (Carbs * 4) + (Fat * 9)
 */
export function calculateAtwaterCalories(
  protein: number,
  carbs: number,
  fat: number,
): number {
  return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

/**
 * Validates that declared calories align with Atwater formula within +-2 kcal tolerance.
 */
export function isAtwaterConsistent(
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  tolerance = 2,
): boolean {
  const expected = protein * 4 + carbs * 4 + fat * 9;
  return Math.abs(calories - expected) <= tolerance;
}

/**
 * Computes personalized daily hydration target (ml) based on body weight (35ml/kg) + training output.
 */
export function calculateWaterTargetMl(
  weightKg: number,
  activityLevel: ActivityLevel = 'moderate',
): number {
  const base = weightKg * 35 + WORKOUT_HYDRATION_BONUS_ML[activityLevel];
  return Math.max(1500, Math.round(base / 50) * 50);
}

/**
 * Computes BMR (Mifflin-St Jeor), TDEE, and sports-nutrition body-weight-anchored macro targets.
 * - Protein anchored to g/kg body weight (2.2 cut, 1.8 maintain, 2.0 bulk)
 * - Fat anchored to hormonal health floor (0.75-0.9 g/kg, clamped 20%-35% kcal)
 * - Carbs fill remaining training energy budget
 */
export function calculateMifflinStJeorTargets(bio: BiometricsInput): {
  bmr: number;
  tdee: number;
  dailyTargets: DailyTargets;
} {
  const genderOffset =
    bio.gender === 'male' ? 5 : bio.gender === 'female' ? -161 : -78;

  const bmr = Math.round(
    10 * bio.weightKg + 6.25 * bio.heightCm - 5 * bio.age + genderOffset,
  );
  const tdee = Math.round(bmr * ACTIVITY_MULTIPLIERS[bio.activityLevel]);

  const minSafeCalories = bio.gender === 'male' ? 1500 : 1200;
  let rawTargetCalories = tdee;
  let proteinPerKg = 1.8;
  let fatPerKg = 0.85;

  if (bio.fitnessGoal === 'cut') {
    // Sustainable ~20% caloric deficit with safe minimum floor
    rawTargetCalories = Math.max(minSafeCalories, Math.round(tdee * 0.8));
    proteinPerKg = 2.2;
    fatPerKg = 0.75;
  } else if (bio.fitnessGoal === 'bulk') {
    // Lean hypertrophy ~12% surplus
    rawTargetCalories = Math.round(tdee * 1.12);
    proteinPerKg = 2.0;
    fatPerKg = 0.9;
  }

  // Ensure protein stays within realistic caloric bounds (max 42% of energy)
  const maxProteinG = Math.floor((rawTargetCalories * 0.42) / 4);
  const minProteinG = Math.round(bio.weightKg * 1.4);
  const protein = Math.max(
    minProteinG,
    Math.min(maxProteinG, Math.round(bio.weightKg * proteinPerKg)),
  );

  // Ensure fat stays within 20%-35% of energy for endocrine & joint health
  const minFatG = Math.round((rawTargetCalories * 0.2) / 9);
  const maxFatG = Math.round((rawTargetCalories * 0.35) / 9);
  const fat = Math.max(
    minFatG,
    Math.min(maxFatG, Math.round(bio.weightKg * fatPerKg)),
  );

  const remainingForCarbs = Math.max(
    120,
    rawTargetCalories - protein * 4 - fat * 9,
  );
  const carbs = Math.round(remainingForCarbs / 4);
  const calories = calculateAtwaterCalories(protein, carbs, fat);

  return {
    bmr,
    tdee,
    dailyTargets: {
      calories,
      protein,
      carbs,
      fat,
    },
  };
}

/**
 * Converts a Trainer's DietPlan targetCalories + macroSplit into exact Atwater-consistent DailyTargets.
 */
export function calculateTargetsFromPlanSplit(
  targetCalories: number,
  macroSplit: { proteinPct: number; carbsPct: number; fatPct: number },
): DailyTargets {
  const protein = Math.round((targetCalories * (macroSplit.proteinPct / 100)) / 4);
  const fat = Math.round((targetCalories * (macroSplit.fatPct / 100)) / 9);
  const remaining = Math.max(0, targetCalories - protein * 4 - fat * 9);
  const carbs = Math.round(remaining / 4);
  const calories = calculateAtwaterCalories(protein, carbs, fat);

  return { calories, protein, carbs, fat };
}

/**
 * Largest-remainder (Hamilton) method so integer macro percentages ALWAYS sum to 100%
 * whenever at least one macro > 0.
 */
export function calculateMacroPercentages(
  proteinG: number,
  carbsG: number,
  fatG: number,
): { proteinPct: number; carbsPct: number; fatPct: number } {
  const pKcal = Math.max(0, proteinG) * 4;
  const cKcal = Math.max(0, carbsG) * 4;
  const fKcal = Math.max(0, fatG) * 9;
  const total = pKcal + cKcal + fKcal;

  if (total <= 0) {
    return { proteinPct: 0, carbsPct: 0, fatPct: 0 };
  }

  const raw = [
    { key: 'proteinPct' as const, exact: (pKcal / total) * 100 },
    { key: 'carbsPct' as const, exact: (cKcal / total) * 100 },
    { key: 'fatPct' as const, exact: (fKcal / total) * 100 },
  ];

  const floored = raw.map((item) => ({
    key: item.key,
    val: Math.floor(item.exact),
    rem: item.exact - Math.floor(item.exact),
  }));

  let remainder = 100 - floored.reduce((acc, item) => acc + item.val, 0);
  const sortedByRem = [...floored].sort((a, b) => b.rem - a.rem);

  for (let i = 0; i < sortedByRem.length && remainder > 0; i++) {
    sortedByRem[i].val += 1;
    remainder -= 1;
  }

  const result = { proteinPct: 0, carbsPct: 0, fatPct: 0 };
  for (const item of floored) {
    result[item.key] = item.val;
  }
  return result;
}

/**
 * Calculates adherence score (0-100) comparing consumed totals against target calories and macros.
 * Grants full credit within a +-5% caloric precision band and prioritizes protein attainment.
 */
export function calculateAdherenceScore(
  consumed: DailyTargets,
  targets: DailyTargets,
): number {
  if (consumed.calories <= 0) {
    return 0;
  }

  const calTarget = Math.max(1, targets.calories);
  const proTarget = Math.max(1, targets.protein);
  const carbTarget = Math.max(1, targets.carbs);
  const fatTarget = Math.max(1, targets.fat);

  const rawCalDiff = Math.abs(consumed.calories - calTarget) / calTarget;
  const effectiveCalDiff = Math.max(0, rawCalDiff - 0.05);
  const calScore = Math.max(0, 1 - effectiveCalDiff / 0.95);

  const proDiffRatio = Math.abs(consumed.protein - proTarget) / proTarget;
  const carbDiffRatio = Math.abs(consumed.carbs - carbTarget) / carbTarget;
  const fatDiffRatio = Math.abs(consumed.fat - fatTarget) / fatTarget;

  const macroScore = Math.max(
    0,
    1 - (proDiffRatio * 0.5 + carbDiffRatio * 0.3 + fatDiffRatio * 0.2),
  );

  const combined = calScore * 0.55 + macroScore * 0.45;
  return Math.max(0, Math.min(100, Math.round(combined * 100)));
}

/**
 * Formats a Date into YYYY-MM-DD using local calendar date.
 */
export function formatDateYYYYMMDD(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateString(): string {
  return formatDateYYYYMMDD(new Date());
}

/**
 * Ensures date string YYYY-MM-DD is not in the future beyond current day.
 */
export function isDateAfterToday(dateStr: string): boolean {
  return dateStr > getTodayDateString();
}

/**
 * Ensures timestamp is not beyond the end of the current local day.
 */
export function isTimestampBeyondToday(date: Date): boolean {
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  return date.getTime() > endOfToday.getTime();
}
