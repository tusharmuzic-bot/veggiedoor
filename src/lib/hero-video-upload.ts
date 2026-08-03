import { supabase } from "@/integrations/supabase/client";

/**
 * Upload pipeline for hero background videos.
 *
 * Real HLS transcoding needs ffmpeg on the server; browser-only pipeline:
 *   1) validates the file,
 *   2) probes dimensions + duration,
 *   3) auto-captures a poster JPEG,
 *   4) uploads video + poster to `cms-media` via XHR (progress events),
 *   5) returns long-lived signed URLs.
 *
 * Progress: onProgress receives byte-accurate uploaded/total values so the
 * UI can render a real progress bar. If the upload fails mid-flight, the
 * pipeline throws — callers keep the original File and can retry.
 *
 * For adaptive streaming, admins paste a pre-transcoded HLS playlist URL
 * (e.g. from Mux / Cloudflare Stream / bunny.net). The storefront player
 * loads .m3u8 via hls.js and gracefully falls back to the MP4 <source>s
 * for browsers without HLS.
 */

const BUCKET = "cms-media";
const MAX_MB = 25;
const SIGN_TTL = 60 * 60 * 24 * 365; // 1 year

export type HeroVideoUploadResult = {
  videoUrl: string;
  posterUrl: string;
  path: string;
  width: number;
  height: number;
  durationSec: number;
  sizeMB: number;
  mime: string;
};

export type HeroUploadProgress = {
  step:
    | "validating"
    | "probing"
    | "poster"
    | "uploading-video"
    | "uploading-poster"
    | "signing"
    | "done";
  message: string;
  /** 0..1 completion for the current step. Populated during uploads. */
  ratio?: number;
  /** Bytes uploaded so far for the current upload step. */
  loaded?: number;
  total?: number;
};

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 40) || "hero"
  );
}

/**
 * XHR upload to Supabase Storage with real upload-progress events. The
 * storage-js SDK's `upload()` uses fetch which cannot expose progress, so
 * we hit the same REST endpoint directly.
 */
async function xhrUpload(
  bucket: string,
  path: string,
  body: Blob,
  contentType: string,
  onProgress?: (loaded: number, total: number) => void,
): Promise<XMLHttpRequest> {
  // Resolve the session BEFORE creating the promise. An async promise
  // executor swallows rejections thrown before the first await of the XHR
  // listeners, which left failed uploads hanging forever.
  const url = `${(supabase as unknown as { supabaseUrl: string }).supabaseUrl}/storage/v1/object/${bucket}/${encodeURI(path)}`;
  const { data: sess } = await supabase.auth.getSession();
  const apikey = (supabase as unknown as { supabaseKey: string }).supabaseKey;
  const token = sess.session?.access_token ?? apikey;

  return new Promise<XMLHttpRequest>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.setRequestHeader("apikey", apikey);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "31536000");
    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded, e.total);
    });
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr);
      else {
        let msg = `Upload failed (${xhr.status})`;
        try {
          const j = JSON.parse(xhr.responseText);
          if (j.message) msg = j.message;
        } catch {
          /* noop */
        }
        reject(new Error(msg));
      }
    });
    xhr.addEventListener("error", () =>
      reject(new Error("Network error during upload. Check your connection and retry.")),
    );
    xhr.addEventListener("abort", () => reject(new Error("Upload cancelled.")));
    xhr.send(body);
  });
}

async function probe(
  file: File,
): Promise<{ width: number; height: number; durationSec: number; posterBlob: Blob }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    video.crossOrigin = "anonymous";
    const cleanup = () => URL.revokeObjectURL(url);

    video.addEventListener(
      "loadedmetadata",
      () => {
        // Seek slightly past the very first frame to avoid black/fade-in.
        video.currentTime = Math.min(0.6, Math.max(0.1, (video.duration || 1) * 0.02));
      },
      { once: true },
    );

    video.addEventListener(
      "seeked",
      () => {
        try {
          const canvas = document.createElement("canvas");
          const targetW = Math.min(1600, video.videoWidth || 1280);
          const ratio = targetW / (video.videoWidth || targetW);
          canvas.width = targetW;
          canvas.height = Math.round((video.videoHeight || 720) * ratio);
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas 2D unavailable");
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(
            (blob) => {
              cleanup();
              if (!blob) return reject(new Error("Could not generate poster frame"));
              resolve({
                width: video.videoWidth,
                height: video.videoHeight,
                durationSec: video.duration || 0,
                posterBlob: blob,
              });
            },
            "image/jpeg",
            0.82,
          );
        } catch (err) {
          cleanup();
          reject(err);
        }
      },
      { once: true },
    );

    video.addEventListener(
      "error",
      () => {
        cleanup();
        reject(
          new Error("This file could not be decoded. Try an MP4 (H.264) or WebM (VP9) export."),
        );
      },
      { once: true },
    );
  });
}

export async function uploadHeroVideo(
  file: File,
  onProgress?: (p: HeroUploadProgress) => void,
): Promise<HeroVideoUploadResult> {
  const emit = (step: HeroUploadProgress["step"], message: string) =>
    onProgress?.({ step, message });

  emit("validating", "Checking file…");
  if (!file.type.startsWith("video/")) throw new Error("Please choose a video file (MP4 or WebM).");
  const sizeMB = file.size / (1024 * 1024);
  if (sizeMB > MAX_MB)
    throw new Error(
      `Video is ${sizeMB.toFixed(1)}MB — please compress under ${MAX_MB}MB for fast loading.`,
    );

  emit("probing", "Reading video dimensions…");
  emit("poster", "Capturing poster frame…");
  const { width, height, durationSec, posterBlob } = await probe(file);

  const stamp = Date.now();
  const base = `hero/${stamp}-${slugify(file.name)}`;
  const videoPath = `${base}.${file.name.split(".").pop()?.toLowerCase() || "mp4"}`;
  const posterPath = `${base}.poster.jpg`;

  emit("uploading-video", "Uploading video…");
  await xhrUpload(BUCKET, videoPath, file, file.type, (loaded, total) => {
    onProgress?.({
      step: "uploading-video",
      message: `Uploading video · ${Math.round((loaded / total) * 100)}%`,
      ratio: total ? loaded / total : 0,
      loaded,
      total,
    });
  });

  emit("uploading-poster", "Uploading poster…");
  await xhrUpload(BUCKET, posterPath, posterBlob, "image/jpeg", (loaded, total) => {
    onProgress?.({
      step: "uploading-poster",
      message: `Uploading poster · ${Math.round((loaded / total) * 100)}%`,
      ratio: total ? loaded / total : 0,
      loaded,
      total,
    });
  });

  emit("signing", "Generating URLs…");
  const [sv, sp] = await Promise.all([
    supabase.storage.from(BUCKET).createSignedUrl(videoPath, SIGN_TTL),
    supabase.storage.from(BUCKET).createSignedUrl(posterPath, SIGN_TTL),
  ]);
  if (sv.error || !sv.data) throw sv.error ?? new Error("Could not sign video URL");
  if (sp.error || !sp.data) throw sp.error ?? new Error("Could not sign poster URL");

  emit("done", "Ready");
  return {
    videoUrl: sv.data.signedUrl,
    posterUrl: sp.data.signedUrl,
    path: videoPath,
    width,
    height,
    durationSec,
    sizeMB,
    mime: file.type,
  };
}
