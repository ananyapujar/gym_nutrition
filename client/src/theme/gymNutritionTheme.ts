import type { FitnessGoal, MealCategory } from '../types';

/**
 * Eat To Train — Pearl White Gym & Nutrition Theme Tokens
 */
export const gymNutritionTheme = {
  name: 'Eat To Train — Pearl Biometric Gym & Nutrition',
  surfaces: {
    canvas: '#F8F9FA',
    panel: 'rgba(255, 255, 255, 0.78)',
    panelElevated: 'rgba(255, 255, 255, 0.92)',
    border: 'rgba(15, 23, 42, 0.08)',
  },
  accents: {
    calories: {
      hex: '#84CC16',
      brightHex: '#A3E635',
      textClass: 'text-lime-700',
      badgeClass: 'bg-lime-100 text-lime-800 border-lime-300',
    },
    protein: {
      hex: '#06B6D4',
      strokeHex: '#0891B2',
      textClass: 'text-cyan-700',
      badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    },
    carbs: {
      hex: '#9333EA',
      strokeHex: '#7C3AED',
      textClass: 'text-purple-700',
      badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    },
    fat: {
      hex: '#F59E0B',
      strokeHex: '#D97706',
      textClass: 'text-amber-600',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    surplus: {
      hex: '#E11D48',
      textClass: 'text-rose-600',
      badgeClass: 'bg-rose-50 text-rose-600 border-rose-200',
    },
  },
  mealCategories: {
    Breakfast: {
      label: 'Morning Fuel',
      gradient: 'from-lime-100/90 via-emerald-50/70 to-white',
      accentText: 'text-lime-800',
      pillClass: 'bg-lime-100 text-lime-800 border-lime-300',
    },
    Lunch: {
      label: 'Midday Power',
      gradient: 'from-cyan-100/90 via-sky-50/70 to-white',
      accentText: 'text-cyan-800',
      pillClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    },
    Dinner: {
      label: 'Recovery Plate',
      gradient: 'from-purple-100/80 via-indigo-50/70 to-white',
      accentText: 'text-purple-800',
      pillClass: 'bg-purple-50 text-purple-700 border-purple-200',
    },
    Snack: {
      label: 'Peri-Workout',
      gradient: 'from-amber-100/85 via-orange-50/60 to-white',
      accentText: 'text-amber-800',
      pillClass: 'bg-amber-50 text-amber-700 border-amber-200',
    },
  } satisfies Record<
    MealCategory,
    {
      label: string;
      gradient: string;
      accentText: string;
      pillClass: string;
    }
  >,
  goals: {
    cut: {
      label: 'Fat Loss / Shred',
      badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    },
    maintain: {
      label: 'Body Recomp',
      badgeClass: 'bg-lime-100 text-lime-800 border-lime-300',
    },
    bulk: {
      label: 'Lean Hypertrophy',
      badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    },
  } satisfies Record<FitnessGoal, { label: string; badgeClass: string }>,
} as const;
