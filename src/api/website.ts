/** Admin → Website (Phase 4) API shapes + helpers. Times are ISO (UTC) from the server; edited in Kathmandu time. */
export type LiveState = "live" | "scheduled" | "ended" | "off";
export type LinkType = "none" | "article" | "category" | "brand" | "collection" | "url";
export type Img = { w400: string; w800: string; w1600: string; width: number; height: number; alt: string };

type Sched = {
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  live_state: LiveState;
  created_at: string;
  updated_at: string;
};
type Link = { button_text: string; link_type: LinkType; link_value: string; href: string | null; link_label: string };

export type HeroSlide = Sched &
  Link & {
    id: number;
    headline: string;
    subtext: string;
    text_tone: "light" | "dark";
    sort_order: number;
    image: Img | null;
    image_alt: string;
    poster: number | null;
  };
export type PopupKind = "new_arrival" | "offer" | "preorder" | "announcement";
export type Popup = Sched &
  Link & {
    id: number;
    kind: PopupKind;
    title: string;
    text: string;
    pages: "home" | "all";
    delay_seconds: number;
    frequency: "once" | "daily" | "every_visit";
    priority: number;
    image: Img | null;
    image_alt: string;
    poster: number | null;
  };
export type Banner = Sched &
  Link & {
    id: number;
    kind: "bar" | "banner";
    title: string;
    text: string;
    tone: "ink" | "accent" | "light";
    priority: number;
    image: Img | null;
    image_alt: string;
    poster: number | null;
  };
export type Coupon = Omit<Sched, "updated_at"> & {
  id: number;
  code: string;
  kind: "percent" | "fixed";
  percent: number | null;
  amount_paisa: number | null;
  min_order_paisa: number;
  usage_limit: number | null;
  one_per_phone: boolean;
  note: string;
  used: number;
  updated_at: string;
};
export type PreOrder = {
  id: number;
  article: number;
  article_name: string;
  variant: number;
  colour: string;
  size: string;
  sku: string;
  available: number;
  full_name: string;
  phone: string;
  note: string;
  status: "open" | "converted" | "cancelled";
  order_id: number | null;
  order_number: string | null;
  cancel_reason: string;
  handled_by_name: string | null;
  handled_at: string | null;
  created_at: string;
  created_bs: string | null;
};
export type PreOrderSummary = {
  open: number;
  converted: number;
  articles: {
    article_id: number;
    name: string;
    brand: string;
    release_date: string | null;
    status: string;
    open: number;
    sizes: { variant_id: number; colour: string; size: string; requests: number; available: number }[];
  }[];
};
export type PosterSize = "post" | "story" | "hero" | "popup";
export type PosterListItem = {
  id: number;
  name: string;
  template: string;
  size: PosterSize;
  width: number;
  height: number;
  preview_url: string | null;
  article: number | null;
  article_name: string | null;
  created_at: string;
  updated_at: string;
};
export type Poster = PosterListItem & { doc: PosterDoc };
export type PosterDoc = { background: string; layers: Layer[] };

export type LayerBase = {
  id: string;
  x: number;
  y: number;
  rotation: number;
  name?: string;
  locked?: boolean;
  opacity?: number;
};
export type TextLayer = LayerBase & {
  type: "text";
  text: string;
  fontFamily: string;
  fontSize: number;
  fontStyle: string;
  fill: string;
  width: number;
  align: "left" | "center" | "right";
  letterSpacing: number;
  lineHeight: number;
  uppercase?: boolean;
  textDecoration?: string;
};
export type ImageLayer = LayerBase & {
  type: "image";
  src: string;
  width: number;
  height: number;
  role?: "product" | "photo" | "logo";
  shadow?: boolean;
};
export type RectLayer = LayerBase & {
  type: "rect";
  width: number;
  height: number;
  fill: string;
  cornerRadius: number;
  stroke?: string;
  strokeWidth?: number;
};
export type CircleLayer = LayerBase & {
  type: "circle";
  radius: number;
  fill: string;
  stroke?: string;
  strokeWidth?: number;
};
export type BadgeLayer = LayerBase & {
  type: "badge";
  radius: number;
  fill: string;
  text: string;
  textFill: string;
  fontFamily: string;
  fontSize: number;
  points: number;
};
export type Layer = TextLayer | ImageLayer | RectLayer | CircleLayer | BadgeLayer;

export type PosterKit = {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: string;
  price_paisa: number;
  sale_paisa: number | null;
  release_date: string | null;
  status: string;
  sizes: string[];
  size_system: string;
  photos: { url: string; width: number; height: number; alt: string; colourway: number | null }[];
  shop_name: string;
  shop_phone: string;
  accent: string;
};

export const LIVE_LABEL: Record<LiveState, string> = {
  live: "Live now",
  scheduled: "Scheduled",
  ended: "Ended",
  off: "Off",
};
export const LIVE_TONE: Record<LiveState, string> = {
  live: "status-chip--done",
  scheduled: "status-chip--work",
  ended: "status-chip--off",
  off: "status-chip--off",
};

/** ISO → value for <input type="datetime-local">, in Kathmandu time. */
export function toKtmInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(Date.parse(iso) + (5 * 60 + 45) * 60_000);
  return d.toISOString().slice(0, 16);
}
/** <input type="datetime-local"> value (Kathmandu) → ISO with offset; "" → null. */
export function fromKtmInput(v: string): string | null {
  return v ? `${v}:00+05:45` : null;
}
