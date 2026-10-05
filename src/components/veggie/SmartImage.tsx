import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { parseStorageUrl, resolveSignedUrl } from "@/lib/storage-url";
import { reportImageFailure, type ImageFailureContext } from "@/lib/image-health";

/**
 * Drop-in <img> that transparently falls back to a signed URL when the
 * public URL is blocked (e.g. workspace-restricted private buckets).
 *
 * On the first onError we detect whether `src` is a Supabase Storage URL;
 * if so we re-sign it and swap. Non-storage URLs use `fallbackSrc` (if
 * provided) or leave the broken image in place.
 *
 * When every attempt is exhausted the failure is reported to the error sink
 * so the offending record shows up in the catalogue audit — the image is
 * never quietly hidden.
 */
type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "onError"> & {
  fallbackSrc?: string;
  /** Audit metadata so a failure names the exact record. */
  audit?: ImageFailureContext;
};

export function SmartImage({ src, fallbackSrc, audit, ...rest }: Props) {
  const [current, setCurrent] = useState<string | undefined>(
    typeof src === "string" ? src : undefined,
  );
  const triedSigned = useRef(false);
  const triedFallback = useRef(false);
  const sourceVersion = useRef(0);

  useEffect(() => {
    sourceVersion.current += 1;
    triedSigned.current = false;
    triedFallback.current = false;
    setCurrent(typeof src === "string" ? src : undefined);
  }, [src]);

  const onErr = async () => {
    const version = sourceVersion.current;
    if (!triedSigned.current && typeof current === "string") {
      triedSigned.current = true;
      const parsed = parseStorageUrl(current);
      if (parsed) {
        try {
          const signed = await resolveSignedUrl(parsed.bucket, parsed.path);
          if (version !== sourceVersion.current) return;
          setCurrent(signed);
          return;
        } catch {
          /* fall through */
        }
      }
    }
    if (!triedFallback.current && fallbackSrc && current !== fallbackSrc) {
      triedFallback.current = true;
      setCurrent(fallbackSrc);
      return;
    }
    // Every recovery path is exhausted — surface it.
    reportImageFailure(typeof src === "string" ? src : (current ?? ""), audit ?? {});
  };

  return (
    <img
      loading="lazy"
      decoding="async"
      {...rest}
      data-image-silent="true"
      src={current}
      onError={onErr}
    />
  );
}

