import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { hasCsrfSessionCookie, setUnauthorizedHandler } from '../services/api.js';
import {
  extractApiError,
  getMeRequest,
  loginRequest,
  logoutAllRequest,
  logoutRequest,
  registerRequest,
} from '../services/authService.js';

const AUTH_CHANNEL_NAME = 'community_forum_auth';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const channelRef = useRef(null);

  const clearAuthState = useCallback(() => {
    setUser(null);
    setAuthError(null);
  }, []);

  const broadcastAuthEvent = useCallback((type) => {
    try {
      channelRef.current?.postMessage({ type });
    } catch {
      // Ignore BroadcastChannel errors in unsupported contexts
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuthState();
    });

    if (typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function') {
      const channel = new window.BroadcastChannel(AUTH_CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event?.data?.type === 'logout') {
          clearAuthState();
        }
      };
      channelRef.current = channel;
    }

    return () => {
      setUnauthorizedHandler(null);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [clearAuthState]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      // Skip unnecessary /auth/me + /auth/refresh calls when no session CSRF cookie exists
      if (!hasCsrfSessionCookie()) {
        if (active) {
          setUser(null);
          setIsLoading(false);
        }
        return;
      }

      try {
        const res = await getMeRequest();
        if (active) {
          setUser(res?.data?.user || null);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const register = useCallback(async (payload) => {
    setAuthError(null);
    try {
      const res = await registerRequest(payload);
      return { ok: true, user: res?.data?.user || null, message: res?.message };
    } catch (error) {
      const parsed = extractApiError(error, 'Registration failed. Please try again.');
      setAuthError(parsed);
      return { ok: false, error: parsed };
    }
  }, []);

  const login = useCallback(async (payload) => {
    setAuthError(null);
    try {
      const res = await loginRequest(payload);
      const nextUser = res?.data?.user || null;
      setUser(nextUser);
      return { ok: true, user: nextUser };
    } catch (error) {
      const parsed = extractApiError(error, 'Unable to sign in. Please check your credentials.');
      setAuthError(parsed);
      return { ok: false, error: parsed };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Clear local auth state regardless of server response
    } finally {
      clearAuthState();
      broadcastAuthEvent('logout');
    }
  }, [clearAuthState, broadcastAuthEvent]);

  const logoutAll = useCallback(async () => {
    try {
      await logoutAllRequest();
    } catch {
      // Clear local auth state regardless of server response
    } finally {
      clearAuthState();
      broadcastAuthEvent('logout');
    }
  }, [clearAuthState, broadcastAuthEvent]);

  const clearError = useCallback(() => setAuthError(null), []);

  const clearSession = useCallback(() => {
    clearAuthState();
    broadcastAuthEvent('logout');
  }, [clearAuthState, broadcastAuthEvent]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await getMeRequest();
      setUser(res?.data?.user || null);
    } catch {
      // Leave state unchanged if request fails
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      authError,
      register,
      login,
      logout,
      logoutAll,
      clearSession,
      refreshUser,
      clearError,
    }),
    [user, isLoading, authError, register, login, logout, logoutAll, clearSession, refreshUser, clearError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
