import { axisOf, rubber, shouldFinish, Velocity } from "@premium-shoe/brand/gestures";
import { AlertTriangle, Inbox, Loader2, RotateCw, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ApiError } from "../api/client";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "ink" | "accent" | "ghost" | "danger";
  size?: "sm" | "md";
  loading?: boolean;
  icon?: ReactNode;
};
export function Button({
  variant = "ink",
  size = "md",
  loading,
  icon,
  children,
  className,
  disabled,
  ...rest
}: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx("ps-btn", variant !== "ink" && `ps-btn--${variant}`, size === "sm" && "ps-btn--sm", className)}
    >
      {loading ? <Loader2 size={16} className="spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button {...rest} aria-label={label} title={label} className={cx("icon-btn", className)}>
      {children}
    </button>
  );
}

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
  children: (id: string, describedBy?: string) => ReactNode;
  className?: string;
};
export function Field({ label, error, hint, children, className }: FieldProps) {
  const id = useId();
  const desc = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cx("field", error && "field--error", className)}>
      <label htmlFor={id}>{label}</label>
      {children(id, desc)}
      {error ? (
        <p id={`${id}-err`} className="field-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({
  label,
  error,
  hint,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {(id, d) => (
        <input id={id} aria-describedby={d} aria-invalid={!!error || undefined} className="ps-input" {...rest} />
      )}
    </Field>
  );
}

export function Select({
  label,
  error,
  hint,
  children,
  className,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; error?: string; hint?: string }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {(id, d) => (
        <select id={id} aria-describedby={d} aria-invalid={!!error || undefined} className="ps-input" {...rest}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function TextArea({
  label,
  error,
  hint,
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; error?: string; hint?: string }) {
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {(id, d) => <textarea id={id} aria-describedby={d} className="ps-input" {...rest} />}
    </Field>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  hint?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="toggle-row">
      <div>
        <label htmlFor={id} className="toggle-label">
          {label}
        </label>
        {hint && <p className="field-hint">{hint}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className="switch"
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

/* ---------- list states: loading / empty / error ---------- */

export function Skeleton({ rows = 4, height = 64 }: { rows?: number; height?: number }) {
  return (
    <div className="skeleton-list" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="ps-skeleton" style={{ height }} />
      ))}
    </div>
  );
}

export function SkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="article-grid" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="article-card">
          <div className="ps-skeleton" style={{ aspectRatio: "1", borderRadius: 16 }} />
          <div className="ps-skeleton" style={{ height: 14, width: "40%", marginTop: 12 }} />
          <div className="ps-skeleton" style={{ height: 18, width: "80%", marginTop: 8 }} />
        </div>
      ))}
    </div>
  );
}

export function Empty({
  icon,
  title,
  hint,
  action,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="state-panel">
      <div className="state-icon">{icon ?? <Inbox size={22} aria-hidden />}</div>
      <p className="state-title">{title}</p>
      {hint && <p className="state-hint">{hint}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, retry, compact }: { error: unknown; retry?: () => void; compact?: boolean }) {
  const msg = error instanceof ApiError ? error.message : "Something went wrong.";
  return (
    <div className={cx("state-panel state-panel--error", compact && "state-panel--compact")} role="alert">
      <div className="state-icon">
        <AlertTriangle size={20} aria-hidden />
      </div>
      <p className="state-title">{msg}</p>
      {retry && (
        <Button variant="ghost" size="sm" icon={<RotateCw size={16} aria-hidden />} onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Renders loading / error / empty / content for a react-query result. */
export function QueryState<T>({
  q,
  empty,
  loading,
  children,
}: {
  q: { isPending: boolean; isError: boolean; error: unknown; data: T | undefined; refetch: () => unknown };
  empty?: (d: T) => ReactNode | false;
  loading?: ReactNode;
  children: (d: T) => ReactNode;
}) {
  if (q.isPending) return <>{loading ?? <Skeleton />}</>;
  if (q.isError || q.data === undefined) return <ErrorState error={q.error} retry={() => q.refetch()} />;
  const e = empty?.(q.data);
  if (e) return <>{e}</>;
  return <>{children(q.data)}</>;
}

/* ---------- page header, card, badge, tabs ---------- */

export function PageHeader({
  title,
  meta,
  actions,
  children,
}: {
  title: string;
  /** facts about this record (date placed, scope · status), shown under the title. Not a section label. */
  meta?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1 className="ps-display page-title">{title}</h1>
        {meta && <p className="page-meta">{meta}</p>}
        {children}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Card({
  title,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("ps-card card", className)}>
      {(title || action) && (
        <div className="card-head">
          {title && <h2 className="card-title">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StockBadge({ status, qty }: { status: "ok" | "low" | "out"; qty?: number }) {
  const label = status === "out" ? "Sold out" : status === "low" ? "Low" : "In stock";
  return (
    <span
      className={cx(
        "ps-badge",
        status === "out" ? "ps-badge--danger" : status === "low" ? "ps-badge--low" : "ps-badge--in",
      )}
    >
      {qty !== undefined ? `${qty} · ${label}` : label}
    </span>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          className="tab"
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.count !== undefined && <span className="tab-count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- sheet / modal ---------- */

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // keep the content while the closing transition plays (sheet-toasts.css), then drop it
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    // after a drag, the close transition starts from where the finger let go
    if (!open) for (const k of ["transform", "transition", "--sheet-dim"]) d.style.removeProperty(k);
    if (!open && d.open) d.close();
    if (open) return;
    const t = window.setTimeout(() => setShown(false), 160);
    return () => window.clearTimeout(t);
  }, [open]);
  useSheetDrag(ref, open, onClose);
  return (
    <dialog
      ref={ref}
      className={cx("sheet", wide && "sheet--wide")}
      onClose={onClose}
      onCancel={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
    >
      {shown && (
        <div className="sheet-inner">
          <div className="sheet-head">
            <h2 className="card-title">{title}</h2>
            <IconButton label="Close" onClick={onClose}>
              <X size={20} />
            </IconButton>
          </div>
          <div className="sheet-body">{children}</div>
          {footer && <div className="sheet-foot">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

/** Phones: pull the bottom sheet down to close it (by its head, or from the content once that is scrolled to the
 *  top). Follows the finger, the backdrop fades with it; past a quarter of its height or a flick closes, less springs
 *  back. Thresholds: packages/brand/gestures.ts (same feel as the website's sheets). */
function useSheetDrag(ref: React.RefObject<HTMLDialogElement | null>, open: boolean, onClose: () => void) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const d = ref.current;
    if (!open || !d || !window.matchMedia("(max-width: 599px)").matches) return;
    let g: { y0: number; x0: number; on: boolean; dist: number; vel: Velocity } | null = null;
    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      const skip = (e.target as Element).closest("input, textarea, select, canvas");
      g =
        e.touches.length === 1 && !skip
          ? { x0: t.clientX, y0: t.clientY, on: false, dist: 0, vel: new Velocity() }
          : null;
    };
    const move = (e: TouchEvent) => {
      if (!g) return;
      const t = e.touches[0];
      const dy = t.clientY - g.y0;
      if (!g.on) {
        const a = axisOf(t.clientX - g.x0, dy);
        if (!a) return;
        const body = d.querySelector<HTMLElement>(".sheet-body");
        const inBody = !!body?.contains(e.target as Node);
        if (a !== "y" || (inBody && (body!.scrollTop > 0 || dy < 0))) {
          g = null;
          return;
        }
        g.on = true;
        d.style.transition = "none";
      }
      if (e.cancelable) e.preventDefault();
      g.dist = dy > 0 ? dy : rubber(dy, d.offsetHeight);
      g.vel.add(dy);
      d.style.transform = `translateY(${g.dist}px)`;
      d.style.setProperty("--sheet-dim", String(1 - Math.max(0, g.dist) / d.offsetHeight));
    };
    const end = () => {
      if (!g?.on) {
        g = null;
        return;
      }
      const done = shouldFinish(g.dist, d.offsetHeight, g.vel.get());
      g = null;
      if (done) return close.current();
      d.style.transition = "transform var(--ps-dur-spring) var(--ps-spring)";
      d.style.removeProperty("transform");
      d.style.removeProperty("--sheet-dim");
      window.setTimeout(() => d.style.removeProperty("transition"), 500);
    };
    d.addEventListener("touchstart", start, { passive: true });
    d.addEventListener("touchmove", move, { passive: false });
    d.addEventListener("touchend", end);
    d.addEventListener("touchcancel", end);
    return () => {
      d.removeEventListener("touchstart", start);
      d.removeEventListener("touchmove", move);
      d.removeEventListener("touchend", end);
      d.removeEventListener("touchcancel", end);
    };
  }, [ref, open]);
}

/* ---------- toasts ---------- */

type Toast = { id: number; text: string; tone: "ok" | "error"; action?: { label: string; run: () => void } };
const ToastCtx = createContext<(t: Omit<Toast, "id">) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-2), { ...t, id }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), t.action ? 8000 : 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx("toast", t.tone === "error" && "toast--error")}>
            <span>{t.text}</span>
            {t.action && (
              <button
                className="toast-action"
                onClick={() => {
                  t.action!.run();
                  setItems((s) => s.filter((x) => x.id !== t.id));
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function errorText(e: unknown): string {
  return e instanceof ApiError ? e.message : "Something went wrong.";
}
