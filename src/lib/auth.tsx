import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { ApiError, get, post } from "../api/client";
import type { Me } from "../api/types";

type Auth = { me: Me | null; loading: boolean; isOwner: boolean; logout: () => Promise<void>; refresh: () => void };
const Ctx = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const q = useQuery<Me | null>({
    queryKey: ["me"],
    queryFn: async () => {
      try {
        return await get<Me>("/auth/me/");
      } catch (e) {
        if (e instanceof ApiError && (e.status === 403 || e.status === 401)) return null;
        throw e;
      }
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });
  useEffect(() => {
    const onForbidden = () => qc.invalidateQueries({ queryKey: ["me"] });
    window.addEventListener("ps:forbidden", onForbidden);
    return () => window.removeEventListener("ps:forbidden", onForbidden);
  }, [qc]);
  const value: Auth = {
    me: q.data ?? null,
    loading: q.isPending,
    isOwner: q.data?.role === "owner",
    refresh: () => qc.invalidateQueries({ queryKey: ["me"] }),
    logout: async () => {
      await post("/auth/logout/").catch(() => undefined);
      qc.clear();
      qc.setQueryData(["me"], null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): Auth {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}
