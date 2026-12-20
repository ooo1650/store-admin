import { useQuery } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { type Page, get, post, qs } from "../../api/client";
import { useBrands, useCategories } from "../../api/queries";
import type { StockCount } from "../../api/types";
import { Button, Card, cx, Empty, ErrorState, errorText, Select, Skeleton, useToast } from "../../components/ui";
import { dateAdBs, plural } from "../../lib/format";

export const STATUS: Record<StockCount["status"], string> = {
  open: "In progress",
  finished: "Finished",
  cancelled: "Cancelled",
};

export function CountsList() {
  const nav = useNavigate();
  const toast = useToast();
  const brands = useBrands();
  const cats = useCategories();
  const [brand, setBrand] = useState("");
  const [cat, setCat] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["counts"],
    queryFn: () => get<Page<StockCount>>(`/stock/counts/${qs({ page_size: 50 })}`),
  });
  const start = async () => {
    setBusy(true);
    try {
      const c = await post<StockCount>("/stock/counts/", {
        brand: brand ? Number(brand) : null,
        category: cat ? Number(cat) : null,
      });
      nav(`/stock/counts/${c.id}`);
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack">
      <Card title="Start a stock count">
        <p className="muted small">
          Pick what you're counting today. Everyone sees the expected pairs per size and types what's on the shelf.
          Finishing writes a correction for each difference.
        </p>
        <div className="filters">
          <Select label="Brand" value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">All brands</option>
            {brands.data?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Select label="Category" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">All categories</option>
            {cats.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Button variant="accent" loading={busy} onClick={start} className="align-end">
            Start count
          </Button>
        </div>
      </Card>
      <Card title="Counts">
        {q.isPending ? (
          <Skeleton rows={3} height={56} />
        ) : q.isError ? (
          <ErrorState error={q.error} retry={() => q.refetch()} />
        ) : q.data.results.length === 0 ? (
          <Empty
            icon={<ClipboardList size={22} aria-hidden />}
            title="No counts yet"
            hint="Count one brand at a time to keep it quick."
          />
        ) : (
          <ul className="simple-list">
            {q.data.results.map((c) => (
              <li key={c.id}>
                <Link to={`/stock/counts/${c.id}`} className="simple-row">
                  <span className="grow">
                    <b>
                      C{String(c.id).padStart(4, "0")} · {c.scope_label}
                    </b>
                    <span className="block muted small">
                      {dateAdBs(c.started_at, c.started_at_bs)} · {c.started_by_name} · {c.progress.counted}/
                      {c.progress.total} counted
                      {c.status === "finished" && ` · ${plural(c.progress.differences, "difference")}`}
                    </span>
                  </span>
                  <span
                    className={cx(
                      "ps-badge",
                      c.status === "open"
                        ? "ps-badge--low"
                        : c.status === "finished"
                          ? "ps-badge--in"
                          : "ps-badge--out",
                    )}
                  >
                    {STATUS[c.status]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
