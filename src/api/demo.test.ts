import { describe, expect, it } from "vitest";

import { buildIndex, DEMO_REFUSAL, normalise, route, type Snapshot } from "./demo";

const snap: Snapshot = {
  version: 1,
  created_at: "",
  entries: {
    "/auth/me/": { id: 1, username: "owner", role: "owner" },
    "/dashboard/": { sales_today: 1 },
    "/reports/sales/": { group: "default" },
    "/reports/sales/?group=week": { group: "week" },
    "/orders/7/": { id: 7, number: "PS-2612-0007" },
  },
  lists: {
    "/orders/": [
      { id: 7, number: "PS-2612-0007", customer_name: "Sita Sharma", status: "new" },
      { id: 8, number: "PS-2612-0008", customer_name: "Ram Thapa", status: "packed" },
      { id: 9, number: "PS-2612-0009", customer_name: "Gita Rai", status: "new" },
    ],
    "/articles/": [{ id: 1, name: "Runner", brand: { id: 3, slug: "brand-a" } }],
  },
  order_views: { new: [7, 9], packed: [8] },
};

function session(start = false) {
  let on = start;
  return { get: () => on, set: (v: boolean) => void (on = v) };
}
const index = buildIndex(snap);
const call = (method: string, path: string, s = session(true), body?: unknown) =>
  route(snap, index, method, path, body, s);

describe("admin demo", () => {
  it("signs in only with demo / demo, and out again", () => {
    const s = session();
    expect(call("GET", "/auth/me/", s).status).toBe(403);
    expect(call("GET", "/dashboard/", s).status).toBe(403);
    expect(call("POST", "/auth/login/", s, { username: "owner", password: "x" }).status).toBe(400);
    expect(call("POST", "/auth/login/", s, { username: " Demo ", password: "demo" }).status).toBe(200);
    expect(call("GET", "/auth/me/", s).data).toMatchObject({ role: "owner" });
    call("POST", "/auth/logout/", s);
    expect(call("GET", "/auth/me/", s).status).toBe(403);
  });

  it("answers exact reads, and the closest saved answer when params differ", () => {
    expect(call("GET", "/orders/7/").data).toMatchObject({ number: "PS-2612-0007" });
    expect(call("GET", "/reports/sales/?group=week&from=2026-12-01").data).toEqual({ group: "week" });
    expect(call("GET", "/reports/sales/?from=2026-12-01&to=2026-12-20").data).toEqual({ group: "default" });
    expect(call("GET", "/nothing/").status).toBe(404);
  });

  it("filters, searches and pages lists in the browser", () => {
    const page = (p: string) =>
      call("GET", p).data as { count: number; next: string | null; results: { id: number }[] };
    expect(page("/orders/?tab=new").results.map((o) => o.id)).toEqual([7, 9]);
    expect(page("/orders/?q=ram").results.map((o) => o.id)).toEqual([8]);
    expect(page("/orders/?status=packed,new&page_size=2").next).not.toBeNull();
    expect(page("/articles/?brand=brand-a").count).toBe(1);
    expect(page("/articles/?from=2026-01-01").count).toBe(1); // unknown filters show everything
  });

  it("refuses every change with a clear message", () => {
    const r = call("POST", "/orders/7/transition/", session(true), { to: "contacted" });
    expect(r).toEqual({ status: 409, data: { detail: DEMO_REFUSAL } });
    expect(call("PATCH", "/settings/").status).toBe(409);
  });

  it("normalises query order and drops empty values", () => {
    expect(normalise("/orders/?q=&b=2&a=1").key).toBe("/orders/?a=1&b=2");
  });
});
