import type { UpdateProfileInput } from '@ripple/shared';
import { userRepository } from '../repositories/user.repository.js';
import { NotFoundError } from '../utils/AppError.js';
import type { User } from '@prisma/client';

export const userService = {
  async getById(id: string): Promise<User> {
    const user = await userRepository.findById(id);
    if (!user) throw new NotFoundError('User');
    return user;
  },

  async updateProfile(id: string, input: UpdateProfileInput): Promise<User> {
    const user = await userRepository.findById(id);
    if (!user) throw new NotFoundError('User');
    return userRepository.update(id, input);
  },

  async search(query: string, requesterId: string): Promise<User[]> {
    if (!query || query.trim().length < 2) return [];
    return userRepository.search(query.trim(), requesterId);
  },
};
