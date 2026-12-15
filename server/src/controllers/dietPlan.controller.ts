import type { Response } from 'express';
import mongoose from 'mongoose';
import { DietPlan } from '../models/DietPlan.js';
import { User } from '../models/User.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  emitDietPlanAssigned,
  emitNutritionUpdated,
  emitTrainerFeedback,
  emitTrainerFeedbackCleared,
  emitTrainerFeedbackDeleted,
} from '../socket/socketManager.js';
import { getDailySummary } from '../services/nutritionEngine.service.js';
import {
  calculateTargetsFromPlanSplit,
  getTodayDateString,
} from '../utils/nutrition.js';

const PLAN_POPULATE = [
  { path: 'memberId', select: 'name email biometrics dailyTargets' },
  { path: 'trainerId', select: 'name email' },
  {
    path: 'scheduledMeals.recommendedFoods.foodId',
    select: 'name brand category servingSizeGrams nutritionPerServing healthScore tags',
  },
];

export const listDietPlans = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');

    const filter: Record<string, unknown> = {};
    if (req.user.role === 'member') {
      filter.memberId = req.user._id;
    } else if (req.user.role === 'trainer') {
      filter.trainerId = req.user._id;
      if (req.query.memberId) {
        filter.memberId = req.query.memberId;
      }
    } else if (req.query.memberId) {
      filter.memberId = req.query.memberId;
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const plans = await DietPlan.find(filter)
      .populate(PLAN_POPULATE)
      .sort({ status: 1, updatedAt: -1 })
      .lean();

    res.json({ success: true, data: plans });
  },
);

export const createDietPlan = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const {
      title,
      memberId,
      goalType,
      targetCalories,
      macroSplit,
      scheduledMeals,
      status,
      notes,
    } = req.body;

    const member = await User.findOne({ _id: memberId, role: 'member' });
    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    // If setting this plan active, archive any previous active plan for this member
    if (status === 'active') {
      await DietPlan.updateMany(
        { memberId: member._id, status: 'active' },
        { $set: { status: 'archived' } },
      );
    }

    // Ensure member is linked to this trainer if unassigned
    if (!member.assignedTrainerId && req.user.role === 'trainer') {
      member.assignedTrainerId = req.user._id;
      await member.save();
    }

    const plan = await DietPlan.create({
      title,
      memberId: member._id,
      trainerId: req.user._id,
      goalType,
      targetCalories,
      macroSplit,
      scheduledMeals,
      status,
      notes,
      feedbackMessages: [],
    });

    // Sync member's dailyTargets and goal when an active diet plan is published
    if (status === 'active') {
      member.dailyTargets = calculateTargetsFromPlanSplit(
        targetCalories,
        macroSplit,
      );
      member.biometrics.fitnessGoal = goalType;
      await member.save();

      const summary = await getDailySummary(
        member._id.toString(),
        getTodayDateString(),
      );
      emitNutritionUpdated(
        member._id.toString(),
        req.user._id.toString(),
        summary,
      );
    }

    const populated = await DietPlan.findById(plan._id)
      .populate(PLAN_POPULATE)
      .lean();

    emitDietPlanAssigned(
      member._id.toString(),
      req.user._id.toString(),
      populated,
    );

    res.status(201).json({ success: true, data: populated });
  },
);

export const updateDietPlan = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const plan = await DietPlan.findById(req.params.id);
    if (!plan) {
      throw new AppError('Diet plan not found', 404, 'PLAN_NOT_FOUND');
    }

    if (
      req.user.role === 'trainer' &&
      plan.trainerId.toString() !== req.user._id.toString()
    ) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    if (req.body.status === 'active' && plan.status !== 'active') {
      await DietPlan.updateMany(
        { memberId: plan.memberId, status: 'active', _id: { $ne: plan._id } },
        { $set: { status: 'archived' } },
      );
    }

    Object.assign(plan, req.body);
    await plan.save();

    if (plan.status === 'active') {
      const member = await User.findById(plan.memberId);
      if (member) {
        member.dailyTargets = calculateTargetsFromPlanSplit(
          plan.targetCalories,
          plan.macroSplit,
        );
        member.biometrics.fitnessGoal = plan.goalType;
        await member.save();

        const summary = await getDailySummary(
          member._id.toString(),
          getTodayDateString(),
        );
        emitNutritionUpdated(
          member._id.toString(),
          plan.trainerId.toString(),
          summary,
        );
      }
    }

    const populated = await DietPlan.findById(plan._id)
      .populate(PLAN_POPULATE)
      .lean();

    emitDietPlanAssigned(
      plan.memberId.toString(),
      plan.trainerId.toString(),
      populated,
    );

    res.json({ success: true, data: populated });
  },
);

export const addDietPlanFeedback = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const plan = await DietPlan.findById(req.params.id)
      .select('_id memberId trainerId')
      .lean();
    if (!plan) {
      throw new AppError('Diet plan not found', 404, 'PLAN_NOT_FOUND');
    }

    const isMember = plan.memberId.toString() === req.user._id.toString();
    const isTrainer = plan.trainerId.toString() === req.user._id.toString();
    if (!isMember && !isTrainer && req.user.role !== 'admin') {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const savedMessage = {
      _id: new mongoose.Types.ObjectId(),
      senderId: req.user._id,
      senderName: req.user.name,
      senderRole: req.user.role,
      message: req.body.message,
      createdAt: new Date(),
    };

    await DietPlan.updateOne(
      { _id: plan._id },
      { $push: { feedbackMessages: savedMessage } },
    );

    emitTrainerFeedback(plan.memberId.toString(), plan.trainerId.toString(), {
      dietPlanId: plan._id.toString(),
      feedback: savedMessage,
    });

    res.status(201).json({
      success: true,
      data: savedMessage,
    });
  },
);

export const clearDietPlanFeedback = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const plan = await DietPlan.findById(req.params.id)
      .select('_id memberId trainerId')
      .lean();
    if (!plan) {
      throw new AppError('Diet plan not found', 404, 'PLAN_NOT_FOUND');
    }

    const isMember = plan.memberId.toString() === req.user._id.toString();
    const isTrainer = plan.trainerId.toString() === req.user._id.toString();
    if (!isMember && !isTrainer && req.user.role !== 'admin') {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    await DietPlan.updateOne(
      { _id: plan._id },
      { $set: { feedbackMessages: [] } },
    );

    emitTrainerFeedbackCleared(
      plan.memberId.toString(),
      plan.trainerId.toString(),
      { dietPlanId: plan._id.toString() },
    );

    res.json({ success: true, message: 'Chat cleared' });
  },
);

export const deleteDietPlanFeedbackMessage = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const plan = await DietPlan.findById(req.params.id)
      .select('_id memberId trainerId')
      .lean();
    if (!plan) {
      throw new AppError('Diet plan not found', 404, 'PLAN_NOT_FOUND');
    }

    const isMember = plan.memberId.toString() === req.user._id.toString();
    const isTrainer = plan.trainerId.toString() === req.user._id.toString();
    if (!isMember && !isTrainer && req.user.role !== 'admin') {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }

    const messageId = String(req.params.messageId);
    if (!mongoose.isValidObjectId(messageId)) {
      throw new AppError('Invalid message id', 400, 'INVALID_ID');
    }

    await DietPlan.updateOne(
      { _id: plan._id },
      { $pull: { feedbackMessages: { _id: new mongoose.Types.ObjectId(messageId) } } },
    );

    emitTrainerFeedbackDeleted(
      plan.memberId.toString(),
      plan.trainerId.toString(),
      { dietPlanId: plan._id.toString(), messageId },
    );

    res.json({ success: true, message: 'Message deleted' });
  },
);
