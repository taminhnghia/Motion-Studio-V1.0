import JSZip from "jszip";
import { downloadBlobFile } from "./logoImageLabEngine";

/* ============================================================================
 * 1. CHUẨN HÓA SẢN PHẨM HÀNG LOẠT CHUẨN GIAN HÀNG MALL (AUTO-TRIM & UNIFORM FIT)
 * ============================================================================ */

export type MallBgPresetId =
  | "pure-white"
  | "warm-cream"
  | "soft-gray"
  | "mint-mist"
  | "transparent";

export type MallRatioId = "1:1" | "4:5";

export interface MallBgPreset {
  id: MallBgPresetId;
  label: string;
  hex: string;
  bottomHex: string;
}

export const MALL_BG_PRESETS: MallBgPreset[] = [
  { id: "pure-white", label: "Trắng Mall", hex: "#FFFFFF", bottomHex: "#F7F8F7" },
  { id: "warm-cream", label: "Kem Boutique", hex: "#FAF7F0", bottomHex: "#EFE9DD" },
  { id: "soft-gray", label: "Xám Studio", hex: "#F3F5F3", bottomHex: "#E5E9E5" },
  { id: "mint-mist", label: "Xanh Nhạt", hex: "#F1F6F1", bottomHex: "#E2ECE2" },
  { id: "transparent", label: "Nền Trong PNG", hex: "transparent", bottomHex: "transparent" },
];

export interface MallBatchOptions {
  bgPreset: MallBgPresetId;
  ratio: MallRatioId;
  fillPercent: number; // 60..90
  autoCutout: boolean;
  cutoutTolerance: number; // 12..65
  addShadow: boolean;
  alignBottom: boolean;
  brightnessBoost: number; // -15..25
}

export interface MallPhotoItem {
  id: string;
  name: string;
  img: HTMLImageElement | HTMLCanvasElement;
  previewUrl: string;
}

/** Generate a clean synthetic demo product image so users can test immediately without uploading */
export function createSampleProductCanvas(variant: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 640;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Off-center uneven studio background to show off auto-center + trim
  ctx.fillStyle = "#EAECE8";
  ctx.fillRect(0, 0, 640, 640);

  const offsets = [
    { dx: -95, dy: -55, scale: 0.72, color: "#0D4F09", label: "MATCHA" },
    { dx: 82, dy: 48, scale: 0.88, color: "#B85C38", label: "ARABICA" },
    { dx: -40, dy: 70, scale: 0.65, color: "#2D3A3A", label: "SERUM" },
  ];
  const spec = offsets[variant % offsets.length];

  ctx.save();
  ctx.translate(320 + spec.dx, 320 + spec.dy);
  ctx.scale(spec.scale, spec.scale);

  // Bottle / package silhouette
  const grad = ctx.createLinearGradient(-90, -160, 95, 160);
  grad.addColorStop(0, spec.color);
  grad.addColorStop(0.55, spec.color);
  grad.addColorStop(1, "#111611");

  // Cap
  ctx.fillStyle = "#1C211C";
  ctx.beginPath();
  ctx.roundRect(-42, -195, 84, 52, 10);
  ctx.fill();

  // Neck
  ctx.fillStyle = "#D6DBD4";
  ctx.fillRect(-32, -145, 64, 24);

  // Body
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-98, -124, 196, 304, 30);
  ctx.fill();

  // Specular highlight
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.roundRect(-78, -104, 26, 264, 13);
  ctx.fill();

  // Clean minimalist label on bottle
  ctx.fillStyle = "#FAFBF9";
  ctx.beginPath();
  ctx.roundRect(-78, -32, 156, 132, 12);
  ctx.fill();

  ctx.fillStyle = "#141714";
  ctx.textAlign = "center";
  ctx.font = '800 22px "Outfit", sans-serif';
  ctx.fillText(spec.label, 0, 22);
  ctx.fillStyle = "#677067";
  ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("SIGNATURE EDITION", 0, 50);
  ctx.fillStyle = spec.color;
  ctx.fillRect(-34, 68, 68, 4);

  ctx.restore();
  return c;
}

/** Extract subject with border flood-fill removal (when autoCutout is enabled) and tight bounding box */
function extractTrimmedSubject(
  source: HTMLImageElement | HTMLCanvasElement,
  autoCutout: boolean,
  tolerance: number
): { canvas: HTMLCanvasElement; w: number; h: number } {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(1, sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));

  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const ctx = work.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { canvas: work, w, h };

  ctx.drawImage(source, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Check if already transparent around borders
  let borderAlphaSum = 0;
  let borderSamples = 0;
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;

  const samplePoints: Array<[number, number]> = [
    [1, 1],
    [w - 2, 1],
    [1, h - 2],
    [w - 2, h - 2],
    [Math.floor(w / 2), 1],
    [Math.floor(w / 2), h - 2],
    [1, Math.floor(h / 2)],
    [w - 2, Math.floor(h / 2)],
  ];
  for (const [px, py] of samplePoints) {
    const idx = (Math.max(0, Math.min(h - 1, py)) * w + Math.max(0, Math.min(w - 1, px))) * 4;
    borderAlphaSum += data[idx + 3];
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
    borderSamples++;
  }
  const hasTransparency = borderAlphaSum / Math.max(1, borderSamples) < 200;

  if (autoCutout && !hasTransparency) {
    const avgR = bgR / borderSamples;
    const avgG = bgG / borderSamples;
    const avgB = bgB / borderSamples;
    const tolSq = (tolerance * 1.75) ** 2;
    const softSq = (tolerance * 2.35) ** 2;

    // BFS flood fill from all 4 edges so inner product regions of same color remain safe
    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let qHead = 0;
    let qTail = 0;

    const pushIfBg = (x: number, y: number) => {
      const p = y * w + x;
      if (visited[p]) return;
      const idx = p * 4;
      const dr = data[idx] - avgR;
      const dg = data[idx + 1] - avgG;
      const db = data[idx + 2] - avgB;
      const dSq = dr * dr + dg * dg + db * db;
      if (dSq <= tolSq) {
        visited[p] = 1;
        queue[qTail++] = p;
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

    while (qHead < qTail) {
      const p = queue[qHead++];
      const x = p % w;
      const y = (p - x) / w;
      const idx = p * 4;
      data[idx + 3] = 0;

      if (x > 0) pushIfBg(x - 1, y);
      if (x < w - 1) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y < h - 1) pushIfBg(x, y + 1);
    }

    // Soft feather on immediate edge pixels next to removed background
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (visited[p]) continue;
        if (visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w]) {
          const idx = p * 4;
          const dr = data[idx] - avgR;
          const dg = data[idx + 1] - avgG;
          const db = data[idx + 2] - avgB;
          const dSq = dr * dr + dg * dg + db * db;
          if (dSq < softSq) {
            const alphaFactor = Math.max(0.18, (dSq - tolSq) / Math.max(1, softSq - tolSq));
            data[idx + 3] = Math.round(data[idx + 3] * Math.min(1, alphaFactor));
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // Tight bounding box detection
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found || maxX - minX < 8 || maxY - minY < 8) {
    return { canvas: work, w, h };
  }

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = document.createElement("canvas");
  trimmed.width = tw;
  trimmed.height = th;
  const tctx = trimmed.getContext("2d");
  if (tctx) {
    tctx.drawImage(work, minX, minY, tw, th, 0, 0, tw, th);
  }
  return { canvas: trimmed, w: tw, h: th };
}

export function renderMallNormalizedCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  opts: MallBatchOptions,
  highRes = false
): HTMLCanvasElement {
  const outW = highRes ? 1200 : 720;
  const outH = opts.ratio === "4:5" ? Math.round(outW * 1.25) : outW;
  const bg = MALL_BG_PRESETS.find((p) => p.id === opts.bgPreset) ?? MALL_BG_PRESETS[0];

  const c = document.createElement("canvas");
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  if (bg.id !== "transparent") {
    const grad = ctx.createLinearGradient(0, 0, 0, outH);
    grad.addColorStop(0, bg.hex);
    grad.addColorStop(1, bg.bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outW, outH);
  }

  const subject = extractTrimmedSubject(source, opts.autoCutout, opts.cutoutTolerance);
  const targetRatio = Math.max(0.5, Math.min(0.92, opts.fillPercent / 100));
  const maxFitW = outW * targetRatio;
  const maxFitH = outH * targetRatio;
  const fit = Math.min(maxFitW / Math.max(1, subject.w), maxFitH / Math.max(1, subject.h));
  const dw = subject.w * fit;
  const dh = subject.h * fit;
  const dx = (outW - dw) / 2;
  const dy = opts.alignBottom ? outH * 0.89 - dh : (outH - dh) / 2;

  // Ground contact shadow
  if (opts.addShadow && bg.id !== "transparent") {
    const shadowY = dy + dh - Math.max(4, dh * 0.018);
    const shadowRx = Math.max(24, dw * 0.42);
    const shadowRy = Math.max(8, outH * 0.024);

    ctx.save();
    const sGrad = ctx.createRadialGradient(
      outW / 2,
      shadowY,
      shadowRx * 0.08,
      outW / 2,
      shadowY,
      shadowRx
    );
    sGrad.addColorStop(0, "rgba(18, 22, 18, 0.24)");
    sGrad.addColorStop(0.55, "rgba(18, 22, 18, 0.09)");
    sGrad.addColorStop(1, "rgba(18, 22, 18, 0)");
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.ellipse(outW / 2, shadowY, shadowRx, shadowRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  if (opts.brightnessBoost !== 0) {
    const bVal = 100 + opts.brightnessBoost;
    ctx.filter = `brightness(${bVal}%) contrast(${100 + Math.round(opts.brightnessBoost * 0.35)}%)`;
  }
  ctx.drawImage(subject.canvas, dx, dy, dw, dh);
  ctx.restore();

  return c;
}

export async function exportMallBatchZip(
  items: MallPhotoItem[],
  opts: MallBatchOptions,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  const ext = opts.bgPreset === "transparent" ? "png" : "jpg";
  const mime = opts.bgPreset === "transparent" ? "image/png" : "image/jpeg";

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const canvas = renderMallNormalizedCanvas(item.img, opts, true);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, 0.94)
    );
    if (blob) {
      const safeName = item.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-");
      zip.file(`${String(i + 1).padStart(2, "0")}-${safeName || "san-pham"}-mall.${ext}`, blob);
    }
    onProgress?.(i + 1, items.length);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `chuan-hoa-shop-mall-${items.length}anh.zip`);
}

/* ============================================================================
 * 2. BÚT NẮN FORM (LIQUIFY) & LÀM MỊN DA / SPA (EDGE-PRESERVING SMOOTH)
 * ============================================================================ */

export type LiquifyToolId = "push" | "pinch" | "bloat" | "smooth";

/** Sample fashion/beauty portrait studio canvas for instant Liquify & Smooth demo */
export function createSampleLiquifyCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 760;
  c.height = 880;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const bg = ctx.createLinearGradient(0, 0, 0, 880);
  bg.addColorStop(0, "#F3ECE4");
  bg.addColorStop(1, "#E5DBD0");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 760, 880);

  // Tailored boutique blazer/shirt silhouette for testing form-straightening Liquify
  ctx.fillStyle = "#2E4032";
  ctx.beginPath();
  ctx.moveTo(210, 390);
  ctx.quadraticCurveTo(380, 340, 550, 390);
  ctx.lineTo(585, 860);
  ctx.lineTo(175, 860);
  ctx.closePath();
  ctx.fill();

  // Inner white tee
  ctx.fillStyle = "#F8F7F4";
  ctx.beginPath();
  ctx.moveTo(318, 376);
  ctx.lineTo(442, 376);
  ctx.lineTo(422, 660);
  ctx.lineTo(338, 660);
  ctx.closePath();
  ctx.fill();

  // Collar fold lines
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(318, 376);
  ctx.lineTo(286, 540);
  ctx.moveTo(442, 376);
  ctx.lineTo(474, 540);
  ctx.stroke();

  // Neck + Face soft portrait tones (with subtle sample blemishes to test Smooth brush)
  ctx.fillStyle = "#E8BDA2";
  ctx.beginPath();
  ctx.roundRect(344, 304, 72, 92, 24);
  ctx.fill();

  const faceGrad = ctx.createRadialGradient(365, 225, 22, 380, 240, 125);
  faceGrad.addColorStop(0, "#F5CEB5");
  faceGrad.addColorStop(1, "#E1B193");
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(380, 236, 98, 122, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair cap
  ctx.fillStyle = "#241E1B";
  ctx.beginPath();
  ctx.ellipse(380, 170, 108, 86, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(294, 215, 24, 72, 0.14, 0, Math.PI * 2);
  ctx.ellipse(466, 215, 24, 72, -0.14, 0, Math.PI * 2);
  ctx.fill();

  // Minimalist facial features
  ctx.fillStyle = "#241E1B";
  ctx.beginPath();
  ctx.ellipse(342, 236, 10, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(418, 236, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#B66B5A";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(380, 286, 22, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  // Sample skin spots to demonstrate Spot Smooth brush
  ctx.fillStyle = "rgba(182, 96, 82, 0.45)";
  ctx.beginPath();
  ctx.arc(328, 272, 6, 0, Math.PI * 2);
  ctx.arc(430, 266, 5, 0, Math.PI * 2);
  ctx.arc(352, 186, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Subtle fabric grid line on background to make Push/Pinch immediately obvious
  ctx.strokeStyle = "rgba(46, 64, 50, 0.08)";
  ctx.lineWidth = 1.5;
  for (let x = 80; x < 760; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 880);
    ctx.stroke();
  }

  return c;
}

/** Apply real-time local pixel Liquify (Push / Pinch / Bloat) or Edge-Preserving Skin Smooth onto a canvas */
export function applyLiquifyStroke(
  canvas: HTMLCanvasElement,
  tool: LiquifyToolId,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  strength: number // 0.1 .. 1.0
): void {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const r = Math.max(12, Math.round(radius));
  const cx = Math.round(x1);
  const cy = Math.round(y1);

  const bx0 = Math.max(0, cx - r - 2);
  const by0 = Math.max(0, cy - r - 2);
  const bx1 = Math.min(w - 1, cx + r + 2);
  const by1 = Math.min(h - 1, cy + r + 2);
  const bw = bx1 - bx0 + 1;
  const bh = by1 - by0 + 1;
  if (bw < 2 || bh < 2) return;

  const srcImg = ctx.getImageData(bx0, by0, bw, bh);
  const dstImg = ctx.createImageData(bw, bh);
  const src = srcImg.data;
  const dst = dstImg.data;
  dst.set(src);

  const rSq = r * r;

  if (tool === "smooth") {
    // Edge-preserving bilateral-like local smooth (keeps edges crisp, melts skin texture/blemishes)
    const sigmaColor = 26 + strength * 42;
    const sigmaColorSq2 = 2 * sigmaColor * sigmaColor;
    const step = r > 55 ? 3 : 2;
    const kRad = Math.max(2, Math.min(5, Math.round(2 + strength * 3)));

    for (let y = 0; y < bh; y++) {
      const gy = by0 + y;
      const dy = gy - cy;
      for (let x = 0; x < bw; x++) {
        const gx = bx0 + x;
        const dx = gx - cx;
        const distSq = dx * dx + dy * dy;
        if (distSq >= rSq) continue;

        const falloff = (1 - distSq / rSq) * strength;
        const cIdx = (y * bw + x) * 4;
        const cr = src[cIdx];
        const cg = src[cIdx + 1];
        const cb = src[cIdx + 2];

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let sumW = 0;

        for (let ky = -kRad; ky <= kRad; ky++) {
          const ny = y + ky * step;
          if (ny < 0 || ny >= bh) continue;
          for (let kx = -kRad; kx <= kRad; kx++) {
            const nx = x + kx * step;
            if (nx < 0 || nx >= bw) continue;
            const nIdx = (ny * bw + nx) * 4;
            const dr = src[nIdx] - cr;
            const dg = src[nIdx + 1] - cg;
            const db = src[nIdx + 2] - cb;
            const colorDist = dr * dr + dg * dg + db * db;
            const wgt = Math.exp(-colorDist / sigmaColorSq2);
            sumR += src[nIdx] * wgt;
            sumG += src[nIdx + 1] * wgt;
            sumB += src[nIdx + 2] * wgt;
            sumW += wgt;
          }
        }

        if (sumW > 0) {
          const sr = sumR / sumW;
          const sg = sumG / sumW;
          const sb = sumB / sumW;
          dst[cIdx] = Math.round(cr + (sr - cr) * falloff);
          dst[cIdx + 1] = Math.round(cg + (sg - cg) * falloff);
          dst[cIdx + 2] = Math.round(cb + (sb - cb) * falloff);
        }
      }
    }

    ctx.putImageData(dstImg, bx0, by0);
    return;
  }

  // Inverse bilinear sampling for smooth Push / Pinch / Bloat warp
  const moveX = x1 - x0;
  const moveY = y1 - y0;

  for (let y = 0; y < bh; y++) {
    const gy = by0 + y;
    const dy = gy - cy;
    for (let x = 0; x < bw; x++) {
      const gx = bx0 + x;
      const dx = gx - cx;
      const distSq = dx * dx + dy * dy;
      if (distSq >= rSq) continue;

      const dist = Math.sqrt(distSq);
      const t = 1 - dist / r;
      const falloff = t * t * (3 - 2 * t); // smoothstep

      let sx = x;
      let sy = y;

      if (tool === "push") {
        const power = falloff * (0.38 + strength * 0.45);
        sx = x - moveX * power;
        sy = y - moveY * power;
      } else if (tool === "pinch") {
        const factor = 1 + falloff * strength * 0.24;
        sx = cx - bx0 + dx * factor;
        sy = cy - by0 + dy * factor;
      } else if (tool === "bloat") {
        const factor = 1 - falloff * strength * 0.22;
        sx = cx - bx0 + dx * factor;
        sy = cy - by0 + dy * factor;
      }

      // Bilinear sample from src
      const fx = Math.max(0, Math.min(bw - 1.001, sx));
      const fy = Math.max(0, Math.min(bh - 1.001, sy));
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const ux = fx - ix;
      const uy = fy - iy;

      const i00 = (iy * bw + ix) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + bw * 4;
      const i11 = i01 + 4;
      const dIdx = (y * bw + x) * 4;

      for (let ch = 0; ch < 4; ch++) {
        const top = src[i00 + ch] * (1 - ux) + src[i10 + ch] * ux;
        const bot = src[i01 + ch] * (1 - ux) + src[i11 + ch] * ux;
        dst[dIdx + ch] = Math.round(top * (1 - uy) + bot * uy);
      }
    }
  }

  ctx.putImageData(dstImg, bx0, by0);
}

/* ============================================================================
 * 3. ĐIỂM NHẤN ADS: CỨU NGƯỢC SÁNG HDR, COLOR SPLASH & TIA SÁNG ZOOM BURST
 * ============================================================================ */

export interface AdsPopOptions {
  hdrRescue: number; // 0..100 (shadow lift + highlight pull + clarity)
  colorSplashEnabled: boolean;
  targetHue: number; // 0..360
  hueTolerance: number; // 12..90
  keepBoost: number; // 0..60 extra saturation on kept color
  zoomBurst: number; // 0..100 radial motion/spotlight strength
  focusX: number; // 0..1
  focusY: number; // 0..1
  vignette: number; // 0..80
}

export function rgbToHue(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return { h, s, l };
}

export function renderAdsPopCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  opts: AdsPopOptions,
  highRes = false
): HTMLCanvasElement {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const maxSide = highRes ? 1600 : 880;
  const scale = Math.min(1, maxSide / Math.max(1, sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return c;

  ctx.drawImage(source, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const hdrAmt = opts.hdrRescue / 100;
  const boostMult = 1 + opts.keepBoost / 100;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // 1. HDR Backlight Rescue (Shadow lift + Highlight recovery + Midtone micro-contrast)
    if (hdrAmt > 0.01) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // Lift dark shadows smoothly without washing out blacks
      const shadowGain = Math.pow(1 - lum, 2.2) * hdrAmt * 0.62;
      // Recover blown highlights gently
      const hiPull = Math.pow(lum, 2.6) * hdrAmt * 0.16;
      const factor = 1 + shadowGain - hiPull;

      r = Math.min(255, Math.max(0, r * factor));
      g = Math.min(255, Math.max(0, g * factor));
      b = Math.min(255, Math.max(0, b * factor));

      // Gentle S-curve clarity & vibrance lift
      const mean = (r + g + b) / 3;
      const vib = 1 + hdrAmt * 0.16;
      r = Math.min(255, Math.max(0, mean + (r - mean) * vib));
      g = Math.min(255, Math.max(0, mean + (g - mean) * vib));
      b = Math.min(255, Math.max(0, mean + (b - mean) * vib));
    }

    // 2. Color Splash (keep target hue range vibrant, desaturate everything else to rich monochrome)
    if (opts.colorSplashEnabled) {
      const { h: hue, s: sat } = rgbToHue(r, g, b);
      let diff = Math.abs(hue - opts.targetHue);
      if (diff > 180) diff = 360 - diff;

      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      const softEdge = opts.hueTolerance + 18;

      if (sat > 0.11 && diff <= softEdge) {
        const keep =
          diff <= opts.hueTolerance
            ? 1
            : 1 - (diff - opts.hueTolerance) / Math.max(1, softEdge - opts.hueTolerance);
        const br = Math.min(255, Math.max(0, gray + (r - gray) * boostMult));
        const bg = Math.min(255, Math.max(0, gray + (g - gray) * boostMult));
        const bb = Math.min(255, Math.max(0, gray + (b - gray) * boostMult));
        r = gray + (br - gray) * keep;
        g = gray + (bg - gray) * keep;
        b = gray + (bb - gray) * keep;
      } else {
        // Rich slightly-contrasty B&W background
        const bw = Math.min(255, Math.max(0, (gray - 128) * 1.08 + 128));
        r = bw;
        g = bw;
        b = bw;
      }
    }

    data[i] = Math.round(r);
    data[i + 1] = Math.round(g);
    data[i + 2] = Math.round(b);
  }

  ctx.putImageData(imgData, 0, 0);

  // 3. Radial Zoom Burst (draws multi-step zoomed layers masked cleanly outside focal center)
  const fx = opts.focusX * w;
  const fy = opts.focusY * h;
  if (opts.zoomBurst > 2) {
    const snap = document.createElement("canvas");
    snap.width = w;
    snap.height = h;
    const sctx = snap.getContext("2d");
    if (sctx) sctx.drawImage(c, 0, 0);

    const burstCanvas = document.createElement("canvas");
    burstCanvas.width = w;
    burstCanvas.height = h;
    const bctx = burstCanvas.getContext("2d");
    if (bctx) {
      bctx.drawImage(snap, 0, 0);
      const steps = 7;
      const maxZoom = 1 + (opts.zoomBurst / 100) * 0.22;
      for (let sIdx = 1; sIdx <= steps; sIdx++) {
        const z = 1 + ((maxZoom - 1) * sIdx) / steps;
        bctx.save();
        bctx.globalAlpha = 0.22 * (1 - sIdx / (steps + 2));
        bctx.translate(fx, fy);
        bctx.scale(z, z);
        bctx.drawImage(snap, -fx, -fy);
        bctx.restore();
      }

      // Punch a crisp sharp center hole so the product remains 100% tack-sharp
      bctx.save();
      bctx.globalCompositeOperation = "destination-out";
      const clearR = Math.min(w, h) * 0.36;
      const maskGrad = bctx.createRadialGradient(fx, fy, clearR * 0.35, fx, fy, clearR);
      maskGrad.addColorStop(0, "rgba(0,0,0,1)");
      maskGrad.addColorStop(0.65, "rgba(0,0,0,0.85)");
      maskGrad.addColorStop(1, "rgba(0,0,0,0)");
      bctx.fillStyle = maskGrad;
      bctx.fillRect(0, 0, w, h);
      bctx.restore();

      ctx.drawImage(burstCanvas, 0, 0);
    }
  }

  // 4. Spotlight Vignette centered on focus point
  if (opts.vignette > 0) {
    const vGrad = ctx.createRadialGradient(
      fx,
      fy,
      Math.min(w, h) * 0.26,
      fx,
      fy,
      Math.max(w, h) * 0.78
    );
    vGrad.addColorStop(0, "rgba(0,0,0,0)");
    vGrad.addColorStop(1, `rgba(10,14,10,${(opts.vignette / 100) * 0.75})`);
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);
  }

  return c;
}
