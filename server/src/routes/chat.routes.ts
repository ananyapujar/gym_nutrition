import { Router } from 'express';
import {
  clearChatMessages,
  deleteChatMessage,
  getChatMessages,
  sendChatMessage,
} from '../controllers/chat.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validateBody } from '../middlewares/validate.middleware.js';
import { feedbackMessageSchema } from '../validators/dietPlan.validator.js';

const router = Router();

router.use(authenticate);

router.get('/:partnerId', getChatMessages);
router.post('/:partnerId', validateBody(feedbackMessageSchema), sendChatMessage);
router.delete('/:partnerId', clearChatMessages);
router.delete('/:partnerId/:messageId', deleteChatMessage);

export default router;
