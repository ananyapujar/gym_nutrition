import { Router } from 'express';
import {
  createMeal,
  deleteMeal,
  listMeals,
} from '../controllers/meal.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { createMealSchema } from '../validators/meal.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', listMeals);
router.post('/', validateBody(createMealSchema), createMeal);
router.delete('/:id', deleteMeal);

export default router;
