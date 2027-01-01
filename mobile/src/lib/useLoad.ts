/** Loads from the server each time the screen is opened, and when the member pulls down. */
import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { api, messageOf } from "~/lib/api";

export function useLoad<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const next = await api<T>(path);
      if (mine === latest.current) { setData(next); setError(""); }
    } catch (e) {
      if (mine === latest.current) setError(messageOf(e));
    }
  }, [path]);
  useFocusEffect(useCallback(() => { void load(); return () => { latest.current++; }; }, [load]));

  const refresh = useCallback(async () => { setRefreshing(true); await load(); setRefreshing(false); }, [load]);
  return { data, error, refreshing, load, refresh };
}
