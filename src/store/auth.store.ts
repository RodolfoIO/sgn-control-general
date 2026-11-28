import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface AuthUser {
  id: string;
  correo: string;
  nombres: string;
  apellidos: string;
  rol: string;
  area: string;
  instalacion: string;
  region?: string;
  colaborador_id: string;
  es_regional: boolean;
  avatar?: string;
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  setUser: (user: AuthUser | null) => void;
  setLoading: (value: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      loading: false,

      setUser: (user) => set({ user }),

      setLoading: (loading) => set({ loading }),

      logout: () =>
        set({
          user: null,
          loading: false,
        }),
    }),
    {
      name: "auth-storage",

      partialize: (state) => ({
        user: state.user,
      }),
    }
  )
);
