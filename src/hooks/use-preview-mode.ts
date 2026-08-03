import { useEffect, useState } from "react";

// Reads ?preview=1 from the URL and keeps it in sync with client-side
// navigations. Cheap and safe to call anywhere; renders once server-side
// as `false` and hydrates to the real value on the client.
export function usePreviewMode(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => setOn(new URLSearchParams(window.location.search).get("preview") === "1");
    read();
    window.addEventListener("popstate", read);
    // TanStack Router doesn't fire popstate on push; poll search on click too.
    const int = window.setInterval(read, 800);
    return () => {
      window.removeEventListener("popstate", read);
      window.clearInterval(int);
    };
  }, []);
  return on;
}

export function previewHref(path: string): string {
  const sep = path.includes("?") ? "&" : "?";
  return `${path}${sep}preview=1`;
}
