/** Poster Studio: make advertising pictures in the browser (react-konva), then download them or put them straight on
 *  the website as a hero slide, pop-up or banner. Documents are plain JSON (api/website.ts Layer types). */
import "@fontsource/anton/400.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/700.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type Konva from "konva";
import {
  Circle as CircleIcon,
  Download,
  Globe,
  ImagePlus,
  Lock,
  Redo2,
  Save,
  Square,
  Star as StarIcon,
  Type,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Layer as KLayer, Line, Rect, Stage, Transformer } from "react-konva";
import { Link, useNavigate } from "react-router";
import { ApiError, get, patch, post, upload } from "../../../api/client";
import type { Layer, Poster, PosterDoc, PosterKit, PosterSize, TextLayer } from "../../../api/website";
import { Button, cx, errorText, IconButton, Select, useToast } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";
import { ArticlePicker } from "../shared";
import { backgroundRemover } from "./background-removal";
import { ColourRow } from "./ColourRow";
import { Inspector } from "./Inspector";
import { LayerNode } from "./LayerNode";
import { PublishSheet } from "./PublishSheet";
import { snap, type Guide } from "./snap";
import { badge, buildTemplate, FONTS, inkOn, PRESETS, SIZES, TEMPLATES, uid, type TemplateId } from "./templates";
import { useDocHistory } from "./useDocHistory";

export type Meta = { name: string; size: PosterSize; template: TemplateId; article: number | null };

export const SNAP = 8; // screen pixels

export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

export const dataUrlToBlob = async (u: string) => (await fetch(u)).blob();

export function Studio({
  posterId,
  initial,
  accent,
}: {
  posterId: number | null;
  initial: { meta: Meta; doc: PosterDoc | null };
  accent: string;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const { isOwner } = useAuth();
  const [meta, setMeta] = useState<Meta>(initial.meta);
  const [selected, setSelected] = useState<string | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [fontsReady, setFontsReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const markDirty = useCallback(() => setDirty(true), []);
  const { doc, commit, undo, redo, reset, canUndo, canRedo } = useDocHistory(
    () => initial.doc ?? buildTemplate(initial.meta.template, initial.meta.size, null, accent),
    markDirty,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [savedId, setSavedId] = useState<number | null>(posterId);
  const stageRef = useRef<Konva.Stage>(null);
  const layerRef = useRef<Konva.Layer>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const nodes = useRef(new Map<string, Konva.Node>());
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 800, h: 600 });
  const fileRef = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);

  const kitQ = useQuery({
    queryKey: ["poster-kit", meta.article],
    queryFn: () => get<PosterKit>(`/website/poster-kit/${meta.article}/`),
    enabled: !!meta.article,
  });
  const kit = kitQ.data ?? null;

  // A new poster that starts from an article fills in once the article's details arrive.
  const filledFor = useRef<number | null>(initial.doc ? initial.meta.article : null);
  useEffect(() => {
    if (!kit || filledFor.current === kit.id) return;
    filledFor.current = kit.id;
    reset(buildTemplate(meta.template, meta.size, kit, accent));
    setMeta((m) => ({
      ...m,
      name: m.name || `${TEMPLATES.find((t) => t.id === m.template)?.name}: ${kit.brand} ${kit.name}`,
    }));
  }, [kit, meta.template, meta.size, accent]);

  const { w: W, h: H } = SIZES[meta.size];

  // Fit the canvas into the space available.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: Math.max(320, window.innerHeight - 220) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const stageW = Math.max(200, Math.round(Math.min(box.w, (box.h * W) / H)));
  const scale = stageW / W;
  const stageH = Math.round(H * scale);

  useEffect(() => {
    Promise.all(
      FONTS.flatMap((f) => [
        document.fonts.load(`400 40px "${f.family}"`),
        document.fonts.load(`700 40px "${f.family}"`, "शुभ"),
      ]),
    )
      .catch(() => undefined)
      .finally(() => setFontsReady(true));
  }, []);
  useEffect(() => {
    if (fontsReady) layerRef.current?.batchDraw();
  }, [fontsReady]);

  const sel = doc.layers.find((l) => l.id === selected) ?? null;
  const update = useCallback(
    (id: string, patchL: Partial<Layer>, key?: string) => {
      commit(
        (d) => ({ ...d, layers: d.layers.map((l) => (l.id === id ? ({ ...l, ...patchL } as Layer) : l)) }),
        key ? `${id}:${key}` : undefined,
      );
    },
    [commit],
  );

  const moveLayer = (id: string, how: "up" | "down" | "top" | "bottom") =>
    commit((d) => {
      const ls = [...d.layers];
      const i = ls.findIndex((l) => l.id === id);
      if (i < 0) return d;
      const [l] = ls.splice(i, 1);
      const to =
        how === "top"
          ? ls.length
          : how === "bottom"
            ? 0
            : how === "up"
              ? Math.min(ls.length, i + 1)
              : Math.max(0, i - 1);
      ls.splice(to, 0, l);
      return { ...d, layers: ls };
    });
  const removeLayer = useCallback(
    (id: string) => {
      commit((d) => ({ ...d, layers: d.layers.filter((l) => l.id !== id) }));
      setSelected(null);
    },
    [commit],
  );
  const duplicate = useCallback(
    (id: string) => {
      const nid = uid();
      commit((d) => {
        const l = d.layers.find((x) => x.id === id);
        if (!l) return d;
        return { ...d, layers: [...d.layers, { ...l, id: nid, x: l.x + 24, y: l.y + 24, locked: false } as Layer] };
      });
      setSelected(nid);
    },
    [commit],
  );
  const add = (l: Layer) => {
    commit((d) => ({ ...d, layers: [...d.layers, l] }));
    setSelected(l.id);
  };

  /* ----- keyboard ----- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], dialog")) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (!sel) return;
      if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicate(sel.id);
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        removeLayer(sel.id);
        return;
      }
      if (e.key === "Escape") {
        setSelected(null);
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (d && !sel.locked) {
        e.preventDefault();
        update(sel.id, { x: sel.x + d[0], y: sel.y + d[1] }, "nudge");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel, undo, redo, duplicate, removeLayer, update]);

  /* ----- leaving with unsaved work ----- */
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  /* ----- selection box ----- */
  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const node = selected ? nodes.current.get(selected) : undefined;
    const layer = doc.layers.find((l) => l.id === selected);
    tr.nodes(node && layer && !layer.locked ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selected, doc]);

  /* ----- snap guides ----- */
  const onDragMove = (e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target;
    const layer = layerRef.current;
    if (!layer) return;
    const rectOf = (n: Konva.Node) => n.getClientRect({ relativeTo: layer as unknown as Konva.Container });
    const others = [...nodes.current].filter(([key, n]) => n !== node && key !== "__bg").map(([, n]) => rectOf(n));
    const { dx, dy, guides: found } = snap(rectOf(node), others, { width: W, height: H }, SNAP / scale);
    const pos = node.position();
    node.position({ x: pos.x + dx, y: pos.y + dy });
    setGuides(found);
  };

  /* ----- photos ----- */
  const fitPhoto = (src: string, w: number, h: number, into?: Layer) => {
    const ratio = w && h ? w / h : 1;
    if (into && into.type === "image") {
      const bw = into.width,
        bh = into.height;
      let nw = bw,
        nh = bw / ratio;
      if (nh > bh) {
        nh = bh;
        nw = bh * ratio;
      }
      update(into.id, { src, width: nw, height: nh, x: into.x + (bw - nw) / 2, y: into.y + (bh - nh) / 2 });
      return;
    }
    if (into && into.type === "rect" && into.name === "Photo placeholder") {
      let nw = into.width,
        nh = nw / ratio;
      if (nh > into.height) {
        nh = into.height;
        nw = nh * ratio;
      }
      const l: Layer = {
        id: uid(),
        type: "image",
        src,
        x: into.x + (into.width - nw) / 2,
        y: into.y + (into.height - nh) / 2,
        width: nw,
        height: nh,
        rotation: -10,
        role: "product",
        shadow: true,
        name: "Shoe photo",
      };
      commit((d) => ({ ...d, layers: d.layers.map((x) => (x.id === into.id ? l : x)) }));
      setSelected(l.id);
      return;
    }
    const nw = W * 0.6,
      nh = nw / ratio;
    add({
      id: uid(),
      type: "image",
      src,
      x: (W - nw) / 2,
      y: (H - nh) / 2,
      width: nw,
      height: nh,
      rotation: 0,
      role: "photo",
      name: "Photo",
    });
  };
  const uploadPhoto = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      toast({ text: "Photos can be up to 8 MB.", tone: "error" });
      return;
    }
    const fd = new FormData();
    fd.append("file", f);
    setBusy("photo");
    try {
      const r = await upload<{ url: string; width: number; height: number }>("/website/assets/", fd);
      const target = doc.layers.find((l) => l.id === replaceTarget.current);
      fitPhoto(r.url, r.width, r.height, target);
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(null);
      replaceTarget.current = null;
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const removeBg = async () => {
    const r = backgroundRemover();
    if (!r || !sel || sel.type !== "image") return;
    setBusy("bg");
    try {
      const out = await r.remove(await (await fetch(sel.src)).blob());
      const fd = new FormData();
      fd.append("file", new File([out], "cutout.png", { type: "image/png" }));
      const res = await upload<{ url: string }>("/website/assets/", fd);
      update(sel.id, { src: res.url });
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  /* ----- template / size / article ----- */
  const rebuild = (m: Meta) => {
    if (
      dirty &&
      !confirm("Start again from the template? Your changes to this design will be replaced (you can undo).")
    )
      return false;
    commit(buildTemplate(m.template, m.size, kit, accent));
    setSelected(null);
    return true;
  };

  /* ----- output ----- */
  const render = async (mime: "image/png" | "image/jpeg", width = W) => {
    setSelected(null);
    setGuides([]);
    trRef.current?.nodes([]);
    await nextFrame();
    const stage = stageRef.current!;
    return stage.toDataURL({ mimeType: mime, quality: 0.92, pixelRatio: width / stageW });
  };
  const fileName = (ext: string) =>
    `${(meta.name || "poster").replace(/[^\w-]+/g, "-").toLowerCase()}-${W}x${H}.${ext}`;
  const download = async (ext: "png" | "jpg") => {
    setBusy(ext);
    try {
      const url = await render(ext === "png" ? "image/png" : "image/jpeg");
      const a = Object.assign(document.createElement("a"), { href: url, download: fileName(ext) });
      document.body.append(a);
      a.click();
      a.remove();
    } finally {
      setBusy(null);
    }
  };
  const save = async (): Promise<number | null> => {
    setBusy("save");
    try {
      const body = {
        name:
          meta.name.trim() ||
          `${TEMPLATES.find((t) => t.id === meta.template)?.name} ${new Date().toLocaleDateString("en-GB")}`,
        template: meta.template,
        size: meta.size,
        width: W,
        height: H,
        doc,
        article: meta.article,
      };
      const p = savedId
        ? await patch<Poster>(`/website/posters/${savedId}/`, body)
        : await post<Poster>("/website/posters/", body);
      const preview = await render("image/jpeg", 600);
      const fd = new FormData();
      fd.append("file", new File([await dataUrlToBlob(preview)], "preview.jpg", { type: "image/jpeg" }));
      await upload(`/website/posters/${p.id}/preview/`, fd);
      setMeta((m) => ({ ...m, name: body.name }));
      setDirty(false);
      qc.invalidateQueries({ queryKey: ["website", "posters"] });
      if (!savedId) {
        setSavedId(p.id);
        navigate(`/website/posters/${p.id}`, { replace: true });
      }
      toast({ text: "Poster saved", tone: "ok" });
      return p.id;
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
      return null;
    } finally {
      setBusy(null);
    }
  };

  const colours = useMemo(() => [accent, ...PRESETS.filter((c) => c.toLowerCase() !== accent.toLowerCase())], [accent]);

  return (
    <div className="studio">
      <header className="studio-bar">
        <Link to="/website/posters" className="back-link">
          ← Posters
        </Link>
        <input
          className="ps-input studio-name"
          value={meta.name}
          placeholder="Poster name"
          aria-label="Poster name"
          onChange={(e) => {
            setMeta({ ...meta, name: e.target.value });
            setDirty(true);
          }}
        />
        <div className="studio-actions">
          <IconButton label="Undo (Ctrl+Z)" onClick={undo} disabled={!canUndo}>
            <Undo2 size={18} />
          </IconButton>
          <IconButton label="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!canRedo}>
            <Redo2 size={18} />
          </IconButton>
          <Button
            variant="ghost"
            size="sm"
            icon={<Download size={16} aria-hidden />}
            loading={busy === "png"}
            onClick={() => download("png")}
          >
            PNG
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Download size={16} aria-hidden />}
            loading={busy === "jpg"}
            onClick={() => download("jpg")}
          >
            JPG
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Save size={16} aria-hidden />}
            loading={busy === "save"}
            onClick={save}
          >
            {dirty || !savedId ? "Save" : "Saved"}
          </Button>
          <Button
            variant="accent"
            size="sm"
            icon={<Globe size={16} aria-hidden />}
            onClick={() => setPublishOpen(true)}
          >
            Use on website…
          </Button>
        </div>
      </header>

      <div className="studio-grid">
        {/* ---------- left: start + add ---------- */}
        <aside className="studio-panel" aria-label="Design">
          <section className="stack-sm">
            <h2 className="studio-h">Size</h2>
            <Select
              label="Size"
              value={meta.size}
              onChange={(e) => {
                const m = { ...meta, size: e.target.value as PosterSize };
                if (rebuild(m)) setMeta(m);
              }}
            >
              {Object.entries(SIZES).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label} · {s.use}
                </option>
              ))}
            </Select>
          </section>
          <section className="stack-sm">
            <h2 className="studio-h">Start from article</h2>
            <ArticlePicker
              label="Shoe"
              by="id"
              value={meta.article ? String(meta.article) : ""}
              onChange={(v) => {
                if (
                  dirty &&
                  v &&
                  !confirm("Fill the design from this shoe? Your changes will be replaced (you can undo).")
                )
                  return;
                filledFor.current = null;
                setMeta({ ...meta, article: v ? Number(v) : null });
              }}
            />
            {kitQ.isFetching && <p className="small muted">Loading the shoe…</p>}
            {kit && (
              <p className="small muted">
                {kit.brand} {kit.name} · {kit.sizes.length ? `${kit.sizes.length} sizes in stock` : "no sizes in stock"}
              </p>
            )}
          </section>
          <section className="stack-sm">
            <h2 className="studio-h">Template</h2>
            <div className="template-grid">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={cx("template-card", meta.template === t.id && "template-card--on")}
                  aria-pressed={meta.template === t.id}
                  onClick={() => {
                    const m = { ...meta, template: t.id };
                    if (rebuild(m)) setMeta(m);
                  }}
                >
                  <b>{t.name}</b>
                  <span>{t.hint}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="stack-sm">
            <h2 className="studio-h">Add</h2>
            <div className="chip-row">
              <Button
                size="sm"
                variant="ghost"
                icon={<Type size={16} aria-hidden />}
                onClick={() =>
                  add({
                    id: uid(),
                    type: "text",
                    text: "Your text",
                    x: W * 0.1,
                    y: H * 0.1,
                    width: W * 0.8,
                    fontSize: Math.round(Math.min(W, H) * 0.08),
                    fontFamily: "Anton",
                    fontStyle: "normal",
                    fill: inkOn(doc.background),
                    align: "left",
                    letterSpacing: 0,
                    lineHeight: 1,
                    rotation: 0,
                    name: "Text",
                  })
                }
              >
                Text
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<Square size={16} aria-hidden />}
                onClick={() =>
                  add({
                    id: uid(),
                    type: "rect",
                    x: W * 0.3,
                    y: H * 0.3,
                    width: W * 0.4,
                    height: H * 0.12,
                    fill: accent,
                    cornerRadius: 16,
                    rotation: 0,
                    name: "Shape",
                  })
                }
              >
                Shape
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<CircleIcon size={16} aria-hidden />}
                onClick={() =>
                  add({
                    id: uid(),
                    type: "circle",
                    x: W / 2,
                    y: H / 2,
                    radius: Math.min(W, H) * 0.12,
                    fill: accent,
                    rotation: 0,
                    name: "Circle",
                  })
                }
              >
                Circle
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<StarIcon size={16} aria-hidden />}
                onClick={() =>
                  add(
                    badge({
                      x: W * 0.8,
                      y: H * 0.2,
                      radius: Math.min(W, H) * 0.1,
                      text: "NEW",
                      fill: accent,
                      textFill: inkOn(accent),
                      name: "Badge",
                    }),
                  )
                }
              >
                Badge
              </Button>
              <Button
                size="sm"
                variant="ghost"
                icon={<ImagePlus size={16} aria-hidden />}
                loading={busy === "photo"}
                onClick={() => {
                  replaceTarget.current = null;
                  fileRef.current?.click();
                }}
              >
                Photo
              </Button>
            </div>
            {kit && kit.photos.length > 0 && (
              <>
                <p className="small muted">
                  Photos of this shoe: click to add{sel?.type === "image" ? " (replaces the selected photo)" : ""}
                </p>
                <div className="kit-photos">
                  {kit.photos.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => fitPhoto(p.url, p.width, p.height, sel ?? undefined)}
                      aria-label={`Use photo ${p.alt}`}
                    >
                      <img src={p.url} alt="" />
                    </button>
                  ))}
                </div>
              </>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => uploadPhoto(e.target.files?.[0])}
            />
          </section>
          <section className="stack-sm">
            <h2 className="studio-h">Background</h2>
            <ColourRow
              colours={colours}
              value={doc.background}
              onChange={(c) => commit((d) => ({ ...d, background: c }), "bg")}
              label="Background colour"
            />
          </section>
        </aside>

        {/* ---------- canvas ---------- */}
        <div className="studio-canvas" ref={wrapRef}>
          <div className="studio-stage" style={{ width: stageW, height: stageH }}>
            <Stage
              ref={stageRef}
              width={stageW}
              height={stageH}
              scaleX={scale}
              scaleY={scale}
              onMouseDown={(e) => {
                if (e.target === e.target.getStage()) setSelected(null);
              }}
              onTouchStart={(e) => {
                if (e.target === e.target.getStage()) setSelected(null);
              }}
            >
              <KLayer ref={layerRef}>
                <Rect
                  x={0}
                  y={0}
                  width={W}
                  height={H}
                  fill={doc.background}
                  onMouseDown={() => setSelected(null)}
                  onTap={() => setSelected(null)}
                />
                {doc.layers.map((l) => (
                  <LayerNode
                    key={l.id + (fontsReady ? ":f" : "")}
                    l={l}
                    nodes={nodes.current}
                    onSelect={() => setSelected(l.id)}
                    onDragMove={onDragMove}
                    onDragEnd={(pos) => {
                      setGuides([]);
                      update(l.id, pos);
                    }}
                    onTransformEnd={(p) => update(l.id, p)}
                  />
                ))}
                {guides.map((g, i) => (
                  <Line
                    key={i}
                    points={g.vertical ? [g.at, 0, g.at, H] : [0, g.at, W, g.at]}
                    stroke="#FF2D87"
                    strokeWidth={1.5 / scale}
                    dash={[6 / scale, 4 / scale]}
                    listening={false}
                  />
                ))}
                <Transformer
                  ref={trRef}
                  rotateEnabled
                  keepRatio={false}
                  anchorSize={10}
                  borderStroke="#FF2D87"
                  anchorStroke="#FF2D87"
                  rotationSnaps={[0, 90, 180, 270]}
                  boundBoxFunc={(o, n) => (n.width < 10 || n.height < 10 ? o : n)}
                />
              </KLayer>
            </Stage>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>
            {SIZES[meta.size].label} · {W} × {H} px. Drag to move, handles to resize and rotate. Arrow keys nudge (Shift
            = 10 px). Pink lines = snapped.
          </p>
        </div>

        {/* ---------- right: selected + layers ---------- */}
        <aside className="studio-panel" aria-label="Selected item and layers">
          {sel ? (
            <Inspector
              l={sel}
              colours={colours}
              busy={busy}
              onChange={(p, key) => update(sel.id, p, key)}
              onSwapUpload={() => {
                replaceTarget.current = sel.id;
                fileRef.current?.click();
              }}
              onRemoveBg={removeBg}
              onMove={(how) => moveLayer(sel.id, how)}
              onDuplicate={() => duplicate(sel.id)}
              onDelete={() => removeLayer(sel.id)}
            />
          ) : (
            <p className="small muted">Click anything on the poster to change it.</p>
          )}
          <section className="stack-sm">
            <h2 className="studio-h">Layers</h2>
            <ol className="layer-list">
              {[...doc.layers].reverse().map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    className={cx("layer-item", l.id === selected && "layer-item--on")}
                    onClick={() => setSelected(l.id)}
                    aria-pressed={l.id === selected}
                  >
                    <span className="layer-kind">
                      {l.type === "text" ? (
                        <Type size={14} aria-hidden />
                      ) : l.type === "image" ? (
                        <ImagePlus size={14} aria-hidden />
                      ) : l.type === "badge" ? (
                        <StarIcon size={14} aria-hidden />
                      ) : l.type === "circle" ? (
                        <CircleIcon size={14} aria-hidden />
                      ) : (
                        <Square size={14} aria-hidden />
                      )}
                    </span>
                    <span className="layer-name">
                      {l.type === "text" ? (l as TextLayer).text.slice(0, 28) : (l.name ?? l.type)}
                    </span>
                    {l.locked && <Lock size={12} aria-label="locked" />}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>

      {publishOpen && (
        <PublishSheet
          size={meta.size}
          name={meta.name}
          isOwner={isOwner}
          onClose={() => setPublishOpen(false)}
          go={async (target, title) => {
            const pid = await save();
            if (!pid) return;
            setBusy("publish");
            try {
              const url = await render("image/jpeg");
              const fd = new FormData();
              fd.append("file", new File([await dataUrlToBlob(url)], fileName("jpg"), { type: "image/jpeg" }));
              fd.append("target", target);
              fd.append("title", title);
              await upload(`/website/posters/${pid}/publish/`, fd);
              setPublishOpen(false);
              const where = { slide: "/website", popup: "/website/popups", banner: "/website/banners" }[target];
              qc.invalidateQueries({ queryKey: ["website"] });
              toast({
                text: `Added as a ${target === "slide" ? "hero slide" : target === "popup" ? "pop-up" : "banner"}, switched off. Check it, then turn it on.`,
                tone: "ok",
                action: { label: "Open", run: () => navigate(where) },
              });
            } catch (e) {
              toast({ text: e instanceof ApiError ? e.message : "Couldn't put it on the website.", tone: "error" });
            } finally {
              setBusy(null);
            }
          }}
          busy={busy === "publish" || busy === "save"}
        />
      )}
    </div>
  );
}
