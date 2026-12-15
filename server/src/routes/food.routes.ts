import { Router } from 'express';
import {
  createFood,
  deleteFood,
  listFoods,
  updateFood,
} from '../controllers/food.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import {
  validateBody,
  validateQuery,
} from '../middlewares/validate.middleware.js';
import {
  createFoodSchema,
  foodQuerySchema,
  updateFoodSchema,
} from '../validators/food.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', validateQuery(foodQuerySchema), listFoods);
router.post('/', validateBody(createFoodSchema), createFood);
router.patch('/:id', validateBody(updateFoodSchema), updateFood);
router.delete('/:id', deleteFood);

export default router;
