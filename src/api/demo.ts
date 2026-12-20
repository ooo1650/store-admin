/**
 * DEMO MODE (VITE_DEMO=1, e.g. on Vercel): the admin runs with no backend. Answers come from a snapshot of the admin
 * API (public/demo/snapshot.json, made by `manage.py demo_admin_snapshot`). Sign in with demo / demo. Every screen
 * can be browsed; changes are refused with a clear message, so nothing pretends to be saved.
 *
 * Loaded only by api/client.ts when VITE_DEMO=1, so normal builds never include it.
 */

export const DEMO_USERNAME = "demo";
export const DEMO_PASSWORD = "demo";
export const DEMO_REFUSAL = "This is a demo: changes aren't saved. Everything else works as in the real Studio.";

export type Snapshot = {
  version: number;
  created_at: string;
  entries: Record<string, unknown>; // "/path/?a=b" → the API's answer
  lists: Record<string, Record<string, unknown>[]>; // "/orders/" → every row
  order_views: Record<string, number[]>; // orders ?tab= → order ids in it
};

export type DemoResult = { status: number; data: unknown };

const SIGNED_IN = "ps-demo-signed-in";
/** Params that change how much is shown, not what: handled by paging, or ignored. */
const PAGING = new Set(["page", "page_size", "sort", "ordering", "export", "limit"]);

const ok = (data: unknown): DemoResult => ({ status: 200, data });
const err = (status: number, detail: string): DemoResult => ({ status, data: { detail } });

/** "/orders/?b=2&a=1&c=" → "/orders/?a=1&b=2" (empty values dropped), so keys compare by meaning. */
export function normalise(pathWithQuery: string): { path: string; params: URLSearchParams; key: string } {
  const u = new URL(pathWithQuery, "http://demo");
  const params = new URLSearchParams(
    [...u.searchParams].filter(([, v]) => v !== "").sort(([a], [b]) => a.localeCompare(b)),
  );
  const q = params.toString();
  return { path: u.pathname, params, key: q ? `${u.pathname}?${q}` : u.pathname };
}

/** Does a list row match a filter value? Plain fields, comma lists, or nested {id|slug|value}. */
function matches(field: unknown, wanted: string[]): boolean {
  if (field === null || field === undefined) return false;
  if (typeof field === "object") {
    const f = field as Record<string, unknown>;
    return [f.id, f.slug, f.value, f.code].some((x) => x !== undefined && wanted.includes(String(x)));
  }
  return wanted.includes(String(field));
}

export function listPage(snap: Snapshot, path: string, params: URLSearchParams) {
  let rows = snap.lists[path] ?? [];
  const tab = params.get("tab");
  if (path === "/orders/" && tab && snap.order_views[tab]) {
    const ids = new Set(snap.order_views[tab]);
    rows = rows.filter((r) => ids.has(r.id as number));
  }
  for (const [k, v] of params) {
    if (PAGING.has(k) || (path === "/orders/" && k === "tab")) continue;
    if (k === "q") {
      const words = v.toLowerCase().split(/\s+/).filter(Boolean);
      rows = rows.filter((r) => {
        const hay = JSON.stringify(r).toLowerCase();
        return words.every((w) => hay.includes(w));
      });
      continue;
    }
    const wanted = v.split(",").map((s) => s.trim());
    // Only filter on fields the rows actually have; anything else (dates, flags) shows the whole list.
    if (rows.some((r) => k in r)) rows = rows.filter((r) => matches(r[k], wanted));
  }
  const size = Math.max(1, Number(params.get("page_size")) || 24);
  const page = Math.max(1, Number(params.get("page")) || 1);
  const more = page * size < rows.length;
  return {
    count: rows.length,
    next: more ? `${path}?page=${page + 1}` : null,
    previous: page > 1 ? `${path}?page=${page - 1}` : null,
    results: rows.slice((page - 1) * size, page * size),
  };
}

/** The best saved answer for a GET: exact, else the list filtered here, else the same screen's default answer. */
export function read(snap: Snapshot, pathWithQuery: string, index: Map<string, unknown>): DemoResult {
  const { path, params, key } = normalise(pathWithQuery);
  if (index.has(key)) return ok(index.get(key));
  if (path in snap.lists) return ok(listPage(snap, path, params));
  let best: { score: number; value: unknown } | null = null;
  for (const [k, value] of index) {
    const n = normalise(k);
    if (n.path !== path) continue;
    const score = [...n.params].filter(([a, b]) => params.get(a) === b).length - n.params.size / 100;
    if (!best || score > best.score) best = { score, value };
  }
  return best ? ok(best.value) : err(404, "Not available in this demo.");
}

export function buildIndex(snap: Snapshot): Map<string, unknown> {
  return new Map(Object.entries(snap.entries).map(([k, v]) => [normalise(k).key, v]));
}

/** One admin API call (path relative to /api/admin) → a result like the real API's. */
export function route(
  snap: Snapshot,
  index: Map<string, unknown>,
  method: string,
  path: string,
  body: unknown,
  session: { get(): boolean; set(v: boolean): void },
): DemoResult {
  const verb = method.toUpperCase();
  if (path.startsWith("/auth/")) {
    if (path === "/auth/csrf/") return ok({});
    if (path === "/auth/me/") return session.get() ? ok(snap.entries["/auth/me/"]) : err(403, "Not signed in.");
    if (path === "/auth/login/" && verb === "POST") {
      const b = (body ?? {}) as { username?: string; password?: string };
      if (b.username?.trim().toLowerCase() === DEMO_USERNAME && b.password === DEMO_PASSWORD) {
        session.set(true);
        return ok(snap.entries["/auth/me/"]);
      }
      return err(400, `Demo sign-in: username "${DEMO_USERNAME}", password "${DEMO_PASSWORD}".`);
    }
    if (path === "/auth/logout/") {
      session.set(false);
      return ok({});
    }
    return err(409, DEMO_REFUSAL);
  }
  if (!session.get()) return err(403, "Not signed in.");
  if (verb === "GET") return read(snap, path, index);
  return err(409, DEMO_REFUSAL);
}

/* ---------- browser wiring ---------- */

let loaded: Promise<{ snap: Snapshot; index: Map<string, unknown> }> | null = null;

function load() {
  loaded ??= fetch("/demo/snapshot.json")
    .then((r) => {
      if (!r.ok) throw new Error(`demo snapshot: HTTP ${r.status}`);
      return r.json() as Promise<Snapshot>;
    })
    .then((snap) => ({ snap, index: buildIndex(snap) }));
  return loaded;
}

const browserSession = {
  get: () => {
    try {
      return window.localStorage.getItem(SIGNED_IN) === "1";
    } catch {
      return false;
    }
  },
  set: (v: boolean) => {
    try {
      if (v) window.localStorage.setItem(SIGNED_IN, "1");
      else window.localStorage.removeItem(SIGNED_IN);
    } catch {
      /* storage blocked: sign-in lasts for this page only */
    }
  },
};

export async function demoApi(path: string, method: string, body: unknown): Promise<DemoResult> {
  const { snap, index } = await load();
  await new Promise((r) => setTimeout(r, 120)); // loading states show briefly, as with a real server
  return route(snap, index, method, path, body, browserSession);
}
