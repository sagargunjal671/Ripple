import client from './client.js';
import type { AuthResponse, User } from '@ripple/shared';
import type { RegisterInput, LoginInput } from '@ripple/shared';

export const authApi = {
  async register(data: RegisterInput): Promise<AuthResponse> {
    const res = await client.post<{ data: AuthResponse }>('/auth/register', data);
    return res.data.data;
  },

  async login(data: LoginInput): Promise<AuthResponse> {
    const res = await client.post<{ data: AuthResponse }>('/auth/login', data);
    return res.data.data;
  },

  async refresh(): Promise<AuthResponse> {
    const res = await client.post<{ data: AuthResponse }>('/auth/refresh');
    return res.data.data;
  },

  async logout(): Promise<void> {
    await client.post('/auth/logout');
  },

  async getMe(): Promise<User> {
    const res = await client.get<{ data: { user: User } }>('/users/me');
    return res.data.data.user;
  },
};
