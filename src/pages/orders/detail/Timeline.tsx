import { Check, Clock, FileImage, Inbox, MessageSquare, Pencil, Timer, Undo2 } from "lucide-react";
import type { OrderEvent } from "../../../api/types";
import { cx } from "../../../components/ui";
import { dateAdBs, time } from "../../../lib/format";

export const EVENT_ICON: Record<string, typeof Clock> = {
  placed: Inbox,
  status: Check,
  payment: Check,
  proof: FileImage,
  reservation: Timer,
  return: Undo2,
  note: MessageSquare,
  edit: Pencil,
};

export function TimelineItem({ e }: { e: OrderEvent }) {
  const Icon = EVENT_ICON[e.kind] ?? Clock;
  const title =
    e.kind === "status" ? (STATUS_TEXT[e.to_status] ?? e.to_status) : e.kind === "note" ? "Note" : e.kind_label;
  return (
    <li className={cx("timeline-item", `timeline-item--${e.kind}`)}>
      <span className="timeline-dot" aria-hidden>
        <Icon size={14} />
      </span>
      <div className="grow">
        <p className="small">
          <b>{title}</b> <span className="muted">· {e.by}</span>
        </p>
        {e.text && <p className={cx("small", e.kind !== "note" && "muted")}>{e.text}</p>}
      </div>
      <time className="muted small" dateTime={e.created_at} title={dateAdBs(e.created_at, e.created_at_bs)}>
        {dateAdBs(e.created_at, e.created_at_bs).split(" (")[0]} {time(e.created_at)}
      </time>
    </li>
  );
}

export const STATUS_TEXT: Record<string, string> = {
  contacted: "Customer contacted",
  payment_verified: "Payment verified",
  confirmed: "Order confirmed",
  packed: "Packed",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};
