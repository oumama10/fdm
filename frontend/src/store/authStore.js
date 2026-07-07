import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiClient } from '../api/axios';

// Tokens are never held here — they live in httpOnly cookies set by the
// backend on login/refresh, invisible to JS. This store only tracks the
// logged-in user's profile and whether a session is believed to be active.
export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      login: async (email, password) => {
        const res = await apiClient.post('/auth/login/', {
          email: String(email || '').trim(),
          password: String(password || '').trim(),
        });
        set({ user: res.data.user, isAuthenticated: true });
      },
      logout: async () => {
        try {
          await apiClient.post('/auth/logout/');
        } catch {
          // best-effort — clear local state regardless of network/API errors
        }
        set({ user: null, isAuthenticated: false });
      },
      // Local-only reset, no backend call — used when a refresh attempt
      // already failed (session is dead server-side; no need to log out again).
      clearSession: () => set({ user: null, isAuthenticated: false }),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
