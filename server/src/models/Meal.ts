import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { MealCategory } from './Food.js';
import { isAtwaterConsistent } from '../utils/nutrition.js';

export interface IMeal extends Document {
  _id: Types.ObjectId;
  name: string;
  mealType: MealCategory;
  items: Array<{
    foodId: Types.ObjectId;
    grams: number;
  }>;
  totalNutrition: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  isTemplate: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const mealSchema = new Schema<IMeal>(
  {
    name: { type: String, required: true, trim: true, maxlength: 140 },
    mealType: {
      type: String,
      enum: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
      required: true,
      index: true,
    },
    items: {
      type: [
        {
          foodId: {
            type: Schema.Types.ObjectId,
            ref: 'Food',
            required: true,
          },
          grams: { type: Number, required: true, min: 1, max: 5000 },
        },
      ],
      validate: {
        validator: (arr: unknown[]) => Array.isArray(arr) && arr.length > 0,
        message: 'Meal must include at least one food item',
      },
    },
    totalNutrition: {
      calories: { type: Number, required: true, min: 0 },
      protein: { type: Number, required: true, min: 0 },
      carbs: { type: Number, required: true, min: 0 },
      fat: { type: Number, required: true, min: 0 },
    },
    isTemplate: { type: Boolean, default: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    collection: 'meals',
    timestamps: true,
  },
);

mealSchema.pre('validate', function (next) {
  const n = this.totalNutrition;
  if (
    n &&
    !isAtwaterConsistent(n.calories, n.protein, n.carbs, n.fat, 2)
  ) {
    return next(
      new Error(
        `Meal "${this.name}" violates Atwater rule: calories=${n.calories}`,
      ),
    );
  }
  next();
});

export const Meal = mongoose.model<IMeal>('Meal', mealSchema);
