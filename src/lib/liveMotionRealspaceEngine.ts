import type { SegmentedLogo } from "../types/motion";

/* ============================================================================
 * 1. BIẾN 1 ẢNH TĨNH THÀNH VIDEO QUẢNG CÁO CÓ KHÓI BỐC / LẤP LÁNH / 2.5D PARALLAX
 * ============================================================================ */

export type MotionAtmosphereId = "hot-steam" | "luxury-sparkle" | "gold-bokeh" | "steam-sparkle";

export interface LiveMotionConfig {
  atmosphere: MotionAtmosphereId;
  ratio: "1:1" | "9:16";
  emitterX: number; // 0.1..0.9 normalized steam origin
  emitterY: number; // 0.15..0.85
  parallaxStrength: number; // 0..100
  effectIntensity: number; // 20..100
  showPromoBadge: boolean;
  promoTitle: string;
  promoPrice: string;
  accentColor: string;
}

export function createSampleHotCoffeePhoto(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 760;
  c.height = 760;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Moody cozy café wooden table scene — ideal for visible white rising steam + golden bokeh!
  const bg = ctx.createLinearGradient(0, 0, 0, 760);
  bg.addColorStop(0, "#1D1916");
  bg.addColorStop(0.58, "#2C241E");
  bg.addColorStop(0.581, "#4E3826");
  bg.addColorStop(1, "#332216");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 760, 760);

  // Soft warm ambient cafe wall bokeh circles
  ctx.fillStyle = "rgba(245, 198, 120, 0.10)";
  ctx.beginPath();
  ctx.arc(165, 175, 76, 0, Math.PI * 2);
  ctx.arc(605, 145, 92, 0, Math.PI * 2);
  ctx.arc(540, 260, 48, 0, Math.PI * 2);
  ctx.fill();

  // Ceramic saucer & cup
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(385, 622, 196, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#EAE3D8";
  ctx.beginPath();
  ctx.ellipse(380, 608, 186, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cup handle
  ctx.strokeStyle = "#EFE9DF";
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.arc(504, 502, 54, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();

  // Cup body
  const cup = ctx.createLinearGradient(252, 420, 508, 600);
  cup.addColorStop(0, "#F7F2EA");
  cup.addColorStop(0.55, "#E4DDD2");
  cup.addColorStop(1, "#C2B9AC");
  ctx.fillStyle = cup;
  ctx.beginPath();
  ctx.moveTo(246, 420);
  ctx.lineTo(514, 420);
  ctx.quadraticCurveTo(506, 600, 380, 606);
  ctx.quadraticCurveTo(254, 600, 246, 420);
  ctx.closePath();
  ctx.fill();

  // Hot espresso / cappuccino surface
  ctx.fillStyle = "#4A2A15";
  ctx.beginPath();
  ctx.ellipse(380, 422, 132, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#D6B792";
  ctx.beginPath();
  ctx.ellipse(380, 422, 92, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#FFFDF2";
  ctx.beginPath();
  const inner = outerR * 0.16;
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : inner;
    const ang = (i * Math.PI) / 4;
    const px = Math.cos(ang) * r;
    const py = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderLiveMotionFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  source: HTMLImageElement | HTMLCanvasElement,
  cfg: LiveMotionConfig,
  timeSec: number
): void {
  ctx.clearRect(0, 0, w, h);

  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;

  // Smooth looping 5-second camera 2.5D Parallax & Ken Burns motion
  const phase = (timeSec % 5) / 5;
  const angle = phase * Math.PI * 2;
  const pAmp = (cfg.parallaxStrength / 100) * 18;
  const camScale = 1.06 + (cfg.parallaxStrength / 100) * 0.045 * Math.sin(angle);
  const camDx = Math.sin(angle) * pAmp;
  const camDy = Math.cos(angle) * pAmp * 0.55;

  const baseScale = Math.max(w / Math.max(1, sw), h / Math.max(1, sh)) * camScale;
  const dw = sw * baseScale;
  const dh = sh * baseScale;

  ctx.save();
  ctx.drawImage(source, (w - dw) / 2 + camDx, (h - dh) / 2 + camDy, dw, dh);
  ctx.restore();

  const intensity = cfg.effectIntensity / 100;

  // 1. Billowing Procedural Hot Steam Plumes
  if (cfg.atmosphere === "hot-steam" || cfg.atmosphere === "steam-sparkle") {
    const ex = cfg.emitterX * w + camDx * 0.85;
    const ey = cfg.emitterY * h + camDy * 0.85;
    const puffs = 24;

    ctx.save();
    for (let i = 0; i < puffs; i++) {
      const life = ((timeSec * 0.34 + i / puffs) % 1); // 0 -> 1 rising smoothly
      const rise = life * h * 0.44;
      const sway =
        Math.sin(life * 5.2 + i * 1.9 + timeSec * 1.4) * (14 + life * 48) +
        ((i % 5) - 2) * 14;
      const px = ex + sway;
      const py = ey - rise;
      const radius = (22 + life * 74) * (w / 720);
      const fade = Math.sin(life * Math.PI) * 0.24 * intensity;

      const grad = ctx.createRadialGradient(px, py, radius * 0.08, px, py, radius);
      grad.addColorStop(0, `rgba(255, 252, 246, ${fade})`);
      grad.addColorStop(0.55, `rgba(248, 245, 240, ${fade * 0.45})`);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Luxury 4-Point Sparkle Glints
  if (cfg.atmosphere === "luxury-sparkle" || cfg.atmosphere === "steam-sparkle") {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const seedX = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const seedY = (Math.sin(i * 78.233) * 23421.631) % 1;
      const sx = (0.14 + Math.abs(seedX) * 0.72) * w + camDx * 1.15;
      const sy = (0.16 + Math.abs(seedY) * 0.66) * h + camDy * 1.15;
      const pulse = Math.max(0, Math.sin(timeSec * 2.8 + i * 1.7));
      const size = (10 + (i % 4) * 7) * (w / 720) * (0.45 + pulse * 0.75);
      drawFourPointStar(ctx, sx, sy, size, pulse * 0.88 * intensity);
    }
  }

  // 3. Floating Golden Commercial Bokeh Particles
  if (cfg.atmosphere === "gold-bokeh") {
    const orbs = 22;
    ctx.save();
    for (let i = 0; i < orbs; i++) {
      const life = (timeSec * 0.16 + i / orbs) % 1;
      const baseX = (Math.abs(Math.sin(i * 41.3)) * 0.88 + 0.06) * w;
      const px = baseX + Math.sin(timeSec * 1.3 + i) * 28;
      const py = h * (1.06 - life * 1.12);
      const r = (8 + (i % 5) * 8) * (w / 720);
      const alpha = Math.sin(life * Math.PI) * 0.45 * intensity;

      const g = ctx.createRadialGradient(px, py, 1, px, py, r);
      g.addColorStop(0, `rgba(255, 232, 160, ${alpha})`);
      g.addColorStop(0.6, `rgba(245, 194, 92, ${alpha * 0.45})`);
      g.addColorStop(1, "rgba(245, 194, 92, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Counter-Parallax Floating Commercial Promo Card (moves slightly opposite to background for 2.5D depth!)
  if (cfg.showPromoBadge) {
    const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";
    const s = w / 720;
    const bx = 34 * s - camDx * 0.45;
    const by = h - 134 * s - camDy * 0.45;
    const bw = w - 68 * s;
    const bh = 98 * s;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = 22 * s;
    ctx.shadowOffsetY = 8 * s;
    ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 20 * s);
    ctx.fill();
    ctx.restore();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#141714";
    ctx.font = `800 ${Math.round(24 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText((cfg.promoTitle || "CÀ PHÊ MUỐI SIGNATURE").slice(0, 26), bx + 24 * s, by + bh * 0.38);

    ctx.fillStyle = "#5F675F";
    ctx.font = `600 ${Math.round(14 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("Pha mới mỗi ly · Giao hỏa tốc 20 phút", bx + 24 * s, by + bh * 0.72);

    // Price pill right side
    const pw = 166 * s;
    const ph = 62 * s;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(bx + bw - pw - 18 * s, by + (bh - ph) / 2, pw, ph, 14 * s);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = `800 ${Math.round(24 * s)}px "JetBrains Mono", monospace`;
    ctx.fillText((cfg.promoPrice || "39.000đ").slice(0, 12), bx + bw - pw / 2 - 18 * s, by + bh / 2);
  }
}

export async function recordLiveMotionWebM(
  source: HTMLImageElement | HTMLCanvasElement,
  cfg: LiveMotionConfig,
  durationSec = 5
): Promise<Blob | null> {
  if (typeof MediaRecorder === "undefined") return null;

  const w = cfg.ratio === "9:16" ? 720 : 960;
  const h = cfg.ratio === "9:16" ? 1280 : 960;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const stream = canvas.captureStream(30);
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_500_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<Blob | null>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: "video/webm" }));
    };
    recorder.start();

    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = (now - start) / 1000;
      renderLiveMotionFrame(ctx, w, h, source, cfg, elapsed);
      if (elapsed < durationSec) {
        requestAnimationFrame(tick);
      } else {
        recorder.stop();
      }
    };
    requestAnimationFrame(tick);
  });
}

/* ============================================================================
 * 2. ƯỚM POSTER / BIỂN HIỆU LÊN ẢNH QUÁN THẬT BẰNG PHỐI CẢNH 4 GÓC (HOMOGRAPHY MESH)
 * ============================================================================ */

export interface QuadPoint {
  x: number; // 0..1 normalized relative to wall canvas
  y: number;
}

export type RealSpaceBlendMode = "source-over" | "multiply" | "hard-light";

export interface RealSpaceConfig {
  corners: [QuadPoint, QuadPoint, QuadPoint, QuadPoint]; // TL, TR, BR, BL
  blendMode: RealSpaceBlendMode;
  opacity: number; // 0.3..1
  addWallShadow: boolean;
}

export function createSampleCafeWallCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 960;
  c.height = 680;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Perspective angled architectural café interior wall (left closer, right receding)
  const wall = ctx.createLinearGradient(0, 0, 960, 0);
  wall.addColorStop(0, "#E7E1D6");
  wall.addColorStop(0.55, "#DCD4C7");
  wall.addColorStop(1, "#C5BCAE");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 960, 680);

  // Subtle architectural plaster grid & ceiling shadow
  const topShade = ctx.createLinearGradient(0, 0, 0, 140);
  topShade.addColorStop(0, "rgba(40,32,24,0.22)");
  topShade.addColorStop(1, "rgba(40,32,24,0)");
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 960, 140);

  // Wooden barista counter in foreground angled in perspective
  ctx.fillStyle = "#5E412B";
  ctx.beginPath();
  ctx.moveTo(0, 565);
  ctx.lineTo(960, 490);
  ctx.lineTo(960, 680);
  ctx.lineTo(0, 680);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#7A573B";
  ctx.beginPath();
  ctx.moveTo(0, 540);
  ctx.lineTo(960, 474);
  ctx.lineTo(960, 496);
  ctx.lineTo(0, 568);
  ctx.closePath();
  ctx.fill();

  // Warm hanging pendant spotlight cone from top
  const lamp = ctx.createRadialGradient(480, 110, 20, 480, 280, 380);
  lamp.addColorStop(0, "rgba(255, 245, 218, 0.32)");
  lamp.addColorStop(1, "rgba(255, 245, 218, 0)");
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, 960, 680);

  return c;
}

export function createDefaultSignArtworkCanvas(
  logo: SegmentedLogo | null,
  brandName: string
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 800;
  c.height = 560;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.fillStyle = "#0D4F09";
  ctx.fillRect(0, 0, 800, 560);
  ctx.strokeStyle = "#E59A1A";
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, 752, 512);

  let ty = 86;
  if (logo) {
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(200 / Math.max(1, bw), 150 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, 400 - dw / 2, ty, dw, dh);
    ty += dh + 26;
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = '800 58px "Outfit", sans-serif';
  ctx.fillText((brandName || "ROAR COFFEE").toUpperCase().slice(0, 18), 400, ty);
  ctx.fillStyle = "#FFD43B";
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("KHAI TRƯƠNG · MUA 1 TẶNG 1", 400, ty + 78);

  return c;
}

/** Draw one affine-mapped textured triangle (src triangle -> dst triangle) with tiny seam expansion */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  const denom = sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1);
  if (Math.abs(denom) < 1e-6) return;

  const m11 = (dx0 * (sy1 - sy2) + dx1 * (sy2 - sy0) + dx2 * (sy0 - sy1)) / denom;
  const m12 = (dy0 * (sy1 - sy2) + dy1 * (sy2 - sy0) + dy2 * (sy0 - sy1)) / denom;
  const m21 = (dx0 * (sx2 - sx1) + dx1 * (sx0 - sx2) + dx2 * (sx1 - sx0)) / denom;
  const m22 = (dy0 * (sx2 - sx1) + dy1 * (sx0 - sx2) + dy2 * (sx1 - sx0)) / denom;
  const dx =
    (dx0 * (sx1 * sy2 - sx2 * sy1) +
      dx1 * (sx2 * sy0 - sx0 * sy2) +
      dx2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;
  const dy =
    (dy0 * (sx1 * sy2 - sx2 * sy1) +
      dy1 * (sx2 * sy0 - sx0 * sy2) +
      dy2 * (sx0 * sy1 - sx1 * sy0)) /
    denom;

  // Expand destination triangle slightly from centroid by 0.6px to prevent anti-alias seam cracks
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const exp = (x: number, y: number): [number, number] => {
    const vx = x - cx;
    const vy = y - cy;
    const l = Math.hypot(vx, vy) || 1;
    return [x + (vx / l) * 0.65, y + (vy / l) * 0.65];
  };
  const [ex0, ey0] = exp(dx0, dy0);
  const [ex1, ey1] = exp(dx1, dy1);
  const [ex2, ey2] = exp(dx2, dy2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(m11, m12, m21, m22, dx, dy);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

export function renderRealSpacePerspectiveCanvas(
  wallImg: HTMLImageElement | HTMLCanvasElement,
  artworkImg: HTMLImageElement | HTMLCanvasElement,
  cfg: RealSpaceConfig,
  showHandles = true,
  highRes = false
): HTMLCanvasElement {
  const ww = wallImg instanceof HTMLImageElement ? wallImg.naturalWidth || wallImg.width : wallImg.width;
  const wh = wallImg instanceof HTMLImageElement ? wallImg.naturalHeight || wallImg.height : wallImg.height;
  const maxSide = highRes ? 1600 : 860;
  const scale = Math.min(1, maxSide / Math.max(1, ww, wh));
  const w = Math.max(1, Math.round(ww * scale));
  const h = Math.max(1, Math.round(wh * scale));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.drawImage(wallImg, 0, 0, w, h);

  const pts = cfg.corners.map((p) => ({ x: p.x * w, y: p.y * h }));
  const [p0, p1, p2, p3] = pts;

  // Soft cast shadow behind sign/poster on real wall
  if (cfg.addWallShadow) {
    ctx.save();
    ctx.shadowColor = "rgba(18, 16, 12, 0.42)";
    ctx.shadowBlur = Math.round(18 * (w / 860));
    ctx.shadowOffsetX = Math.round(6 * (w / 860));
    ctx.shadowOffsetY = Math.round(10 * (w / 860));
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Bilinear subdivided 14x14 mesh perspective warp onto an isolated layer so blendMode & opacity apply cleanly
  const warpCanvas = document.createElement("canvas");
  warpCanvas.width = w;
  warpCanvas.height = h;
  const wctx = warpCanvas.getContext("2d");
  if (wctx) {
    const aw = artworkImg instanceof HTMLImageElement ? artworkImg.naturalWidth || artworkImg.width : artworkImg.width;
    const ah = artworkImg instanceof HTMLImageElement ? artworkImg.naturalHeight || artworkImg.height : artworkImg.height;
    const N = 12;

    const interp = (u: number, v: number) => ({
      x:
        (1 - u) * (1 - v) * p0.x +
        u * (1 - v) * p1.x +
        u * v * p2.x +
        (1 - u) * v * p3.x,
      y:
        (1 - u) * (1 - v) * p0.y +
        u * (1 - v) * p1.y +
        u * v * p2.y +
        (1 - u) * v * p3.y,
    });

    for (let j = 0; j < N; j++) {
      const v0 = j / N;
      const v1 = (j + 1) / N;
      for (let i = 0; i < N; i++) {
        const u0 = i / N;
        const u1 = (i + 1) / N;

        const d00 = interp(u0, v0);
        const d10 = interp(u1, v0);
        const d11 = interp(u1, v1);
        const d01 = interp(u0, v1);

        drawTexturedTriangle(
          wctx,
          artworkImg,
          u0 * aw,
          v0 * ah,
          u1 * aw,
          v0 * ah,
          u1 * aw,
          v1 * ah,
          d00.x,
          d00.y,
          d10.x,
          d10.y,
          d11.x,
          d11.y
        );
        drawTexturedTriangle(
          wctx,
          artworkImg,
          u0 * aw,
          v0 * ah,
          u1 * aw,
          v1 * ah,
          u0 * aw,
          v1 * ah,
          d00.x,
          d00.y,
          d11.x,
          d11.y,
          d01.x,
          d01.y
        );
      }
    }

    ctx.save();
    ctx.globalAlpha = cfg.opacity;
    ctx.globalCompositeOperation = cfg.blendMode;
    ctx.drawImage(warpCanvas, 0, 0);
    ctx.restore();
  }

  // Interactive draggable 4-corner handles (preview only)
  if (showHandles) {
    ctx.save();
    ctx.strokeStyle = "#0D4F09";
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    const labels = ["1", "2", "3", "4"];
    pts.forEach((pt, idx) => {
      ctx.fillStyle = "#0D4F09";
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.fillText(labels[idx], pt.x, pt.y);
    });
    ctx.restore();
  }

  return c;
}
