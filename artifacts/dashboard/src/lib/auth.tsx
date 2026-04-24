import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

export type UserStatus = "pending" | "active" | "blocked";

export interface AuthUser {
  id: number;
  firstName: string;
  lastName: string;
  username: string;
  phone: string;
  photoUrl: string;
  status: UserStatus;
}

interface AuthCtx {
  loading: boolean;
  user: AuthUser | null;
  botUsername: string | null;
  refresh: () => Promise<void>;
  startLogin: (extras: {
    firstName: string;
    lastName: string;
    phone: string;
  }) => Promise<{ code: string; deepLink: string }>;
  pollLogin: (code: string) => Promise<{ status: "waiting" | "ok" | "expired"; user?: AuthUser }>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [botUsername, setBotUsername] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const res = await fetch(`${BASE}/auth/me`, { credentials: "include" });
      const data = await res.json();
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const cfg = await fetch(`${BASE}/auth/config`, { credentials: "include" }).then((r) => r.json());
        setBotUsername(cfg.botUsername ?? null);
      } catch {}
      await refresh();
      setLoading(false);
    })();
  }, []);

  const startLogin: AuthCtx["startLogin"] = async (extras) => {
    const res = await fetch(`${BASE}/auth/start`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(extras),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Ошибка ${res.status}`);
    }
    return res.json();
  };

  const pollLogin: AuthCtx["pollLogin"] = async (code) => {
    const res = await fetch(`${BASE}/auth/poll?code=${encodeURIComponent(code)}`, {
      credentials: "include",
    });
    const data = await res.json();
    if (data.status === "ok" && data.user) setUser(data.user);
    return data;
  };

  const logout = async () => {
    await fetch(`${BASE}/auth/logout`, { method: "POST", credentials: "include" });
    setUser(null);
  };

  return (
    <Ctx.Provider value={{ user, botUsername, loading, refresh, startLogin, pollLogin, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
