import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "./logoImageLabEngine";

export type BrandLutId =
  | "original"
  | "warm-cafe"
  | "kodak-film"
  | "clean-minimal"
  | "roar-emerald"
  | "editorial-bw"
  | "morning-sun"
  | "creamy-pastel";

export type CompressFormat = "image/webp" | "image/jpeg" | "image/png";

export interface PhotoGradeConfig {
  lut: BrandLutId;
  exposure: number; // -30..30
  contrast: number; // -30..40
  saturation: number; // -100..60
  warmth: number; // -40..40
  fade: number; // 0..40
  vignette: number; // 0..70
}

export interface CompressOptions {
  format: CompressFormat;
  quality: number; // 40..100
  maxWidth: number; // 0 = original, 1920, 1280, 800
}

export interface CropRatioSpec {
  id: string;
  label: string;
  w: number;
  h: number;
}

export const MULTI_CROP_RATIOS: CropRatioSpec[] = [
  { id: "1x1", label: "1:1 Vuông (Shopee / IG)", w: 1080, h: 1080 },
  { id: "4x5", label: "4:5 Dọc (IG / FB Feed)", w: 1080, h: 1350 },
  { id: "9x16", label: "9:16 TikTok / Story", w: 1080, h: 1920 },
  { id: "16x9", label: "16:9 YouTube / Banner", w: 1920, h: 1080 },
  { id: "2x3", label: "2:3 Pinterest / Poster", w: 1000, h: 1500 },
];

export interface BrandLutPreset {
  id: BrandLutId;
  label: string;
  swatch: string;
  exposure: number;
  contrast: number;
  saturation: number;
  warmth: number;
  fade: number;
  vignette: number;
  tintColor?: string;
  tintAlpha?: number;
}

export const BRAND_LUTS: BrandLutPreset[] = [
  {
    id: "original",
    label: "Nguyên bản",
    swatch: "#D9DDD8",
    exposure: 0,
    contrast: 0,
    saturation: 0,
    warmth: 0,
    fade: 0,
    vignette: 0,
  },
  {
    id: "warm-cafe",
    label: "Cafe Ấm áp",
    swatch: "#B98552",
    exposure: 4,
    contrast: 12,
    saturation: 8,
    warmth: 24,
    fade: 10,
    vignette: 26,
    tintColor: "#D9914C",
    tintAlpha: 0.08,
  },
  {
    id: "kodak-film",
    label: "Phim Kodak",
    swatch: "#D4A359",
    exposure: 2,
    contrast: 15,
    saturation: 12,
    warmth: 18,
    fade: 22,
    vignette: 32,
    tintColor: "#E0B354",
    tintAlpha: 0.09,
  },
  {
    id: "clean-minimal",
    label: "Tối giản Sáng",
    swatch: "#EEF2ED",
    exposure: 12,
    contrast: 8,
    saturation: -12,
    warmth: -6,
    fade: 4,
    vignette: 0,
  },
  {
    id: "roar-emerald",
    label: "Xanh Rêu ROAR",
    swatch: "#265D22",
    exposure: -2,
    contrast: 16,
    saturation: 4,
    warmth: -8,
    fade: 12,
    vignette: 28,
    tintColor: "#0D4F09",
    tintAlpha: 0.11,
  },
  {
    id: "editorial-bw",
    label: "Đen Trắng",
    swatch: "#2B2E2B",
    exposure: 4,
    contrast: 24,
    saturation: -100,
    warmth: 0,
    fade: 8,
    vignette: 30,
  },
  {
    id: "morning-sun",
    label: "Nắng Sáng",
    swatch: "#F2C98A",
    exposure: 10,
    contrast: 6,
    saturation: 16,
    warmth: 22,
    fade: 6,
    vignette: 12,
    tintColor: "#FFD796",
    tintAlpha: 0.09,
  },
  {
    id: "creamy-pastel",
    label: "Kem Sữa Dịu",
    swatch: "#F1E3D3",
    exposure: 10,
    contrast: -8,
    saturation: -8,
    warmth: 10,
    fade: 18,
    vignette: 8,
    tintColor: "#F6DFC6",
    tintAlpha: 0.1,
  },
];

export const DEFAULT_GRADE_CONFIG: PhotoGradeConfig = {
  lut: "warm-cafe",
  exposure: 4,
  contrast: 12,
  saturation: 8,
  warmth: 24,
  fade: 10,
  vignette: 26,
};

/**
 * Generates an inviting cafe tabletop editorial photo canvas so the studio opens rich and interactive.
 */
export function createDemoCafePhotoCanvas(logo: SegmentedLogo | null): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1440;
  c.height = 960;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Warm sunlit cafe table backdrop
  const bg = ctx.createLinearGradient(0, 0, 1440, 960);
  bg.addColorStop(0, "#E8DFD1");
  bg.addColorStop(0.55, "#D6C5AE");
  bg.addColorStop(1, "#B89B76");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1440, 960);

  // Diagonal morning window light beams
  ctx.save();
  ctx.fillStyle = "rgba(255, 250, 238, 0.34)";
  ctx.beginPath();
  ctx.moveTo(160, 0);
  ctx.lineTo(540, 0);
  ctx.lineTo(980, 960);
  ctx.lineTo(520, 960);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Ceramic saucer + latte art cup in center-right
  const cx = 740;
  const cy = 490;
  ctx.save();
  ctx.fillStyle = "rgba(42, 26, 12, 0.22)";
  ctx.filter = "blur(24px)";
  ctx.beginPath();
  ctx.ellipse(cx + 28, cy + 36, 225, 195, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Saucer
  ctx.fillStyle = "#F5F2EB";
  ctx.beginPath();
  ctx.arc(cx, cy, 225, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#DED7CA";
  ctx.lineWidth = 5;
  ctx.stroke();

  // Cup rim
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(cx, cy, 152, 0, Math.PI * 2);
  ctx.fill();

  // Coffee crema
  const crema = ctx.createRadialGradient(cx, cy, 18, cx, cy, 134);
  crema.addColorStop(0, "#B77C45");
  crema.addColorStop(0.75, "#7B451B");
  crema.addColorStop(1, "#4F290C");
  ctx.fillStyle = crema;
  ctx.beginPath();
  ctx.arc(cx, cy, 134, 0, Math.PI * 2);
  ctx.fill();

  // Minimalist rosetta latte art foam
  ctx.fillStyle = "#FAF3E8";
  ctx.beginPath();
  ctx.arc(cx, cy + 12, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy - 38, 34, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy - 72, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Botanical green leaf sprig on left corner
  ctx.save();
  ctx.fillStyle = "#2C5E26";
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(210 + i * 44, 720 - i * 54);
    ctx.rotate(-0.6 + i * 0.25);
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Craft menu coaster card on left with synced active logo
  ctx.save();
  ctx.translate(290, 310);
  ctx.rotate(-0.08);
  ctx.fillStyle = "#FBF9F4";
  ctx.shadowColor = "rgba(32, 22, 10, 0.16)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 12;
  ctx.beginPath();
  ctx.roundRect(-140, -140, 280, 280, 20);
  ctx.fill();
  ctx.shadowColor = "transparent";

  if (logo) {
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(180 / Math.max(1, bw), 180 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, -dw / 2, -dh / 2, dw, dh);
  }
  ctx.restore();

  return c;
}

function getSourceDims(src: HTMLImageElement | HTMLCanvasElement): { w: number; h: number } {
  return src instanceof HTMLImageElement
    ? { w: src.naturalWidth || src.width, h: src.naturalHeight || src.height }
    : { w: src.width, h: src.height };
}

/**
 * Render source photo with Brand LUT grading, exposure/contrast/saturation/warmth, fade & vignette.
 */
export function renderGradedCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  grade: PhotoGradeConfig,
  maxWidth = 0,
  cropRect?: { sx: number; sy: number; sw: number; sh: number; outW: number; outH: number }
): HTMLCanvasElement {
  const { w: srcW, h: srcH } = getSourceDims(source);
  let outW = cropRect ? cropRect.outW : srcW;
  let outH = cropRect ? cropRect.outH : srcH;

  if (!cropRect && maxWidth > 0 && outW > maxWidth) {
    const scale = maxWidth / outW;
    outW = Math.round(outW * scale);
    outH = Math.round(outH * scale);
  }

  const c = document.createElement("canvas");
  c.width = Math.max(1, outW);
  c.height = Math.max(1, outH);
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const lutMeta = BRAND_LUTS.find((l) => l.id === grade.lut) ?? BRAND_LUTS[0];

  const brightness = Math.max(0.4, 1 + grade.exposure / 100);
  const contrast = Math.max(0.4, 1 + grade.contrast / 100);
  const saturate = Math.max(0, 1 + grade.saturation / 100);
  const sepia = grade.warmth > 0 ? Math.min(0.45, grade.warmth / 110) : 0;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.filter = `brightness(${brightness.toFixed(2)}) contrast(${contrast.toFixed(2)}) saturate(${saturate.toFixed(2)}) sepia(${sepia.toFixed(2)})`;

  if (cropRect) {
    ctx.drawImage(
      source,
      cropRect.sx,
      cropRect.sy,
      cropRect.sw,
      cropRect.sh,
      0,
      0,
      c.width,
      c.height
    );
  } else {
    ctx.drawImage(source, 0, 0, c.width, c.height);
  }
  ctx.restore();

  // Cool temperature shift if warmth < 0
  if (grade.warmth < 0) {
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = `rgba(92, 152, 232, ${Math.min(0.32, Math.abs(grade.warmth) / 110)})`;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.restore();
  }

  // LUT color tint overlay
  if (lutMeta.tintColor && lutMeta.tintAlpha) {
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = lutMeta.tintAlpha;
    ctx.fillStyle = lutMeta.tintColor;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.restore();
  }

  // Film matte fade (lifts deep shadows slightly)
  if (grade.fade > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighten";
    const lift = Math.round((grade.fade / 100) * 65);
    ctx.fillStyle = `rgb(${lift}, ${lift}, ${Math.max(0, lift - 3)})`;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.restore();
  }

  // Soft radial vignette
  if (grade.vignette > 0) {
    ctx.save();
    const rad = Math.hypot(c.width, c.height) * 0.56;
    const vg = ctx.createRadialGradient(
      c.width * 0.5,
      c.height * 0.5,
      rad * 0.42,
      c.width * 0.5,
      c.height * 0.5,
      rad
    );
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, `rgba(10,12,10,${(grade.vignette / 100) * 0.65})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.restore();
  }

  return c;
}

/**
 * Compute focal-point centered crop rectangle on a source image for a target aspect ratio.
 */
export function computeSmartCropRect(
  srcW: number,
  srcH: number,
  targetW: number,
  targetH: number,
  focalX: number, // 0..1
  focalY: number // 0..1
): { sx: number; sy: number; sw: number; sh: number; outW: number; outH: number } {
  const srcRatio = srcW / Math.max(1, srcH);
  const dstRatio = targetW / Math.max(1, targetH);

  let sw = srcW;
  let sh = srcH;
  if (srcRatio > dstRatio) {
    sh = srcH;
    sw = srcH * dstRatio;
  } else {
    sw = srcW;
    sh = srcW / dstRatio;
  }

  const desiredX = focalX * srcW - sw * 0.5;
  const desiredY = focalY * srcH - sh * 0.5;
  const sx = Math.max(0, Math.min(srcW - sw, desiredX));
  const sy = Math.max(0, Math.min(srcH - sh, desiredY));

  return { sx, sy, sw, sh, outW: targetW, outH: targetH };
}

export function formatExt(format: CompressFormat): string {
  if (format === "image/webp") return "webp";
  if (format === "image/jpeg") return "jpg";
  return "png";
}

export async function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  options: CompressOptions
): Promise<Blob> {
  const q = options.format === "image/png" ? undefined : options.quality / 100;
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, options.format, q)
  );
  if (!blob) throw new Error("Không thể nén ảnh.");
  return blob;
}

export async function exportBatchGradedZip(
  items: Array<{ name: string; image: HTMLImageElement | HTMLCanvasElement }>,
  grade: PhotoGradeConfig,
  compress: CompressOptions
): Promise<void> {
  const zip = new JSZip();
  const ext = formatExt(compress.format);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const base = item.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") || `photo-${i + 1}`;
    const graded = renderGradedCanvas(item.image, grade, compress.maxWidth);
    const blob = await encodeCanvasBlob(graded, compress);
    zip.file(`${base}-${grade.lut}.${ext}`, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `brand-photos-${grade.lut}-${ext}.zip`);
}

export async function exportSmartMultiCropZip(
  source: HTMLImageElement | HTMLCanvasElement,
  baseName: string,
  focalX: number,
  focalY: number,
  grade: PhotoGradeConfig,
  compress: CompressOptions
): Promise<void> {
  const zip = new JSZip();
  const ext = formatExt(compress.format);
  const { w: srcW, h: srcH } = getSourceDims(source);
  const cleanBase = baseName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") || "photo";

  for (const spec of MULTI_CROP_RATIOS) {
    const rect = computeSmartCropRect(srcW, srcH, spec.w, spec.h, focalX, focalY);
    const canvas = renderGradedCanvas(source, grade, 0, rect);
    const blob = await encodeCanvasBlob(canvas, compress);
    zip.file(`${cleanBase}-${spec.id}-${spec.w}x${spec.h}.${ext}`, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `${cleanBase}-5-ratios.zip`);
}
