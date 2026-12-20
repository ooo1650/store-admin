import { useQuery } from "@tanstack/react-query";
import { get } from "./client";
import type { Brand, Category, ShopSettings } from "./types";

export function useShopSettings() {
  return useQuery({ queryKey: ["settings"], queryFn: () => get<ShopSettings>("/settings/"), staleTime: 300_000 });
}

export function useBrands() {
  return useQuery({ queryKey: ["brands"], queryFn: () => get<Brand[]>("/brands/"), staleTime: 300_000 });
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: () => get<Category[]>("/categories/"), staleTime: 300_000 });
}
