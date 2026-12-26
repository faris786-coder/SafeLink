import { create } from "zustand";
import { getDeviceId } from "../lib/device";
import type { Tokens, User, UserRole } from "../types";

interface AuthState {
  user: User | null;
  tokens: Tokens | null;
  /** True for "Continue Offline as Local Node Operator" - no backend
   *  account, no token, works entirely from this device's local storage.
   *  Any write that needs the real backend naturally falls through to the
   *  existing offline queue instead of failing silently, since there's no
   *  Authorization header to attach and the server rejects it with 401. */
  isLocalOperator: boolean;
  setSession: (tokens: Tokens, user: User) => void;
  setLocalOperator: (profile: { full_name: string; organization: string; badge_id: string; role: UserRole }) => void;
  setTokens: (tokens: Tokens) => void;
  setUser: (user: User) => void;
  logout: () => void;
}

const STORAGE_KEY = "safelink.auth";

interface Persisted {
  tokens: Tokens | null;
  user: User | null;
  isLocalOperator: boolean;
}

function loadPersisted(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { tokens: null, user: null, isLocalOperator: false };
    return { isLocalOperator: false, ...JSON.parse(raw) };
  } catch {
    return { tokens: null, user: null, isLocalOperator: false };
  }
}

function persist(tokens: Tokens | null, user: User | null, isLocalOperator: boolean) {
  if (user) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tokens, user, isLocalOperator }));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

const initial = loadPersisted();

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initial.user,
  tokens: initial.tokens,
  isLocalOperator: initial.isLocalOperator,
  setSession: (tokens, user) => {
    persist(tokens, user, false);
    set({ tokens, user, isLocalOperator: false });
  },
  setLocalOperator: (profile) => {
    const user: User = {
      id: `local-${getDeviceId()}`,
      email: `local-operator@${getDeviceId().slice(0, 8)}.device`,
      role: profile.role,
      is_active: true,
      full_name: profile.full_name || null,
      phone: null,
      organization: profile.organization || null,
      badge_id: profile.badge_id || null,
      emergency_contact: null,
      created_at: new Date().toISOString(),
    };
    persist(null, user, true);
    set({ tokens: null, user, isLocalOperator: true });
  },
  setTokens: (tokens) => {
    persist(tokens, get().user, get().isLocalOperator);
    set({ tokens });
  },
  setUser: (user) => {
    persist(get().tokens, user, get().isLocalOperator);
    set({ user });
  },
  logout: () => {
    persist(null, null, false);
    set({ tokens: null, user: null, isLocalOperator: false });
  },
}));
