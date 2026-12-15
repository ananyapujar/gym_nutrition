import type { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  clearAuthCookies,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { calculateMifflinStJeorTargets } from '../utils/nutrition.js';

function sanitizeUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  assignedTrainerId?: unknown;
  biometrics: unknown;
  dailyTargets: unknown;
  createdAt: Date;
}) {
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    assignedTrainerId: user.assignedTrainerId
      ? String(user.assignedTrainerId)
      : null,
    biometrics: user.biometrics,
    dailyTargets: user.dailyTargets,
    createdAt: user.createdAt,
  };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, role, assignedTrainerId, biometrics } =
    req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(
      'An account with this email already exists',
      409,
      'EMAIL_EXISTS',
    );
  }

  let resolvedTrainerId: string | null = null;
  if (role === 'member') {
    if (assignedTrainerId) {
      const trainer = await User.findOne({
        _id: assignedTrainerId,
        role: { $in: ['trainer', 'admin'] },
      }).select('_id');
      if (!trainer) {
        throw new AppError('Selected trainer not found', 404, 'TRAINER_NOT_FOUND');
      }
      resolvedTrainerId = trainer._id.toString();
    } else {
      // Auto-assign the primary trainer if available
      const defaultTrainer = await User.findOne({ role: 'trainer' })
        .sort({ createdAt: 1 })
        .select('_id');
      if (defaultTrainer) {
        resolvedTrainerId = defaultTrainer._id.toString();
      }
    }
  }

  const { bmr, tdee, dailyTargets } = calculateMifflinStJeorTargets(biometrics);
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    assignedTrainerId: resolvedTrainerId,
    biometrics,
    dailyTargets,
  });

  const payload = {
    userId: user._id.toString(),
    role: user.role,
    email: user.email,
  };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  setAuthCookies(res, accessToken, refreshToken);

  res.status(201).json({
    success: true,
    data: {
      user: sanitizeUser(user),
      bmr,
      tdee,
      accessToken,
    },
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    throw new AppError(
      'Invalid email or password',
      401,
      'INVALID_CREDENTIALS',
    );
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError(
      'Invalid email or password',
      401,
      'INVALID_CREDENTIALS',
    );
  }

  const payload = {
    userId: user._id.toString(),
    role: user.role,
    email: user.email,
  };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  setAuthCookies(res, accessToken, refreshToken);

  res.json({
    success: true,
    data: {
      user: sanitizeUser(user),
      accessToken,
    },
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken as string | undefined;
  if (!token) {
    throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch {
    clearAuthCookies(res);
    throw new AppError('Invalid or expired refresh token', 401, 'REFRESH_INVALID');
  }

  const user = await User.findById(decoded.userId).select('-passwordHash');
  if (!user) {
    clearAuthCookies(res);
    throw new AppError('User not found', 401, 'UNAUTHORIZED');
  }

  const payload = {
    userId: user._id.toString(),
    role: user.role,
    email: user.email,
  };
  const newAccessToken = signAccessToken(payload);
  const newRefreshToken = signRefreshToken(payload);
  setAuthCookies(res, newAccessToken, newRefreshToken);

  res.json({
    success: true,
    data: {
      user: sanitizeUser(user),
      accessToken: newAccessToken,
    },
  });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  clearAuthCookies(res);
  res.json({ success: true, message: 'Logged out successfully' });
});

export const getMe = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) {
      throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    }
    const { bmr, tdee } = calculateMifflinStJeorTargets(req.user.biometrics);
    res.json({
      success: true,
      data: {
        user: sanitizeUser(req.user),
        bmr,
        tdee,
      },
    });
  },
);
