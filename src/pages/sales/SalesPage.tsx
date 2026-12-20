import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Receipt, Undo2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { get, post, qs, type Page } from "../../api/client";
import type { Sale } from "../../api/types";
import { ShoeThumb } from "../../components/shoe";
import { Button, cx, Empty, ErrorState, errorText, PageHeader, Skeleton, useToast } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { ktmToday, plural, rs, sizeLabel, time } from "../../lib/format";
import { PAY } from "./QuickSalePage";

export function SalesPage() {
  const { isOwner } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [day, setDay] = useState(ktmToday());
  const q = useQuery({
    queryKey: ["sales", day],
    queryFn: () => get<Page<Sale>>(`/sales/${qs({ from: day, to: day, page_size: 200 })}`),
    refetchInterval: 30_000,
  });
  const undo = async (s: Sale) => {
    const reason = prompt(
      `Undo sale ${s.number} (${rs(s.total_paisa)})? Stock will be put back. Reason:`,
      "Wrong size rung up",
    );
    if (reason === null) return;
    try {
      await post(`/sales/${s.id}/undo/`, { reason });
      toast({ text: `Sale ${s.number} undone`, tone: "ok" });
      ["sales", "dashboard", "stock-summary", "articles"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    }
  };
  const done = q.data?.results.filter((s) => s.status === "completed") ?? [];
  return (
    <div className="page">
      <PageHeader
        title="Shop sales"
        actions={
          <Link to="/sell" className="ps-btn ps-btn--accent">
            New sale
          </Link>
        }
      >
        <div className="row-center">
          <input
            type="date"
            className="ps-input date-input"
            value={day}
            max={ktmToday()}
            onChange={(e) => setDay(e.target.value || ktmToday())}
            aria-label="Day"
          />
          {q.data && (
            <span className="muted small">
              {plural(done.length, "sale")} ·{" "}
              {plural(
                done.reduce((n, s) => n + s.pairs, 0),
                "pair",
              )}{" "}
              · <b>{rs(done.reduce((n, s) => n + s.total_paisa, 0))}</b>
            </span>
          )}
        </div>
      </PageHeader>
      {q.isPending ? (
        <Skeleton rows={4} height={88} />
      ) : q.isError ? (
        <ErrorState error={q.error} retry={() => q.refetch()} />
      ) : q.data.results.length === 0 ? (
        <Empty
          icon={<Receipt size={22} aria-hidden />}
          title="No sales on this day"
          action={
            <Link to="/sell" className="ps-btn ps-btn--sm">
              Record a sale
            </Link>
          }
        />
      ) : (
        <ul className="sale-list">
          {q.data.results.map((s) => (
            <li key={s.id} className={cx("ps-card sale-card", s.status === "undone" && "sale-card--undone")}>
              <div className="sale-head">
                <span className="strong">{s.number}</span>
                <span className="muted small">
                  {time(s.sold_at)} · {s.sold_by_name} · {PAY.find((p) => p.id === s.payment_method)?.label}
                  {s.customer_name && ` · ${s.customer_name}`}
                </span>
                <span className="grow" />
                {s.status === "undone" ? (
                  <span className="ps-badge ps-badge--out">Undone by {s.undone_by_name}</span>
                ) : (
                  <b className="ps-num">{rs(s.total_paisa)}</b>
                )}
              </div>
              <ul className="sale-lines">
                {s.lines.map((l) => (
                  <li key={l.id}>
                    <ShoeThumb image={l.variant.image} alt={l.variant.article.name} size="xs" />
                    <span className="grow">
                      {l.variant.article.name} · {l.variant.colourway.name} ·{" "}
                      {sizeLabel(l.variant.size_system, l.variant.size_label)}
                      {l.qty > 1 && ` × ${l.qty}`}
                    </span>
                    <span className="ps-num small">
                      {rs(l.unit_price_paisa)}
                      {l.unit_price_paisa < l.list_price_paisa && <span className="muted"> ({l.price_reason})</span>}
                    </span>
                  </li>
                ))}
              </ul>
              {isOwner && s.can_undo && (
                <Button size="sm" variant="ghost" icon={<Undo2 size={16} aria-hidden />} onClick={() => undo(s)}>
                  Undo (within 10 min)
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
