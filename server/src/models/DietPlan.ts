import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { MealCategory } from './Food.js';
import type { FitnessGoal } from '../utils/nutrition.js';

export interface IDietPlanFeedback {
  _id?: Types.ObjectId;
  senderId: Types.ObjectId;
  senderName: string;
  senderRole: 'member' | 'trainer' | 'admin';
  message: string;
  createdAt: Date;
}

export interface IDietPlan extends Document {
  _id: Types.ObjectId;
  title: string;
  memberId: Types.ObjectId;
  trainerId: Types.ObjectId;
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
      foodId: Types.ObjectId;
      quantity: number;
    }>;
  }>;
  status: 'active' | 'archived';
  notes: string;
  feedbackMessages: IDietPlanFeedback[];
  updatedAt: Date;
  createdAt: Date;
}

const dietPlanSchema = new Schema<IDietPlan>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    memberId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    trainerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    goalType: {
      type: String,
      enum: ['cut', 'maintain', 'bulk'],
      required: true,
    },
    targetCalories: { type: Number, required: true, min: 800, max: 10000 },
    macroSplit: {
      proteinPct: { type: Number, required: true, min: 5, max: 80 },
      carbsPct: { type: Number, required: true, min: 0, max: 85 },
      fatPct: { type: Number, required: true, min: 5, max: 80 },
    },
    scheduledMeals: [
      {
        mealType: {
          type: String,
          enum: ['Breakfast', 'Lunch', 'Dinner', 'Snack'],
          required: true,
        },
        recommendedFoods: [
          {
            foodId: {
              type: Schema.Types.ObjectId,
              ref: 'Food',
              required: true,
            },
            quantity: {
              type: Number,
              required: true,
              min: 0.1,
              max: 20,
            },
          },
        ],
      },
    ],
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
      index: true,
    },
    notes: { type: String, default: '', maxlength: 2000 },
    feedbackMessages: [
      {
        senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        senderName: { type: String, required: true },
        senderRole: {
          type: String,
          enum: ['member', 'trainer', 'admin'],
          required: true,
        },
        message: { type: String, required: true, maxlength: 1000 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    collection: 'dietPlans',
    timestamps: true,
  },
);

dietPlanSchema.index({ memberId: 1, status: 1 });

dietPlanSchema.pre('validate', function (next) {
  const split = this.macroSplit;
  if (split) {
    const sum = split.proteinPct + split.carbsPct + split.fatPct;
    if (sum !== 100) {
      return next(
        new Error(`macroSplit percentages must sum to 100% (received ${sum}%)`),
      );
    }
  }
  next();
});

export const DietPlan = mongoose.model<IDietPlan>('DietPlan', dietPlanSchema);
