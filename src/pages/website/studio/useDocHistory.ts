import { useCallback, useRef, useState } from "react";
import type { PosterDoc } from "../../../api/website";

const MAX_STEPS = 60;
const COALESCE_MS = 800; // edits with the same key this close together are one undo step (typing, nudging)

/** The poster being edited, with undo / redo. `onChange` runs after every user edit (not after undo/redo/reset). */
export function useDocHistory(initial: () => PosterDoc, onChange: () => void) {
  const [doc, setDoc] = useState<PosterDoc>(initial);
  const [past, setPast] = useState<PosterDoc[]>([]);
  const [future, setFuture] = useState<PosterDoc[]>([]);
  const lastKey = useRef<{ key: string; at: number } | null>(null);

  const commit = useCallback(
    (next: PosterDoc | ((d: PosterDoc) => PosterDoc), key?: string) => {
      setDoc((cur) => {
        const n = typeof next === "function" ? next(cur) : next;
        const now = Date.now();
        const coalesce = key && lastKey.current?.key === key && now - lastKey.current.at < COALESCE_MS;
        if (!coalesce) setPast((p) => [...p.slice(-MAX_STEPS), cur]);
        lastKey.current = key ? { key, at: now } : null;
        setFuture([]);
        return n;
      });
      onChange();
    },
    [onChange],
  );

  const undo = useCallback(() => {
    setPast((p) => {
      if (!p.length) return p;
      const prev = p[p.length - 1];
      setDoc((cur) => {
        setFuture((f) => [cur, ...f]);
        return prev;
      });
      lastKey.current = null;
      return p.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (!f.length) return f;
      const nxt = f[0];
      setDoc((cur) => {
        setPast((p) => [...p, cur]);
        return nxt;
      });
      lastKey.current = null;
      return f.slice(1);
    });
  }, []);

  /** Replace the document and forget the history (a new template or article). */
  const reset = useCallback((next: PosterDoc) => {
    setDoc(next);
    setPast([]);
    setFuture([]);
    lastKey.current = null;
  }, []);

  return { doc, commit, undo, redo, reset, canUndo: past.length > 0, canRedo: future.length > 0 };
}
