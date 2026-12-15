import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "./logoImageLabEngine";

/* ============================================================================
 * TYPES & DEFAULT CONFIGURATION
 * ============================================================================ */

export type CurveChannelId = "rgb" | "r" | "g" | "b";

export interface CurvePoint {
  x: number; // 0..255
  y: number; // 0..255
}

export type HslChannelId =
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "aqua"
  | "blue"
  | "purple"
  | "magenta";

export interface HslChannelAdjust {
  h: number; // -45..45 degrees
  s: number; // -100..100
  l: number; // -100..100
}

export interface SplitToneZone {
  hue: number; // 0..360
  amount: number; // 0..100
}

export interface CornerPoint {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
}

export interface PerspectiveQuad {
  tl: CornerPoint;
  tr: CornerPoint;
  br: CornerPoint;
  bl: CornerPoint;
}

export type PhotoshopBlendMode =
  | "source-over"
  | "multiply"
  | "screen"
  | "overlay"
  | "soft-light"
  | "hard-light"
  | "color-dodge"
  | "darken"
  | "lighten"
  | "difference";

export type StudioOverlayPresetId =
  | "none"
  | "light-leak"
  | "warm-bokeh"
  | "coffee-steam"
  | "film-grain"
  | "vintage-paper"
  | "studio-flare"
  | "custom-image";

export interface CloneStampStroke {
  id: string;
  srcX: number; // 0..1 normalized
  srcY: number; // 0..1 normalized
  radiusNorm: number; // radius relative to min(w,h), e.g. 0.045
  opacity: number; // 0.2..1
  points: Array<{ x: number; y: number }>; // normalized stroke path
}

export interface LocalMaskStroke {
  id: string;
  radiusNorm: number;
  points: Array<{ x: number; y: number }>;
}

export interface LocalAdjustmentConfig {
  enabled: boolean;
  mode: "radial" | "brush";
  centerX: number; // 0..1
  centerY: number; // 0..1
  radius: number; // 0.12..0.7
  feather: number; // 0.1..1
  exposure: number; // -50..50 inside mask
  contrast: number; // -40..50 inside mask
  warmth: number; // -40..40 inside mask
  outerDarken: number; // 0..65 darken outside mask (spotlight effect)
  strokes: LocalMaskStroke[];
}

export interface ProPhotoRecipe {
  // 1. Basic Tone & White Balance
  exposure: number; // -100..100
  contrast: number; // -100..100
  highlights: number; // -100..100
  shadows: number; // -100..100
  temperature: number; // -100..100
  tint: number; // -100..100
  vibrance: number; // -100..100
  saturation: number; // -100..100

  // 2. Tone Curves (Master + R + G + B)
  curves: Record<CurveChannelId, CurvePoint[]>;

  // 3. 8-Channel Selective HSL
  hsl: Record<HslChannelId, HslChannelAdjust>;

  // 4. 3-Zone Color Grading (Split Toning)
  grading: {
    shadows: SplitToneZone;
    midtones: SplitToneZone;
    highlights: SplitToneZone;
  };

  // 5. Detail, Clarity, Dehaze, Denoise, Unsharp Mask & B&W Channel Mixer
  clarity: number; // -50..100
  dehaze: number; // -50..100
  denoise: number; // 0..100 (edge-preserving bilateral)
  sharpenAmount: number; // 0..150
  sharpenRadius: number; // 1..4
  sharpenThreshold: number; // 0..40
  grain: number; // 0..80
  vignette: number; // 0..80
  bwEnabled: boolean;
  bwMix: { r: number; g: number; b: number }; // -50..150 each

  // 6. Geometry & 4-Corner Perspective Warp
  rotateDeg: number; // -15..15 (0.1 step)
  keystoneV: number; // -35..35
  keystoneH: number; // -35..35
  warpEnabled: boolean;
  warpQuad: PerspectiveQuad;

  // 7. Blend Mode Overlay Layer
  overlayPreset: StudioOverlayPresetId;
  overlayBlend: PhotoshopBlendMode;
  overlayOpacity: number; // 0..100

  // 8. Retouch (Clone Stamp & Local Adjustment Mask)
  cloneStrokes: CloneStampStroke[];
  localMask: LocalAdjustmentConfig;
}

export interface HistogramData {
  r: Uint32Array;
  g: Uint32Array;
  b: Uint32Array;
  luma: Uint32Array;
  maxBin: number;
  shadowClipPct: number;
  highlightClipPct: number;
}

export interface SavedProRecipeEntry {
  id: string;
  name: string;
  createdAt: number;
  recipe: ProPhotoRecipe;
}

export const HSL_CHANNELS: Array<{
  id: HslChannelId;
  label: string;
  swatch: string;
  centerHue: number;
}> = [
  { id: "red", label: "Đỏ", swatch: "#E53935", centerHue: 0 },
  { id: "orange", label: "Cam", swatch: "#FB8C00", centerHue: 30 },
  { id: "yellow", label: "Vàng", swatch: "#FDD835", centerHue: 60 },
  { id: "green", label: "Lục", swatch: "#43A047", centerHue: 120 },
  { id: "aqua", label: "Ngọc", swatch: "#00ACC1", centerHue: 180 },
  { id: "blue", label: "Lam", swatch: "#1E88E5", centerHue: 230 },
  { id: "purple", label: "Tím", swatch: "#8E24AA", centerHue: 280 },
  { id: "magenta", label: "Hồng", swatch: "#D81B60", centerHue: 325 },
];

export const BLEND_MODES: Array<{ id: PhotoshopBlendMode; label: string }> = [
  { id: "screen", label: "Screen (Bật sáng)" },
  { id: "overlay", label: "Overlay (Phủ khối)" },
  { id: "soft-light", label: "Soft Light (Mềm dịu)" },
  { id: "multiply", label: "Multiply (Nhân tối)" },
  { id: "hard-light", label: "Hard Light (Gắt)" },
  { id: "color-dodge", label: "Color Dodge (Chói nắng)" },
  { id: "lighten", label: "Lighten (Giữ sáng)" },
  { id: "darken", label: "Darken (Giữ tối)" },
  { id: "difference", label: "Difference (Nghệ thuật)" },
  { id: "source-over", label: "Normal (Thường)" },
];

export const OVERLAY_PRESETS: Array<{
  id: StudioOverlayPresetId;
  label: string;
  defaultBlend: PhotoshopBlendMode;
}> = [
  { id: "none", label: "Không dùng lớp phủ", defaultBlend: "screen" },
  { id: "light-leak", label: "Nắng chiều Light Leak", defaultBlend: "screen" },
  { id: "warm-bokeh", label: "Bokeh Vàng ấm", defaultBlend: "screen" },
  { id: "coffee-steam", label: "Khói ấm & Sương mờ", defaultBlend: "screen" },
  { id: "film-grain", label: "Hạt phim 35mm Analog", defaultBlend: "overlay" },
  { id: "vintage-paper", label: "Vân giấy mỹ thuật", defaultBlend: "multiply" },
  { id: "studio-flare", label: "Tia sáng Studio Flare", defaultBlend: "color-dodge" },
  { id: "custom-image", label: "Ảnh lớp thứ 2 tải lên", defaultBlend: "overlay" },
];

export const CURVE_PRESETS: Array<{ id: string; label: string; points: CurvePoint[] }> = [
  {
    id: "linear",
    label: "Tuyến tính",
    points: [
      { x: 0, y: 0 },
      { x: 255, y: 255 },
    ],
  },
  {
    id: "s-curve",
    label: "S-Curve Điện ảnh",
    points: [
      { x: 0, y: 0 },
      { x: 64, y: 46 },
      { x: 192, y: 212 },
      { x: 255, y: 255 },
    ],
  },
  {
    id: "matte-film",
    label: "Matte Film",
    points: [
      { x: 0, y: 24 },
      { x: 58, y: 54 },
      { x: 196, y: 204 },
      { x: 255, y: 242 },
    ],
  },
  {
    id: "high-contrast",
    label: "Tương phản mạnh",
    points: [
      { x: 0, y: 0 },
      { x: 52, y: 28 },
      { x: 128, y: 128 },
      { x: 204, y: 228 },
      { x: 255, y: 255 },
    ],
  },
  {
    id: "lift-shadows",
    label: "Cứu vùng tối",
    points: [
      { x: 0, y: 12 },
      { x: 78, y: 102 },
      { x: 190, y: 206 },
      { x: 255, y: 255 },
    ],
  },
];

export function createDefaultQuad(): PerspectiveQuad {
  return {
    tl: { x: 0, y: 0 },
    tr: { x: 1, y: 0 },
    br: { x: 1, y: 1 },
    bl: { x: 0, y: 1 },
  };
}

export function createDefaultProRecipe(): ProPhotoRecipe {
  return {
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    temperature: 0,
    tint: 0,
    vibrance: 0,
    saturation: 0,
    curves: {
      rgb: [
        { x: 0, y: 0 },
        { x: 255, y: 255 },
      ],
      r: [
        { x: 0, y: 0 },
        { x: 255, y: 255 },
      ],
      g: [
        { x: 0, y: 0 },
        { x: 255, y: 255 },
      ],
      b: [
        { x: 0, y: 0 },
        { x: 255, y: 255 },
      ],
    },
    hsl: {
      red: { h: 0, s: 0, l: 0 },
      orange: { h: 0, s: 0, l: 0 },
      yellow: { h: 0, s: 0, l: 0 },
      green: { h: 0, s: 0, l: 0 },
      aqua: { h: 0, s: 0, l: 0 },
      blue: { h: 0, s: 0, l: 0 },
      purple: { h: 0, s: 0, l: 0 },
      magenta: { h: 0, s: 0, l: 0 },
    },
    grading: {
      shadows: { hue: 215, amount: 0 },
      midtones: { hue: 35, amount: 0 },
      highlights: { hue: 42, amount: 0 },
    },
    clarity: 0,
    dehaze: 0,
    denoise: 0,
    sharpenAmount: 0,
    sharpenRadius: 1.5,
    sharpenThreshold: 4,
    grain: 0,
    vignette: 0,
    bwEnabled: false,
    bwMix: { r: 40, g: 45, b: 15 },
    rotateDeg: 0,
    keystoneV: 0,
    keystoneH: 0,
    warpEnabled: false,
    warpQuad: createDefaultQuad(),
    overlayPreset: "none",
    overlayBlend: "screen",
    overlayOpacity: 45,
    cloneStrokes: [],
    localMask: {
      enabled: false,
      mode: "radial",
      centerX: 0.5,
      centerY: 0.5,
      radius: 0.34,
      feather: 0.65,
      exposure: 18,
      contrast: 12,
      warmth: 6,
      outerDarken: 22,
      strokes: [],
    },
  };
}

export function cloneRecipe(recipe: ProPhotoRecipe): ProPhotoRecipe {
  return JSON.parse(JSON.stringify(recipe)) as ProPhotoRecipe;
}

/* ============================================================================
 * BUILT-IN PRO PRESETS (Instant Lightroom-Style Starting Looks)
 * ============================================================================ */

export const BUILTIN_PRO_LOOKS: Array<{
  id: string;
  name: string;
  patch: Partial<ProPhotoRecipe>;
}> = [
  {
    id: "look-reset",
    name: "Ảnh gốc",
    patch: {},
  },
  {
    id: "look-cafe-editorial",
    name: "Editorial Cà phê",
    patch: {
      exposure: 6,
      contrast: 14,
      highlights: -18,
      shadows: 20,
      temperature: 16,
      vibrance: 14,
      clarity: 18,
      dehaze: 8,
      curves: {
        rgb: [
          { x: 0, y: 14 },
          { x: 64, y: 54 },
          { x: 192, y: 208 },
          { x: 255, y: 248 },
        ],
        r: [
          { x: 0, y: 0 },
          { x: 255, y: 255 },
        ],
        g: [
          { x: 0, y: 0 },
          { x: 255, y: 255 },
        ],
        b: [
          { x: 0, y: 6 },
          { x: 255, y: 244 },
        ],
      },
      grading: {
        shadows: { hue: 210, amount: 16 },
        midtones: { hue: 34, amount: 10 },
        highlights: { hue: 42, amount: 18 },
      },
      vignette: 22,
    },
  },
  {
    id: "look-teal-orange",
    name: "Teal & Orange Điện ảnh",
    patch: {
      contrast: 22,
      highlights: -12,
      shadows: 14,
      clarity: 24,
      dehaze: 14,
      hsl: {
        red: { h: 8, s: 12, l: 0 },
        orange: { h: -4, s: 24, l: 6 },
        yellow: { h: -18, s: -12, l: 4 },
        green: { h: 28, s: -32, l: -8 },
        aqua: { h: 12, s: 22, l: 0 },
        blue: { h: -16, s: 26, l: -10 },
        purple: { h: 0, s: -25, l: 0 },
        magenta: { h: 0, s: -20, l: 0 },
      },
      grading: {
        shadows: { hue: 196, amount: 34 },
        midtones: { hue: 32, amount: 12 },
        highlights: { hue: 38, amount: 24 },
      },
    },
  },
  {
    id: "look-clean-commercial",
    name: "Sản phẩm Trong trẻo",
    patch: {
      exposure: 10,
      contrast: 10,
      highlights: -10,
      shadows: 24,
      vibrance: 18,
      clarity: 20,
      dehaze: 12,
      sharpenAmount: 45,
    },
  },
  {
    id: "look-leica-bw",
    name: "Leica Đen Trắng",
    patch: {
      contrast: 28,
      clarity: 32,
      dehaze: 16,
      grain: 24,
      vignette: 28,
      bwEnabled: true,
      bwMix: { r: 62, g: 38, b: -8 },
      curves: {
        rgb: [
          { x: 0, y: 8 },
          { x: 58, y: 38 },
          { x: 196, y: 220 },
          { x: 255, y: 252 },
        ],
        r: [
          { x: 0, y: 0 },
          { x: 255, y: 255 },
        ],
        g: [
          { x: 0, y: 0 },
          { x: 255, y: 255 },
        ],
        b: [
          { x: 0, y: 0 },
          { x: 255, y: 255 },
        ],
      },
    },
  },
];

/* ============================================================================
 * RICH STUDIO DEMO SAMPLE IMAGE (Vivid multi-color scene to test all 7 tools)
 * ============================================================================ */

export function createProDemoPhotoCanvas(logo: SegmentedLogo | null, brandName = "ROAR COFFEE"): HTMLCanvasElement {
  const w = 1280;
  const h = 900;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Warm sunlit cafe interior background
  const wallGrad = ctx.createLinearGradient(0, 0, w, h * 0.72);
  wallGrad.addColorStop(0, "#23362B");
  wallGrad.addColorStop(0.45, "#334E3C");
  wallGrad.addColorStop(1, "#1D2824");
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Window sky light (cool blue/cyan accents for testing Blue/Aqua HSL)
  const winGrad = ctx.createLinearGradient(70, 50, 440, 480);
  winGrad.addColorStop(0, "#7EC8E3");
  winGrad.addColorStop(0.55, "#BBE4F2");
  winGrad.addColorStop(1, "#F6DFB7");
  ctx.fillStyle = winGrad;
  ctx.fillRect(72, 58, 340, 420);
  ctx.strokeStyle = "#1E2A22";
  ctx.lineWidth = 14;
  ctx.strokeRect(72, 58, 340, 420);
  ctx.beginPath();
  ctx.moveTo(242, 58);
  ctx.lineTo(242, 478);
  ctx.moveTo(72, 268);
  ctx.lineTo(412, 268);
  ctx.stroke();

  // Warm oak tabletop
  const woodGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
  woodGrad.addColorStop(0, "#9E6A40");
  woodGrad.addColorStop(0.45, "#7F4F2B");
  woodGrad.addColorStop(1, "#4E2E17");
  ctx.fillStyle = woodGrad;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);

  // Subtle wood grain lines
  ctx.strokeStyle = "rgba(38,18,6,0.16)";
  ctx.lineWidth = 2;
  for (let y = h * 0.65; y < h; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + 6, w * 0.66, y - 5, w, y + 3);
    ctx.stroke();
  }

  // Sunbeam diagonal
  const beam = ctx.createLinearGradient(220, 100, 960, 820);
  beam.addColorStop(0, "rgba(255,244,214,0.28)");
  beam.addColorStop(0.6, "rgba(255,232,185,0.10)");
  beam.addColorStop(1, "rgba(255,232,185,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(140, 60);
  ctx.lineTo(420, 60);
  ctx.lineTo(1140, 900);
  ctx.lineTo(540, 900);
  ctx.closePath();
  ctx.fill();

  // Lush botanical leaves (Green HSL test)
  const drawLeaf = (cx: number, cy: number, rx: number, ry: number, rot: number, color: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.85, 0);
    ctx.lineTo(rx * 0.85, 0);
    ctx.stroke();
    ctx.restore();
  };
  drawLeaf(1030, 290, 120, 44, -0.5, "#2E7D32");
  drawLeaf(1110, 390, 130, 46, -0.15, "#388E3C");
  drawLeaf(980, 420, 110, 38, -0.85, "#4CAF50");
  drawLeaf(1160, 220, 100, 36, -0.9, "#1B5E20");

  // Terracotta ceramic vase
  ctx.save();
  const vaseGrad = ctx.createLinearGradient(960, 440, 1130, 690);
  vaseGrad.addColorStop(0, "#D96A42");
  vaseGrad.addColorStop(0.55, "#B64A28");
  vaseGrad.addColorStop(1, "#7B2D17");
  ctx.fillStyle = vaseGrad;
  ctx.beginPath();
  ctx.ellipse(1045, 595, 76, 108, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tilted menu card on left (great for testing Perspective Warp / Clarity)
  ctx.save();
  ctx.translate(310, 560);
  ctx.rotate(-0.07);
  ctx.shadowColor = "rgba(0,0,0,0.34)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#FAF7F0";
  ctx.fillRect(-115, -145, 230, 290);
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 3;
  ctx.strokeRect(-100, -130, 200, 260);
  ctx.fillStyle = "#0D4F09";
  ctx.font = '800 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(brandName.slice(0, 14).toUpperCase(), 0, -84);
  ctx.fillStyle = "#141714";
  ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText("SIGNATURE MENU", 0, -54);
  ctx.fillStyle = "#6E766E";
  ctx.font = '500 13px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText("Espresso Tonic · 55K", 0, -10);
  ctx.fillText("Matcha Cream · 62K", 0, 20);
  ctx.fillText("Cold Brew Orange · 59K", 0, 50);
  ctx.fillText("Croissant Bơ Pháp · 45K", 0, 80);
  ctx.restore();

  // Hero ceramic coffee cup + saucer in center
  ctx.save();
  // Drop shadow on table
  ctx.fillStyle = "rgba(25,12,4,0.44)";
  ctx.beginPath();
  ctx.ellipse(678, 720, 175, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Saucer
  const saucerGrad = ctx.createLinearGradient(500, 650, 820, 720);
  saucerGrad.addColorStop(0, "#F9F7F2");
  saucerGrad.addColorStop(1, "#D8D2C6");
  ctx.fillStyle = saucerGrad;
  ctx.beginPath();
  ctx.ellipse(650, 690, 165, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cup handle
  ctx.strokeStyle = "#EAE4D8";
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(778, 560, 52, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  // Cup body
  const cupGrad = ctx.createLinearGradient(525, 460, 775, 690);
  cupGrad.addColorStop(0, "#FFFFFF");
  cupGrad.addColorStop(0.55, "#F2ECE0");
  cupGrad.addColorStop(1, "#CFC6B6");
  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.moveTo(525, 468);
  ctx.lineTo(775, 468);
  ctx.quadraticCurveTo(765, 675, 650, 686);
  ctx.quadraticCurveTo(535, 675, 525, 468);
  ctx.closePath();
  ctx.fill();

  // Coffee crema top ellipse
  ctx.fillStyle = "#5B3219";
  ctx.beginPath();
  ctx.ellipse(650, 468, 125, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#C78D56";
  ctx.beginPath();
  ctx.ellipse(650, 468, 110, 21, 0, 0, Math.PI * 2);
  ctx.fill();
  // Latte art heart
  ctx.fillStyle = "#F6EFE4";
  ctx.beginPath();
  ctx.ellipse(640, 466, 22, 8, -0.35, 0, Math.PI * 2);
  ctx.ellipse(662, 466, 22, 8, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Active brand logo printed cleanly onto the cup
  if (logo) {
    const { x, y, w: lw, h: lh } = logo.bounds;
    const scale = Math.min(110 / Math.max(1, lw), 90 / Math.max(1, lh));
    const dw = lw * scale;
    const dh = lh * scale;
    ctx.globalAlpha = 0.88;
    ctx.drawImage(logo.fullCanvas, x, y, lw, lh, 650 - dw / 2, 578 - dh / 2, dw, dh);
    ctx.globalAlpha = 1;
  }

  // Fresh orange slices & red berries on foreground (Orange/Red/Magenta HSL test)
  ctx.fillStyle = "#F57C00";
  ctx.beginPath();
  ctx.ellipse(865, 738, 52, 24, 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFB74D";
  ctx.beginPath();
  ctx.ellipse(865, 738, 42, 18, 0.14, 0, Math.PI * 2);
  ctx.fill();

  const berries = [
    [475, 735, "#D32F2F"],
    [504, 748, "#C2185B"],
    [492, 720, "#E53935"],
    [820, 760, "#7B1FA2"],
  ] as const;
  for (const [bx, by, col] of berries) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(bx, by, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(bx - 4, by - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return c;
}

/* ============================================================================
 * 1. MONOTONE CUBIC SPLINE TONE CURVE LUT (0..255 -> 0..255)
 * ============================================================================ */

export function buildCurveLut(rawPoints: CurvePoint[]): Uint8Array {
  const lut = new Uint8Array(256);
  const pts = [...rawPoints]
    .map((p) => ({
      x: Math.max(0, Math.min(255, p.x)),
      y: Math.max(0, Math.min(255, p.y)),
    }))
    .sort((a, b) => a.x - b.x);

  // Deduplicate very close x points
  const dedup: CurvePoint[] = [];
  for (const p of pts) {
    if (dedup.length === 0 || p.x - dedup[dedup.length - 1].x >= 1) {
      dedup.push(p);
    } else {
      dedup[dedup.length - 1] = p;
    }
  }

  if (dedup.length < 2) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }

  const n = dedup.length;
  const dx: number[] = new Array(n - 1);
  const dy: number[] = new Array(n - 1);
  const slopes: number[] = new Array(n - 1);

  for (let i = 0; i < n - 1; i++) {
    dx[i] = Math.max(1e-4, dedup[i + 1].x - dedup[i].x);
    dy[i] = dedup[i + 1].y - dedup[i].y;
    slopes[i] = dy[i] / dx[i];
  }

  // Fritsch-Carlson monotone tangents (prevents overshoot artifacts)
  const tangents: number[] = new Array(n);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (slopes[i - 1] + slopes[i]) * 0.5;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(slopes[i]) < 1e-6) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / slopes[i];
      const b = tangents[i + 1] / slopes[i];
      const h = Math.hypot(a, b);
      if (h > 3) {
        const s = 3 / h;
        tangents[i] = s * a * slopes[i];
        tangents[i + 1] = s * b * slopes[i];
      }
    }
  }

  let seg = 0;
  for (let x = 0; x < 256; x++) {
    if (x <= dedup[0].x) {
      lut[x] = Math.round(dedup[0].y);
      continue;
    }
    if (x >= dedup[n - 1].x) {
      lut[x] = Math.round(dedup[n - 1].y);
      continue;
    }
    while (seg < n - 2 && x > dedup[seg + 1].x) seg++;
    const h = dx[seg];
    const t = (x - dedup[seg].x) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    const y =
      h00 * dedup[seg].y +
      h10 * h * tangents[seg] +
      h01 * dedup[seg + 1].y +
      h11 * h * tangents[seg + 1];
    lut[x] = Math.max(0, Math.min(255, Math.round(y)));
  }

  return lut;
}

/* ============================================================================
 * 2. EXACT 4-CORNER PERSPECTIVE WARP (HOMOGRAPHY SOLVER + BILINEAR SAMPLING)
 * ============================================================================ */

function solve8x8LinearSystem(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-10) return null;
    if (pivot !== col) {
      const tmp = M[col];
      M[col] = M[pivot];
      M[pivot] = tmp;
    }
    const div = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }
  return M.map((row) => row[n]);
}

function computeHomographyDstToSrc(
  dstW: number,
  dstH: number,
  srcW: number,
  srcH: number,
  quad: PerspectiveQuad
): number[] | null {
  const dstPts = [
    [0, 0],
    [dstW, 0],
    [dstW, dstH],
    [0, dstH],
  ];
  const srcPts = [
    [quad.tl.x * srcW, quad.tl.y * srcH],
    [quad.tr.x * srcW, quad.tr.y * srcH],
    [quad.br.x * srcW, quad.br.y * srcH],
    [quad.bl.x * srcW, quad.bl.y * srcH],
  ];

  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = dstPts[i];
    const [sx, sy] = srcPts[i];
    A.push([dx, dy, 1, 0, 0, 0, -dx * sx, -dy * sx]);
    b.push(sx);
    A.push([0, 0, 0, dx, dy, 1, -dx * sy, -dy * sy]);
    b.push(sy);
  }
  const h = solve8x8LinearSystem(A, b);
  if (!h) return null;
  return [...h, 1];
}

function applyGeometryCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  recipe: ProPhotoRecipe,
  maxDimension: number
): HTMLCanvasElement {
  const rawW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const rawH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const scale = maxDimension > 0 ? Math.min(1, maxDimension / Math.max(1, rawW, rawH)) : 1;
  const w = Math.max(2, Math.round(rawW * scale));
  const h = Math.max(2, Math.round(rawH * scale));

  // First draw resized source onto working canvas
  const baseCanvas = document.createElement("canvas");
  baseCanvas.width = w;
  baseCanvas.height = h;
  const baseCtx = baseCanvas.getContext("2d");
  if (!baseCtx) return baseCanvas;
  baseCtx.imageSmoothingEnabled = true;
  baseCtx.imageSmoothingQuality = "high";
  baseCtx.drawImage(source, 0, 0, w, h);

  // Build effective quad from 4-corner warp + keystoneV + keystoneH
  const kv = (recipe.keystoneV / 100) * 0.28;
  const kh = (recipe.keystoneH / 100) * 0.28;
  const baseQuad = recipe.warpEnabled ? recipe.warpQuad : createDefaultQuad();

  const effectiveQuad: PerspectiveQuad = {
    tl: {
      x: Math.max(0, Math.min(0.49, baseQuad.tl.x + Math.max(0, kv))),
      y: Math.max(0, Math.min(0.49, baseQuad.tl.y + Math.max(0, kh))),
    },
    tr: {
      x: Math.max(0.51, Math.min(1, baseQuad.tr.x - Math.max(0, kv))),
      y: Math.max(0, Math.min(0.49, baseQuad.tr.y + Math.max(0, -kh))),
    },
    br: {
      x: Math.max(0.51, Math.min(1, baseQuad.br.x - Math.max(0, -kv))),
      y: Math.max(0.51, Math.min(1, baseQuad.br.y - Math.max(0, -kh))),
    },
    bl: {
      x: Math.max(0, Math.min(0.49, baseQuad.bl.x + Math.max(0, -kv))),
      y: Math.max(0.51, Math.min(1, baseQuad.bl.y - Math.max(0, kh))),
    },
  };

  const hasPerspective =
    recipe.warpEnabled || Math.abs(recipe.keystoneV) > 0.1 || Math.abs(recipe.keystoneH) > 0.1;

  let warpedCanvas = baseCanvas;
  if (hasPerspective) {
    const H = computeHomographyDstToSrc(w, h, w, h, effectiveQuad);
    if (H) {
      const srcImg = baseCtx.getImageData(0, 0, w, h);
      const src = srcImg.data;
      const outCanvas = document.createElement("canvas");
      outCanvas.width = w;
      outCanvas.height = h;
      const outCtx = outCanvas.getContext("2d");
      if (outCtx) {
        const dstImg = outCtx.createImageData(w, h);
        const dst = dstImg.data;
        const [h0, h1, h2, h3, h4, h5, h6, h7] = H;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const denom = h6 * x + h7 * y + 1;
            const sx = (h0 * x + h1 * y + h2) / denom;
            const sy = (h3 * x + h4 * y + h5) / denom;
            const di = (y * w + x) * 4;
            if (sx < 0 || sy < 0 || sx >= w - 1 || sy >= h - 1) {
              dst[di] = 18;
              dst[di + 1] = 20;
              dst[di + 2] = 18;
              dst[di + 3] = 255;
              continue;
            }
            const x0 = Math.floor(sx);
            const y0 = Math.floor(sy);
            const fx = sx - x0;
            const fy = sy - y0;
            const i00 = (y0 * w + x0) * 4;
            const i10 = i00 + 4;
            const i01 = i00 + w * 4;
            const i11 = i01 + 4;
            const w00 = (1 - fx) * (1 - fy);
            const w10 = fx * (1 - fy);
            const w01 = (1 - fx) * fy;
            const w11 = fx * fy;
            dst[di] = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
            dst[di + 1] =
              src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
            dst[di + 2] =
              src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
            dst[di + 3] = 255;
          }
        }
        outCtx.putImageData(dstImg, 0, 0);
        warpedCanvas = outCanvas;
      }
    }
  }

  // Apply fine rotation (0.1° precision) with auto-zoom to avoid corner gaps
  if (Math.abs(recipe.rotateDeg) > 0.05) {
    const rad = (recipe.rotateDeg * Math.PI) / 180;
    const absSin = Math.abs(Math.sin(rad));
    const absCos = Math.abs(Math.cos(rad));
    const zoom = Math.max(
      (w * absCos + h * absSin) / w,
      (h * absCos + w * absSin) / h
    );
    const rotCanvas = document.createElement("canvas");
    rotCanvas.width = w;
    rotCanvas.height = h;
    const rCtx = rotCanvas.getContext("2d");
    if (rCtx) {
      rCtx.imageSmoothingEnabled = true;
      rCtx.imageSmoothingQuality = "high";
      rCtx.translate(w / 2, h / 2);
      rCtx.rotate(rad);
      rCtx.scale(zoom, zoom);
      rCtx.drawImage(warpedCanvas, -w / 2, -h / 2, w, h);
      warpedCanvas = rotCanvas;
    }
  }

  return warpedCanvas;
}

/* ============================================================================
 * 3. CLONE STAMP BRUSH ENGINE (Feathered Healing Copy)
 * ============================================================================ */

function applyCloneStampStrokes(canvas: HTMLCanvasElement, strokes: CloneStampStroke[]) {
  if (strokes.length === 0) return;
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Snapshot original pixels before stamping so strokes copy clean texture
  const snapshot = document.createElement("canvas");
  snapshot.width = w;
  snapshot.height = h;
  const sCtx = snapshot.getContext("2d");
  if (!sCtx) return;
  sCtx.drawImage(canvas, 0, 0);

  const stampCanvas = document.createElement("canvas");
  const stampCtx = stampCanvas.getContext("2d");
  if (!stampCtx) return;

  const minSide = Math.min(w, h);

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    const radius = Math.max(6, Math.round(stroke.radiusNorm * minSide));
    const dia = radius * 2;
    stampCanvas.width = dia;
    stampCanvas.height = dia;

    const firstDstX = stroke.points[0].x * w;
    const firstDstY = stroke.points[0].y * h;
    const baseSrcX = stroke.srcX * w;
    const baseSrcY = stroke.srcY * h;
    const offsetX = baseSrcX - firstDstX;
    const offsetY = baseSrcY - firstDstY;

    // Interpolate smoothly along stroke path
    const densePts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < stroke.points.length; i++) {
      const p = { x: stroke.points[i].x * w, y: stroke.points[i].y * h };
      if (i === 0) {
        densePts.push(p);
      } else {
        const prev = densePts[densePts.length - 1];
        const dist = Math.hypot(p.x - prev.x, p.y - prev.y);
        const step = Math.max(3, radius * 0.35);
        const steps = Math.max(1, Math.ceil(dist / step));
        for (let s = 1; s <= steps; s++) {
          densePts.push({
            x: prev.x + ((p.x - prev.x) * s) / steps,
            y: prev.y + ((p.y - prev.y) * s) / steps,
          });
        }
      }
    }

    for (const pt of densePts) {
      const sx = pt.x + offsetX;
      const sy = pt.y + offsetY;
      stampCtx.clearRect(0, 0, dia, dia);
      stampCtx.globalCompositeOperation = "source-over";
      stampCtx.drawImage(snapshot, sx - radius, sy - radius, dia, dia, 0, 0, dia, dia);

      // Soft radial feathered alpha mask
      stampCtx.globalCompositeOperation = "destination-in";
      const grad = stampCtx.createRadialGradient(radius, radius, radius * 0.28, radius, radius, radius);
      grad.addColorStop(0, "rgba(0,0,0,1)");
      grad.addColorStop(0.7, "rgba(0,0,0,0.85)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      stampCtx.fillStyle = grad;
      stampCtx.fillRect(0, 0, dia, dia);

      ctx.save();
      ctx.globalAlpha = stroke.opacity;
      ctx.drawImage(stampCanvas, pt.x - radius, pt.y - radius);
      ctx.restore();
    }
  }
}

/* ============================================================================
 * 4. COLOR SPACE, 8-CHANNEL HSL, SPLIT TONING, CLARITY, DENOISE & UNSHARP MASK
 * ============================================================================ */

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = r > g ? (r > b ? r : b) : g > b ? g : b;
  const min = r < g ? (r < b ? r : b) : g < b ? g : b;
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hue2rgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hslToRgb(hDeg: number, s: number, l: number): [number, number, number] {
  if (s <= 0.0001) return [l, l, l];
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hue2rgb(p, q, h + 1 / 3), hue2rgb(p, q, h), hue2rgb(p, q, h - 1 / 3)];
}

function hueToUnitRgb(hueDeg: number): [number, number, number] {
  return hslToRgb(hueDeg, 0.85, 0.5);
}

function buildLocalMaskAlpha(w: number, h: number, mask: LocalAdjustmentConfig): Float32Array | null {
  if (!mask.enabled) return null;
  const buf = new Float32Array(w * h);

  if (mask.mode === "radial") {
    const cx = mask.centerX * w;
    const cy = mask.centerY * h;
    const maxR = Math.max(12, mask.radius * Math.min(w, h));
    const innerR = maxR * (1 - Math.max(0.08, Math.min(0.95, mask.feather)));
    for (let y = 0; y < h; y++) {
      const dy = y - cy;
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - cx, dy);
        if (d <= innerR) buf[y * w + x] = 1;
        else if (d >= maxR) buf[y * w + x] = 0;
        else {
          const t = (d - innerR) / Math.max(1, maxR - innerR);
          buf[y * w + x] = 0.5 * (1 + Math.cos(t * Math.PI));
        }
      }
    }
    return buf;
  }

  // Brush mode: paint strokes onto an alpha canvas
  const mc = document.createElement("canvas");
  mc.width = w;
  mc.height = h;
  const mCtx = mc.getContext("2d");
  if (!mCtx) return buf;
  const minSide = Math.min(w, h);
  mCtx.lineCap = "round";
  mCtx.lineJoin = "round";
  for (const st of mask.strokes) {
    if (st.points.length === 0) continue;
    const rad = Math.max(8, st.radiusNorm * minSide);
    mCtx.shadowColor = "rgba(255,255,255,1)";
    mCtx.shadowBlur = rad * 0.65;
    mCtx.strokeStyle = "rgba(255,255,255,1)";
    mCtx.lineWidth = rad * 1.4;
    mCtx.beginPath();
    mCtx.moveTo(st.points[0].x * w, st.points[0].y * h);
    for (let i = 1; i < st.points.length; i++) {
      mCtx.lineTo(st.points[i].x * w, st.points[i].y * h);
    }
    if (st.points.length === 1) {
      mCtx.lineTo(st.points[0].x * w + 0.5, st.points[0].y * h + 0.5);
    }
    mCtx.stroke();
  }
  const imgData = mCtx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) {
    buf[i] = imgData[i * 4 + 3] / 255;
  }
  return buf;
}

/** Fast edge-preserving bilateral-like smoothing on RGB buffer (keeps crisp edges intact) */
function applyEdgePreservingDenoise(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  strength: number
) {
  const amt = Math.max(0, Math.min(1, strength / 100));
  if (amt <= 0.01) return;
  const copy = new Uint8ClampedArray(data);
  const sigmaRange = 18 + amt * 46;
  const invTwoSigma2 = 1 / (2 * sigmaRange * sigmaRange);
  const rad = amt > 0.55 ? 2 : 1;

  for (let y = rad; y < h - rad; y++) {
    for (let x = rad; x < w - rad; x++) {
      const ci = (y * w + x) * 4;
      const cr = copy[ci];
      const cg = copy[ci + 1];
      const cb = copy[ci + 2];
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let wSum = 0;

      for (let dy = -rad; dy <= rad; dy++) {
        const rowOff = (y + dy) * w;
        for (let dx = -rad; dx <= rad; dx++) {
          const ni = (rowOff + (x + dx)) * 4;
          const nr = copy[ni];
          const ng = copy[ni + 1];
          const nb = copy[ni + 2];
          const dr = nr - cr;
          const dg = ng - cg;
          const db = nb - cb;
          const dist2 = (dr * dr + dg * dg + db * db) * 0.3333;
          const weight = Math.exp(-dist2 * invTwoSigma2);
          sr += nr * weight;
          sg += ng * weight;
          sb += nb * weight;
          wSum += weight;
        }
      }
      const invW = 1 / Math.max(1e-5, wSum);
      data[ci] = Math.round(cr + (sr * invW - cr) * amt);
      data[ci + 1] = Math.round(cg + (sg * invW - cg) * amt);
      data[ci + 2] = Math.round(cb + (sb * invW - cb) * amt);
    }
  }
}

/** Fast box-blur luminance helper for Clarity & Unsharp Mask */
function boxBlurLuma(luma: Float32Array, w: number, h: number, radius: number): Float32Array {
  const r = Math.max(1, Math.min(14, Math.round(radius)));
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const win = 2 * r + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let dx = -r; dx <= r; dx++) {
      sum += luma[row + Math.max(0, Math.min(w - 1, dx))];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / win;
      const outIdx = Math.max(0, x - r);
      const inIdx = Math.min(w - 1, x + r + 1);
      sum += luma[row + inIdx] - luma[row + outIdx];
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let dy = -r; dy <= r; dy++) {
      sum += tmp[Math.max(0, Math.min(h - 1, dy)) * w + x];
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / win;
      const outRow = Math.max(0, y - r);
      const inRow = Math.min(h - 1, y + r + 1);
      sum += tmp[inRow * w + x] - tmp[outRow * w + x];
    }
  }
  return out;
}

/* ============================================================================
 * 5. STUDIO PROCEDURAL OVERLAY TEXTURES (FOR PHOTOSHOP BLEND MODES)
 * ============================================================================ */

function drawProceduralOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  preset: StudioOverlayPresetId,
  customOverlayImg: HTMLImageElement | null
) {
  if (preset === "custom-image" && customOverlayImg) {
    const iw = customOverlayImg.naturalWidth || customOverlayImg.width || 1;
    const ih = customOverlayImg.naturalHeight || customOverlayImg.height || 1;
    const sc = Math.max(w / iw, h / ih);
    const dw = iw * sc;
    const dh = ih * sc;
    ctx.drawImage(customOverlayImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    return;
  }

  if (preset === "light-leak") {
    const g1 = ctx.createRadialGradient(w * 0.12, h * 0.18, 10, w * 0.12, h * 0.18, w * 0.65);
    g1.addColorStop(0, "rgba(255,148,66,0.95)");
    g1.addColorStop(0.45, "rgba(255,92,48,0.42)");
    g1.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const g2 = ctx.createRadialGradient(w * 0.92, h * 0.85, 10, w * 0.92, h * 0.85, w * 0.55);
    g2.addColorStop(0, "rgba(255,212,118,0.8)");
    g2.addColorStop(0.5, "rgba(230,84,110,0.32)");
    g2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (preset === "warm-bokeh") {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    const spots = [
      [0.14, 0.22, 0.08, "rgba(255,210,120,0.65)"],
      [0.24, 0.14, 0.05, "rgba(255,240,190,0.55)"],
      [0.78, 0.18, 0.11, "rgba(255,180,90,0.55)"],
      [0.86, 0.36, 0.06, "rgba(255,232,165,0.65)"],
      [0.12, 0.78, 0.09, "rgba(255,172,88,0.48)"],
      [0.84, 0.78, 0.12, "rgba(255,216,130,0.52)"],
      [0.64, 0.12, 0.045, "rgba(255,250,220,0.7)"],
      [0.36, 0.86, 0.065, "rgba(255,198,118,0.45)"],
    ] as const;
    for (const [bx, by, br, col] of spots) {
      const r = br * Math.min(w, h);
      const gr = ctx.createRadialGradient(bx * w, by * h, r * 0.1, bx * w, by * h, r);
      gr.addColorStop(0, col);
      gr.addColorStop(0.75, col);
      gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(bx * w, by * h, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (preset === "coffee-steam") {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const sx = w * (0.25 + i * 0.11);
      const sy = h * (0.28 + (i % 2) * 0.16);
      const r = Math.min(w, h) * (0.26 + (i % 3) * 0.08);
      const g = ctx.createRadialGradient(sx, sy, r * 0.05, sx, sy, r);
      g.addColorStop(0, "rgba(255,248,238,0.34)");
      g.addColorStop(0.55, "rgba(235,232,226,0.14)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (preset === "film-grain") {
    const img = ctx.createImageData(w, h);
    const d = img.data;
    let seed = 133791;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) | 0;
      const n = 128 + (((seed >>> 24) & 255) - 128) * 0.65;
      d[i] = n;
      d[i + 1] = n;
      d[i + 2] = n;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (preset === "vintage-paper") {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#F3E7D2");
    g.addColorStop(0.5, "#E9D9BC");
    g.addColorStop(1, "#D8C19B");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(110,78,42,0.12)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 160; i++) {
      const y = ((i * 97) % h);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + ((i % 5) - 2) * 3);
      ctx.stroke();
    }
    return;
  }

  if (preset === "studio-flare") {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    const flare = ctx.createRadialGradient(w * 0.8, h * 0.16, 4, w * 0.8, h * 0.16, w * 0.55);
    flare.addColorStop(0, "rgba(255,252,235,0.95)");
    flare.addColorStop(0.2, "rgba(255,214,132,0.52)");
    flare.addColorStop(0.55, "rgba(255,152,72,0.18)");
    flare.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = flare;
    ctx.fillRect(0, 0, w, h);
  }
}

/* ============================================================================
 * 6. MAIN PRO PHOTO RENDERING PIPELINE + LIVE HISTOGRAM
 * ============================================================================ */

export function computeHistogramFromCanvas(canvas: HTMLCanvasElement): HistogramData {
  const r = new Uint32Array(256);
  const g = new Uint32Array(256);
  const b = new Uint32Array(256);
  const luma = new Uint32Array(256);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { r, g, b, luma, maxBin: 1, shadowClipPct: 0, highlightClipPct: 0 };
  }
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  const step = width * height > 240000 ? 2 : 1;
  let total = 0;
  let shadowClip = 0;
  let highlightClip = 0;

  for (let i = 0; i < data.length; i += 4 * step) {
    const rv = data[i];
    const gv = data[i + 1];
    const bv = data[i + 2];
    const lv = Math.round(0.2126 * rv + 0.7152 * gv + 0.0722 * bv);
    r[rv]++;
    g[gv]++;
    b[bv]++;
    luma[lv]++;
    total++;
    if (lv <= 3) shadowClip++;
    if (lv >= 252) highlightClip++;
  }

  let maxBin = 1;
  for (let i = 2; i < 254; i++) {
    if (r[i] > maxBin) maxBin = r[i];
    if (g[i] > maxBin) maxBin = g[i];
    if (b[i] > maxBin) maxBin = b[i];
    if (luma[i] > maxBin) maxBin = luma[i];
  }

  return {
    r,
    g,
    b,
    luma,
    maxBin,
    shadowClipPct: total > 0 ? Math.round((shadowClip / total) * 1000) / 10 : 0,
    highlightClipPct: total > 0 ? Math.round((highlightClip / total) * 1000) / 10 : 0,
  };
}

export function renderProPhotoCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  recipe: ProPhotoRecipe,
  opts?: {
    maxDimension?: number;
    customOverlayImg?: HTMLImageElement | null;
    skipGeometry?: boolean;
  }
): { canvas: HTMLCanvasElement; histogram: HistogramData } {
  const maxDim = opts?.maxDimension ?? 1200;

  // Step A: Geometry (4-corner homography warp, keystone, fine rotate)
  let workCanvas: HTMLCanvasElement;
  if (opts?.skipGeometry) {
    const rawW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
    const rawH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
    const sc = maxDim > 0 ? Math.min(1, maxDim / Math.max(1, rawW, rawH)) : 1;
    workCanvas = document.createElement("canvas");
    workCanvas.width = Math.max(2, Math.round(rawW * sc));
    workCanvas.height = Math.max(2, Math.round(rawH * sc));
    const cctx = workCanvas.getContext("2d");
    cctx?.drawImage(source, 0, 0, workCanvas.width, workCanvas.height);
  } else {
    workCanvas = applyGeometryCanvas(source, recipe, maxDim);
  }

  // Step B: Clone Stamp strokes
  if (recipe.cloneStrokes.length > 0) {
    applyCloneStampStrokes(workCanvas, recipe.cloneStrokes);
  }

  const w = workCanvas.width;
  const h = workCanvas.height;
  const ctx = workCanvas.getContext("2d");
  if (!ctx) {
    return {
      canvas: workCanvas,
      histogram: {
        r: new Uint32Array(256),
        g: new Uint32Array(256),
        b: new Uint32Array(256),
        luma: new Uint32Array(256),
        maxBin: 1,
        shadowClipPct: 0,
        highlightClipPct: 0,
      },
    };
  }

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Step C: Edge-preserving Denoise (before sharpening)
  if (recipe.denoise > 0) {
    applyEdgePreservingDenoise(data, w, h, recipe.denoise);
  }

  // Precompute Tone Curve LUTs
  const lutRgb = buildCurveLut(recipe.curves.rgb);
  const lutR = buildCurveLut(recipe.curves.r);
  const lutG = buildCurveLut(recipe.curves.g);
  const lutB = buildCurveLut(recipe.curves.b);

  // Check if any HSL channel is active
  const activeHsl = HSL_CHANNELS.some((ch) => {
    const a = recipe.hsl[ch.id];
    return a.h !== 0 || a.s !== 0 || a.l !== 0;
  });

  // Precompute Split Toning unit colors
  const shCol = hueToUnitRgb(recipe.grading.shadows.hue);
  const miCol = hueToUnitRgb(recipe.grading.midtones.hue);
  const hiCol = hueToUnitRgb(recipe.grading.highlights.hue);
  const shAmt = (recipe.grading.shadows.amount / 100) * 0.35;
  const miAmt = (recipe.grading.midtones.amount / 100) * 0.25;
  const hiAmt = (recipe.grading.highlights.amount / 100) * 0.35;
  const hasGrading = shAmt > 0 || miAmt > 0 || hiAmt > 0;

  // Exposure, Contrast, White Balance, Dehaze, Local Mask
  const expGain = Math.pow(2, (recipe.exposure / 100) * 1.65);
  const contrastFactor = 1 + (recipe.contrast / 100) * 0.85;
  const dehazeAmt = recipe.dehaze / 100;
  const tempShift = (recipe.temperature / 100) * 0.16;
  const tintShift = (recipe.tint / 100) * 0.12;
  const vibAmt = recipe.vibrance / 100;
  const satAmt = recipe.saturation / 100;
  const hlAmt = recipe.highlights / 100;
  const shwAmt = recipe.shadows / 100;

  const localMaskBuf = buildLocalMaskAlpha(w, h, recipe.localMask);
  const localExp = (recipe.localMask.exposure / 100) * 1.1;
  const localCon = (recipe.localMask.contrast / 100) * 0.65;
  const localWarm = (recipe.localMask.warmth / 100) * 0.12;
  const localOuterDark = (recipe.localMask.outerDarken / 100) * 0.62;

  // B&W Channel Mixer normalized weights
  const bwSum = Math.max(
    1,
    Math.abs(recipe.bwMix.r) + Math.abs(recipe.bwMix.g) + Math.abs(recipe.bwMix.b)
  );
  const bwR = recipe.bwMix.r / bwSum;
  const bwG = recipe.bwMix.g / bwSum;
  const bwB = recipe.bwMix.b / bwSum;

  const pixelCount = w * h;
  const needsDetailPass = recipe.clarity !== 0 || recipe.sharpenAmount > 0;
  const lumaBuf = needsDetailPass ? new Float32Array(pixelCount) : null;

  const vigStrength = (recipe.vignette / 100) * 0.85;
  const grainStrength = (recipe.grain / 100) * 26;
  let noiseSeed = 918273;

  // Step D: Per-pixel Pro Color Pipeline
  for (let p = 0; p < pixelCount; p++) {
    const i = p * 4;
    let r = data[i] / 255;
    let g = data[i + 1] / 255;
    let b = data[i + 2] / 255;

    // 1. Exposure + Temperature + Tint
    r = r * expGain + tempShift + tintShift * 0.35;
    g = g * expGain - tintShift * 0.5;
    b = b * expGain - tempShift + tintShift * 0.35;

    // 2. Dehaze (atmospheric contrast + saturation lift)
    if (dehazeAmt !== 0) {
      const dh = dehazeAmt * 0.24;
      r = (r - dh * 0.45) * (1 + dh * 0.9);
      g = (g - dh * 0.45) * (1 + dh * 0.9);
      b = (b - dh * 0.45) * (1 + dh * 0.9);
    }

    // 3. Highlights & Shadows recovery
    if (hlAmt !== 0 || shwAmt !== 0) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const clampedLum = Math.max(0, Math.min(1, lum));
      const shadowWeight = Math.pow(1 - clampedLum, 2.1);
      const highWeight = Math.pow(clampedLum, 2.1);
      const delta = shwAmt * 0.38 * shadowWeight + hlAmt * 0.36 * highWeight;
      r += delta;
      g += delta;
      b += delta;
    }

    // 4. Global Contrast
    if (contrastFactor !== 1) {
      r = (r - 0.5) * contrastFactor + 0.5;
      g = (g - 0.5) * contrastFactor + 0.5;
      b = (b - 0.5) * contrastFactor + 0.5;
    }

    // 5. Local Adjustment Brush / Radial Spotlight Mask
    if (localMaskBuf) {
      const m = localMaskBuf[p];
      if (m > 0.001) {
        const gain = Math.pow(2, localExp * m);
        r = r * gain + localWarm * m;
        g = g * gain;
        b = b * gain - localWarm * m;
        if (localCon !== 0) {
          const cf = 1 + localCon * m;
          r = (r - 0.5) * cf + 0.5;
          g = (g - 0.5) * cf + 0.5;
          b = (b - 0.5) * cf + 0.5;
        }
      }
      if (localOuterDark > 0 && m < 0.999) {
        const dim = 1 - localOuterDark * (1 - m);
        r *= dim;
        g *= dim;
        b *= dim;
      }
    }

    // Clamp before LUT lookup
    r = Math.max(0, Math.min(1, r));
    g = Math.max(0, Math.min(1, g));
    b = Math.max(0, Math.min(1, b));

    // 6. Tone Curves (Master RGB + R/G/B individual channels)
    r = lutR[lutRgb[Math.round(r * 255)]] / 255;
    g = lutG[lutRgb[Math.round(g * 255)]] / 255;
    b = lutB[lutRgb[Math.round(b * 255)]] / 255;

    // 7. Vibrance & Global Saturation
    if (vibAmt !== 0 || satAmt !== 0) {
      const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
      const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
      const avg = (r + g + b) * 0.3333;
      const curSat = maxC - minC;
      const sBoost = satAmt + vibAmt * (1 - curSat);
      r = avg + (r - avg) * (1 + sBoost);
      g = avg + (g - avg) * (1 + sBoost);
      b = avg + (b - avg) * (1 + sBoost);
    }

    // 8. 8-Channel Selective HSL
    if (activeHsl) {
      r = Math.max(0, Math.min(1, r));
      g = Math.max(0, Math.min(1, g));
      b = Math.max(0, Math.min(1, b));
      let [hh, ss, ll] = rgbToHsl(r, g, b);
      if (ss > 0.025) {
        let dh = 0;
        let ds = 0;
        let dl = 0;
        for (const ch of HSL_CHANNELS) {
          const adj = recipe.hsl[ch.id];
          if (adj.h === 0 && adj.s === 0 && adj.l === 0) continue;
          let dist = Math.abs(hh - ch.centerHue);
          if (dist > 180) dist = 360 - dist;
          const span = 42;
          if (dist < span) {
            const wgt = 0.5 * (1 + Math.cos((dist / span) * Math.PI));
            dh += adj.h * wgt;
            ds += (adj.s / 100) * wgt;
            dl += (adj.l / 100) * 0.42 * wgt;
          }
        }
        hh = (hh + dh + 360) % 360;
        ss = Math.max(0, Math.min(1, ss * (1 + ds)));
        ll = Math.max(0, Math.min(1, ll + dl * ss));
        [r, g, b] = hslToRgb(hh, ss, ll);
      }
    }

    // 9. 3-Zone Split Toning Color Grading
    if (hasGrading) {
      const lum = Math.max(0, Math.min(1, 0.2126 * r + 0.7152 * g + 0.0722 * b));
      const wSh = Math.pow(1 - lum, 2) * shAmt;
      const wHi = Math.pow(lum, 2) * hiAmt;
      const wMi = Math.max(0, 1 - Math.abs(lum - 0.5) * 2.2) * miAmt;
      r += (shCol[0] - 0.5) * wSh + (miCol[0] - 0.5) * wMi + (hiCol[0] - 0.5) * wHi;
      g += (shCol[1] - 0.5) * wSh + (miCol[1] - 0.5) * wMi + (hiCol[1] - 0.5) * wHi;
      b += (shCol[2] - 0.5) * wSh + (miCol[2] - 0.5) * wMi + (hiCol[2] - 0.5) * wHi;
    }

    // 10. B&W Channel Mixer
    if (recipe.bwEnabled) {
      const mono = Math.max(0, Math.min(1, r * bwR + g * bwG + b * bwB));
      r = mono;
      g = mono;
      b = mono;
    }

    // 11. Vignette
    if (vigStrength > 0) {
      const x = p % w;
      const y = (p - x) / w;
      const nx = (x / w - 0.5) * 2;
      const ny = (y / h - 0.5) * 2;
      const d2 = nx * nx + ny * ny;
      const vFade = Math.max(0.15, 1 - vigStrength * Math.max(0, d2 - 0.32) * 0.65);
      r *= vFade;
      g *= vFade;
      b *= vFade;
    }

    // 12. Analog Film Grain
    if (grainStrength > 0) {
      noiseSeed = (noiseSeed * 1664525 + 1013904223) | 0;
      const gn = ((((noiseSeed >>> 24) & 255) / 255) - 0.5) * (grainStrength / 255);
      r += gn;
      g += gn;
      b += gn;
    }

    const r8 = Math.max(0, Math.min(255, Math.round(r * 255)));
    const g8 = Math.max(0, Math.min(255, Math.round(g * 255)));
    const b8 = Math.max(0, Math.min(255, Math.round(b * 255)));
    data[i] = r8;
    data[i + 1] = g8;
    data[i + 2] = b8;
    if (lumaBuf) {
      lumaBuf[p] = 0.2126 * r8 + 0.7152 * g8 + 0.0722 * b8;
    }
  }

  // Step E: Clarity (Local Midtone Contrast) & Unsharp Mask
  if (lumaBuf) {
    const clarityBlur =
      recipe.clarity !== 0 ? boxBlurLuma(lumaBuf, w, h, Math.max(4, Math.round(Math.min(w, h) * 0.014))) : null;
    const sharpBlur =
      recipe.sharpenAmount > 0 ? boxBlurLuma(lumaBuf, w, h, recipe.sharpenRadius) : null;
    const clarityGain = (recipe.clarity / 100) * 0.72;
    const sharpGain = (recipe.sharpenAmount / 100) * 1.15;
    const sharpThresh = recipe.sharpenThreshold;

    for (let p = 0; p < pixelCount; p++) {
      let deltaL = 0;
      const origL = lumaBuf[p];

      if (clarityBlur) {
        const midWeight = 1 - Math.abs(origL / 255 - 0.5) * 1.5;
        deltaL += (origL - clarityBlur[p]) * clarityGain * Math.max(0.2, midWeight);
      }
      if (sharpBlur) {
        const diff = origL - sharpBlur[p];
        if (Math.abs(diff) >= sharpThresh) {
          deltaL += diff * sharpGain;
        }
      }

      if (deltaL !== 0) {
        const i = p * 4;
        data[i] = Math.max(0, Math.min(255, Math.round(data[i] + deltaL)));
        data[i + 1] = Math.max(0, Math.min(255, Math.round(data[i + 1] + deltaL)));
        data[i + 2] = Math.max(0, Math.min(255, Math.round(data[i + 2] + deltaL)));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Step F: Photoshop Blend Mode Overlay Layer
  if (recipe.overlayPreset !== "none" && recipe.overlayOpacity > 0) {
    const ovCanvas = document.createElement("canvas");
    ovCanvas.width = w;
    ovCanvas.height = h;
    const ovCtx = ovCanvas.getContext("2d");
    if (ovCtx) {
      drawProceduralOverlay(
        ovCtx,
        w,
        h,
        recipe.overlayPreset,
        opts?.customOverlayImg ?? null
      );
      ctx.save();
      ctx.globalCompositeOperation = recipe.overlayBlend;
      ctx.globalAlpha = Math.max(0, Math.min(1, recipe.overlayOpacity / 100));
      ctx.drawImage(ovCanvas, 0, 0);
      ctx.restore();
    }
  }

  const histogram = computeHistogramFromCanvas(workCanvas);
  return { canvas: workCanvas, histogram };
}

/* ============================================================================
 * 7. SAVED RECIPES (LOCALSTORAGE) + BATCH APPLY RECIPE TO MULTIPLE PHOTOS (.ZIP)
 * ============================================================================ */

const RECIPES_STORAGE_KEY = "roar_pro_photo_recipes_v1";

export function loadSavedProRecipes(): SavedProRecipeEntry[] {
  try {
    const raw = window.localStorage.getItem(RECIPES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProRecipeEntry(name: string, recipe: ProPhotoRecipe): SavedProRecipeEntry[] {
  const entry: SavedProRecipeEntry = {
    id: `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    name: name.trim() || "Công thức màu Pro",
    createdAt: Date.now(),
    recipe: {
      ...cloneRecipe(recipe),
      // Do not carry single-photo brush strokes into reusable color recipes
      cloneStrokes: [],
    },
  };
  const next = [entry, ...loadSavedProRecipes()].slice(0, 16);
  try {
    window.localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota
  }
  return next;
}

export function deleteSavedProRecipe(id: string): SavedProRecipeEntry[] {
  const next = loadSavedProRecipes().filter((r) => r.id !== id);
  try {
    window.localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function exportRecipeJsonFile(recipe: ProPhotoRecipe, name: string): void {
  const cleanRecipe = { ...cloneRecipe(recipe), cloneStrokes: [] };
  const blob = new Blob([JSON.stringify({ app: "ROAR Pro Photo Lab", name, recipe: cleanRecipe }, null, 2)], {
    type: "application/json",
  });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "pro-recipe";
  downloadBlobFile(blob, `${slug}.roar-recipe.json`);
}

export async function exportBatchProRecipeZip(
  items: Array<{ name: string; image: HTMLImageElement }>,
  recipe: ProPhotoRecipe,
  customOverlayImg: HTMLImageElement | null,
  format: "image/jpeg" | "image/webp" | "image/png",
  quality: number,
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  const ext = format === "image/webp" ? "webp" : format === "image/png" ? "png" : "jpg";
  const q = format === "image/png" ? undefined : Math.max(0.5, Math.min(0.98, quality));
  const batchRecipe: ProPhotoRecipe = {
    ...cloneRecipe(recipe),
    cloneStrokes: [],
    warpEnabled: false,
  };

  for (let i = 0; i < items.length; i++) {
    onProgress?.(i + 1, items.length);
    const item = items[i];
    const { canvas } = renderProPhotoCanvas(item.image, batchRecipe, {
      maxDimension: 2048,
      customOverlayImg,
    });
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, format, q)
    );
    if (!blob) continue;
    const base =
      item.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") || `photo-${i + 1}`;
    zip.file(`${String(i + 1).padStart(2, "0")}-${base}-pro.${ext}`, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `pro-photo-batch-${items.length}-anh.zip`);
}
