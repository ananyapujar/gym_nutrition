import type { Response } from 'express';
import { User } from '../models/User.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  analyticsToCsv,
  generateAnalyticsReport,
} from '../services/report.service.js';

async function resolveAnalyticsTargetUserId(
  req: AuthenticatedRequest,
  requestedMemberId?: string,
): Promise<string> {
  if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
  if (!requestedMemberId || requestedMemberId === req.user._id.toString()) {
    return req.user._id.toString();
  }

  if (req.user.role === 'member') {
    throw new AppError('Cannot view analytics for another member', 403, 'FORBIDDEN');
  }

  const member = await User.findById(requestedMemberId).select(
    '_id assignedTrainerId',
  );
  if (!member) {
    throw new AppError('Member not found', 404, 'USER_NOT_FOUND');
  }

  if (
    req.user.role === 'trainer' &&
    member.assignedTrainerId?.toString() !== req.user._id.toString()
  ) {
    throw new AppError('Member is not assigned to you', 403, 'FORBIDDEN');
  }

  return member._id.toString();
}

export const getAnalytics = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const days = Number(req.query.days ?? 7);
    const targetUserId = await resolveAnalyticsTargetUserId(
      req,
      req.query.memberId as string | undefined,
    );

    const report = await generateAnalyticsReport(targetUserId, days);
    res.json({ success: true, data: report });
  },
);

export const exportAnalytics = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const days = Number(req.query.days ?? 7);
    const format = (req.query.format as 'json' | 'csv') ?? 'json';
    const targetUserId = await resolveAnalyticsTargetUserId(
      req,
      req.query.memberId as string | undefined,
    );

    const report = await generateAnalyticsReport(targetUserId, days);

    if (format === 'csv') {
      const csv = analyticsToCsv(report);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="aetherfuel-report-${days}d-${report.endDate}.csv"`,
      );
      res.status(200).send(csv);
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="aetherfuel-report-${days}d-${report.endDate}.json"`,
    );
    res.status(200).send(JSON.stringify(report, null, 2));
  },
);
