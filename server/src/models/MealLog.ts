import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { MealCategory } from './Food.js';
import {
  isAtwaterConsistent,
  isDateAfterToday,
  isTimestampBeyondToday,
} from '../utils/nutrition.js';

export interface IMealLog extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  date: string; // YYYY-MM-DD
  mealType: MealCategory;
  foodId?: Types.ObjectId | null;
  mealId?: Types.ObjectId | null;
  quantityMultiplier: number;
  loggedNutrition: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  loggedAt: Date;
}

const mealLogSchema = new Schema<IMealLog>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    mealType: {
      type: String,
      enum: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
      required: true,
    },
    foodId: {
      type: Schema.Types.ObjectId,
      ref: 'Food',
      default: null,
    },
    mealId: {
      type: Schema.Types.ObjectId,
      ref: 'Meal',
      default: null,
    },
    quantityMultiplier: {
      type: Number,
      required: true,
      min: 0.05,
      max: 50,
    },
    loggedNutrition: {
      calories: { type: Number, required: true, min: 0 },
      protein: { type: Number, required: true, min: 0 },
      carbs: { type: Number, required: true, min: 0 },
      fat: { type: Number, required: true, min: 0 },
    },
    loggedAt: { type: Date, default: Date.now },
  },
  {
    collection: 'mealLogs',
    timestamps: false,
  },
);

mealLogSchema.index({ userId: 1, date: 1, mealType: 1 });

mealLogSchema.pre('validate', function (next) {
  if (!this.foodId && !this.mealId) {
    return next(new Error('MealLog must reference either a foodId or a mealId'));
  }
  if (this.date && isDateAfterToday(this.date)) {
    return next(new Error('Cannot log meals for future dates beyond today'));
  }
  if (this.loggedAt && isTimestampBeyondToday(this.loggedAt)) {
    return next(new Error('loggedAt cannot be in the future beyond today'));
  }
  const n = this.loggedNutrition;
  if (
    n &&
    !isAtwaterConsistent(n.calories, n.protein, n.carbs, n.fat, 2)
  ) {
    return next(
      new Error(
        `MealLog nutrition violates Atwater consistency: calories=${n.calories}`,
      ),
    );
  }
  next();
});

export const MealLog = mongoose.model<IMealLog>('MealLog', mealLogSchema);
