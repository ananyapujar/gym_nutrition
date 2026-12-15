import type { Response } from 'express';
import { User } from '../models/User.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  calculateAtwaterCalories,
  calculateMifflinStJeorTargets,
  formatDateYYYYMMDD,
  getTodayDateString,
  isAtwaterConsistent,
} from '../utils/nutrition.js';
import {
  getDailySummary,
  recalculateDailyNutritionRecord,
} from '../services/nutritionEngine.service.js';
import { DietPlan } from '../models/DietPlan.js';
import { NutritionRecord } from '../models/NutritionRecord.js';
import {
  emitNutritionUpdated,
  isUserOnline,
} from '../socket/socketManager.js';

export const listTrainers = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const trainers = await User.find({ role: 'trainer' })
      .select('_id name email biometrics.fitnessGoal')
      .sort({ name: 1 })
      .lean();

    res.json({
      success: true,
      data: trainers.map((t) => ({
        _id: t._id.toString(),
        name: t.name,
        email: t.email,
        online: isUserOnline(t._id.toString()),
      })),
    });
  },
);

export const updateProfileBiometrics = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const { name, assignedTrainerId, biometrics, recalculateTargets, dailyTargets } =
      req.body;

    const user = await User.findById(req.user._id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (name) user.name = name;
    if (assignedTrainerId !== undefined) {
      if (assignedTrainerId === null || assignedTrainerId === '') {
        user.assignedTrainerId = null;
      } else {
        const trainer = await User.findOne({
          _id: assignedTrainerId,
          role: { $in: ['trainer', 'admin'] },
        }).select('_id');
        if (!trainer) {
          throw new AppError('Trainer not found', 404, 'TRAINER_NOT_FOUND');
        }
        user.assignedTrainerId = trainer._id;
      }
    }

    if (biometrics) {
      user.biometrics = biometrics;
      if (recalculateTargets) {
        const { dailyTargets: computed } =
          calculateMifflinStJeorTargets(biometrics);
        user.dailyTargets = computed;
      }
    }

    if (dailyTargets && !recalculateTargets) {
      if (
        !isAtwaterConsistent(
          dailyTargets.calories,
          dailyTargets.protein,
          dailyTargets.carbs,
          dailyTargets.fat,
          2,
        )
      ) {
        dailyTargets.calories = calculateAtwaterCalories(
          dailyTargets.protein,
          dailyTargets.carbs,
          dailyTargets.fat,
        );
      }
      user.dailyTargets = dailyTargets;
    }

    await user.save();

    // Update today's snapshot and adherence score with new targets
    await recalculateDailyNutritionRecord(
      user._id.toString(),
      getTodayDateString(),
    );

    const { bmr, tdee } = calculateMifflinStJeorTargets(user.biometrics);
    res.json({
      success: true,
      data: {
        user: {
          _id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          assignedTrainerId: user.assignedTrainerId
            ? user.assignedTrainerId.toString()
            : null,
          biometrics: user.biometrics,
          dailyTargets: user.dailyTargets,
          createdAt: user.createdAt,
        },
        bmr,
        tdee,
      },
    });
  },
);

export const getTrainerMembers = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');

    const query =
      req.user.role === 'admin'
        ? { role: 'member' }
        : { role: 'member', assignedTrainerId: req.user._id };

    const members = await User.find(query)
      .select('-passwordHash')
      .sort({ name: 1 })
      .lean();

    const today = getTodayDateString();
    const sevenDaysAgoDate = new Date();
    sevenDaysAgoDate.setDate(sevenDaysAgoDate.getDate() - 6);
    const sevenDaysAgo = formatDateYYYYMMDD(sevenDaysAgoDate);
    const memberIds = members.map((m) => m._id);

    const [todayRecords, weekRecords, activePlans] = await Promise.all([
      NutritionRecord.find({
        userId: { $in: memberIds },
        date: today,
      }).lean(),
      NutritionRecord.find({
        userId: { $in: memberIds },
        date: { $gte: sevenDaysAgo, $lte: today },
      }).lean(),
      DietPlan.find({
        memberId: { $in: memberIds },
        status: 'active',
      })
        .select('memberId title targetCalories macroSplit')
        .lean(),
    ]);

    const recordByUser = new Map(
      todayRecords.map((r) => [r.userId.toString(), r]),
    );
    const planByUser = new Map(
      activePlans.map((p) => [p.memberId.toString(), p]),
    );
    const weekAdherenceByUser = new Map<string, number[]>();
    for (const r of weekRecords) {
      if (r.totalCalories <= 0) continue;
      const uid = r.userId.toString();
      const arr = weekAdherenceByUser.get(uid) ?? [];
      arr.push(r.adherenceScore);
      weekAdherenceByUser.set(uid, arr);
    }

    const enriched = members.map((m) => {
      const id = m._id.toString();
      const rec = recordByUser.get(id);
      const plan = planByUser.get(id);
      const { bmr, tdee } = calculateMifflinStJeorTargets(m.biometrics);
      const weekScores = weekAdherenceByUser.get(id) ?? [];
      const weeklyAvgAdherence = weekScores.length
        ? Math.round(
            weekScores.reduce((a, b) => a + b, 0) / weekScores.length,
          )
        : 0;

      return {
        _id: id,
        name: m.name,
        email: m.email,
        biometrics: m.biometrics,
        dailyTargets: m.dailyTargets,
        bmr,
        tdee,
        weeklyAvgAdherence,
        activePlanTitle: plan?.title ?? null,
        online: isUserOnline(id),
        todayTelemetry: {
          date: today,
          totalCalories: rec?.totalCalories ?? 0,
          totalProtein: rec?.totalProtein ?? 0,
          totalCarbs: rec?.totalCarbs ?? 0,
          totalFat: rec?.totalFat ?? 0,
          adherenceScore: rec?.adherenceScore ?? 0,
          waterIntakeMl: rec?.waterIntakeMl ?? 0,
        },
      };
    });

    res.json({ success: true, data: enriched });
  },
);

export const listUnassignedMembers = asyncHandler(
  async (_req: AuthenticatedRequest, res: Response) => {
    const members = await User.find({
      role: 'member',
      $or: [{ assignedTrainerId: null }, { assignedTrainerId: { $exists: false } }],
    })
      .select('_id name email biometrics.fitnessGoal biometrics.weightKg')
      .sort({ name: 1 })
      .lean();

    res.json({ success: true, data: members });
  },
);

export const assignMemberToTrainer = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const { memberId, email } = req.body as {
      memberId?: string;
      email?: string;
    };

    const filter = memberId
      ? { _id: memberId, role: 'member' }
      : { email, role: 'member' };

    const member = await User.findOne(filter);
    if (!member) {
      throw new AppError('Gym member not found', 404, 'MEMBER_NOT_FOUND');
    }

    member.assignedTrainerId = req.user._id;
    await member.save();

    res.json({
      success: true,
      data: {
        _id: member._id.toString(),
        name: member.name,
        email: member.email,
      },
    });
  },
);

export const trainerUpdateMemberTargets = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const member = await User.findOne({
      _id: req.params.id,
      role: 'member',
    });
    if (!member) {
      throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');
    }

    if (
      req.user.role === 'trainer' &&
      member.assignedTrainerId?.toString() !== req.user._id.toString()
    ) {
      throw new AppError('Member is not assigned to you', 403, 'FORBIDDEN');
    }

    const {
      weightKg,
      activityLevel,
      fitnessGoal,
      recalculateTargets,
      dailyTargets,
    } = req.body;

    if (weightKg !== undefined) member.biometrics.weightKg = weightKg;
    if (activityLevel !== undefined) {
      member.biometrics.activityLevel = activityLevel;
    }
    if (fitnessGoal !== undefined) member.biometrics.fitnessGoal = fitnessGoal;

    if (recalculateTargets) {
      const { dailyTargets: computed } = calculateMifflinStJeorTargets(
        member.biometrics,
      );
      member.dailyTargets = computed;
    } else if (dailyTargets) {
      dailyTargets.calories = calculateAtwaterCalories(
        dailyTargets.protein,
        dailyTargets.carbs,
        dailyTargets.fat,
      );
      member.dailyTargets = dailyTargets;
    }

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

    res.json({
      success: true,
      data: {
        _id: member._id.toString(),
        biometrics: member.biometrics,
        dailyTargets: member.dailyTargets,
      },
    });
  },
);
