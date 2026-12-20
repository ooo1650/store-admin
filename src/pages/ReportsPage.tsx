import { useQuery } from "@tanstack/react-query";
import { BarChart3, FileSpreadsheet, FileText, Snail } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { download, get, qs } from "../api/client";
import type { ImageUrls, ReportRow, ReportTotals } from "../api/types";
import { BarChart } from "../components/BarChart";
import { ShoeThumb } from "../components/shoe";
import { Button, Card, cx, Empty, errorText, ErrorState, PageHeader, Skeleton, Tabs, useToast } from "../components/ui";
import { useAuth } from "../lib/auth";
import { ktmToday, plural, rs } from "../lib/format";
import { useBrands, useCategories } from "../api/queries";

type Tab = "sales" | "top" | "dead" | "value" | "profit";
type Group = "day" | "brand" | "category" | "article" | "size" | "payment" | "channel";
const GROUPS: { id: Group; label: string }[] = [
  { id: "day", label: "By day" },
  { id: "brand", label: "Brand" },
  { id: "category", label: "Category" },
  { id: "article", label: "Article" },
  { id: "size", label: "Size" },
  { id: "payment", label: "Payment" },
  { id: "channel", label: "Channel" },
];
const PRESETS = [
  { id: "7", label: "7 days", from: () => ktmToday(-6), to: () => ktmToday() },
  { id: "30", label: "30 days", from: () => ktmToday(-29), to: () => ktmToday() },
  { id: "month", label: "This month", from: () => ktmToday().slice(0, 8) + "01", to: () => ktmToday() },
  { id: "90", label: "90 days", from: () => ktmToday(-89), to: () => ktmToday() },
];

export function ReportsPage() {
  const { isOwner } = useAuth();
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") as Tab) || "sales";
  const brands = useBrands();
  const cats = useCategories();
  const toast = useToast();
  const [f, setF] = useState({
    from: ktmToday(-29),
    to: ktmToday(),
    brand: "",
    category: "",
    channel: "",
    preset: "30",
  });
  const [group, setGroup] = useState<Group>("day");
  const filters = { from: f.from, to: f.to, brand: f.brand, category: f.category, channel: f.channel };

  const tabs: { id: Tab; label: string }[] = [
    { id: "sales", label: "Sales" },
    { id: "top", label: "Top sellers" },
    { id: "dead", label: "Dead stock" },
    ...(isOwner
      ? [
          { id: "profit" as Tab, label: "Gross profit" },
          { id: "value" as Tab, label: "Stock value" },
        ]
      : []),
  ];
  const path =
    tab === "sales"
      ? "/reports/sales/"
      : tab === "top"
        ? "/reports/top-sellers/"
        : tab === "dead"
          ? "/reports/dead-stock/"
          : tab === "value"
            ? "/reports/stock-value/"
            : "/reports/gross-profit/";
  const params =
    tab === "sales" || tab === "profit"
      ? { ...filters, group }
      : tab === "dead" || tab === "value"
        ? { brand: f.brand, category: f.category }
        : filters;
  const exportAs = (fmt: "xlsx" | "pdf") =>
    download(`${path}${qs({ ...params, export: fmt })}`, `report.${fmt}`).catch((e) =>
      toast({ text: errorText(e), tone: "error" }),
    );

  return (
    <div className="page">
      <PageHeader
        title="Reports"
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              icon={<FileSpreadsheet size={16} aria-hidden />}
              onClick={() => exportAs("xlsx")}
            >
              Excel
            </Button>
            <Button variant="ghost" size="sm" icon={<FileText size={16} aria-hidden />} onClick={() => exportAs("pdf")}>
              PDF
            </Button>
          </>
        }
      />
      <Tabs label="Report" value={tab} onChange={(t) => setSp({ tab: t }, { replace: true })} tabs={tabs} />

      <div className="filters report-filters">
        {tab !== "dead" && tab !== "value" && (
          <>
            <div className="chip-row" role="group" aria-label="Date range">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  className="ps-chip"
                  aria-pressed={f.preset === p.id}
                  onClick={() => setF({ ...f, preset: p.id, from: p.from(), to: p.to() })}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <input
              type="date"
              className="ps-input date-input"
              aria-label="From"
              value={f.from}
              max={f.to}
              onChange={(e) => setF({ ...f, from: e.target.value, preset: "" })}
            />
            <input
              type="date"
              className="ps-input date-input"
              aria-label="To"
              value={f.to}
              max={ktmToday()}
              onChange={(e) => setF({ ...f, to: e.target.value, preset: "" })}
            />
            <select
              className="ps-input filter-select"
              aria-label="Channel"
              value={f.channel}
              onChange={(e) => setF({ ...f, channel: e.target.value })}
            >
              <option value="">Shop + website</option>
              <option value="shop">Shop only</option>
              <option value="website">Website only</option>
            </select>
          </>
        )}
        <select
          className="ps-input filter-select"
          aria-label="Brand"
          value={f.brand}
          onChange={(e) => setF({ ...f, brand: e.target.value })}
        >
          <option value="">All brands</option>
          {brands.data?.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          className="ps-input filter-select"
          aria-label="Category"
          value={f.category}
          onChange={(e) => setF({ ...f, category: e.target.value })}
        >
          <option value="">All categories</option>
          {cats.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {(tab === "sales" || tab === "profit") && (
        <div className="chip-row" role="group" aria-label="Group by">
          {GROUPS.map((g) => (
            <button key={g.id} className="ps-chip" aria-pressed={group === g.id} onClick={() => setGroup(g.id)}>
              {g.label}
            </button>
          ))}
        </div>
      )}

      {tab === "sales" && <SalesReport path={path} params={params} group={group} profit={false} />}
      {tab === "profit" && isOwner && <SalesReport path={path} params={params} group={group} profit />}
      {tab === "top" && <TopSellers params={params} />}
      {tab === "dead" && <DeadStock params={params} />}
      {tab === "value" && isOwner && <StockValue params={params} />}
    </div>
  );
}

function SalesReport({
  path,
  params,
  group,
  profit,
}: {
  path: string;
  params: Record<string, string>;
  group: Group;
  profit: boolean;
}) {
  const q = useQuery({
    queryKey: ["report", path, params],
    queryFn: () =>
      get<{ rows: (ReportRow & { image?: ImageUrls | null })[]; totals: ReportTotals }>(`${path}${qs(params)}`),
    placeholderData: (p) => p,
  });
  if (q.isPending) return <Skeleton rows={5} height={48} />;
  if (q.isError) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const { rows, totals } = q.data;
  const showCost = totals.cost_paisa !== undefined;
  return (
    <div className="stack">
      <div className="kpi-row">
        <div className="kpi ps-card">
          <p className="kpi-label">Revenue</p>
          <p className="kpi-value ps-display ps-num">{rs(totals.revenue_paisa)}</p>
          <p className="kpi-sub">{plural(totals.sales, "sale")}</p>
        </div>
        <div className="kpi ps-card">
          <p className="kpi-label">Pairs sold</p>
          <p className="kpi-value ps-display ps-num">{totals.qty}</p>
          <p className="kpi-sub">avg {totals.qty ? rs(Math.round(totals.revenue_paisa / totals.qty)) : "–"} / pair</p>
        </div>
        {showCost && (
          <div className="kpi ps-card">
            <p className="kpi-label">Gross profit</p>
            <p className="kpi-value ps-display ps-num">{rs(totals.profit_paisa)}</p>
            <p className="kpi-sub">
              {totals.margin_pct ?? "–"}% margin · cost {rs(totals.cost_paisa)}
            </p>
          </div>
        )}
      </div>
      {group === "day" && totals.qty > 0 && (
        <Card title={profit ? "Gross profit by day" : "Revenue by day"}>
          <BarChart
            title={profit ? "Gross profit by day" : "Revenue by day"}
            data={rows.map((r) => ({
              key: String(r.key),
              label: r.label,
              value: profit ? (r.profit_paisa ?? 0) : r.revenue_paisa,
              sub: plural(r.qty, "pair"),
            }))}
          />
        </Card>
      )}
      <Card>
        {totals.qty === 0 ? (
          <Empty
            icon={<BarChart3 size={22} aria-hidden />}
            title="No sales in this range"
            hint="Try a longer date range or remove filters."
          />
        ) : (
          <div className="table-wrap">
            <table className="table table--stack">
              <thead>
                <tr>
                  <th>{GROUPS.find((g) => g.id === group)?.label.replace("By ", "")}</th>
                  <th className="num">Pairs</th>
                  <th className="num">Revenue</th>
                  {showCost && (
                    <>
                      <th className="num">Cost</th>
                      <th className="num">Gross profit</th>
                      <th className="num">Margin</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows
                  .filter((r) => group === "day" || r.qty > 0)
                  .map((r) => (
                    <tr key={String(r.key)}>
                      <th scope="row">
                        {group === "article" ? (
                          <span className="row-center">
                            <ShoeThumb image={r.image} alt={r.label} size="xs" />
                            <span>
                              <span className="muted small block">{r.brand}</span>
                              {r.label}
                            </span>
                          </span>
                        ) : (
                          r.label
                        )}
                      </th>
                      <td data-label="Pairs" className="num">
                        {r.qty}
                      </td>
                      <td data-label="Revenue" className="num">
                        {rs(r.revenue_paisa)}
                      </td>
                      {showCost && (
                        <>
                          <td data-label="Cost" className="num muted">
                            {rs(r.cost_paisa)}
                          </td>
                          <td data-label="Gross profit" className="num">
                            {rs(r.profit_paisa)}
                          </td>
                          <td data-label="Margin" className="num muted">
                            {r.revenue_paisa ? `${Math.round((100 * (r.profit_paisa ?? 0)) / r.revenue_paisa)}%` : "–"}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
              </tbody>
              <tfoot>
                <tr>
                  <th>Total</th>
                  <td data-label="Pairs" className="num">
                    {totals.qty}
                  </td>
                  <td data-label="Revenue" className="num">
                    {rs(totals.revenue_paisa)}
                  </td>
                  {showCost && (
                    <>
                      <td data-label="Cost" className="num">
                        {rs(totals.cost_paisa)}
                      </td>
                      <td data-label="Gross profit" className="num">
                        {rs(totals.profit_paisa)}
                      </td>
                      <td data-label="Margin" className="num">
                        {totals.margin_pct ?? "–"}%
                      </td>
                    </>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function TopSellers({ params }: { params: Record<string, string> }) {
  const q = useQuery({
    queryKey: ["report-top", params],
    queryFn: () =>
      get<{ rows: (ReportRow & { image: ImageUrls | null })[] }>(
        `/reports/top-sellers/${qs({ ...params, limit: 20 })}`,
      ),
    placeholderData: (p) => p,
  });
  if (q.isPending) return <Skeleton rows={5} height={64} />;
  if (q.isError) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (!q.data.rows.length) return <Empty title="No sales in this range" />;
  const max = q.data.rows[0].qty;
  return (
    <Card>
      <ol className="top-list top-list--wide">
        {q.data.rows.map((r, i) => (
          <li key={String(r.key)} className="top-row">
            <span className="top-rank ps-display">{i + 1}</span>
            <ShoeThumb image={r.image} alt={r.label} size="sm" />
            <span className="grow">
              <span className="block strong">{r.label}</span>
              <span className="block muted small">
                {r.brand} · {rs(r.revenue_paisa)}
              </span>
              <span className="meter" aria-hidden>
                <span style={{ width: `${(100 * r.qty) / max}%` }} />
              </span>
            </span>
            <span className="text-right">
              <b className="block ps-num">{r.qty}</b>
              <span className="muted small">pairs</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

type DeadRow = {
  key: number;
  label: string;
  brand: string;
  pairs: number;
  value_at_price_paisa: number;
  value_at_cost_paisa?: number;
  last_sold: string | null;
  days_since_sale: number | null;
  image: ImageUrls | null;
};
function DeadStock({ params }: { params: Record<string, string> }) {
  const q = useQuery({
    queryKey: ["report-dead", params],
    queryFn: () => get<{ days: number; rows: DeadRow[] }>(`/reports/dead-stock/${qs(params)}`),
  });
  if (q.isPending) return <Skeleton rows={4} height={64} />;
  if (q.isError) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (!q.data.rows.length)
    return (
      <Empty
        icon={<Snail size={22} aria-hidden />}
        title={`No dead stock`}
        hint={`Every article in stock sold at least once in the last ${q.data.days} days.`}
      />
    );
  return (
    <Card
      title={`No sale in ${q.data.days} days · ${plural(q.data.rows.length, "article")} · ${rs(q.data.rows.reduce((n, r) => n + r.value_at_price_paisa, 0))} at price`}
    >
      <ul className="variant-list">
        {q.data.rows.map((r) => (
          <li key={r.key} className="variant-row">
            <ShoeThumb image={r.image} alt={r.label} size="sm" />
            <div className="grow">
              <p className="strong">{r.label}</p>
              <p className="muted small">
                {r.brand} · {r.last_sold ? `last sold ${r.days_since_sale} days ago` : "never sold"}
              </p>
            </div>
            <span className="text-right">
              <b className="block ps-num">{plural(r.pairs, "pair")}</b>
              <span className="muted small">
                {rs(r.value_at_price_paisa)}
                {r.value_at_cost_paisa !== undefined && ` · cost ${rs(r.value_at_cost_paisa)}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small">
        Ideas: a sale price, moving them to the front table, or featuring them on the website.
      </p>
    </Card>
  );
}

function StockValue({ params }: { params: Record<string, string> }) {
  type V = { label: string; pairs: number; value_at_cost_paisa: number; value_at_price_paisa: number };
  const q = useQuery({
    queryKey: ["report-value", params],
    queryFn: () => get<{ rows: V[]; totals: Omit<V, "label"> }>(`/reports/stock-value/${qs(params)}`),
  });
  if (q.isPending) return <Skeleton rows={4} height={48} />;
  if (q.isError) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const t = q.data.totals;
  return (
    <div className="stack">
      <div className="kpi-row">
        <div className="kpi ps-card">
          <p className="kpi-label">At cost</p>
          <p className="kpi-value ps-display ps-num">{rs(t.value_at_cost_paisa)}</p>
          <p className="kpi-sub">{plural(t.pairs, "pair")} in stock</p>
        </div>
        <div className="kpi ps-card">
          <p className="kpi-label">At selling price</p>
          <p className="kpi-value ps-display ps-num">{rs(t.value_at_price_paisa)}</p>
          <p className="kpi-sub">potential margin {rs(t.value_at_price_paisa - t.value_at_cost_paisa)}</p>
        </div>
      </div>
      <Card>
        {!q.data.rows.length ? (
          <Empty title="No stock" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Brand</th>
                  <th className="num">Pairs</th>
                  <th className="num">At cost</th>
                  <th className="num">At price</th>
                </tr>
              </thead>
              <tbody>
                {q.data.rows.map((r) => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    <td className="num">{r.pairs}</td>
                    <td className="num">{rs(r.value_at_cost_paisa)}</td>
                    <td className={cx("num", "muted")}>{rs(r.value_at_price_paisa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
