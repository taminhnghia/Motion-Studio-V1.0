import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { downloadBlobFile } from "./logoImageLabEngine";

export type ProductSceneId =
  | "pure-white"
  | "warm-marble"
  | "oak-podium"
  | "botanical-sage"
  | "terrazzo"
  | "dark-luxury"
  | "pastel-cream"
  | "dslr-blur"
  | "transparent";

export type ProductRatioId = "1:1" | "4:5" | "9:16" | "16:9";

export type MarketplaceTemplateId =
  | "studio-clean"
  | "shopee-mall"
  | "flash-sale"
  | "grabfood-menu"
  | "compare-split"
  | "collage-grid";

export interface ProductPhotoConfig {
  scene: ProductSceneId;
  ratio: ProductRatioId;
  template: MarketplaceTemplateId;
  removeBg: boolean;
  bgTolerance: number; // 8..90
  removeInteriorHoles: boolean;
  edgeFeather: number; // 0..100
  dslrBlurPx: number; // 4..36
  dslrDim: number; // 0..45
  frameExpandPct: number; // 0..30 (free smart canvas margin expand)
  subjectScale: number; // 0.3..1.15
  offsetX: number; // -0.35..0.35
  offsetY: number; // -0.35..0.35
  contactShadow: number; // 0..100
  castShadow: number; // 0..100
  tableReflection: number; // 0..60
  outlineWidth: number; // 0..24
  outlineColor: string;
  showBrandLogo: boolean;
  logoCorner: "top-left" | "top-right" | "bottom-right";
  showPriceTag: boolean;
  priceText: string;
  originalPriceText: string;
  promoTag: string;
  productTitle: string;
  subtitleText: string;
  accentColor: string;
}

export const PRODUCT_SCENES: Array<{
  id: ProductSceneId;
  label: string;
  swatch: string;
  isDark: boolean;
}> = [
  { id: "pure-white", label: "Trắng TMĐT", swatch: "#FFFFFF", isDark: false },
  { id: "warm-marble", label: "Bục đá sáng", swatch: "#EAE5DC", isDark: false },
  { id: "oak-podium", label: "Bục gỗ sồi", swatch: "#D8B68C", isDark: false },
  { id: "botanical-sage", label: "Xanh lá ROAR", swatch: "#DCE5D8", isDark: false },
  { id: "terrazzo", label: "Đá Terrazzo", swatch: "#EFECE6", isDark: false },
  { id: "pastel-cream", label: "Kem GrabFood", swatch: "#F8E8D8", isDark: false },
  { id: "dark-luxury", label: "Studio đen nhám", swatch: "#1B1E1B", isDark: true },
  { id: "dslr-blur", label: "Xóa phông DSLR", swatch: "#7D8F7B", isDark: true },
  { id: "transparent", label: "Trong suốt PNG", swatch: "transparent", isDark: false },
];

export const MARKETPLACE_TEMPLATES: Array<{
  id: MarketplaceTemplateId;
  label: string;
  desc: string;
}> = [
  { id: "studio-clean", label: "Studio chuẩn", desc: "Sạch sẽ, nổi bật sản phẩm" },
  { id: "shopee-mall", label: "Shopee Mall", desc: "Khung chính hãng + Freeship" },
  { id: "flash-sale", label: "Flash Sale", desc: "Giá sốc + giá gốc gạch ngang" },
  { id: "grabfood-menu", label: "Grab / ShopeeFood", desc: "Thẻ món F&B bắt mắt" },
  { id: "compare-split", label: "So sánh 2 ảnh", desc: "Trước/Sau hoặc 2 món" },
  { id: "collage-grid", label: "Ghép lưới Combo", desc: "Lưới 2–4 sản phẩm" },
];

export const PRODUCT_RATIOS: Record<
  ProductRatioId,
  { label: string; w: number; h: number }
> = {
  "1:1": { label: "1:1 Shopee / Grab", w: 1200, h: 1200 },
  "4:5": { label: "4:5 Instagram", w: 1080, h: 1350 },
  "9:16": { label: "9:16 TikTok / Story", w: 1080, h: 1920 },
  "16:9": { label: "16:9 Banner Web", w: 1920, h: 1080 },
};

export const DEFAULT_PRODUCT_PHOTO_CONFIG: ProductPhotoConfig = {
  scene: "warm-marble",
  ratio: "1:1",
  template: "studio-clean",
  removeBg: true,
  bgTolerance: 34,
  removeInteriorHoles: false,
  edgeFeather: 30,
  dslrBlurPx: 18,
  dslrDim: 16,
  frameExpandPct: 0,
  subjectScale: 0.72,
  offsetX: 0,
  offsetY: 0.02,
  contactShadow: 72,
  castShadow: 40,
  tableReflection: 16,
  outlineWidth: 0,
  outlineColor: "#FFFFFF",
  showBrandLogo: true,
  logoCorner: "top-left",
  showPriceTag: true,
  priceText: "49.000đ",
  originalPriceText: "65.000đ",
  promoTag: "BEST SELLER",
  productTitle: "Cold Brew Kem Muối",
  subtitleText: "Hạt Arabica Cầu Đất rang mộc · Đá viên ít tan",
  accentColor: "#0D4F09",
};

/**
 * Generates a realistic procedural specialty coffee cup cutout so the studio opens rich and ready.
 */
export function createDemoCoffeeProductCanvas(logo: SegmentedLogo | null): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 760;
  c.height = 960;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Dome clear lid
  ctx.save();
  ctx.beginPath();
  ctx.arc(380, 224, 178, Math.PI, 0, false);
  ctx.closePath();
  const lidGrad = ctx.createLinearGradient(200, 70, 560, 224);
  lidGrad.addColorStop(0, "rgba(255,255,255,0.88)");
  lidGrad.addColorStop(0.45, "rgba(232,238,236,0.52)");
  lidGrad.addColorStop(1, "rgba(255,255,255,0.78)");
  ctx.fillStyle = lidGrad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(210,218,214,0.9)";
  ctx.stroke();

  // Green straw
  ctx.beginPath();
  ctx.moveTo(426, 26);
  ctx.lineTo(462, 34);
  ctx.lineTo(418, 226);
  ctx.lineTo(384, 222);
  ctx.closePath();
  ctx.fillStyle = "#0D4F09";
  ctx.fill();
  ctx.restore();

  // Tapered clear cup body clipped
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(192, 232);
  ctx.lineTo(568, 232);
  ctx.lineTo(506, 868);
  ctx.quadraticCurveTo(380, 902, 254, 868);
  ctx.closePath();
  ctx.clip();

  const drinkGrad = ctx.createLinearGradient(0, 232, 0, 890);
  drinkGrad.addColorStop(0, "#FAF4EA");
  drinkGrad.addColorStop(0.2, "#F2E2C9");
  drinkGrad.addColorStop(0.45, "#9C6434");
  drinkGrad.addColorStop(0.75, "#4E2A12");
  drinkGrad.addColorStop(1, "#2A1508");
  ctx.fillStyle = drinkGrad;
  ctx.fillRect(180, 230, 400, 680);

  ctx.fillStyle = "rgba(255, 248, 235, 0.24)";
  const cubes = [
    [255, 285, 68, 62, 0.14],
    [358, 272, 74, 68, -0.18],
    [452, 300, 62, 58, 0.22],
    [298, 370, 70, 64, -0.12],
    [412, 388, 66, 60, 0.16],
  ];
  for (const [cx, cy, cw, ch, rot] of cubes) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 12);
    ctx.fill();
    ctx.restore();
  }

  const sleeveGrad = ctx.createLinearGradient(200, 430, 560, 680);
  sleeveGrad.addColorStop(0, "#F6F5F0");
  sleeveGrad.addColorStop(0.5, "#FFFFFF");
  sleeveGrad.addColorStop(1, "#E5E7E1");
  ctx.fillStyle = sleeveGrad;
  ctx.fillRect(180, 442, 400, 258);

  ctx.fillStyle = "#0D4F09";
  ctx.fillRect(180, 442, 400, 8);
  ctx.fillRect(180, 692, 400, 8);

  if (logo) {
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(200 / Math.max(1, bw), 165 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(
      logo.fullCanvas,
      bx,
      by,
      bw,
      bh,
      380 - dw / 2,
      570 - dh / 2,
      dw,
      dh
    );
  }

  const sheen = ctx.createLinearGradient(195, 240, 290, 240);
  sheen.addColorStop(0, "rgba(255,255,255,0.42)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0.08)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(190, 232, 110, 660);
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(174, 214, 412, 26, 13);
  ctx.fillStyle = "#F4F6F4";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#D4DBD5";
  ctx.stroke();

  return c;
}

/**
 * Generates a warm cozy cafe interior backdrop canvas for DSLR blur preview when using demo subject.
 */
function drawDemoCafeRoomForBlur(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#3A2C22");
  grad.addColorStop(0.55, "#5B4331");
  grad.addColorStop(1, "#2A2018");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Warm pendant bokeh circles
  const lights = [
    [0.18, 0.22, 0.08, "rgba(255, 224, 158, 0.52)"],
    [0.36, 0.16, 0.055, "rgba(255, 210, 130, 0.42)"],
    [0.72, 0.2, 0.09, "rgba(255, 232, 174, 0.55)"],
    [0.86, 0.34, 0.06, "rgba(182, 228, 168, 0.32)"],
    [0.14, 0.48, 0.07, "rgba(146, 198, 132, 0.28)"],
  ] as const;
  for (const [lx, ly, lr, col] of lights) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(w * lx, h * ly, Math.min(w, h) * lr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark wooden counter
  ctx.fillStyle = "#3E291A";
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
}

/**
 * Normalize any source image or canvas to a working canvas (max 1100px) so Magic Retouch & Cutout Refine
 * share exact pixel coordinates cleanly.
 */
export function normalizeProductSource(
  source: HTMLImageElement | HTMLCanvasElement,
  maxDim = 1100
): HTMLCanvasElement {
  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const scale = Math.min(1, maxDim / Math.max(1, srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, w, h);
  }
  return c;
}

/**
 * 100% Free Client-Side Magic Retouch (Object Eraser Inpainting):
 * Smoothly fills red-masked pixels inward from surrounding known pixels using multi-pass
 * boundary-onion diffusion + subtle organic micro-grain so cords/stains/text disappear naturally.
 */
export function applyMagicRetouchInpaint(
  baseCanvas: HTMLCanvasElement,
  maskCanvas: HTMLCanvasElement
): HTMLCanvasElement {
  const w = baseCanvas.width;
  const h = baseCanvas.height;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const oCtx = out.getContext("2d");
  const mCtx = maskCanvas.getContext("2d");
  if (!oCtx || !mCtx) return baseCanvas;

  oCtx.drawImage(baseCanvas, 0, 0);
  const img = oCtx.getImageData(0, 0, w, h);
  const d = img.data;
  const mData = mCtx.getImageData(0, 0, w, h).data;

  // Binary unknown map: 1 = masked (needs inpainting), 0 = known
  const unknown = new Uint8Array(w * h);
  let remaining = 0;
  for (let i = 0; i < w * h; i++) {
    if (mData[i * 4 + 3] > 30) {
      unknown[i] = 1;
      remaining++;
    }
  }
  if (remaining === 0) return out;

  // Step 1: Fast onion-peel boundary fill from outside -> inside
  const maxPasses = Math.min(180, Math.max(w, h));
  const nextKnown = new Uint8Array(w * h);
  for (let pass = 0; pass < maxPasses && remaining > 0; pass++) {
    nextKnown.fill(0);
    let filledThisPass = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (unknown[idx] === 0) continue;

        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sa = 0;
        let wt = 0;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const nIdx = ny * w + nx;
            if (unknown[nIdx] === 0) {
              const weight = dx === 0 || dy === 0 ? 1.4 : 0.9;
              const p = nIdx * 4;
              sr += d[p] * weight;
              sg += d[p + 1] * weight;
              sb += d[p + 2] * weight;
              sa += d[p + 3] * weight;
              wt += weight;
            }
          }
        }

        if (wt > 0) {
          const p = idx * 4;
          d[p] = Math.round(sr / wt);
          d[p + 1] = Math.round(sg / wt);
          d[p + 2] = Math.round(sb / wt);
          d[p + 3] = Math.round(sa / wt);
          nextKnown[idx] = 1;
          filledThisPass++;
        }
      }
    }

    if (filledThisPass === 0) break;
    for (let i = 0; i < w * h; i++) {
      if (nextKnown[i]) {
        unknown[i] = 0;
        remaining--;
      }
    }
  }

  // Step 2: 6 harmonic smoothing passes strictly inside the original masked region to eliminate seams
  const origMask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (mData[i * 4 + 3] > 30) origMask[i] = 1;
  }

  for (let sPass = 0; sPass < 6; sPass++) {
    const snap = new Uint8ClampedArray(d);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (!origMask[idx]) continue;
        const p = idx * 4;
        const t = ((y - 1) * w + x) * 4;
        const b = ((y + 1) * w + x) * 4;
        const l = (y * w + (x - 1)) * 4;
        const r = (y * w + (x + 1)) * 4;
        for (let ch = 0; ch < 4; ch++) {
          d[p + ch] = Math.round(
            (snap[t + ch] + snap[b + ch] + snap[l + ch] + snap[r + ch]) * 0.25
          );
        }
      }
    }
  }

  // Subtle natural micro-grain inside inpainted area to avoid plastic flatness
  for (let i = 0; i < w * h; i++) {
    if (!origMask[i]) continue;
    const p = i * 4;
    const grain = ((i * 73 + 19) % 5) - 2;
    d[p] = Math.max(0, Math.min(255, d[p] + grain));
    d[p + 1] = Math.max(0, Math.min(255, d[p + 1] + grain));
    d[p + 2] = Math.max(0, Math.min(255, d[p + 2] + grain));
  }

  oCtx.putImageData(img, 0, 0);
  return out;
}

/**
 * Photoroom-style fast client-side product cutout + optional manual Keep/Erase refine mask.
 * refineMask encoding: green channel > 150 = force KEEP, red channel > 150 = force ERASE.
 */
export function buildProductCutoutCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  removeBg: boolean,
  tolerance: number,
  removeInteriorHoles: boolean,
  edgeFeather: number,
  refineMaskCanvas?: HTMLCanvasElement | null
): HTMLCanvasElement {
  const c = normalizeProductSource(source, 1100);
  const w = c.width;
  const h = c.height;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  if (removeBg) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;

    let transparentBorder = 0;
    const checkPts: Array<[number, number]> = [
      [0, 0],
      [w - 1, 0],
      [0, h - 1],
      [w - 1, h - 1],
      [Math.floor(w / 2), 0],
      [Math.floor(w / 2), h - 1],
      [0, Math.floor(h / 2)],
      [w - 1, Math.floor(h / 2)],
    ];
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let opaqueCount = 0;

    for (const [sx, sy] of checkPts) {
      const p = (sy * w + sx) * 4;
      if (d[p + 3] < 40) {
        transparentBorder++;
      } else {
        opaqueCount++;
        sumR += d[p];
        sumG += d[p + 1];
        sumB += d[p + 2];
      }
    }

    if (transparentBorder < 5 && opaqueCount > 0) {
      const refR = sumR / opaqueCount;
      const refG = sumG / opaqueCount;
      const refB = sumB / opaqueCount;

      const hardDist = tolerance * 1.45;
      const softDist = hardDist + 10 + (edgeFeather / 100) * 32;

      const distAt = (idx: number) => {
        const p = idx * 4;
        const dr = d[p] - refR;
        const dg = d[p + 1] - refG;
        const db = d[p + 2] - refB;
        return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
      };

      if (removeInteriorHoles) {
        for (let i = 0; i < w * h; i++) {
          const dist = distAt(i);
          const p = i * 4;
          if (dist <= hardDist) {
            d[p + 3] = 0;
          } else if (dist < softDist) {
            const t = (dist - hardDist) / Math.max(1, softDist - hardDist);
            d[p + 3] = Math.round(d[p + 3] * t);
          }
        }
      } else {
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const pushIfBg = (x: number, y: number) => {
          const idx = y * w + x;
          if (visited[idx]) return;
          const dist = distAt(idx);
          if (dist <= softDist) {
            visited[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) {
          pushIfBg(x, 0);
          pushIfBg(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          pushIfBg(0, y);
          pushIfBg(w - 1, y);
        }

        while (head < tail) {
          const idx = queue[head++];
          const dist = distAt(idx);
          const p = idx * 4;
          if (dist <= hardDist) {
            d[p + 3] = 0;
          } else {
            const t = (dist - hardDist) / Math.max(1, softDist - hardDist);
            d[p + 3] = Math.round(d[p + 3] * t * t);
          }

          const x = idx % w;
          const y = (idx - x) / w;
          if (x > 0) pushIfBg(x - 1, y);
          if (x < w - 1) pushIfBg(x + 1, y);
          if (y > 0) pushIfBg(x, y - 1);
          if (y < h - 1) pushIfBg(x, y + 1);
        }
      }

      ctx.putImageData(img, 0, 0);
    }
  }

  // Apply manual Keep/Erase refine brush strokes if present
  if (refineMaskCanvas && refineMaskCanvas.width === w && refineMaskCanvas.height === h) {
    const rCtx = refineMaskCanvas.getContext("2d");
    const origNorm = normalizeProductSource(source, 1100);
    const oCtx = origNorm.getContext("2d");
    if (rCtx && oCtx) {
      const mData = rCtx.getImageData(0, 0, w, h).data;
      const origData = oCtx.getImageData(0, 0, w, h).data;
      const curImg = ctx.getImageData(0, 0, w, h);
      const d = curImg.data;
      for (let i = 0; i < w * h; i++) {
        const p = i * 4;
        if (mData[p + 3] < 30) continue;
        // Red = Erase, Green = Keep
        if (mData[p] > 150 && mData[p + 1] < 100) {
          d[p + 3] = 0;
        } else if (mData[p + 1] > 150 && mData[p] < 100) {
          d[p] = origData[p];
          d[p + 1] = origData[p + 1];
          d[p + 2] = origData[p + 2];
          d[p + 3] = origData[p + 3];
        }
      }
      ctx.putImageData(curImg, 0, 0);
    }
  }

  return trimTransparentCanvas(c);
}

function trimTransparentCanvas(c: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const { width: w, height: h } = c;
  const { data } = ctx.getImageData(0, 0, w, h);

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 18) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return c;
  const pad = 6;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

  const trimmed = document.createElement("canvas");
  trimmed.width = sw;
  trimmed.height = sh;
  const tCtx = trimmed.getContext("2d");
  if (tCtx) {
    tCtx.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return trimmed;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  src: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const sRatio = sw / Math.max(1, sh);
  const dRatio = w / Math.max(1, h);
  let dw = w;
  let dh = h;
  let ox = x;
  let oy = y;
  if (sRatio > dRatio) {
    dw = h * sRatio;
    ox = x - (dw - w) / 2;
  } else {
    dh = w / sRatio;
    oy = y - (dh - h) / 2;
  }
  ctx.drawImage(src, ox, oy, dw, dh);
}

function drawStudioBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cfg: ProductPhotoConfig,
  originalPhoto?: HTMLImageElement | HTMLCanvasElement | null
): number {
  const scene = cfg.scene;
  const horizonY = h * 0.72;
  if (scene === "transparent") {
    ctx.clearRect(0, 0, w, h);
    return horizonY;
  }

  if (scene === "dslr-blur") {
    ctx.save();
    ctx.filter = `blur(${Math.max(2, cfg.dslrBlurPx)}px) saturate(1.12)`;
    const pad = cfg.dslrBlurPx * 2.2;
    if (originalPhoto) {
      drawCoverImage(ctx, originalPhoto, -pad, -pad, w + pad * 2, h + pad * 2);
    } else {
      drawDemoCafeRoomForBlur(ctx, w, h);
    }
    ctx.restore();

    if (cfg.dslrDim > 0) {
      ctx.fillStyle = `rgba(14, 18, 14, ${cfg.dslrDim / 100})`;
      ctx.fillRect(0, 0, w, h);
    }
    return horizonY + h * 0.04;
  }

  if (scene === "pure-white") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
    return horizonY;
  }

  if (scene === "warm-marble") {
    const wall = ctx.createLinearGradient(0, 0, w, horizonY);
    wall.addColorStop(0, "#F5F2EB");
    wall.addColorStop(0.6, "#EAE4D9");
    wall.addColorStop(1, "#DFD8CA");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = "rgba(255,252,244,0.34)";
    ctx.beginPath();
    ctx.moveTo(w * 0.1, 0);
    ctx.lineTo(w * 0.44, 0);
    ctx.lineTo(w * 0.76, horizonY);
    ctx.lineTo(w * 0.42, horizonY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const floor = ctx.createLinearGradient(0, horizonY, 0, h);
    floor.addColorStop(0, "#E4DDD0");
    floor.addColorStop(0.15, "#EFEAE0");
    floor.addColorStop(1, "#D8CFC0");
    ctx.fillStyle = floor;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    drawStudioPlinth(ctx, w, h, horizonY, "#F4F0E8", "#DDD4C4", "#C8BFA9");
    return horizonY + h * 0.05;
  }

  if (scene === "oak-podium") {
    const wall = ctx.createLinearGradient(0, 0, 0, horizonY);
    wall.addColorStop(0, "#F7F1E7");
    wall.addColorStop(1, "#E8DAC6");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, horizonY);

    const wood = ctx.createLinearGradient(0, horizonY, 0, h);
    wood.addColorStop(0, "#C79B67");
    wood.addColorStop(0.35, "#BA8A54");
    wood.addColorStop(1, "#946838");
    ctx.fillStyle = wood;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    ctx.strokeStyle = "rgba(90, 52, 18, 0.1)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const gy = horizonY + ((h - horizonY) * i) / 16 + 6;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(w * 0.3, gy - 4, w * 0.7, gy + 5, w, gy - 2);
      ctx.stroke();
    }

    drawStudioPlinth(ctx, w, h, horizonY, "#DEC096", "#C3945E", "#9C6E3B");
    return horizonY + h * 0.05;
  }

  if (scene === "botanical-sage") {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#E7EFE4");
    bg.addColorStop(0.6, "#D5E2D1");
    bg.addColorStop(1, "#C3D4BE");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = "rgba(13, 79, 9, 0.06)";
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(w * (0.76 + i * 0.05), h * (0.12 + i * 0.06));
      ctx.rotate(-0.45 + i * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.18, h * 0.036, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    const floor = ctx.createLinearGradient(0, horizonY, 0, h);
    floor.addColorStop(0, "#EBF1E8");
    floor.addColorStop(1, "#CFDCCC");
    ctx.fillStyle = floor;
    ctx.fillRect(0, horizonY, w, h - horizonY);
    return horizonY + h * 0.04;
  }

  if (scene === "terrazzo") {
    ctx.fillStyle = "#F4F1EC";
    ctx.fillRect(0, 0, w, horizonY);
    ctx.fillStyle = "#EAE5DC";
    ctx.fillRect(0, horizonY, w, h - horizonY);

    const chipColors = ["#C9B8A3", "#8E9B87", "#D4A373", "#59605A", "#FFFFFF"];
    for (let i = 0; i < 110; i++) {
      const rx = ((i * 197 + 43) % 1000) / 1000;
      const ry = ((i * 311 + 19) % 1000) / 1000;
      const cx = rx * w;
      const cy = horizonY + 8 + ry * (h - horizonY - 12);
      const sz = 4 + (i % 9);
      ctx.fillStyle = chipColors[i % chipColors.length];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + sz * 1.4, cy + sz * 0.3);
      ctx.lineTo(cx + sz * 0.8, cy + sz * 1.2);
      ctx.lineTo(cx - sz * 0.4, cy + sz * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    return horizonY + h * 0.04;
  }

  if (scene === "pastel-cream") {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.4, w * 0.08, w * 0.5, h * 0.5, w * 0.85);
    grad.addColorStop(0, "#FFF7EC");
    grad.addColorStop(0.65, "#F9E7D2");
    grad.addColorStop(1, "#EED4B7");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(0, horizonY, w, h - horizonY);
    return horizonY + h * 0.04;
  }

  // dark-luxury
  const darkGrad = ctx.createRadialGradient(
    w * 0.5,
    h * 0.36,
    w * 0.05,
    w * 0.5,
    h * 0.5,
    w * 0.8
  );
  darkGrad.addColorStop(0, "#313631");
  darkGrad.addColorStop(0.55, "#191C19");
  darkGrad.addColorStop(1, "#0E100E");
  ctx.fillStyle = darkGrad;
  ctx.fillRect(0, 0, w, h);

  const darkFloor = ctx.createLinearGradient(0, horizonY, 0, h);
  darkFloor.addColorStop(0, "#232723");
  darkFloor.addColorStop(1, "#0C0E0C");
  ctx.fillStyle = darkFloor;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  drawStudioPlinth(ctx, w, h, horizonY, "#2F342F", "#1E221E", "#121512");
  return horizonY + h * 0.05;
}

function drawStudioPlinth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  topFill: string,
  frontLight: string,
  frontDark: string
): void {
  const pw = w * 0.54;
  const ph = h * 0.11;
  const cx = w * 0.5;
  const topY = horizonY + h * 0.03;

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.filter = "blur(18px)";
  ctx.beginPath();
  ctx.ellipse(cx, topY + ph + 8, pw * 0.52, ph * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const sideGrad = ctx.createLinearGradient(cx - pw / 2, topY, cx + pw / 2, topY);
  sideGrad.addColorStop(0, frontDark);
  sideGrad.addColorStop(0.32, frontLight);
  sideGrad.addColorStop(1, frontDark);
  ctx.fillStyle = sideGrad;
  ctx.beginPath();
  ctx.ellipse(cx, topY + ph, pw / 2, ph * 0.26, 0, 0, Math.PI);
  ctx.lineTo(cx - pw / 2, topY);
  ctx.lineTo(cx + pw / 2, topY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = topFill;
  ctx.beginPath();
  ctx.ellipse(cx, topY, pw / 2, ph * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
}

function createOutlinedSubject(
  subject: HTMLCanvasElement,
  outlineWidth: number,
  outlineColor: string
): HTMLCanvasElement {
  if (outlineWidth <= 0) return subject;
  const pad = Math.ceil(outlineWidth * 1.5);
  const c = document.createElement("canvas");
  c.width = subject.width + pad * 2;
  c.height = subject.height + pad * 2;
  const ctx = c.getContext("2d");
  if (!ctx) return subject;

  const sil = document.createElement("canvas");
  sil.width = subject.width;
  sil.height = subject.height;
  const sCtx = sil.getContext("2d");
  if (sCtx) {
    sCtx.drawImage(subject, 0, 0);
    sCtx.globalCompositeOperation = "source-in";
    sCtx.fillStyle = outlineColor;
    sCtx.fillRect(0, 0, sil.width, sil.height);
  }

  const steps = 24;
  for (let i = 0; i < steps; i++) {
    const ang = (i / steps) * Math.PI * 2;
    ctx.drawImage(
      sil,
      pad + Math.cos(ang) * outlineWidth,
      pad + Math.sin(ang) * outlineWidth
    );
  }
  ctx.drawImage(subject, pad, pad);
  return c;
}

function drawTemplateChrome(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scaleFactor: number,
  cfg: ProductPhotoConfig,
  isDarkScene: boolean
): void {
  const s = scaleFactor;
  if (cfg.template === "shopee-mall") {
    // Crisp Shopee Mall / Official Store top & bottom commercial frame
    const topH = Math.round(88 * s);
    const botH = Math.round(138 * s);
    ctx.save();
    ctx.fillStyle = "#D0011B";
    ctx.fillRect(0, 0, w, topH);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${Math.round(32 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText("GIAN HÀNG CHÍNH HÃNG", Math.round(36 * s), Math.round(55 * s));

    // Freeship tag on top right
    ctx.fillStyle = "#00BFA5";
    ctx.beginPath();
    ctx.roundRect(w - Math.round(290 * s), Math.round(18 * s), Math.round(256 * s), Math.round(52 * s), Math.round(10 * s));
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${Math.round(24 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("FREESHIP XTRA", w - Math.round(162 * s), Math.round(52 * s));

    // Bottom price ribbon
    ctx.fillStyle = "#D0011B";
    ctx.fillRect(0, h - botH, w, botH);
    ctx.fillStyle = "#FFF0D6";
    ctx.font = `700 ${Math.round(24 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText((cfg.productTitle || "Sản phẩm chính hãng").slice(0, 32), Math.round(36 * s), h - Math.round(86 * s));

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${Math.round(50 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(cfg.priceText || "49.000đ", Math.round(36 * s), h - Math.round(26 * s));

    if (cfg.originalPriceText.trim()) {
      const pw = ctx.measureText(cfg.priceText || "49.000đ").width;
      const ox = Math.round(56 * s) + pw;
      const oy = h - Math.round(34 * s);
      ctx.fillStyle = "rgba(255,255,255,0.68)";
      ctx.font = `600 ${Math.round(28 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(cfg.originalPriceText, ox, oy);
      const ow = ctx.measureText(cfg.originalPriceText).width;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = Math.max(2, 3 * s);
      ctx.beginPath();
      ctx.moveTo(ox, oy - Math.round(9 * s));
      ctx.lineTo(ox + ow, oy - Math.round(9 * s));
      ctx.stroke();
    }

    // Outer thin border
    ctx.strokeStyle = "#D0011B";
    ctx.lineWidth = Math.round(16 * s);
    ctx.strokeRect(0, 0, w, h);
    ctx.restore();
    return;
  }

  if (cfg.template === "flash-sale") {
    const botH = Math.round(168 * s);
    ctx.save();
    // Diagonal top-right Flash Sale ribbon
    const ribbonGrad = ctx.createLinearGradient(0, 0, w, 0);
    ribbonGrad.addColorStop(0, "#E63900");
    ribbonGrad.addColorStop(1, "#FF7A00");
    ctx.fillStyle = ribbonGrad;
    ctx.fillRect(0, 0, w, Math.round(84 * s));

    ctx.fillStyle = "#FFE64D";
    ctx.font = `900 ${Math.round(36 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText("FLASH SALE", Math.round(36 * s), Math.round(54 * s));

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(24 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "right";
    ctx.fillText(
      (cfg.promoTag || "ƯU ĐÃI CÓ HẠN").toUpperCase().slice(0, 22),
      w - Math.round(36 * s),
      Math.round(51 * s)
    );

    // Bottom dark-orange promo bar
    const botGrad = ctx.createLinearGradient(0, h - botH, w, h);
    botGrad.addColorStop(0, "#1C1410");
    botGrad.addColorStop(1, "#3A1708");
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, h - botH, w, botH);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(30 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText((cfg.productTitle || "Ưu đãi đặc biệt").slice(0, 32), Math.round(38 * s), h - Math.round(112 * s));

    ctx.fillStyle = "#FFE64D";
    ctx.font = `900 ${Math.round(56 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(cfg.priceText || "49.000đ", Math.round(38 * s), h - Math.round(40 * s));

    if (cfg.originalPriceText.trim()) {
      const pw = ctx.measureText(cfg.priceText || "49.000đ").width;
      const ox = Math.round(62 * s) + pw;
      const oy = h - Math.round(48 * s);
      ctx.fillStyle = "rgba(255,255,255,0.58)";
      ctx.font = `600 ${Math.round(30 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(cfg.originalPriceText, ox, oy);
      const ow = ctx.measureText(cfg.originalPriceText).width;
      ctx.strokeStyle = "#FF6B35";
      ctx.lineWidth = Math.max(2, 3.5 * s);
      ctx.beginPath();
      ctx.moveTo(ox, oy - Math.round(10 * s));
      ctx.lineTo(ox + ow, oy - Math.round(10 * s));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (cfg.template === "grabfood-menu") {
    ctx.save();
    // Clean bottom F&B menu card
    const cardH = Math.round(186 * s);
    const pad = Math.round(32 * s);
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath();
    ctx.roundRect(pad, h - cardH - pad, w - pad * 2, cardH, Math.round(24 * s));
    ctx.fill();

    ctx.fillStyle = cfg.accentColor || "#0D4F09";
    ctx.font = `800 ${Math.round(22 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(
      (cfg.promoTag || "MÓN BÁN CHẠY").toUpperCase(),
      pad + Math.round(28 * s),
      h - cardH - pad + Math.round(44 * s)
    );

    ctx.fillStyle = "#141714";
    ctx.font = `800 ${Math.round(38 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      (cfg.productTitle || "Cold Brew Kem Muối").slice(0, 28),
      pad + Math.round(28 * s),
      h - cardH - pad + Math.round(96 * s)
    );

    ctx.fillStyle = "#5E665E";
    ctx.font = `500 ${Math.round(22 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      (cfg.subtitleText || "Pha mới mỗi ngày").slice(0, 44),
      pad + Math.round(28 * s),
      h - cardH - pad + Math.round(142 * s)
    );

    // Price box on right of menu card
    ctx.fillStyle = cfg.accentColor || "#0D4F09";
    ctx.beginPath();
    ctx.roundRect(
      w - pad - Math.round(240 * s),
      h - cardH - pad + Math.round(48 * s),
      Math.round(212 * s),
      Math.round(88 * s),
      Math.round(16 * s)
    );
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${Math.round(36 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(
      cfg.priceText || "49.000đ",
      w - pad - Math.round(134 * s),
      h - cardH - pad + Math.round(105 * s)
    );
    ctx.restore();
    return;
  }

  // studio-clean default merchandising overlays
  if (cfg.showPriceTag && (cfg.priceText.trim() || cfg.promoTag.trim())) {
    const padX = Math.round(44 * s);
    const cardW = Math.round(290 * s);
    const cardH = Math.round(112 * s);
    const cardX = w - padX - cardW;
    const cardY =
      cfg.logoCorner === "top-right" && cfg.showBrandLogo
        ? Math.round(h - padX - cardH)
        : Math.round(padX);

    ctx.save();
    ctx.fillStyle = cfg.accentColor || "#0D4F09";
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, Math.round(18 * s));
    ctx.fill();

    if (cfg.promoTag.trim()) {
      ctx.fillStyle = "rgba(255,255,255,0.84)";
      ctx.font = `700 ${Math.round(18 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(
        cfg.promoTag.trim().toUpperCase().slice(0, 18),
        cardX + Math.round(22 * s),
        cardY + Math.round(36 * s)
      );
    }

    if (cfg.priceText.trim()) {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 ${Math.round(40 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(
        cfg.priceText.trim().slice(0, 14),
        cardX + Math.round(22 * s),
        cardY + Math.round(86 * s)
      );
    }
    ctx.restore();
  }

  if (cfg.productTitle.trim() && cfg.scene !== "transparent") {
    const margin = Math.round(44 * s);
    ctx.save();
    ctx.fillStyle = isDarkScene ? "#F5F7F4" : "#141714";
    ctx.font = `700 ${Math.round(34 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(cfg.productTitle.trim().slice(0, 34), margin, h - margin);
    ctx.restore();
  }
}

export interface ProductRenderExtras {
  originalPhoto?: HTMLImageElement | HTMLCanvasElement | null;
  batchCutouts?: HTMLCanvasElement[];
}

export function renderProductPhotoCanvas(
  ctx: CanvasRenderingContext2D,
  cutout: HTMLCanvasElement,
  logo: SegmentedLogo | null,
  cfg: ProductPhotoConfig,
  outW?: number,
  outH?: number,
  extras?: ProductRenderExtras
): void {
  const dim = PRODUCT_RATIOS[cfg.ratio];
  const w = outW ?? dim.w;
  const h = outH ?? dim.h;
  const scaleFactor = w / dim.w;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // SPECIAL TEMPLATE 1: COMPARE SPLIT (Before/After OR 2 products side-by-side)
  if (cfg.template === "compare-split") {
    const halfW = Math.floor(w / 2);
    // Left side: original photo (or studio product #1)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, halfW, h);
    ctx.clip();
    if (extras?.originalPhoto) {
      drawCoverImage(ctx, extras.originalPhoto, 0, 0, halfW, h);
    } else {
      ctx.fillStyle = "#EFECE6";
      ctx.fillRect(0, 0, halfW, h);
      const fitL = Math.min((halfW * 0.78) / Math.max(1, cutout.width), (h * 0.65) / Math.max(1, cutout.height));
      const dw = cutout.width * fitL;
      const dh = cutout.height * fitL;
      ctx.drawImage(cutout, (halfW - dw) / 2, (h - dh) / 2, dw, dh);
    }
    ctx.restore();

    // Right side: Studio rendered product (or product #2 if available)
    const rightCutout =
      extras?.batchCutouts && extras.batchCutouts.length >= 2
        ? extras.batchCutouts[1]
        : cutout;
    ctx.save();
    ctx.beginPath();
    ctx.rect(halfW, 0, w - halfW, h);
    ctx.clip();
    drawStudioBackdrop(ctx, w, h, cfg, extras?.originalPhoto);
    const fitR = Math.min(((w - halfW) * 0.78) / Math.max(1, rightCutout.width), (h * 0.68) / Math.max(1, rightCutout.height));
    const rdw = rightCutout.width * fitR;
    const rdh = rightCutout.height * fitR;
    const rcx = halfW + (w - halfW) * 0.5;
    const rBaseY = h * 0.76;
    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 8, 0.34)";
    ctx.filter = `blur(${Math.round(12 * scaleFactor)}px)`;
    ctx.beginPath();
    ctx.ellipse(rcx, rBaseY - 2, rdw * 0.36, Math.max(6, rdh * 0.036), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.drawImage(rightCutout, rcx - rdw / 2, rBaseY - rdh, rdw, rdh);
    ctx.restore();

    // Center divider & labels
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(halfW - Math.max(2, Math.round(3 * scaleFactor)), 0, Math.max(4, Math.round(6 * scaleFactor)), h);

    const pillH = Math.round(48 * scaleFactor);
    ctx.fillStyle = "rgba(20,23,20,0.82)";
    ctx.beginPath();
    ctx.roundRect(Math.round(28 * scaleFactor), Math.round(28 * scaleFactor), Math.round(190 * scaleFactor), pillH, Math.round(10 * scaleFactor));
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `700 ${Math.round(22 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(
      extras?.batchCutouts && extras.batchCutouts.length >= 2 ? "MẪU 01" : "ẢNH GỐC",
      Math.round(123 * scaleFactor),
      Math.round(60 * scaleFactor)
    );

    ctx.fillStyle = cfg.accentColor || "#0D4F09";
    ctx.beginPath();
    ctx.roundRect(halfW + Math.round(28 * scaleFactor), Math.round(28 * scaleFactor), Math.round(210 * scaleFactor), pillH, Math.round(10 * scaleFactor));
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(
      extras?.batchCutouts && extras.batchCutouts.length >= 2 ? "MẪU 02" : "STUDIO PRO",
      halfW + Math.round(133 * scaleFactor),
      Math.round(60 * scaleFactor)
    );

    ctx.restore();
    return;
  }

  // SPECIAL TEMPLATE 2: COLLAGE GRID (2-4 products combo layout)
  if (cfg.template === "collage-grid") {
    drawStudioBackdrop(ctx, w, h, cfg, extras?.originalPhoto);
    const items =
      extras?.batchCutouts && extras.batchCutouts.length >= 2
        ? extras.batchCutouts.slice(0, 4)
        : [cutout, cutout, cutout, cutout];
    const pad = Math.round(40 * scaleFactor);
    const headerH = Math.round(118 * scaleFactor);
    const gap = Math.round(24 * scaleFactor);
    const cols = 2;
    const rows = items.length <= 2 ? 1 : 2;
    const cellW = (w - pad * 2 - gap * (cols - 1)) / cols;
    const cellH = (h - headerH - pad * 2 - gap * (rows - 1)) / rows;

    // Header bar
    ctx.fillStyle = cfg.accentColor || "#0D4F09";
    ctx.fillRect(0, 0, w, headerH);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${Math.round(38 * scaleFactor)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.fillText(
      (cfg.productTitle || "COMBO BÁN CHẠY").toUpperCase().slice(0, 26),
      pad,
      Math.round(72 * scaleFactor)
    );
    if (cfg.priceText.trim()) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#FFE64D";
      ctx.fillText(cfg.priceText, w - pad, Math.round(72 * scaleFactor));
    }

    items.forEach((itemCanvas, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = pad + col * (cellW + gap);
      const cy = headerH + pad + row * (cellH + gap);

      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.beginPath();
      ctx.roundRect(cx, cy, cellW, cellH, Math.round(20 * scaleFactor));
      ctx.fill();

      const fit = Math.min(
        (cellW * 0.78) / Math.max(1, itemCanvas.width),
        (cellH * 0.78) / Math.max(1, itemCanvas.height)
      );
      const dw = itemCanvas.width * fit;
      const dh = itemCanvas.height * fit;
      ctx.drawImage(itemCanvas, cx + (cellW - dw) / 2, cy + (cellH - dh) / 2, dw, dh);
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  // STANDARD STUDIO + MARKETPLACE FRAMES
  const surfaceY = drawStudioBackdrop(ctx, w, h, cfg, extras?.originalPhoto);
  const sceneMeta = PRODUCT_SCENES.find((s) => s.id === cfg.scene) ?? PRODUCT_SCENES[0];

  // Free Smart Frame Expand scales down subject cleanly inside expanded studio margins
  const expandFactor = 1 - (cfg.frameExpandPct / 100) * 0.48;
  const maxSubW = w * 0.72 * cfg.subjectScale * expandFactor;
  const maxSubH = h * 0.74 * cfg.subjectScale * expandFactor;
  const fit = Math.min(maxSubW / Math.max(1, cutout.width), maxSubH / Math.max(1, cutout.height));
  const dw = cutout.width * fit;
  const dh = cutout.height * fit;

  const cx = w * 0.5 + cfg.offsetX * w;
  const baseY = surfaceY + cfg.offsetY * h;
  const dx = cx - dw / 2;
  const dy = baseY - dh;

  if (cfg.scene !== "transparent" && cfg.tableReflection > 0) {
    ctx.save();
    ctx.globalAlpha = (cfg.tableReflection / 100) * 0.35;
    ctx.translate(cx, baseY + dh * 0.02);
    ctx.scale(1, -0.38);
    ctx.drawImage(cutout, -dw / 2, 0, dw, dh);
    ctx.restore();
  }

  if (cfg.scene !== "transparent") {
    if (cfg.castShadow > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(12, 16, 12, ${(cfg.castShadow / 100) * 0.24})`;
      ctx.filter = `blur(${Math.round(26 * scaleFactor)}px)`;
      ctx.beginPath();
      ctx.ellipse(
        cx + dw * 0.14,
        baseY + dh * 0.01,
        dw * 0.48,
        Math.max(8, dh * 0.065),
        0.04,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    if (cfg.contactShadow > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(8, 12, 8, ${(cfg.contactShadow / 100) * 0.44})`;
      ctx.filter = `blur(${Math.round(10 * scaleFactor)}px)`;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 2, dw * 0.34, Math.max(6, dh * 0.032), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const subjectWithOutline = createOutlinedSubject(
    cutout,
    cfg.outlineWidth * (cutout.width / Math.max(1, dw)),
    cfg.outlineColor
  );
  const padRatioX = (subjectWithOutline.width - cutout.width) * fit * 0.5;
  const padRatioY = (subjectWithOutline.height - cutout.height) * fit * 0.5;
  ctx.drawImage(
    subjectWithOutline,
    dx - padRatioX,
    dy - padRatioY,
    dw + padRatioX * 2,
    dh + padRatioY * 2
  );

  // Synced Active Brand Logo Watermark
  if (cfg.showBrandLogo && logo) {
    const tinted = getTintedCanvas(
      logo.fullCanvas,
      logo.fullTintedCache,
      sceneMeta.isDark ? "#F5F7F4" : null
    );
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const maxLw = w * 0.17;
    const maxLh = h * 0.095;
    const lFit = Math.min(maxLw / Math.max(1, bw), maxLh / Math.max(1, bh));
    const lw = bw * lFit;
    const lh = bh * lFit;
    const topMargin =
      cfg.template === "shopee-mall" || cfg.template === "flash-sale"
        ? Math.round(108 * scaleFactor)
        : Math.round(44 * scaleFactor);
    const sideMargin = Math.round(44 * scaleFactor);
    const lx = cfg.logoCorner === "top-left" ? sideMargin : w - sideMargin - lw;
    const ly =
      cfg.logoCorner === "bottom-right"
        ? h - Math.round(196 * scaleFactor) - lh
        : topMargin;
    ctx.drawImage(tinted, bx, by, bw, bh, lx, ly, lw, lh);
  }

  drawTemplateChrome(ctx, w, h, scaleFactor, cfg, sceneMeta.isDark);
  ctx.restore();
}

export async function exportProductPhotoPng(
  cutout: HTMLCanvasElement,
  logo: SegmentedLogo | null,
  cfg: ProductPhotoConfig,
  extras?: ProductRenderExtras
): Promise<void> {
  const dim = PRODUCT_RATIOS[cfg.ratio];
  const c = document.createElement("canvas");
  c.width = dim.w;
  c.height = dim.h;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  renderProductPhotoCanvas(ctx, cutout, logo, cfg, dim.w, dim.h, extras);
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
  if (blob) {
    const ratioSlug = cfg.ratio.replace(":", "x");
    downloadBlobFile(blob, `product-${cfg.template}-${ratioSlug}.png`);
  }
}

export async function exportAllMarketplaceZip(
  cutout: HTMLCanvasElement,
  logo: SegmentedLogo | null,
  cfg: ProductPhotoConfig,
  extras?: ProductRenderExtras
): Promise<void> {
  const zip = new JSZip();
  const ratios: ProductRatioId[] = ["1:1", "4:5", "9:16", "16:9"];
  for (const r of ratios) {
    const dim = PRODUCT_RATIOS[r];
    const c = document.createElement("canvas");
    c.width = dim.w;
    c.height = dim.h;
    const ctx = c.getContext("2d");
    if (!ctx) continue;
    renderProductPhotoCanvas(ctx, cutout, logo, { ...cfg, ratio: r }, dim.w, dim.h, extras);
    const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
    if (blob) {
      zip.file(`product-${r.replace(":", "x")}-${dim.w}x${dim.h}.png`, blob);
    }
  }
  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, "product-marketplace-pack.zip");
}

/**
 * Photoroom Batch Mode: Apply active scene, cutout, shadows, template & logo to ALL uploaded products at once!
 */
export async function exportPhotoroomBatchZip(
  items: Array<{
    name: string;
    original: HTMLCanvasElement;
    cutout: HTMLCanvasElement;
  }>,
  logo: SegmentedLogo | null,
  cfg: ProductPhotoConfig,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  const dim = PRODUCT_RATIOS[cfg.ratio];
  const allCutouts = items.map((it) => it.cutout);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const c = document.createElement("canvas");
    c.width = dim.w;
    c.height = dim.h;
    const ctx = c.getContext("2d");
    if (ctx) {
      renderProductPhotoCanvas(ctx, item.cutout, logo, cfg, dim.w, dim.h, {
        originalPhoto: item.original,
        batchCutouts: allCutouts,
      });
      const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
      if (blob) {
        const clean =
          item.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") ||
          `product-${i + 1}`;
        zip.file(`${String(i + 1).padStart(2, "0")}-${clean}.png`, blob);
      }
    }
    onProgress?.(i + 1, items.length);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `photoroom-batch-${items.length}-products.zip`);
}
