import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ClipboardCopy,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Printer,
  ShieldBan,
  Truck,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { get, post } from "../../api/client";
import type { NextStep, OrderDetail } from "../../api/types";
import { ShoeThumb } from "../../components/shoe";
import {
  Button,
  Card,
  cx,
  ErrorState,
  errorText,
  IconButton,
  PageHeader,
  Sheet,
  Skeleton,
  useToast,
} from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { ago, dateAdBs, plural, rs, time } from "../../lib/format";
import { telHref } from "../../lib/orders";

import { StatusChip } from "../../components/OrderRow";
import { EditCourier } from "./detail/EditCourier";
import { EditDelivery } from "./detail/EditDelivery";
import { HoldCard } from "./detail/HoldCard";
import { NotesCard } from "./detail/NotesCard";
import { StepSheet } from "./detail/StepSheet";
import { TimelineItem } from "./detail/Timeline";

export function addressText(o: OrderDetail) {
  return [o.street, o.ward, o.city, o.district, `${o.province_label} Province`].filter(Boolean).join(", ");
}

export function OrderDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const nav = useNavigate();
  const { me } = useAuth();
  const key = ["order", id];
  const q = useQuery({ queryKey: key, queryFn: () => get<OrderDetail>(`/orders/${id}/`), refetchInterval: 30_000 });
  const [step, setStep] = useState<NextStep | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [proof, setProof] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editingCourier, setEditingCourier] = useState(false);

  const done = (o: OrderDetail, msg: string) => {
    qc.setQueryData(key, o);
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: ["orders-summary"] });
    void qc.invalidateQueries({ queryKey: ["stock-summary"] });
    toast({ text: msg, tone: "ok" });
  };
  const run = async (s: NextStep, extra: Record<string, unknown> = {}) => {
    setBusy(s.to);
    try {
      const o = await post<OrderDetail>(`/orders/${id}/transition/`, { to: s.to, ...extra });
      done(o, `${o.number}: ${o.status_label}`);
      setStep(null);
      return true;
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
      return false;
    } finally {
      setBusy(null);
    }
  };
  const extend = async (hours: number) => {
    setBusy("extend");
    try {
      done(await post<OrderDetail>(`/orders/${id}/extend/`, { hours }), `Hold extended by ${hours} h`);
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  if (q.isPending)
    return (
      <div className="page page--narrow">
        <Skeleton rows={5} height={120} />
      </div>
    );
  if (q.isError)
    return (
      <div className="page page--narrow">
        <ErrorState error={q.error} retry={() => q.refetch()} />
      </div>
    );
  const o = q.data;
  const copyAddress = async () => {
    const text = `${o.full_name}\n${o.phone}${o.alt_phone ? ` / ${o.alt_phone}` : ""}\n${addressText(o)}${o.delivery_note ? `\nNote: ${o.delivery_note}` : ""}`;
    try {
      await navigator.clipboard.writeText(text);
      toast({ text: "Address copied", tone: "ok" });
    } catch {
      toast({ text: "Couldn't copy. Select the address and copy it by hand.", tone: "error" });
    }
  };
  const holdOpen =
    ["new", "contacted", "payment_verified"].includes(o.status) && ["held", "expired"].includes(o.reservation);
  const notes = o.events.filter((e) => e.kind === "note");

  return (
    <div className="page order-page">
      <button type="button" className="back-link link" onClick={() => (history.length > 1 ? nav(-1) : nav("/orders"))}>
        <ArrowLeft size={16} aria-hidden /> Orders
      </button>
      <PageHeader
        title={o.number}
        meta={`Placed ${dateAdBs(o.placed_at, o.placed_at_bs)} · ${time(o.placed_at)}`}
        actions={
          <a
            className="ps-btn ps-btn--ghost"
            href={`/api/admin/orders/${o.id}/packing-slip/`}
            target="_blank"
            rel="noreferrer"
          >
            <Printer size={18} aria-hidden /> Packing slip
          </a>
        }
      >
        <div className="row-center" style={{ marginTop: 8 }}>
          <StatusChip status={o.status} label={o.status_label} />
          <span className="pay-chip">
            {o.payment_method_label} · {o.payment_status_label}
          </span>
          {o.customer_blocked && (
            <span className="status-chip status-chip--off">
              <ShieldBan size={12} aria-hidden /> Blocked customer
            </span>
          )}
        </div>
      </PageHeader>

      {o.next_steps.length > 0 && (
        <div className="next-steps">
          {o.next_steps.map((s) => (
            <Button
              key={s.to}
              variant={s.danger ? "ghost" : s === o.next_steps[0] ? "accent" : "ink"}
              className={cx("next-step", s.danger && "next-step--danger")}
              loading={busy === s.to}
              onClick={() => (s.needs ? setStep(s) : void run(s))}
            >
              {s.label}
            </Button>
          ))}
        </div>
      )}

      <div className="order-grid">
        <div className="stack">
          {holdOpen && <HoldCard o={o} busy={busy === "extend"} onExtend={extend} />}

          <Card
            title={plural(
              o.items.reduce((n, i) => n + i.qty, 0),
              "pair",
            )}
          >
            <ul className="order-items">
              {o.items.map((i) => (
                <li key={i.id} className="order-item">
                  <ShoeThumb image={i.image} alt={`${i.article_name} ${i.colour_name}`} size="md" />
                  <div className="grow">
                    <p className="muted small">{i.brand_name}</p>
                    <Link to={`/articles/${i.article_id}`} className="strong">
                      {i.article_name}
                    </Link>
                    <p className="small">
                      {i.colour_name} · <b>{i.size_label}</b>
                    </p>
                    <p className="muted small mono">{i.sku}</p>
                    {o.reservation === "expired" &&
                      i.available_now < i.qty &&
                      ["new", "contacted", "payment_verified"].includes(o.status) && (
                        <p className="field-error small">Sold out since the hold expired</p>
                      )}
                    {i.returned_qty > 0 && <p className="small neg">{i.returned_qty} returned</p>}
                  </div>
                  <div className="text-right">
                    <p className="ps-num strong">{rs(i.line_total_paisa)}</p>
                    <p className="muted small">
                      {i.qty} × {rs(i.unit_price_paisa)}
                    </p>
                    {i.unit_cost_paisa != null && <p className="muted small">cost {rs(i.unit_cost_paisa)}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <dl className="totals">
              <div>
                <dt>Shoes</dt>
                <dd>{rs(o.subtotal_paisa)}</dd>
              </div>
              <div>
                <dt>Delivery · {o.zone_label}</dt>
                <dd>{rs(o.delivery_paisa)}</dd>
              </div>
              {o.discount_paisa > 0 && (
                <div>
                  <dt>Discount</dt>
                  <dd>−{rs(o.discount_paisa)}</dd>
                </div>
              )}
              <div className="totals-grand">
                <dt>{o.payment_method === "cod" ? "To collect on delivery" : "Total"}</dt>
                <dd>{rs(o.total_paisa)}</dd>
              </div>
            </dl>
          </Card>

          <Card title="Payment" action={<span className="muted small">{o.payment_method_label}</span>}>
            {o.payment_method === "cod" ? (
              <p>
                The courier collects <b>{rs(o.total_paisa)}</b> in cash on delivery.
              </p>
            ) : (
              <>
                {o.payment_status === "verified" ? (
                  <p className="form-alert form-alert--ok">
                    Verified by {o.payment_verified_by_name ?? "staff"} · ref <b>{o.payment_reference}</b>
                    {o.payment_verified_at && ` · ${ago(o.payment_verified_at)}`}
                  </p>
                ) : (
                  <p className="muted">
                    Waiting for {rs(o.total_paisa)} by {o.payment_method_label}. Check your {o.payment_method_label}{" "}
                    account or bank, then press “Verify payment”.
                  </p>
                )}
                {o.proofs.length === 0 ? (
                  <p className="muted small">No screenshot uploaded yet.</p>
                ) : (
                  <ul className="proof-list">
                    {o.proofs.map((p, n) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          className="proof-thumb"
                          onClick={() => setProof(p.url)}
                          aria-label={`Open payment screenshot ${n + 1}`}
                        >
                          <img src={p.url} alt="" loading="lazy" />
                        </button>
                        <span className="muted small">{ago(p.uploaded_at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Card>

          <Card title="Timeline">
            <ol className="timeline">
              {o.events.map((e) => (
                <TimelineItem key={e.id} e={e} />
              ))}
            </ol>
          </Card>
        </div>

        <div className="stack">
          <Card
            title="Customer"
            action={
              <Link to={`/customers/${o.customer}`} className="link small">
                History
              </Link>
            }
          >
            <div className="customer-block">
              <p className="strong customer-name">{o.full_name}</p>
              <div className="call-row">
                <a href={telHref(o.phone)} className="ps-btn ps-btn--accent call-btn">
                  <Phone size={18} aria-hidden /> {o.phone}
                </a>
                {o.alt_phone && (
                  <a href={telHref(o.alt_phone)} className="ps-btn ps-btn--ghost call-btn">
                    <Phone size={18} aria-hidden /> {o.alt_phone}
                  </a>
                )}
              </div>
              {o.email && (
                <p className="small">
                  <a className="link" href={`mailto:${o.email}`}>
                    {o.email}
                  </a>
                </p>
              )}
              {o.customer_info && (
                <p className="muted small">
                  {plural(o.customer_info.orders_count, "order")} · {rs(o.customer_info.spent_paisa ?? 0)} spent · first
                  order {dateAdBs(o.customer_info.first_order_at ?? o.customer_info.created_at)}
                </p>
              )}
              {o.customer_info?.is_blocked && (
                <p className="form-alert">
                  Blocked{o.customer_info.blocked_reason ? `: ${o.customer_info.blocked_reason}` : ""}
                </p>
              )}
              {o.customer_info?.notes && (
                <p className="customer-note small">
                  <MessageSquare size={14} aria-hidden /> {o.customer_info.notes}
                </p>
              )}
            </div>
          </Card>

          <Card
            title="Deliver to"
            action={
              <div className="row-center">
                <IconButton label="Copy address" onClick={copyAddress}>
                  <ClipboardCopy size={18} aria-hidden />
                </IconButton>
                {["new", "contacted", "payment_verified", "confirmed"].includes(o.status) && (
                  <IconButton label="Edit delivery details" onClick={() => setEditing(true)}>
                    <Pencil size={18} aria-hidden />
                  </IconButton>
                )}
              </div>
            }
          >
            <address className="address">
              <MapPin size={18} aria-hidden className="muted" />
              <span>
                {o.street}
                {o.ward && <>, {o.ward}</>}
                <br />
                {o.city}, {o.district}
                <br />
                {o.province_label} Province
              </span>
            </address>
            <p className="row-center small">
              <Truck size={16} aria-hidden /> {o.zone_label}
            </p>
            {(o.courier_name || o.tracking_number) && (
              <p className="row-center small">
                <Truck size={16} aria-hidden /> <b>{o.courier_name || "Courier"}</b>
                {o.tracking_number && <span className="muted">· tracking {o.tracking_number}</span>}
              </p>
            )}
            {["confirmed", "packed", "out_for_delivery"].includes(o.status) && (
              <Button variant="ghost" size="sm" onClick={() => setEditingCourier(true)}>
                {o.courier_name || o.tracking_number ? "Change courier" : "Add courier"}
              </Button>
            )}
            {o.delivery_note && (
              <p className="customer-note small">
                <MessageSquare size={14} aria-hidden /> {o.delivery_note}
              </p>
            )}
            {me?.role === "owner" && o.source_ip && <p className="muted small">Placed from {o.source_ip}</p>}
          </Card>

          <NotesCard orderId={o.id} count={notes.length} onAdded={() => q.refetch()} />
        </div>
      </div>

      <StepSheet step={step} order={o} busy={busy !== null} onClose={() => setStep(null)} onRun={run} />
      <Sheet open={proof !== null} onClose={() => setProof(null)} title="Payment screenshot" wide>
        {proof && <img src={proof} alt="Payment screenshot uploaded by the customer" className="proof-full" />}
      </Sheet>
      {editingCourier && (
        <EditCourier
          o={o}
          onClose={() => setEditingCourier(false)}
          onSaved={(d) => {
            done(d, "Courier saved");
            setEditingCourier(false);
          }}
        />
      )}
      {editing && (
        <EditDelivery
          o={o}
          onClose={() => setEditing(false)}
          onSaved={(d) => {
            done(d, "Delivery details saved");
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
