import { GIFEncoder, applyPalette, quantize } from "gifenc";
import JSZip from "jszip";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { createExportAudioTrack } from "./audioSting";
import { renderMotionFrame } from "./motionEngine";
import { getAspectRatioMeta, getBackdropMeta } from "./motionPresets";
import { ensureQrReady } from "./qrCanvas";

export interface GifExportOptions {
  maxSide: number;
  fps: number;
  filenamePrefix?: string;
  customBgImage?: HTMLImageElement | null;
  beatEnvelope?: number[] | null;
  onProgress?: (pct: number) => void;
}

export interface VideoExportOptions {
  fps: number;
  filenamePrefix?: string;
  customBgImage?: HTMLImageElement | null;
  customAudioBuffer?: AudioBuffer | null;
  beatEnvelope?: number[] | null;
  onProgress?: (pct: number) => void;
}

export interface BrandPackZipOptions {
  filenamePrefix?: string;
  customBgImage?: HTMLImageElement | null;
  beatEnvelope?: number[] | null;
  progress01: number;
  onProgress?: (pct: number, stepLabel: string) => void;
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
 * Internal helper that encodes an animated GIF into a Uint8Array (reused by both single GIF export & ZIP pack).
 */
export async function buildAnimatedGifBytes(
  logo: SegmentedLogo,
  config: MotionConfig,
  options: {
    maxSide: number;
    fps: number;
    customBgImage?: HTMLImageElement | null;
    qrCanvas: HTMLCanvasElement | null;
    beatEnvelope?: number[] | null;
    onFrameProgress?: (frac: number) => void;
  }
): Promise<Uint8Array> {
  const ratio = getAspectRatioMeta(config.aspectRatio);
  const backdrop = getBackdropMeta(config.backdrop);
  const isTransparent = Boolean(backdrop.isTransparent) && !options.customBgImage;

  const scale = options.maxSide / Math.max(ratio.width, ratio.height);
  const width = Math.max(64, Math.round((ratio.width * scale) / 2) * 2);
  const height = Math.max(64, Math.round((ratio.height * scale) / 2) * 2);

  const effectiveDuration = Math.max(1.2, config.durationSec / Math.max(0.25, config.speed));
  const totalFrames = Math.max(18, Math.round(effectiveDuration * options.fps));
  const delayMs = Math.round(1000 / options.fps);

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
      qrCanvas: options.qrCanvas,
      beatEnvelope: options.beatEnvelope,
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

    options.onFrameProgress?.((i + 1) / totalFrames);

    if (i % 3 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  gif.finish();
  const bytes = gif.bytes();
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy;
}

export async function buildFramePngBlob(
  logo: SegmentedLogo,
  config: MotionConfig,
  progress01: number,
  options: {
    customBgImage?: HTMLImageElement | null;
    qrCanvas: HTMLCanvasElement | null;
    beatEnvelope?: number[] | null;
  }
): Promise<Blob> {
  const ratio = getAspectRatioMeta(config.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = ratio.width * 2;
  canvas.height = ratio.height * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas PNG.");

  renderMotionFrame(ctx, canvas.width, canvas.height, progress01, config, logo, {
    customBgImage: options.customBgImage,
    qrCanvas: options.qrCanvas,
    beatEnvelope: options.beatEnvelope,
  });

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("Không thể xuất tệp PNG."));
      else resolve(blob);
    }, "image/png");
  });
}

export async function exportAnimatedGif(
  logo: SegmentedLogo,
  config: MotionConfig,
  options: GifExportOptions
): Promise<void> {
  const qrCanvas = config.qrUrl.trim()
    ? await ensureQrReady(config.qrUrl, "#141714", "#FFFFFF")
    : null;

  const bytes = await buildAnimatedGifBytes(logo, config, {
    maxSide: options.maxSide,
    fps: options.fps,
    customBgImage: options.customBgImage,
    qrCanvas,
    beatEnvelope: options.beatEnvelope,
    onFrameProgress: (frac) => options.onProgress?.(Math.round(frac * 100)),
  });

  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: "image/gif" });
  triggerBlobDownload(blob, buildFilename(options.filenamePrefix, config, "gif"));
}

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

  renderMotionFrame(ctx, width, height, 0, config, logo, {
    customBgImage: options.customBgImage,
    qrCanvas,
    beatEnvelope: options.beatEnvelope,
  });

  const videoStream = canvas.captureStream(options.fps);
  const audioBundle = createExportAudioTrack(
    config.soundSting,
    durationSec,
    options.customAudioBuffer
  );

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
          beatEnvelope: options.beatEnvelope,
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

export async function exportCurrentFramePng(
  logo: SegmentedLogo,
  config: MotionConfig,
  progress01: number,
  options?: { filenamePrefix?: string; customBgImage?: HTMLImageElement | null }
): Promise<void> {
  const qrCanvas = config.qrUrl.trim()
    ? await ensureQrReady(config.qrUrl, "#141714", "#FFFFFF")
    : null;

  const blob = await buildFramePngBlob(logo, config, progress01, {
    customBgImage: options?.customBgImage,
    qrCanvas,
  });
  triggerBlobDownload(blob, buildFilename(options?.filenamePrefix, config, "png"));
}

/**
 * One-click Multi-Channel Brand Pack ZIP Exporter:
 * Bundles Avatar 1:1 GIF, Reels/TikTok 9:16 GIF, TV 16:9 GIF, Transparent Cutout PNG, and Main HD PNG into one .zip file.
 */
export async function exportBrandPackZip(
  logo: SegmentedLogo,
  config: MotionConfig,
  options: BrandPackZipOptions
): Promise<void> {
  const zip = new JSZip();
  const slug = slugifyPrefix(options.filenamePrefix);
  const qrCanvas = config.qrUrl.trim()
    ? await ensureQrReady(config.qrUrl, "#141714", "#FFFFFF")
    : null;

  // 1. Avatar 1:1 GIF (0% -> 30%)
  options.onProgress?.(2, "Đang tạo Avatar 1:1 GIF...");
  const avatarGif = await buildAnimatedGifBytes(
    logo,
    { ...config, aspectRatio: "1:1" },
    {
      maxSide: 480,
      fps: 18,
      customBgImage: options.customBgImage,
      qrCanvas,
      beatEnvelope: options.beatEnvelope,
      onFrameProgress: (f) => options.onProgress?.(Math.round(f * 30), "Đang tạo Avatar 1:1 GIF..."),
    }
  );
  zip.file(`01-${slug}-avatar-1x1.gif`, avatarGif);

  // 2. Reels / TikTok 9:16 GIF (30% -> 60%)
  options.onProgress?.(32, "Đang tạo Reels/TikTok 9:16...");
  const reelsGif = await buildAnimatedGifBytes(
    logo,
    { ...config, aspectRatio: "9:16" },
    {
      maxSide: 540,
      fps: 16,
      customBgImage: options.customBgImage,
      qrCanvas,
      beatEnvelope: options.beatEnvelope,
      onFrameProgress: (f) =>
        options.onProgress?.(30 + Math.round(f * 30), "Đang tạo Reels/TikTok 9:16..."),
    }
  );
  zip.file(`02-${slug}-reels-9x16.gif`, reelsGif);

  // 3. TV / Màn hình quán 16:9 GIF (60% -> 86%)
  options.onProgress?.(62, "Đang tạo Màn hình TV 16:9...");
  const tvGif = await buildAnimatedGifBytes(
    logo,
    { ...config, aspectRatio: "16:9" },
    {
      maxSide: 560,
      fps: 16,
      customBgImage: options.customBgImage,
      qrCanvas,
      beatEnvelope: options.beatEnvelope,
      onFrameProgress: (f) =>
        options.onProgress?.(60 + Math.round(f * 26), "Đang tạo Màn hình TV 16:9..."),
    }
  );
  zip.file(`03-${slug}-tv-16x9.gif`, tvGif);

  // 4. Transparent Cutout Logo PNG (86% -> 92%)
  options.onProgress?.(88, "Đang xuất Logo PNG tách nền...");
  const cutoutPng = await buildFramePngBlob(
    logo,
    {
      ...config,
      aspectRatio: "1:1",
      backdrop: "transparent",
      logoPosition: "center",
      headlineText: "",
      locationBadge: "",
      ctaText: "",
      qrUrl: "",
    },
    0.75,
    { customBgImage: null, qrCanvas: null }
  );
  zip.file(`04-${slug}-logo-tach-nen.png`, cutoutPng);

  // 5. Current Full Scene HD PNG (92% -> 96%)
  options.onProgress?.(93, "Đang xuất ảnh HD hiện tại...");
  const hdPng = await buildFramePngBlob(logo, config, options.progress01, {
    customBgImage: options.customBgImage,
    qrCanvas,
  });
  zip.file(`05-${slug}-khung-hinh-hd.png`, hdPng);

  options.onProgress?.(97, "Đang nén tệp ZIP...");
  const zipBlob = await zip.generateAsync({ type: "blob" });
  options.onProgress?.(100, "Hoàn tất bộ nhận diện!");
  triggerBlobDownload(zipBlob, `${slug}-bo-nhan-dien.zip`);
}
