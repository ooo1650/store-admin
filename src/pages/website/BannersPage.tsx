import { useQuery } from "@tanstack/react-query";
import { Megaphone, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { get } from "../../api/client";
import type { Banner } from "../../api/website";
import { Button, Empty, PageHeader, QueryState, Select, Sheet, Skeleton, TextInput } from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { ImageField, LinkFields, LiveChip, ScheduleFields, WebsiteTabs } from "./shared";
import { useSave } from "./useSaveItem";

export const BAN_KEY = ["website", "banners"];

export function BannersPage() {
  const q = useQuery({ queryKey: BAN_KEY, queryFn: () => get<Banner[]>("/website/banners/") });
  const [editing, setEditing] = useState<Banner | { kind: "bar" | "banner" } | null>(null);
  return (
    <div className="page">
      <PageHeader
        title="Website"
        actions={
          <div className="form-actions">
            <Button variant="accent" icon={<Plus size={18} aria-hidden />} onClick={() => setEditing({ kind: "bar" })}>
              New offer bar
            </Button>
            <Button
              variant="ghost"
              icon={<Plus size={18} aria-hidden />}
              onClick={() => setEditing({ kind: "banner" })}
            >
              New banner
            </Button>
          </div>
        }
      />
      <WebsiteTabs />
      <p className="muted small" style={{ marginBottom: 16 }}>
        <b>Offer bar</b>: the thin line above the header on every page (one at a time, highest priority). <b>Banners</b>
        : wide blocks in the middle of the home page (up to 3), replacing the automatic sale banner.
      </p>
      <QueryState
        q={q}
        loading={<Skeleton rows={3} height={64} />}
        empty={(d) =>
          d.length === 0 && (
            <Empty
              icon={<Megaphone size={22} aria-hidden />}
              title="No offer bar or banners"
              hint="Try “Free delivery inside the valley this weekend”."
              action={
                <Button variant="accent" onClick={() => setEditing({ kind: "bar" })}>
                  New offer bar
                </Button>
              }
            />
          )
        }
      >
        {(d) => (
          <ul className="simple-list">
            {d.map((b) => (
              <li key={b.id} className="promo-row">
                <span className={`bar-swatch bar-swatch--${b.tone}`} aria-hidden>
                  {b.image ? <img src={b.image.w400} alt="" /> : null}
                </span>
                <div className="grow" style={{ minWidth: 0 }}>
                  <button type="button" className="link strong" onClick={() => setEditing(b)}>
                    {b.title}
                  </button>
                  <p className="small muted">
                    {b.kind === "bar" ? "Offer bar" : "Mid-page banner"} · priority {b.priority}
                    {b.href ? ` · → ${b.link_label}` : ""}
                  </p>
                  <LiveChip state={b.live_state} starts={b.starts_at} ends={b.ends_at} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      {editing && (
        <BannerEditor item={"id" in editing ? editing : null} kind={editing.kind} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

export type BannerForm = Pick<
  Banner,
  | "kind"
  | "title"
  | "text"
  | "tone"
  | "priority"
  | "button_text"
  | "link_type"
  | "link_value"
  | "is_active"
  | "starts_at"
  | "ends_at"
  | "image_alt"
>;

export function BannerEditor({
  item,
  kind,
  onClose,
}: {
  item: Banner | null;
  kind: "bar" | "banner";
  onClose: () => void;
}) {
  const { isOwner } = useAuth();
  const [saved, setSaved] = useState<Banner | null>(item);
  const [f, setF] = useState<BannerForm>(
    item ?? {
      kind,
      title: "",
      text: "",
      tone: kind === "bar" ? "ink" : "accent",
      priority: 0,
      button_text: "Shop now",
      link_type: "none",
      link_value: "",
      is_active: true,
      starts_at: null,
      ends_at: null,
      image_alt: "",
    },
  );
  const s = useSave<Banner>("/website/banners/", BAN_KEY);
  const set = (p: Partial<BannerForm>) => setF((x) => ({ ...x, ...p }));
  const go = async () => {
    const r = await s.save(saved, f);
    if (r) {
      setSaved(r);
      if (f.kind === "bar" || saved) onClose();
    }
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={`${saved ? "Edit" : "New"} ${f.kind === "bar" ? "offer bar" : "banner"}`}
      footer={
        <div className="form-actions">
          <Button variant="accent" loading={s.busy} onClick={go}>
            {!saved && f.kind === "banner" ? "Save and add picture" : "Save"}
          </Button>
          {saved && isOwner && (
            <Button
              variant="danger"
              icon={<Trash2 size={16} aria-hidden />}
              onClick={async () => {
                if (await s.remove(saved, "item")) onClose();
              }}
            >
              Delete
            </Button>
          )}
        </div>
      }
    >
      <div className="stack">
        <div className={`bar-preview bar-preview--${f.tone}`}>
          <b>{f.title || "Your message"}</b>
          {f.text && <span> {f.text}</span>}
          {f.link_type !== "none" && <u> {f.button_text || "Shop now"} →</u>}
        </div>
        <TextInput
          label={f.kind === "bar" ? "Message" : "Headline"}
          required
          maxLength={120}
          value={f.title}
          error={s.errors.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder={
            f.kind === "bar" ? "Free delivery inside the valley this weekend" : "Dashain sale: up to 30% off"
          }
        />
        <TextInput
          label="Extra text (optional)"
          maxLength={200}
          value={f.text}
          onChange={(e) => set({ text: e.target.value })}
          hint={f.kind === "bar" ? "Hidden on small phones." : undefined}
        />
        <div className="form-grid">
          <Select label="Colour" value={f.tone} onChange={(e) => set({ tone: e.target.value as BannerForm["tone"] })}>
            <option value="ink">Ink (dark)</option>
            <option value="accent">Accent</option>
            <option value="light">Light</option>
          </Select>
          <TextInput
            label="Priority"
            type="number"
            min={0}
            value={f.priority}
            onChange={(e) => set({ priority: Math.max(0, Number(e.target.value) || 0) })}
          />
        </div>
        {f.kind === "banner" && (
          <ImageField
            image={saved?.image ?? null}
            uploadPath={saved ? `/website/banners/${saved.id}/image/` : null}
            onUploaded={(it) => {
              setSaved(it as Banner);
              s.refresh();
            }}
            hint="Optional. Wide picture, 1920 × 800. Without one, the text banner is shown."
            ratio="12 / 5"
          />
        )}
        <LinkFields value={f} onChange={(v) => set(v)} errors={s.errors} buttonLabel="Link text" />
        <ScheduleFields value={f} onChange={(v) => set(v)} errors={s.errors} />
      </div>
    </Sheet>
  );
}
