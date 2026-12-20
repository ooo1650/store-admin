import { Check, FileImage, ShieldBan, Timer } from "lucide-react";
import { Link } from "react-router";
import type { OrderListItem } from "../api/types";
import { ago, dateAdBs, plural, rs } from "../lib/format";
import { STATUS_TONE, useCountdown } from "../lib/orders";
import { ShoeThumb } from "./shoe";
import { cx } from "./ui";

export function StatusChip({ status, label }: { status: string; label: string }) {
  return <span className={cx("status-chip", `status-chip--${STATUS_TONE[status] ?? "work"}`)}>{label}</span>;
}

export function HoldChip({ order }: { order: Pick<OrderListItem, "status" | "reservation" | "reserved_until"> }) {
  const live = ["new", "contacted"].includes(order.status) && order.reservation === "held";
  const c = useCountdown(live ? order.reserved_until : null);
  if (order.reservation === "expired" && ["new", "contacted", "payment_verified"].includes(order.status)) {
    return (
      <span className="hold-chip hold-chip--over">
        <Timer size={13} aria-hidden /> Hold expired
      </span>
    );
  }
  if (!c) return null;
  return (
    <span className={cx("hold-chip", c.urgent && "hold-chip--urgent")}>
      <Timer size={13} aria-hidden /> {c.text}
    </span>
  );
}

export function OrderRow({ o }: { o: OrderListItem }) {
  return (
    <Link to={`/orders/${o.id}`} className="order-row ps-card">
      <ShoeThumb image={o.image} alt={o.summary} size="md" />
      <div className="grow order-row-main">
        <div className="order-row-top">
          <b className="order-number">{o.number}</b>
          <StatusChip status={o.status} label={o.status_label} />
          {o.customer_blocked && (
            <span className="status-chip status-chip--off">
              <ShieldBan size={12} aria-hidden /> Blocked
            </span>
          )}
        </div>
        <p className="strong order-name">
          {o.full_name} <span className="muted">· {o.city}</span>
        </p>
        <p className="muted small order-summary">
          {o.summary} · {plural(o.pairs, "pair")}
        </p>
        <div className="order-row-meta">
          <span className="pay-chip">
            {o.payment_method_label}
            {o.has_proof && o.payment_status !== "verified" && (
              <>
                <FileImage size={13} aria-hidden /> screenshot
              </>
            )}
            {o.payment_status === "verified" && (
              <>
                <Check size={13} aria-hidden /> paid
              </>
            )}
          </span>
          <HoldChip order={o} />
        </div>
      </div>
      <div className="order-row-side">
        <b className="ps-num">{rs(o.total_paisa)}</b>
        <span className="muted small" title={dateAdBs(o.placed_at, o.placed_at_bs)}>
          {ago(o.placed_at)}
        </span>
      </div>
    </Link>
  );
}
