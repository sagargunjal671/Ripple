import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.store.js';
import { authApi } from '../api/auth.api.js';
import type { RegisterInput, LoginInput } from '@ripple/shared';

export function useAuth() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isInitialized, setUser, clearAuth } = useAuthStore();

  async function register(data: RegisterInput) {
    const { user, accessToken } = await authApi.register(data);
    setUser(user, accessToken);
    navigate('/chat');
  }

  async function login(data: LoginInput) {
    const { user, accessToken } = await authApi.login(data);
    setUser(user, accessToken);
    navigate('/chat');
  }

  async function logout() {
    await authApi.logout().catch(() => {});
    clearAuth();
    navigate('/login');
  }

  return { user, isAuthenticated, isInitialized, register, login, logout };
}
