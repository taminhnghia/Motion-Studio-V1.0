import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { downloadBlobFile } from "./logoImageLabEngine";

export type CarouselThemeId =
  | "roar-botanical"
  | "minimal-cream"
  | "espresso-gold"
  | "editorial-noir"
  | "modern-sage";

export type CarouselRatioId = "4:5" | "1:1";

export interface CarouselSlide {
  id: string;
  kicker: string;
  headline: string;
  body: string;
  photo: HTMLImageElement | null;
  crossSeamPhoto: boolean;
}

export interface CarouselConfig {
  theme: CarouselThemeId;
  ratio: CarouselRatioId;
  brandHandle: string;
  showPageNumbers: boolean;
  showSwipeArrow: boolean;
  showLogoHeader: boolean;
  slides: CarouselSlide[];
}

export const CAROUSEL_THEMES: Array<{
  id: CarouselThemeId;
  label: string;
  bgA: string;
  bgB: string;
  ink: string;
  muted: string;
  accent: string;
  ribbon: string;
  isDark: boolean;
}> = [
  {
    id: "roar-botanical",
    label: "ROAR Xanh Rừng",
    bgA: "#F7F8F4",
    bgB: "#EBF1E8",
    ink: "#141A14",
    muted: "#4C584C",
    accent: "#0D4F09",
    ribbon: "rgba(13, 79, 9, 0.1)",
    isDark: false,
  },
  {
    id: "minimal-cream",
    label: "Kem Tối Giản",
    bgA: "#FBF8F3",
    bgB: "#F1E8DA",
    ink: "#1E1915",
    muted: "#65584B",
    accent: "#9C5B25",
    ribbon: "rgba(156, 91, 37, 0.11)",
    isDark: false,
  },
  {
    id: "espresso-gold",
    label: "Espresso Ánh Kim",
    bgA: "#1E1713",
    bgB: "#2B201A",
    ink: "#FAF5ED",
    muted: "#C8B8A6",
    accent: "#DFB86C",
    ribbon: "rgba(223, 184, 108, 0.14)",
    isDark: true,
  },
  {
    id: "editorial-noir",
    label: "Tạp chí Đen Trắng",
    bgA: "#121413",
    bgB: "#1C201E",
    ink: "#F6F7F5",
    muted: "#A4ADA6",
    accent: "#6BD367",
    ribbon: "rgba(107, 211, 103, 0.12)",
    isDark: true,
  },
  {
    id: "modern-sage",
    label: "Xanh Bạc Hà",
    bgA: "#EEF3EC",
    bgB: "#DDE7DA",
    ink: "#122114",
    muted: "#445746",
    accent: "#1C6B28",
    ribbon: "rgba(28, 107, 40, 0.12)",
    isDark: false,
  },
];

export function createDefaultCarouselSlides(brandName = "ROAR COFFEE"): CarouselSlide[] {
  return [
    {
      id: "s1",
      kicker: "BỘ SƯU TẬP MỚI",
      headline: `Khám phá hương vị ${brandName}`,
      body: "Hạt Arabica rang mộc mỗi sáng, ủ lạnh 18 giờ cho hậu vị ngọt thanh tự nhiên.",
      photo: null,
      crossSeamPhoto: true,
    },
    {
      id: "s2",
      kicker: "NGUYÊN LIỆU TUYỂN CHỌN",
      headline: "100% Hạt Cầu Đất hái chín cây",
      body: "Kiểm soát nhiệt độ rang chuẩn xác, giữ trọn tầng hương hoa trắng và caramel nhẹ.",
      photo: null,
      crossSeamPhoto: false,
    },
    {
      id: "s3",
      kicker: "TRẢI NGHIỆM QUÁN",
      headline: "Không gian xanh cho ngày tập trung",
      body: "Ánh sáng tự nhiên, Wi-Fi tốc độ cao và góc thưởng thức cà phê êm dịu suốt cả ngày.",
      photo: null,
      crossSeamPhoto: false,
    },
    {
      id: "s4",
      kicker: "ƯU ĐÃI TUẦN NÀY",
      headline: "Mua 1 tặng 1 khung giờ 14h – 17h",
      body: "Quét mã QR tại quầy hoặc nhắn tin ngay để nhận thẻ tích điểm thành viên VIP.",
      photo: null,
      crossSeamPhoto: false,
    },
  ];
}

export function getSlideSize(ratio: CarouselRatioId): { w: number; h: number } {
  return ratio === "4:5" ? { w: 1080, h: 1350 } : { w: 1080, h: 1080 };
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Render the full panoramic seamless carousel onto a single master canvas (`slideW * count` x `slideH`).
 */
export function renderPanoramicCarousel(
  logo: SegmentedLogo | null,
  cfg: CarouselConfig,
  scale = 1
): HTMLCanvasElement {
  const dim = getSlideSize(cfg.ratio);
  const sw = Math.round(dim.w * scale);
  const sh = Math.round(dim.h * scale);
  const count = Math.max(1, cfg.slides.length);
  const totalW = sw * count;

  const c = document.createElement("canvas");
  c.width = totalW;
  c.height = sh;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const theme =
    CAROUSEL_THEMES.find((t) => t.id === cfg.theme) ?? CAROUSEL_THEMES[0];

  // 1. Continuous panoramic gradient background
  const bg = ctx.createLinearGradient(0, 0, totalW, sh);
  bg.addColorStop(0, theme.bgA);
  bg.addColorStop(0.5, theme.bgB);
  bg.addColorStop(1, theme.bgA);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, totalW, sh);

  // 2. Seamless flowing organic wave ribbon running across ALL slide boundaries
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, sh * 0.68);
  for (let i = 0; i < count; i++) {
    const x0 = i * sw;
    const midX = x0 + sw * 0.5;
    const x1 = x0 + sw;
    const peakY = i % 2 === 0 ? sh * 0.56 : sh * 0.78;
    ctx.quadraticCurveTo(midX, peakY, x1, sh * 0.68);
  }
  ctx.lineTo(totalW, sh);
  ctx.lineTo(0, sh);
  ctx.closePath();
  ctx.fillStyle = theme.ribbon;
  ctx.fill();

  // Flowing thin accent curve across seams
  ctx.beginPath();
  ctx.moveTo(0, sh * 0.64);
  for (let i = 0; i < count; i++) {
    const x0 = i * sw;
    const midX = x0 + sw * 0.5;
    const x1 = x0 + sw;
    const peakY = i % 2 === 0 ? sh * 0.5 : sh * 0.74;
    ctx.quadraticCurveTo(midX, peakY, x1, sh * 0.64);
  }
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = Math.max(2, 5 * scale);
  ctx.stroke();
  ctx.restore();

  // Subtle decorative circles crossing slide seams
  ctx.save();
  for (let i = 1; i < count; i++) {
    const seamX = i * sw;
    const cy = i % 2 === 1 ? sh * 0.28 : sh * 0.74;
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = Math.max(1.5, 3 * scale);
    ctx.beginPath();
    ctx.arc(seamX, cy, sw * 0.22, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Draw cross-seam photos FIRST so they bridge slide seams smoothly
  const pad = Math.round(88 * scale);
  cfg.slides.forEach((slide, idx) => {
    if (!slide.photo) return;
    const x0 = idx * sw;
    const img = slide.photo;
    const boxW = slide.crossSeamPhoto && idx < count - 1 ? sw * 0.92 : sw - pad * 2;
    const boxH = sh * 0.44;
    const boxX =
      slide.crossSeamPhoto && idx < count - 1 ? x0 + sw * 0.54 : x0 + pad;
    const boxY = sh * 0.44;
    const radius = Math.round(28 * scale);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, radius);
    ctx.clip();

    // Cover fit
    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const boxRatio = boxW / Math.max(1, boxH);
    let drawW = boxW;
    let drawH = boxH;
    let ox = boxX;
    let oy = boxY;
    if (imgRatio > boxRatio) {
      drawW = boxH * imgRatio;
      ox = boxX - (drawW - boxW) / 2;
    } else {
      drawH = boxW / imgRatio;
      oy = boxY - (drawH - boxH) / 2;
    }
    ctx.drawImage(img, ox, oy, drawW, drawH);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = theme.isDark ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.08)";
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, radius);
    ctx.stroke();
    ctx.restore();
  });

  // 4. Draw per-slide editorial typography, logo lockup, swipe arrow & footer
  const tintedLogo = logo
    ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, theme.isDark ? "#FAF5ED" : null)
    : null;

  cfg.slides.forEach((slide, idx) => {
    const x0 = idx * sw;

    // Header row: Logo + Page index
    if (cfg.showLogoHeader && logo && tintedLogo) {
      const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
      const fit = Math.min((180 * scale) / Math.max(1, bw), (74 * scale) / Math.max(1, bh));
      const lw = bw * fit;
      const lh = bh * fit;
      ctx.drawImage(tintedLogo, bx, by, bw, bh, x0 + pad, pad * 0.85, lw, lh);
    }

    if (cfg.showPageNumbers) {
      ctx.save();
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(28 * scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = "right";
      ctx.fillText(
        `${String(idx + 1).padStart(2, "0")} / ${String(count).padStart(2, "0")}`,
        x0 + sw - pad,
        pad * 1.25
      );
      ctx.restore();
    }

    // Kicker label
    const hasPhoto = Boolean(slide.photo);
    const contentStartY = hasPhoto ? sh * 0.19 : sh * 0.28;
    const textMaxW = sw - pad * 2;

    if (slide.kicker.trim()) {
      ctx.save();
      ctx.fillStyle = theme.accent;
      ctx.font = `700 ${Math.round(24 * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(slide.kicker.trim().toUpperCase(), x0 + pad, contentStartY);
      ctx.restore();
    }

    // Headline
    ctx.save();
    ctx.fillStyle = theme.ink;
    const headFontSize = Math.round((idx === 0 ? 78 : 66) * scale);
    ctx.font = `800 ${headFontSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    const headLines = wrapTextLines(ctx, slide.headline, textMaxW, 3);
    let cursorY = contentStartY + Math.round(78 * scale);
    headLines.forEach((line) => {
      ctx.fillText(line, x0 + pad, cursorY);
      cursorY += Math.round(headFontSize * 1.15);
    });
    ctx.restore();

    // Accent bar under headline
    ctx.save();
    ctx.fillStyle = theme.accent;
    ctx.fillRect(x0 + pad, cursorY - Math.round(14 * scale), Math.round(86 * scale), Math.max(3, Math.round(6 * scale)));
    ctx.restore();

    // Body copy
    if (slide.body.trim()) {
      ctx.save();
      ctx.fillStyle = theme.muted;
      const bodySize = Math.round(32 * scale);
      ctx.font = `400 ${bodySize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      const bodyLines = wrapTextLines(ctx, slide.body, textMaxW, hasPhoto ? 3 : 5);
      let bodyY = cursorY + Math.round(44 * scale);
      bodyLines.forEach((line) => {
        ctx.fillText(line, x0 + pad, bodyY);
        bodyY += Math.round(bodySize * 1.48);
      });
      ctx.restore();
    }

    // Footer brand handle + Swipe arrow
    const footerY = sh - Math.round(64 * scale);
    if (cfg.brandHandle.trim()) {
      ctx.save();
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(24 * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(cfg.brandHandle.trim(), x0 + pad, footerY);
      ctx.restore();
    }

    if (cfg.showSwipeArrow && idx < count - 1) {
      ctx.save();
      ctx.fillStyle = theme.accent;
      ctx.font = `700 ${Math.round(26 * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText("LƯỚT TIẾP →", x0 + sw - pad, footerY);
      ctx.restore();
    }
  });

  return c;
}

export async function exportCarouselSlidePng(
  logo: SegmentedLogo | null,
  cfg: CarouselConfig,
  slideIndex: number
): Promise<void> {
  const master = renderPanoramicCarousel(logo, cfg, 1);
  const dim = getSlideSize(cfg.ratio);
  const slice = document.createElement("canvas");
  slice.width = dim.w;
  slice.height = dim.h;
  const ctx = slice.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(master, slideIndex * dim.w, 0, dim.w, dim.h, 0, 0, dim.w, dim.h);
  const blob = await new Promise<Blob | null>((resolve) => slice.toBlob(resolve, "image/png"));
  if (blob) {
    downloadBlobFile(blob, `carousel-slide-${String(slideIndex + 1).padStart(2, "0")}.png`);
  }
}

export async function exportCarouselZipPack(
  logo: SegmentedLogo | null,
  cfg: CarouselConfig
): Promise<void> {
  const master = renderPanoramicCarousel(logo, cfg, 1);
  const dim = getSlideSize(cfg.ratio);
  const zip = new JSZip();

  for (let i = 0; i < cfg.slides.length; i++) {
    const slice = document.createElement("canvas");
    slice.width = dim.w;
    slice.height = dim.h;
    const ctx = slice.getContext("2d");
    if (!ctx) continue;
    ctx.drawImage(master, i * dim.w, 0, dim.w, dim.h, 0, 0, dim.w, dim.h);
    const blob = await new Promise<Blob | null>((resolve) => slice.toBlob(resolve, "image/png"));
    if (blob) {
      zip.file(`slide-${String(i + 1).padStart(2, "0")}.png`, blob);
    }
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `carousel-${cfg.slides.length}-slides.zip`);
}
