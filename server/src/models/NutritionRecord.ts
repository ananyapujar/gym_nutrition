import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface INutritionRecord extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  date: string; // YYYY-MM-DD
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  targetCaloriesSnapshot: number;
  adherenceScore: number;
  waterIntakeMl: number;
  updatedAt: Date;
}

const nutritionRecordSchema = new Schema<INutritionRecord>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    totalCalories: { type: Number, required: true, default: 0, min: 0 },
    totalProtein: { type: Number, required: true, default: 0, min: 0 },
    totalCarbs: { type: Number, required: true, default: 0, min: 0 },
    totalFat: { type: Number, required: true, default: 0, min: 0 },
    targetCaloriesSnapshot: { type: Number, required: true, min: 0 },
    adherenceScore: { type: Number, required: true, default: 0, min: 0, max: 100 },
    waterIntakeMl: { type: Number, required: true, default: 0, min: 0, max: 20000 },
  },
  {
    collection: 'nutritionRecords',
    timestamps: true,
  },
);

nutritionRecordSchema.index({ userId: 1, date: 1 }, { unique: true });

export const NutritionRecord = mongoose.model<INutritionRecord>(
  'NutritionRecord',
  nutritionRecordSchema,
);
