import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Boxes,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  ExternalLink,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShoppingBag,
  Sun,
  Zap,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { DEMO, get } from "../api/client";
import { useAuth } from "../lib/auth";
import { applyTheme, getThemePref, setThemePref } from "../lib/theme";
import { chime, getOrderSound, useNewOrderAlert, useOrderSummary } from "../lib/orders";
import { cx, IconButton, Skeleton, useToast } from "./ui";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/orders", label: "Orders", icon: ClipboardList, orders: true },
  { to: "/articles", label: "Articles", icon: ShoppingBag },
  { to: "/stock", label: "Stock", icon: Boxes, badge: true },
  { to: "/sell", label: "Quick sale", icon: Zap },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/website", label: "Website", icon: Globe },
  { to: "/settings", label: "Settings", icon: Settings },
];
/** The public website. Production: set VITE_SITE_URL. Dev: same host as this page on port 3000, so the link
 *  also works from a phone on the shop's Wi-Fi (http://<laptop-ip>:5173 → http://<laptop-ip>:3000). */
export const SITE_URL =
  (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, "") ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

// Phone bottom bar: the five things used all day
const TABS = ["/", "/orders", "/sell", "/stock", "/more"];

export function useStockAlerts() {
  return useQuery({
    queryKey: ["stock-summary"],
    queryFn: () => get<{ out: number; low: number }>("/stock/variants/summary/"),
    refetchInterval: 120_000,
  });
}

function AlertBadge({ compact }: { compact?: boolean }) {
  const q = useStockAlerts();
  const n = (q.data?.out ?? 0) + (q.data?.low ?? 0);
  if (!n) return null;
  return (
    <span className={cx("nav-badge", compact && "nav-badge--dot")} aria-label={`${n} sizes low or sold out`}>
      {compact ? "" : n > 99 ? "99+" : n}
    </span>
  );
}

function OrdersBadge({ compact }: { compact?: boolean }) {
  const q = useOrderSummary();
  const n = q.data?.new ?? 0;
  if (!n) return null;
  return (
    <span
      className={cx("nav-badge nav-badge--accent", compact && "nav-badge--dot")}
      aria-label={`${n} new web ${n === 1 ? "order" : "orders"}`}
    >
      {compact ? "" : n > 99 ? "99+" : n}
    </span>
  );
}

/** Rings (if the sound is on) and shows a toast when a new web order arrives; also prefixes the tab title. */
function NewOrderAlert() {
  const toast = useToast();
  const navigate = useNavigate();
  const q = useNewOrderAlert((latest) => {
    if (getOrderSound()) chime();
    toast({
      text: `New order ${latest.number}`,
      tone: "ok",
      action: { label: "Open", run: () => navigate(`/orders/${latest.id}`) },
    });
  });
  const n = q.data?.new ?? 0;
  useEffect(() => {
    document.title = n ? `(${n}) Premium Shoe Studio` : "Premium Shoe Studio";
  }, [n]);
  return null;
}

export function Layout() {
  const { me, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("ps-nav") === "collapsed");
  const [moreOpen, setMoreOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === "dark");
  const loc = useLocation();
  useEffect(() => setMoreOpen(false), [loc.pathname]);
  useEffect(() => localStorage.setItem("ps-nav", collapsed ? "collapsed" : "open"), [collapsed]);

  const toggleTheme = () => {
    const next = dark ? "light" : "dark";
    setThemePref(next);
    setDark(!dark);
  };
  useEffect(() => {
    applyTheme(getThemePref());
  }, []);

  return (
    <div className={cx("shell", collapsed && "shell--collapsed")}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <NewOrderAlert />
      <aside className="sidebar" aria-label="Main">
        <div className="brand-mark">
          <span className="brand-logo" aria-hidden>
            PS
          </span>
          <span className="brand-text">
            <b>Premium Shoe</b>
            <small>Studio</small>
          </span>
        </div>
        <nav>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="nav-item" title={collapsed ? n.label : undefined}>
              <n.icon size={20} aria-hidden />
              <span className="nav-label">{n.label}</span>

              {n.badge && <AlertBadge compact={collapsed} />}
              {n.orders && <OrdersBadge compact={collapsed} />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <a className="nav-item" href={SITE_URL} target="_blank" rel="noopener" title="View website">
            <ExternalLink size={20} aria-hidden />
            <span className="nav-label">View website</span>
          </a>
          <button className="nav-item" onClick={toggleTheme} title={dark ? "Light mode" : "Dark mode"}>
            {dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
            <span className="nav-label">{dark ? "Light mode" : "Dark mode"}</span>
          </button>
          <button className="nav-item" onClick={logout} title="Sign out">
            <LogOut size={20} aria-hidden />
            <span className="nav-label">
              Sign out{" "}
              <small className="nav-user">
                {me?.full_name || me?.username} · {me?.role}
              </small>
            </span>
          </button>
          <button
            className="nav-item collapse-btn"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronsRight size={20} aria-hidden /> : <ChevronsLeft size={20} aria-hidden />}
            <span className="nav-label">Collapse</span>
          </button>
        </div>
      </aside>

      <main id="main" className="main" tabIndex={-1}>
        {DEMO && (
          <p className="demo-bar" role="note">
            Demo Studio: browse everything; changes aren&apos;t saved.
          </p>
        )}
        <Suspense
          fallback={
            <div className="page">
              <Skeleton rows={3} height={96} />
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>

      <nav className="tabbar" aria-label="Main">
        {TABS.map((to) => {
          if (to === "/more") {
            return (
              <button
                key={to}
                className={cx("tab-item", moreOpen && "active")}
                onClick={() => setMoreOpen(!moreOpen)}
                aria-expanded={moreOpen}
              >
                <Menu size={22} aria-hidden />
                <span>More</span>
              </button>
            );
          }
          const n = NAV.find((x) => x.to === to)!;
          return (
            <NavLink key={to} to={to} end={n.end} className="tab-item">
              <span className="tab-icon">
                <n.icon size={22} aria-hidden />
                {n.badge && <AlertBadge compact />}
                {n.orders && <OrdersBadge compact />}
              </span>
              <span>{n.label === "Quick sale" ? "Sell" : n.label}</span>
            </NavLink>
          );
        })}
      </nav>
      {moreOpen && (
        <div className="more-menu" role="menu">
          {NAV.filter((n) => !TABS.includes(n.to)).map((n) => (
            <NavLink key={n.to} to={n.to} className="nav-item" role="menuitem">
              <n.icon size={20} aria-hidden />
              <span>{n.label}</span>
            </NavLink>
          ))}
          <a className="nav-item" role="menuitem" href={SITE_URL} target="_blank" rel="noopener">
            <ExternalLink size={20} aria-hidden />
            <span>View website</span>
          </a>
          <button className="nav-item" role="menuitem" onClick={toggleTheme}>
            {dark ? <Sun size={20} aria-hidden /> : <Moon size={20} aria-hidden />}
            <span>{dark ? "Light mode" : "Dark mode"}</span>
          </button>
          <button className="nav-item" role="menuitem" onClick={logout}>
            <LogOut size={20} aria-hidden />
            <span>Sign out</span>
          </button>
          <IconButton label="Close menu" className="more-close" onClick={() => setMoreOpen(false)}>
            ×
          </IconButton>
        </div>
      )}
    </div>
  );
}
