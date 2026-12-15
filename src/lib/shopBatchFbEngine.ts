import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "./logoImageLabEngine";

/* ============================================================================
 * SHARED DEMO PRODUCT PHOTO GENERATOR (100% OFFLINE / ZERO PAID API)
 * ============================================================================ */

export interface ShopPhotoEntry {
  id: string;
  name: string;
  source: HTMLImageElement | HTMLCanvasElement;
  width: number;
  height: number;
  thumbUrl: string;
}

export function createDemoProductCanvas(
  kind: "coffee" | "matcha" | "croissant" | "tote"
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 960;
  c.height = 960;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const palettes = {
    coffee: { bg1: "#EFE5D8", bg2: "#D8C1A5", cup: "#3B2314", foam: "#F7EDE0", rim: "#C89B65", label: "SALTED COFFEE" },
    matcha: { bg1: "#EBF4E7", bg2: "#C7DFC0", cup: "#4D8B3A", foam: "#F5FAF1", rim: "#8EC07C", label: "UJI MATCHA" },
    croissant: { bg1: "#FBF1E3", bg2: "#E7CFAF", cup: "#C47D33", foam: "#E6A95C", rim: "#9E5B1E", label: "FRESH BAKERY" },
    tote: { bg1: "#F0F2EF", bg2: "#D7DFD5", cup: "#1E261E", foam: "#ECEFE9", rim: "#0D4F09", label: "ROAR EDITION" },
  }[kind];

  const grad = ctx.createLinearGradient(0, 0, 960, 960);
  grad.addColorStop(0, palettes.bg1);
  grad.addColorStop(1, palettes.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 960);

  // Tabletop surface
  ctx.fillStyle = "rgba(30,24,18,0.08)";
  ctx.fillRect(0, 660, 960, 300);

  // Contact shadow
  const sh = ctx.createRadialGradient(480, 742, 30, 480, 742, 230);
  sh.addColorStop(0, "rgba(20,16,12,0.34)");
  sh.addColorStop(1, "rgba(20,16,12,0)");
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(480, 742, 225, 48, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kind === "coffee" || kind === "matcha") {
    // Tapered iced drink cup
    ctx.fillStyle = palettes.cup;
    ctx.beginPath();
    ctx.moveTo(315, 310);
    ctx.lineTo(645, 310);
    ctx.lineTo(590, 730);
    ctx.lineTo(370, 730);
    ctx.closePath();
    ctx.fill();

    // Creamy foam layer
    ctx.fillStyle = palettes.foam;
    ctx.beginPath();
    ctx.moveTo(315, 310);
    ctx.lineTo(645, 310);
    ctx.lineTo(632, 412);
    ctx.lineTo(328, 412);
    ctx.closePath();
    ctx.fill();

    // Dome lid & straw
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(480, 310, 162, Math.PI, 0);
    ctx.stroke();

    ctx.fillStyle = "#0D4F09";
    ctx.save();
    ctx.translate(525, 110);
    ctx.rotate(0.14);
    ctx.fillRect(-10, 0, 20, 220);
    ctx.restore();

    // Cup sleeve
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(354, 468, 252, 136, 18);
    ctx.fill();
    ctx.fillStyle = palettes.rim;
    ctx.font = '800 28px "Outfit", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(palettes.label, 480, 536);
  } else if (kind === "croissant") {
    // Ceramic plate
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(480, 680, 290, 96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#E5DDD0";
    ctx.lineWidth = 8;
    ctx.stroke();

    // Golden croissant body
    const cg = ctx.createLinearGradient(300, 420, 660, 680);
    cg.addColorStop(0, palettes.foam);
    cg.addColorStop(0.55, palettes.cup);
    cg.addColorStop(1, palettes.rim);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(480, 575, 220, 118, -0.08, 0, Math.PI * 2);
    ctx.fill();

    // Flaky ridges
    ctx.strokeStyle = "rgba(255,244,225,0.45)";
    ctx.lineWidth = 10;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(480 + i * 56, 575, 84 - Math.abs(i) * 14, -0.9, 0.9);
      ctx.stroke();
    }
  } else {
    // Minimal cotton canvas tote bag
    ctx.strokeStyle = "#1E261E";
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(480, 310, 92, Math.PI, 0);
    ctx.stroke();

    ctx.fillStyle = "#FAF9F5";
    ctx.beginPath();
    ctx.roundRect(300, 310, 360, 420, 22);
    ctx.fill();
    ctx.strokeStyle = "#D0D7CE";
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = "#0D4F09";
    ctx.beginPath();
    ctx.roundRect(365, 445, 230, 140, 16);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '800 30px "Outfit", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(palettes.label, 480, 515);
  }

  return c;
}

export function createStarterShopPhotos(): ShopPhotoEntry[] {
  const specs: Array<{ kind: "coffee" | "matcha" | "croissant" | "tote"; name: string }> = [
    { kind: "coffee", name: "ca-phe-muoi.png" },
    { kind: "matcha", name: "matcha-latte.png" },
    { kind: "croissant", name: "banh-sung-bo.png" },
    { kind: "tote", name: "tui-tote-roar.png" },
  ];
  return specs.map((sp, idx) => {
    const c = createDemoProductCanvas(sp.kind);
    return {
      id: `demo-${idx}`,
      name: sp.name,
      source: c,
      width: c.width,
      height: c.height,
      thumbUrl: c.toDataURL("image/jpeg", 0.72),
    };
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  src: HTMLImageElement | HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  if (!sw || !sh) return;
  const srcRatio = sw / sh;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let cropW = sw;
  let cropH = sh;
  if (srcRatio > dstRatio) {
    cropW = sh * dstRatio;
    sx = (sw - cropW) / 2;
  } else {
    cropH = sw / dstRatio;
    sy = (sh - cropH) / 2;
  }
  ctx.drawImage(src, sx, sy, cropW, cropH, dx, dy, dw, dh);
}

/* ============================================================================
 * 1. ĐÓNG KHUNG SÀN TMĐT HÀNG LOẠT (SHOPEE / TIKTOK SHOP / GRABFOOD -> ZIP)
 * ============================================================================ */

export type MarketFrameTemplateId =
  | "shopee-sale"
  | "tiktok-neon"
  | "grabfood-green"
  | "double-day"
  | "luxury-minimal";

export interface MarketFrameConfig {
  template: MarketFrameTemplateId;
  brandName: string;
  topBadge: string;
  campaignBanner: string;
  salePrice: string;
  originalPrice: string;
  discountTag: string;
  showLogo: boolean;
}

export const MARKET_FRAME_TEMPLATES: Array<{
  id: MarketFrameTemplateId;
  label: string;
  ratio: "1:1" | "4:3";
  primary: string;
  secondary: string;
  accentText: string;
}> = [
  {
    id: "shopee-sale",
    label: "Shopee Sale Đỏ-Cam (1:1)",
    ratio: "1:1",
    primary: "#EE4D2D",
    secondary: "#FFCB05",
    accentText: "#FFFFFF",
  },
  {
    id: "tiktok-neon",
    label: "TikTok Shop Tối Neon (1:1)",
    ratio: "1:1",
    primary: "#121318",
    secondary: "#FE2C55",
    accentText: "#25F4EE",
  },
  {
    id: "grabfood-green",
    label: "GrabFood / ShopeeFood (4:3)",
    ratio: "4:3",
    primary: "#00B14F",
    secondary: "#FFEC40",
    accentText: "#FFFFFF",
  },
  {
    id: "double-day",
    label: "Siêu Sale 9.9 / 11.11 (1:1)",
    ratio: "1:1",
    primary: "#B91C1C",
    secondary: "#F59E0B",
    accentText: "#FFFFFF",
  },
  {
    id: "luxury-minimal",
    label: "Tối giản Cao cấp (1:1)",
    ratio: "1:1",
    primary: "#0D4F09",
    secondary: "#F3EFE6",
    accentText: "#FFFFFF",
  },
];

export function renderShopFramedCanvas(
  src: HTMLImageElement | HTMLCanvasElement,
  cfg: MarketFrameConfig,
  logo: SegmentedLogo | null
): HTMLCanvasElement {
  const tpl =
    MARKET_FRAME_TEMPLATES.find((t) => t.id === cfg.template) ?? MARKET_FRAME_TEMPLATES[0];
  const w = tpl.ratio === "4:3" ? 1200 : 1080;
  const h = tpl.ratio === "4:3" ? 900 : 1080;

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Draw base product photo full-bleed
  drawCoverImage(ctx, src, 0, 0, w, h);

  // Outer marketplace border
  const borderW = cfg.template === "luxury-minimal" ? 26 : 30;
  ctx.strokeStyle = tpl.primary;
  ctx.lineWidth = borderW;
  ctx.strokeRect(borderW / 2, borderW / 2, w - borderW, h - borderW);

  // Top-left campaign badge
  if (cfg.topBadge.trim()) {
    const text = cfg.topBadge.trim().toUpperCase().slice(0, 22);
    ctx.font = '800 30px "Outfit", "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(text).width + 48;
    const bh = 62;
    ctx.fillStyle = tpl.primary;
    ctx.beginPath();
    ctx.roundRect(borderW, borderW, tw, bh, [0, 0, 20, 0]);
    ctx.fill();
    ctx.fillStyle = tpl.accentText;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, borderW + 22, borderW + bh / 2);
  }

  // Top-right discount burst or brand logo
  if (cfg.discountTag.trim()) {
    const tag = cfg.discountTag.trim().toUpperCase().slice(0, 10);
    const rx = w - borderW - 148;
    const ry = borderW;
    ctx.fillStyle = tpl.secondary;
    ctx.beginPath();
    ctx.roundRect(rx, ry, 148, 92, [0, 0, 0, 24]);
    ctx.fill();
    ctx.fillStyle = cfg.template === "tiktok-neon" ? "#FFFFFF" : "#141714";
    ctx.font = '900 40px "Outfit", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, rx + 74, ry + 48);
  }

  // Optional logo pill top-left below badge
  if (cfg.showLogo && logo) {
    const lx = borderW + 18;
    const ly = borderW + (cfg.topBadge.trim() ? 78 : 18);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.roundRect(lx, ly, 104, 104, 18);
    ctx.fill();
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(82 / Math.max(1, bw), 82 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, lx + (104 - dw) / 2, ly + (104 - dh) / 2, dw, dh);
  }

  // Bottom Sales Banner Bar
  const barH = 152;
  const barY = h - barH;
  ctx.fillStyle = tpl.primary;
  ctx.fillRect(0, barY, w, barH);

  // Accent divider line on top of bar
  ctx.fillStyle = tpl.secondary;
  ctx.fillRect(0, barY, w, 8);

  // Left: Brand + Campaign headline
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = tpl.secondary;
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase().slice(0, 26), 44, barY + 26);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 40px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    (cfg.campaignBanner || "FREESHIP XTRA · GIAO NHANH 2H").slice(0, 32),
    44,
    barY + 66
  );

  // Right: Price box
  if (cfg.salePrice.trim()) {
    const boxW = 300;
    const boxX = w - boxW - 36;
    const boxY = barY + 24;
    ctx.fillStyle = tpl.secondary;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, 104, 18);
    ctx.fill();

    ctx.textAlign = "center";
    ctx.fillStyle = cfg.template === "tiktok-neon" ? "#FFFFFF" : "#141714";
    ctx.font = '900 44px "JetBrains Mono", "Outfit", monospace';
    ctx.fillText(cfg.salePrice.trim().slice(0, 12), boxX + boxW / 2, boxY + 14);

    if (cfg.originalPrice.trim()) {
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.fillStyle = cfg.template === "tiktok-neon" ? "rgba(255,255,255,0.8)" : "#4A4A4A";
      const orig = cfg.originalPrice.trim().slice(0, 14);
      const oy = boxY + 66;
      ctx.fillText(orig, boxX + boxW / 2, oy);
      const ow = ctx.measureText(orig).width;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(boxX + boxW / 2 - ow / 2, oy + 12);
      ctx.lineTo(boxX + boxW / 2 + ow / 2, oy + 12);
      ctx.stroke();
    }
  }

  return c;
}

export async function exportBatchFramedZip(
  photos: ShopPhotoEntry[],
  cfg: MarketFrameConfig,
  logo: SegmentedLogo | null
): Promise<void> {
  const zip = new JSZip();
  for (let i = 0; i < photos.length; i++) {
    const p = photos[i];
    const framed = renderShopFramedCanvas(p.source, cfg, logo);
    const blob = await new Promise<Blob | null>((resolve) =>
      framed.toBlob((b) => resolve(b), "image/jpeg", 0.93)
    );
    if (blob) {
      const base = p.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
      zip.file(`${String(i + 1).padStart(2, "0")}-${base}-framed.jpg`, blob);
    }
  }
  const out = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(out, `khung-san-${cfg.template}-${photos.length}anh.zip`);
}

/* ============================================================================
 * 2. BỘ LỌC "FOODIE & SHOP GLOW" HÀNG LOẠT (1 CHẠM CHO ĐỒ ĂN & HÀNG MỚI VỀ)
 * ============================================================================ */

export type FoodiePresetId =
  | "warm-crispy"
  | "pastel-fresh"
  | "coffee-moody"
  | "fashion-bright"
  | "decast-indoor"
  | "original";

export interface FoodieGlowConfig {
  preset: FoodiePresetId;
  intensity: number; // 0..100
  dehaze: number; // 0..100
  appetiteWarmth: number; // -30..50
  crispness: number; // 0..100
}

export const FOODIE_PRESETS: Array<{
  id: FoodiePresetId;
  label: string;
  desc: string;
}> = [
  { id: "warm-crispy", label: "Đồ ăn Nóng hổi", desc: "Tăng độ mọng nước, sắc cam ấm & độ nét" },
  { id: "pastel-fresh", label: "Trà sữa & Bánh ngọt", desc: "Sáng thoáng, màu kem dịu mắt" },
  { id: "coffee-moody", label: "Cà phê Rang xay", desc: "Chiều sâu tương phản & ánh hổ phách" },
  { id: "fashion-bright", label: "Thời trang / Mỹ phẩm", desc: "Trắng trong, cân bằng da & vải chuẩn" },
  { id: "decast-indoor", label: "Khử ám đèn quán", desc: "Tự lọc ám vàng/xanh đèn tuýp trong nhà" },
  { id: "original", label: "Ảnh gốc", desc: "Không áp bộ lọc" },
];

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

export function renderFoodieEnhancedCanvas(
  src: HTMLImageElement | HTMLCanvasElement,
  cfg: FoodieGlowConfig,
  maxDim = 1400
): HTMLCanvasElement {
  const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const scale = Math.min(1, maxDim / Math.max(1, sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.drawImage(src, 0, 0, w, h);
  if (cfg.preset === "original" && cfg.dehaze === 0 && cfg.appetiteWarmth === 0 && cfg.crispness === 0) {
    return c;
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const mix = Math.max(0, Math.min(1, cfg.intensity / 100));

  // Auto gray-world gains for decast-indoor
  let avgR = 128;
  let avgG = 128;
  let avgB = 128;
  if (cfg.preset === "decast-indoor") {
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let cnt = 0;
    for (let i = 0; i < d.length; i += 16) {
      sr += d[i];
      sg += d[i + 1];
      sb += d[i + 2];
      cnt++;
    }
    if (cnt > 0) {
      avgR = Math.max(30, sr / cnt);
      avgG = Math.max(30, sg / cnt);
      avgB = Math.max(30, sb / cnt);
    }
  }
  const grayAvg = (avgR + avgG + avgB) / 3;
  const gwR = Math.min(1.3, Math.max(0.75, grayAvg / avgR));
  const gwG = Math.min(1.3, Math.max(0.75, grayAvg / avgG));
  const gwB = Math.min(1.3, Math.max(0.75, grayAvg / avgB));

  const dehazeAmt = (cfg.dehaze / 100) * 0.24;
  const warmShift = (cfg.appetiteWarmth / 100) * 32;

  for (let i = 0; i < d.length; i += 4) {
    const r0 = d[i];
    const g0 = d[i + 1];
    const b0 = d[i + 2];

    let r = r0;
    let g = g0;
    let b = b0;

    if (cfg.preset === "warm-crispy") {
      r = r * 1.09 + 6;
      g = g * 1.03 + 2;
      b = b * 0.92;
      // Boost food saturation
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * 1.24;
      g = lum + (g - lum) * 1.18;
      b = lum + (b - lum) * 1.08;
    } else if (cfg.preset === "pastel-fresh") {
      r = r * 1.06 + 14;
      g = g * 1.05 + 12;
      b = b * 1.03 + 10;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      r = lum + (r - lum) * 1.12;
      g = lum + (g - lum) * 1.1;
      b = lum + (b - lum) * 1.08;
    } else if (cfg.preset === "coffee-moody") {
      // S-curve contrast + warm amber highlight
      r = (r - 128) * 1.18 + 126 + 9;
      g = (g - 128) * 1.16 + 122 + 2;
      b = (b - 128) * 1.12 + 114 - 8;
    } else if (cfg.preset === "fashion-bright") {
      r = (r - 128) * 1.08 + 138;
      g = (g - 128) * 1.08 + 138;
      b = (b - 128) * 1.08 + 141;
    } else if (cfg.preset === "decast-indoor") {
      r = r * gwR + 4;
      g = g * gwG + 4;
      b = b * gwB + 4;
    }

    // Apply dehaze (clear haze by expanding mid-low contrast)
    if (dehazeAmt > 0) {
      const f = 1 + dehazeAmt;
      r = (r - 120) * f + 120;
      g = (g - 120) * f + 120;
      b = (b - 120) * f + 120;
    }

    // Appetite warmth slider
    r += warmShift;
    g += warmShift * 0.25;
    b -= warmShift * 0.65;

    d[i] = clamp255(r0 + (r - r0) * mix);
    d[i + 1] = clamp255(g0 + (g - g0) * mix);
    d[i + 2] = clamp255(b0 + (b - b0) * mix);
  }

  // Optional fast 3x3 unsharp crispness for food texture
  if (cfg.crispness > 5) {
    const amount = (cfg.crispness / 100) * 0.65;
    const copy = new Uint8ClampedArray(d);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const center = copy[idx + ch];
          const avg =
            (copy[idx - 4 + ch] +
              copy[idx + 4 + ch] +
              copy[idx - w * 4 + ch] +
              copy[idx + w * 4 + ch]) *
            0.25;
          d[idx + ch] = clamp255(center + (center - avg) * amount);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

export async function exportBatchFoodieZip(
  photos: ShopPhotoEntry[],
  cfg: FoodieGlowConfig
): Promise<void> {
  const zip = new JSZip();
  for (let i = 0; i < photos.length; i++) {
    const p = photos[i];
    const enhanced = renderFoodieEnhancedCanvas(p.source, cfg, 1600);
    const blob = await new Promise<Blob | null>((resolve) =>
      enhanced.toBlob((b) => resolve(b), "image/jpeg", 0.93)
    );
    if (blob) {
      const base = p.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
      zip.file(`${String(i + 1).padStart(2, "0")}-${base}-${cfg.preset}.jpg`, blob);
    }
  }
  const out = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(out, `foodie-glow-${cfg.preset}-${photos.length}anh.zip`);
}

/* ============================================================================
 * 3. BỐ CỤC ALBUM FACEBOOK 4–5 ẢNH ĐỒNG BỘ (TẢI ZIP ĐÚNG THỨ TỰ ĐĂNG BÀI)
 * ============================================================================ */

export type FbAlbumLayoutId =
  | "1-top-3-bottom"
  | "1-left-3-right"
  | "2-top-3-bottom"
  | "4-grid";

export interface FbAlbumConfig {
  layout: FbAlbumLayoutId;
  brandName: string;
  heroTitle: string;
  heroSubtitle: string;
  accentColor: string;
  tileCaptions: [string, string, string, string, string];
}

export const FB_ALBUM_LAYOUTS: Array<{
  id: FbAlbumLayoutId;
  label: string;
  count: number;
  dims: Array<{ w: number; h: number }>;
}> = [
  {
    id: "1-top-3-bottom",
    label: "1 Ngang lớn + 3 Vuông (4 ảnh)",
    count: 4,
    dims: [
      { w: 1200, h: 800 },
      { w: 1000, h: 1000 },
      { w: 1000, h: 1000 },
      { w: 1000, h: 1000 },
    ],
  },
  {
    id: "1-left-3-right",
    label: "1 Dọc lớn + 3 Vuông (4 ảnh)",
    count: 4,
    dims: [
      { w: 900, h: 1350 },
      { w: 1000, h: 1000 },
      { w: 1000, h: 1000 },
      { w: 1000, h: 1000 },
    ],
  },
  {
    id: "2-top-3-bottom",
    label: "2 Vuông lớn + 3 Ô nhỏ (5 ảnh)",
    count: 5,
    dims: [
      { w: 1080, h: 1080 },
      { w: 1080, h: 1080 },
      { w: 1000, h: 1000 },
      { w: 1000, h: 1000 },
      { w: 1000, h: 1000 },
    ],
  },
  {
    id: "4-grid",
    label: "4 Ô Vuông đồng đều (4 ảnh)",
    count: 4,
    dims: [
      { w: 1080, h: 1080 },
      { w: 1080, h: 1080 },
      { w: 1080, h: 1080 },
      { w: 1080, h: 1080 },
    ],
  },
];

export function renderFbAlbumTiles(
  photos: ShopPhotoEntry[],
  cfg: FbAlbumConfig,
  logo: SegmentedLogo | null
): HTMLCanvasElement[] {
  const layoutMeta =
    FB_ALBUM_LAYOUTS.find((l) => l.id === cfg.layout) ?? FB_ALBUM_LAYOUTS[0];
  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";
  const tiles: HTMLCanvasElement[] = [];

  for (let i = 0; i < layoutMeta.count; i++) {
    const dim = layoutMeta.dims[i];
    const c = document.createElement("canvas");
    c.width = dim.w;
    c.height = dim.h;
    const ctx = c.getContext("2d");
    if (!ctx) continue;

    const photo = photos[i % Math.max(1, photos.length)];
    if (photo) {
      drawCoverImage(ctx, photo.source, 0, 0, dim.w, dim.h);
    } else {
      ctx.fillStyle = "#E8ECE7";
      ctx.fillRect(0, 0, dim.w, dim.h);
    }

    // Consistent hairline brand border
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, dim.w - 14, dim.h - 14);

    if (i === 0) {
      // Hero Title Overlay on Photo #1
      const g = ctx.createLinearGradient(0, dim.h * 0.48, 0, dim.h);
      g.addColorStop(0, "rgba(16,20,16,0)");
      g.addColorStop(1, "rgba(16,20,16,0.82)");
      ctx.fillStyle = g;
      ctx.fillRect(0, dim.h * 0.45, dim.w, dim.h * 0.55);

      if (logo) {
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.beginPath();
        ctx.roundRect(36, 36, 92, 92, 16);
        ctx.fill();
        const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
        const fit = Math.min(72 / Math.max(1, bw), 72 / Math.max(1, bh));
        const dw = bw * fit;
        const dh = bh * fit;
        ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, 36 + (92 - dw) / 2, 36 + (92 - dh) / 2, dw, dh);
      }

      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 ${Math.round(dim.w * 0.056)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(
        (cfg.heroTitle || "BỘ SƯU TẬP MỚI NHẤT").slice(0, 32),
        44,
        dim.h - 86
      );

      ctx.fillStyle = "#E4F4E2";
      ctx.font = `600 ${Math.round(dim.w * 0.028)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(
        (cfg.heroSubtitle || `${cfg.brandName || "ROAR COFFEE"} · Ưu đãi đặc biệt hôm nay`).slice(0, 48),
        44,
        dim.h - 40
      );
    } else {
      // Price / Item caption ribbon on supporting photos
      const cap = (cfg.tileCaptions[i] || "").trim();
      if (cap) {
        ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
        const tw = Math.min(dim.w - 80, ctx.measureText(cap).width + 44);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(30, dim.h - 92, tw, 60, 14);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(cap.slice(0, 26), 52, dim.h - 62);
      }
    }

    tiles.push(c);
  }

  return tiles;
}

export async function exportFbAlbumZip(
  photos: ShopPhotoEntry[],
  cfg: FbAlbumConfig,
  logo: SegmentedLogo | null
): Promise<void> {
  const tiles = renderFbAlbumTiles(photos, cfg, logo);
  const zip = new JSZip();
  for (let i = 0; i < tiles.length; i++) {
    const blob = await new Promise<Blob | null>((resolve) =>
      tiles[i].toBlob((b) => resolve(b), "image/jpeg", 0.93)
    );
    if (blob) {
      zip.file(`fb-album-${String(i + 1).padStart(2, "0")}.jpg`, blob);
    }
  }
  const out = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(out, `album-facebook-${cfg.layout}-${tiles.length}anh.zip`);
}
