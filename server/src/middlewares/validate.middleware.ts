import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { AppError } from '../utils/errors.js';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        new AppError(
          result.error.errors[0]?.message || 'Validation failed',
          400,
          'VALIDATION_ERROR',
          result.error.flatten().fieldErrors,
        ),
      );
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(
        new AppError(
          result.error.errors[0]?.message || 'Invalid query parameters',
          400,
          'VALIDATION_ERROR',
          result.error.flatten().fieldErrors,
        ),
      );
    }
    req.query = result.data as Record<string, string>;
    next();
  };
}
