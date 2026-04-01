import { Router } from 'express';
import { userController } from '../controllers/user.controller.js';
import { authGuard } from '../middleware/authGuard.js';
import { zodValidator } from '../middleware/zodValidator.js';
import { UpdateProfileSchema } from '@ripple/shared';

const router = Router();

router.use(authGuard);

router.get('/me', userController.getMe);
router.patch('/me', zodValidator(UpdateProfileSchema), userController.updateMe);
router.get('/search', userController.search);

export default router;
