import { Timer } from "lucide-react";
import type { OrderDetail } from "../../../api/types";
import { Button, cx } from "../../../components/ui";
import { dateAdBs, time } from "../../../lib/format";
import { useCountdown } from "../../../lib/orders";

export function HoldCard({ o, busy, onExtend }: { o: OrderDetail; busy: boolean; onExtend: (h: number) => void }) {
  const c = useCountdown(o.reservation === "held" ? o.reserved_until : null);
  const expired = o.reservation === "expired";
  const paid = o.status === "payment_verified";
  return (
    <div className={cx("hold-card", (expired || c?.urgent) && "hold-card--urgent")}>
      <Timer size={22} aria-hidden />
      <div className="grow">
        <p className="strong">
          {expired
            ? "Hold expired: pairs are back on sale"
            : paid
              ? "Pairs held until you confirm"
              : `Pairs held · ${c?.text ?? ""}`}
        </p>
        <p className="muted small">
          {expired
            ? "Extend to reserve them again (if they're still in stock)."
            : paid
              ? "Paid orders keep their hold."
              : `Until ${o.reserved_until ? `${dateAdBs(o.reserved_until)} ${time(o.reserved_until)}` : "–"}. Unconfirmed orders release their pairs automatically.`}
        </p>
      </div>
      {!paid && (
        <div className="row-center">
          <Button size="sm" variant="ghost" loading={busy} onClick={() => onExtend(24)}>
            +24 h
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onExtend(48)}>
            +48 h
          </Button>
        </div>
      )}
    </div>
  );
}
