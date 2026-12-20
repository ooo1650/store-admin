/** Poster Studio: make advertising pictures in the browser (react-konva), then download them or put them straight on
 *  the website as a hero slide, pop-up or banner. Documents are plain JSON (api/website.ts Layer types). */
import "@fontsource/anton/400.css";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/700.css";

import { useState } from "react";
import type { PosterSize } from "../../../api/website";
import { Button, Sheet, TextInput } from "../../../components/ui";
import { SIZES } from "./templates";

export const RECOMMENDED: Record<PosterSize, "slide" | "popup" | "banner"> = {
  hero: "slide",
  popup: "popup",
  post: "popup",
  story: "popup",
};

export function PublishSheet({
  size,
  name,
  onClose,
  go,
  busy,
}: {
  size: PosterSize;
  name: string;
  isOwner: boolean;
  onClose: () => void;
  go: (t: "slide" | "popup" | "banner", title: string) => void;
  busy: boolean;
}) {
  const [target, setTarget] = useState<"slide" | "popup" | "banner">(RECOMMENDED[size]);
  const [title, setTitle] = useState(name);
  const mismatch = (target === "slide" || target === "banner") && size !== "hero";
  return (
    <Sheet
      open
      onClose={onClose}
      title="Use on website as…"
      footer={
        <Button variant="accent" loading={busy} onClick={() => go(target, title || name || "Poster")}>
          Put it on the website
        </Button>
      }
    >
      <div className="stack">
        <fieldset className="radio-cards">
          <legend className="sr-only">Where</legend>
          {(
            [
              ["slide", "Hero slide", "The big showcase on the home page"],
              ["popup", "Pop-up", "Shown once to visitors"],
              ["banner", "Mid-page banner", "Wide block on the home page"],
            ] as const
          ).map(([v, l, h]) => (
            <label key={v} className="radio-card" data-checked={target === v}>
              <input type="radio" name="target" checked={target === v} onChange={() => setTarget(v)} />
              <span>
                <b>{l}</b>
                <br />
                <span className="small muted">{h}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {mismatch && (
          <p className="form-alert form-alert--warn">
            This poster is {SIZES[size].use}. Hero slides and banners are wide (1920 × 800): the website will crop it.
            Switch the size to “Website hero” for the best fit.
          </p>
        )}
        <TextInput
          label="Title (used as the picture description)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <p className="small muted">
          The full-size picture goes straight to the website. It's added <b>switched off</b> so you can check the button
          and dates before turning it on. Linked to the shoe if you started from one.
        </p>
      </div>
    </Sheet>
  );
}
