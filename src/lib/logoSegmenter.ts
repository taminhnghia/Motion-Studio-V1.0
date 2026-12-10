import type {
  BgRemovalMode,
  LogoSegment,
  SegmentedLogo,
  SegmentZone,
  SplitMode,
} from "../types/motion";

interface RawBlob {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
  pixels: number[]; // flat indices y * w + x
}

export interface SegmentOptions {
  bgRemoval?: BgRemovalMode;
  bgTolerance?: number;
  bgRemoveHoles?: boolean;
  bgDefringe?: boolean;
  logoSharpen?: number;
  logoContrast?: number;
  logoVibrance?: number;
  splitMode?: SplitMode;
  manualMaskCanvas?: HTMLCanvasElement | null;
}

/**
 * Load an image from URL or object URL with CORS-safe handling.
 */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          "Không thể đọc tệp ảnh logo. Vui lòng thử PNG, SVG, JPG hoặc WebP."
        )
      );
    img.src = src;
  });
}

/**
 * Create a tinted copy of a sprite canvas using source-in compositing,
 * preserving crisp anti-aliased alpha edges.
 */
export function getTintedCanvas(
  source: HTMLCanvasElement,
  cache: Map<string, HTMLCanvasElement>,
  tintHex: string | null
): HTMLCanvasElement {
  if (!tintHex) return source;
  const existing = cache.get(tintHex);
  if (existing) return existing;

  const c = document.createElement("canvas");
  c.width = source.width;
  c.height = source.height;
  const ctx = c.getContext("2d");
  if (!ctx) return source;

  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, c.width, c.height);

  cache.set(tintHex, c);
  return c;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Perceptual weighted Euclidean color distance (closer to human vision than raw RGB).
 */
function perceptualDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const weightR = 2 + rMean / 256;
  const weightG = 4;
  const weightB = 2 + (255 - rMean) / 256;
  return Math.sqrt((weightR * dr * dr + weightG * dg * dg + weightB * db * db) / 8);
}

/**
 * Studio-grade background removal with:
 * 1. Smart border sampling + flood-fill (handles white, black, or colored solid backdrops)
 * 2. Optional enclosed interior hole removal (clears trapped background inside O, A, R, B, triangles)
 * 3. Smooth Porter-Duff alpha matting + RGB color decontamination (zero chalky white/black halo!)
 * 4. Isolated JPG speckle denoising
 */
function cutAndRefineBackground(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  mode: BgRemovalMode,
  tolerance: number,
  removeInteriorHoles: boolean,
  defringe: boolean
): void {
  if (mode === "none") return;

  // Sample 12 perimeter points (corners + edge midpoints) to estimate backdrop color robustly
  const sampleCoords: Array<[number, number]> = [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
    [Math.floor(w * 0.5), 0],
    [Math.floor(w * 0.5), h - 1],
    [0, Math.floor(h * 0.5)],
    [w - 1, Math.floor(h * 0.5)],
    [Math.min(w - 1, 2), Math.min(h - 1, 2)],
    [Math.max(0, w - 3), Math.min(h - 1, 2)],
    [Math.min(w - 1, 2), Math.max(0, h - 3)],
    [Math.max(0, w - 3), Math.max(0, h - 3)],
  ];

  let opaqueSamples = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const [sx, sy] of sampleCoords) {
    const p = (sy * w + sx) * 4;
    if (data[p + 3] > 210) {
      opaqueSamples++;
      sumR += data[p];
      sumG += data[p + 1];
      sumB += data[p + 2];
    }
  }

  // If image already has transparent edges and mode is auto, only apply subtle defringe if requested, skip cutting
  if (mode === "auto" && opaqueSamples < 8) {
    return;
  }

  let refR = 255;
  let refG = 255;
  let refB = 255;

  if (mode === "light") {
    refR = 255;
    refG = 255;
    refB = 255;
  } else if (mode === "dark") {
    refR = 10;
    refG = 10;
    refB = 10;
  } else if (opaqueSamples >= 8) {
    refR = sumR / opaqueSamples;
    refG = sumG / opaqueSamples;
    refB = sumB / opaqueSamples;

    let consistent = 0;
    for (const [sx, sy] of sampleCoords) {
      const p = (sy * w + sx) * 4;
      if (data[p + 3] <= 210) continue;
      if (perceptualDist(data[p], data[p + 1], data[p + 2], refR, refG, refB) < 42) {
        consistent++;
      }
    }
    // Require at least 75% uniform perimeter before auto-cutting solid backdrop
    if (consistent < Math.floor(opaqueSamples * 0.75)) {
      return;
    }
  }

  const hardTol = Math.max(10, Math.min(95, tolerance));
  const softTol = hardTol + Math.max(24, Math.round(hardTol * 0.95));

  const total = w * h;
  const distMap = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    if (data[p + 3] < 20) {
      distMap[i] = 0;
    } else {
      distMap[i] = perceptualDist(data[p], data[p + 1], data[p + 2], refR, refG, refB);
    }
  }

  const isBg = new Uint8Array(total);
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const trySeed = (idx: number) => {
    if (visited[idx]) return;
    if (distMap[idx] <= hardTol) {
      visited[idx] = 1;
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x);
    trySeed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    trySeed(y * w);
    trySeed(y * w + (w - 1));
  }

  // 4-connected BFS flood-fill from image border
  while (qHead < qTail) {
    const curr = queue[qHead++];
    const cx = curr % w;
    const cy = (curr - cx) / w;

    if (cx > 0) {
      const n = curr - 1;
      if (!visited[n] && distMap[n] <= hardTol) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cx < w - 1) {
      const n = curr + 1;
      if (!visited[n] && distMap[n] <= hardTol) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cy > 0) {
      const n = curr - w;
      if (!visited[n] && distMap[n] <= hardTol) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
    if (cy < h - 1) {
      const n = curr + w;
      if (!visited[n] && distMap[n] <= hardTol) {
        visited[n] = 1;
        isBg[n] = 1;
        queue[qTail++] = n;
      }
    }
  }

  // Optional: Remove enclosed interior background cavities (inside O, A, R, B, emblem holes)
  if (removeInteriorHoles) {
    const holeTol = hardTol * 0.88;
    for (let i = 0; i < total; i++) {
      if (!isBg[i] && distMap[i] <= holeTol) {
        isBg[i] = 1;
      }
    }
  }

  // Clear all confirmed background pixels
  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // Compute 2-pixel border halo band around background boundary for smooth alpha matting + color decontamination
  const nearBg = new Uint8Array(total);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (isBg[idx]) continue;
      if (
        isBg[idx - 1] ||
        isBg[idx + 1] ||
        isBg[idx - w] ||
        isBg[idx + w] ||
        isBg[idx - w - 1] ||
        isBg[idx - w + 1] ||
        isBg[idx + w - 1] ||
        isBg[idx + w + 1]
      ) {
        nearBg[idx] = 1;
      }
    }
  }

  // Expand 1 more pixel inward for smooth anti-alias feathering on compressed JPGs
  const nearBg2 = new Uint8Array(total);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (isBg[idx]) continue;
      if (
        nearBg[idx] ||
        nearBg[idx - 1] ||
        nearBg[idx + 1] ||
        nearBg[idx - w] ||
        nearBg[idx + w]
      ) {
        nearBg2[idx] = 1;
      }
    }
  }

  // Smooth alpha matte + Porter-Duff color decontamination (removes white/black fringe halo!)
  const minD = hardTol * 0.6;
  const spanD = Math.max(12, softTol - minD);

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (isBg[idx] || !nearBg2[idx]) continue;

      const d = distMap[idx];
      if (d >= softTol) continue;

      const p = idx * 4;
      const rawAlpha = Math.max(0, Math.min(1, (d - minD) / spanD));
      // Smoothstep curve for silkier anti-aliased edge
      const smoothAlpha = rawAlpha * rawAlpha * (3 - 2 * rawAlpha);
      const newAlphaByte = Math.round((data[p + 3] / 255) * smoothAlpha * 255);
      data[p + 3] = newAlphaByte;

      if (defringe && newAlphaByte > 0) {
        if (smoothAlpha >= 0.35) {
          // Exact Porter-Duff un-premultiplication: C_fg = (C_obs - (1 - a) * C_bg) / a
          const invA = 1 - smoothAlpha;
          data[p] = clampByte((data[p] - invA * refR) / smoothAlpha);
          data[p + 1] = clampByte((data[p + 1] - invA * refG) / smoothAlpha);
          data[p + 2] = clampByte((data[p + 2] - invA * refB) / smoothAlpha);
        } else {
          // Very faint fringe pixel: borrow RGB from cleanest solid interior neighbor
          let bestR = data[p];
          let bestG = data[p + 1];
          let bestB = data[p + 2];
          let bestDist = d;
          for (let dy = -2; dy <= 2; dy++) {
            const ny = y + dy;
            if (ny < 0 || ny >= h) continue;
            for (let dx = -2; dx <= 2; dx++) {
              const nx = x + dx;
              if (nx < 0 || nx >= w) continue;
              const nIdx = ny * w + nx;
              if (!isBg[nIdx] && distMap[nIdx] > bestDist) {
                bestDist = distMap[nIdx];
                const np = nIdx * 4;
                bestR = data[np];
                bestG = data[np + 1];
                bestB = data[np + 2];
              }
            }
          }
          data[p] = bestR;
          data[p + 1] = bestG;
          data[p + 2] = bestB;
        }
      }
    }
  }

  // Denoise isolated 1-pixel compression specks left floating after cutout
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (data[p + 3] === 0 || data[p + 3] > 210) continue;
      let solidNeighbors = 0;
      if (data[(idx - 1) * 4 + 3] > 80) solidNeighbors++;
      if (data[(idx + 1) * 4 + 3] > 80) solidNeighbors++;
      if (data[(idx - w) * 4 + 3] > 80) solidNeighbors++;
      if (data[(idx + w) * 4 + 3] > 80) solidNeighbors++;
      if (solidNeighbors === 0) {
        data[p + 3] = 0;
      }
    }
  }
}

/**
 * Polishes the cutout foreground logo:
 * - Contrast + Saturation/Vibrance boost (makes washed-out JPGs crisp & rich)
 * - Optional 3x3 Unsharp Mask sharpening strictly over opaque foreground pixels
 */
function enhanceLogoForeground(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  sharpen: number,
  contrast: number,
  vibrance: number
): void {
  const needsTone = Math.abs(contrast - 1) > 0.01 || Math.abs(vibrance - 1) > 0.01;
  const needsSharpen = sharpen > 0.02;
  if (!needsTone && !needsSharpen) return;

  // 1. Contrast & Vibrance pass
  if (needsTone) {
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 10) continue;
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (Math.abs(contrast - 1) > 0.01) {
        r = (r - 128) * contrast + 128;
        g = (g - 128) * contrast + 128;
        b = (b - 128) * contrast + 128;
      }

      if (Math.abs(vibrance - 1) > 0.01) {
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = lum + (r - lum) * vibrance;
        g = lum + (g - lum) * vibrance;
        b = lum + (b - lum) * vibrance;
      }

      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
    }
  }

  // 2. Crisp 3x3 Unsharp Mask strictly on interior foreground pixels (preserves smooth alpha edges)
  if (needsSharpen) {
    const copy = new Uint8ClampedArray(data);
    const amount = Math.min(1.2, sharpen * 0.9);

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        if (copy[p + 3] < 180) continue;

        // Only sharpen if all 4 cardinal neighbors are foreground so we never ring against transparent edges
        const pL = (idx - 1) * 4;
        const pR = (idx + 1) * 4;
        const pU = (idx - w) * 4;
        const pD = (idx + w) * 4;
        if (
          copy[pL + 3] < 120 ||
          copy[pR + 3] < 120 ||
          copy[pU + 3] < 120 ||
          copy[pD + 3] < 120
        ) {
          continue;
        }

        for (let c = 0; c < 3; c++) {
          const blur =
            (copy[p + c] * 4 +
              copy[pL + c] +
              copy[pR + c] +
              copy[pU + c] +
              copy[pD + c]) /
            8;
          data[p + c] = clampByte(copy[p + c] + (copy[p + c] - blur) * amount * 2.2);
        }
      }
    }
  }
}

/**
 * Extracts dominant brand RGB color from visible logo pixels for Smart Brand Gradients.
 */
function extractDominantPalette(
  data: Uint8ClampedArray
): { dominantRgb: [number, number, number]; secondaryRgb: [number, number, number] } {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number; satScore: number }>();

  for (let i = 0; i < data.length; i += 16) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Skip pure white/near-black neutral pixels if chromatic brand pixels exist
    if (lum > 242 || lum < 12) continue;

    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const prev = buckets.get(key);
    const weight = 1 + sat * 3.5;
    if (prev) {
      prev.count += weight;
      prev.r += r * weight;
      prev.g += g * weight;
      prev.b += b * weight;
      prev.satScore += sat;
    } else {
      buckets.set(key, {
        count: weight,
        r: r * weight,
        g: g * weight,
        b: b * weight,
        satScore: sat,
      });
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  if (sorted.length === 0) {
    return { dominantRgb: [13, 79, 9], secondaryRgb: [214, 168, 86] };
  }

  const top = sorted[0];
  const dominantRgb: [number, number, number] = [
    Math.round(top.r / top.count),
    Math.round(top.g / top.count),
    Math.round(top.b / top.count),
  ];

  // Find a distinct secondary bucket or derive a warm-shifted companion hue
  let secondaryRgb: [number, number, number] = [
    clampByte(dominantRgb[0] * 0.72 + 45),
    clampByte(dominantRgb[1] * 0.78 + 38),
    clampByte(dominantRgb[2] * 0.7 + 25),
  ];

  for (let i = 1; i < sorted.length; i++) {
    const cand = sorted[i];
    const cr = Math.round(cand.r / cand.count);
    const cg = Math.round(cand.g / cand.count);
    const cb = Math.round(cand.b / cand.count);
    if (perceptualDist(cr, cg, cb, dominantRgb[0], dominantRgb[1], dominantRgb[2]) > 55) {
      secondaryRgb = [cr, cg, cb];
      break;
    }
  }

  return { dominantRgb, secondaryRgb };
}

/**
 * Automatically cuts/refines background, enhances original logo clarity, extracts brand palette,
 * and segments ANY uploaded PNG/SVG/JPG/WebP logo into crisp animated layers.
 */
export function segmentLogoImage(
  img: HTMLImageElement,
  options: SegmentOptions = {}
): SegmentedLogo {
  const bgRemoval: BgRemovalMode = options.bgRemoval ?? "auto";
  const bgTolerance = options.bgTolerance ?? 36;
  const bgRemoveHoles = options.bgRemoveHoles ?? true;
  const bgDefringe = options.bgDefringe ?? true;
  const logoSharpen = options.logoSharpen ?? 0.2;
  const logoContrast = options.logoContrast ?? 1.05;
  const logoVibrance = options.logoVibrance ?? 1.05;
  const splitMode: SplitMode = options.splitMode ?? "smart";

  const maxDim = 900;
  const natW = img.naturalWidth || img.width || 512;
  const natH = img.naturalHeight || img.height || 512;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const srcCanvas = document.createElement("canvas");
  srcCanvas.width = w;
  srcCanvas.height = h;
  const ctx = srcCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ Canvas 2D.");
  }
  ctx.drawImage(img, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const origData = options.manualMaskCanvas ? new Uint8ClampedArray(data) : null;

  // Step 1: Pro background cutout + interior hole clearing + alpha-matte defringing
  cutAndRefineBackground(data, w, h, bgRemoval, bgTolerance, bgRemoveHoles, bgDefringe);

  // Step 1b: Apply non-destructive manual brush overrides (red channel = force erase, green channel = restore original)
  if (options.manualMaskCanvas && origData) {
    const maskTmp = document.createElement("canvas");
    maskTmp.width = w;
    maskTmp.height = h;
    const mctx = maskTmp.getContext("2d", { willReadFrequently: true });
    if (mctx) {
      mctx.drawImage(options.manualMaskCanvas, 0, 0, w, h);
      const maskPixels = mctx.getImageData(0, 0, w, h).data;
      for (let i = 0; i < data.length; i += 4) {
        const mAlpha = maskPixels[i + 3];
        if (mAlpha < 32) continue;
        const mR = maskPixels[i];
        const mG = maskPixels[i + 1];
        if (mR > mG && mR > 100) {
          // Force erase painted pixel
          data[i + 3] = 0;
        } else if (mG >= mR && mG > 100) {
          // Restore original foreground pixel
          data[i] = origData[i];
          data[i + 1] = origData[i + 1];
          data[i + 2] = origData[i + 2];
          data[i + 3] = origData[i + 3];
        }
      }
    }
  }

  // Step 2: Foreground polish (sharpen + contrast + vibrance)
  enhanceLogoForeground(data, w, h, logoSharpen, logoContrast, logoVibrance);

  ctx.putImageData(imgData, 0, 0);

  // Step 3: Extract dominant brand colors for Smart Brand Gradients
  const { dominantRgb, secondaryRgb } = extractDominantPalette(data);

  const alphaThreshold = 16;

  // Compute tight content bounding box over all visible pixels
  let boundMinX = w;
  let boundMinY = h;
  let boundMaxX = 0;
  let boundMaxY = 0;
  let visiblePixels = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > alphaThreshold) {
        visiblePixels++;
        if (x < boundMinX) boundMinX = x;
        if (x > boundMaxX) boundMaxX = x;
        if (y < boundMinY) boundMinY = y;
        if (y > boundMaxY) boundMaxY = y;
      }
    }
  }

  if (visiblePixels === 0) {
    boundMinX = 0;
    boundMinY = 0;
    boundMaxX = w - 1;
    boundMaxY = h - 1;
  }

  const contentW = Math.max(1, boundMaxX - boundMinX + 1);
  const contentH = Math.max(1, boundMaxY - boundMinY + 1);

  // WHOLE MODE: keep entire logo as one unified crisp layer
  if (splitMode === "whole") {
    const pad = 2;
    const sx = Math.max(0, boundMinX - pad);
    const sy = Math.max(0, boundMinY - pad);
    const ex = Math.min(w - 1, boundMaxX + pad);
    const ey = Math.min(h - 1, boundMaxY + pad);
    const bw = ex - sx + 1;
    const bh = ey - sy + 1;

    const wholeCanvas = document.createElement("canvas");
    wholeCanvas.width = bw;
    wholeCanvas.height = bh;
    const wctx = wholeCanvas.getContext("2d");
    if (wctx) {
      wctx.drawImage(srcCanvas, sx, sy, bw, bh, 0, 0, bw, bh);
    }

    const cx = sx + bw * 0.5;
    const cy = sy + bh * 0.5;
    const emblemRadius = Math.hypot(bw * 0.5, bh * 0.5);

    const singleSegment: LogoSegment = {
      id: 0,
      zone: "emblem-arc",
      x: sx,
      y: sy,
      w: bw,
      h: bh,
      cx,
      cy,
      area: visiblePixels,
      angle: -Math.PI / 2,
      radius: 0,
      orderInZone: 0,
      zoneCount: 1,
      canvas: wholeCanvas,
      tintedCache: new Map(),
    };

    return {
      sourceWidth: w,
      sourceHeight: h,
      bounds: { x: boundMinX, y: boundMinY, w: contentW, h: contentH },
      emblemCenter: { x: cx, y: cy },
      emblemRadius,
      dominantRgb,
      secondaryRgb,
      segments: [singleSegment],
      fullCanvas: srcCanvas,
      fullTintedCache: new Map(),
    };
  }

  // 8-connected BFS connected-component extraction
  const totalPixels = w * h;
  const visited = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  const rawBlobs: RawBlob[] = [];

  for (let y = boundMinY; y <= boundMaxY; y++) {
    for (let x = boundMinX; x <= boundMaxX; x++) {
      const startIdx = y * w + x;
      if (visited[startIdx]) continue;
      if (data[startIdx * 4 + 3] <= alphaThreshold) continue;

      let qHead = 0;
      let qTail = 0;
      queue[qTail++] = startIdx;
      visited[startIdx] = 1;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      const pixels: number[] = [];

      while (qHead < qTail) {
        const curr = queue[qHead++];
        pixels.push(curr);
        const cx = curr % w;
        const cy = (curr - cx) / w;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            if (nx < 0 || nx >= w) continue;
            const nIdx = ny * w + nx;
            if (visited[nIdx]) continue;
            if (data[nIdx * 4 + 3] > alphaThreshold) {
              visited[nIdx] = 1;
              queue[qTail++] = nIdx;
            }
          }
        }
      }

      if (pixels.length >= 6) {
        rawBlobs.push({ minX, minY, maxX, maxY, area: pixels.length, pixels });
      }
    }
  }

  if (rawBlobs.length > 180) {
    rawBlobs.sort((a, b) => b.area - a.area);
    rawBlobs.length = 160;
  }

  const buildBlobCanvas = (
    blob: RawBlob
  ): { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number } => {
    const pad = 1;
    const sx = Math.max(0, blob.minX - pad);
    const sy = Math.max(0, blob.minY - pad);
    const ex = Math.min(w - 1, blob.maxX + pad);
    const ey = Math.min(h - 1, blob.maxY + pad);
    const bw = ex - sx + 1;
    const bh = ey - sy + 1;

    const c = document.createElement("canvas");
    c.width = bw;
    c.height = bh;
    const cctx = c.getContext("2d");
    if (!cctx) return { canvas: c, x: sx, y: sy, w: bw, h: bh };

    const out = cctx.createImageData(bw, bh);
    const outData = out.data;

    const pixelSet = new Set<number>(blob.pixels);
    for (const idx of blob.pixels) {
      const px = idx % w;
      const py = (idx - px) / w;
      const ox = px - sx;
      const oy = py - sy;
      const srcP = idx * 4;
      const dstP = (oy * bw + ox) * 4;
      outData[dstP] = data[srcP];
      outData[dstP + 1] = data[srcP + 1];
      outData[dstP + 2] = data[srcP + 2];
      outData[dstP + 3] = data[srcP + 3];

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = px + dx;
          const ny = py + dy;
          if (nx < sx || nx > ex || ny < sy || ny > ey) continue;
          const nIdx = ny * w + nx;
          if (pixelSet.has(nIdx)) continue;
          const nSrcP = nIdx * 4;
          const nAlpha = data[nSrcP + 3];
          if (nAlpha > 0 && nAlpha <= alphaThreshold) {
            const nDstP = ((ny - sy) * bw + (nx - sx)) * 4;
            if (outData[nDstP + 3] === 0) {
              outData[nDstP] = data[nSrcP];
              outData[nDstP + 1] = data[nSrcP + 1];
              outData[nDstP + 2] = data[nSrcP + 2];
              outData[nDstP + 3] = nAlpha;
            }
          }
        }
      }
    }

    cctx.putImageData(out, 0, 0);
    return { canvas: c, x: sx, y: sy, w: bw, h: bh };
  };

  // Detect horizontal row bands using vertical projection profile
  const rowCounts = new Int32Array(h);
  for (const b of rawBlobs) {
    for (let ry = b.minY; ry <= b.maxY; ry++) {
      rowCounts[ry] += b.maxX - b.minX + 1;
    }
  }

  interface RowBand {
    minY: number;
    maxY: number;
    height: number;
  }

  const bands: RowBand[] = [];
  let inBand = false;
  let bandStart = 0;
  for (let ry = boundMinY; ry <= boundMaxY; ry++) {
    if (rowCounts[ry] > 0 && !inBand) {
      inBand = true;
      bandStart = ry;
    } else if (rowCounts[ry] === 0 && inBand) {
      inBand = false;
      bands.push({ minY: bandStart, maxY: ry - 1, height: ry - bandStart });
    }
  }
  if (inBand) {
    bands.push({ minY: bandStart, maxY: boundMaxY, height: boundMaxY - bandStart + 1 });
  }

  const mergedBands: RowBand[] = [];
  const gapMergePx = Math.max(4, Math.round(contentH * 0.022));
  for (const band of bands) {
    const prev = mergedBands[mergedBands.length - 1];
    if (prev && band.minY - prev.maxY <= gapMergePx) {
      prev.maxY = band.maxY;
      prev.height = prev.maxY - prev.minY + 1;
    } else {
      mergedBands.push({ ...band });
    }
  }

  const classifyBand = (b: RawBlob): number => {
    const cy = (b.minY + b.maxY) * 0.5;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < mergedBands.length; i++) {
      const band = mergedBands[i];
      if (cy >= band.minY && cy <= band.maxY) return i;
      const dist = Math.min(Math.abs(cy - band.minY), Math.abs(cy - band.maxY));
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const emblemBlobs: RawBlob[] = [];
  const wordmarkBlobs: RawBlob[] = [];
  const taglineBlobs: RawBlob[] = [];

  const isWideHorizontal =
    splitMode === "smart" &&
    mergedBands.length === 1 &&
    contentW / contentH > 1.75 &&
    rawBlobs.length >= 4;

  if (splitMode === "detailed") {
    for (const b of rawBlobs) {
      emblemBlobs.push(b);
    }
  } else if (isWideHorizontal) {
    const sortedX = [...rawBlobs].sort((a, b) => a.minX - b.minX);
    let bestGap = 0;
    let splitX = -1;
    let runningMaxX = sortedX[0].maxX;

    for (let i = 1; i < sortedX.length; i++) {
      const gap = sortedX[i].minX - runningMaxX;
      const fracX = (runningMaxX - boundMinX) / contentW;
      if (fracX > 0.1 && fracX < 0.48 && gap > bestGap) {
        bestGap = gap;
        splitX = (runningMaxX + sortedX[i].minX) * 0.5;
      }
      if (sortedX[i].maxX > runningMaxX) runningMaxX = sortedX[i].maxX;
    }

    if (splitX > 0 && bestGap > contentH * 0.14) {
      for (const b of rawBlobs) {
        const bcx = (b.minX + b.maxX) * 0.5;
        if (bcx < splitX) emblemBlobs.push(b);
        else wordmarkBlobs.push(b);
      }
    } else {
      for (const b of rawBlobs) {
        wordmarkBlobs.push(b);
      }
    }
  } else {
    for (const b of rawBlobs) {
      const bandIdx = classifyBand(b);
      if (mergedBands.length >= 3) {
        if (bandIdx === 0) emblemBlobs.push(b);
        else if (bandIdx === mergedBands.length - 1) taglineBlobs.push(b);
        else wordmarkBlobs.push(b);
      } else if (mergedBands.length === 2) {
        if (bandIdx === 0) emblemBlobs.push(b);
        else wordmarkBlobs.push(b);
      } else {
        emblemBlobs.push(b);
      }
    }
  }

  const mergeBlobsByHorizontalProximity = (blobs: RawBlob[], maxGapX: number): RawBlob[] => {
    if (blobs.length <= 1) return blobs;
    const sorted = [...blobs].sort((a, b) => a.minX - b.minX);
    const groups: RawBlob[] = [];

    for (const blob of sorted) {
      const last = groups[groups.length - 1];
      if (last && blob.minX <= last.maxX + maxGapX) {
        last.minX = Math.min(last.minX, blob.minX);
        last.minY = Math.min(last.minY, blob.minY);
        last.maxX = Math.max(last.maxX, blob.maxX);
        last.maxY = Math.max(last.maxY, blob.maxY);
        last.area += blob.area;
        for (let i = 0; i < blob.pixels.length; i++) {
          last.pixels.push(blob.pixels[i]);
        }
      } else {
        groups.push({
          minX: blob.minX,
          minY: blob.minY,
          maxX: blob.maxX,
          maxY: blob.maxY,
          area: blob.area,
          pixels: [...blob.pixels],
        });
      }
    }
    return groups;
  };

  const wordmarkGroups =
    splitMode === "detailed"
      ? wordmarkBlobs
      : mergeBlobsByHorizontalProximity(wordmarkBlobs, 1);

  const wordGapPx = Math.max(6, Math.round(contentW * 0.014));
  const taglineGroups = mergeBlobsByHorizontalProximity(taglineBlobs, wordGapPx);

  let emblemSumX = 0;
  let emblemSumY = 0;
  let emblemTotalArea = 0;
  let maxEmblemArea = 0;
  for (const b of emblemBlobs) {
    const bcx = (b.minX + b.maxX) * 0.5;
    const bcy = (b.minY + b.maxY) * 0.5;
    emblemSumX += bcx * b.area;
    emblemSumY += bcy * b.area;
    emblemTotalArea += b.area;
    if (b.area > maxEmblemArea) maxEmblemArea = b.area;
  }

  const emblemCenter =
    emblemTotalArea > 0
      ? { x: emblemSumX / emblemTotalArea, y: emblemSumY / emblemTotalArea }
      : { x: boundMinX + contentW * 0.5, y: boundMinY + contentH * 0.45 };

  let emblemRadius = Math.max(50, Math.min(contentW, contentH) * 0.35);
  const radiusSource = emblemBlobs.length > 0 ? emblemBlobs : rawBlobs;
  for (const b of radiusSource) {
    const corners = [
      [b.minX, b.minY],
      [b.maxX, b.minY],
      [b.minX, b.maxY],
      [b.maxX, b.maxY],
    ];
    for (const [px, py] of corners) {
      const d = Math.hypot(px - emblemCenter.x, py - emblemCenter.y);
      if (d > emblemRadius) emblemRadius = d;
    }
  }

  const segments: LogoSegment[] = [];
  let nextId = 0;

  const arcThreshold = maxEmblemArea * 0.42;
  const arcList: Array<{ blob: RawBlob; angle: number }> = [];
  const blockList: Array<{ blob: RawBlob; angle: number }> = [];

  for (const blob of emblemBlobs) {
    const cx = (blob.minX + blob.maxX) * 0.5;
    const cy = (blob.minY + blob.maxY) * 0.5;
    const angle = Math.atan2(cy - emblemCenter.y, cx - emblemCenter.x);
    if (blob.area >= arcThreshold) {
      arcList.push({ blob, angle });
    } else {
      blockList.push({ blob, angle });
    }
  }

  const clockwiseOrder = (angle: number) => {
    let a = angle + Math.PI / 2;
    if (a < 0) a += Math.PI * 2;
    return a;
  };
  arcList.sort((a, b) => clockwiseOrder(a.angle) - clockwiseOrder(b.angle));
  blockList.sort((a, b) => clockwiseOrder(a.angle) - clockwiseOrder(b.angle));

  const pushSegment = (
    blob: RawBlob,
    zone: SegmentZone,
    orderInZone: number,
    zoneCount: number
  ) => {
    const built = buildBlobCanvas(blob);
    const cx = built.x + built.w * 0.5;
    const cy = built.y + built.h * 0.5;
    const angle = Math.atan2(cy - emblemCenter.y, cx - emblemCenter.x);
    const radius =
      Math.hypot(cx - emblemCenter.x, cy - emblemCenter.y) / Math.max(1, emblemRadius);

    segments.push({
      id: nextId++,
      zone,
      x: built.x,
      y: built.y,
      w: built.w,
      h: built.h,
      cx,
      cy,
      area: blob.area,
      angle,
      radius,
      orderInZone,
      zoneCount,
      canvas: built.canvas,
      tintedCache: new Map(),
    });
  };

  arcList.forEach((item, idx) => pushSegment(item.blob, "emblem-arc", idx, arcList.length));
  blockList.forEach((item, idx) => pushSegment(item.blob, "emblem-block", idx, blockList.length));
  wordmarkGroups.forEach((blob, idx) =>
    pushSegment(blob, "wordmark", idx, wordmarkGroups.length)
  );
  taglineGroups.forEach((blob, idx) =>
    pushSegment(blob, "tagline", idx, taglineGroups.length)
  );

  return {
    sourceWidth: w,
    sourceHeight: h,
    bounds: { x: boundMinX, y: boundMinY, w: contentW, h: contentH },
    emblemCenter,
    emblemRadius,
    dominantRgb,
    secondaryRgb,
    segments,
    fullCanvas: srcCanvas,
    fullTintedCache: new Map(),
  };
}
