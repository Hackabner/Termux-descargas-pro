import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { api, setToken, clearToken, getToken } from "@/src/api";

WebBrowser.maybeCompleteAuthSession();

type User = {
  user_id: string;
  email: string;
  name: string;
  picture: string;
  auth_provider: string;
};

type AuthCtx = {
  user: User | null;
  loading: boolean;
  loginEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (name: string, email: string, password: string) => Promise<void>;
  startGoogleLogin: () => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Ctx);

function extractSessionId(url: string): string | null {
  if (!url) return null;
  let frag = "";
  const hashIdx = url.indexOf("#");
  if (hashIdx >= 0) frag = url.substring(hashIdx + 1);
  const qIdx = url.indexOf("?");
  let query = qIdx >= 0 ? url.substring(qIdx + 1) : "";
  const all = `${frag}&${query}`;
  const m = all.match(/session_id=([^&]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const applyToken = useCallback(async (token: string, u: User) => {
    await setToken(token);
    setUser(u);
  }, []);

  const processSessionId = useCallback(
    async (sid: string) => {
      const res = await api.googleSession(sid);
      await applyToken(res.session_token, res.user);
    },
    [applyToken],
  );

  // Bootstrap: handle redirect session_id, then existing token.
  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === "web") {
          const href = window.location.href;
          const sid = extractSessionId(href);
          if (sid) {
            await processSessionId(sid);
            window.history.replaceState(null, "", window.location.pathname);
            setLoading(false);
            return;
          }
        } else {
          const initial = await Linking.getInitialURL();
          if (initial) {
            const sid = extractSessionId(initial);
            if (sid) {
              await processSessionId(sid);
              setLoading(false);
              return;
            }
          }
        }
        const token = await getToken();
        if (token) {
          const me = await api.me();
          setUser(me);
        }
      } catch (e) {
        await clearToken();
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loginEmail = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email, password);
      await applyToken(res.session_token, res.user);
    },
    [applyToken],
  );

  const registerEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await api.register(name, email, password);
      await applyToken(res.session_token, res.user);
    },
    [applyToken],
  );

  const startGoogleLogin = useCallback(async () => {
    const redirectUrl =
      Platform.OS === "web"
        ? window.location.origin + "/"
        : Linking.createURL("auth");
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    if (Platform.OS === "web") {
      window.location.href = authUrl;
      return;
    }
    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
    if (result.type === "success" && result.url) {
      const sid = extractSessionId(result.url);
      if (sid) await processSessionId(sid);
    }
  }, [processSessionId]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {}
    await clearToken();
    setUser(null);
  }, []);

  return (
    <Ctx.Provider
      value={{ user, loading, loginEmail, registerEmail, startGoogleLogin, logout }}
    >
      {children}
    </Ctx.Provider>
  );
}
