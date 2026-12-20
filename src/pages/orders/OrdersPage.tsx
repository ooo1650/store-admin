import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bell, BellOff, Inbox, Search, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { get, type Page, qs } from "../../api/client";
import type { OrderListItem } from "../../api/types";
import { Button, Empty, ErrorState, IconButton, PageHeader, QueryState, Skeleton, Tabs } from "../../components/ui";
import { useOrderSound, useOrderSummary } from "../../lib/orders";

import { OrderRow } from "../../components/OrderRow";

export function SoundToggle() {
  const [on, set] = useOrderSound();
  return (
    <IconButton
      label={on ? "Turn off new-order sound" : "Turn on new-order sound"}
      onClick={() => set(!on)}
      className="sound-toggle"
      aria-pressed={on}
      title={on ? "Sound on for new orders" : "Sound off"}
    >
      {on ? <Bell size={20} aria-hidden /> : <BellOff size={20} aria-hidden />}
    </IconButton>
  );
}

export const EMPTY_TEXT: Record<string, [string, string]> = {
  new: ["No new orders", "New website orders land here. Call the customer, then mark them contacted."],
  contacted: ["Nobody waiting to confirm", "Cash-on-delivery orders you've called show up here."],
  awaiting_payment: ["Nobody owes a payment", "eSewa, Khalti and bank orders wait here until you verify the money."],
  payment_verified: ["Nothing to confirm", "Paid orders wait here for you to confirm them."],
  confirmed: ["Nothing to pack", "Confirmed orders show up here."],
  packed: ["Nothing packed", "Packed orders wait here for the courier."],
  out_for_delivery: ["Nothing on the road", "Orders with the courier show up here."],
  delivered: ["No deliveries yet", ""],
  cancelled: ["No cancelled orders", ""],
  returned: ["No returns", ""],
  all: ["No orders yet", "Orders from the website will appear here."],
};

export function OrdersPage() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get("tab") ?? "new";
  const params = {
    tab: tab === "all" ? undefined : tab,
    q: sp.get("q") ?? "",
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
    page: sp.get("page") ?? "1",
  };
  const [term, setTerm] = useState(params.q);
  const summary = useOrderSummary();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== "page") next.delete("page");
    setSp(next, { replace: true });
  };
  useEffect(() => {
    const t = setTimeout(() => term !== params.q && set("q", term.trim()), 300);
    return () => clearTimeout(t);
  }, [term]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = useQuery({
    queryKey: ["orders", params],
    queryFn: () => get<Page<OrderListItem>>(`/orders/${qs({ ...params, page_size: 30 })}`),
    placeholderData: keepPreviousData,
    refetchInterval: 20_000,
  });
  const tabs = useMemo(
    () => [
      ...(summary.data?.tabs ?? []).map((t) => ({ id: t.key, label: t.label, count: t.count })),
      { id: "all", label: "All", count: summary.data?.all },
    ],
    [summary.data],
  );
  const [emptyTitle, emptyHint] = EMPTY_TEXT[tab] ?? EMPTY_TEXT.all;
  const filtered = Boolean(params.q || params.from || params.to);

  return (
    <div className="page">
      <PageHeader
        title="Orders"
        actions={
          <>
            <SoundToggle />
            <Link to="/customers" className="ps-btn ps-btn--ghost">
              <Users size={18} aria-hidden /> Customers
            </Link>
          </>
        }
      />
      {summary.isError ? (
        <ErrorState error={summary.error} retry={() => summary.refetch()} compact />
      ) : (
        <Tabs
          label="Order status"
          tabs={tabs.length > 1 ? tabs : [{ id: tab, label: "Loading…" }]}
          value={tab}
          onChange={(v) => set("tab", v === "new" ? "" : v)}
        />
      )}
      <div className="filters">
        <label className="search-box grow">
          <Search size={18} aria-hidden />
          <span className="sr-only">Search orders</span>
          <input
            className="ps-input search-input"
            type="search"
            placeholder="Name, phone or order number"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
        <label className="sr-only" htmlFor="o-from">
          From
        </label>
        <input
          id="o-from"
          className="ps-input date-input"
          type="date"
          value={params.from}
          onChange={(e) => set("from", e.target.value)}
          aria-label="From date"
        />
        <label className="sr-only" htmlFor="o-to">
          To
        </label>
        <input
          id="o-to"
          className="ps-input date-input"
          type="date"
          value={params.to}
          onChange={(e) => set("to", e.target.value)}
          aria-label="To date"
        />
        {filtered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setTerm("");
              setSp(tab === "new" ? {} : { tab });
            }}
          >
            Clear
          </Button>
        )}
      </div>
      <QueryState
        q={q}
        loading={<Skeleton rows={5} height={104} />}
        empty={(d) =>
          d.count === 0 &&
          (filtered ? (
            <Empty
              icon={<Search size={22} aria-hidden />}
              title="No orders match"
              hint="Try another name, phone or date."
            />
          ) : (
            <Empty icon={<Inbox size={22} aria-hidden />} title={emptyTitle} hint={emptyHint} />
          ))
        }
      >
        {(d) => (
          <>
            <ul className="order-list">
              {d.results.map((o) => (
                <li key={o.id}>
                  <OrderRow o={o} />
                </li>
              ))}
            </ul>
            {(d.next || d.previous) && (
              <div className="pager">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!d.previous}
                  onClick={() => set("page", String(Number(params.page) - 1))}
                >
                  Previous
                </Button>
                <span className="muted small">
                  Page {params.page} of {Math.ceil(d.count / 30)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!d.next}
                  onClick={() => set("page", String(Number(params.page) + 1))}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}
