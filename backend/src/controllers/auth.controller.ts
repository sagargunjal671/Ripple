import type { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service.js';
import {
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
  getRefreshTokenFromCookie,
} from '../utils/cookies.js';
import { UnauthorizedError } from '../utils/AppError.js';
import type { User } from '@prisma/client';

function sanitizeUser(user: User) {
  const { passwordHash: _pw, ...safe } = user;
  return safe;
}

export const authController = {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, accessToken, refreshToken } = await authService.register(
        req.body,
        req.headers['user-agent'],
        req.ip,
      );
      setRefreshTokenCookie(res, refreshToken);
      res.status(201).json({ data: { user: sanitizeUser(user), accessToken } });
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { user, accessToken, refreshToken } = await authService.login(
        req.body,
        req.headers['user-agent'],
        req.ip,
      );
      setRefreshTokenCookie(res, refreshToken);
      res.json({ data: { user: sanitizeUser(user), accessToken } });
    } catch (err) {
      next(err);
    }
  },

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = getRefreshTokenFromCookie(req.cookies as Record<string, string>);
      if (!token) throw new UnauthorizedError('No refresh token');

      const { user, accessToken, refreshToken } = await authService.refresh(
        token,
        req.headers['user-agent'],
        req.ip,
      );
      setRefreshTokenCookie(res, refreshToken);
      res.json({ data: { user: sanitizeUser(user), accessToken } });
    } catch (err) {
      next(err);
    }
  },

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = getRefreshTokenFromCookie(req.cookies as Record<string, string>);
      if (token) await authService.logout(token);
      clearRefreshTokenCookie(res);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
};
