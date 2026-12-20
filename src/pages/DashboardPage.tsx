import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  ClipboardList,
  Package,
  PackagePlus,
  PhoneCall,
  Snail,
  TrendingUp,
  Wallet,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { get } from "../api/client";
import type { Dashboard, Period } from "../api/types";
import { BarChart, SplitBar } from "../components/BarChart";
import { ShoeThumb } from "../components/shoe";
import { Card, cx, Empty, ErrorState, PageHeader, Skeleton } from "../components/ui";
import { useAuth } from "../lib/auth";
import { dateAdBs, pct, plural, rs } from "../lib/format";

function Kpi({ label, p, compare }: { label: string; p: Period; compare: string }) {
  const c = p.revenue_change_pct;
  const up = c !== null && c >= 0;
  return (
    <div className="kpi ps-card">
      <p className="kpi-label">{label}</p>
      <p className="kpi-value ps-display ps-num">{rs(p.revenue_paisa)}</p>
      <p className="kpi-sub ps-num">
        {plural(p.qty, "pair")} · {plural(p.sales, "sale")}
      </p>
      <p className={cx("kpi-change", c === null ? "" : up ? "kpi-change--up" : "kpi-change--down")}>
        {c === null ? (
          <span className="muted">No sales {compare}</span>
        ) : (
          <>
            {up ? <ArrowUpRight size={16} aria-hidden /> : <ArrowDownRight size={16} aria-hidden />}
            <span>
              {pct(c)} vs {compare}
            </span>
            <span className="sr-only">({rs(p.prev_revenue_paisa)})</span>
          </>
        )}
      </p>
      {p.profit_paisa !== undefined && <p className="kpi-profit muted small">Gross profit {rs(p.profit_paisa)}</p>}
    </div>
  );
}

export function DashboardPage() {
  const { me } = useAuth();
  const q = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => get<Dashboard>("/dashboard/"),
    refetchInterval: 60_000,
  });
  const d = q.data;
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kathmandu" }).format(new Date()),
  );
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="page">
      <PageHeader
        meta={d ? dateAdBs(d.today, d.today_bs) : " "}
        title={`${greet}${me?.full_name ? `, ${me.full_name.split(" ")[0]}` : ""}`}
        actions={
          <Link to="/sell" className="ps-btn ps-btn--accent">
            <Zap size={18} aria-hidden /> Quick sale
          </Link>
        }
      />

      {q.isPending ? (
        <div className="dash-grid">
          <Skeleton rows={3} height={140} />
          <Skeleton rows={2} height={200} />
        </div>
      ) : q.isError || !d ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : (
        <div className="dash">
          <div className="kpi-row">
            <Kpi label="Today" p={d.periods.today} compare="yesterday" />
            <Kpi label="This week" p={d.periods.week} compare="last week" />
            <Kpi label="This month" p={d.periods.month} compare="last month" />
          </div>

          <nav className="order-strip" aria-label="Web orders">
            <OrderStat
              to="/orders"
              n={d.orders.new_today}
              label="new orders today"
              icon={<ClipboardList size={18} aria-hidden />}
            />
            <OrderStat
              to="/orders?tab=new"
              n={d.orders.waiting_call}
              label="waiting for a call"
              icon={<PhoneCall size={18} aria-hidden />}
              hot
            />
            <OrderStat
              to="/orders?tab=awaiting_payment"
              n={d.orders.awaiting_payment}
              label="awaiting payment"
              icon={<Wallet size={18} aria-hidden />}
            />
            <OrderStat
              to="/orders?tab=confirmed"
              n={d.orders.to_pack}
              label="to pack"
              icon={<Package size={18} aria-hidden />}
            />
          </nav>

          <div className="dash-grid">
            <Card
              title="Sales, last 30 days"
              className="span-2"
              action={
                <Link to="/reports" className="link small">
                  Reports
                </Link>
              }
            >
              {d.trend.every((t) => t.revenue_paisa === 0) ? (
                <Empty
                  icon={<TrendingUp size={22} aria-hidden />}
                  title="No sales in the last 30 days"
                  hint="Record a sale and it shows up here."
                />
              ) : (
                <BarChart
                  title="Daily revenue, last 30 days"
                  data={d.trend.map((t) => ({
                    key: t.date,
                    label: t.label,
                    value: t.revenue_paisa,
                    sub: plural(t.qty, "pair"),
                  }))}
                />
              )}
            </Card>

            <Card title="Shop vs website" action={<span className="muted small">This month</span>}>
              <SplitBar
                parts={d.channels.map((c) => ({
                  key: c.channel,
                  label: c.label,
                  value: c.revenue_paisa,
                  tone: c.channel === "shop" ? 1 : 2,
                }))}
              />
              <Link to="/orders?tab=new" className="pending-orders">
                <ClipboardList size={18} aria-hidden />
                <span>
                  <b>{d.orders.waiting_call}</b> {d.orders.waiting_call === 1 ? "order" : "orders"} waiting for a call
                </span>
                <span className="muted small">
                  {d.orders.on_the_way} on the way · {d.orders.to_confirm} to confirm
                </span>
              </Link>
            </Card>

            <Card
              title="Running out"
              className="span-2"
              action={
                <Link to="/stock?view=attention" className="link small">
                  {d.stock_alerts.out} sold out · {d.stock_alerts.low} low
                </Link>
              }
            >
              {d.running_out.length === 0 ? (
                <Empty title="Nothing is running low" hint="Every size is above its alert level." />
              ) : (
                <ul className="running-list">
                  {d.running_out.map((r) => (
                    <li key={r.variant_id}>
                      <Link
                        to={`/stock/receive?variant=${r.variant_id}`}
                        className="running-row"
                        title="Receive stock for this size"
                      >
                        <ShoeThumb image={r.image} alt={r.article} size="sm" />
                        <span className="grow">
                          <span className="block strong">{r.article}</span>
                          <span className="block muted small">
                            {r.brand} · {r.colourway}
                          </span>
                        </span>
                        <span className="running-size">{r.size}</span>
                        <span className={cx("ps-badge", r.qty === 0 ? "ps-badge--danger" : "ps-badge--low")}>
                          {r.qty === 0 ? "Sold out" : `${r.qty} left`}
                        </span>
                        <PackagePlus size={18} className="muted" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Top 5 articles" action={<span className="muted small">Last 30 days</span>}>
              {d.top_articles.length === 0 ? (
                <Empty title="No sales yet" />
              ) : (
                <ol className="top-list">
                  {d.top_articles.map((t, i) => (
                    <li key={t.id}>
                      <Link to={`/articles/${t.id}`} className="top-row">
                        <span className="top-rank ps-display">{i + 1}</span>
                        <ShoeThumb image={t.image} alt={t.name} size="sm" />
                        <span className="grow">
                          <span className="block strong">{t.name}</span>
                          <span className="block muted small">{t.brand}</span>
                        </span>
                        <span className="text-right">
                          <b className="block ps-num">{t.qty}</b>
                          <span className="muted small">pairs</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
            </Card>

            <Card
              title={`Dead stock · no sale in ${d.dead_stock.days} days`}
              className="span-3"
              action={
                <Link to="/reports?tab=dead" className="link small">
                  See all
                </Link>
              }
            >
              {d.dead_stock.articles === 0 ? (
                <Empty
                  icon={<Snail size={22} aria-hidden />}
                  title="No dead stock"
                  hint={`Every article sold at least once in ${d.dead_stock.days} days.`}
                />
              ) : (
                <>
                  <p className="muted small">
                    {plural(d.dead_stock.articles, "article")} · {plural(d.dead_stock.pairs, "pair")} ·{" "}
                    {rs(d.dead_stock.value_at_price_paisa)} at selling price
                  </p>
                  <ul className="dead-row">
                    {d.dead_stock.top.map((t) => (
                      <li key={t.key}>
                        <Link to={`/articles/${t.key}`} className="dead-card">
                          <ShoeThumb image={t.image} alt={t.label} size="md" />
                          <span className="strong">{t.label}</span>
                          <span className="muted small">
                            {t.brand} · {plural(t.pairs, "pair")}
                          </span>
                          <span className="muted small">
                            {t.last_sold ? `Last sold ${t.days_since_sale} days ago` : "Never sold"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function OrderStat({
  to,
  n,
  label,
  icon,
  hot,
}: {
  to: string;
  n: number;
  label: string;
  icon: ReactNode;
  hot?: boolean;
}) {
  return (
    <Link to={to} className={cx("order-stat", hot && n > 0 && "order-stat--hot")}>
      <span className="order-stat-icon">{icon}</span>
      <b className="ps-num">{n}</b>
      <span className="muted small">{label}</span>
    </Link>
  );
}
