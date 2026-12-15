import type { Response } from 'express';
import mongoose from 'mongoose';
import { ChatMessage } from '../models/ChatMessage.js';
import { User } from '../models/User.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  emitChatCleared,
  emitChatDeleted,
  emitChatMessage,
} from '../socket/socketManager.js';

async function resolveChatPair(
  req: AuthenticatedRequest,
  partnerIdParam?: string,
): Promise<{ trainerId: string; memberId: string }> {
  if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');

  const partnerId = partnerIdParam ? String(partnerIdParam) : '';

  if (req.user.role === 'member') {
    const resolvedTrainerId =
      partnerId && mongoose.isValidObjectId(partnerId)
        ? partnerId
        : req.user.assignedTrainerId?.toString();

    if (!resolvedTrainerId) {
      throw new AppError(
        'No trainer assigned to your account yet',
        400,
        'NO_TRAINER',
      );
    }

    const trainer = await User.findOne({
      _id: resolvedTrainerId,
      role: { $in: ['trainer', 'admin'] },
    })
      .select('_id')
      .lean();
    if (!trainer) {
      throw new AppError('Trainer not found', 404, 'TRAINER_NOT_FOUND');
    }

    return {
      trainerId: trainer._id.toString(),
      memberId: req.user._id.toString(),
    };
  }

  // Trainer or Admin
  if (!partnerId || !mongoose.isValidObjectId(partnerId)) {
    throw new AppError('Valid memberId is required', 400, 'INVALID_ID');
  }

  const member = await User.findOne({ _id: partnerId, role: 'member' })
    .select('_id assignedTrainerId')
    .lean();
  if (!member) {
    throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
  }

  const trainerId =
    member.assignedTrainerId?.toString() ?? req.user._id.toString();

  if (
    req.user.role === 'trainer' &&
    member.assignedTrainerId &&
    member.assignedTrainerId.toString() !== req.user._id.toString()
  ) {
    throw new AppError('Member is not assigned to you', 403, 'FORBIDDEN');
  }

  return {
    trainerId,
    memberId: member._id.toString(),
  };
}

export const getChatMessages = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { trainerId, memberId } = await resolveChatPair(
      req,
      req.params.partnerId ? String(req.params.partnerId) : undefined,
    );

    const messages = await ChatMessage.find({ trainerId, memberId })
      .sort({ createdAt: 1 })
      .limit(200)
      .lean();

    res.json({ success: true, data: messages });
  },
);

export const sendChatMessage = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const { trainerId, memberId } = await resolveChatPair(
      req,
      req.params.partnerId ? String(req.params.partnerId) : undefined,
    );

    const created = await ChatMessage.create({
      trainerId,
      memberId,
      senderId: req.user._id,
      senderName: req.user.name,
      senderRole: req.user.role,
      message: req.body.message,
      createdAt: new Date(),
    });

    const payload = {
      _id: created._id.toString(),
      trainerId,
      memberId,
      senderId: req.user._id.toString(),
      senderName: req.user.name,
      senderRole: req.user.role,
      message: created.message,
      createdAt: created.createdAt.toISOString(),
    };

    emitChatMessage(memberId, trainerId, payload);

    res.status(201).json({ success: true, data: payload });
  },
);

export const clearChatMessages = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { trainerId, memberId } = await resolveChatPair(
      req,
      req.params.partnerId ? String(req.params.partnerId) : undefined,
    );

    await ChatMessage.deleteMany({ trainerId, memberId });
    emitChatCleared(memberId, trainerId, { trainerId, memberId });

    res.json({ success: true, message: 'Chat cleared' });
  },
);

export const deleteChatMessage = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const { trainerId, memberId } = await resolveChatPair(
      req,
      req.params.partnerId ? String(req.params.partnerId) : undefined,
    );

    const messageId = String(req.params.messageId);
    if (!mongoose.isValidObjectId(messageId)) {
      throw new AppError('Invalid message id', 400, 'INVALID_ID');
    }

    const msg = await ChatMessage.findOne({
      _id: messageId,
      trainerId,
      memberId,
    });
    if (!msg) {
      throw new AppError('Message not found', 404, 'MESSAGE_NOT_FOUND');
    }

    if (
      msg.senderId.toString() !== req.user._id.toString() &&
      req.user.role === 'member'
    ) {
      throw new AppError(
        'Cannot delete another user message',
        403,
        'FORBIDDEN',
      );
    }

    await msg.deleteOne();
    emitChatDeleted(memberId, trainerId, {
      trainerId,
      memberId,
      messageId,
    });

    res.json({ success: true, message: 'Message deleted' });
  },
);
