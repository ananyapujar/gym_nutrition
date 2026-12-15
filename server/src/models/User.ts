import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  type ActivityLevel,
  type DailyTargets,
  type FitnessGoal,
  type Gender,
} from '../utils/nutrition.js';

export type UserRole = 'member' | 'trainer' | 'admin';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  assignedTrainerId?: Types.ObjectId | null;
  biometrics: {
    age: number;
    gender: Gender;
    heightCm: number;
    weightKg: number;
    activityLevel: ActivityLevel;
    fitnessGoal: FitnessGoal;
  };
  dailyTargets: DailyTargets;
  createdAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['member', 'trainer', 'admin'],
      default: 'member',
      index: true,
    },
    assignedTrainerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    biometrics: {
      age: { type: Number, required: true, min: 13, max: 120 },
      gender: {
        type: String,
        enum: ['male', 'female', 'other'],
        required: true,
      },
      heightCm: { type: Number, required: true, min: 100, max: 260 },
      weightKg: { type: Number, required: true, min: 30, max: 350 },
      activityLevel: {
        type: String,
        enum: ['sedentary', 'light', 'moderate', 'active', 'athlete'],
        required: true,
      },
      fitnessGoal: {
        type: String,
        enum: ['cut', 'maintain', 'bulk'],
        required: true,
      },
    },
    dailyTargets: {
      calories: { type: Number, required: true, min: 800, max: 10000 },
      protein: { type: Number, required: true, min: 20, max: 600 },
      carbs: { type: Number, required: true, min: 0, max: 1200 },
      fat: { type: Number, required: true, min: 10, max: 400 },
    },
    createdAt: { type: Date, default: Date.now },
  },
  {
    collection: 'users',
    timestamps: false,
  },
);

export const User = mongoose.model<IUser>('User', userSchema);
