import { prisma } from '../utils/prisma.js';
import type { Session } from '@prisma/client';

export type CreateSessionData = {
  userId: string;
  tokenHash: string;
  userAgent?: string;
  ipAddress?: string;
  expiresAt: Date;
};

export const sessionRepository = {
  async create(data: CreateSessionData): Promise<Session> {
    return prisma.session.create({ data });
  },

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    return prisma.session.findUnique({ where: { tokenHash } });
  },

  async deleteById(id: string): Promise<void> {
    await prisma.session.delete({ where: { id } }).catch(() => {});
  },

  async deleteAllForUser(userId: string): Promise<void> {
    await prisma.session.deleteMany({ where: { userId } });
  },

  async deleteExpired(): Promise<number> {
    const result = await prisma.session.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    return result.count;
  },
};
