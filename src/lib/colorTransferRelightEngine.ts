import JSZip from "jszip";
import { downloadBlobFile } from "./logoImageLabEngine";

/* ============================================================================
 * 1. CIE L*a*b* REINHARD STATISTICAL COLOR TRANSFER + .CUBE 3D LUT EXPORTER
 * ============================================================================ */

export interface LabStats {
  meanL: number;
  meanA: number;
  meanB: number;
  stdL: number;
  stdA: number;
  stdB: number;
}

export interface CinemaRefPreset {
  id: string;
  label: string;
  palette: [string, string, string];
  stats: LabStats;
}

export const CINEMA_REF_PRESETS: CinemaRefPreset[] = [
  {
    id: "wong-kar-wai",
    label: "Wong Kar-wai Neon",
    palette: ["#154338", "#D98A2B", "#8C2D19"],
    stats: { meanL: 44, meanA: 6, meanB: 16, stdL: 22, stdA: 15, stdB: 18 },
  },
  {
    id: "vogue-warm",
    label: "Vogue Warm Editorial",
    palette: ["#2E241E", "#C49A6C", "#F2E6D8"],
    stats: { meanL: 56, meanA: 5, meanB: 14, stdL: 24, stdA: 9, stdB: 13 },
  },
  {
    id: "nordic-ice",
    label: "Nordic Cold Cinema",
    palette: ["#162633", "#5A86A1", "#D8E6EE"],
    stats: { meanL: 52, meanA: -5, meanB: -12, stdL: 23, stdA: 8, stdB: 12 },
  },
  {
    id: "kodak-gold",
    label: "Kodak Gold 200 Nắng chiều",
    palette: ["#3B2614", "#D99B38", "#FBE4A4"],
    stats: { meanL: 58, meanA: 8, meanB: 24, stdL: 21, stdA: 11, stdB: 16 },
  },
  {
    id: "emerald-luxury",
    label: "Emerald Forest Luxury",
    palette: ["#0B3818", "#2B6E3E", "#DFD3B8"],
    stats: { meanL: 46, meanA: -11, meanB: 10, stdL: 23, stdA: 12, stdB: 13 },
  },
];

// Fast sRGB (0..255) <-> CIE L*a*b* conversions (D65 illuminant)
function srgbToLinear(c255: number): number {
  const c = c255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(lin: number): number {
  const c = Math.max(0, Math.min(1, lin));
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(s * 255)));
}

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

function labFInv(t: number): number {
  const t3 = t * t * t;
  return t3 > 0.008856 ? t3 : (t - 16 / 116) / 7.787;
}

export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const x = (lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375) / 0.95047;
  const y = lr * 0.2126729 + lg * 0.7151522 + lb * 0.072175;
  const z = (lr * 0.0193339 + lg * 0.119192 + lb * 0.9503041) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function labToRgb(L: number, a: number, b: number): [number, number, number] {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;

  const x = 0.95047 * labFInv(fx);
  const y = labFInv(fy);
  const z = 1.08883 * labFInv(fz);

  const lr = x * 3.2404542 + y * -1.5371385 + z * -0.4985314;
  const lg = x * -0.969266 + y * 1.8760108 + z * 0.041556;
  const lb = x * 0.0556434 + y * -0.2040259 + z * 1.0572252;

  return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
}

export function computeImageLabStats(source: HTMLImageElement | HTMLCanvasElement): LabStats {
  const w = 160;
  const rawW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const rawH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const h = Math.max(16, Math.round((rawH / Math.max(1, rawW)) * w));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return { meanL: 50, meanA: 0, meanB: 0, stdL: 20, stdA: 10, stdB: 10 };
  ctx.drawImage(source, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;

  const n = w * h;
  const Ls = new Float32Array(n);
  const As = new Float32Array(n);
  const Bs = new Float32Array(n);
  let sumL = 0;
  let sumA = 0;
  let sumB = 0;

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    const [L, A, B] = rgbToLab(data[p], data[p + 1], data[p + 2]);
    Ls[i] = L;
    As[i] = A;
    Bs[i] = B;
    sumL += L;
    sumA += A;
    sumB += B;
  }

  const meanL = sumL / n;
  const meanA = sumA / n;
  const meanB = sumB / n;

  let varL = 0;
  let varA = 0;
  let varB = 0;
  for (let i = 0; i < n; i++) {
    varL += (Ls[i] - meanL) ** 2;
    varA += (As[i] - meanA) ** 2;
    varB += (Bs[i] - meanB) ** 2;
  }

  return {
    meanL,
    meanA,
    meanB,
    stdL: Math.max(4, Math.sqrt(varL / n)),
    stdA: Math.max(3, Math.sqrt(varA / n)),
    stdB: Math.max(3, Math.sqrt(varB / n)),
  };
}

function transferRgbPixel(
  r: number,
  g: number,
  b: number,
  srcStats: LabStats,
  refStats: LabStats,
  strength: number,
  preserveLuma: boolean
): [number, number, number] {
  const [L, A, B] = rgbToLab(r, g, b);
  const ratioL = Math.max(0.55, Math.min(1.65, refStats.stdL / srcStats.stdL));
  const ratioA = Math.max(0.45, Math.min(1.85, refStats.stdA / srcStats.stdA));
  const ratioB = Math.max(0.45, Math.min(1.85, refStats.stdB / srcStats.stdB));

  const targetL = preserveLuma ? L : (L - srcStats.meanL) * ratioL + refStats.meanL;
  const targetA = (A - srcStats.meanA) * ratioA + refStats.meanA;
  const targetB = (B - srcStats.meanB) * ratioB + refStats.meanB;

  const outL = L + (targetL - L) * strength;
  const outA = A + (targetA - A) * strength;
  const outB = B + (targetB - B) * strength;

  return labToRgb(
    Math.max(0, Math.min(100, outL)),
    Math.max(-110, Math.min(110, outA)),
    Math.max(-110, Math.min(110, outB))
  );
}

export function renderColorTransferCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  srcStats: LabStats,
  refStats: LabStats,
  strengthPct: number,
  preserveLuma: boolean,
  maxDim = 1200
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

  const strength = Math.max(0, Math.min(1, strengthPct / 100));
  if (strength <= 0.005) return c;

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const [nr, ng, nb] = transferRgbPixel(
      d[i],
      d[i + 1],
      d[i + 2],
      srcStats,
      refStats,
      strength,
      preserveLuma
    );
    d[i] = nr;
    d[i + 1] = ng;
    d[i + 2] = nb;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Generates an industry-standard 17x17x17 .CUBE 3D LUT file compatible with
 * CapCut, Premiere Pro, DaVinci Resolve, Final Cut Pro, and Photoshop.
 */
export function exportCube3dLutFile(
  title: string,
  srcStats: LabStats,
  refStats: LabStats,
  strengthPct: number,
  preserveLuma: boolean
): void {
  const size = 17;
  const strength = Math.max(0, Math.min(1, strengthPct / 100));
  const safeTitle = title.replace(/[^a-zA-Z0-9 _-]+/g, "").trim() || "ROAR_Color_Transfer";
  const lines: string[] = [
    `TITLE "${safeTitle}"`,
    `# Generated 100% locally by ROAR Motion Studio`,
    `LUT_3D_SIZE ${size}`,
    `DOMAIN_MIN 0.0 0.0 0.0`,
    `DOMAIN_MAX 1.0 1.0 1.0`,
  ];

  // .CUBE standard order: Red varies fastest, then Green, then Blue
  for (let bIdx = 0; bIdx < size; bIdx++) {
    const b255 = Math.round((bIdx / (size - 1)) * 255);
    for (let gIdx = 0; gIdx < size; gIdx++) {
      const g255 = Math.round((gIdx / (size - 1)) * 255);
      for (let rIdx = 0; rIdx < size; rIdx++) {
        const r255 = Math.round((rIdx / (size - 1)) * 255);
        const [or, og, ob] = transferRgbPixel(
          r255,
          g255,
          b255,
          srcStats,
          refStats,
          strength,
          preserveLuma
        );
        lines.push(`${(or / 255).toFixed(6)} ${(og / 255).toFixed(6)} ${(ob / 255).toFixed(6)}`);
      }
    }
  }

  const blob = new Blob([lines.join("\n") + "\n"], { type: "text/plain;charset=utf-8" });
  const slug = safeTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "roar-lut";
  downloadBlobFile(blob, `${slug}-17pt.cube`);
}

/* ============================================================================
 * 2. OBJECT RECOLOR (SHADOW-PRESERVING) & 6-COLORWAY GENERATOR
 * ============================================================================ */

export interface ObjectRecolorConfig {
  pickedHex: string; // e.g. "#2E7D32"
  toleranceDeg: number; // 12..65 hue radius
  targetHue: number; // 0..360
  targetSatBoost: number; // -60..80
  targetLightShift: number; // -40..40
  strength: number; // 0..100
}

export interface ColorwayVariant {
  id: string;
  label: string;
  hex: string;
  hue: number;
  satBoost: number;
  lightShift: number;
}

export const COMMERCIAL_COLORWAYS: ColorwayVariant[] = [
  { id: "forest", label: "Xanh Rừng ROAR", hex: "#145A18", hue: 124, satBoost: 12, lightShift: -8 },
  { id: "crimson", label: "Đỏ Đô Sang trọng", hex: "#9B1C2E", hue: 351, satBoost: 18, lightShift: -6 },
  { id: "terracotta", label: "Cam Đất Gốm", hex: "#C85A32", hue: 16, satBoost: 15, lightShift: 0 },
  { id: "navy", label: "Xanh Navy Cổ điển", hex: "#1D3C6A", hue: 216, satBoost: 14, lightShift: -10 },
  { id: "amber-gold", label: "Vàng Đồng Ấm", hex: "#C89328", hue: 40, satBoost: 22, lightShift: 4 },
  { id: "lavender", label: "Tím Pastel Hiện đại", hex: "#7B5EA7", hue: 264, satBoost: 4, lightShift: 6 },
];

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16);
  if (Number.isNaN(n)) return [46, 125, 50];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHslUnit(r: number, g: number, b: number): [number, number, number] {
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

function hslUnitToRgb(hDeg: number, s: number, l: number): [number, number, number] {
  if (s <= 0.0001) return [l, l, l];
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const h2r = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [h2r(h + 1 / 3), h2r(h), h2r(h - 1 / 3)];
}

export function renderObjectRecolorCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  cfg: ObjectRecolorConfig,
  maxDim = 1200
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

  const strength = Math.max(0, Math.min(1, cfg.strength / 100));
  if (strength <= 0.005) return c;

  const [pr, pg, pb] = hexToRgbTuple(cfg.pickedHex);
  const [pickH, pickS] = rgbToHslUnit(pr / 255, pg / 255, pb / 255);
  const tol = Math.max(8, cfg.toleranceDeg);
  const minSat = Math.max(0.06, pickS * 0.22);

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const [hh, ss, ll] = rgbToHslUnit(r, g, b);
    if (ss < minSat) continue;

    let dist = Math.abs(hh - pickH);
    if (dist > 180) dist = 360 - dist;
    if (dist >= tol) continue;

    // Smooth feather falloff on hue & saturation boundaries -> keeps natural shadows & folds!
    const hueWeight = 0.5 * (1 + Math.cos((dist / tol) * Math.PI));
    const satWeight = Math.min(1, (ss - minSat) / 0.14);
    const wgt = hueWeight * satWeight * strength;

    const newS = Math.max(0, Math.min(1, ss * (1 + cfg.targetSatBoost / 100)));
    // Preserve natural shadow & highlight luminance curvature
    const shadowGuard = 1 - Math.abs(ll - 0.5) * 1.4;
    const newL = Math.max(
      0.02,
      Math.min(0.98, ll + (cfg.targetLightShift / 100) * 0.32 * Math.max(0.25, shadowGuard))
    );
    const [nr, ng, nb] = hslUnitToRgb(cfg.targetHue, newS, newL);

    d[i] = Math.round((r + (nr - r) * wgt) * 255);
    d[i + 1] = Math.round((g + (ng - g) * wgt) * 255);
    d[i + 2] = Math.round((b + (nb - b) * wgt) * 255);
  }

  ctx.putImageData(img, 0, 0);
  return c;
}

export async function exportSixColorwaysZip(
  source: HTMLImageElement | HTMLCanvasElement,
  baseCfg: ObjectRecolorConfig,
  brandName = "product"
): Promise<void> {
  const zip = new JSZip();
  const slug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "colorway";

  // Also build a 3x2 Contact Sheet PNG
  const thumbs: Array<{ label: string; hex: string; canvas: HTMLCanvasElement }> = [];

  for (let i = 0; i < COMMERCIAL_COLORWAYS.length; i++) {
    const cw = COMMERCIAL_COLORWAYS[i];
    const rendered = renderObjectRecolorCanvas(
      source,
      {
        ...baseCfg,
        targetHue: cw.hue,
        targetSatBoost: cw.satBoost,
        targetLightShift: cw.lightShift,
        strength: Math.max(75, baseCfg.strength),
      },
      1400
    );
    thumbs.push({ label: cw.label, hex: cw.hex, canvas: rendered });
    const blob = await new Promise<Blob | null>((resolve) =>
      rendered.toBlob(resolve, "image/jpeg", 0.93)
    );
    if (blob) {
      zip.file(`${String(i + 1).padStart(2, "0")}-${slug}-${cw.id}.jpg`, blob);
    }
  }

  // Render 3x2 Colorway Board sheet
  const cellW = 540;
  const cellH = 420;
  const pad = 28;
  const headerH = 88;
  const board = document.createElement("canvas");
  board.width = pad * 4 + cellW * 3;
  board.height = headerH + pad * 3 + cellH * 2;
  const bCtx = board.getContext("2d");
  if (bCtx) {
    bCtx.fillStyle = "#F7F7F4";
    bCtx.fillRect(0, 0, board.width, board.height);
    bCtx.fillStyle = "#141714";
    bCtx.font = '800 30px "Plus Jakarta Sans", system-ui, sans-serif';
    bCtx.fillText(`BỘ 6 PHỐI MÀU THƯƠNG HIỆU — ${brandName.toUpperCase()}`, pad, 54);

    thumbs.forEach((t, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = pad + col * (cellW + pad);
      const y = headerH + row * (cellH + pad);
      bCtx.fillStyle = "#FFFFFF";
      bCtx.fillRect(x, y, cellW, cellH);
      const imgH = cellH - 52;
      const sc = Math.min(cellW / t.canvas.width, imgH / t.canvas.height);
      const dw = t.canvas.width * sc;
      const dh = t.canvas.height * sc;
      bCtx.drawImage(t.canvas, x + (cellW - dw) / 2, y + (imgH - dh) / 2, dw, dh);
      bCtx.fillStyle = t.hex;
      bCtx.fillRect(x + 14, y + imgH + 14, 24, 24);
      bCtx.fillStyle = "#141714";
      bCtx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
      bCtx.fillText(t.label, x + 48, y + imgH + 32);
    });

    const boardBlob = await new Promise<Blob | null>((resolve) =>
      board.toBlob(resolve, "image/png")
    );
    if (boardBlob) zip.file(`00-bang-tong-hop-6-phoi-mau.png`, boardBlob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `${slug}-6-colorways.zip`);
}

/* ============================================================================
 * 3. 3D STUDIO RELIGHTING (SOBEL SURFACE NORMAL MAP + 2 VIRTUAL LAMPS)
 * ============================================================================ */

export interface StudioLamp {
  enabled: boolean;
  x: number; // 0..1
  y: number; // 0..1
  z: number; // 0.12..0.85 height above photo plane
  color: string; // hex
  intensity: number; // 0..200
  radius: number; // 0.25..1.4
}

export interface RelightConfig {
  ambient: number; // 15..110 (%)
  reliefDepth: number; // 0..100 surface bump response
  specular: number; // 0..100 glossy sheen
  keyLight: StudioLamp;
  rimLight: StudioLamp;
}

export const RELIGHT_PRESETS: Array<{ id: string; label: string; config: RelightConfig }> = [
  {
    id: "luxury-studio",
    label: "Studio Sang trọng",
    config: {
      ambient: 58,
      reliefDepth: 48,
      specular: 34,
      keyLight: {
        enabled: true,
        x: 0.28,
        y: 0.26,
        z: 0.36,
        color: "#FFF1D6",
        intensity: 118,
        radius: 0.85,
      },
      rimLight: {
        enabled: true,
        x: 0.84,
        y: 0.68,
        z: 0.28,
        color: "#6BC5FF",
        intensity: 64,
        radius: 0.68,
      },
    },
  },
  {
    id: "golden-sunset",
    label: "Nắng xiên Hoàng hôn",
    config: {
      ambient: 48,
      reliefDepth: 55,
      specular: 40,
      keyLight: {
        enabled: true,
        x: 0.16,
        y: 0.22,
        z: 0.26,
        color: "#FF9F43",
        intensity: 140,
        radius: 0.92,
      },
      rimLight: {
        enabled: true,
        x: 0.85,
        y: 0.78,
        z: 0.32,
        color: "#FF5E7E",
        intensity: 75,
        radius: 0.75,
      },
    },
  },
  {
    id: "neon-cyber",
    label: "Neon Sân khấu",
    config: {
      ambient: 34,
      reliefDepth: 68,
      specular: 55,
      keyLight: {
        enabled: true,
        x: 0.22,
        y: 0.38,
        z: 0.28,
        color: "#00E5FF",
        intensity: 145,
        radius: 0.78,
      },
      rimLight: {
        enabled: true,
        x: 0.8,
        y: 0.32,
        z: 0.28,
        color: "#FF2E93",
        intensity: 140,
        radius: 0.78,
      },
    },
  },
  {
    id: "dramatic-spot",
    label: "Đèn rọi Kịch tính",
    config: {
      ambient: 26,
      reliefDepth: 62,
      specular: 45,
      keyLight: {
        enabled: true,
        x: 0.5,
        y: 0.35,
        z: 0.34,
        color: "#FFFFFF",
        intensity: 155,
        radius: 0.62,
      },
      rimLight: {
        enabled: false,
        x: 0.82,
        y: 0.72,
        z: 0.3,
        color: "#FFE082",
        intensity: 0,
        radius: 0.65,
      },
    },
  },
];

export function render3dRelightCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  cfg: RelightConfig,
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

  // Build luminance heightmap for Sobel surface normal estimation
  const luma = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    luma[i] = (0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]) / 255;
  }

  const bumpStrength = (cfg.reliefDepth / 100) * 4.2;
  const amb = cfg.ambient / 100;
  const specAmt = (cfg.specular / 100) * 0.65;

  const activeLamps = [cfg.keyLight, cfg.rimLight]
    .filter((l) => l.enabled && l.intensity > 0)
    .map((l) => {
      const [lr, lg, lb] = hexToRgbTuple(l.color);
      return {
        lx: l.x,
        ly: l.y,
        lz: Math.max(0.1, l.z),
        r: lr / 255,
        g: lg / 255,
        b: lb / 255,
        intensity: l.intensity / 100,
        invRad2: 1 / Math.max(0.05, l.radius * l.radius),
      };
    });

  const aspect = w / Math.max(1, h);

  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(h - 1, y + 1);
    const nyCoord = y / h;

    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(w - 1, x + 1);
      const nxCoord = x / w;

      // Sobel gradients -> surface normal
      const gx =
        luma[ym * w + xp] +
        2 * luma[y * w + xp] +
        luma[yp * w + xp] -
        (luma[ym * w + xm] + 2 * luma[y * w + xm] + luma[yp * w + xm]);
      const gy =
        luma[yp * w + xm] +
        2 * luma[yp * w + x] +
        luma[yp * w + xp] -
        (luma[ym * w + xm] + 2 * luma[ym * w + x] + luma[ym * w + xp]);

      let nx = -gx * bumpStrength;
      let ny = -gy * bumpStrength;
      let nz = 1.0;
      const nLen = Math.hypot(nx, ny, nz);
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;

      let litR = amb;
      let litG = amb;
      let litB = amb;
      let addSpecR = 0;
      let addSpecG = 0;
      let addSpecB = 0;

      for (const lamp of activeLamps) {
        const dx = (lamp.lx - nxCoord) * aspect;
        const dy = lamp.ly - nyCoord;
        const dz = lamp.lz;
        const dist2 = dx * dx + dy * dy;
        const atten = 1 / (1 + dist2 * lamp.invRad2 * 2.4);
        const lLen = Math.hypot(dx, dy, dz);
        const ldx = dx / lLen;
        const ldy = dy / lLen;
        const ldz = dz / lLen;

        const ndotl = Math.max(0, nx * ldx + ny * ldy + nz * ldz);
        const diff = ndotl * lamp.intensity * atten;
        litR += diff * lamp.r;
        litG += diff * lamp.g;
        litB += diff * lamp.b;

        if (specAmt > 0 && ndotl > 0) {
          // Blinn-Phong half vector with view=(0,0,1)
          const hx = ldx;
          const hy = ldy;
          const hz = ldz + 1;
          const hLen = Math.hypot(hx, hy, hz);
          const ndoth = Math.max(0, (nx * hx + ny * hy + nz * hz) / hLen);
          const spec = Math.pow(ndoth, 18) * specAmt * lamp.intensity * atten;
          addSpecR += spec * lamp.r * 255;
          addSpecG += spec * lamp.g * 255;
          addSpecB += spec * lamp.b * 255;
        }
      }

      const p = (y * w + x) * 4;
      d[p] = Math.max(0, Math.min(255, Math.round(d[p] * litR + addSpecR)));
      d[p + 1] = Math.max(0, Math.min(255, Math.round(d[p + 1] * litG + addSpecG)));
      d[p + 2] = Math.max(0, Math.min(255, Math.round(d[p + 2] * litB + addSpecB)));
    }
  }

  ctx.putImageData(img, 0, 0);
  return c;
}
