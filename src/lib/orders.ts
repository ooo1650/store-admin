import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { get } from "../api/client";
import type { OrderSummary } from "../api/types";

/** Inbox counts for the live badge. Polled every 20 s (and when the tab regains focus). */
export function useOrderSummary() {
  return useQuery({
    queryKey: ["orders-summary"],
    queryFn: () => get<OrderSummary>("/orders/summary/"),
    refetchInterval: 20_000,
    refetchIntervalInBackground: true,
  });
}

const SOUND_KEY = "ps-order-sound";
export const getOrderSound = () => localStorage.getItem(SOUND_KEY) !== "off";

export function useOrderSound(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(getOrderSound);
  const set = (v: boolean) => {
    localStorage.setItem(SOUND_KEY, v ? "on" : "off");
    setOn(v);
    if (v) chime(); // preview, and unlocks audio on browsers that need a tap first
  };
  return [on, set];
}

let ctx: AudioContext | null = null;
/** A soft two-note chime made with Web Audio (no sound file to download). */
export function chime() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime;
    for (const [i, freq] of [659.25, 987.77].entries()) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = t + i * 0.16;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.65);
    }
  } catch {
    /* audio not available: the badge and toast still show */
  }
}

/** Calls onNew when a newer order than any seen in this browser arrives. Remembers across reloads. */
export function useNewOrderAlert(onNew: (latest: NonNullable<OrderSummary["latest"]>) => void) {
  const q = useOrderSummary();
  const seen = useRef<number | null>(null);
  const cb = useRef(onNew);
  cb.current = onNew;
  useEffect(() => {
    const latest = q.data?.latest;
    if (!latest) return;
    const stored = Number(localStorage.getItem("ps-last-order") || 0);
    if (seen.current === null) seen.current = Math.max(stored, latest.id); // first load: don't ring for old orders
    if (latest.id > seen.current) {
      seen.current = latest.id;
      cb.current(latest);
    }
    localStorage.setItem("ps-last-order", String(seen.current));
  }, [q.data?.latest]);
  return q;
}

/** "Hold ends in 3 h 12 min" / "Hold expired", re-rendering every 30 s. */
export function useCountdown(iso: string | null | undefined): { text: string; urgent: boolean; over: boolean } | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  if (!iso) return null;
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return { text: "Hold expired", urgent: true, over: true };
  const mins = Math.floor(ms / 60_000);
  const h = Math.floor(mins / 60),
    m = mins % 60;
  return { text: h >= 1 ? `${h} h ${m} min left` : `${m} min left`, urgent: h < 6, over: false };
}

export const STATUS_TONE: Record<string, "new" | "work" | "done" | "off"> = {
  new: "new",
  contacted: "work",
  payment_verified: "work",
  confirmed: "work",
  packed: "work",
  out_for_delivery: "work",
  delivered: "done",
  cancelled: "off",
  returned: "off",
};

export const telHref = (phone: string) => `tel:+977${phone}`;
