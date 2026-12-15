import type { Response } from 'express';
import { Food } from '../models/Food.js';
import type { AuthenticatedRequest } from '../middlewares/auth.middleware.js';
import { AppError, asyncHandler } from '../utils/errors.js';

export const listFoods = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const {
      search,
      category,
      tag,
      macroDensity,
      page = 1,
      limit = 50,
    } = req.query as unknown as {
      search?: string;
      category?: string;
      tag?: string;
      macroDensity?: string;
      page: number;
      limit: number;
    };

    const filter: Record<string, unknown> = {};

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (tag) {
      filter.tags = { $in: [tag] };
    }

    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { brand: regex }, { tags: regex }];
    }

    if (macroDensity === 'high-protein') {
      // At least 30% of calories from protein: (protein * 4) / max(1, calories) >= 0.30
      filter.$expr = {
        $gte: [
          {
            $multiply: ['$nutritionPerServing.protein', 4],
          },
          {
            $multiply: ['$nutritionPerServing.calories', 0.3],
          },
        ],
      };
    } else if (macroDensity === 'low-carb') {
      filter['nutritionPerServing.carbs'] = { $lte: 15 };
    } else if (macroDensity === 'high-fiber') {
      filter['nutritionPerServing.fiber'] = { $gte: 5 };
    } else if (macroDensity === 'low-fat') {
      filter['nutritionPerServing.fat'] = { $lte: 5 };
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [items, total] = await Promise.all([
      Food.find(filter)
        .sort({ healthScore: -1, name: 1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Food.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: {
        items,
        total,
        page: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  },
);

export const createFood = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');

    const food = await Food.create({
      ...req.body,
      createdBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      data: food,
    });
  },
);

export const updateFood = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');

    const food = await Food.findById(req.params.id);
    if (!food) {
      throw new AppError('Food item not found', 404, 'FOOD_NOT_FOUND');
    }

    const isOwner = food.createdBy.toString() === req.user._id.toString();
    if (!isOwner && req.user.role === 'member') {
      throw new AppError(
        'Members can only edit foods they created',
        403,
        'FORBIDDEN',
      );
    }

    Object.assign(food, req.body);
    await food.save();

    res.json({
      success: true,
      data: food,
    });
  },
);

export const deleteFood = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');

    const food = await Food.findById(req.params.id);
    if (!food) {
      throw new AppError('Food item not found', 404, 'FOOD_NOT_FOUND');
    }

    const isOwner = food.createdBy.toString() === req.user._id.toString();
    if (!isOwner && req.user.role === 'member') {
      throw new AppError(
        'Members can only delete foods they created',
        403,
        'FORBIDDEN',
      );
    }

    await food.deleteOne();
    res.json({
      success: true,
      message: 'Food deleted successfully',
    });
  },
);
