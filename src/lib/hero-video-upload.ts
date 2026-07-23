import { supabase } from "@/integrations/supabase/client";

/**
 * Upload pipeline for hero background videos.
 *
 * Real transcoding (H.265/AV1/multi-resolution) needs ffmpeg on the server;
 * this pipeline runs entirely in the browser + Supabase Storage, so it:
 *   1) validates the uploaded file (codec-agnostic, size cap),
 *   2) probes intrinsic size + duration,
 *   3) auto-captures a poster JPEG from the first meaningful frame,
 *   4) uploads video + poster to the `cms-media` bucket,
 *   5) returns long-lived signed URLs the CMS can persist.
 *
 * Admins can upload a separate mobile variant (typically re-exported at 720p
 * H.264 in a desktop tool) and the storefront serves the right one via
 * <source media="(max-width: 768px)">.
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
  step: "validating" | "probing" | "poster" | "uploading-video" | "uploading-poster" | "signing" | "done";
  message: string;
};

function slugify(name: string) {
  return name.toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || "hero";
}

async function probe(file: File): Promise<{ width: number; height: number; durationSec: number; posterBlob: Blob }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    video.crossOrigin = "anonymous";
    const cleanup = () => URL.revokeObjectURL(url);

    video.addEventListener("loadedmetadata", () => {
      // Seek slightly past the very first frame to avoid black/fade-in.
      video.currentTime = Math.min(0.6, Math.max(0.1, (video.duration || 1) * 0.02));
    }, { once: true });

    video.addEventListener("seeked", () => {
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
    }, { once: true });

    video.addEventListener("error", () => {
      cleanup();
      reject(new Error("This file could not be decoded. Try an MP4 (H.264) or WebM (VP9) export."));
    }, { once: true });
  });
}

export async function uploadHeroVideo(
  file: File,
  onProgress?: (p: HeroUploadProgress) => void,
): Promise<HeroVideoUploadResult> {
  const emit = (step: HeroUploadProgress["step"], message: string) => onProgress?.({ step, message });

  emit("validating", "Checking file…");
  if (!file.type.startsWith("video/")) throw new Error("Please choose a video file (MP4 or WebM).");
  const sizeMB = file.size / (1024 * 1024);
  if (sizeMB > MAX_MB) throw new Error(`Video is ${sizeMB.toFixed(1)}MB — please compress under ${MAX_MB}MB for fast loading.`);

  emit("probing", "Reading video dimensions…");
  emit("poster", "Capturing poster frame…");
  const { width, height, durationSec, posterBlob } = await probe(file);

  const stamp = Date.now();
  const base = `hero/${stamp}-${slugify(file.name)}`;
  const videoPath = `${base}.${file.name.split(".").pop()?.toLowerCase() || "mp4"}`;
  const posterPath = `${base}.poster.jpg`;

  emit("uploading-video", "Uploading video…");
  const up1 = await supabase.storage.from(BUCKET).upload(videoPath, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
  if (up1.error) throw up1.error;

  emit("uploading-poster", "Uploading poster…");
  const up2 = await supabase.storage.from(BUCKET).upload(posterPath, posterBlob, { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" });
  if (up2.error) throw up2.error;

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