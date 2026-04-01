import { prisma } from '../utils/prisma.js';
import type { User } from '@prisma/client';

export type CreateUserData = {
  email: string;
  username: string;
  displayName: string;
  passwordHash: string;
};

export type UpdateUserData = {
  displayName?: string;
  bio?: string;
  avatarUrl?: string | null;
};

export const userRepository = {
  async create(data: CreateUserData): Promise<User> {
    return prisma.user.create({ data });
  },

  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } });
  },

  async findByUsername(username: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { username } });
  },

  async findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  async update(id: string, data: UpdateUserData): Promise<User> {
    return prisma.user.update({ where: { id }, data });
  },

  async search(query: string, excludeId: string): Promise<User[]> {
    return prisma.user.findMany({
      where: {
        AND: [
          { id: { not: excludeId } },
          { isActive: true },
          {
            OR: [
              { username: { contains: query } },
              { displayName: { contains: query } },
            ],
          },
        ],
      },
      take: 20,
    });
  },
};
