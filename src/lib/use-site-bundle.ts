import { useSuspenseQuery } from "@tanstack/react-query";
import { siteBundleQueryOptions } from "@/routes/__root";
import type { DbNavItem } from "@/lib/site-content.functions";

export function useSiteBundle() {
  return useSuspenseQuery(siteBundleQueryOptions).data;
}

export function useNavMenu(key: string): DbNavItem[] {
  const bundle = useSiteBundle();
  return bundle.menus[key] ?? [];
}

export function useSiteContent<T = unknown>(key: string, fallback?: T): T {
  const bundle = useSiteBundle();
  return (bundle.content[key] as T) ?? (fallback as T);
}