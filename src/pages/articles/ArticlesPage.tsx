import { useQuery } from "@tanstack/react-query";
import { Plus, Search, ShoppingBag, SlidersHorizontal, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { get, qs, type Page } from "../../api/client";
import type { ArticleListItem } from "../../api/types";
import { ShoeThumb, SizeStrip, Swatch } from "../../components/shoe";
import { Button, Empty, ErrorState, PageHeader, SkeletonGrid } from "../../components/ui";
import { rs } from "../../lib/format";

import { useBrands, useCategories } from "../../api/queries";
import { STATUS_LABEL } from "../../lib/labels";

export function ArticlesPage() {
  const [sp, setSp] = useSearchParams();
  const [term, setTerm] = useState(sp.get("q") ?? "");
  const [showFilters, setShowFilters] = useState(false); // phones: brand/category/status/stock folded behind one button
  const brands = useBrands();
  const cats = useCategories();
  const params = {
    q: sp.get("q") ?? "",
    brand: sp.get("brand") ?? "",
    category: sp.get("category") ?? "",
    status: sp.get("status") ?? "",
    stock: sp.get("stock") ?? "",
    page: sp.get("page") ?? "1",
  };
  const activeFilters = [params.brand, params.category, params.status, params.stock].filter(Boolean).length;
  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    if (k !== "page") n.delete("page");
    setSp(n, { replace: true });
  };
  useEffect(() => {
    const t = setTimeout(() => term !== params.q && set("q", term.trim()), 250);
    return () => clearTimeout(t);
  });

  const q = useQuery({
    queryKey: ["articles", params],
    queryFn: () => get<Page<ArticleListItem>>(`/articles/${qs({ ...params, page_size: 24 })}`),
    placeholderData: (p) => p,
  });
  const filtered = Object.entries(params).some(([k, v]) => k !== "page" && v);

  return (
    <div className="page">
      <PageHeader
        title="Articles"
        actions={
          <>
            <Link to="/stock/import" className="ps-btn ps-btn--ghost">
              <Upload size={18} aria-hidden /> Import
            </Link>
            <Link to="/articles/new" className="ps-btn ps-btn--accent">
              <Plus size={18} aria-hidden /> New article
            </Link>
          </>
        }
      />

      <div className="filters">
        <div className="search-box grow">
          <Search size={18} aria-hidden />
          <input
            className="ps-input search-input"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search name, brand, colour, SKU"
            aria-label="Search articles"
          />
        </div>
        <button
          type="button"
          className="ps-chip chip-lg filters-toggle"
          aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal size={16} aria-hidden /> Filters
          {activeFilters > 0 && <span className="nav-badge nav-badge--accent">{activeFilters}</span>}
        </button>
        <div className="filters-more" data-open={showFilters || undefined}>
          <select
            className="ps-input filter-select"
            aria-label="Brand"
            value={params.brand}
            onChange={(e) => set("brand", e.target.value)}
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
            value={params.category}
            onChange={(e) => set("category", e.target.value)}
          >
            <option value="">All categories</option>
            {cats.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            className="ps-input filter-select"
            aria-label="Status"
            value={params.status}
            onChange={(e) => set("status", e.target.value)}
          >
            <option value="">Active (not archived)</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <div className="chip-row" role="group" aria-label="Stock filter">
            {[
              ["", "All stock"],
              ["low", "Low"],
              ["out", "Sold out sizes"],
            ].map(([k, v]) => (
              <button key={k} className="ps-chip" aria-pressed={params.stock === k} onClick={() => set("stock", k)}>
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {q.isPending ? (
        <SkeletonGrid />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : q.data.results.length === 0 ? (
        filtered ? (
          <Empty
            icon={<Search size={22} aria-hidden />}
            title="No articles match these filters"
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTerm("");
                  setSp({});
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <Empty
            icon={<ShoppingBag size={22} aria-hidden />}
            title="No articles yet"
            hint="Add your first shoe, or import a spreadsheet."
            action={
              <Link to="/articles/new" className="ps-btn ps-btn--accent ps-btn--sm">
                New article
              </Link>
            }
          />
        )
      ) : (
        <>
          <p className="muted small result-count">{q.data.count} articles</p>
          <ul className="article-grid">
            {q.data.results.map((a) => (
              <li key={a.id}>
                <Link to={`/articles/${a.id}`} className="article-card">
                  <div className="article-photo">
                    <ShoeThumb image={a.main_image} alt={a.name} size="fill" />
                    {a.status !== "live" && <span className="ps-badge article-status">{STATUS_LABEL[a.status]}</span>}
                  </div>
                  <p className="article-brand">{a.brand_name}</p>
                  <p className="article-name">{a.name}</p>
                  <div className="article-meta">
                    <span className="price">
                      {a.sale_price_paisa !== null ? (
                        <>
                          <b className="sale">{rs(a.sale_price_paisa)}</b>{" "}
                          <s className="muted">{rs(a.base_price_paisa)}</s>
                        </>
                      ) : (
                        <b>{rs(a.base_price_paisa)}</b>
                      )}
                    </span>
                    <span className="swatches">
                      {a.swatches.slice(0, 4).map((s) => (
                        <Swatch key={s.id} hexes={s.hexes} title={s.name} />
                      ))}
                    </span>
                  </div>
                  <SizeStrip sizes={a.sizes} />
                </Link>
              </li>
            ))}
          </ul>
          {(q.data.next || q.data.previous) && (
            <div className="pager">
              <Button
                variant="ghost"
                size="sm"
                disabled={!q.data.previous}
                onClick={() => set("page", String(Number(params.page) - 1))}
              >
                Previous
              </Button>
              <span className="muted small">
                Page {params.page} of {Math.ceil(q.data.count / 24)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={!q.data.next}
                onClick={() => set("page", String(Number(params.page) + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
