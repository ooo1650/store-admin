/** Admin API client: same-origin session cookie + CSRF header on every unsafe request. */

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(status: number, data: Record<string, unknown>) {
    super(ApiError.message(status, data));
    this.status = status;
    this.data = data;
  }
  static message(status: number, data: Record<string, unknown>): string {
    if (typeof data.detail === "string") return data.detail;
    const first = Object.entries(data)[0];
    if (first) {
      const [field, v] = first;
      const msg = Array.isArray(v) ? String(v[0]) : typeof v === "string" ? v : JSON.stringify(v);
      return field === "non_field_errors" ? msg : `${field.replace(/_/g, " ")}: ${msg}`;
    }
    if (status === 0) return "Can't reach the server. Check your connection.";
    if (status >= 500) return "Something went wrong on the server. Try again.";
    return `Request failed (${status}).`;
  }
  /** Field errors for forms: { field: "message" } */
  get fields(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(this.data)) out[k] = Array.isArray(v) ? String(v[0]) : String(v);
    return out;
  }
}

function cookie(name: string): string | null {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

let csrfReady: Promise<void> | null = null;
async function ensureCsrf() {
  if (cookie("csrftoken")) return;
  csrfReady ??= fetch("/api/admin/auth/csrf/", { credentials: "same-origin" }).then(() => undefined);
  await csrfReady;
  csrfReady = null;
}

const BASE = "/api/admin";

/** Frontend-only demo (e.g. Vercel): answers from a saved snapshot, sign in with demo / demo (api/demo.ts). */
export const DEMO = import.meta.env.VITE_DEMO === "1";

async function demoCall<T>(path: string, method: string, json: unknown): Promise<T> {
  const { demoApi } = await import("./demo"); // only in demo builds (DEMO is replaced at build time)
  const { status, data } = await demoApi(path, method, json);
  if (status >= 400) {
    if (status === 403 && !path.startsWith("/auth/")) window.dispatchEvent(new CustomEvent("ps:forbidden"));
    throw new ApiError(status, data as Record<string, unknown>);
  }
  return data as T;
}

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  if (DEMO) return demoCall<T>(path, method, init.json);
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (method !== "GET" && method !== "HEAD") {
    await ensureCsrf();
    headers.set("X-CSRFToken", cookie("csrftoken") ?? "");
  }
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.json);
  }
  let res: Response;
  try {
    res = await fetch(BASE + path, { ...init, method, headers, body, credentials: "same-origin" });
  } catch {
    throw new ApiError(0, {});
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { detail: res.ok ? text : `Server error (${res.status}).` };
  }
  if (!res.ok) {
    if (res.status === 403 && !path.startsWith("/auth/")) window.dispatchEvent(new CustomEvent("ps:forbidden"));
    throw new ApiError(res.status, (data ?? {}) as Record<string, unknown>);
  }
  return data as T;
}

export const get = <T>(path: string) => api<T>(path);
export const post = <T>(path: string, json?: unknown) => api<T>(path, { method: "POST", json: json ?? {} });
export const patch = <T>(path: string, json: unknown) => api<T>(path, { method: "PATCH", json });
export const del = (path: string) => api<void>(path, { method: "DELETE" });
export const upload = <T>(path: string, form: FormData) => api<T>(path, { method: "POST", body: form });

/** Download a file endpoint (exports) with the session cookie. */
export async function download(path: string, fallbackName: string) {
  if (DEMO) throw new ApiError(409, { detail: "Exports aren't available in this demo." });
  const res = await fetch(BASE + path, { credentials: "same-origin" });
  if (!res.ok) {
    let data: Record<string, unknown> = {};
    try {
      data = await res.json();
    } catch {
      /* not json */
    }
    throw new ApiError(res.status, data);
  }
  const blob = await res.blob();
  const name = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? fallbackName;
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}
