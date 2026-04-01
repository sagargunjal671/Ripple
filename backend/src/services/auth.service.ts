import type { User } from '@prisma/client';
import type { RegisterInput, LoginInput } from '@ripple/shared';
import { userRepository } from '../repositories/user.repository.js';
import { sessionRepository } from '../repositories/session.repository.js';
import {
  hashPassword,
  verifyPassword,
  generateRefreshToken,
  hashToken,
  signAccessToken,
} from '../utils/crypto.js';
import { ConflictError, UnauthorizedError } from '../utils/AppError.js';
import { config } from '../config/index.js';

function msFromExpiry(expiry: string): number {
  const unit = expiry.slice(-1);
  const value = parseInt(expiry.slice(0, -1), 10);
  if (unit === 'm') return value * 60 * 1000;
  if (unit === 'h') return value * 60 * 60 * 1000;
  if (unit === 'd') return value * 24 * 60 * 60 * 1000;
  return value * 1000;
}

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

async function createSession(
  user: User,
  userAgent?: string,
  ipAddress?: string,
): Promise<AuthTokens> {
  const refreshToken = generateRefreshToken();
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + msFromExpiry(config.JWT_REFRESH_EXPIRES_IN));

  await sessionRepository.create({ userId: user.id, tokenHash, userAgent, ipAddress, expiresAt });

  const accessToken = signAccessToken({ sub: user.id, email: user.email });

  return { accessToken, refreshToken };
}

export const authService = {
  async register(input: RegisterInput, userAgent?: string, ipAddress?: string): Promise<AuthTokens & { user: User }> {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) throw new ConflictError('Email already in use');

    const existingUsername = await userRepository.findByUsername(input.username);
    if (existingUsername) throw new ConflictError('Username already taken');

    const passwordHash = await hashPassword(input.password);
    const user = await userRepository.create({
      email: input.email,
      username: input.username,
      displayName: input.displayName,
      passwordHash,
    });

    const tokens = await createSession(user, userAgent, ipAddress);
    return { ...tokens, user };
  },

  async login(input: LoginInput, userAgent?: string, ipAddress?: string): Promise<AuthTokens & { user: User }> {
    const user = await userRepository.findByEmail(input.email);
    if (!user) throw new UnauthorizedError('Invalid email or password');

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) throw new UnauthorizedError('Invalid email or password');

    const tokens = await createSession(user, userAgent, ipAddress);
    return { ...tokens, user };
  },

  async refresh(refreshToken: string, userAgent?: string, ipAddress?: string): Promise<AuthTokens & { user: User }> {
    const tokenHash = hashToken(refreshToken);
    const session = await sessionRepository.findByTokenHash(tokenHash);

    if (!session) throw new UnauthorizedError('Invalid refresh token');
    if (session.expiresAt < new Date()) {
      await sessionRepository.deleteById(session.id);
      throw new UnauthorizedError('Refresh token expired');
    }

    // Token rotation — delete old session immediately
    await sessionRepository.deleteById(session.id);

    const user = await userRepository.findById(session.userId);
    if (!user) throw new UnauthorizedError('User not found');

    const tokens = await createSession(user, userAgent, ipAddress);
    return { ...tokens, user };
  },

  async logout(refreshToken: string): Promise<void> {
    const tokenHash = hashToken(refreshToken);
    const session = await sessionRepository.findByTokenHash(tokenHash);
    if (session) {
      await sessionRepository.deleteById(session.id);
    }
  },
};
