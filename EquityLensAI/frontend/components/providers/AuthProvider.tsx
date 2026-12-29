'use client';

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import {
  loginUser,
  registerUser,
  logoutUser,
  getSession,
  refreshSession,
  getProfile,
  getPreferences,
  updateProfile as updateProfileApi,
  updatePreferences as updatePreferencesApi,
  deleteAccount as deleteAccountApi,
  type RegisterResponse,
} from '@/services/api/auth';
import { getAuthToken, getRefreshToken, setAuthSession } from '@/services/api/client';
import type { AuthUser, UserProfile, UserPreferences } from '@equitylensai/shared';

type AuthContextType = {
  user: AuthUser | null;
  profile: UserProfile | null;
  preferences: UserPreferences | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName?: string) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  updateProfile: (data: {
    displayName?: string | null;
    avatarUrl?: string | null;
  }) => Promise<void>;
  updatePreferences: (
    data: Partial<Omit<UserPreferences, 'userId' | 'updatedAt'>>,
  ) => Promise<void>;
  deleteAccount: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const queryClient = useQueryClient();
  const router = useRouter();

  const restoreSession = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setPreferences(null);
      setIsLoading(false);
      return;
    }

    try {
      const sessionRes = await getSession();
      setUser(sessionRes.user);

      try {
        const [prof, prefs] = await Promise.all([getProfile(), getPreferences()]);
        setProfile(prof);
        setPreferences(prefs);
      } catch {
        // Non-fatal if profile or preferences fail
      }
    } catch {
      try {
        if (!getRefreshToken()) {
          throw new Error('Refresh token is missing');
        }
        await refreshSession();
        const sessionRes = await getSession();
        setUser(sessionRes.user);
        try {
          const [prof, prefs] = await Promise.all([getProfile(), getPreferences()]);
          setProfile(prof);
          setPreferences(prefs);
        } catch {
          // Non-fatal if profile or preferences fail
        }
      } catch {
        setAuthSession(null);
        setUser(null);
        setProfile(null);
        setPreferences(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const theme = preferences?.theme ?? 'dark';
    const resolved =
      theme === 'system'
        ? window.matchMedia('(prefers-color-scheme: light)').matches
          ? 'light'
          : 'dark'
        : theme;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
    document.body.dataset.density = preferences?.tableDensity ?? 'comfortable';
  }, [preferences]);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await loginUser({ email, password });
      setUser(res.user);
      setProfile(res.profile);
      setPreferences(res.preferences);
      queryClient.invalidateQueries();
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (
    email: string,
    password: string,
    displayName?: string,
  ): Promise<RegisterResponse> => {
    setIsLoading(true);
    try {
      const res = await registerUser({ email, password, displayName });
      if (res.session) {
        setUser(res.user);
        try {
          const [prof, prefs] = await Promise.all([getProfile(), getPreferences()]);
          setProfile(prof);
          setPreferences(prefs);
        } catch {
          // ignore
        }
      }
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await logoutUser();
    } catch {
      // Ignore network errors on logout
    } finally {
      setAuthSession(null);
      setUser(null);
      setProfile(null);
      setPreferences(null);
      queryClient.clear();
      router.push('/login');
    }
  };

  const updateProfile = async (data: {
    displayName?: string | null;
    avatarUrl?: string | null;
  }) => {
    const updated = await updateProfileApi(data);
    setProfile(updated);
  };

  const updatePreferences = async (
    data: Partial<Omit<UserPreferences, 'userId' | 'updatedAt'>>,
  ) => {
    const updated = await updatePreferencesApi(data);
    setPreferences(updated);
  };

  const deleteAccount = async () => {
    await deleteAccountApi();
    setAuthSession(null);
    setUser(null);
    setProfile(null);
    setPreferences(null);
    queryClient.clear();
    router.push('/login');
  };

  const refreshProfile = async () => {
    if (!user) return;
    try {
      const [prof, prefs] = await Promise.all([getProfile(), getPreferences()]);
      setProfile(prof);
      setPreferences(prefs);
    } catch {
      // ignore
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        preferences,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
        logout,
        updateProfile,
        updatePreferences,
        deleteAccount,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
