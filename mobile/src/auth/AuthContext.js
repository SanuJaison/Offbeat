import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import {
  loginRequest,
  logoutRequest,
  meRequest,
  refreshRequest,
  registerRequest,
} from '../api/auth.api';
import { setAccessToken, setRefreshHandler } from '../api/client';
import { clearTokens, loadTokens, saveTokens } from './tokenStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const refreshTokenRef = useRef(null);

  const applyTokens = useCallback(async (tokens) => {
    setAccessToken(tokens.accessToken);
    refreshTokenRef.current = tokens.refreshToken;
    await saveTokens(tokens);
  }, []);

  const clearSession = useCallback(async () => {
    setAccessToken(null);
    refreshTokenRef.current = null;
    await clearTokens().catch(() => {});
    setUser(null);
    setStatus('signedOut');
  }, []);

  /** Called by the API client when a request comes back 401. */
  const refreshSession = useCallback(async () => {
    let token = refreshTokenRef.current;

    if (!token) {
      const stored = await loadTokens().catch(() => null);
      token = stored?.refreshToken ?? null;
    }

    if (!token) throw new Error('No refresh token available');

    try {
      const result = await refreshRequest(token);
      await applyTokens(result.tokens);
      setUser(result.user);
      setStatus('signedIn');
      return result.tokens.accessToken;
    } catch (error) {
      // Only a rejected refresh token means the session is truly over. A network
      // blip should not sign the person out.
      if (error?.response?.status === 401) await clearSession();
      throw error;
    }
  }, [applyTokens, clearSession]);

  useEffect(() => {
    setRefreshHandler(refreshSession);
    return () => setRefreshHandler(null);
  }, [refreshSession]);

  // Restore the saved session on launch and confirm it with the API.
  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const stored = await loadTokens().catch(() => null);

      if (!stored) {
        if (active) setStatus('signedOut');
        return;
      }

      setAccessToken(stored.accessToken);
      refreshTokenRef.current = stored.refreshToken;

      try {
        const currentUser = await meRequest();
        if (active) {
          setUser(currentUser);
          setStatus('signedIn');
        }
      } catch {
        if (active) await clearSession();
      }
    }

    bootstrap();

    return () => {
      active = false;
    };
  }, [clearSession]);

  const signIn = useCallback(
    async ({ email, password }) => {
      const result = await loginRequest({ email, password });
      await applyTokens(result.tokens);
      setUser(result.user);
      setStatus('signedIn');
      return result.user;
    },
    [applyTokens],
  );

  const signUp = useCallback(
    async (payload) => {
      const result = await registerRequest(payload);
      await applyTokens(result.tokens);
      setUser(result.user);
      setStatus('signedIn');
      return result.user;
    },
    [applyTokens],
  );

  const signOut = useCallback(async () => {
    const token = refreshTokenRef.current;

    try {
      if (token) await logoutRequest(token);
    } catch {
      // Server-side revocation failed, but the device must still forget the session.
    }

    await clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      status,
      isSignedIn: status === 'signedIn',
      signIn,
      signUp,
      signOut,
      updateUser: setUser,
    }),
    [user, status, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
