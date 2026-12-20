/** Poster Studio: make advertising pictures in the browser (react-konva), then download them or put them straight on
 *  the website as a hero slide, pop-up or banner. Documents are plain JSON (api/website.ts Layer types). */
import "@fontsource/anton/400.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/700.css";

import { useQuery } from "@tanstack/react-query";
import { useParams, useSearchParams } from "react-router";
import { get } from "../../../api/client";
import { useShopSettings } from "../../../api/queries";
import type { Poster, PosterDoc, PosterSize } from "../../../api/website";
import { ErrorState, Skeleton } from "../../../components/ui";
import { Studio, type Meta } from "./Studio";
import { SIZES, TEMPLATES, type TemplateId } from "./templates";

export function PosterStudioPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const isNew = id === "new";
  const q = useQuery({
    queryKey: ["poster", id],
    queryFn: () => get<Poster>(`/website/posters/${id}/`),
    enabled: !isNew,
  });
  const settings = useShopSettings();
  if (!isNew && q.isPending)
    return (
      <div className="page">
        <Skeleton rows={2} height={300} />
      </div>
    );
  if (!isNew && q.isError)
    return (
      <div className="page">
        <ErrorState error={q.error} retry={() => q.refetch()} />
      </div>
    );
  if (settings.isPending)
    return (
      <div className="page">
        <Skeleton rows={2} height={300} />
      </div>
    );
  const accent = settings.data?.accent_color ?? "#FF5A1F";
  const initial: { meta: Meta; doc: PosterDoc | null } = q.data
    ? {
        meta: {
          name: q.data.name,
          size: q.data.size,
          template: (q.data.template || "new-arrival") as TemplateId,
          article: q.data.article,
        },
        doc: q.data.doc,
      }
    : {
        meta: {
          name: "",
          size: (params.get("size") as PosterSize) in SIZES ? (params.get("size") as PosterSize) : "post",
          template: (TEMPLATES.some((t) => t.id === params.get("template"))
            ? params.get("template")
            : "new-arrival") as TemplateId,
          article: params.get("article") ? Number(params.get("article")) : null,
        },
        doc: null,
      };
  return (
    <Studio
      key={id === "new" ? "new" : "saved"}
      posterId={isNew ? null : Number(id)}
      initial={initial}
      accent={accent}
    />
  );
}
