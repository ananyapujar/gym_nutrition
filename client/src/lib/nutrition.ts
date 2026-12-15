import type { Biometrics, DailyTargets } from '../types';

export const ACTIVITY_MULTIPLIERS: Record<Biometrics['activityLevel'], number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

export const WORKOUT_HYDRATION_BONUS_ML: Record<
  Biometrics['activityLevel'],
  number
> = {
  sedentary: 0,
  light: 250,
  moderate: 500,
  active: 650,
  athlete: 900,
};

export function calculateAtwaterCalories(
  protein: number,
  carbs: number,
  fat: number,
): number {
  return Math.round(protein * 4 + carbs * 4 + fat * 9);
}

export function isAtwaterConsistent(
  calories: number,
  protein: number,
  carbs: number,
  fat: number,
  tolerance = 2,
): boolean {
  return Math.abs(calories - (protein * 4 + carbs * 4 + fat * 9)) <= tolerance;
}

export function calculateWaterTargetMl(
  weightKg: number,
  activityLevel: Biometrics['activityLevel'] = 'moderate',
): number {
  const base = weightKg * 35 + WORKOUT_HYDRATION_BONUS_ML[activityLevel];
  return Math.max(1500, Math.round(base / 50) * 50);
}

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

export function calculateMifflinStJeorTargets(bio: Biometrics): {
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
  let rawTarget = tdee;
  let proteinPerKg = 1.8;
  let fatPerKg = 0.85;

  if (bio.fitnessGoal === 'cut') {
    rawTarget = Math.max(minSafeCalories, Math.round(tdee * 0.8));
    proteinPerKg = 2.2;
    fatPerKg = 0.75;
  } else if (bio.fitnessGoal === 'bulk') {
    rawTarget = Math.round(tdee * 1.12);
    proteinPerKg = 2.0;
    fatPerKg = 0.9;
  }

  const maxProteinG = Math.floor((rawTarget * 0.42) / 4);
  const minProteinG = Math.round(bio.weightKg * 1.4);
  const protein = Math.max(
    minProteinG,
    Math.min(maxProteinG, Math.round(bio.weightKg * proteinPerKg)),
  );

  const minFatG = Math.round((rawTarget * 0.2) / 9);
  const maxFatG = Math.round((rawTarget * 0.35) / 9);
  const fat = Math.max(
    minFatG,
    Math.min(maxFatG, Math.round(bio.weightKg * fatPerKg)),
  );

  const carbs = Math.round(
    Math.max(120, rawTarget - protein * 4 - fat * 9) / 4,
  );
  const calories = calculateAtwaterCalories(protein, carbs, fat);

  return { bmr, tdee, dailyTargets: { calories, protein, carbs, fat } };
}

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

  const floored = raw.map((r) => ({
    key: r.key,
    val: Math.floor(r.exact),
    rem: r.exact - Math.floor(r.exact),
  }));

  let remainder = 100 - floored.reduce((acc, r) => acc + r.val, 0);
  const sorted = [...floored].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < sorted.length && remainder > 0; i++) {
    sorted[i].val += 1;
    remainder -= 1;
  }

  const out = { proteinPct: 0, carbsPct: 0, fatPct: 0 };
  for (const item of floored) {
    out[item.key] = item.val;
  }
  return out;
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}
