import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, ApiUser, setToken } from "@/src/lib/api";
import { storage } from "@/src/utils/storage";

type AuthState = {
  user: ApiUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signInWithGoogle: (session_id: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

const TOKEN_KEY = "kvant_token";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const tok = await storage.secureGet(TOKEN_KEY, "");
    if (!tok) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const u = await api.me();
      setUser(u);
    } catch {
      await setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signIn = async (email: string, password: string) => {
    const { token, user } = await api.login(email, password);
    await setToken(token);
    setUser(user);
  };

  const signUp = async (email: string, password: string, name: string) => {
    const { token, user } = await api.register(email, password, name);
    await setToken(token);
    setUser(user);
  };

  const signInWithGoogle = async (session_id: string) => {
    const { token, user } = await api.googleAuth(session_id);
    await setToken(token);
    setUser(user);
  };

  const signOut = async () => {
    try {
      await api.logout();
    } catch {}
    await setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signInWithGoogle, signOut, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
