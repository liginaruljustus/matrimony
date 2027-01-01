/** Calls to the Lura server. Every signed-in request carries the phone's token. */
import { Platform } from "react-native";
import { File } from "expo-file-system";
import type { ImagePickerAsset } from "expo-image-picker";
import { t } from "~/lib/strings";

const url = process.env.EXPO_PUBLIC_API_URL;
if (!url) throw new Error("EXPO_PUBLIC_API_URL is not set (see .env.development)");
export const SITE_URL = url.replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly data: any = {}) { super(message); }
}

let token: string | null = null;
let onSignedOut: () => void = () => {};
export const setToken = (value: string | null) => { token = value; };
/** Called when the server no longer accepts this phone's sign-in. */
export const setSignedOutHandler = (fn: () => void) => { onSignedOut = fn; };

type Options = { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; form?: FormData };

export const api = <T = any>(path: string, options: Options = {}): Promise<T> => call(path, options, false);
/** A file the server makes, such as a PDF. */
export const apiFile = (path: string): Promise<ArrayBuffer> => call(path, {}, true);

async function call(path: string, { method = "GET", body, form }: Options, binary: boolean): Promise<any> {
  const sentToken = token;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), form || binary ? 120_000 : 30_000);
  let status: number;
  let data: any;
  try {
    const res = await fetch(SITE_URL + path, {
      method,
      signal: abort.signal,
      credentials: "omit",
      headers: {
        Accept: binary ? "*/*" : "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(sentToken ? { Authorization: `Bearer ${sentToken}` } : {}),
      },
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
    });
    status = res.status;
    if (binary && res.ok) return await res.arrayBuffer();
    const text = await res.text();
    try { data = JSON.parse(text); } catch { data = {}; }
  } catch {
    throw new ApiError(t.errors.network, 0);
  } finally {
    clearTimeout(timer);
  }
  if (status >= 200 && status < 300) return data;
  if (status === 401 && sentToken && sentToken === token) {
    onSignedOut();
    throw new ApiError(t.errors.signedOut, status, data);
  }
  throw new ApiError(data.error ?? data.message ?? t.errors.server, status, data);
}

/** A picked image as a multipart form. */
export function imageForm(asset: ImagePickerAsset, extra: Record<string, string> = {}): FormData {
  const form = new FormData();
  const file = Platform.OS === "web" ? asset.file : new File(asset.uri);
  form.append("file", file as unknown as Blob);
  for (const [key, value] of Object.entries(extra)) form.append(key, value);
  return form;
}

export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : t.errors.server);
