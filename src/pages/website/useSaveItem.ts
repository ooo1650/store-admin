import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, del, patch, post } from "../../api/client";
import { errorText, useToast } from "../../components/ui";

export function useSave<T extends { id: number }>(base: string, key: unknown[]) {
  const qc = useQueryClient();
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const save = async (saved: T | null, body: object): Promise<T | null> => {
    setBusy(true);
    setErrors({});
    try {
      const r = saved ? await patch<T>(`${base}${saved.id}/`, body) : await post<T>(base, body);
      qc.invalidateQueries({ queryKey: key });
      toast({ text: "Saved. The website updates within a minute.", tone: "ok" });
      return r;
    } catch (e) {
      if (e instanceof ApiError) setErrors(e.fields);
      toast({ text: errorText(e), tone: "error" });
      return null;
    } finally {
      setBusy(false);
    }
  };
  const remove = async (saved: T, what: string) => {
    if (!confirm(`Delete this ${what}?`)) return false;
    try {
      await del(`${base}${saved.id}/`);
      qc.invalidateQueries({ queryKey: key });
      return true;
    } catch (e) {
      toast({ text: errorText(e), tone: "error" });
      return false;
    }
  };
  return { save, remove, errors, busy, refresh: () => qc.invalidateQueries({ queryKey: key }) };
}
