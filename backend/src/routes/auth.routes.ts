import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { zodValidator } from '../middleware/zodValidator.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { RegisterSchema, LoginSchema } from '@ripple/shared';

const router = Router();

router.post('/register', authRateLimiter, zodValidator(RegisterSchema), authController.register);
router.post('/login', authRateLimiter, zodValidator(LoginSchema), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

export default router;
