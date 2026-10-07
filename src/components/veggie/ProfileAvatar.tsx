import { useEffect, useState } from "react";
import { parseStorageUrl, resolveSignedUrl } from "@/lib/storage-url";

/** Same private-storage recovery for the header and profile editor. */
export function ProfileAvatar({ src, name, className }: {
  src: string | null | undefined;
  name: string;
  className?: string;
}) {
  const [resolved, setResolved] = useState<{ source: string; url: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setResolved(null);
    setFailed(null);
    const parsed = src ? parseStorageUrl(src) : null;
    if (src && parsed) {
      const source = src;
      void resolveSignedUrl(parsed.bucket, parsed.path).then(
        (url) => { if (alive) setResolved({ source, url }); },
        () => { /* Public objects can still load when signing is unavailable. */ },
      );
    }
    return () => { alive = false; };
  }, [src]);
  const url = resolved && resolved.source === src ? resolved.url : src;
  return url && failed !== url ? (
    <img src={url} alt={`${name || "Your"} profile photo`} width={320} height={320}
      decoding="async" className={className} onError={() => setFailed(url)} />
  ) : <span className="font-bold" aria-label="Profile initials">{(name || "V").charAt(0).toUpperCase()}</span>;
}