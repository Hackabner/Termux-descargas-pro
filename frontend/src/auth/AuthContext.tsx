import React, { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

type User = {
  user_id: string;
  email: string;
  name: string;
  picture?: string | null;
};

type AuthState = {
  user: User | null;
  loading: boolean;
  token: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const TOKEN_KEY = 'starlink_pay_session_token';
const AuthContext = createContext<AuthState | undefined>(undefined);

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

async function storeToken(token: string) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  }
}

async function getStoredToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') return window.localStorage.getItem(TOKEN_KEY);
    return null;
  }
  return await SecureStore.getItemAsync(TOKEN_KEY);
}

async function clearToken() {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') window.localStorage.removeItem(TOKEN_KEY);
  } else {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}

function parseSessionIdFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    // Check hash
    if (u.hash) {
      const hash = u.hash.startsWith('#') ? u.hash.slice(1) : u.hash;
      const params = new URLSearchParams(hash);
      const sid = params.get('session_id');
      if (sid) return sid;
    }
    const sid = u.searchParams.get('session_id');
    return sid;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async (t: string): Promise<User | null> => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (res.ok) return (await res.json()) as User;
      if (res.status === 401) await clearToken();
    } catch (e) {
      console.warn('fetchMe error', e);
    }
    return null;
  }, []);

  const exchangeSessionId = useCallback(async (sessionId: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_token: sessionId }),
      });
      if (!res.ok) {
        console.warn('exchange failed', res.status);
        return;
      }
      const userData = (await res.json()) as User;
      await storeToken(sessionId);
      setToken(sessionId);
      setUser(userData);
    } catch (e) {
      console.warn('exchangeSessionId error', e);
    }
  }, []);

  const refresh = useCallback(async () => {
    const t = await getStoredToken();
    if (!t) {
      setUser(null);
      setToken(null);
      return;
    }
    const me = await fetchMe(t);
    if (me) {
      setUser(me);
      setToken(t);
    } else {
      setUser(null);
      setToken(null);
    }
  }, [fetchMe]);

  // Bootstrap on mount
  useEffect(() => {
    let unsub: any;
    (async () => {
      try {
        // Web: parse session_id from URL first
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          const sid = parseSessionIdFromUrl(window.location.href);
          if (sid) {
            await exchangeSessionId(sid);
            window.history.replaceState(null, '', window.location.pathname);
            setLoading(false);
            return;
          }
        } else {
          const initialUrl = await Linking.getInitialURL();
          if (initialUrl) {
            const sid = parseSessionIdFromUrl(initialUrl);
            if (sid) {
              await exchangeSessionId(sid);
              setLoading(false);
              return;
            }
          }
        }
        await refresh();
      } finally {
        setLoading(false);
      }
    })();

    if (Platform.OS !== 'web') {
      unsub = Linking.addEventListener('url', async (event) => {
        const sid = parseSessionIdFromUrl(event.url);
        if (sid) await exchangeSessionId(sid);
      });
    }
    return () => {
      if (unsub && unsub.remove) unsub.remove();
    };
  }, [exchangeSessionId, refresh]);

  const signInWithGoogle = useCallback(async () => {
    const redirectUrl =
      Platform.OS === 'web'
        ? (typeof window !== 'undefined' ? window.location.origin + '/' : '/')
        : Linking.createURL('auth');
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') window.location.href = authUrl;
      return;
    }
    try {
      const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
      if (result.type === 'success' && result.url) {
        const sid = parseSessionIdFromUrl(result.url);
        if (sid) await exchangeSessionId(sid);
      }
    } catch (e) {
      console.warn('signInWithGoogle error', e);
    }
  }, [exchangeSessionId]);

  const signOut = useCallback(async () => {
    const t = await getStoredToken();
    if (t) {
      try {
        await fetch(`${BACKEND_URL}/api/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${t}` },
        });
      } catch {}
    }
    await clearToken();
    setUser(null);
    setToken(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, token, signInWithGoogle, signOut, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const t = await getStoredToken();
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
    'Content-Type': 'application/json',
  };
  if (t) headers.Authorization = `Bearer ${t}`;
  return fetch(`${BACKEND_URL}${path}`, { ...init, headers });
}
