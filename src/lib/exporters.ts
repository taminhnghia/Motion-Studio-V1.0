import { GIFEncoder, applyPalette, quantize } from "gifenc";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { createExportAudioTrack } from "./audioSting";
import { renderMotionFrame } from "./motionEngine";
import { getAspectRatioMeta, getBackdropMeta } from "./motionPresets";
import { ensureQrReady } from "./qrCanvas";

export interface GifExportOptions {
  maxSide: number; // e.g., 560 or 760
  fps: number; // e.g., 20 or 24
  filenamePrefix?: string;
  customBgImage?: HTMLImageElement | null;
  onProgress?: (pct: number) => void;
}

export interface VideoExportOptions {
  fps: number; // e.g., 60
  filenamePrefix?: string;
  customBgImage?: HTMLImageElement | null;
  onProgress?: (pct: number) => void;
}

export interface VideoFormatInfo {
  mimeType: string;
  ext: "mp4" | "webm";
  label: string;
}

function slugifyPrefix(raw?: string): string {
  if (!raw) return "logo-motion";
  const cleaned = raw
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "logo-motion";
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function buildFilename(prefix: string | undefined, config: MotionConfig, ext: string): string {
  const ratioSlug = config.aspectRatio.replace(":", "x");
  return `${slugifyPrefix(prefix)}-${config.preset}-${ratioSlug}.${ext}`;
}

/**
 * Detects best native browser video export format — prefers MP4 (H.264/AAC) for iPhone/Zalo/TikTok
 * compatibility when supported by MediaRecorder, falling back seamlessly to WebM (VP9/VP8).
 */
export function getSupportedVideoFormat(): VideoFormatInfo {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "", ext: "webm", label: "WebM" };
  }

  const mp4Candidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1.4D401E,mp4a.40.2",
    "video/mp4",
  ];
  for (const mime of mp4Candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, ext: "mp4", label: "MP4" };
    }
  }

  const webmCandidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  for (const mime of webmCandidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return { mimeType: mime, ext: "webm", label: "WebM" };
    }
  }

  return { mimeType: "", ext: "webm", label: "WebM" };
}

/**
 * Exports a real looping animated GIF directly in the browser using gifenc.
 * Supports solid backdrops, dynamic gradients, custom photos, scannable QR codes, and true transparency.
 */
export async function exportAnimatedGif(
  logo: SegmentedLogo,
  config: MotionConfig,
  options: GifExportOptions
): Promise<void> {
  const ratio = getAspectRatioMeta(config.aspectRatio);
  const backdrop = getBackdropMeta(config.backdrop);
  const isTransparent = Boolean(backdrop.isTransparent) && !options.customBgImage;

  const scale = options.maxSide / Math.max(ratio.width, ratio.height);
  const width = Math.max(64, Math.round((ratio.width * scale) / 2) * 2);
  const height = Math.max(64, Math.round((ratio.height * scale) / 2) * 2);

  const effectiveDuration = Math.max(1.2, config.durationSec / Math.max(0.25, config.speed));
  const totalFrames = Math.max(18, Math.round(effectiveDuration * options.fps));
  const delayMs = Math.round(1000 / options.fps);

  const qrCanvas = config.qrUrl.trim()
    ? await ensureQrReady(config.qrUrl, "#141714", "#FFFFFF")
    : null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Không thể khởi tạo Canvas để xuất ảnh GIF.");

  const gif = GIFEncoder();

  for (let i = 0; i < totalFrames; i++) {
    const progress01 = i / totalFrames;
    renderMotionFrame(ctx, width, height, progress01, config, logo, {
      customBgImage: options.customBgImage,
      qrCanvas,
    });
    const { data } = ctx.getImageData(0, 0, width, height);

    if (isTransparent) {
      const palette = quantize(data, 256, {
        format: "rgba4444",
        oneBitAlpha: true,
      });
      const index = applyPalette(data, palette, "rgba4444");
      let transparentIndex = palette.findIndex((c) => (c[3] ?? 255) === 0);
      if (transparentIndex === -1) transparentIndex = 0;

      gif.writeFrame(index, width, height, {
        palette,
        delay: delayMs,
        repeat: 0,
        transparent: true,
        transparentIndex,
        dispose: 2,
      });
    } else {
      const palette = quantize(data, 256, { format: "rgb565" });
      const index = applyPalette(data, palette, "rgb565");
      gif.writeFrame(index, width, height, {
        palette,
        delay: delayMs,
        repeat: 0,
      });
    }

    if (options.onProgress) {
      options.onProgress(Math.round(((i + 1) / totalFrames) * 100));
    }

    if (i % 3 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  gif.finish();
  const bytes = gif.bytes();
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: "image/gif" });
  triggerBlobDownload(blob, buildFilename(options.filenamePrefix, config, "gif"));
}

/**
 * Exports a crisp 60fps MP4 (or WebM fallback) video WITH synchronized procedural brand sound sting.
 */
export async function exportAnimatedVideo(
  logo: SegmentedLogo,
  config: MotionConfig,
  options: VideoExportOptions
): Promise<VideoFormatInfo> {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Trình duyệt hiện tại không hỗ trợ ghi video. Vui lòng xuất ảnh động GIF.");
  }

  const format = getSupportedVideoFormat();
  const ratio = getAspectRatioMeta(config.aspectRatio);
  const width = ratio.width;
  const height = ratio.height;

  const qrCanvas = config.qrUrl.trim()
    ? await ensureQrReady(config.qrUrl, "#141714", "#FFFFFF")
    : null;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas xuất video.");

  const durationSec = Math.max(1.2, config.durationSec / Math.max(0.25, config.speed));
  const durationMs = Math.round(durationSec * 1000);

  // Render initial frame before starting recorder
  renderMotionFrame(ctx, width, height, 0, config, logo, {
    customBgImage: options.customBgImage,
    qrCanvas,
  });

  const videoStream = canvas.captureStream(options.fps);
  const audioBundle = createExportAudioTrack(config.soundSting, durationSec);

  const combinedStream = new MediaStream();
  videoStream.getVideoTracks().forEach((t) => combinedStream.addTrack(t));
  if (audioBundle.track) {
    combinedStream.addTrack(audioBundle.track);
  }

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combinedStream, {
      ...(format.mimeType ? { mimeType: format.mimeType } : {}),
      videoBitsPerSecond: 6_500_000,
    });
  } catch {
    // Graceful fallback without audio track if container codec rejects audio muxing
    audioBundle.cleanup();
    recorder = new MediaRecorder(videoStream, {
      ...(format.mimeType ? { mimeType: format.mimeType } : {}),
      videoBitsPerSecond: 6_500_000,
    });
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<VideoFormatInfo>((resolve, reject) => {
    recorder.onerror = () => {
      audioBundle.cleanup();
      reject(new Error("Lỗi khi ghi video."));
    };
    recorder.onstop = () => {
      audioBundle.cleanup();
      const blob = new Blob(chunks, {
        type: format.mimeType || (format.ext === "mp4" ? "video/mp4" : "video/webm"),
      });
      triggerBlobDownload(blob, buildFilename(options.filenamePrefix, config, format.ext));
      options.onProgress?.(100);
      resolve(format);
    };

    recorder.start(100);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress01 = Math.min(1, elapsed / durationMs);
      renderMotionFrame(
        ctx,
        width,
        height,
        progress01 >= 1 ? 0.999 : progress01,
        config,
        logo,
        {
          customBgImage: options.customBgImage,
          qrCanvas,
        }
      );
      options.onProgress?.(Math.min(99, Math.round(progress01 * 100)));

      if (elapsed < durationMs) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => {
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
        }, 120);
      }
    };

    requestAnimationFrame(step);
  });
}

/**
 * Exports a high-resolution 2x PNG snapshot of the current animation frame.
 */
export async function exportCurrentFramePng(
  logo: SegmentedLogo,
  config: MotionConfig,
  progress01: number,
  options?: { filenamePrefix?: string; customBgImage?: HTMLImageElement | null }
): Promise<void> {
  const ratio = getAspectRatioMeta(config.aspectRatio);
  const qrCanvas = config.qrUrl.trim()
    ? await ensureQrReady(config.qrUrl, "#141714", "#FFFFFF")
    : null;

  const canvas = document.createElement("canvas");
  canvas.width = ratio.width * 2;
  canvas.height = ratio.height * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  renderMotionFrame(ctx, canvas.width, canvas.height, progress01, config, logo, {
    customBgImage: options?.customBgImage,
    qrCanvas,
  });
  canvas.toBlob((blob) => {
    if (!blob) return;
    triggerBlobDownload(blob, buildFilename(options?.filenamePrefix, config, "png"));
  }, "image/png");
}
