import { Router } from 'express';
import {
  createMealLog,
  deleteMealLog,
  getDailyLogsAndSummary,
  logDietPlanMeal,
  updateMealLog,
  updateWaterIntake,
} from '../controllers/mealLog.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import {
  createMealLogSchema,
  logPlanMealSchema,
  updateMealLogSchema,
  updateWaterSchema,
} from '../validators/mealLog.validator.js';

const router = Router();

router.use(authenticate);

router.get('/daily', getDailyLogsAndSummary);
router.post('/', validateBody(createMealLogSchema), createMealLog);
router.post('/plan-meal', validateBody(logPlanMealSchema), logDietPlanMeal);
router.patch('/water', validateBody(updateWaterSchema), updateWaterIntake);
router.patch('/:id', validateBody(updateMealLogSchema), updateMealLog);
router.delete('/:id', deleteMealLog);

export default router;
