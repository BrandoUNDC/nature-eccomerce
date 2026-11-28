import { create } from 'zustand';
import { getStoredAdminToken, setStoredAdminToken } from '@/lib/api-client';
import { AdminProfile } from '../types/auth.types';

interface AuthState {
  token: string | null;
  admin: AdminProfile | null;
  setSession: (token: string, admin: AdminProfile) => void;
  setAdmin: (admin: AdminProfile) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: getStoredAdminToken(),
  admin: null,

  setSession: (token, admin) => {
    setStoredAdminToken(token);
    set({ token, admin });
  },

  setAdmin: (admin) => set({ admin }),

  clearSession: () => {
    setStoredAdminToken(null);
    set({ token: null, admin: null });
  },
}));
