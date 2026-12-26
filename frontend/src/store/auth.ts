import { create } from "zustand";
import type { Tokens, User } from "../types";

interface AuthState {
  user: User | null;
  tokens: Tokens | null;
  setSession: (tokens: Tokens, user: User) => void;
  setTokens: (tokens: Tokens) => void;
  setUser: (user: User) => void;
  logout: () => void;
}

const STORAGE_KEY = "safelink.auth";

function loadPersisted(): { tokens: Tokens | null; user: User | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { tokens: null, user: null };
    return JSON.parse(raw);
  } catch {
    return { tokens: null, user: null };
  }
}

function persist(tokens: Tokens | null, user: User | null) {
  if (tokens && user) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tokens, user }));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

const initial = loadPersisted();

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initial.user,
  tokens: initial.tokens,
  setSession: (tokens, user) => {
    persist(tokens, user);
    set({ tokens, user });
  },
  setTokens: (tokens) => {
    persist(tokens, get().user);
    set({ tokens });
  },
  setUser: (user) => {
    persist(get().tokens, user);
    set({ user });
  },
  logout: () => {
    persist(null, null);
    set({ tokens: null, user: null });
  },
}));
