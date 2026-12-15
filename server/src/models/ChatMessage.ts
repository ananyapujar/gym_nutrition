import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { UserRole } from './User.js';

export interface IChatMessage extends Document {
  _id: Types.ObjectId;
  trainerId: Types.ObjectId;
  memberId: Types.ObjectId;
  senderId: Types.ObjectId;
  senderName: string;
  senderRole: UserRole;
  message: string;
  createdAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    trainerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    memberId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    senderName: { type: String, required: true },
    senderRole: {
      type: String,
      enum: ['member', 'trainer', 'admin'],
      required: true,
    },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now },
  },
  {
    collection: 'chatMessages',
    timestamps: false,
  },
);

chatMessageSchema.index({ trainerId: 1, memberId: 1, createdAt: 1 });

export const ChatMessage = mongoose.model<IChatMessage>(
  'ChatMessage',
  chatMessageSchema,
);
