import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "./logoImageLabEngine";

/* ============================================================================
 * 1. AUTO WHITE BALANCE (GRAY WORLD) & ARTISTIC PRINT LAB
 * ============================================================================ */

export type ArtPrintMode =
  | "clean-awb"
  | "duotone"
  | "halftone-mono"
  | "halftone-cmyk"
  | "risograph"
  | "sketch";

export interface ArtPrintConfig {
  mode: ArtPrintMode;
  awbStrength: number; // 0..100 auto color cast removal
  darkColor: string;
  lightColor: string;
  dotSize: number; // 5..14
  risoOffset: number; // 2..14 px misalignment
  contrastBoost: number; // -20..50
}

export const DUOTONE_PALETTES: Array<{ label: string; dark: string; light: string }> = [
  { label: "ROAR Forest", dark: "#0A3A07", light: "#F5EFE2" },
  { label: "Spotify Crimson", dark: "#2A0B3B", light: "#FF5E6C" },
  { label: "Cobalt Mint", dark: "#0D2B5B", light: "#7CF5C4" },
  { label: "Riso Indigo Gold", dark: "#17306F", light: "#FFC947" },
  { label: "Obsidian Lime", dark: "#111612", light: "#B8F25A" },
];

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  if (Number.isNaN(n)) return [13, 79, 9];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function applyAutoWhiteBalance(data: Uint8ClampedArray, strengthPct: number, contrastBoost: number) {
  const awb = Math.max(0, Math.min(1, strengthPct / 100));
  const cFactor = 1 + (contrastBoost / 100) * 0.85;
  if (awb <= 0.01 && Math.abs(contrastBoost) < 1) return;

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 16) {
    sumR += data[i];
    sumG += data[i + 1];
    sumB += data[i + 2];
    count++;
  }
  const avgR = Math.max(12, sumR / Math.max(1, count));
  const avgG = Math.max(12, sumG / Math.max(1, count));
  const avgB = Math.max(12, sumB / Math.max(1, count));
  const gray = (avgR + avgG + avgB) / 3;

  const gainR = 1 + (Math.max(0.65, Math.min(1.55, gray / avgR)) - 1) * awb;
  const gainG = 1 + (Math.max(0.65, Math.min(1.55, gray / avgG)) - 1) * awb;
  const gainB = 1 + (Math.max(0.65, Math.min(1.55, gray / avgB)) - 1) * awb;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] * gainR;
    let g = data[i + 1] * gainG;
    let b = data[i + 2] * gainB;
    if (cFactor !== 1) {
      r = (r - 128) * cFactor + 128;
      g = (g - 128) * cFactor + 128;
      b = (b - 128) * cFactor + 128;
    }
    data[i] = Math.max(0, Math.min(255, Math.round(r)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }
}

export function renderArtPrintCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  cfg: ArtPrintConfig,
  maxDim = 1100
): HTMLCanvasElement {
  const rawW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const rawH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const sc = maxDim > 0 ? Math.min(1, maxDim / Math.max(1, rawW, rawH)) : 1;
  const w = Math.max(2, Math.round(rawW * sc));
  const h = Math.max(2, Math.round(rawH * sc));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  ctx.drawImage(source, 0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  // Step 1: Auto Color Cast Removal + Contrast
  applyAutoWhiteBalance(d, cfg.awbStrength, cfg.contrastBoost);
  if (cfg.mode === "clean-awb") {
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Step 2: Duotone Spotify Print
  if (cfg.mode === "duotone") {
    const [dr, dg, db] = parseHex(cfg.darkColor);
    const [lr, lg, lb] = parseHex(cfg.lightColor);
    for (let i = 0; i < d.length; i += 4) {
      const t = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      const s = t * t * (3 - 2 * t);
      d[i] = Math.round(dr + (lr - dr) * s);
      d[i + 1] = Math.round(dg + (lg - dg) * s);
      d[i + 2] = Math.round(db + (lb - db) * s);
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Step 3: Newsprint Halftone (Mono)
  if (cfg.mode === "halftone-mono") {
    const step = Math.max(5, Math.min(16, Math.round(cfg.dotSize * (w / 900))));
    ctx.fillStyle = cfg.lightColor || "#F6F1E6";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = cfg.darkColor || "#141714";
    for (let y = Math.floor(step / 2); y < h; y += step) {
      const offsetX = Math.floor(y / step) % 2 === 0 ? 0 : Math.floor(step / 2);
      for (let x = offsetX; x < w; x += step) {
        const p = (y * w + Math.min(w - 1, x)) * 4;
        const lum = (0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]) / 255;
        const radius = (1 - lum) * step * 0.56;
        if (radius > 0.7) {
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    return c;
  }

  // Step 4: Authentic 4-Plate CMYK Halftone Screen Print
  if (cfg.mode === "halftone-cmyk") {
    const step = Math.max(6, Math.min(16, Math.round(cfg.dotSize * (w / 900))));
    ctx.fillStyle = "#F7F3E8";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    const plates = [
      { color: "rgba(0, 174, 239, 0.85)", ox: 0, oy: 0, ch: "c" as const },
      { color: "rgba(236, 0, 140, 0.82)", ox: step * 0.35, oy: step * 0.2, ch: "m" as const },
      { color: "rgba(255, 242, 0, 0.88)", ox: step * 0.15, oy: step * 0.45, ch: "y" as const },
      { color: "rgba(25, 25, 25, 0.75)", ox: step * 0.5, oy: step * 0.5, ch: "k" as const },
    ];
    for (const plate of plates) {
      ctx.fillStyle = plate.color;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const sx = Math.min(w - 1, Math.round(x + plate.ox));
          const sy = Math.min(h - 1, Math.round(y + plate.oy));
          const p = (sy * w + sx) * 4;
          const r = d[p] / 255;
          const g = d[p + 1] / 255;
          const b = d[p + 2] / 255;
          const k = 1 - Math.max(r, g, b);
          const denom = Math.max(0.05, 1 - k);
          let val = k;
          if (plate.ch === "c") val = (1 - r - k) / denom;
          else if (plate.ch === "m") val = (1 - g - k) / denom;
          else if (plate.ch === "y") val = (1 - b - k) / denom;
          const rad = Math.max(0, Math.min(1, val)) * step * 0.52;
          if (rad > 0.75) {
            ctx.beginPath();
            ctx.arc(sx, sy, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.restore();
    return c;
  }

  // Step 5: 2-Ink Misaligned Risograph Print
  if (cfg.mode === "risograph") {
    const [r1, g1, b1] = parseHex(cfg.darkColor);
    const [r2, g2, b2] = parseHex(cfg.lightColor);
    const off = Math.round(cfg.risoOffset * (w / 900));

    const out = ctx.createImageData(w, h);
    const od = out.data;
    let seed = 48271;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p1 = (y * w + x) * 4;
        const x2 = Math.max(0, Math.min(w - 1, x - off));
        const y2 = Math.max(0, Math.min(h - 1, y - Math.round(off * 0.6)));
        const p2 = (y2 * w + x2) * 4;

        const lum1 = (0.2126 * d[p1] + 0.7152 * d[p1 + 1] + 0.0722 * d[p1 + 2]) / 255;
        const lum2 = (0.2126 * d[p2] + 0.7152 * d[p2 + 1] + 0.0722 * d[p2 + 2]) / 255;

        // Ink 1 prints dark shadows; Ink 2 prints midtones shifted by offset
        const ink1 = Math.max(0, Math.min(1, (0.72 - lum1) * 1.45));
        const ink2 = Math.max(0, Math.min(1, (0.9 - lum2) * 1.1));

        // Paper base (#F7F3E9) multiplied by both soy inks + organic grain
        seed = (seed * 1664525 + 1013904223) | 0;
        const grain = ((((seed >>> 24) & 255) / 255) - 0.5) * 18;

        const layer1R = 247 * (1 - ink1) + r1 * ink1;
        const layer1G = 243 * (1 - ink1) + g1 * ink1;
        const layer1B = 233 * (1 - ink1) + b1 * ink1;

        const layer2R = 255 * (1 - ink2) + r2 * ink2;
        const layer2G = 255 * (1 - ink2) + g2 * ink2;
        const layer2B = 255 * (1 - ink2) + b2 * ink2;

        od[p1] = Math.max(0, Math.min(255, Math.round((layer1R * layer2R) / 255 + grain)));
        od[p1 + 1] = Math.max(0, Math.min(255, Math.round((layer1G * layer2G) / 255 + grain)));
        od[p1 + 2] = Math.max(0, Math.min(255, Math.round((layer1B * layer2B) / 255 + grain)));
        od[p1 + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    return c;
  }

  // Step 6: Artistic Pencil Sketch / Engraving (Sobel edge + paper tone)
  const luma = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    luma[i] = 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2];
  }
  const [inkR, inkG, inkB] = parseHex(cfg.darkColor || "#1C211D");
  const [papR, papG, papB] = parseHex(cfg.lightColor || "#F7F4EC");
  const out = ctx.createImageData(w, h);
  const od = out.data;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const gx =
        -luma[(y - 1) * w + (x - 1)] +
        luma[(y - 1) * w + (x + 1)] -
        2 * luma[y * w + (x - 1)] +
        2 * luma[y * w + (x + 1)] -
        luma[(y + 1) * w + (x - 1)] +
        luma[(y + 1) * w + (x + 1)];
      const gy =
        -luma[(y - 1) * w + (x - 1)] -
        2 * luma[(y - 1) * w + x] -
        luma[(y - 1) * w + (x + 1)] +
        luma[(y + 1) * w + (x - 1)] +
        2 * luma[(y + 1) * w + x] +
        luma[(y + 1) * w + (x + 1)];
      const edge = Math.min(1, Math.hypot(gx, gy) / 210);
      const tone = 1 - luma[y * w + x] / 255;
      const hatch = (x + y) % 5 === 0 && tone > 0.55 ? 0.24 : 0;
      const shade = Math.min(1, edge * 0.92 + tone * 0.28 + hatch);
      const p = (y * w + x) * 4;
      od[p] = Math.round(papR + (inkR - papR) * shade);
      od[p + 1] = Math.round(papG + (inkG - papG) * shade);
      od[p + 2] = Math.round(papB + (inkB - papB) * shade);
      od[p + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return c;
}

/* ============================================================================
 * 2. SMART 4K MAGAZINE COLLAGE & BEFORE/AFTER LOOKBOOK ENGINE
 * ============================================================================ */

export type CollageLayoutId =
  | "before-after-h"
  | "before-after-v"
  | "mag-left-hero"
  | "mag-top-hero"
  | "three-columns"
  | "grid-2x2"
  | "hero-plus-3"
  | "lookbook-3x2"
  | "grid-3x3";

export type CollageRatioId = "1:1" | "4:5" | "16:9" | "a4";

export interface CollageSlotRect {
  x: number; // 0..1
  y: number;
  w: number;
  h: number;
  badge?: string;
}

export interface CollageConfig {
  layout: CollageLayoutId;
  ratio: CollageRatioId;
  gapPx: number;
  radiusPx: number;
  bgColor: string;
  title: string;
  subtitle: string;
  showBeforeAfterLabels: boolean;
  showBrandLogo: boolean;
}

export const COLLAGE_LAYOUTS: Array<{
  id: CollageLayoutId;
  label: string;
  slots: CollageSlotRect[];
}> = [
  {
    id: "before-after-h",
    label: "Trước / Sau Ngang (2 ảnh)",
    slots: [
      { x: 0, y: 0, w: 0.5, h: 1, badge: "TRƯỚC" },
      { x: 0.5, y: 0, w: 0.5, h: 1, badge: "SAU" },
    ],
  },
  {
    id: "before-after-v",
    label: "Trước / Sau Dọc (2 ảnh)",
    slots: [
      { x: 0, y: 0, w: 1, h: 0.5, badge: "TRƯỚC" },
      { x: 0, y: 0.5, w: 1, h: 0.5, badge: "SAU" },
    ],
  },
  {
    id: "mag-left-hero",
    label: "Tạp chí Trái lớn (3 ảnh)",
    slots: [
      { x: 0, y: 0, w: 0.58, h: 1 },
      { x: 0.58, y: 0, w: 0.42, h: 0.5 },
      { x: 0.58, y: 0.5, w: 0.42, h: 0.5 },
    ],
  },
  {
    id: "mag-top-hero",
    label: "Tạp chí Trên lớn (3 ảnh)",
    slots: [
      { x: 0, y: 0, w: 1, h: 0.58 },
      { x: 0, y: 0.58, w: 0.5, h: 0.42 },
      { x: 0.5, y: 0.58, w: 0.5, h: 0.42 },
    ],
  },
  {
    id: "three-columns",
    label: "3 Cột Lookbook (3 ảnh)",
    slots: [
      { x: 0, y: 0, w: 1 / 3, h: 1 },
      { x: 1 / 3, y: 0, w: 1 / 3, h: 1 },
      { x: 2 / 3, y: 0, w: 1 / 3, h: 1 },
    ],
  },
  {
    id: "grid-2x2",
    label: "Lưới vuông 2×2 (4 ảnh)",
    slots: [
      { x: 0, y: 0, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0, w: 0.5, h: 0.5 },
      { x: 0, y: 0.5, w: 0.5, h: 0.5 },
      { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
    ],
  },
  {
    id: "hero-plus-3",
    label: "Hero + 3 Chi tiết (4 ảnh)",
    slots: [
      { x: 0, y: 0, w: 1, h: 0.62 },
      { x: 0, y: 0.62, w: 1 / 3, h: 0.38 },
      { x: 1 / 3, y: 0.62, w: 1 / 3, h: 0.38 },
      { x: 2 / 3, y: 0.62, w: 1 / 3, h: 0.38 },
    ],
  },
  {
    id: "lookbook-3x2",
    label: "Lookbook 3×2 (6 ảnh)",
    slots: Array.from({ length: 6 }, (_, i) => ({
      x: (i % 3) / 3,
      y: Math.floor(i / 3) * 0.5,
      w: 1 / 3,
      h: 0.5,
    })),
  },
  {
    id: "grid-3x3",
    label: "Bảng 3×3 (9 ảnh)",
    slots: Array.from({ length: 9 }, (_, i) => ({
      x: (i % 3) / 3,
      y: Math.floor(i / 3) / 3,
      w: 1 / 3,
      h: 1 / 3,
    })),
  },
];

export const COLLAGE_RATIOS: Array<{ id: CollageRatioId; label: string; w: number; h: number }> = [
  { id: "1:1", label: "1:1 Vuông", w: 2160, h: 2160 },
  { id: "4:5", label: "4:5 IG/FB", w: 2160, h: 2700 },
  { id: "16:9", label: "16:9 Ngang", w: 2880, h: 1620 },
  { id: "a4", label: "A4 In ấn", w: 2480, h: 3508 },
];

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function renderCollageCanvas(
  photos: Array<HTMLImageElement | HTMLCanvasElement>,
  cfg: CollageConfig,
  logo: SegmentedLogo | null,
  scaleFactor = 0.45
): HTMLCanvasElement {
  const ratioSpec = COLLAGE_RATIOS.find((r) => r.id === cfg.ratio) ?? COLLAGE_RATIOS[0];
  const layoutSpec = COLLAGE_LAYOUTS.find((l) => l.id === cfg.layout) ?? COLLAGE_LAYOUTS[0];

  const W = Math.round(ratioSpec.w * scaleFactor);
  const H = Math.round(ratioSpec.h * scaleFactor);
  const unit = W / 1080;

  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.fillStyle = cfg.bgColor || "#FAF9F5";
  ctx.fillRect(0, 0, W, H);

  const hasHeader = Boolean(cfg.title.trim() || cfg.subtitle.trim() || (cfg.showBrandLogo && logo));
  const outerPad = Math.round((28 + cfg.gapPx * 0.5) * unit);
  const headerH = hasHeader ? Math.round(115 * unit) : 0;
  const gridX = outerPad;
  const gridY = outerPad + headerH;
  const gridW = W - outerPad * 2;
  const gridH = H - outerPad * 2 - headerH;
  const gap = Math.round(cfg.gapPx * unit);
  const rad = Math.round(cfg.radiusPx * unit);

  // Magazine Header
  if (hasHeader) {
    const isDarkBg =
      cfg.bgColor.toLowerCase().startsWith("#1") || cfg.bgColor.toLowerCase().startsWith("#0");
    ctx.save();
    ctx.fillStyle = isDarkBg ? "#FFFFFF" : "#141714";
    ctx.font = `800 ${Math.round(38 * unit)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    if (cfg.title.trim()) {
      ctx.fillText(cfg.title.trim(), outerPad, outerPad + 36 * unit);
    }
    if (cfg.subtitle.trim()) {
      ctx.fillStyle = isDarkBg ? "rgba(255,255,255,0.72)" : "#5E665E";
      ctx.font = `500 ${Math.round(21 * unit)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(cfg.subtitle.trim(), outerPad, outerPad + 76 * unit);
    }
    if (cfg.showBrandLogo && logo) {
      const { x, y, w: lw, h: lh } = logo.bounds;
      const sc = Math.min((150 * unit) / Math.max(1, lw), (82 * unit) / Math.max(1, lh));
      const dw = lw * sc;
      const dh = lh * sc;
      ctx.drawImage(logo.fullCanvas, x, y, lw, lh, W - outerPad - dw, outerPad + (92 * unit - dh) / 2, dw, dh);
    }
    ctx.restore();
  }

  // Draw slots
  layoutSpec.slots.forEach((slot, idx) => {
    const sx = gridX + slot.x * gridW + gap * 0.5;
    const sy = gridY + slot.y * gridH + gap * 0.5;
    const sw = Math.max(8, slot.w * gridW - gap);
    const sh = Math.max(8, slot.h * gridH - gap);

    ctx.save();
    roundedRect(ctx, sx, sy, sw, sh, rad);
    ctx.clip();

    const photo = photos.length > 0 ? photos[idx % photos.length] : null;
    if (photo) {
      const iw = photo instanceof HTMLImageElement ? photo.naturalWidth || photo.width : photo.width;
      const ih = photo instanceof HTMLImageElement ? photo.naturalHeight || photo.height : photo.height;
      const sc = Math.max(sw / Math.max(1, iw), sh / Math.max(1, ih));
      const dw = iw * sc;
      const dh = ih * sc;
      ctx.drawImage(photo, sx + (sw - dw) * 0.5, sy + (sh - dh) * 0.5, dw, dh);
    } else {
      ctx.fillStyle = "#E7EBE6";
      ctx.fillRect(sx, sy, sw, sh);
    }

    if (cfg.showBeforeAfterLabels && slot.badge) {
      const bfs = Math.round(20 * unit);
      ctx.font = `800 ${bfs}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const bw = ctx.measureText(slot.badge).width + 26 * unit;
      const bh = bfs + 16 * unit;
      ctx.fillStyle = slot.badge === "SAU" ? "#0D4F09" : "rgba(20,23,20,0.82)";
      ctx.fillRect(sx + 16 * unit, sy + 16 * unit, bw, bh);
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(slot.badge, sx + 16 * unit + bw / 2, sy + 16 * unit + bh / 2 + 1);
    }

    ctx.restore();
  });

  return c;
}

/* ============================================================================
 * 3. ID PHOTO 300 DPI GENERATOR (3x4, 4x6, 5x5) & PRINT SHEET PACKER
 * ============================================================================ */

export type IdPhotoSizeId = "3x4" | "4x6" | "5x5";
export type IdBgColorId = "blue-std" | "blue-deep" | "white" | "original";

export interface IdPhotoConfig {
  size: IdPhotoSizeId;
  bgMode: IdBgColorId;
  bgTolerance: number; // 15..85
  zoom: number; // 1.0..2.2
  offsetX: number; // -40..40 (%)
  offsetY: number; // -40..40 (%)
  brightenFace: number; // -15..30
}

export const ID_PHOTO_SIZES: Array<{
  id: IdPhotoSizeId;
  label: string;
  pxW: number; // @ 300 DPI
  pxH: number;
  sheetCols4R: number;
  sheetRows4R: number;
}> = [
  { id: "3x4", label: "3×4 cm (Hồ sơ / Xin việc)", pxW: 354, pxH: 472, sheetCols4R: 3, sheetRows4R: 3 },
  { id: "4x6", label: "4×6 cm (Hộ chiếu / Bằng lái)", pxW: 472, pxH: 709, sheetCols4R: 2, sheetRows4R: 2 },
  { id: "5x5", label: "5×5 cm (Visa Mỹ / Quốc tế)", pxW: 591, pxH: 591, sheetCols4R: 2, sheetRows4R: 2 },
];

export const ID_BG_COLORS: Array<{ id: IdBgColorId; label: string; hex: string }> = [
  { id: "blue-std", label: "Xanh ảnh thẻ", hex: "#2185D0" },
  { id: "blue-deep", label: "Xanh đậm", hex: "#13548A" },
  { id: "white", label: "Trắng hộ chiếu", hex: "#FFFFFF" },
  { id: "original", label: "Giữ nền gốc", hex: "transparent" },
];

export function createDemoPortraitCanvas(): HTMLCanvasElement {
  const w = 600;
  const h = 800;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Light neutral room background (removable by edge-flood replacement)
  ctx.fillStyle = "#EAECE8";
  ctx.fillRect(0, 0, w, h);

  // Shoulders / Formal shirt
  ctx.fillStyle = "#1E293B";
  ctx.beginPath();
  ctx.ellipse(300, 790, 230, 190, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // White collar V
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(245, 598);
  ctx.lineTo(300, 685);
  ctx.lineTo(355, 598);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = "#E3B696";
  ctx.fillRect(262, 505, 76, 110);

  // Hair back
  ctx.fillStyle = "#1F1B18";
  ctx.beginPath();
  ctx.ellipse(300, 340, 128, 155, 0, 0, Math.PI * 2);
  ctx.fill();

  // Face oval
  const faceGrad = ctx.createRadialGradient(285, 345, 18, 300, 370, 130);
  faceGrad.addColorStop(0, "#F6D4BA");
  faceGrad.addColorStop(1, "#DFA985");
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(300, 375, 108, 142, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair top fringe
  ctx.fillStyle = "#1F1B18";
  ctx.beginPath();
  ctx.arc(300, 325, 114, Math.PI * 1.04, Math.PI * 1.96);
  ctx.fill();

  // Minimal clean facial landmarks
  ctx.fillStyle = "#2A2421";
  ctx.beginPath();
  ctx.arc(262, 375, 7, 0, Math.PI * 2);
  ctx.arc(338, 375, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#A96E5B";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(300, 440, 26, 0.2, Math.PI - 0.2);
  ctx.stroke();

  return c;
}

export function renderIdPhotoCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  cfg: IdPhotoConfig,
  showGuide = false
): HTMLCanvasElement {
  const spec = ID_PHOTO_SIZES.find((s) => s.id === cfg.size) ?? ID_PHOTO_SIZES[0];
  const w = spec.pxW;
  const h = spec.pxH;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const iw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const ih = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const cover = Math.max(w / Math.max(1, iw), h / Math.max(1, ih)) * cfg.zoom;
  const dw = iw * cover;
  const dh = ih * cover;
  const dx = (w - dw) * 0.5 + (cfg.offsetX / 100) * w;
  const dy = (h - dh) * 0.5 + (cfg.offsetY / 100) * h;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, dx, dy, dw, dh);

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  // Optional gentle skin/face brightening
  if (cfg.brightenFace !== 0) {
    const gain = 1 + (cfg.brightenFace / 100) * 0.6;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.min(255, Math.max(0, Math.round(d[i] * gain)));
      d[i + 1] = Math.min(255, Math.max(0, Math.round(d[i + 1] * gain)));
      d[i + 2] = Math.min(255, Math.max(0, Math.round(d[i + 2] * gain)));
    }
  }

  // Border-seeded BFS background replacement for clean ID backdrop
  if (cfg.bgMode !== "original") {
    const targetHex = ID_BG_COLORS.find((b) => b.id === cfg.bgMode)?.hex ?? "#2185D0";
    const [tr, tg, tb] = parseHex(targetHex);

    // Sample top-left & top-right corner average as background color reference
    const sampleCoords = [
      [4, 4],
      [w - 5, 4],
      [Math.floor(w * 0.25), 4],
      [Math.floor(w * 0.75), 4],
    ];
    let sr = 0;
    let sg = 0;
    let sb = 0;
    for (const [sx, sy] of sampleCoords) {
      const p = (sy * w + sx) * 4;
      sr += d[p];
      sg += d[p + 1];
      sb += d[p + 2];
    }
    sr /= sampleCoords.length;
    sg /= sampleCoords.length;
    sb /= sampleCoords.length;

    const tol = cfg.bgTolerance * 2.1;
    const tolSq = tol * tol;
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qHead = 0;
    let qTail = 0;

    const pushIfMatch = (x: number, y: number) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      const p = idx * 4;
      const dr = d[p] - sr;
      const dg = d[p + 1] - sg;
      const db = d[p + 2] - sb;
      if (dr * dr + dg * dg + db * db <= tolSq) {
        visited[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    // Seed along top, left, and right edges (leave bottom shoulders intact)
    for (let x = 0; x < w; x++) pushIfMatch(x, 0);
    for (let y = 0; y < Math.floor(h * 0.78); y++) {
      pushIfMatch(0, y);
      pushIfMatch(w - 1, y);
    }

    while (qHead < qTail) {
      const cur = queue[qHead++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      if (cx > 0) pushIfMatch(cx - 1, cy);
      if (cx < w - 1) pushIfMatch(cx + 1, cy);
      if (cy > 0) pushIfMatch(cx, cy - 1);
      if (cy < h - 1) pushIfMatch(cx, cy + 1);
    }

    for (let i = 0; i < w * h; i++) {
      if (!visited[i]) continue;
      const p = i * 4;
      d[p] = tr;
      d[p + 1] = tg;
      d[p + 2] = tb;
    }
  }

  ctx.putImageData(img, 0, 0);

  if (showGuide) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.44, w * 0.28, h * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.1);
    ctx.lineTo(w * 0.5, h * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  return c;
}

export function exportIdPhotoPrintSheet(
  source: HTMLImageElement | HTMLCanvasElement,
  cfg: IdPhotoConfig,
  paper: "4r" | "a4"
): void {
  const single = renderIdPhotoCanvas(source, cfg, false);
  const spec = ID_PHOTO_SIZES.find((s) => s.id === cfg.size) ?? ID_PHOTO_SIZES[0];

  // 4R = 10x15cm @ 300 DPI (1181x1772), A4 = 21x29.7cm @ 300 DPI (2480x3508)
  const sheetW = paper === "4r" ? 1181 : 2480;
  const sheetH = paper === "4r" ? 1772 : 3508;
  const gap = 22;

  const cols = Math.max(1, Math.floor((sheetW - 60) / (spec.pxW + gap)));
  const rows = Math.max(1, Math.floor((sheetH - 120) / (spec.pxH + gap)));

  const sheet = document.createElement("canvas");
  sheet.width = sheetW;
  sheet.height = sheetH;
  const ctx = sheet.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, sheetW, sheetH);

  const totalGridW = cols * spec.pxW + (cols - 1) * gap;
  const totalGridH = rows * spec.pxH + (rows - 1) * gap;
  const startX = Math.round((sheetW - totalGridW) / 2);
  const startY = Math.round((sheetH - totalGridH) / 2);

  ctx.strokeStyle = "#CBD2CA";
  ctx.lineWidth = 1.5;

  for (let r = 0; r < rows; r++) {
    for (let cIdx = 0; cIdx < cols; cIdx++) {
      const x = startX + cIdx * (spec.pxW + gap);
      const y = startY + r * (spec.pxH + gap);
      ctx.drawImage(single, x, y);
      ctx.strokeRect(x - 1, y - 1, spec.pxW + 2, spec.pxH + 2);
    }
  }

  ctx.fillStyle = "#5E665E";
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(
    `Tờ in Ảnh thẻ ${spec.id} cm (${cols * rows} tấm · Khổ ${paper.toUpperCase()} 300 DPI)`,
    sheetW / 2,
    sheetH - 36
  );

  sheet.toBlob(
    (blob) => {
      if (!blob) return;
      downloadBlobFile(blob, `to-in-anh-the-${spec.id}-${paper}-300dpi.jpg`);
    },
    "image/jpeg",
    0.96
  );
}

/* ============================================================================
 * 4. INSTAGRAM 3x3 / 3x2 / 3x1 SEAMLESS GRID SLICER (.ZIP)
 * ============================================================================ */

export type IgGridPresetId = "3x3" | "3x2" | "3x1";

export function getIgGridDims(preset: IgGridPresetId): { cols: number; rows: number } {
  if (preset === "3x1") return { cols: 3, rows: 1 };
  if (preset === "3x2") return { cols: 3, rows: 2 };
  return { cols: 3, rows: 3 };
}

export async function exportInstagramGridZip(
  source: HTMLImageElement | HTMLCanvasElement,
  preset: IgGridPresetId,
  brandName = "instagram"
): Promise<number> {
  const { cols, rows } = getIgGridDims(preset);
  const tileSize = 1080;
  const fullW = cols * tileSize;
  const fullH = rows * tileSize;

  // Cover-crop source cleanly onto exact grid dimensions
  const master = document.createElement("canvas");
  master.width = fullW;
  master.height = fullH;
  const mCtx = master.getContext("2d");
  if (!mCtx) throw new Error("Không thể tạo lưới Instagram.");

  const iw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const ih = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const sc = Math.max(fullW / Math.max(1, iw), fullH / Math.max(1, ih));
  const dw = iw * sc;
  const dh = ih * sc;
  mCtx.drawImage(source, (fullW - dw) / 2, (fullH - dh) / 2, dw, dh);

  const zip = new JSZip();
  const tileCanvas = document.createElement("canvas");
  tileCanvas.width = tileSize;
  tileCanvas.height = tileSize;
  const tCtx = tileCanvas.getContext("2d");
  if (!tCtx) throw new Error("Lỗi cắt ô ảnh.");

  const total = cols * rows;
  // Reverse order: bottom-right is post #1, top-left is final post #total!
  let postOrder = 1;
  for (let r = rows - 1; r >= 0; r--) {
    for (let c = cols - 1; c >= 0; c--) {
      tCtx.clearRect(0, 0, tileSize, tileSize);
      tCtx.drawImage(
        master,
        c * tileSize,
        r * tileSize,
        tileSize,
        tileSize,
        0,
        0,
        tileSize,
        tileSize
      );
      const blob = await new Promise<Blob | null>((resolve) =>
        tileCanvas.toBlob(resolve, "image/jpeg", 0.94)
      );
      if (blob) {
        zip.file(
          `buoc-${String(postOrder).padStart(2, "0")}-dang-len-ig-hang${r + 1}-cot${c + 1}.jpg`,
          blob
        );
      }
      postOrder++;
    }
  }

  const slug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "ig-grid";
  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `${slug}-instagram-${preset}-${total}-anh.zip`);
  return total;
}
