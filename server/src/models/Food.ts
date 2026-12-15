import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { isAtwaterConsistent } from '../utils/nutrition.js';

export type MealCategory = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface IFood extends Document {
  _id: Types.ObjectId;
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
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const foodSchema = new Schema<IFood>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120, index: true },
    brand: { type: String, default: 'Whole Food', trim: true, maxlength: 80 },
    category: {
      type: String,
      enum: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
      required: true,
      index: true,
    },
    servingSizeGrams: { type: Number, required: true, min: 1, max: 2000 },
    nutritionPerServing: {
      calories: { type: Number, required: true, min: 0, max: 5000 },
      protein: { type: Number, required: true, min: 0, max: 500 },
      carbs: { type: Number, required: true, min: 0, max: 500 },
      fat: { type: Number, required: true, min: 0, max: 500 },
      fiber: { type: Number, required: true, min: 0, max: 200, default: 0 },
    },
    healthScore: { type: Number, required: true, min: 1, max: 100 },
    tags: { type: [String], default: [], index: true },
    imageUrl: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  {
    collection: 'foods',
    timestamps: true,
  },
);

foodSchema.index({ name: 'text', brand: 'text', tags: 'text' });

foodSchema.pre('validate', function (next) {
  const n = this.nutritionPerServing;
  if (
    n &&
    !isAtwaterConsistent(n.calories, n.protein, n.carbs, n.fat, 2)
  ) {
    return next(
      new Error(
        `Food "${this.name}" violates Atwater rule: calories=${n.calories} vs computed=${n.protein * 4 + n.carbs * 4 + n.fat * 9}`,
      ),
    );
  }
  next();
});

export const Food = mongoose.model<IFood>('Food', foodSchema);
