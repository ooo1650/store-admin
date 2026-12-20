/** Poster Studio templates. Each builds an editable document for any of the 4 sizes, optionally filled from an article
 *  ("Start from article"). Coordinates are in final pixels (1080×1080 etc.); the editor scales the view. */
import type {
  CircleLayer,
  ImageLayer,
  Layer,
  PosterDoc,
  PosterKit,
  PosterSize,
  RectLayer,
  TextLayer,
  BadgeLayer,
} from "../../../api/website";

export const SIZES: Record<PosterSize, { label: string; w: number; h: number; use: string }> = {
  post: { label: "Instagram post", w: 1080, h: 1080, use: "1080 × 1080" },
  story: { label: "Story", w: 1080, h: 1920, use: "1080 × 1920" },
  hero: { label: "Website hero", w: 1920, h: 800, use: "1920 × 800" },
  popup: { label: "Pop-up", w: 800, h: 1000, use: "800 × 1000" },
};

/** The curated fonts (self-hosted, loaded only in the studio). */
export const FONTS = [
  { family: "Anton", label: "Anton (condensed display)" },
  { family: "Archivo Variable", label: "Archivo (bold sans)" },
  { family: "Inter Variable", label: "Inter (clean text)" },
  { family: "Mukta", label: "Mukta (English + नेपाली)" },
];

export const INK = "#0E0E10";
export const PAPER = "#F6F5F2";
export const STONE = "#E7E3DC";
export const PRESETS = [INK, PAPER, "#FFFFFF", STONE, "#7A1F2B", "#F2C230", "#1F6F4A", "#1E3A8A", "#E11D48"];

export const TEMPLATES = [
  { id: "new-arrival", name: "New Arrival", hint: "Light, big tilted shoe, accent stripe" },
  { id: "pre-order", name: "Just Dropped / Pre-order", hint: "Dark, release date, pre-order badge" },
  { id: "sale", name: "Sale % off", hint: "Accent background, huge percentage" },
  { id: "brand", name: "Brand Spotlight", hint: "Brand name as a giant backdrop" },
  { id: "back-in-stock", name: "Back in stock", hint: "Clean white, sizes available" },
  { id: "festival", name: "Festival offer", hint: "Dashain / Tihar colours, नेपाली greeting" },
] as const;
export type TemplateId = (typeof TEMPLATES)[number]["id"];

let n = 0;
export const uid = () => `l${Date.now().toString(36)}${(n++).toString(36)}`;

const rsText = (paisa: number) => `Rs ${new Intl.NumberFormat("en-IN").format(Math.round(paisa / 100))}`;

function text(
  p: Partial<TextLayer> & { text: string; x: number; y: number; width: number; fontSize: number },
): TextLayer {
  return {
    id: uid(),
    type: "text",
    rotation: 0,
    fontFamily: "Archivo Variable",
    fontStyle: "bold",
    fill: INK,
    align: "left",
    letterSpacing: 0,
    lineHeight: 1.05,
    ...p,
  };
}
function rect(
  p: Partial<RectLayer> & { x: number; y: number; width: number; height: number; fill: string },
): RectLayer {
  return { id: uid(), type: "rect", rotation: 0, cornerRadius: 0, ...p };
}
function circle(p: Partial<CircleLayer> & { x: number; y: number; radius: number; fill: string }): CircleLayer {
  return { id: uid(), type: "circle", rotation: 0, ...p };
}
export function badge(
  p: Partial<BadgeLayer> & { x: number; y: number; radius: number; text: string; fill: string },
): BadgeLayer {
  return {
    id: uid(),
    type: "badge",
    rotation: -10,
    textFill: INK,
    fontFamily: "Anton",
    fontSize: p.radius * 0.42,
    points: 14,
    ...p,
  };
}
/** Fit a photo inside a box, keeping its shape. */
function photo(
  src: string | null,
  box: { x: number; y: number; w: number; h: number },
  ratio: number,
  rotation = 0,
  role: ImageLayer["role"] = "product",
): Layer {
  if (!src) {
    return rect({
      x: box.x,
      y: box.y,
      width: box.w,
      height: box.h,
      fill: "rgba(14,14,16,0.08)",
      cornerRadius: 24,
      name: "Photo placeholder",
    });
  }
  let w = box.w,
    h = box.w / ratio;
  if (h > box.h) {
    h = box.h;
    w = h * ratio;
  }
  // Konva rotates around x/y; we place by centre: offset handled by the editor (images rotate about their centre)
  return {
    id: uid(),
    type: "image",
    src,
    x: box.x + (box.w - w) / 2,
    y: box.y + (box.h - h) / 2,
    width: w,
    height: h,
    rotation,
    role,
    shadow: role === "product",
    name: "Shoe photo",
  };
}

type Ctx = {
  W: number;
  H: number;
  land: boolean;
  tall: boolean;
  u: number;
  kit: PosterKit | null;
  accent: string;
  accentInk: string;
};

function ctx(size: PosterSize, kit: PosterKit | null, accent: string): Ctx {
  const { w: W, h: H } = SIZES[size];
  return { W, H, land: W / H > 1.3, tall: H / W > 1.5, u: Math.min(W, H) / 100, kit, accent, accentInk: inkOn(accent) };
}

/** Black or white text on a colour, whichever reads better. */
export function inkOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return INK;
  const v = parseInt(m[1], 16);
  const ch = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? "#FFFFFF" : INK;
}

function info(c: Ctx) {
  const k = c.kit;
  const price = k ? (k.sale_paisa ?? k.price_paisa) : 1250000;
  const was = k?.sale_paisa ? k.price_paisa : null;
  const pct = was ? Math.round((1 - price / was) * 100) : 20;
  const ph = k?.photos[0];
  return {
    name: k?.name ?? "Shoe name",
    brand: k?.brand ?? "Brand",
    price: rsText(price),
    was: was ? rsText(was) : null,
    pct,
    sizes: k?.sizes.length ? `Sizes ${k.sizes.slice(0, 10).join(" · ")}` : "All sizes",
    src: ph?.url ?? null,
    ratio: ph && ph.height ? ph.width / ph.height : 4 / 3,
    shop: k?.shop_name ?? "Premium Shoe",
    phone: k?.shop_phone ?? "",
    release: k?.release_date
      ? new Date(`${k.release_date}T12:00:00+05:45`).toLocaleDateString("en-GB", { day: "numeric", month: "long" })
      : "soon",
  };
}

/** Shop sign-off at the bottom: name (as wordmark) + phone. */
function footer(c: Ctx, fill: string): Layer[] {
  const i = info(c);
  const pad = c.u * 6,
    fs = c.u * (c.land ? 3.6 : 3.4);
  return [
    text({
      text: i.shop.toUpperCase(),
      x: pad,
      y: c.H - pad - fs,
      width: c.W / 2,
      fontSize: fs,
      fontFamily: "Anton",
      fontStyle: "normal",
      fill,
      letterSpacing: fs * 0.06,
      name: "Shop name",
    }),
    text({
      text: i.phone ? `Call / WhatsApp ${i.phone}` : "Order online · Cash on delivery",
      x: c.W / 2 - pad,
      y: c.H - pad - fs * 0.85,
      width: c.W / 2,
      fontSize: fs * 0.7,
      fontFamily: "Inter Variable",
      fontStyle: "bold",
      fill,
      align: "right",
      name: "Phone",
    }),
  ];
}

/** Text block: kicker, big name, a price line, a small line. Positioned left (landscape) or below the photo. */
function copy(
  c: Ctx,
  area: { x: number; y: number; w: number },
  o: {
    kicker: string;
    title: string;
    line: string;
    small?: string;
    fill: string;
    kickerFill: string;
    titleSize?: number;
    strike?: string | null;
  },
): Layer[] {
  const k = c.u * (c.land ? 3.6 : 4);
  const t = o.titleSize ?? c.u * (c.land ? 11 : c.tall ? 12 : 11);
  const out: Layer[] = [
    text({
      text: o.kicker,
      x: area.x,
      y: area.y,
      width: area.w,
      fontSize: k,
      fontFamily: "Inter Variable",
      fill: o.kickerFill,
      letterSpacing: k * 0.12,
      uppercase: true,
      name: "Kicker",
    }),
    text({
      text: o.title,
      x: area.x,
      y: area.y + k * 1.8,
      width: area.w,
      fontSize: t,
      fontFamily: "Anton",
      fontStyle: "normal",
      fill: o.fill,
      uppercase: true,
      lineHeight: 0.95,
      name: "Headline",
    }),
  ];
  const lines = Math.min(3, Math.ceil((o.title.length * t * 0.48) / area.w));
  let y = area.y + k * 1.8 + t * 0.95 * lines + c.u * 2.5;
  if (o.strike) {
    out.push(
      text({
        text: o.strike,
        x: area.x,
        y: y + c.u * 1.2,
        width: area.w,
        fontSize: c.u * 4,
        fontFamily: "Inter Variable",
        fontStyle: "normal",
        fill: o.fill,
        opacity: 0.6,
        textDecoration: "line-through",
        name: "Old price",
      }),
    );
    y += c.u * 6;
  }
  out.push(text({ text: o.line, x: area.x, y, width: area.w, fontSize: c.u * 6, fill: o.fill, name: "Price" }));
  if (o.small)
    out.push(
      text({
        text: o.small,
        x: area.x,
        y: y + c.u * 8.5,
        width: area.w,
        fontSize: c.u * 3.2,
        fontFamily: "Inter Variable",
        fontStyle: "normal",
        fill: o.fill,
        opacity: 0.8,
        name: "Sizes",
      }),
    );
  return out;
}

/** Where the photo and the words go for this size. */
function layout(c: Ctx) {
  const pad = c.u * 6;
  if (c.land)
    return {
      photo: { x: c.W * 0.46, y: c.H * 0.06, w: c.W * 0.5, h: c.H * 0.84 },
      copy: { x: pad * 1.4, y: c.H * 0.14, w: c.W * 0.42 },
    };
  if (c.tall)
    return {
      photo: { x: pad, y: c.H * 0.16, w: c.W - pad * 2, h: c.H * 0.36 },
      copy: { x: pad, y: c.H * 0.56, w: c.W - pad * 2 },
    };
  return {
    photo: { x: pad, y: c.H * 0.08, w: c.W - pad * 2, h: c.H * 0.46 },
    copy: { x: pad, y: c.H * 0.55, w: c.W - pad * 2 },
  };
}

export function buildTemplate(id: TemplateId, size: PosterSize, kit: PosterKit | null, accent: string): PosterDoc {
  const c = ctx(size, kit, accent);
  const i = info(c);
  const L = layout(c);
  const layers: Layer[] = [];
  let background = PAPER;
  switch (id) {
    case "new-arrival": {
      background = PAPER;
      layers.push(
        rect({
          x: L.photo.x + L.photo.w * 0.1,
          y: L.photo.y + L.photo.h * 0.66,
          width: L.photo.w * 0.8,
          height: c.u * 3,
          fill: c.accent,
          rotation: -6,
          name: "Accent stripe",
        }),
      );
      layers.push(photo(i.src, L.photo, i.ratio, -12));
      layers.push(
        ...copy(c, L.copy, {
          kicker: `New arrival · ${i.brand}`,
          title: i.name,
          line: i.price,
          small: i.sizes,
          fill: INK,
          kickerFill: c.accent === "#FF5A1F" ? "#B83A0E" : INK,
          strike: i.was,
        }),
      );
      layers.push(...footer(c, INK));
      break;
    }
    case "pre-order": {
      background = INK;
      layers.push(
        circle({
          x: L.photo.x + L.photo.w / 2,
          y: L.photo.y + L.photo.h / 2,
          radius: Math.min(L.photo.w, L.photo.h) * 0.48,
          fill: "#1D1D21",
          name: "Glow",
        }),
      );
      layers.push(photo(i.src, L.photo, i.ratio, -10));
      layers.push(
        ...copy(c, L.copy, {
          kicker: "Just dropped",
          title: i.name,
          line: `Arriving ${i.release}`,
          small: `${i.price} · Reserve your size free`,
          fill: PAPER,
          kickerFill: c.accent,
        }),
      );
      layers.push(
        badge({
          x: L.photo.x + L.photo.w - c.u * 10,
          y: L.photo.y + c.u * 10,
          radius: c.u * 10,
          text: "PRE-\nORDER",
          fill: c.accent,
          textFill: c.accentInk,
        }),
      );
      layers.push(...footer(c, PAPER));
      break;
    }
    case "sale": {
      background = c.accent;
      const ink = c.accentInk;
      layers.push(
        text({
          text: `-${i.pct}%`,
          x: c.land ? c.W * 0.04 : c.u * 4,
          y: c.land ? c.H * 0.02 : c.H * 0.02,
          width: c.land ? c.W * 0.5 : c.W,
          fontSize: c.u * (c.land ? 34 : 30),
          fontFamily: "Anton",
          fontStyle: "normal",
          fill: ink,
          opacity: 0.16,
          name: "Big percent",
        }),
      );
      layers.push(photo(i.src, L.photo, i.ratio, -12));
      layers.push(
        ...copy(c, L.copy, {
          kicker: `Sale · ${i.pct}% off`,
          title: i.name,
          line: i.price,
          small: "While sizes last",
          fill: ink,
          kickerFill: ink,
          strike: i.was ?? null,
        }),
      );
      layers.push(...footer(c, ink));
      break;
    }
    case "brand": {
      background = STONE;
      layers.push(
        text({
          text: i.brand.toUpperCase(),
          x: -c.u * 2,
          y: c.land ? c.H * 0.08 : c.H * 0.06,
          width: c.W * 1.1,
          fontSize: c.u * (c.land ? 40 : 30),
          fontFamily: "Anton",
          fontStyle: "normal",
          fill: "#FFFFFF",
          opacity: 0.9,
          align: "center",
          lineHeight: 0.9,
          name: "Brand backdrop",
        }),
      );
      layers.push(photo(i.src, L.photo, i.ratio, -8));
      layers.push(
        ...copy(c, L.copy, {
          kicker: "Brand spotlight",
          title: `Genuine ${i.brand}`,
          line: i.name,
          small: `From ${i.price} · in the shop and online`,
          fill: INK,
          kickerFill: INK,
          titleSize: c.u * (c.land ? 9 : 10),
        }),
      );
      layers.push(...footer(c, INK));
      break;
    }
    case "back-in-stock": {
      background = "#FFFFFF";
      layers.push(rect({ x: 0, y: 0, width: c.W, height: c.u * 2.4, fill: c.accent, name: "Top band" }));
      layers.push(
        rect({
          x: L.photo.x,
          y: L.photo.y,
          width: L.photo.w,
          height: L.photo.h,
          fill: PAPER,
          cornerRadius: c.u * 3,
          name: "Photo tile",
        }),
      );
      layers.push(
        photo(
          i.src,
          { x: L.photo.x + c.u * 3, y: L.photo.y + c.u * 3, w: L.photo.w - c.u * 6, h: L.photo.h - c.u * 6 },
          i.ratio,
          -6,
        ),
      );
      layers.push(
        ...copy(c, L.copy, {
          kicker: "Back in stock",
          title: i.name,
          line: i.price,
          small: `${i.sizes} · Limited pairs`,
          fill: INK,
          kickerFill: c.accent === "#FF5A1F" ? "#B83A0E" : INK,
        }),
      );
      layers.push(...footer(c, INK));
      break;
    }
    case "festival": {
      background = "#7A1F2B";
      const gold = "#F2C230";
      layers.push(
        circle({ x: c.W * 0.9, y: c.H * 0.08, radius: c.u * 22, fill: gold, opacity: 0.18, name: "Decoration" }),
      );
      layers.push(
        circle({ x: c.W * 0.06, y: c.H * 0.94, radius: c.u * 16, fill: gold, opacity: 0.14, name: "Decoration" }),
      );
      layers.push(
        circle({
          x: c.W * 0.82,
          y: c.H * 0.2,
          radius: c.u * 6,
          fill: "rgba(0,0,0,0)",
          stroke: gold,
          strokeWidth: c.u * 0.6,
          name: "Ring",
        }),
      );
      layers.push(photo(i.src, L.photo, i.ratio, -10));
      layers.push(
        text({
          text: "शुभ दशैं · शुभ तिहार",
          x: L.copy.x,
          y: L.copy.y - c.u * 7,
          width: L.copy.w,
          fontSize: c.u * 5,
          fontFamily: "Mukta",
          fill: gold,
          name: "Greeting",
        }),
      );
      layers.push(
        ...copy(c, L.copy, {
          kicker: "Festival offer",
          title: `Up to ${i.pct}% off`,
          line: i.name,
          small: `${i.price} · Dashain & Tihar, while sizes last`,
          fill: PAPER,
          kickerFill: gold,
        }),
      );
      layers.push(...footer(c, gold));
      break;
    }
  }
  return { background, layers };
}
