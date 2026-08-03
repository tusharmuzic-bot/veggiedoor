import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { parseStorageUrl, resolveSignedUrl } from "@/lib/storage-url";

/**
 * Drop-in <img> that transparently falls back to a signed URL when the
 * public URL is blocked (e.g. workspace-restricted private buckets).
 *
 * On the first onError we detect whether `src` is a Supabase Storage URL;
 * if so we re-sign it and swap. Non-storage URLs use `fallbackSrc` (if
 * provided) or leave the broken image in place.
 */
type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "onError"> & {
  fallbackSrc?: string;
};

export function SmartImage({ src, fallbackSrc, ...rest }: Props) {
  const [current, setCurrent] = useState<string | undefined>(
    typeof src === "string" ? src : undefined,
  );
  const triedSigned = useRef(false);
  const triedFallback = useRef(false);

  useEffect(() => {
    triedSigned.current = false;
    triedFallback.current = false;
    setCurrent(typeof src === "string" ? src : undefined);
  }, [src]);

  const onErr = async () => {
    if (!triedSigned.current && typeof current === "string") {
      triedSigned.current = true;
      const parsed = parseStorageUrl(current);
      if (parsed) {
        try {
          const signed = await resolveSignedUrl(parsed.bucket, parsed.path);
          setCurrent(signed);
          return;
        } catch {
          /* fall through */
        }
      }
    }
    if (!triedFallback.current && fallbackSrc) {
      triedFallback.current = true;
      setCurrent(fallbackSrc);
    }
  };

  return <img {...rest} src={current} onError={onErr} />;
}
