import { GIFEncoder, applyPalette, quantize } from "gifenc";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { renderMotionFrame } from "./motionEngine";

export type StickerOutlineColor = "#FFFFFF" | "#FAF6EE" | "#141714" | "#E6B84C";

export interface StickerConfig {
  outlineWidth: number; // 0 to 18 px on 512x512 canvas
  outlineColor: StickerOutlineColor;
  dropShadow: boolean;
  labelText: string;
  labelBgHex: string;
  labelTextHex: string;
  logoScale: number; // 0.56 to 0.84
  durationSec: number; // <= 3.0s for Telegram video sticker spec
}

let rawFrameCanvas: HTMLCanvasElement | null = null;
let silhouetteCanvas: HTMLCanvasElement | null = null;

function ensureScratch(size: number): {
  raw: HTMLCanvasElement;
  sil: HTMLCanvasElement;
} {
  if (!rawFrameCanvas) rawFrameCanvas = document.createElement("canvas");
  if (!silhouetteCanvas) silhouetteCanvas = document.createElement("canvas");
  if (rawFrameCanvas.width !== size || rawFrameCanvas.height !== size) {
    rawFrameCanvas.width = size;
    rawFrameCanvas.height = size;
  }
  if (silhouetteCanvas.width !== size || silhouetteCanvas.height !== size) {
    silhouetteCanvas.width = size;
    silhouetteCanvas.height = size;
  }
  return { raw: rawFrameCanvas, sil: silhouetteCanvas };
}

/**
 * Renders a crisp 512x512 (or preview-scaled) transparent die-cut sticker frame:
 * - Transparent animated logo using user's active motion preset
 * - Clean 16-angle radial die-cut border so it pops on light & dark chat themes
 * - Optional expressive bottom sticker caption ribbon with matching outline
 */
export function renderStickerFrame(
  ctx: CanvasRenderingContext2D,
  size: number,
  progress01: number,
  logo: SegmentedLogo,
  baseConfig: MotionConfig,
  sticker: StickerConfig
): void {
  const { raw, sil } = ensureScratch(size);
  const rctx = raw.getContext("2d");
  const sctx = sil.getContext("2d");
  if (!rctx || !sctx) return;

  const hasLabel = sticker.labelText.trim().length > 0;

  // 1. Render transparent animated logo onto raw scratch
  rctx.clearRect(0, 0, size, size);
  const logoMotionCfg: MotionConfig = {
    ...baseConfig,
    aspectRatio: "1:1",
    backdrop: "transparent",
    logoPosition: "center",
    scale: hasLabel ? Math.min(0.68, sticker.logoScale) : sticker.logoScale,
    logoOpacity: 1,
    showReflection: false,
    showShadow: false,
    headlineText: "",
    locationBadge: "",
    ctaText: "",
    qrUrl: "",
    enableOutro: false,
  };

  // Shift logo slightly up when caption banner is enabled
  rctx.save();
  if (hasLabel) {
    rctx.translate(0, -size * 0.065);
  }
  renderMotionFrame(rctx, size, size, progress01, logoMotionCfg, logo, {
    customBgImage: null,
    qrCanvas: null,
  });
  rctx.restore();

  // 2. Build solid silhouette of the animated logo for the die-cut outline
  const outlinePx = Math.round((sticker.outlineWidth / 512) * size);
  ctx.clearRect(0, 0, size, size);

  if (outlinePx > 0) {
    sctx.clearRect(0, 0, size, size);
    sctx.globalCompositeOperation = "source-over";
    sctx.drawImage(raw, 0, 0);
    sctx.globalCompositeOperation = "source-in";
    sctx.fillStyle = sticker.outlineColor;
    sctx.fillRect(0, 0, size, size);
    sctx.globalCompositeOperation = "source-over";

    ctx.save();
    if (sticker.dropShadow) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.24)";
      ctx.shadowBlur = Math.max(4, size * 0.022);
      ctx.shadowOffsetY = Math.max(2, size * 0.01);
    }

    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.drawImage(sil, Math.cos(a) * outlinePx, Math.sin(a) * outlinePx);
    }
    // Inner pass at half radius eliminates diagonal pinhole gaps on thick outlines
    if (outlinePx >= 6) {
      const innerR = outlinePx * 0.52;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.drawImage(sil, Math.cos(a) * innerR, Math.sin(a) * innerR);
      }
    }
    ctx.restore();
  }

  // 3. Draw sharp animated logo on top
  ctx.save();
  if (outlinePx === 0 && sticker.dropShadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
    ctx.shadowBlur = Math.max(4, size * 0.02);
    ctx.shadowOffsetY = Math.max(2, size * 0.01);
  }
  ctx.drawImage(raw, 0, 0);
  ctx.restore();

  // 4. Optional bold sticker stamp caption at bottom
  if (hasLabel) {
    const text = sticker.labelText.trim().toUpperCase();
    const fontSize = Math.round(size * 0.082);
    const y = Math.round(size * 0.875);
    const bounce = 1 + Math.sin(progress01 * Math.PI * 2) * 0.03;

    ctx.save();
    ctx.translate(size / 2, y);
    ctx.rotate(-0.035);
    ctx.scale(bounce, bounce);
    ctx.font = `800 ${fontSize}px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const measured = Math.min(size * 0.8, ctx.measureText(text).width);
    const padX = size * 0.055;
    const boxW = measured + padX * 2;
    const boxH = fontSize * 1.48;
    const radius = boxH * 0.34;

    if (sticker.dropShadow) {
      ctx.shadowColor = "rgba(0,0,0,0.28)";
      ctx.shadowBlur = Math.max(4, size * 0.02);
      ctx.shadowOffsetY = Math.max(2, size * 0.01);
    }

    // Outer die-cut stroke around badge
    if (outlinePx > 0) {
      ctx.fillStyle = sticker.outlineColor;
      const o = Math.max(3, outlinePx * 0.65);
      ctx.beginPath();
      ctx.roundRect(-boxW / 2 - o, -boxH / 2 - o, boxW + o * 2, boxH + o * 2, radius + o * 0.5);
      ctx.fill();
    }

    ctx.shadowColor = "transparent";
    ctx.fillStyle = sticker.labelBgHex;
    ctx.beginPath();
    ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, radius);
    ctx.fill();

    ctx.fillStyle = sticker.labelTextHex;
    ctx.fillText(text, 0, 1, size * 0.78);
    ctx.restore();
  }
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportStickerPng512(
  logo: SegmentedLogo,
  baseConfig: MotionConfig,
  sticker: StickerConfig,
  progress01: number
): Promise<void> {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas Sticker PNG.");

  renderStickerFrame(ctx, 512, progress01, logo, baseConfig, sticker);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Lỗi tạo PNG."))), "image/png");
  });
  triggerDownload(blob, "roar-sticker-512x512.png");
}

export async function exportStickerGif512(
  logo: SegmentedLogo,
  baseConfig: MotionConfig,
  sticker: StickerConfig,
  onProgress?: (pct: number) => void
): Promise<void> {
  const size = 512;
  const fps = 18;
  const duration = Math.min(3.0, Math.max(1.2, sticker.durationSec));
  const totalFrames = Math.max(18, Math.round(duration * fps));
  const delayMs = Math.round(1000 / fps);

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Không thể khởi tạo Canvas Sticker GIF.");

  const gif = GIFEncoder();

  for (let i = 0; i < totalFrames; i++) {
    const p = i / totalFrames;
    renderStickerFrame(ctx, size, p, logo, baseConfig, sticker);
    const { data } = ctx.getImageData(0, 0, size, size);

    const palette = quantize(data, 256, { format: "rgba4444", oneBitAlpha: true });
    const index = applyPalette(data, palette, "rgba4444");
    let transparentIndex = palette.findIndex((c) => (c[3] ?? 255) === 0);
    if (transparentIndex === -1) transparentIndex = 0;

    gif.writeFrame(index, size, size, {
      palette,
      delay: delayMs,
      repeat: 0,
      transparent: true,
      transparentIndex,
      dispose: 2,
    });

    onProgress?.(Math.round(((i + 1) / totalFrames) * 100));
    if (i % 3 === 0) await new Promise((r) => setTimeout(r, 0));
  }

  gif.finish();
  const bytes = gif.bytes();
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  triggerDownload(
    new Blob([copy.buffer as ArrayBuffer], { type: "image/gif" }),
    "roar-sticker-512x512.gif"
  );
}

export async function exportTelegramWebm512(
  logo: SegmentedLogo,
  baseConfig: MotionConfig,
  sticker: StickerConfig,
  onProgress?: (pct: number) => void
): Promise<void> {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Trình duyệt chưa hỗ trợ xuất WebM. Hãy xuất Sticker động GIF.");
  }

  const vp9 = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
    ? "video/webm;codecs=vp8"
    : "video/webm";

  const size = 512;
  const duration = Math.min(2.9, Math.max(1.2, sticker.durationSec));
  const durationMs = Math.round(duration * 1000);

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas WebM Sticker.");

  renderStickerFrame(ctx, size, 0, logo, baseConfig, sticker);
  const stream = canvas.captureStream(30);

  const recorder = new MediaRecorder(stream, {
    mimeType: vp9,
    videoBitsPerSecond: 1_200_000, // Keep well under Telegram's 256KB-512KB sticker budget
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<void>((resolve, reject) => {
    recorder.onerror = () => reject(new Error("Lỗi khi ghi Telegram Video Sticker WebM."));
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: vp9 });
      triggerDownload(blob, "roar-telegram-sticker-512x512.webm");
      onProgress?.(100);
      resolve();
    };

    recorder.start(100);
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(0.999, elapsed / durationMs);
      renderStickerFrame(ctx, size, p, logo, baseConfig, sticker);
      onProgress?.(Math.min(99, Math.round((elapsed / durationMs) * 100)));
      if (elapsed < durationMs) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => {
          if (recorder.state !== "inactive") recorder.stop();
        }, 100);
      }
    };
    requestAnimationFrame(step);
  });
}
