import { Router } from 'express';
import {
  addDietPlanFeedback,
  clearDietPlanFeedback,
  createDietPlan,
  deleteDietPlanFeedbackMessage,
  listDietPlans,
  updateDietPlan,
} from '../controllers/dietPlan.controller.js';
import { authenticate, requireRole } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import {
  createDietPlanSchema,
  feedbackMessageSchema,
  updateDietPlanSchema,
} from '../validators/dietPlan.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', listDietPlans);
router.post(
  '/',
  requireRole('trainer', 'admin'),
  validateBody(createDietPlanSchema),
  createDietPlan,
);
router.patch(
  '/:id',
  requireRole('trainer', 'admin'),
  validateBody(updateDietPlanSchema),
  updateDietPlan,
);
router.post(
  '/:id/feedback',
  validateBody(feedbackMessageSchema),
  addDietPlanFeedback,
);
router.delete('/:id/feedback', clearDietPlanFeedback);
router.delete('/:id/feedback/:messageId', deleteDietPlanFeedbackMessage);

export default router;
