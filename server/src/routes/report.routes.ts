import { Router } from 'express';
import {
  exportAnalytics,
  getAnalytics,
} from '../controllers/report.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateQuery } from '../middlewares/validate.middleware.js';
import {
  analyticsQuerySchema,
  exportQuerySchema,
} from '../validators/report.validator.js';

const router = Router();

router.use(authenticate);

router.get('/analytics', validateQuery(analyticsQuerySchema), getAnalytics);
router.get('/export', validateQuery(exportQuerySchema), exportAnalytics);

export default router;
