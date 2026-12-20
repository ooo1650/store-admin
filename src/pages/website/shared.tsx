/** Building blocks shared by the Website screens: schedule, link picker, picture upload, live chip, section tabs. */
import { useQuery } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import { NavLink } from "react-router";
import { get, qs, upload, type Page } from "../../api/client";
import type { ArticleListItem, Brand, Category } from "../../api/types";
import {
  fromKtmInput,
  LIVE_LABEL,
  LIVE_TONE,
  toKtmInput,
  type Img,
  type LinkType,
  type LiveState,
} from "../../api/website";
import { cx, errorText, Field, Select, TextInput, Toggle, useToast } from "../../components/ui";
import { dateOnly, time } from "../../lib/format";

export const SECTIONS = [
  { to: "/website", label: "Showcase", end: true },
  { to: "/website/popups", label: "Pop-ups" },
  { to: "/website/banners", label: "Offer bar & banners" },
  { to: "/website/coupons", label: "Coupons" },
  { to: "/website/preorders", label: "Pre-orders" },
  { to: "/website/posters", label: "Poster Studio" },
];

export function WebsiteTabs() {
  return (
    <nav className="tabs" aria-label="Website sections">
      {SECTIONS.map((s) => (
        <NavLink key={s.to} to={s.to} end={s.end} className="tab tab-link">
          {s.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function LiveChip({ state, starts, ends }: { state: LiveState; starts?: string | null; ends?: string | null }) {
  const when =
    state === "scheduled" && starts
      ? ` · from ${dateOnly(starts)} ${time(starts)}`
      : state === "live" && ends
        ? ` · until ${dateOnly(ends)} ${time(ends)}`
        : "";
  return (
    <span className={cx("status-chip", LIVE_TONE[state])}>
      {LIVE_LABEL[state]}
      {when}
    </span>
  );
}

export type SchedValue = { is_active: boolean; starts_at: string | null; ends_at: string | null };

export function ScheduleFields({
  value,
  onChange,
  errors = {},
}: {
  value: SchedValue;
  onChange: (v: SchedValue) => void;
  errors?: Record<string, string>;
}) {
  return (
    <div className="stack-sm">
      <Toggle
        label="Active"
        checked={value.is_active}
        onChange={(is_active) => onChange({ ...value, is_active })}
        hint="Off = hidden on the website, whatever the dates."
      />
      <div className="form-grid">
        <TextInput
          label="Starts (Kathmandu time)"
          type="datetime-local"
          value={toKtmInput(value.starts_at)}
          error={errors.starts_at}
          hint="Empty = straight away"
          onChange={(e) => onChange({ ...value, starts_at: fromKtmInput(e.target.value) })}
        />
        <TextInput
          label="Ends (Kathmandu time)"
          type="datetime-local"
          value={toKtmInput(value.ends_at)}
          error={errors.ends_at}
          hint="Empty = until switched off"
          onChange={(e) => onChange({ ...value, ends_at: fromKtmInput(e.target.value) })}
        />
      </div>
    </div>
  );
}

const COLLECTIONS = [
  ["all", "All shoes"],
  ["new", "New arrivals"],
  ["sale", "Sale"],
  ["pre-order", "Pre-order page"],
  ["popular", "Best sellers"],
];

export type LinkValue = { button_text: string; link_type: LinkType; link_value: string };

export function LinkFields({
  value,
  onChange,
  errors = {},
  buttonLabel = "Button text",
}: {
  value: LinkValue;
  onChange: (v: LinkValue) => void;
  errors?: Record<string, string>;
  buttonLabel?: string;
}) {
  const brands = useQuery({
    queryKey: ["brands"],
    queryFn: () => get<Brand[]>("/brands/"),
    enabled: value.link_type === "brand",
  });
  const cats = useQuery({
    queryKey: ["categories"],
    queryFn: () => get<Category[]>("/categories/"),
    enabled: value.link_type === "category",
  });
  const set = (p: Partial<LinkValue>) => onChange({ ...value, ...p });
  return (
    <div className="form-grid">
      <Select
        label="Button goes to"
        value={value.link_type}
        onChange={(e) =>
          set({ link_type: e.target.value as LinkType, link_value: e.target.value === "collection" ? "new" : "" })
        }
      >
        <option value="none">No button</option>
        <option value="article">A shoe</option>
        <option value="brand">A brand</option>
        <option value="category">A sport</option>
        <option value="collection">A collection</option>
        <option value="url">A page on the site</option>
      </Select>
      {value.link_type === "article" && (
        <ArticlePicker
          value={value.link_value}
          onChange={(slug) => set({ link_value: slug })}
          error={errors.link_value}
        />
      )}
      {value.link_type === "brand" && (
        <Select
          label="Brand"
          value={value.link_value}
          error={errors.link_value}
          onChange={(e) => set({ link_value: e.target.value })}
        >
          <option value="">Choose…</option>
          {brands.data
            ?.filter((b) => b.is_active)
            .map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
        </Select>
      )}
      {value.link_type === "category" && (
        <Select
          label="Sport"
          value={value.link_value}
          error={errors.link_value}
          onChange={(e) => set({ link_value: e.target.value })}
        >
          <option value="">Choose…</option>
          {cats.data
            ?.filter((b) => b.is_active)
            .map((b) => (
              <option key={b.id} value={b.slug}>
                {b.name}
              </option>
            ))}
        </Select>
      )}
      {value.link_type === "collection" && (
        <Select
          label="Collection"
          value={value.link_value}
          error={errors.link_value}
          onChange={(e) => set({ link_value: e.target.value })}
        >
          {COLLECTIONS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      )}
      {value.link_type === "url" && (
        <TextInput
          label="Page"
          placeholder="/about"
          value={value.link_value}
          error={errors.link_value}
          onChange={(e) => set({ link_value: e.target.value })}
        />
      )}
      {value.link_type !== "none" && (
        <TextInput
          label={buttonLabel}
          placeholder="Shop now"
          maxLength={40}
          value={value.button_text}
          onChange={(e) => set({ button_text: e.target.value })}
        />
      )}
    </div>
  );
}

export function ArticlePicker({
  value,
  onChange,
  error,
  label = "Shoe",
  by = "slug",
}: {
  value: string;
  onChange: (v: string, a?: ArticleListItem) => void;
  error?: string;
  label?: string;
  by?: "slug" | "id";
}) {
  const [term, setTerm] = useState("");
  const q = useQuery({
    queryKey: ["articles", "picker", term],
    queryFn: () => get<Page<ArticleListItem>>(`/articles/${qs({ q: term, page_size: 50, sort: "new" })}`),
  });
  const list = q.data?.results ?? [];
  return (
    <Field label={label} error={error}>
      {(id, d) => (
        <div className="stack-sm">
          <input
            className="ps-input"
            placeholder="Search shoes…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            aria-label={`Search ${label}`}
          />
          <select
            id={id}
            aria-describedby={d}
            className="ps-input"
            value={value}
            onChange={(e) =>
              onChange(
                e.target.value,
                list.find((a) => String(by === "slug" ? a.slug : a.id) === e.target.value),
              )
            }
          >
            <option value="">{q.isPending ? "Loading…" : list.length ? "Choose a shoe…" : "No shoes found"}</option>
            {list.map((a) => (
              <option key={a.id} value={by === "slug" ? a.slug : String(a.id)}>
                {a.brand_name} {a.name}
                {a.status !== "live" ? ` (${a.status.replace("_", " ")})` : ""}
              </option>
            ))}
          </select>
        </div>
      )}
    </Field>
  );
}

/** Picture upload for an existing item (POST …/{id}/image/). Shows the current picture. */
export function ImageField({
  image,
  uploadPath,
  onUploaded,
  hint,
  ratio = "16 / 9",
}: {
  image: Img | null;
  uploadPath: string | null;
  onUploaded: (item: unknown) => void;
  hint: string;
  ratio?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const pick = async (f: File | undefined) => {
    if (!f || !uploadPath) return;
    if (f.size > 8 * 1024 * 1024) {
      toast({ text: "Pictures can be up to 8 MB.", tone: "error" });
      return;
    }
    const fd = new FormData();
    fd.append("file", f);
    setBusy(true);
    try {
      onUploaded(await upload(uploadPath, fd));
      toast({ text: "Picture saved", tone: "ok" });
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };
  return (
    <div className="stack-sm">
      <span className="field-label strong small">Picture</span>
      {image ? (
        <img
          src={image.w800}
          alt={image.alt}
          style={{
            width: "100%",
            aspectRatio: ratio,
            objectFit: "cover",
            borderRadius: 12,
            background: "var(--ps-stone)",
          }}
        />
      ) : null}
      <button type="button" className="dropzone" disabled={!uploadPath || busy} onClick={() => input.current?.click()}>
        <ImagePlus size={22} aria-hidden />
        {busy
          ? "Uploading…"
          : uploadPath
            ? image
              ? "Replace picture"
              : "Upload a picture"
            : "Save first, then add a picture"}
        <span className="small">{hint}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}
