import { useRouterState } from "@tanstack/react-router";

// Reads ?preview=1 from the URL and keeps it in sync with client-side
// navigations. Cheap and safe to call anywhere; renders once server-side
// as `false` and hydrates to the real value on the client.
export function usePreviewMode(): boolean {
  return useRouterState({
    select: (state) => new URLSearchParams(state.location.searchStr).get("preview") === "1",
  });
}

export function previewHref(path: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}preview=1`;
}
