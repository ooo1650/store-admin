import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { ClipboardCheck, PackagePlus, Search, SlidersHorizontal, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { get, qs, type Page } from "../../api/client";
import { useBrands, useCategories } from "../../api/queries";
import type { LowGroup, MovementType, VariantBrief } from "../../api/types";
import { MovementList } from "../../components/Movements";
import { ShoeThumb, Swatch } from "../../components/shoe";
import { Button, Card, cx, Empty, ErrorState, PageHeader, Skeleton, StockBadge, Tabs } from "../../components/ui";
import { sizeLabel } from "../../lib/format";
import { CountsList } from "./CountsList";

type View = "attention" | "all" | "movements" | "counts";

export function StockPage() {
  const [sp, setSp] = useSearchParams();
  const view = (sp.get("view") as View) || "attention";
  const low = useQuery({
    queryKey: ["stock-low"],
    queryFn: () => get<{ out: number; low: number; articles: LowGroup[] }>("/stock/variants/low/"),
  });
  return (
    <div className="page">
      <PageHeader
        title="Stock"
        actions={
          <>
            <Link to="/stock/adjust" className="ps-btn ps-btn--ghost">
              <SlidersHorizontal size={18} aria-hidden /> Adjust
            </Link>
            <Link to="/stock/receive" className="ps-btn ps-btn--accent">
              <PackagePlus size={18} aria-hidden /> Receive stock
            </Link>
          </>
        }
      />
      <Tabs
        label="Stock views"
        value={view}
        onChange={(v) => setSp({ view: v }, { replace: true })}
        tabs={[
          { id: "attention", label: "Needs attention", count: low.data ? low.data.out + low.data.low : undefined },
          { id: "all", label: "All sizes" },
          { id: "movements", label: "Movement log" },
          { id: "counts", label: "Stock counts" },
        ]}
      />
      <div className="tab-panel" role="tabpanel">
        {view === "attention" && <Attention q={low} />}
        {view === "all" && <AllSizes />}
        {view === "movements" && <MovementsView />}
        {view === "counts" && <CountsList />}
      </div>
    </div>
  );
}

function Attention({ q }: { q: UseQueryResult<{ out: number; low: number; articles: LowGroup[] }> }) {
  if (q.isPending) return <Skeleton rows={4} height={110} />;
  if (q.isError || !q.data) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  if (!q.data.articles.length)
    return (
      <Empty
        icon={<ClipboardCheck size={22} aria-hidden />}
        title="Every size is above its alert level"
        hint="Nothing low or sold out right now."
      />
    );
  return (
    <>
      <p className="muted small">
        <span className="dot dot--out" /> {q.data.out} sold out · <span className="dot dot--low" /> {q.data.low} low.
        Tap a size to receive more. The owner also gets this list by email at 9:00 every morning.
      </p>
      <ul className="attention-list">
        {q.data.articles.map((g) => (
          <li key={g.article.id} className="ps-card attention-card">
            <Link to={`/articles/${g.article.id}?tab=sizes`}>
              <ShoeThumb image={g.image} alt={g.article.name} size="md" />
            </Link>
            <div className="grow">
              <p className="muted small">{g.article.brand}</p>
              <Link to={`/articles/${g.article.id}?tab=sizes`} className="strong">
                {g.article.name}
              </Link>
              <ul className="attention-sizes">
                {g.sizes.map((s) => (
                  <li key={s.variant_id}>
                    <Link
                      to={`/stock/receive?variant=${s.variant_id}`}
                      className={cx("size-chip size-chip--lg", `size-chip--${s.status}`)}
                      title={`${s.colourway} ${sizeLabel(s.size_system, s.size_label)}: ${s.qty} left (alert at ${s.low_stock_level})`}
                    >
                      <span>{s.size_label}</span>
                      <small>{s.qty === 0 ? "out" : `${s.qty} left`}</small>
                      <span className="sr-only">{s.colourway}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {new Set(g.sizes.map((s) => s.colourway)).size > 1 && (
                <p className="muted small">{[...new Set(g.sizes.map((s) => s.colourway))].join(" · ")}</p>
              )}
            </div>
            <Link to={`/stock/receive?article=${g.article.id}`} className="ps-btn ps-btn--ghost ps-btn--sm">
              Receive
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function AllSizes() {
  const brands = useBrands();
  const cats = useCategories();
  const [f, setF] = useState({ q: "", brand: "", category: "", status: "", page: 1 });
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setF((x) => (x.q === term ? x : { ...x, q: term, page: 1 })), 250);
    return () => clearTimeout(t);
  }, [term]);
  const q = useQuery({
    queryKey: ["stock-variants", f],
    queryFn: () => get<Page<VariantBrief>>(`/stock/variants/${qs({ ...f, page_size: 50 })}`),
    placeholderData: (p) => p,
  });
  return (
    <>
      <div className="filters">
        <div className="search-box grow">
          <Search size={18} aria-hidden />
          <input
            className="ps-input search-input"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search shoe, colour, SKU, barcode"
            aria-label="Search sizes"
          />
        </div>
        <select
          className="ps-input filter-select"
          aria-label="Brand"
          value={f.brand}
          onChange={(e) => setF({ ...f, brand: e.target.value, page: 1 })}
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
          onChange={(e) => setF({ ...f, category: e.target.value, page: 1 })}
        >
          <option value="">All categories</option>
          {cats.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="chip-row" role="group" aria-label="Stock level">
          {[
            ["", "All"],
            ["ok", "In stock"],
            ["low", "Low"],
            ["out", "Sold out"],
          ].map(([k, v]) => (
            <button
              key={k}
              className="ps-chip"
              aria-pressed={f.status === k}
              onClick={() => setF({ ...f, status: k, page: 1 })}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
      {q.isPending ? (
        <Skeleton rows={6} height={52} />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : q.data.results.length === 0 ? (
        <Empty title="No sizes match" />
      ) : (
        <>
          <p className="muted small result-count">
            {q.data.count} sizes · {q.data.results.reduce((n, v) => n + v.quantity_on_hand, 0)} pairs on this page
          </p>
          <ul className="variant-list">
            {q.data.results.map((v) => {
              const st = v.quantity_on_hand <= 0 ? "out" : v.quantity_on_hand <= v.low_stock_level ? "low" : "ok";
              return (
                <li key={v.id} className="variant-row">
                  <ShoeThumb image={v.image} alt={v.article.name} size="sm" />
                  <div className="grow">
                    <p className="strong">
                      {v.article.name} <span className="muted">· {v.article.brand}</span>
                    </p>
                    <p className="muted small">
                      <Swatch hexes={v.colourway.hexes} size={10} /> {v.colourway.name} ·{" "}
                      <span className="mono">{v.sku}</span>
                    </p>
                  </div>
                  <span className="running-size">{sizeLabel(v.size_system, v.size_label)}</span>
                  <StockBadge status={st} qty={v.quantity_on_hand} />
                  <Link
                    to={`/stock/receive?variant=${v.id}`}
                    className="icon-btn"
                    aria-label={`Receive ${v.article.name} size ${v.size_label}`}
                  >
                    <PackagePlus size={18} />
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="pager">
            <Button
              size="sm"
              variant="ghost"
              disabled={!q.data.previous}
              onClick={() => setF({ ...f, page: f.page - 1 })}
            >
              Previous
            </Button>
            <span className="muted small">
              Page {f.page} of {Math.max(1, Math.ceil(q.data.count / 50))}
            </span>
            <Button size="sm" variant="ghost" disabled={!q.data.next} onClick={() => setF({ ...f, page: f.page + 1 })}>
              Next
            </Button>
          </div>
        </>
      )}
    </>
  );
}

const TYPES: { id: MovementType | ""; label: string }[] = [
  { id: "", label: "All" },
  { id: "received", label: "Received" },
  { id: "sold_in_shop", label: "Sold in shop" },
  { id: "damaged", label: "Damaged" },
  { id: "customer_return", label: "Returns" },
  { id: "count_correction", label: "Count corrections" },
];

function MovementsView() {
  const brands = useBrands();
  const [f, setF] = useState({ type: "", brand: "", from: "", to: "", q: "" });
  const [term, setTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setF((x) => ({ ...x, q: term })), 300);
    return () => clearTimeout(t);
  }, [term]);
  return (
    <Card>
      <div className="filters">
        <div className="search-box grow">
          <Search size={18} aria-hidden />
          <input
            className="ps-input search-input"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Shoe, SKU or reason"
            aria-label="Search movements"
          />
        </div>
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
        <input
          type="date"
          className="ps-input date-input"
          aria-label="From"
          value={f.from}
          onChange={(e) => setF({ ...f, from: e.target.value })}
        />
        <input
          type="date"
          className="ps-input date-input"
          aria-label="To"
          value={f.to}
          onChange={(e) => setF({ ...f, to: e.target.value })}
        />
      </div>
      <div className="chip-row" role="group" aria-label="Movement type">
        {TYPES.map((t) => (
          <button
            key={t.id}
            className="ps-chip"
            aria-pressed={f.type === t.id}
            onClick={() => setF({ ...f, type: t.id })}
          >
            {t.label}
          </button>
        ))}
      </div>
      <MovementList filters={f} />
      <p className="muted small">
        <Upload size={12} aria-hidden /> Adding many articles at once?{" "}
        <Link to="/stock/import" className="link">
          Import from a spreadsheet
        </Link>
        .
      </p>
    </Card>
  );
}
