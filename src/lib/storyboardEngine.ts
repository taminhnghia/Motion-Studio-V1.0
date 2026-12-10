import { GIFEncoder, applyPalette, quantize } from "gifenc";
import type { AspectRatioId, MotionConfig, SegmentedLogo } from "../types/motion";
import { createExportAudioTrack } from "./audioSting";
import { getSupportedVideoFormat, type VideoFormatInfo } from "./exporters";
import { renderMotionFrame } from "./motionEngine";
import { getAspectRatioMeta } from "./motionPresets";

export type StoryboardTransitionId = "crossfade" | "slide-left" | "zoom-cut";
export type StoryboardKenBurnsId = "zoom-in" | "zoom-out" | "pan-right" | "none";
export type StoryboardLogoPlacementId =
  | "center-hero"
  | "watermark-br"
  | "watermark-tr"
  | "watermark-tl"
  | "none";

export interface StoryboardScene {
  id: string;
  title: string;
  bgType: "logo-card" | "photo";
  photoSrc?: string;
  photoLabel?: string;
  caption: string;
  subCaption: string;
  durationSec: number;
  kenBurns: StoryboardKenBurnsId;
  logoPlacement: StoryboardLogoPlacementId;
  overlayOpacity: number; // 0 to 0.75
}

export interface StoryboardProject {
  scenes: StoryboardScene[];
  aspectRatio: AspectRatioId;
  transition: StoryboardTransitionId;
  transitionSec: number;
  logoScale: number; // watermark scale 0.16 - 0.36
}

export function getTotalStoryboardDuration(project: StoryboardProject): number {
  if (project.scenes.length === 0) return 1;
  const sum = project.scenes.reduce((acc, s) => acc + Math.max(1.2, s.durationSec), 0);
  const overlap =
    Math.max(0, project.scenes.length - 1) * Math.min(0.8, Math.max(0, project.transitionSec));
  return Math.max(1.5, sum - overlap);
}

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutCubic(t: number): number {
  const u = 1 - Math.max(0, Math.min(1, t));
  return 1 - u * u * u;
}

function drawCoverImageWithKenBurns(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  localProgress: number,
  kenBurns: StoryboardKenBurnsId
): void {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const baseScale = Math.max(width / iw, height / ih);

  let zoom = 1;
  let panX = 0;
  if (kenBurns === "zoom-in") {
    zoom = 1 + 0.12 * localProgress;
  } else if (kenBurns === "zoom-out") {
    zoom = 1.12 - 0.12 * localProgress;
  } else if (kenBurns === "pan-right") {
    zoom = 1.1;
    panX = (localProgress - 0.5) * width * 0.08;
  }

  const dw = iw * baseScale * zoom;
  const dh = ih * baseScale * zoom;
  const dx = (width - dw) / 2 + panX;
  const dy = (height - dh) / 2;

  ctx.drawImage(img, dx, dy, dw, dh);
}

function renderSingleSceneToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: StoryboardScene,
  localProgress: number,
  logo: SegmentedLogo,
  baseConfig: MotionConfig,
  project: StoryboardProject,
  imageCache: Map<string, HTMLImageElement>
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  if (scene.bgType === "logo-card") {
    // Full animated logo scene using user's active motion preset & backdrop
    const cardConfig: MotionConfig = {
      ...baseConfig,
      aspectRatio: project.aspectRatio,
      logoPosition: "center",
      headlineText: scene.caption,
      headlinePosition: "bottom",
      locationBadge: scene.subCaption,
      ctaText: "",
      qrUrl: "",
      enableOutro: false,
    };
    renderMotionFrame(ctx, width, height, localProgress, cardConfig, logo, {
      customBgImage: null,
      qrCanvas: null,
    });
    ctx.restore();
    return;
  }

  // Photo scene with Ken Burns + Scrim + Animated Logo Watermark + Lower-Third Caption
  const img = scene.photoSrc ? imageCache.get(scene.photoSrc) : undefined;
  if (img && img.complete && (img.naturalWidth || img.width) > 0) {
    drawCoverImageWithKenBurns(ctx, img, width, height, localProgress, scene.kenBurns);
  } else {
    const [r, g, b] = logo.dominantRgb;
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, `rgb(${Math.round(r * 0.45)}, ${Math.round(g * 0.45)}, ${Math.round(b * 0.45)})`);
    grad.addColorStop(1, "#111511");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // Measured dark scrim for legibility
  if (scene.overlayOpacity > 0.01) {
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, `rgba(10, 12, 10, ${scene.overlayOpacity * 0.55})`);
    scrim.addColorStop(0.5, `rgba(10, 12, 10, ${scene.overlayOpacity * 0.3})`);
    scrim.addColorStop(1, `rgba(10, 12, 10, ${Math.min(0.88, scene.overlayOpacity + 0.25)})`);
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }

  // Animated Logo overlay (either hero center or persistent corner watermark)
  if (scene.logoPlacement !== "none") {
    const overlayCanvas = document.createElement("canvas");
    overlayCanvas.width = width;
    overlayCanvas.height = height;
    const octx = overlayCanvas.getContext("2d");
    if (octx) {
      const posMap: Record<
        Exclude<StoryboardLogoPlacementId, "none">,
        MotionConfig["logoPosition"]
      > = {
        "center-hero": "center",
        "watermark-br": "bottom-right",
        "watermark-tr": "top-right",
        "watermark-tl": "top-left",
      };
      const overlayConfig: MotionConfig = {
        ...baseConfig,
        aspectRatio: project.aspectRatio,
        backdrop: "transparent",
        logoPosition: posMap[scene.logoPlacement],
        scale:
          scene.logoPlacement === "center-hero"
            ? Math.min(0.68, baseConfig.scale)
            : project.logoScale,
        logoOpacity: scene.logoPlacement === "center-hero" ? 1 : 0.92,
        headlineText: "",
        locationBadge: "",
        ctaText: "",
        qrUrl: "",
        enableOutro: false,
      };
      renderMotionFrame(octx, width, height, localProgress, overlayConfig, logo, {
        customBgImage: null,
        qrCanvas: null,
      });
      ctx.drawImage(overlayCanvas, 0, 0);
    }
  }

  // Editorial animated caption + subtitle block
  const cap = scene.caption.trim();
  const sub = scene.subCaption.trim();
  if (cap || sub) {
    const enter = easeOutCubic(Math.min(1, localProgress / 0.22));
    const exit = localProgress > 0.86 ? 1 - (localProgress - 0.86) / 0.14 : 1;
    const alpha = Math.max(0, Math.min(1, enter * exit));
    const minSide = Math.min(width, height);
    const padX = Math.round(width * 0.065);
    const padY = Math.round(height * 0.075);
    const slideY = (1 - enter) * minSide * 0.035;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";

    const capSize = Math.round(minSide * 0.056);
    const subSize = Math.round(minSide * 0.03);

    const anchorY = height - padY + slideY;

    if (sub) {
      ctx.font = `500 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = "rgba(245, 247, 244, 0.88)";
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 10;
      ctx.fillText(sub, padX, anchorY, width - padX * 2);
    }

    if (cap) {
      ctx.font = `700 ${capSize}px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = "#FFFFFF";
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 14;
      ctx.fillText(cap, padX, sub ? anchorY - subSize * 1.45 : anchorY, width - padX * 2);
    }

    ctx.restore();
  }

  ctx.restore();
}

// Offscreen scratch buffers reused across frames to avoid GC churn
let scratchA: HTMLCanvasElement | null = null;
let scratchB: HTMLCanvasElement | null = null;

function getScratchCanvas(which: "A" | "B", w: number, h: number): HTMLCanvasElement {
  let c = which === "A" ? scratchA : scratchB;
  if (!c) {
    c = document.createElement("canvas");
    if (which === "A") scratchA = c;
    else scratchB = c;
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}

export function renderStoryboardFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  project: StoryboardProject,
  logo: SegmentedLogo,
  baseConfig: MotionConfig,
  imageCache: Map<string, HTMLImageElement>
): { activeSceneIndex: number } {
  const scenes = project.scenes;
  if (scenes.length === 0) {
    ctx.fillStyle = "#141714";
    ctx.fillRect(0, 0, width, height);
    return { activeSceneIndex: 0 };
  }

  const transSec = Math.min(0.8, Math.max(0.05, project.transitionSec));
  const totalDur = getTotalStoryboardDuration(project);
  const t = Math.max(0, Math.min(totalDur - 0.001, timeSec));

  // Build scene intervals
  const intervals: Array<{ start: number; end: number; dur: number }> = [];
  let cursor = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(1.2, scenes[i].durationSec);
    intervals.push({ start: cursor, end: cursor + dur, dur });
    cursor += dur - (i < scenes.length - 1 ? Math.min(transSec, dur * 0.45) : 0);
  }

  // Find active scene & optional outgoing transition
  let idx = 0;
  for (let i = 0; i < intervals.length; i++) {
    if (t >= intervals[i].start) idx = i;
  }

  // Check if we are in the overlap transition between idx-1 and idx
  const prevIdx = idx - 1;
  const inTransition =
    prevIdx >= 0 && t < intervals[prevIdx].end && intervals[prevIdx].end > intervals[idx].start;

  if (!inTransition) {
    const seg = intervals[idx];
    const localProgress = Math.max(0, Math.min(0.999, (t - seg.start) / seg.dur));
    renderSingleSceneToCanvas(
      ctx,
      width,
      height,
      scenes[idx],
      localProgress,
      logo,
      baseConfig,
      project,
      imageCache
    );
    return { activeSceneIndex: idx };
  }

  // Blend prevIdx -> idx
  const segA = intervals[prevIdx];
  const segB = intervals[idx];
  const overlapLen = Math.max(0.05, segA.end - segB.start);
  const rawMix = Math.max(0, Math.min(1, (t - segB.start) / overlapLen));
  const mix = easeInOutCubic(rawMix);

  const localA = Math.max(0, Math.min(0.999, (t - segA.start) / segA.dur));
  const localB = Math.max(0, Math.min(0.999, (t - segB.start) / segB.dur));

  const cA = getScratchCanvas("A", width, height);
  const cB = getScratchCanvas("B", width, height);
  const ctxA = cA.getContext("2d");
  const ctxB = cB.getContext("2d");

  if (ctxA && ctxB) {
    renderSingleSceneToCanvas(
      ctxA,
      width,
      height,
      scenes[prevIdx],
      localA,
      logo,
      baseConfig,
      project,
      imageCache
    );
    renderSingleSceneToCanvas(
      ctxB,
      width,
      height,
      scenes[idx],
      localB,
      logo,
      baseConfig,
      project,
      imageCache
    );

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    if (project.transition === "slide-left") {
      const shift = Math.round(width * mix);
      ctx.drawImage(cA, -shift, 0);
      ctx.drawImage(cB, width - shift, 0);
    } else if (project.transition === "zoom-cut") {
      ctx.save();
      const sA = 1 + 0.14 * mix;
      ctx.globalAlpha = 1 - mix;
      ctx.translate(width / 2, height / 2);
      ctx.scale(sA, sA);
      ctx.drawImage(cA, -width / 2, -height / 2);
      ctx.restore();

      ctx.save();
      const sB = 0.92 + 0.08 * mix;
      ctx.globalAlpha = mix;
      ctx.translate(width / 2, height / 2);
      ctx.scale(sB, sB);
      ctx.drawImage(cB, -width / 2, -height / 2);
      ctx.restore();
    } else {
      // crossfade
      ctx.globalAlpha = 1;
      ctx.drawImage(cA, 0, 0);
      ctx.globalAlpha = mix;
      ctx.drawImage(cB, 0, 0);
    }
    ctx.restore();
  }

  return { activeSceneIndex: mix >= 0.5 ? idx : prevIdx };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportStoryboardVideo(
  project: StoryboardProject,
  logo: SegmentedLogo,
  baseConfig: MotionConfig,
  imageCache: Map<string, HTMLImageElement>,
  options: {
    customAudioBuffer?: AudioBuffer | null;
    onProgress?: (pct: number) => void;
  }
): Promise<VideoFormatInfo> {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Trình duyệt không hỗ trợ ghi video. Hãy chọn xuất ảnh động GIF.");
  }
  const format = getSupportedVideoFormat();
  const ratio = getAspectRatioMeta(project.aspectRatio);
  const width = ratio.width;
  const height = ratio.height;
  const totalDur = getTotalStoryboardDuration(project);
  const durationMs = Math.round(totalDur * 1000);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas xuất video Storyboard.");

  renderStoryboardFrame(ctx, width, height, 0, project, logo, baseConfig, imageCache);

  const videoStream = canvas.captureStream(30);
  const audioBundle = createExportAudioTrack(
    baseConfig.soundSting,
    totalDur,
    options.customAudioBuffer
  );

  const combined = new MediaStream();
  videoStream.getVideoTracks().forEach((t) => combined.addTrack(t));
  if (audioBundle.track) combined.addTrack(audioBundle.track);

  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(combined, {
      ...(format.mimeType ? { mimeType: format.mimeType } : {}),
      videoBitsPerSecond: 6_000_000,
    });
  } catch {
    audioBundle.cleanup();
    recorder = new MediaRecorder(videoStream, {
      ...(format.mimeType ? { mimeType: format.mimeType } : {}),
      videoBitsPerSecond: 6_000_000,
    });
  }

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<VideoFormatInfo>((resolve, reject) => {
    recorder.onerror = () => {
      audioBundle.cleanup();
      reject(new Error("Lỗi khi ghi video Storyboard."));
    };
    recorder.onstop = () => {
      audioBundle.cleanup();
      const blob = new Blob(chunks, {
        type: format.mimeType || (format.ext === "mp4" ? "video/mp4" : "video/webm"),
      });
      triggerDownload(
        blob,
        `roar-storyboard-${project.aspectRatio.replace(":", "x")}.${format.ext}`
      );
      options.onProgress?.(100);
      resolve(format);
    };

    recorder.start(120);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const tSec = Math.min(totalDur - 0.001, elapsed / 1000);
      renderStoryboardFrame(ctx, width, height, tSec, project, logo, baseConfig, imageCache);
      options.onProgress?.(Math.min(99, Math.round((elapsed / durationMs) * 100)));

      if (elapsed < durationMs) {
        requestAnimationFrame(step);
      } else {
        setTimeout(() => {
          if (recorder.state !== "inactive") recorder.stop();
        }, 120);
      }
    };

    requestAnimationFrame(step);
  });
}

export async function exportStoryboardGif(
  project: StoryboardProject,
  logo: SegmentedLogo,
  baseConfig: MotionConfig,
  imageCache: Map<string, HTMLImageElement>,
  options: {
    onProgress?: (pct: number) => void;
  }
): Promise<void> {
  const ratio = getAspectRatioMeta(project.aspectRatio);
  const maxSide = 520;
  const scale = maxSide / Math.max(ratio.width, ratio.height);
  const width = Math.max(64, Math.round((ratio.width * scale) / 2) * 2);
  const height = Math.max(64, Math.round((ratio.height * scale) / 2) * 2);

  const totalDur = getTotalStoryboardDuration(project);
  const fps = 14;
  const totalFrames = Math.max(20, Math.min(180, Math.round(totalDur * fps)));
  const delayMs = Math.round((totalDur * 1000) / totalFrames);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Không thể khởi tạo Canvas GIF Storyboard.");

  const gif = GIFEncoder();

  for (let i = 0; i < totalFrames; i++) {
    const tSec = (i / totalFrames) * totalDur;
    renderStoryboardFrame(ctx, width, height, tSec, project, logo, baseConfig, imageCache);
    const { data } = ctx.getImageData(0, 0, width, height);
    const palette = quantize(data, 256, { format: "rgb565" });
    const index = applyPalette(data, palette, "rgb565");
    gif.writeFrame(index, width, height, {
      palette,
      delay: delayMs,
      repeat: 0,
    });
    options.onProgress?.(Math.round(((i + 1) / totalFrames) * 100));
    if (i % 3 === 0) await new Promise((r) => setTimeout(r, 0));
  }

  gif.finish();
  const bytes = gif.bytes();
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  triggerDownload(
    new Blob([copy.buffer as ArrayBuffer], { type: "image/gif" }),
    `roar-storyboard-${project.aspectRatio.replace(":", "x")}.gif`
  );
}
