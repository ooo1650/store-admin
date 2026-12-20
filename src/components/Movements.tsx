import { useInfiniteQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, History } from "lucide-react";
import { get, qs, type Page } from "../api/client";
import type { Movement } from "../api/types";
import { dateAdBs, rs, sizeLabel, time } from "../lib/format";
import { ShoeThumb, Swatch } from "./shoe";
import { Button, cx, Empty, ErrorState, Skeleton } from "./ui";

export function MovementList({
  filters,
  showShoe = true,
}: {
  filters: Record<string, string | number | undefined>;
  showShoe?: boolean;
}) {
  const q = useInfiniteQuery({
    queryKey: ["movements", filters],
    queryFn: ({ pageParam }) =>
      get<Page<Movement>>(`/stock/movements/${qs({ ...filters, page: pageParam, page_size: 30 })}`),
    initialPageParam: 1,
    getNextPageParam: (last, all) => (last.next ? all.length + 1 : undefined),
  });
  if (q.isPending) return <Skeleton rows={5} height={56} />;
  if (q.isError) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const rows = q.data.pages.flatMap((p) => p.results);
  if (!rows.length)
    return (
      <Empty
        icon={<History size={22} aria-hidden />}
        title="No stock movements"
        hint="Receipts, sales, adjustments and counts appear here."
      />
    );
  let lastDay = "";
  return (
    <div>
      <ul className="ledger">
        {rows.map((m) => {
          const day = dateAdBs(m.created_at, m.created_at_bs);
          const header = day !== lastDay ? (lastDay = day) : null;
          return (
            <li key={m.id}>
              {header && <p className="ledger-day">{header}</p>}
              <div className="ledger-row">
                <span className={cx("ledger-qty ps-num", m.qty > 0 ? "pos" : "neg")}>
                  {m.qty > 0 ? <ArrowDownLeft size={14} aria-hidden /> : <ArrowUpRight size={14} aria-hidden />}
                  {m.qty > 0 ? `+${m.qty}` : m.qty}
                </span>
                {showShoe && <ShoeThumb image={m.variant.image} alt={m.variant.article.name} size="xs" />}
                <span className="grow ledger-main">
                  <span className="block">
                    <b>
                      {m.type_label}
                      {m.is_reversal ? " (undo)" : ""}
                    </b>
                    {showShoe && <> · {m.variant.article.name}</>}
                  </span>
                  <span className="block muted small">
                    <Swatch hexes={m.variant.colourway.hexes} size={10} /> {m.variant.colourway.name} ·{" "}
                    {sizeLabel(m.variant.size_system, m.variant.size_label)}
                    {m.reason && <> · {m.reason}</>}
                    {m.unit_cost_paisa != null && m.type === "received" && <> · cost {rs(m.unit_cost_paisa)}</>}
                  </span>
                </span>
                <span className="ledger-side">
                  <span className="block ps-num">→ {m.balance_after}</span>
                  <span className="block muted small">
                    {time(m.created_at)} · {m.user}
                  </span>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {q.hasNextPage && (
        <div className="center-row">
          <Button variant="ghost" loading={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
