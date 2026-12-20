import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Palette, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { del, get } from "../../api/client";
import type { PosterListItem, PosterSize } from "../../api/website";
import {
  Button,
  Empty,
  IconButton,
  PageHeader,
  QueryState,
  Select,
  Sheet,
  SkeletonGrid,
  errorText,
  useToast,
} from "../../components/ui";
import { useAuth } from "../../lib/auth";
import { ago } from "../../lib/format";
import { ArticlePicker, WebsiteTabs } from "./shared";
import { SIZES, TEMPLATES, type TemplateId } from "./studio/templates";

const KEY = ["website", "posters"];

export function PostersPage() {
  const q = useQuery({ queryKey: KEY, queryFn: () => get<PosterListItem[]>("/website/posters/") });
  const [creating, setCreating] = useState(false);
  const { isOwner } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const remove = async (p: PosterListItem) => {
    if (!confirm(`Delete poster “${p.name}”? Slides or pop-ups made from it stay on the website.`)) return;
    try {
      await del(`/website/posters/${p.id}/`);
      qc.invalidateQueries({ queryKey: KEY });
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
    }
  };
  return (
    <div className="page">
      <PageHeader
        title="Website"
        actions={
          <Button variant="accent" icon={<Plus size={18} aria-hidden />} onClick={() => setCreating(true)}>
            New poster
          </Button>
        }
      />
      <WebsiteTabs />
      <p className="muted small" style={{ marginBottom: 16 }}>
        Make Instagram posts, stories, website heroes and pop-ups from 6 templates, filled in from any shoe. Download as
        PNG / JPG, or put it straight on the website.
      </p>
      <QueryState
        q={q}
        loading={<SkeletonGrid count={4} />}
        empty={(d) =>
          d.length === 0 && (
            <Empty
              icon={<Palette size={22} aria-hidden />}
              title="No posters yet"
              hint="Pick a template and a shoe: the photo, name, price and sizes are filled in for you."
              action={
                <Button variant="accent" onClick={() => setCreating(true)}>
                  Make your first poster
                </Button>
              }
            />
          )
        }
      >
        {(d) => (
          <ul className="poster-grid">
            {d.map((p) => (
              <li key={p.id} className="poster-card">
                <Link
                  to={`/website/posters/${p.id}`}
                  className="poster-thumb"
                  style={{ aspectRatio: `${p.width} / ${p.height}` }}
                  aria-label={`Open ${p.name}`}
                >
                  {p.preview_url ? <img src={p.preview_url} alt="" /> : <Palette size={24} aria-hidden />}
                </Link>
                <div className="row-center" style={{ justifyContent: "space-between", gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <Link to={`/website/posters/${p.id}`} className="link strong">
                      {p.name}
                    </Link>
                    <p className="small muted">
                      {SIZES[p.size]?.label ?? p.size} · {ago(p.updated_at)}
                    </p>
                  </div>
                  {isOwner && (
                    <IconButton label={`Delete ${p.name}`} onClick={() => remove(p)}>
                      <Trash2 size={18} />
                    </IconButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      {creating && <NewPosterSheet onClose={() => setCreating(false)} />}
    </div>
  );
}

function NewPosterSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [template, setTemplate] = useState<TemplateId>("new-arrival");
  const [size, setSize] = useState<PosterSize>("post");
  const [article, setArticle] = useState("");
  return (
    <Sheet
      open
      onClose={onClose}
      title="New poster"
      footer={
        <Button
          variant="accent"
          onClick={() =>
            navigate(`/website/posters/new?template=${template}&size=${size}${article ? `&article=${article}` : ""}`)
          }
        >
          Open in the studio
        </Button>
      }
    >
      <div className="stack">
        <fieldset className="radio-cards">
          <legend className="strong small" style={{ marginBottom: 8 }}>
            Template
          </legend>
          {TEMPLATES.map((t) => (
            <label key={t.id} className="radio-card" data-checked={template === t.id}>
              <input type="radio" name="tpl" checked={template === t.id} onChange={() => setTemplate(t.id)} />
              <span>
                <b>{t.name}</b>
                <br />
                <span className="small muted">{t.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Select label="Size" value={size} onChange={(e) => setSize(e.target.value as PosterSize)}>
          {Object.entries(SIZES).map(([k, s]) => (
            <option key={k} value={k}>
              {s.label} · {s.use}
            </option>
          ))}
        </Select>
        <ArticlePicker label="Start from a shoe (optional)" by="id" value={article} onChange={(v) => setArticle(v)} />
      </div>
    </Sheet>
  );
}
