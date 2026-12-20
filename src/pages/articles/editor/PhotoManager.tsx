import { ChevronLeft, ChevronRight, GripVertical, ImagePlus, Star, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { del, post, upload } from "../../../api/client";
import type { ArticleDetail, ArticleImage } from "../../../api/types";
import { ShoeThumb } from "../../../components/shoe";
import { Button, Card, cx, errorText, IconButton, useToast } from "../../../components/ui";
import { useAuth } from "../../../lib/auth";

export function PhotoManager({ article, onChange }: { article: ArticleDetail; onChange: () => void }) {
  const toast = useToast();
  const { isOwner } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [order, setOrder] = useState<ArticleImage[]>(article.images);
  const [uploading, setUploading] = useState(0);
  const [target, setTarget] = useState<string>("");
  const [drag, setDrag] = useState<number | null>(null);
  useEffect(() => setOrder(article.images), [article.images]);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    setUploading(list.length);
    for (const file of list) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        toast({ text: `${file.name}: use JPG, PNG or WebP`, tone: "error" });
        setUploading((n) => n - 1);
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        toast({ text: `${file.name} is over 8 MB`, tone: "error" });
        setUploading((n) => n - 1);
        continue;
      }
      const fd = new FormData();
      fd.append("article", String(article.id));
      if (target) fd.append("colourway", target);
      fd.append("file", file);
      const cw = article.colourways.find((c) => String(c.id) === target);
      fd.append("alt_text", `${article.brand_name} ${article.name}${cw ? ` in ${cw.name}` : ""}`);
      try {
        await upload("/images/", fd);
      } catch (e) {
        toast({ text: `${file.name}: ${errorText(e)}`, tone: "error" });
      }
      setUploading((n) => n - 1);
    }
    if (fileRef.current) fileRef.current.value = "";
    onChange();
  };

  const saveOrder = async (next: ArticleImage[]) => {
    setOrder(next);
    try {
      await post("/images/reorder/", { article: article.id, ids: next.map((i) => i.id) });
      onChange();
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
      setOrder(article.images);
    }
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = [...order];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    saveOrder(next);
  };

  return (
    <Card
      title="Photos"
      action={
        <div className="row-center">
          <select
            className="ps-input filter-select"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            aria-label="Colour for new photos"
          >
            <option value="">Photos for: all colours</option>
            {article.colourways.map((c) => (
              <option key={c.id} value={c.id}>
                Photos for: {c.name}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            icon={<ImagePlus size={16} aria-hidden />}
            loading={uploading > 0}
            onClick={() => fileRef.current?.click()}
          >
            Upload
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            hidden
            onChange={(e) => onFiles(e.target.files)}
          />
        </div>
      }
    >
      {order.length === 0 ? (
        <button
          type="button"
          className="dropzone"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onFiles(e.dataTransfer.files);
          }}
        >
          <ImagePlus size={28} aria-hidden />
          <span>
            <b>Add photos</b> · JPG, PNG or WebP up to 8 MB. Drop files here or tap to choose.
          </span>
        </button>
      ) : (
        <>
          <p className="muted small">Drag to reorder. The ★ photo is the cover on the grid and the website.</p>
          <ul
            className="photo-grid"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              if (e.dataTransfer.files.length) {
                e.preventDefault();
                onFiles(e.dataTransfer.files);
              }
            }}
          >
            {order.map((img, i) => (
              <li
                key={img.id}
                draggable
                onDragStart={() => setDrag(i)}
                onDragEnd={() => setDrag(null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag !== null) move(drag, i);
                  setDrag(null);
                }}
                className={cx("photo", drag === i && "photo--drag", img.is_main && "photo--main")}
              >
                <ShoeThumb image={img.urls} alt={img.alt_text} size="fill" />
                <span className="photo-grip" aria-hidden>
                  <GripVertical size={16} />
                </span>
                <span className="photo-tag">
                  {article.colourways.find((c) => c.id === img.colourway)?.name ?? "All colours"}
                </span>
                <div className="photo-actions">
                  <IconButton label="Move earlier" disabled={i === 0} onClick={() => move(i, i - 1)}>
                    <ChevronLeft size={16} />
                  </IconButton>
                  <IconButton
                    label={img.is_main ? "Main photo" : "Set as main photo"}
                    className={img.is_main ? "is-main" : ""}
                    onClick={async () => {
                      await post(`/images/${img.id}/set_main/`);
                      onChange();
                    }}
                  >
                    <Star size={16} />
                  </IconButton>
                  <IconButton label="Move later" disabled={i === order.length - 1} onClick={() => move(i, i + 1)}>
                    <ChevronRight size={16} />
                  </IconButton>
                  {isOwner && (
                    <IconButton
                      label="Delete photo"
                      onClick={async () => {
                        if (!confirm("Delete this photo?")) return;
                        try {
                          await del(`/images/${img.id}/`);
                          onChange();
                        } catch (e) {
                          toast({ text: errorText(e), tone: "error" });
                        }
                      }}
                    >
                      <Trash2 size={16} />
                    </IconButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
