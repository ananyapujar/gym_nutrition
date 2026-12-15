import { Router } from 'express';
import {
  assignMemberToTrainer,
  getTrainerMembers,
  listTrainers,
  listUnassignedMembers,
  trainerUpdateMemberTargets,
  updateProfileBiometrics,
} from '../controllers/user.controller.js';
import { authenticate, requireRole } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import {
  assignMemberSchema,
  trainerUpdateMemberSchema,
  updateBiometricsSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.get('/trainers', listTrainers);
router.patch(
  '/profile',
  authenticate,
  validateBody(updateBiometricsSchema),
  updateProfileBiometrics,
);
router.get(
  '/members',
  authenticate,
  requireRole('trainer', 'admin'),
  getTrainerMembers,
);
router.get(
  '/members/unassigned',
  authenticate,
  requireRole('trainer', 'admin'),
  listUnassignedMembers,
);
router.post(
  '/members/assign',
  authenticate,
  requireRole('trainer', 'admin'),
  validateBody(assignMemberSchema),
  assignMemberToTrainer,
);
router.patch(
  '/members/:id/targets',
  authenticate,
  requireRole('trainer', 'admin'),
  validateBody(trainerUpdateMemberSchema),
  trainerUpdateMemberTargets,
);

export default router;
