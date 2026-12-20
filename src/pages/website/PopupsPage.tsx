import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { get } from "../../api/client";
import type { Popup, PopupKind } from "../../api/website";
import {
  Button,
  Empty,
  PageHeader,
  QueryState,
  Select,
  Sheet,
  Skeleton,
  TextArea,
  TextInput,
} from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { ImageField, LinkFields, LiveChip, ScheduleFields, WebsiteTabs } from "./shared";
import { useSave } from "./useSaveItem";

export const POPUP_KIND: Record<PopupKind, string> = {
  new_arrival: "New arrival",
  offer: "Offer",
  preorder: "Pre-order",
  announcement: "Announcement",
};

export const FREQ = { once: "Once per visitor", daily: "Once a day", every_visit: "Every visit" };

export const POP_KEY = ["website", "popups"];

export function PopupsPage() {
  const q = useQuery({ queryKey: POP_KEY, queryFn: () => get<Popup[]>("/website/popups/") });
  const [editing, setEditing] = useState<Popup | "new" | null>(null);
  const liveFirst = q.data?.find((p) => p.live_state === "live");
  return (
    <div className="page">
      <PageHeader
        title="Website"
        actions={
          <Button variant="accent" icon={<Plus size={18} aria-hidden />} onClick={() => setEditing("new")}>
            New pop-up
          </Button>
        }
      />
      <WebsiteTabs />
      <p className="muted small" style={{ marginBottom: 16 }}>
        Only one pop-up shows at a time: the live one with the highest priority that the visitor hasn&apos;t closed.
        Pop-ups never appear on checkout.
      </p>
      <QueryState
        q={q}
        loading={<Skeleton rows={3} height={72} />}
        empty={(d) =>
          d.length === 0 && (
            <Empty
              icon={<MessageSquare size={22} aria-hidden />}
              title="No pop-ups yet"
              hint="Announce a new arrival, an offer or a pre-order."
              action={
                <Button variant="accent" onClick={() => setEditing("new")}>
                  New pop-up
                </Button>
              }
            />
          )
        }
      >
        {(d) => (
          <ul className="simple-list">
            {d.map((p) => (
              <li key={p.id} className="promo-row">
                <button
                  type="button"
                  className="slide-thumb slide-thumb--sq"
                  onClick={() => setEditing(p)}
                  aria-label={`Edit ${p.title}`}
                >
                  {p.image ? <img src={p.image.w400} alt="" /> : <MessageSquare size={20} aria-hidden />}
                </button>
                <div className="grow" style={{ minWidth: 0 }}>
                  <button type="button" className="link strong" onClick={() => setEditing(p)}>
                    {p.title}
                  </button>
                  <p className="small muted">
                    {POPUP_KIND[p.kind]} · {p.pages === "home" ? "Home page" : "All pages"} · after {p.delay_seconds}s ·{" "}
                    {FREQ[p.frequency]} · priority {p.priority}
                  </p>
                  <div className="chip-row">
                    <LiveChip state={p.live_state} starts={p.starts_at} ends={p.ends_at} />
                    {liveFirst?.id === p.id && <span className="status-chip status-chip--new">Showing now</span>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      {editing && <PopupEditor item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export type PopupForm = Pick<
  Popup,
  | "kind"
  | "title"
  | "text"
  | "pages"
  | "delay_seconds"
  | "frequency"
  | "priority"
  | "button_text"
  | "link_type"
  | "link_value"
  | "is_active"
  | "starts_at"
  | "ends_at"
  | "image_alt"
>;

export const blankPopup: PopupForm = {
  kind: "new_arrival",
  title: "",
  text: "",
  pages: "home",
  delay_seconds: 3,
  frequency: "once",
  priority: 0,
  button_text: "Shop now",
  link_type: "collection",
  link_value: "new",
  is_active: true,
  starts_at: null,
  ends_at: null,
  image_alt: "",
};

export function PopupEditor({ item, onClose }: { item: Popup | null; onClose: () => void }) {
  const { isOwner } = useAuth();
  const [saved, setSaved] = useState<Popup | null>(item);
  const [f, setF] = useState<PopupForm>(item ? { ...blankPopup, ...item } : blankPopup);
  const s = useSave<Popup>("/website/popups/", POP_KEY);
  const set = (p: Partial<PopupForm>) => setF((x) => ({ ...x, ...p }));
  const go = async (close: boolean) => {
    const r = await s.save(saved, f);
    if (r) {
      setSaved(r);
      if (close) onClose();
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={saved ? "Edit pop-up" : "New pop-up"}
      wide
      footer={
        <div className="form-actions">
          <Button variant="accent" loading={s.busy} onClick={() => go(true)}>
            Save
          </Button>
          {!saved && (
            <Button variant="ghost" loading={s.busy} onClick={() => go(false)}>
              Save and add picture
            </Button>
          )}
          {saved && isOwner && (
            <Button
              variant="danger"
              icon={<Trash2 size={16} aria-hidden />}
              onClick={async () => {
                if (await s.remove(saved, "pop-up")) onClose();
              }}
            >
              Delete
            </Button>
          )}
        </div>
      }
    >
      <div className="editor-split">
        <div className="stack">
          <div className="form-grid">
            <Select label="Type" value={f.kind} onChange={(e) => set({ kind: e.target.value as PopupKind })}>
              {Object.entries(POPUP_KIND).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <TextInput
              label="Title"
              required
              maxLength={80}
              value={f.title}
              error={s.errors.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          </div>
          <TextArea
            label="Text"
            maxLength={300}
            rows={3}
            value={f.text}
            onChange={(e) => set({ text: e.target.value })}
          />
          <ImageField
            image={saved?.image ?? null}
            uploadPath={saved ? `/website/popups/${saved.id}/image/` : null}
            onUploaded={(it) => {
              setSaved(it as Popup);
              s.refresh();
            }}
            hint="Portrait works best, e.g. 800 × 1000."
            ratio="4 / 5"
          />
          <LinkFields value={f} onChange={(v) => set(v)} errors={s.errors} />
          <div className="form-grid">
            <Select
              label="Show on"
              value={f.pages}
              onChange={(e) => set({ pages: e.target.value as PopupForm["pages"] })}
            >
              <option value="home">Home page only</option>
              <option value="all">All pages (never checkout)</option>
            </Select>
            <Select
              label="How often per visitor"
              value={f.frequency}
              onChange={(e) => set({ frequency: e.target.value as PopupForm["frequency"] })}
            >
              {Object.entries(FREQ).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <TextInput
              label="Delay (seconds)"
              type="number"
              min={0}
              max={120}
              value={f.delay_seconds}
              error={s.errors.delay_seconds}
              onChange={(e) => set({ delay_seconds: Math.max(0, Math.min(120, Number(e.target.value) || 0)) })}
            />
            <TextInput
              label="Priority"
              type="number"
              min={0}
              max={100}
              value={f.priority}
              hint="Highest wins when two are live"
              onChange={(e) => set({ priority: Math.max(0, Number(e.target.value) || 0) })}
            />
          </div>
          <ScheduleFields value={f} onChange={(v) => set(v)} errors={s.errors} />
        </div>
        <div className="preview-pane">
          <span className="small strong">Preview</span>
          <div className="popup-preview">
            {saved?.image && <img src={saved.image.w400} alt="" />}
            <div className="stack-sm">
              <b className="ps-display" style={{ fontSize: 28 }}>
                {f.title || "Title"}
              </b>
              {f.text && <span className="small">{f.text}</span>}
              <div className="chip-row">
                {f.link_type !== "none" && <span className="slide-preview-btn">{f.button_text || "Shop now"} →</span>}
                <span className="small muted">No thanks</span>
              </div>
            </div>
          </div>
          <p className="small muted">
            Closes with ×, Esc, the backdrop or “No thanks”. Once closed it isn&apos;t shown again (
            {FREQ[f.frequency].toLowerCase()}).
          </p>
        </div>
      </div>
    </Sheet>
  );
}
