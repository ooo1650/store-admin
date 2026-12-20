import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, GripVertical, Images, Monitor, Plus, Smartphone, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { del, get, patch, post } from "../../api/client";
import type { HeroSlide } from "../../api/website";
import {
  Button,
  Empty,
  IconButton,
  PageHeader,
  QueryState,
  Select,
  Sheet,
  Skeleton,
  TextInput,
  cx,
  errorText,
  useToast,
} from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { ImageField, LinkFields, LiveChip, ScheduleFields, WebsiteTabs } from "./shared";

const KEY = ["website", "slides"];
export const useSlides = () => useQuery({ queryKey: KEY, queryFn: () => get<HeroSlide[]>("/website/slides/") });

export function ShowcasePage() {
  const q = useSlides();
  const qc = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<HeroSlide | "new" | null>(null);
  const [order, setOrder] = useState<HeroSlide[]>([]);
  const [drag, setDrag] = useState<number | null>(null);
  useEffect(() => {
    if (q.data) setOrder(q.data);
  }, [q.data]);

  const reorder = useMutation({
    mutationFn: (ids: number[]) => post<HeroSlide[]>("/website/slides/reorder/", { ids }),
    onSuccess: (d) => {
      qc.setQueryData(KEY, d);
      toast({ text: "Order saved", tone: "ok" });
    },
    onError: (e) => {
      toast({ text: errorText(e), tone: "error" });
      if (q.data) setOrder(q.data);
    },
  });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    setOrder(next);
    reorder.mutate(next.map((s) => s.id));
  };

  return (
    <div className="page">
      <PageHeader
        title="Website"
        actions={
          <Button variant="accent" icon={<Plus size={18} aria-hidden />} onClick={() => setEditing("new")}>
            New slide
          </Button>
        }
      />
      <WebsiteTabs />
      <p className="muted small" style={{ marginBottom: 16 }}>
        The big showcase at the top of the home page. Drag to reorder (or use the arrows). With no live slides, the
        website shows your Featured shoes instead.
      </p>
      <QueryState
        q={q}
        loading={<Skeleton rows={3} height={88} />}
        empty={(d) =>
          d.length === 0 && (
            <Empty
              icon={<Images size={22} aria-hidden />}
              title="No slides yet"
              hint="Add a picture, a headline and a button. Or make one in Poster Studio and choose “Use on website”."
              action={
                <Button variant="accent" onClick={() => setEditing("new")}>
                  New slide
                </Button>
              }
            />
          )
        }
      >
        {() => (
          <ol className="slide-list">
            {order.map((s, i) => (
              <li
                key={s.id}
                className={cx("slide-row", drag === i && "slide-row--drag")}
                draggable
                onDragStart={(e) => {
                  setDrag(i);
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag !== null) move(drag, i);
                  setDrag(null);
                }}
                onDragEnd={() => setDrag(null)}
              >
                <span className="photo-grip" aria-hidden>
                  <GripVertical size={18} />
                </span>
                <button
                  type="button"
                  className="slide-thumb"
                  onClick={() => setEditing(s)}
                  aria-label={`Edit slide ${s.headline || i + 1}`}
                >
                  {s.image ? <img src={s.image.w400} alt="" /> : <span className="small muted">No picture</span>}
                </button>
                <div className="grow" style={{ minWidth: 0 }}>
                  <button type="button" className="link strong" onClick={() => setEditing(s)}>
                    {s.headline || "(picture only)"}
                  </button>
                  <p className="small muted">
                    {s.href ? `${s.button_text || "Shop now"} → ${s.link_label}` : "No button"}
                  </p>
                  <LiveChip state={s.image ? s.live_state : "off"} starts={s.starts_at} ends={s.ends_at} />
                  {!s.image && <span className="small muted"> · add a picture to show it</span>}
                </div>
                <div className="row-center">
                  <IconButton label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)}>
                    <ArrowUp size={18} />
                  </IconButton>
                  <IconButton label="Move down" disabled={i === order.length - 1} onClick={() => move(i, i + 1)}>
                    <ArrowDown size={18} />
                  </IconButton>
                </div>
              </li>
            ))}
          </ol>
        )}
      </QueryState>
      {editing && <SlideEditor slide={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

type Form = Omit<
  HeroSlide,
  "id" | "live_state" | "created_at" | "updated_at" | "href" | "link_label" | "image" | "sort_order" | "poster"
>;
const blank: Form = {
  headline: "",
  subtext: "",
  text_tone: "dark",
  button_text: "Shop now",
  link_type: "collection",
  link_value: "new",
  is_active: true,
  starts_at: null,
  ends_at: null,
  image_alt: "",
};

function SlideEditor({ slide, onClose }: { slide: HeroSlide | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { isOwner } = useAuth();
  const [saved, setSaved] = useState<HeroSlide | null>(slide);
  const [f, setF] = useState<Form>(slide ? { ...blank, ...slide } : blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));

  const save = async (close: boolean) => {
    setBusy(true);
    setErrors({});
    try {
      const body = {
        headline: f.headline,
        subtext: f.subtext,
        text_tone: f.text_tone,
        button_text: f.button_text,
        link_type: f.link_type,
        link_value: f.link_value,
        is_active: f.is_active,
        starts_at: f.starts_at,
        ends_at: f.ends_at,
        image_alt: f.image_alt,
      };
      const r = saved
        ? await patch<HeroSlide>(`/website/slides/${saved.id}/`, body)
        : await post<HeroSlide>("/website/slides/", body);
      setSaved(r);
      qc.invalidateQueries({ queryKey: KEY });
      toast({
        text: saved ? "Slide saved. The website updates within a minute." : "Slide created. Now add a picture.",
        tone: "ok",
      });
      if (close) onClose();
    } catch (e) {
      const fields = (e as { fields?: Record<string, string> }).fields;
      if (fields) setErrors(fields);
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!saved || !confirm("Delete this slide?")) return;
    try {
      await del(`/website/slides/${saved.id}/`);
      qc.invalidateQueries({ queryKey: KEY });
      onClose();
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={saved ? "Edit slide" : "New slide"}
      wide
      footer={
        <div className="form-actions">
          <Button variant="accent" loading={busy} onClick={() => save(true)}>
            Save
          </Button>
          {!saved && (
            <Button variant="ghost" loading={busy} onClick={() => save(false)}>
              Save and add picture
            </Button>
          )}
          {saved && isOwner && (
            <Button variant="danger" icon={<Trash2 size={16} aria-hidden />} onClick={remove}>
              Delete
            </Button>
          )}
        </div>
      }
    >
      <div className="editor-split">
        <div className="stack">
          <ImageField
            image={saved?.image ?? null}
            uploadPath={saved ? `/website/slides/${saved.id}/image/` : null}
            onUploaded={(it) => {
              setSaved(it as HeroSlide);
              qc.invalidateQueries({ queryKey: KEY });
            }}
            hint="Wide photo, at least 1920 × 800. JPG, PNG or WebP up to 8 MB."
            ratio="12 / 5"
          />
          <TextInput
            label="Headline"
            maxLength={80}
            value={f.headline}
            error={errors.headline}
            onChange={(e) => set({ headline: e.target.value })}
            placeholder="Just landed: Gel-Kayano 31"
          />
          <TextInput
            label="Subtext"
            maxLength={200}
            value={f.subtext}
            onChange={(e) => set({ subtext: e.target.value })}
            placeholder="Genuine pairs, cash on delivery."
          />
          <Select
            label="Text colour"
            value={f.text_tone}
            onChange={(e) => set({ text_tone: e.target.value as Form["text_tone"] })}
            hint="Light text for dark photos, dark text for light photos."
          >
            <option value="dark">Dark text</option>
            <option value="light">Light text</option>
          </Select>
          <TextInput
            label="Picture description (for screen readers)"
            maxLength={200}
            value={f.image_alt}
            onChange={(e) => set({ image_alt: e.target.value })}
          />
          <LinkFields value={f} onChange={(v) => set(v)} errors={errors} />
          <ScheduleFields value={f} onChange={(v) => set(v)} errors={errors} />
        </div>
        <SlidePreview f={f} image={saved?.image?.w800 ?? null} />
      </div>
    </Sheet>
  );
}

/** Mirrors the storefront's .sf-slide: 12:5 on desktop, 4:5 on phones, scrim behind the words. */
export function SlidePreview({
  f,
  image,
}: {
  f: Pick<Form, "headline" | "subtext" | "text_tone" | "button_text" | "link_type">;
  image: string | null;
}) {
  const [mode, setMode] = useState<"desktop" | "phone">("desktop");
  const btn = f.link_type !== "none" ? f.button_text || "Shop now" : "";
  return (
    <div className="preview-pane">
      <div className="chip-row" role="group" aria-label="Preview size">
        <button type="button" className="ps-chip" aria-pressed={mode === "desktop"} onClick={() => setMode("desktop")}>
          <Monitor size={16} aria-hidden /> Desktop
        </button>
        <button type="button" className="ps-chip" aria-pressed={mode === "phone"} onClick={() => setMode("phone")}>
          <Smartphone size={16} aria-hidden /> Phone
        </button>
      </div>
      <div
        className={cx("slide-preview", `slide-preview--${mode}`, `slide-preview--${f.text_tone}`)}
        aria-label="Live preview"
      >
        {image ? <img src={image} alt="" /> : <div className="slide-preview-empty">Picture goes here</div>}
        <div className="slide-preview-copy">
          {f.headline && <b className="ps-display">{f.headline}</b>}
          {f.subtext && <span>{f.subtext}</span>}
          {btn && <span className="slide-preview-btn">{btn} →</span>}
        </div>
      </div>
      <p className="small muted">Preview. The website crops the picture to fill the frame.</p>
    </div>
  );
}
