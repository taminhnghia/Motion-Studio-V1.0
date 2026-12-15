import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "./logoImageLabEngine";
import { createStarterSceneCanvas, type StarterSceneId } from "./pdfExifPosterEngine";

export type ReelAspectId = "9:16" | "1:1" | "16:9";
export type ReelTransition = "crossfade" | "slide-left" | "whip-zoom" | "film-flash";
export type ReelKenBurns = "auto-alternate" | "zoom-in" | "zoom-out" | "pan-right";
export type ReelCaptionStyle = "minimal" | "magazine" | "promo";
export type ReelMusicPreset = "none" | "lofi-cafe" | "upbeat-promo" | "luxury-ambient" | "custom";

export interface ReelSlide {
  id: string;
  name: string;
  source: HTMLImageElement | HTMLCanvasElement;
  previewUrl: string;
  title: string;
  subtitle: string;
  badge: string;
}

export interface ReelConfig {
  aspect: ReelAspectId;
  slideDurationSec: number; // 2.0..5.0
  transition: ReelTransition;
  kenBurns: ReelKenBurns;
  captionStyle: ReelCaptionStyle;
  showBrandLogo: boolean;
  musicPreset: ReelMusicPreset;
  brandName: string;
}

export const REEL_ASPECTS: Array<{ id: ReelAspectId; label: string; w: number; h: number }> = [
  { id: "9:16", label: "9:16 TikTok / Reels", w: 720, h: 1280 },
  { id: "1:1", label: "1:1 FB / IG Feed", w: 1080, h: 1080 },
  { id: "16:9", label: "16:9 YouTube", w: 1280, h: 720 },
];

export const REEL_TRANSITIONS: Array<{ id: ReelTransition; label: string }> = [
  { id: "crossfade", label: "Mờ dần điện ảnh (Crossfade)" },
  { id: "slide-left", label: "Trượt ngang mượt (Slide)" },
  { id: "whip-zoom", label: "Phóng nhanh (Whip-Zoom)" },
  { id: "film-flash", label: "Chớp sáng phim (Film Flash)" },
];

export const REEL_MUSIC_PRESETS: Array<{ id: ReelMusicPreset; label: string }> = [
  { id: "lofi-cafe", label: "Lo-Fi Cafe Chill (Tích hợp)" },
  { id: "upbeat-promo", label: "Nhịp Promo Sôi động (Tích hợp)" },
  { id: "luxury-ambient", label: "Ambient Sang trọng (Tích hợp)" },
  { id: "none", label: "Không nhạc nền" },
];

export function createDemoReelSlides(brandName: string): ReelSlide[] {
  const defs: Array<{ scene: StarterSceneId; title: string; subtitle: string; badge: string }> = [
    {
      scene: "espresso-warm",
      title: "HƯƠNG VỊ NGUYÊN BẢN",
      subtitle: `${brandName} · Rang mộc thủ công mỗi sáng`,
      badge: "NEW MENU",
    },
    {
      scene: "cream-editorial",
      title: "COMBO SÁNG CHỈ 49K",
      subtitle: "Cà phê đặc sản kèm bánh nướng giòn nóng",
      badge: "GIẢM 30%",
    },
    {
      scene: "forest-luxury",
      title: "KHÔNG GIAN XANH YÊN TĨNH",
      subtitle: "Góc làm việc & gặp gỡ lý tưởng giữa phố",
      badge: "CHECK-IN 5★",
    },
    {
      scene: "night-roast",
      title: "GHÉ QUÁN HÔM NAY",
      subtitle: "Giao nhanh 15 phút · Tích điểm thành viên",
      badge: "FREESHIP",
    },
  ];

  return defs.map((d, idx) => {
    const c = createStarterSceneCanvas(d.scene, 720, 1280, brandName);
    return {
      id: `demo-slide-${idx + 1}`,
      name: `canh-${idx + 1}.jpg`,
      source: c,
      previewUrl: c.toDataURL("image/jpeg", 0.68),
      title: d.title,
      subtitle: d.subtitle,
      badge: d.badge,
    };
  });
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function drawCoverImageKenBurns(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  w: number,
  h: number,
  localProgress: number, // 0..1
  motion: ReelKenBurns,
  slideIdx: number,
  extraScale = 1,
  offsetX = 0
) {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width || 1 : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height || 1 : source.height;
  const baseCover = Math.max(w / sw, h / sh);

  let resolvedMotion = motion;
  if (motion === "auto-alternate") {
    const cycle: ReelKenBurns[] = ["zoom-in", "pan-right", "zoom-out", "zoom-in"];
    resolvedMotion = cycle[slideIdx % cycle.length];
  }

  let scale = 1.0;
  let panX = 0;
  let panY = 0;
  const p = Math.max(0, Math.min(1, localProgress));

  if (resolvedMotion === "zoom-in") {
    scale = 1.0 + p * 0.14;
  } else if (resolvedMotion === "zoom-out") {
    scale = 1.16 - p * 0.14;
  } else if (resolvedMotion === "pan-right") {
    scale = 1.14;
    panX = (p - 0.5) * w * 0.08;
    panY = (0.5 - p) * h * 0.02;
  }

  const finalScale = baseCover * scale * extraScale;
  const dw = sw * finalScale;
  const dh = sh * finalScale;
  const dx = (w - dw) * 0.5 + panX + offsetX;
  const dy = (h - dh) * 0.5 + panY;

  ctx.drawImage(source, dx, dy, dw, dh);
}

function drawSlideCaptionAndLogo(
  ctx: CanvasRenderingContext2D,
  slide: ReelSlide,
  w: number,
  h: number,
  localProgress: number,
  cfg: ReelConfig,
  logo: SegmentedLogo | null,
  alphaMul = 1
) {
  const unit = Math.min(w, h) / 720;
  const enter = easeInOutCubic(Math.min(1, localProgress / 0.22));
  const exit = localProgress > 0.86 ? 1 - (localProgress - 0.86) / 0.14 : 1;
  const textAlpha = Math.max(0, Math.min(1, enter * exit * alphaMul));

  // Bottom readability gradient
  const scrim = ctx.createLinearGradient(0, h * 0.52, 0, h);
  scrim.addColorStop(0, "rgba(10,14,11,0)");
  scrim.addColorStop(0.55, "rgba(10,14,11,0.52)");
  scrim.addColorStop(1, "rgba(10,14,11,0.86)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, h * 0.52, w, h * 0.48);

  // Brand logo top-left or top-center
  if (cfg.showBrandLogo && logo) {
    ctx.save();
    ctx.globalAlpha = 0.94;
    const { x, y, w: lw, h: lh } = logo.bounds;
    const maxW = 148 * unit;
    const maxH = 92 * unit;
    const sc = Math.min(maxW / Math.max(1, lw), maxH / Math.max(1, lh));
    const dw = lw * sc;
    const dh = lh * sc;
    ctx.shadowColor = "rgba(0,0,0,0.38)";
    ctx.shadowBlur = 14 * unit;
    ctx.drawImage(logo.fullCanvas, x, y, lw, lh, 36 * unit, 40 * unit, dw, dh);
    ctx.restore();
  }

  // Animated Caption block
  ctx.save();
  ctx.globalAlpha = textAlpha;
  const riseY = (1 - enter) * 28 * unit;
  const baseY = h * 0.78 + riseY;

  if (slide.badge.trim()) {
    const bfs = Math.round(22 * unit);
    ctx.font = `800 ${bfs}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const bw = ctx.measureText(slide.badge.trim()).width + 32 * unit;
    const bh = bfs + 18 * unit;
    const bx = cfg.captionStyle === "minimal" ? 42 * unit : (w - bw) * 0.5;
    const by = baseY - 92 * unit;

    ctx.fillStyle = cfg.captionStyle === "promo" ? "#D92D20" : "#0D4F09";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(slide.badge.trim(), bx + bw * 0.5, by + bh * 0.5 + 1);
  }

  const alignCenter = cfg.captionStyle !== "minimal";
  const tx = alignCenter ? w * 0.5 : 42 * unit;
  ctx.textAlign = alignCenter ? "center" : "left";
  ctx.textBaseline = "middle";

  if (slide.title.trim()) {
    const tfs = Math.round((cfg.captionStyle === "promo" ? 50 : 44) * unit);
    ctx.font = `800 ${tfs}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 16 * unit;
    ctx.fillStyle = cfg.captionStyle === "promo" ? "#FDE047" : "#FFFFFF";
    ctx.fillText(slide.title.trim(), tx, baseY);
  }

  if (slide.subtitle.trim()) {
    const sfs = Math.round(24 * unit);
    ctx.font = `500 ${sfs}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.fillText(slide.subtitle.trim(), tx, baseY + 46 * unit);
  }

  ctx.restore();
}

export function renderReelFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  slides: ReelSlide[],
  timeSec: number,
  cfg: ReelConfig,
  logo: SegmentedLogo | null
): void {
  if (slides.length === 0) return;
  const dur = Math.max(1.5, cfg.slideDurationSec);
  const totalDur = dur * slides.length;
  const t = ((timeSec % totalDur) + totalDur) % totalDur;
  const idx = Math.min(slides.length - 1, Math.floor(t / dur));
  const localSec = t - idx * dur;
  const localP = localSec / dur;
  const transDur = Math.min(0.55, dur * 0.25);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#111512";
  ctx.fillRect(0, 0, w, h);

  const curSlide = slides[idx];
  const nextIdx = (idx + 1) % slides.length;
  const nextSlide = slides[nextIdx];
  const inTrans = slides.length > 1 && localSec >= dur - transDur;
  const trP = inTrans ? easeInOutCubic((localSec - (dur - transDur)) / transDur) : 0;

  if (!inTrans) {
    drawCoverImageKenBurns(ctx, curSlide.source, w, h, localP, cfg.kenBurns, idx);
    drawSlideCaptionAndLogo(ctx, curSlide, w, h, localP, cfg, logo, 1);
  } else if (cfg.transition === "slide-left") {
    ctx.save();
    drawCoverImageKenBurns(ctx, curSlide.source, w, h, localP, cfg.kenBurns, idx, 1, -trP * w);
    drawCoverImageKenBurns(ctx, nextSlide.source, w, h, 0, cfg.kenBurns, nextIdx, 1, (1 - trP) * w);
    ctx.restore();
    drawSlideCaptionAndLogo(ctx, curSlide, w, h, localP, cfg, logo, 1 - trP);
  } else if (cfg.transition === "whip-zoom") {
    ctx.save();
    drawCoverImageKenBurns(
      ctx,
      curSlide.source,
      w,
      h,
      localP,
      cfg.kenBurns,
      idx,
      1 + trP * 0.28
    );
    ctx.globalAlpha = trP;
    drawCoverImageKenBurns(
      ctx,
      nextSlide.source,
      w,
      h,
      0,
      cfg.kenBurns,
      nextIdx,
      1.22 - trP * 0.22
    );
    ctx.restore();
    drawSlideCaptionAndLogo(ctx, curSlide, w, h, localP, cfg, logo, 1 - trP);
  } else {
    // crossfade or film-flash
    drawCoverImageKenBurns(ctx, curSlide.source, w, h, localP, cfg.kenBurns, idx);
    ctx.save();
    ctx.globalAlpha = trP;
    drawCoverImageKenBurns(ctx, nextSlide.source, w, h, 0, cfg.kenBurns, nextIdx);
    ctx.restore();
    if (cfg.transition === "film-flash") {
      const flashAlpha = Math.sin(trP * Math.PI) * 0.72;
      ctx.fillStyle = `rgba(255,246,228,${flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    drawSlideCaptionAndLogo(ctx, curSlide, w, h, localP, cfg, logo, 1 - trP);
  }

  // Subtle top story progress bars
  if (slides.length > 1) {
    const padX = 24;
    const gap = 6;
    const barW = (w - padX * 2 - gap * (slides.length - 1)) / slides.length;
    const barY = 16;
    for (let i = 0; i < slides.length; i++) {
      const bx = padX + i * (barW + gap);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(bx, barY, barW, 4);
      const fill = i < idx ? 1 : i === idx ? localP : 0;
      if (fill > 0) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(bx, barY, barW * fill, 4);
      }
    }
  }
}

/* ============================================================================
 * BUILT-IN ROYALTY-FREE WEBAUDIO BACKING TRACK + VIDEO EXPORTER
 * ============================================================================ */

function scheduleSynthBackingTrack(
  audioCtx: AudioContext,
  dest: AudioNode,
  preset: ReelMusicPreset,
  durationSec: number
): void {
  if (preset === "none" || preset === "custom") return;

  const master = audioCtx.createGain();
  master.gain.value = 0.24;
  master.connect(dest);

  const now = audioCtx.currentTime + 0.05;
  const chords =
    preset === "lofi-cafe"
      ? [
          [261.63, 329.63, 392.0, 493.88], // Cmaj7
          [220.0, 261.63, 329.63, 392.0], // Am7
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [196.0, 246.94, 293.66, 392.0], // G6
        ]
      : preset === "upbeat-promo"
        ? [
            [293.66, 369.99, 440.0], // D
            [220.0, 277.18, 329.63], // A
            [246.94, 293.66, 369.99], // Bm
            [196.0, 246.94, 293.66], // G
          ]
        : [
            [196.0, 246.94, 293.66, 369.99], // Gmaj7
            [164.81, 246.94, 293.66, 392.0], // Em9
            [130.81, 196.0, 246.94, 329.63], // Cmaj7
            [146.83, 220.0, 293.66, 369.99], // D6
          ];

  const beatStep = preset === "upbeat-promo" ? 0.5 : 0.75;
  const chordStep = beatStep * 4;
  let chordIdx = 0;

  for (let t = 0; t < durationSec; t += chordStep) {
    const notes = chords[chordIdx % chords.length];
    chordIdx++;
    const segDur = Math.min(chordStep, durationSec - t);
    for (const freq of notes) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = preset === "luxury-ambient" ? "sine" : "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + t);
      gain.gain.linearRampToValueAtTime(0.14, now + t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + Math.max(0.2, segDur));
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + t);
      osc.stop(now + t + segDur + 0.05);
    }
  }

  // Soft kick/pulse beat for Lo-Fi and Promo
  if (preset !== "luxury-ambient") {
    for (let t = 0; t < durationSec; t += beatStep) {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(115, now + t);
      osc.frequency.exponentialRampToValueAtTime(42, now + t + 0.11);
      g.gain.setValueAtTime(0.26, now + t);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + 0.14);
      osc.connect(g);
      g.connect(master);
      osc.start(now + t);
      osc.stop(now + t + 0.16);
    }
  }
}

export async function exportReelVideoFile(
  slides: ReelSlide[],
  cfg: ReelConfig,
  logo: SegmentedLogo | null,
  customAudioBuffer: AudioBuffer | null,
  onProgress?: (pct: number) => void
): Promise<{ filename: string; durationSec: number }> {
  if (slides.length === 0) throw new Error("Vui lòng thêm ít nhất 1 ảnh để tạo Video Reel.");
  const spec = REEL_ASPECTS.find((a) => a.id === cfg.aspect) ?? REEL_ASPECTS[0];
  const totalDur = Math.max(2, slides.length * cfg.slideDurationSec);

  const canvas = document.createElement("canvas");
  canvas.width = spec.w;
  canvas.height = spec.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ Canvas 2D.");

  const videoStream = canvas.captureStream(30);
  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

  let audioCtx: AudioContext | null = null;
  if (cfg.musicPreset !== "none") {
    try {
      audioCtx = new AudioContext();
      const mediaDest = audioCtx.createMediaStreamDestination();
      if (cfg.musicPreset === "custom" && customAudioBuffer) {
        const srcNode = audioCtx.createBufferSource();
        srcNode.buffer = customAudioBuffer;
        srcNode.loop = true;
        const g = audioCtx.createGain();
        g.gain.value = 0.78;
        srcNode.connect(g);
        g.connect(mediaDest);
        srcNode.start(audioCtx.currentTime + 0.04);
        srcNode.stop(audioCtx.currentTime + totalDur + 0.1);
      } else {
        scheduleSynthBackingTrack(audioCtx, mediaDest, cfg.musicPreset, totalDur);
      }
      tracks.push(...mediaDest.stream.getAudioTracks());
    } catch {
      // Fallback to silent video if audio capture blocked
    }
  }

  const combined = new MediaStream(tracks);
  const mimeCandidates = [
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  const chosenMime =
    mimeCandidates.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ||
    "";

  const recorder = new MediaRecorder(combined, {
    ...(chosenMime ? { mimeType: chosenMime } : {}),
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: chosenMime || "video/webm" }));
    };
  });

  recorder.start(120);
  const startMs = performance.now();

  await new Promise<void>((resolve) => {
    const step = (now: number) => {
      const elapsed = (now - startMs) / 1000;
      if (elapsed >= totalDur) {
        renderReelFrame(ctx, spec.w, spec.h, slides, totalDur - 0.02, cfg, logo);
        onProgress?.(100);
        resolve();
        return;
      }
      renderReelFrame(ctx, spec.w, spec.h, slides, elapsed, cfg, logo);
      onProgress?.(Math.min(99, Math.round((elapsed / totalDur) * 100)));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  recorder.stop();
  const videoBlob = await stopped;
  if (audioCtx) {
    try {
      await audioCtx.close();
    } catch {
      // Ignore
    }
  }

  const ext = (chosenMime || "").includes("mp4") ? "mp4" : "webm";
  const slug = cfg.brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "reel";
  const filename = `${slug}-reel-${cfg.aspect.replace(":", "x")}.${ext}`;
  downloadBlobFile(videoBlob, filename);
  return { filename, durationSec: totalDur };
}
