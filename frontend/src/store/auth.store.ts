import { create } from 'zustand';
import type { User } from '@ripple/shared';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  setUser: (user: User, accessToken: string) => void;
  clearAuth: () => void;
  setInitialized: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isInitialized: false,

  setUser: (user, accessToken) => {
    // Import setAccessToken lazily to avoid circular imports
    import('../api/client.js').then(({ setAccessToken }) => {
      setAccessToken(accessToken);
    });
    set({ user, isAuthenticated: true });
  },

  clearAuth: () => {
    import('../api/client.js').then(({ setAccessToken }) => {
      setAccessToken(null);
    });
    set({ user: null, isAuthenticated: false });
  },

  setInitialized: () => set({ isInitialized: true }),
}));
