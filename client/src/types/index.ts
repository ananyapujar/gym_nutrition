export type UserRole = 'member' | 'trainer' | 'admin';
export type Gender = 'male' | 'female' | 'other';
export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'athlete';
export type FitnessGoal = 'cut' | 'maintain' | 'bulk';
export type MealCategory = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface Biometrics {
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

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  assignedTrainerId?: string | null;
  biometrics: Biometrics;
  dailyTargets: DailyTargets;
  createdAt: string;
}

export interface TrainerSummary {
  _id: string;
  name: string;
  email: string;
  online?: boolean;
}

export interface FoodItem {
  _id: string;
  name: string;
  brand: string;
  category: MealCategory;
  servingSizeGrams: number;
  nutritionPerServing: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  healthScore: number;
  tags: string[];
  imageUrl?: string;
  createdBy: string;
}

export interface CompositeMeal {
  _id: string;
  name: string;
  mealType: MealCategory;
  items: Array<{
    foodId: FoodItem | string;
    grams: number;
  }>;
  totalNutrition: DailyTargets;
  isTemplate: boolean;
  createdBy: string;
}

export interface MealLogEntry {
  _id: string;
  userId: string;
  date: string;
  mealType: MealCategory;
  foodId?: FoodItem | null;
  mealId?: CompositeMeal | null;
  quantityMultiplier: number;
  loggedNutrition: DailyTargets;
  loggedAt: string;
}

export interface DailyTelemetrySummary {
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
  targets: DailyTargets;
  macroPercentages: {
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
  };
  remainingCalories: number;
  isSurplus: boolean;
  logs: MealLogEntry[];
}

export interface DietPlanFeedback {
  _id?: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  createdAt: string;
}

export interface ChatMessage {
  _id: string;
  trainerId: string;
  memberId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  createdAt: string;
}

export interface DietPlan {
  _id: string;
  title: string;
  memberId: User | string;
  trainerId: { _id: string; name: string; email: string } | string;
  goalType: FitnessGoal;
  targetCalories: number;
  macroSplit: {
    proteinPct: number;
    carbsPct: number;
    fatPct: number;
  };
  scheduledMeals: Array<{
    mealType: MealCategory;
    recommendedFoods: Array<{
      foodId: FoodItem;
      quantity: number;
    }>;
  }>;
  status: 'active' | 'archived';
  notes: string;
  feedbackMessages: DietPlanFeedback[];
  updatedAt: string;
}

export interface TrainerMemberMonitor {
  _id: string;
  name: string;
  email: string;
  biometrics: Biometrics;
  dailyTargets: DailyTargets;
  bmr?: number;
  tdee?: number;
  weeklyAvgAdherence?: number;
  activePlanTitle?: string | null;
  online: boolean;
  todayTelemetry: {
    date: string;
    totalCalories: number;
    totalProtein: number;
    totalCarbs: number;
    totalFat: number;
    adherenceScore: number;
    waterIntakeMl: number;
  };
}

export interface AnalyticsReport {
  days: number;
  memberId: string;
  startDate: string;
  endDate: string;
  series: Array<{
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
  }>;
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
