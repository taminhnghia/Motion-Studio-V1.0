import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";

export interface ExtractedColor {
  hex: string;
  r: number;
  g: number;
  b: number;
  ratio: number; // 0..1
}

export interface VectorizeOptions {
  colorCount: 1 | 2 | 4 | 6;
  monoColor?: string;
  smoothness: number; // 0..100 (controls RDP epsilon & quadratic curve smoothing)
  detailLevel: "low" | "medium" | "high";
  smoothCurves: boolean;
}

export interface VectorizeResult {
  svgString: string;
  pathCount: number;
  layerColors: string[];
  width: number;
  height: number;
  byteSize: number;
}

export interface UpscaleOptions {
  scale: 2 | 3 | 4;
  defringeStrength: number; // 0..100
  sharpenAmount: number; // 0..100
  alphaTighten: number; // 0..100
}

export type BrandVariantKind = "original" | "white" | "black" | "gold";

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [13, 79, 9];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorDistSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
}

function cropTightLogoCanvas(logo: SegmentedLogo, maxDim = 640): HTMLCanvasElement {
  const { x, y, w, h } = logo.bounds;
  const scale = Math.min(1, maxDim / Math.max(1, w, h));
  const dw = Math.max(1, Math.round(w * scale));
  const dh = Math.max(1, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = dw;
  c.height = dh;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logo.fullCanvas, x, y, w, h, 0, 0, dw, dh);
  }
  return c;
}

/**
 * Extract top dominant palette colors from a segmented logo via deterministic k-means clustering.
 */
export function extractDominantPalette(
  logo: SegmentedLogo,
  maxColors = 5
): ExtractedColor[] {
  const c = cropTightLogoCanvas(logo, 200);
  const ctx = c.getContext("2d");
  if (!ctx) return [];
  const { data } = ctx.getImageData(0, 0, c.width, c.height);

  const samples: Array<[number, number, number]> = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] >= 120) {
      samples.push([data[i], data[i + 1], data[i + 2]]);
    }
  }
  if (samples.length === 0) return [];

  // Deterministic farthest-point seed initialization
  const k = Math.min(maxColors, Math.max(1, samples.length));
  const centroids: Array<[number, number, number]> = [samples[0]];
  while (centroids.length < k) {
    let bestIdx = 0;
    let bestDist = -1;
    const step = Math.max(1, Math.floor(samples.length / 800));
    for (let i = 0; i < samples.length; i += step) {
      const [r, g, b] = samples[i];
      let minD = Infinity;
      for (const [cr, cg, cb] of centroids) {
        const d = colorDistSq(r, g, b, cr, cg, cb);
        if (d < minD) minD = d;
      }
      if (minD > bestDist) {
        bestDist = minD;
        bestIdx = i;
      }
    }
    if (bestDist < 120) break; // Colors already very close
    centroids.push([...samples[bestIdx]]);
  }

  // 8 iterations of k-means
  const counts = new Int32Array(centroids.length);
  for (let iter = 0; iter < 8; iter++) {
    const sumR = new Float64Array(centroids.length);
    const sumG = new Float64Array(centroids.length);
    const sumB = new Float64Array(centroids.length);
    counts.fill(0);

    for (let i = 0; i < samples.length; i++) {
      const [r, g, b] = samples[i];
      let best = 0;
      let bestD = Infinity;
      for (let j = 0; j < centroids.length; j++) {
        const [cr, cg, cb] = centroids[j];
        const d = colorDistSq(r, g, b, cr, cg, cb);
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
      sumR[best] += r;
      sumG[best] += g;
      sumB[best] += b;
      counts[best]++;
    }

    for (let j = 0; j < centroids.length; j++) {
      if (counts[j] > 0) {
        centroids[j] = [
          sumR[j] / counts[j],
          sumG[j] / counts[j],
          sumB[j] / counts[j],
        ];
      }
    }
  }

  const total = samples.length;
  const results: ExtractedColor[] = [];
  for (let j = 0; j < centroids.length; j++) {
    if (counts[j] < Math.max(8, total * 0.012)) continue;
    const [r, g, b] = centroids[j];
    const hex = rgbToHex(r, g, b);
    if (results.some((item) => item.hex === hex)) continue;
    results.push({
      hex,
      r: clampByte(r),
      g: clampByte(g),
      b: clampByte(b),
      ratio: counts[j] / total,
    });
  }

  results.sort((a, b) => b.ratio - a.ratio);
  return results.slice(0, maxColors);
}

/**
 * Recolor a logo cleanly by mapping pixels belonging to each dominant palette cluster to a target color.
 */
export function renderRecoloredLogo(
  logo: SegmentedLogo,
  palette: ExtractedColor[],
  remap: Record<string, string>,
  maxDim = 1200
): HTMLCanvasElement {
  const c = cropTightLogoCanvas(logo, maxDim);
  const ctx = c.getContext("2d");
  if (!ctx || palette.length === 0) return c;

  const hasChanges = palette.some(
    (p) => remap[p.hex] && remap[p.hex].toUpperCase() !== p.hex.toUpperCase()
  );
  if (!hasChanges) return c;

  const targetRgb = palette.map((p) => {
    const mapped = remap[p.hex] || p.hex;
    return hexToRgb(mapped);
  });

  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 4) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    let bestIdx = 0;
    let bestD = Infinity;
    for (let j = 0; j < palette.length; j++) {
      const p = palette[j];
      const dist = colorDistSq(r, g, b, p.r, p.g, p.b);
      if (dist < bestD) {
        bestD = dist;
        bestIdx = j;
      }
    }

    const srcP = palette[bestIdx];
    const mappedHex = remap[srcP.hex];
    if (!mappedHex || mappedHex.toUpperCase() === srcP.hex.toUpperCase()) continue;

    const [tr, tg, tb] = targetRgb[bestIdx];
    // Preserve subtle shading delta from cluster center
    const srcLum = srcP.r * 0.299 + srcP.g * 0.587 + srcP.b * 0.114;
    const pxLum = r * 0.299 + g * 0.587 + b * 0.114;
    const deltaLum = Math.max(-42, Math.min(42, (pxLum - srcLum) * 0.65));

    d[i] = clampByte(tr + deltaLum);
    d[i + 1] = clampByte(tg + deltaLum);
    d[i + 2] = clampByte(tb + deltaLum);
  }

  ctx.putImageData(img, 0, 0);
  return c;
}

/**
 * Render one of the 4 standard commercial brand lockup variants (Original, Inverted White, Mono Black, Gold Foil).
 */
export function renderBrandVariantCanvas(
  sourceCanvas: HTMLCanvasElement,
  kind: BrandVariantKind
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = sourceCanvas.width;
  c.height = sourceCanvas.height;
  const ctx = c.getContext("2d");
  if (!ctx) return sourceCanvas;

  if (kind === "original") {
    ctx.drawImage(sourceCanvas, 0, 0);
    return c;
  }

  ctx.drawImage(sourceCanvas, 0, 0);
  ctx.globalCompositeOperation = "source-in";

  if (kind === "white") {
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, c.width, c.height);
  } else if (kind === "black") {
    ctx.fillStyle = "#141714";
    ctx.fillRect(0, 0, c.width, c.height);
  } else if (kind === "gold") {
    const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
    grad.addColorStop(0, "#9A742B");
    grad.addColorStop(0.28, "#E8C97E");
    grad.addColorStop(0.5, "#FFF0B8");
    grad.addColorStop(0.75, "#C89D46");
    grad.addColorStop(1, "#7C5A1C");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, c.width, c.height);
  }

  ctx.globalCompositeOperation = "source-over";
  return c;
}

/**
 * Smart multi-pass Upscale (2x-4x) + Edge Defringe + Unsharp Mask Sharpening.
 */
export function renderUpscaledDefringedLogo(
  logo: SegmentedLogo,
  options: UpscaleOptions
): { beforeCanvas: HTMLCanvasElement; afterCanvas: HTMLCanvasElement } {
  const { x, y, w, h } = logo.bounds;
  const maxOut = 3200;
  const rawTargetW = Math.round(w * options.scale);
  const rawTargetH = Math.round(h * options.scale);
  const clampFactor = Math.min(1, maxOut / Math.max(1, rawTargetW, rawTargetH));
  const targetW = Math.max(64, Math.round(rawTargetW * clampFactor));
  const targetH = Math.max(64, Math.round(rawTargetH * clampFactor));

  // Before baseline (single-step raw crop scaled for side-by-side comparison)
  const beforeCanvas = document.createElement("canvas");
  beforeCanvas.width = targetW;
  beforeCanvas.height = targetH;
  const bCtx = beforeCanvas.getContext("2d");
  if (bCtx) {
    bCtx.imageSmoothingEnabled = true;
    bCtx.imageSmoothingQuality = "low";
    bCtx.drawImage(logo.fullCanvas, x, y, w, h, 0, 0, targetW, targetH);
  }

  // Step 1: Work on source crop and apply alpha edge defringe (color decontamination)
  let work = document.createElement("canvas");
  work.width = Math.max(1, w);
  work.height = Math.max(1, h);
  const wCtx = work.getContext("2d");
  if (wCtx) {
    wCtx.drawImage(logo.fullCanvas, x, y, w, h, 0, 0, w, h);
    if (options.defringeStrength > 0 || options.alphaTighten > 0) {
      const img = wCtx.getImageData(0, 0, work.width, work.height);
      applyEdgeDefringe(
        img.data,
        work.width,
        work.height,
        options.defringeStrength / 100,
        options.alphaTighten / 100
      );
      wCtx.putImageData(img, 0, 0);
    }
  }

  // Step 2: Progressive multi-pass upscaling (<= 1.5x per pass reduces aliasing)
  while (work.width < targetW || work.height < targetH) {
    const nextW = Math.min(targetW, Math.max(work.width + 1, Math.round(work.width * 1.45)));
    const nextH = Math.min(targetH, Math.max(work.height + 1, Math.round(work.height * 1.45)));
    const next = document.createElement("canvas");
    next.width = nextW;
    next.height = nextH;
    const nCtx = next.getContext("2d");
    if (nCtx) {
      nCtx.imageSmoothingEnabled = true;
      nCtx.imageSmoothingQuality = "high";
      nCtx.drawImage(work, 0, 0, nextW, nextH);
    }
    work = next;
  }

  // Step 3: Unsharp mask sharpening + final crisp edge pass
  const fCtx = work.getContext("2d");
  if (fCtx && options.sharpenAmount > 0) {
    const img = fCtx.getImageData(0, 0, work.width, work.height);
    applyUnsharpMask(img.data, work.width, work.height, (options.sharpenAmount / 100) * 1.35);
    fCtx.putImageData(img, 0, 0);
  }

  return { beforeCanvas, afterCanvas: work };
}

function applyEdgeDefringe(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  defringe: number,
  tighten: number
): void {
  const copy = new Uint8ClampedArray(data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      const a = copy[idx + 3];
      if (a === 0 || a === 255) continue;

      // Semi-transparent edge pixel: borrow color from strongest interior neighbor
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let weightSum = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const nIdx = (ny * w + nx) * 4;
          const na = copy[nIdx + 3];
          if (na > 215) {
            const wt = na / (1 + Math.abs(dx) + Math.abs(dy));
            sumR += copy[nIdx] * wt;
            sumG += copy[nIdx + 1] * wt;
            sumB += copy[nIdx + 2] * wt;
            weightSum += wt;
          }
        }
      }

      if (weightSum > 0 && defringe > 0) {
        const nr = sumR / weightSum;
        const ng = sumG / weightSum;
        const nb = sumB / weightSum;
        data[idx] = clampByte(copy[idx] * (1 - defringe) + nr * defringe);
        data[idx + 1] = clampByte(copy[idx + 1] * (1 - defringe) + ng * defringe);
        data[idx + 2] = clampByte(copy[idx + 2] * (1 - defringe) + nb * defringe);
      }

      if (tighten > 0) {
        const norm = a / 255;
        const shifted = (norm - 0.14 * tighten) / Math.max(0.25, 1 - 0.28 * tighten);
        data[idx + 3] = clampByte(Math.max(0, Math.min(1, shifted)) * 255);
      }
    }
  }
}

function applyUnsharpMask(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  amount: number
): void {
  const src = new Uint8ClampedArray(data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] < 24) continue;

      const top = ((y - 1) * w + x) * 4;
      const bot = ((y + 1) * w + x) * 4;
      const lft = (y * w + (x - 1)) * 4;
      const rgt = (y * w + (x + 1)) * 4;

      for (let c = 0; c < 3; c++) {
        const blur = (src[idx + c] * 4 + src[top + c] + src[bot + c] + src[lft + c] + src[rgt + c]) / 8;
        const sharp = src[idx + c] + (src[idx + c] - blur) * amount;
        data[idx + c] = clampByte(sharp);
      }
    }
  }
}

/* ============================================================================
 * BITMAP -> CLEAN SVG VECTORIZER
 * Directed-boundary contour tracer + Ramer-Douglas-Peucker + Quadratic smoothing
 * ============================================================================ */

interface Pt {
  x: number;
  y: number;
}

function pointLineDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdpSimplify(pts: Pt[], epsilon: number): Pt[] {
  if (pts.length <= 3) return pts;
  let maxDist = 0;
  let maxIdx = 0;
  const first = pts[0];
  const last = pts[pts.length - 1];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = pointLineDist(pts[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, maxIdx + 1), epsilon);
    const right = rdpSimplify(pts.slice(maxIdx), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function simplifyClosedLoop(loop: Pt[], epsilon: number): Pt[] {
  if (loop.length < 4) return loop;
  // Find farthest vertex from loop[0] to split closed polygon cleanly
  let splitIdx = Math.floor(loop.length / 2);
  let maxD = -1;
  for (let i = 1; i < loop.length; i++) {
    const d = Math.hypot(loop[i].x - loop[0].x, loop[i].y - loop[0].y);
    if (d > maxD) {
      maxD = d;
      splitIdx = i;
    }
  }
  const part1 = rdpSimplify(loop.slice(0, splitIdx + 1), epsilon);
  const part2 = rdpSimplify([...loop.slice(splitIdx), loop[0]], epsilon);
  const merged = part1.slice(0, -1).concat(part2.slice(0, -1));
  return merged.length >= 3 ? merged : loop.slice(0, 3);
}

function traceBinaryMaskToSvgPath(
  mask: Uint8Array,
  w: number,
  h: number,
  epsilon: number,
  smoothCurves: boolean
): { d: string; loopCount: number } {
  // Build directed boundary edges around filled pixels (clockwise outer, counter-clockwise holes)
  const outgoing = new Map<number, number[]>();
  const stride = w + 1;
  const key = (x: number, y: number) => y * stride + x;

  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const from = key(x1, y1);
    const to = key(x2, y2);
    const list = outgoing.get(from);
    if (list) list.push(to);
    else outgoing.set(from, [to]);
  };

  const filled = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!filled(x, y)) continue;
      if (!filled(x, y - 1)) addEdge(x, y, x + 1, y);
      if (!filled(x + 1, y)) addEdge(x + 1, y, x + 1, y + 1);
      if (!filled(x, y + 1)) addEdge(x + 1, y + 1, x, y + 1);
      if (!filled(x - 1, y)) addEdge(x, y + 1, x, y);
    }
  }

  const loops: Pt[][] = [];
  for (const [startNode, targets] of outgoing.entries()) {
    while (targets.length > 0) {
      const nextNode = targets.pop()!;
      const rawPts: Pt[] = [
        { x: startNode % stride, y: Math.floor(startNode / stride) },
      ];
      let prev = startNode;
      let curr = nextNode;
      let guard = 0;

      while (curr !== startNode && guard < w * h * 4) {
        guard++;
        const cx = curr % stride;
        const cy = Math.floor(curr / stride);
        rawPts.push({ x: cx, y: cy });

        const list = outgoing.get(curr);
        if (!list || list.length === 0) break;

        // Prefer right-turn at saddle vertices for clean non-crossing loops
        let pickIdx = list.length - 1;
        if (list.length > 1) {
          const px = prev % stride;
          const py = Math.floor(prev / stride);
          const inDx = cx - px;
          const inDy = cy - py;
          for (let i = 0; i < list.length; i++) {
            const nx = list[i] % stride;
            const ny = Math.floor(list[i] / stride);
            const outDx = nx - cx;
            const outDy = ny - cy;
            // Right turn cross product
            if (inDx * outDy - inDy * outDx > 0) {
              pickIdx = i;
              break;
            }
          }
        }
        prev = curr;
        curr = list.splice(pickIdx, 1)[0];
      }

      if (rawPts.length >= 4) {
        // Remove collinear grid runs before RDP
        const compact: Pt[] = [];
        const n = rawPts.length;
        for (let i = 0; i < n; i++) {
          const a = rawPts[(i - 1 + n) % n];
          const b = rawPts[i];
          const c = rawPts[(i + 1) % n];
          if ((b.x - a.x) * (c.y - b.y) !== (b.y - a.y) * (c.x - b.x)) {
            compact.push(b);
          }
        }
        if (compact.length >= 3) {
          loops.push(simplifyClosedLoop(compact, epsilon));
        }
      }
    }
  }

  const fmt = (n: number) => Number(n.toFixed(1));
  const parts: string[] = [];

  for (const pts of loops) {
    if (pts.length < 3) continue;
    if (!smoothCurves || pts.length < 4) {
      let s = `M${fmt(pts[0].x)} ${fmt(pts[0].y)}`;
      for (let i = 1; i < pts.length; i++) {
        s += `L${fmt(pts[i].x)} ${fmt(pts[i].y)}`;
      }
      parts.push(`${s}Z`);
    } else {
      const n = pts.length;
      const mid0x = (pts[n - 1].x + pts[0].x) * 0.5;
      const mid0y = (pts[n - 1].y + pts[0].y) * 0.5;
      let s = `M${fmt(mid0x)} ${fmt(mid0y)}`;
      for (let i = 0; i < n; i++) {
        const curr = pts[i];
        const next = pts[(i + 1) % n];
        const mx = (curr.x + next.x) * 0.5;
        const my = (curr.y + next.y) * 0.5;
        s += `Q${fmt(curr.x)} ${fmt(curr.y)} ${fmt(mx)} ${fmt(my)}`;
      }
      parts.push(`${s}Z`);
    }
  }

  return { d: parts.join(" "), loopCount: loops.length };
}

export function vectorizeLogoToSvg(
  logo: SegmentedLogo,
  options: VectorizeOptions
): VectorizeResult {
  const maxDim =
    options.detailLevel === "high" ? 240 : options.detailLevel === "medium" ? 180 : 128;
  const c = cropTightLogoCanvas(logo, maxDim);
  const ctx = c.getContext("2d");
  if (!ctx) {
    return { svgString: "", pathCount: 0, layerColors: [], width: 100, height: 100, byteSize: 0 };
  }

  const w = c.width;
  const h = c.height;
  const { data } = ctx.getImageData(0, 0, w, h);
  const epsilon = 0.45 + (options.smoothness / 100) * 2.1;

  const layers: Array<{ color: string; mask: Uint8Array }> = [];

  if (options.colorCount === 1) {
    const mask = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (data[i * 4 + 3] >= 115) mask[i] = 1;
    }
    const palette = extractDominantPalette(logo, 1);
    const fill = options.monoColor || palette[0]?.hex || "#0D4F09";
    layers.push({ color: fill, mask });
  } else {
    const palette = extractDominantPalette(logo, options.colorCount);
    const effective = palette.length > 0 ? palette : [{ hex: "#0D4F09", r: 13, g: 79, b: 9, ratio: 1 }];
    const masks = effective.map(() => new Uint8Array(w * h));

    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (data[p + 3] < 115) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      let best = 0;
      let bestD = Infinity;
      for (let j = 0; j < effective.length; j++) {
        const d = colorDistSq(r, g, b, effective[j].r, effective[j].g, effective[j].b);
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
      masks[best][i] = 1;
    }

    effective.forEach((col, idx) => {
      layers.push({ color: col.hex, mask: masks[idx] });
    });
  }

  const pathElements: string[] = [];
  const usedColors: string[] = [];
  let totalLoops = 0;

  for (const layer of layers) {
    const { d, loopCount } = traceBinaryMaskToSvgPath(
      layer.mask,
      w,
      h,
      epsilon,
      options.smoothCurves
    );
    if (d) {
      pathElements.push(`  <path d="${d}" fill="${layer.color}" fill-rule="evenodd" />`);
      usedColors.push(layer.color);
      totalLoops += loopCount;
    }
  }

  const svgString = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}">`,
    ...pathElements,
    `</svg>`,
  ].join("\n");

  return {
    svgString,
    pathCount: totalLoops,
    layerColors: usedColors,
    width: w,
    height: h,
    byteSize: new Blob([svgString]).size,
  };
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function exportCanvasPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (blob) downloadBlobFile(blob, filename);
}

export async function exportBrandVariantsZip(
  recoloredSource: HTMLCanvasElement,
  brandSlug = "roar-logo"
): Promise<void> {
  const zip = new JSZip();
  const variants: Array<{ kind: BrandVariantKind; file: string }> = [
    { kind: "original", file: `${brandSlug}-color.png` },
    { kind: "white", file: `${brandSlug}-white-negative.png` },
    { kind: "black", file: `${brandSlug}-black-mono.png` },
    { kind: "gold", file: `${brandSlug}-gold-foil.png` },
  ];

  for (const v of variants) {
    const canvas = renderBrandVariantCanvas(recoloredSource, v.kind);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) zip.file(v.file, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `${brandSlug}-4-variants.zip`);
}
