import type { Request, Response, NextFunction } from 'express';
import { userService } from '../services/user.service.js';
import { UnauthorizedError } from '../utils/AppError.js';
import type { User } from '@prisma/client';

function sanitizeUser(user: User) {
  const { passwordHash: _pw, ...safe } = user;
  return safe;
}

export const userController = {
  async getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const user = await userService.getById(req.user.id);
      res.json({ data: { user: sanitizeUser(user) } });
    } catch (err) {
      next(err);
    }
  },

  async updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const user = await userService.updateProfile(req.user.id, req.body);
      res.json({ data: { user: sanitizeUser(user) } });
    } catch (err) {
      next(err);
    }
  },

  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const q = String(req.query.q ?? '');
      const users = await userService.search(q, req.user.id);
      res.json({ data: { users: users.map(sanitizeUser) } });
    } catch (err) {
      next(err);
    }
  },
};
