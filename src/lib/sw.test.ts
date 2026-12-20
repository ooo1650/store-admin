import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

type Route = (url: URL, request: { method: string; mode: string }, origin: string) => string;

/** Load public/sw.js with a stand-in `self` and pick up its routing rule. */
function loadRouteFor(): Route {
  const self: Record<string, unknown> = {
    addEventListener: () => undefined,
    location: { origin: "https://admin.test" },
  };
  new Function("self", "caches", readFileSync(join(__dirname, "../../public/sw.js"), "utf8"))(self, {});
  return self.routeFor as Route;
}

const routeFor = loadRouteFor();
const O = "https://admin.test";
const get = (path: string, mode = "cors") => routeFor(new URL(path, O), { method: "GET", mode }, O);

describe("service worker routing", () => {
  it("never caches the API, even for navigations or GETs", () => {
    expect(get("/api/admin/orders/")).toBe("api");
    expect(get("/api/admin/stock/", "navigate")).toBe("api");
    expect(get("/api/public/settings/")).toBe("api");
  });

  it("serves the app shell for screen navigations", () => {
    expect(get("/orders/12", "navigate")).toBe("shell");
    expect(get("/", "navigate")).toBe("shell");
  });

  it("caches hashed build files, icons and small thumbnails only", () => {
    expect(get("/assets/index-abc123.js")).toBe("asset");
    expect(get("/icon-192.png")).toBe("asset");
    expect(get("/media/articles/1/abc_400.webp")).toBe("thumb");
    expect(get("/media/articles/1/abc_1600.webp")).toBe("pass");
  });

  it("leaves writes and other origins alone", () => {
    expect(routeFor(new URL("/assets/x.js", O), { method: "POST", mode: "cors" }, O)).toBe("pass");
    expect(get("https://photos.example.com/a_400.webp")).toBe("pass");
  });
});
