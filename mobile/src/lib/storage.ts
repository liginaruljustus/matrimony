/** What the app keeps on the phone: the sign-in (encrypted) and the unsent profile form. */
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const SESSION_KEY = "lura-session";
// SecureStore has no web version; the browser preview is for development only
const web = Platform.OS === "web";

export type SavedSession = { token: string; userId: string };

export async function loadSession(): Promise<SavedSession | null> {
  try {
    const raw = web ? sessionStorage.getItem(SESSION_KEY) : await SecureStore.getItemAsync(SESSION_KEY);
    const value = raw ? JSON.parse(raw) : null;
    return value?.token && value?.userId ? value : null;
  } catch {
    return null;   // unreadable (e.g. restored to a new phone): sign in again
  }
}
export async function saveSession(session: SavedSession | null) {
  if (web) {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } else if (session) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  else await SecureStore.deleteItemAsync(SESSION_KEY);
}

async function read<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
const write = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});

const draftKey = (userId: string) => `lura-draft-${userId}`;
export const loadDraft = (userId: string) => read<Record<string, unknown>>(draftKey(userId));
export const saveDraft = (userId: string, values: unknown) => write(draftKey(userId), values);
export const clearDraft = (userId: string) => AsyncStorage.removeItem(draftKey(userId)).catch(() => {});

export type SharePick = { state: string; language: string };
export const loadSharePick = () => read<SharePick>("lura-share-pick");
export const saveSharePick = (pick: SharePick) => write("lura-share-pick", pick);
