import "@premium-shoe/brand/fonts.css";
import "@premium-shoe/brand/tokens.css";
import "@premium-shoe/brand/base.css";
import "./app.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from "react-router";
import { ApiError } from "./api/client";
import { Layout } from "./components/Layout";
import { Skeleton, ToastProvider } from "./components/ui";
import { AuthProvider, useAuth } from "./lib/auth";
import { initTheme, rememberAccent } from "./lib/theme";
import { ArticlesPage } from "./pages/articles/ArticlesPage";
import { ForgotPasswordPage, LoginPage, ResetPasswordPage } from "./pages/Auth";
import { DashboardPage } from "./pages/DashboardPage";
import { useShopSettings } from "./api/queries";
import { ComingSoonPage } from "./pages/ComingSoonPage";

// Split by screen so a cheap phone only downloads what it opens.
const named = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })));
const ArticleEditorPage = named(() => import("./pages/articles/ArticleEditorPage"), "ArticleEditorPage");
const QuickSalePage = named(() => import("./pages/sales/QuickSalePage"), "QuickSalePage");
const SalesPage = named(() => import("./pages/sales/SalesPage"), "SalesPage");
const ReportsPage = named(() => import("./pages/ReportsPage"), "ReportsPage");
const SettingsPage = named(() => import("./pages/settings/SettingsPage"), "SettingsPage");
const CountDetailPage = named(() => import("./pages/stock/CountDetailPage"), "CountDetailPage");
const ImportPage = named(() => import("./pages/stock/ImportPage"), "ImportPage");
const AdjustPage = named(() => import("./pages/stock/AdjustPage"), "AdjustPage");
const ReceivePage = named(() => import("./pages/stock/ReceivePage"), "ReceivePage");
const StockPage = named(() => import("./pages/stock/StockPage"), "StockPage");
const OrdersPage = named(() => import("./pages/orders/OrdersPage"), "OrdersPage");
const OrderDetailPage = named(() => import("./pages/orders/OrderDetailPage"), "OrderDetailPage");
const CustomersPage = named(() => import("./pages/customers/CustomersPage"), "CustomersPage");
const CustomerDetailPage = named(() => import("./pages/customers/CustomerDetailPage"), "CustomerDetailPage");
const ShowcasePage = named(() => import("./pages/website/ShowcasePage"), "ShowcasePage");
const PopupsPage = named(() => import("./pages/website/PopupsPage"), "PopupsPage");
const BannersPage = named(() => import("./pages/website/BannersPage"), "BannersPage");
const CouponsPage = named(() => import("./pages/website/CouponsPage"), "CouponsPage");
const PreOrdersPage = named(() => import("./pages/website/PreOrdersPage"), "PreOrdersPage");
const PostersPage = named(() => import("./pages/website/PostersPage"), "PostersPage");
const PosterStudioPage = named(() => import("./pages/website/studio/PosterStudioPage"), "PosterStudioPage");

initTheme();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (n, e) => !(e instanceof ApiError && e.status >= 400 && e.status < 500) && n < 2,
      refetchOnWindowFocus: true,
    },
  },
});

function RequireAuth() {
  const { me, loading } = useAuth();
  const loc = useLocation();
  const settings = useShopSettings();
  useEffect(() => {
    if (settings.data?.accent_color) rememberAccent(settings.data.accent_color);
  }, [settings.data?.accent_color]);
  if (loading)
    return (
      <div className="page">
        <Skeleton rows={3} height={120} />
      </div>
    );
  if (!me) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  return <Outlet />;
}

const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/reset/:uid/:token", element: <ResetPasswordPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <Layout />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: "articles", element: <ArticlesPage /> },
          { path: "articles/:id", element: <ArticleEditorPage /> },
          { path: "stock", element: <StockPage /> },
          { path: "stock/receive", element: <ReceivePage /> },
          { path: "stock/adjust", element: <AdjustPage /> },
          { path: "stock/counts/:id", element: <CountDetailPage /> },
          { path: "stock/import", element: <ImportPage /> },
          { path: "sell", element: <QuickSalePage /> },
          { path: "sales", element: <SalesPage /> },
          { path: "reports", element: <ReportsPage /> },
          { path: "settings", element: <SettingsPage /> },
          { path: "orders", element: <OrdersPage /> },
          { path: "orders/:id", element: <OrderDetailPage /> },
          { path: "customers", element: <CustomersPage /> },
          { path: "customers/:id", element: <CustomerDetailPage /> },
          { path: "website", element: <ShowcasePage /> },
          { path: "website/popups", element: <PopupsPage /> },
          { path: "website/banners", element: <BannersPage /> },
          { path: "website/coupons", element: <CouponsPage /> },
          { path: "website/preorders", element: <PreOrdersPage /> },
          { path: "website/posters", element: <PostersPage /> },
          { path: "website/posters/:id", element: <PosterStudioPage /> },
          { path: "*", element: <ComingSoonPage title="Not found" phase="404" kind="website" /> },
        ],
      },
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);

// Installable app (public/sw.js): caches the app shell only, never /api/. Production builds only, so the dev
// server's hot reload is never served from a cache.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}
