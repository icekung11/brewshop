import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  detectRoles,
  getProfile as apiGetProfile,
  login as apiLogin,
  loginWithGoogle as apiLoginWithGoogle,
  logout as apiLogout,
  register as apiRegister,
  restoreSessionFromCookie,
  updateProfile as apiUpdateProfile,
  type GoogleLoginRequest,
  type LoginRequest,
  type RegisterRequest,
} from '../../lib/api/auth';
import {
  clearAccessToken,
  getRefreshToken,
  hasSessionHint,
  setTokens,
} from '../../lib/auth/tokenStore';
import type { AuthUser, RoleCode } from '../../lib/api/types';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  restoring: boolean;
  login: (payload: LoginRequest) => Promise<AuthUser>;
  loginWithGoogle: (payload: GoogleLoginRequest) => Promise<AuthUser>;
  register: (payload: RegisterRequest) => Promise<AuthUser>;
  updateProfile: (displayName: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  hasAnyRole: (roles: RoleCode[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [restoring, setRestoring] = useState<boolean>(() => hasSessionHint());

  useEffect(() => {
    if (!hasSessionHint()) {
      setRestoring(false);
      return;
    }
    let active = true;
    restoreSessionFromCookie()
      .then((res) => {
        if (!active) return;
        setTokens(res.accessToken, res.refreshToken ?? null);
        if (res.user) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (active) {
          clearAccessToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setRestoring(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginRequest) => {
    const res = await apiLogin(payload);
    setTokens(res.accessToken, res.refreshToken ?? null);
    if (res.user && Array.isArray(res.user.roles) && res.user.roles.length > 0) {
      setUser(res.user);
      return res.user;
    }
    try {
      const profile = await apiGetProfile();
      if (profile && Array.isArray(profile.roles) && profile.roles.length > 0) {
        setUser(profile);
        return profile;
      }
    } catch {
      // Fall back to role probe if /users/me is unavailable.
    }
    const roles = await detectRoles();
    const resolved: AuthUser = {
      email: payload.email,
      displayName: payload.email.split('@')[0],
      roles,
    };
    setUser(resolved);
    return resolved;
  }, []);

  const register = useCallback(async (payload: RegisterRequest) => {
    const res = await apiRegister(payload);
    setTokens(res.accessToken, res.refreshToken ?? null);
    const resolved: AuthUser = res.user ?? {
      email: payload.email,
      displayName: payload.displayName,
      roles: ['CUSTOMER'],
    };
    setUser(resolved);
    return resolved;
  }, []);

  const loginWithGoogle = useCallback(async (payload: GoogleLoginRequest) => {
    const res = await apiLoginWithGoogle(payload);
    setTokens(res.accessToken, res.refreshToken ?? null);
    if (res.user && Array.isArray(res.user.roles) && res.user.roles.length > 0) {
      setUser(res.user);
      return res.user;
    }
    try {
      const profile = await apiGetProfile();
      if (profile && Array.isArray(profile.roles) && profile.roles.length > 0) {
        setUser(profile);
        return profile;
      }
    } catch {
      // Fallback to role detection if /users/me fails.
    }
    const roles = await detectRoles();
    const resolved: AuthUser = {
      email: 'google-user@brewspace',
      displayName: 'ผู้ใช้ Google',
      roles,
    };
    setUser(resolved);
    return resolved;
  }, []);

  const updateProfile = useCallback(async (displayName: string) => {
    const updated = await apiUpdateProfile(displayName);
    setUser(updated);
    return updated;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      await apiLogout(refreshToken);
    } catch {
      // Clear local session even if token was already revoked.
    } finally {
      clearAccessToken();
      setUser(null);
    }
  }, []);

  const hasAnyRole = useCallback(
    (roles: RoleCode[]) => {
      if (!user) return false;
      return roles.some((role) => user.roles.includes(role));
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      restoring,
      login,
      loginWithGoogle,
      register,
      updateProfile,
      logout,
      setUser,
      hasAnyRole,
    }),
    [user, restoring, login, loginWithGoogle, register, updateProfile, logout, hasAnyRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const FALLBACK_AUTH: AuthContextValue = {
  user: null,
  isAuthenticated: false,
  restoring: false,
  login: async () => {
    throw new Error('AuthProvider missing');
  },
  loginWithGoogle: async () => {
    throw new Error('AuthProvider missing');
  },
  register: async () => {
    throw new Error('AuthProvider missing');
  },
  updateProfile: async () => {
    throw new Error('AuthProvider missing');
  },
  logout: async () => {},
  setUser: () => {},
  hasAnyRole: () => false,
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  return ctx ?? FALLBACK_AUTH;
}
