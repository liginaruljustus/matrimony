/** Who is signed in, and their account and profile as the server has them. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, messageOf, setSignedOutHandler, setToken } from "~/lib/api";
import { clearPdfs } from "~/lib/pdf";
import { clearDraft, loadSession, saveSession, type SavedSession } from "~/lib/storage";

export type Member = {
  name: string; email: string; phone?: string; religion?: string; profileId: string;
  profileType: "BRIDE" | "GROOM"; familyClass?: "MC" | "UC" | "EC";
  isFrozen: boolean; isAutoFrozen: boolean; autoPassword?: string | null;
};
export type Profile = Record<string, any>;

type Value = {
  ready: boolean;
  userId: string | null;
  member: Member | null;
  profile: Profile | null;
  error: string;
  signIn: (profileId: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
};
const Context = createContext<Value | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<SavedSession | null>(null);
  const [data, setData] = useState<{ user: Member; profile: Profile | null } | null>(null);
  const [error, setError] = useState("");
  const current = useRef<string | null>(null);

  const apply = useCallback((next: SavedSession | null) => {
    current.current = next?.token ?? null;
    setToken(next?.token ?? null);
    setData(null);
    setError("");
    setSession(next);
    if (!next) clearPdfs();
  }, []);

  useEffect(() => {
    setSignedOutHandler(() => { apply(null); void saveSession(null).catch(() => {}); });
    loadSession().then((saved) => { if (saved) apply(saved); }).finally(() => setReady(true));
  }, [apply]);

  const reload = useCallback(async () => {
    const forToken = current.current;
    if (!forToken) return;
    try {
      const next = await api("/api/user/profile?credentials=1");
      if (current.current === forToken) { setData(next); setError(""); }
    } catch (e) {
      if (current.current === forToken) setError(messageOf(e));
    }
  }, []);
  useEffect(() => { if (session) void reload(); }, [session, reload]);

  const signIn = useCallback(async (profileId: string, password: string) => {
    const res = await api("/api/mobile/login", { method: "POST", body: { profileId, password, device: "Lura app" } });
    const next = { token: res.token as string, userId: res.user.id as string };
    await saveSession(next);
    apply(next);
  }, [apply]);

  const signOut = useCallback(async () => {
    const userId = session?.userId;
    try { await api("/api/mobile/logout", { method: "POST" }); } catch { /* offline: signed out on this phone anyway */ }
    if (userId) await clearDraft(userId);
    await saveSession(null).catch(() => {});
    apply(null);
  }, [session, apply]);

  const value = useMemo<Value>(() => ({
    ready, userId: session?.userId ?? null, member: data?.user ?? null, profile: data?.profile ?? null, error, signIn, signOut, reload,
  }), [ready, session, data, error, signIn, signOut, reload]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error("useSession needs SessionProvider");
  return value;
}
