import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";

export type FaviconBgStyle = "transparent" | "white" | "brand" | "dark" | "gradient";
export type FaviconShape = "square" | "rounded" | "circle";
export type AvatarBorderStyle = "none" | "gold-ring" | "brand-ring" | "double-ring";
export type ThumbnailSizeId = "og" | "youtube";
export type ThumbnailStyleId = "brand-hero" | "dark-luxury" | "editorial-light" | "bg-photo";

export interface FaviconPackConfig {
  appName: string;
  bgStyle: FaviconBgStyle;
  shape: FaviconShape;
  paddingFrac: number; // 0.04 to 0.26
  // Avatar options
  avatarBorder: AvatarBorderStyle;
  avatarBadgeText: string;
  // Thumbnail options
  thumbSize: ThumbnailSizeId;
  thumbStyle: ThumbnailStyleId;
  thumbTag: string;
  thumbTitle: string;
  thumbSubtitle: string;
  thumbDomain: string;
}

export const FAVICON_SIZES = [
  { size: 16, filename: "favicon-16x16.png", label: "Tab trình duyệt nhỏ" },
  { size: 32, filename: "favicon-32x32.png", label: "Tab trình duyệt chuẩn" },
  { size: 48, filename: "favicon-48x48.png", label: "Google Search Favicon" },
  { size: 180, filename: "apple-touch-icon-180x180.png", label: "iPhone / iPad Home Screen" },
  { size: 192, filename: "android-chrome-192x192.png", label: "Android PWA Icon" },
  { size: 512, filename: "android-chrome-512x512.png", label: "App Store / Splash HD" },
] as const;

export const THUMBNAIL_DIMS: Record<
  ThumbnailSizeId,
  { width: number; height: number; label: string; filename: string }
> = {
  og: {
    width: 1200,
    height: 630,
    label: "OpenGraph / Zalo / FB (1200×630)",
    filename: "og-thumbnail-1200x630.png",
  },
  youtube: {
    width: 1280,
    height: 720,
    label: "YouTube / Video HD (1280×720)",
    filename: "youtube-thumbnail-1280x720.png",
  },
};

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

function darkenHex([r, g, b]: [number, number, number], factor: number): string {
  return rgbToHex(r * factor, g * factor, b * factor);
}

function lightenHex([r, g, b]: [number, number, number], amount: number): string {
  return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
}

function fillBackground(
  ctx: CanvasRenderingContext2D,
  size: number,
  bgStyle: FaviconBgStyle,
  dominantRgb: [number, number, number]
): void {
  const [dr, dg, db] = dominantRgb;
  const brandHex = rgbToHex(dr, dg, db);
  if (bgStyle === "white") {
    ctx.fillStyle = "#FFFFFF";
  } else if (bgStyle === "dark") {
    ctx.fillStyle = "#121612";
  } else if (bgStyle === "gradient") {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, lightenHex(dominantRgb, 0.08));
    grad.addColorStop(0.55, brandHex);
    grad.addColorStop(1, darkenHex(dominantRgb, 0.42));
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = brandHex;
  }
  ctx.fill();
}

export function renderFaviconToCanvas(
  ctx: CanvasRenderingContext2D,
  size: number,
  logo: SegmentedLogo,
  cfg: FaviconPackConfig
): void {
  ctx.save();
  ctx.clearRect(0, 0, size, size);

  const radius =
    cfg.shape === "circle" ? size / 2 : cfg.shape === "rounded" ? size * 0.22 : 0;

  if (cfg.bgStyle !== "transparent") {
    ctx.beginPath();
    if (radius > 0) ctx.roundRect(0, 0, size, size, radius);
    else ctx.rect(0, 0, size, size);
    ctx.closePath();
    fillBackground(ctx, size, cfg.bgStyle, logo.dominantRgb);
    ctx.clip();
  }

  const isDarkBg =
    cfg.bgStyle === "dark" || cfg.bgStyle === "brand" || cfg.bgStyle === "gradient";
  const logoCanvas = getTintedCanvas(
    logo.fullCanvas,
    logo.fullTintedCache,
    isDarkBg ? "#F7F4EC" : null
  );

  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
  const usable = size * (1 - cfg.paddingFrac * 2);
  const fit = Math.min(usable / Math.max(1, bw), usable / Math.max(1, bh));
  const dw = bw * fit;
  const dh = bh * fit;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(logoCanvas, bx, by, bw, bh, (size - dw) / 2, (size - dh) / 2, dw, dh);

  ctx.restore();
}

export function renderAvatarToCanvas(
  ctx: CanvasRenderingContext2D,
  size: number,
  logo: SegmentedLogo,
  cfg: FaviconPackConfig,
  circularPreview = false
): void {
  const [dr, dg, db] = logo.dominantRgb;
  const brandHex = rgbToHex(dr, dg, db);
  const effectiveBg: FaviconBgStyle =
    cfg.bgStyle === "transparent" ? "white" : cfg.bgStyle;
  const isDarkBg =
    effectiveBg === "dark" || effectiveBg === "brand" || effectiveBg === "gradient";

  ctx.save();
  ctx.clearRect(0, 0, size, size);

  if (circularPreview) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  }

  // Background fill
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  fillBackground(ctx, size, effectiveBg, logo.dominantRgb);

  // Subtle studio radial sheen on dark/brand/gradient backgrounds
  if (isDarkBg) {
    const sheen = ctx.createRadialGradient(
      size * 0.32,
      size * 0.25,
      size * 0.04,
      size * 0.5,
      size * 0.5,
      size * 0.68
    );
    sheen.addColorStop(0, "rgba(255, 232, 180, 0.16)");
    sheen.addColorStop(0.55, "rgba(255, 255, 255, 0.03)");
    sheen.addColorStop(1, "rgba(0, 0, 0, 0.26)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
  }

  // Logo centered (slightly lifted if badge text exists)
  const logoCanvas = getTintedCanvas(
    logo.fullCanvas,
    logo.fullTintedCache,
    isDarkBg ? "#F7F4EC" : null
  );
  const hasBadge = cfg.avatarBadgeText.trim().length > 0;
  const ringPadding = cfg.avatarBorder !== "none" ? 0.055 : 0;
  const pad = Math.min(0.32, cfg.paddingFrac + ringPadding + (hasBadge ? 0.03 : 0));
  const usable = size * (1 - pad * 2);
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
  const fit = Math.min(usable / Math.max(1, bw), usable / Math.max(1, bh));
  const dw = bw * fit;
  const dh = bh * fit;
  const offsetY = hasBadge ? -size * 0.045 : 0;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    logoCanvas,
    bx,
    by,
    bw,
    bh,
    (size - dw) / 2,
    (size - dh) / 2 + offsetY,
    dw,
    dh
  );

  // Optional Avatar Ring (circular frame, looks great in both circle & square crops)
  if (cfg.avatarBorder !== "none") {
    const ringRadius = size * 0.455;
    const strokeW = Math.max(3, size * 0.024);

    if (cfg.avatarBorder === "gold-ring") {
      const goldGrad = ctx.createLinearGradient(0, 0, size, size);
      goldGrad.addColorStop(0, "#F5D78E");
      goldGrad.addColorStop(0.5, "#C9963B");
      goldGrad.addColorStop(1, "#F7E2AA");
      ctx.strokeStyle = goldGrad;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (cfg.avatarBorder === "brand-ring") {
      ctx.strokeStyle = isDarkBg ? "#E5B857" : brandHex;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (cfg.avatarBorder === "double-ring") {
      ctx.strokeStyle = isDarkBg ? "rgba(245, 215, 142, 0.9)" : brandHex;
      ctx.lineWidth = strokeW * 0.8;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, ringRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = isDarkBg
        ? "rgba(255, 255, 255, 0.35)"
        : lightenHex(logo.dominantRgb, 0.35);
      ctx.lineWidth = Math.max(1.5, strokeW * 0.32);
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, ringRadius - strokeW * 1.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Optional short bottom badge pill (e.g. OFFICIAL / NEW)
  if (hasBadge) {
    const text = cfg.avatarBadgeText.trim().slice(0, 14).toUpperCase();
    const fontSize = Math.round(size * 0.056);
    ctx.font = `700 ${fontSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    const metrics = ctx.measureText(text);
    const pillW = Math.min(size * 0.62, metrics.width + size * 0.11);
    const pillH = size * 0.105;
    const pillX = (size - pillW) / 2;
    const pillY = size * 0.785;

    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = isDarkBg ? "#E5B857" : brandHex;
    ctx.fill();

    ctx.fillStyle = isDarkBg ? "#141714" : "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, size / 2, pillY + pillH / 2 + fontSize * 0.03, pillW - size * 0.06);
  }

  ctx.restore();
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
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

export function renderThumbnailToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logo: SegmentedLogo,
  cfg: FaviconPackConfig,
  activeBgImage?: HTMLImageElement | null
): void {
  const [dr, dg, db] = logo.dominantRgb;
  const brandHex = rgbToHex(dr, dg, db);
  const isLight = cfg.thumbStyle === "editorial-light";

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Backdrop
  if (cfg.thumbStyle === "bg-photo" && activeBgImage) {
    const iw = activeBgImage.naturalWidth || activeBgImage.width;
    const ih = activeBgImage.naturalHeight || activeBgImage.height;
    const cover = Math.max(width / Math.max(1, iw), height / Math.max(1, ih));
    const dw = iw * cover;
    const dh = ih * cover;
    ctx.drawImage(activeBgImage, (width - dw) / 2, (height - dh) / 2, dw, dh);

    // Editorial dark scrim for crisp headline legibility
    const scrim = ctx.createLinearGradient(0, 0, width, height);
    scrim.addColorStop(0, "rgba(10, 16, 10, 0.72)");
    scrim.addColorStop(0.55, "rgba(10, 16, 10, 0.58)");
    scrim.addColorStop(1, "rgba(10, 16, 10, 0.82)");
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else if (cfg.thumbStyle === "editorial-light") {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#FAF9F5");
    grad.addColorStop(1, "#EDEFE9");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle geometric accent sweep on right
    const glow = ctx.createRadialGradient(
      width * 0.16,
      height * 0.5,
      height * 0.05,
      width * 0.16,
      height * 0.5,
      width * 0.45
    );
    glow.addColorStop(0, `rgba(${dr}, ${dg}, ${db}, 0.11)`);
    glow.addColorStop(1, `rgba(${dr}, ${dg}, ${db}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  } else if (cfg.thumbStyle === "dark-luxury") {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#0A1B0A");
    grad.addColorStop(0.55, "#101712");
    grad.addColorStop(1, "#070B08");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Warm burnished gold volumetric beam
    const beam = ctx.createRadialGradient(
      width * 0.24,
      height * 0.48,
      height * 0.02,
      width * 0.24,
      height * 0.48,
      width * 0.48
    );
    beam.addColorStop(0, "rgba(229, 184, 87, 0.24)");
    beam.addColorStop(0.5, "rgba(229, 184, 87, 0.06)");
    beam.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, width, height);
  } else {
    // brand-hero
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, darkenHex(logo.dominantRgb, 0.72));
    grad.addColorStop(0.5, brandHex);
    grad.addColorStop(1, darkenHex(logo.dominantRgb, 0.34));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(
      width * 0.22,
      height * 0.46,
      height * 0.04,
      width * 0.22,
      height * 0.46,
      width * 0.44
    );
    glow.addColorStop(0, "rgba(255, 238, 195, 0.2)");
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle architectural framing hairlines
  const margin = Math.round(height * 0.07);
  ctx.strokeStyle = isLight ? "rgba(20, 23, 20, 0.09)" : "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = Math.max(1.5, width * 0.0014);
  ctx.beginPath();
  ctx.roundRect(margin, margin, width - margin * 2, height - margin * 2, height * 0.032);
  ctx.stroke();

  // 2. Left Stage: Logo Emblem Medallion
  const cardSize = Math.round(height * 0.56);
  const cardX = Math.round(width * 0.085);
  const cardY = Math.round((height - cardSize) / 2);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardSize, cardSize, cardSize * 0.16);
  ctx.fillStyle = isLight ? "#FFFFFF" : "rgba(255, 255, 255, 0.07)";
  ctx.fill();
  ctx.strokeStyle = isLight
    ? `rgba(${dr}, ${dg}, ${db}, 0.16)`
    : "rgba(229, 184, 87, 0.38)";
  ctx.lineWidth = Math.max(2, width * 0.0018);
  ctx.stroke();
  ctx.restore();

  const logoCanvas = getTintedCanvas(
    logo.fullCanvas,
    logo.fullTintedCache,
    isLight ? null : "#F7F4EC"
  );
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
  const logoUsable = cardSize * 0.72;
  const fit = Math.min(logoUsable / Math.max(1, bw), logoUsable / Math.max(1, bh));
  const dw = bw * fit;
  const dh = bh * fit;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    logoCanvas,
    bx,
    by,
    bw,
    bh,
    cardX + (cardSize - dw) / 2,
    cardY + (cardSize - dh) / 2,
    dw,
    dh
  );

  // 3. Right Stage: Editorial Typography Stack
  const textX = cardX + cardSize + Math.round(width * 0.055);
  const maxTextW = width - textX - margin - Math.round(width * 0.035);
  let cursorY = cardY + Math.round(height * 0.03);

  // Accent Eyebrow Tag
  const tagText = cfg.thumbTag.trim().toUpperCase();
  if (tagText) {
    const tagFs = Math.round(height * 0.028);
    ctx.font = `700 ${tagFs}px "Plus Jakarta Sans", sans-serif`;
    const tagW = Math.min(maxTextW, ctx.measureText(tagText).width + height * 0.052);
    const tagH = Math.round(height * 0.062);

    ctx.beginPath();
    ctx.roundRect(textX, cursorY, tagW, tagH, height * 0.014);
    ctx.fillStyle = isLight ? `rgba(${dr}, ${dg}, ${db}, 0.1)` : "rgba(229, 184, 87, 0.18)";
    ctx.fill();

    ctx.fillStyle = isLight ? brandHex : "#F3CE76";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(tagText, textX + height * 0.026, cursorY + tagH / 2 + 1, tagW - height * 0.04);
    cursorY += tagH + Math.round(height * 0.045);
  }

  // Headline
  const titleText = cfg.thumbTitle.trim() || cfg.appName.trim() || "ROAR COFFEE";
  const titleFs = Math.round(height * 0.088);
  ctx.font = `700 ${titleFs}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = isLight ? "#141714" : "#FFFFFF";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const titleLines = wrapTextLines(ctx, titleText, maxTextW, 2);
  const lineHeight = Math.round(titleFs * 1.15);
  for (const line of titleLines) {
    ctx.fillText(line, textX, cursorY, maxTextW);
    cursorY += lineHeight;
  }

  // Divider bar
  cursorY += Math.round(height * 0.022);
  ctx.fillStyle = isLight ? brandHex : "#E5B857";
  ctx.fillRect(textX, cursorY, Math.round(width * 0.065), Math.max(3, Math.round(height * 0.007)));
  cursorY += Math.round(height * 0.04);

  // Subtitle
  const subText = cfg.thumbSubtitle.trim();
  if (subText) {
    const subFs = Math.round(height * 0.036);
    ctx.font = `500 ${subFs}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = isLight ? "#4F574F" : "rgba(240, 244, 240, 0.84)";
    const subLines = wrapTextLines(ctx, subText, maxTextW, 2);
    for (const line of subLines) {
      ctx.fillText(line, textX, cursorY, maxTextW);
      cursorY += Math.round(subFs * 1.4);
    }
  }

  // Domain / Footer signature inside frame
  const domainText = cfg.thumbDomain.trim();
  if (domainText) {
    const domFs = Math.round(height * 0.028);
    ctx.font = `500 ${domFs}px "JetBrains Mono", monospace`;
    ctx.fillStyle = isLight ? "rgba(20, 23, 20, 0.55)" : "rgba(255, 255, 255, 0.58)";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(domainText, textX, cardY + cardSize, maxTextW);
  }

  ctx.restore();
}

export function buildFaviconHeadHtml(
  appName: string,
  themeHex: string,
  thumbTitle?: string,
  thumbSubtitle?: string,
  thumbSize: ThumbnailSizeId = "og"
): string {
  const cleanName = appName.trim() || "ROAR COFFEE";
  const ogTitle = (thumbTitle || cleanName).trim();
  const ogDesc = (thumbSubtitle || `Bộ nhận diện thương hiệu chính thức của ${cleanName}`).trim();
  const dim = THUMBNAIL_DIMS[thumbSize];
  return `<!-- Dán đoạn mã này vào trong thẻ <head> của Website -->
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon-180x180.png" />
<link rel="manifest" href="/site.webmanifest" />
<meta name="theme-color" content="${themeHex}" />
<meta name="apple-mobile-web-app-title" content="${cleanName}" />

<!-- OpenGraph & Twitter Card (Ảnh Thumbnail khi chia sẻ link Zalo/FB) -->
<meta property="og:title" content="${ogTitle}" />
<meta property="og:description" content="${ogDesc}" />
<meta property="og:image" content="/${dim.filename}" />
<meta property="og:image:width" content="${dim.width}" />
<meta property="og:image:height" content="${dim.height}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="/${dim.filename}" />`;
}

function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportAvatarPng(
  logo: SegmentedLogo,
  cfg: FaviconPackConfig
): Promise<void> {
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1080;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  renderAvatarToCanvas(ctx, 1080, logo, cfg, false);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (blob) triggerDownloadBlob(blob, "logo-avatar-1080x1080.png");
}

export async function exportThumbnailPng(
  logo: SegmentedLogo,
  cfg: FaviconPackConfig,
  activeBgImage?: HTMLImageElement | null
): Promise<void> {
  const dim = THUMBNAIL_DIMS[cfg.thumbSize];
  const c = document.createElement("canvas");
  c.width = dim.width;
  c.height = dim.height;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  renderThumbnailToCanvas(ctx, dim.width, dim.height, logo, cfg, activeBgImage);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (blob) triggerDownloadBlob(blob, dim.filename);
}

export async function exportFaviconPackZip(
  logo: SegmentedLogo,
  cfg: FaviconPackConfig,
  activeBgImage?: HTMLImageElement | null
): Promise<void> {
  const zip = new JSZip();
  const [dr, dg, db] = logo.dominantRgb;
  const themeHex = cfg.bgStyle === "dark" ? "#141714" : rgbToHex(dr, dg, db);

  // 1. Logo Avatar 1080x1080 HD
  {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
    const ctx = c.getContext("2d");
    if (ctx) {
      renderAvatarToCanvas(ctx, 1080, logo, cfg, false);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (blob) zip.file("logo-avatar-1080x1080.png", blob);
    }
  }

  // 2. All 6 Favicon & App Icon PNGs
  for (const item of FAVICON_SIZES) {
    const c = document.createElement("canvas");
    c.width = item.size;
    c.height = item.size;
    const ctx = c.getContext("2d");
    if (ctx) {
      renderFaviconToCanvas(ctx, item.size, logo, cfg);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (blob) zip.file(item.filename, blob);
    }
  }

  // 3. Social / OpenGraph / YouTube Thumbnail HD
  {
    const dim = THUMBNAIL_DIMS[cfg.thumbSize];
    const c = document.createElement("canvas");
    c.width = dim.width;
    c.height = dim.height;
    const ctx = c.getContext("2d");
    if (ctx) {
      renderThumbnailToCanvas(ctx, dim.width, dim.height, logo, cfg, activeBgImage);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (blob) zip.file(dim.filename, blob);
    }
  }

  // 4. site.webmanifest & HTML head guide
  const manifest = {
    name: cfg.appName.trim() || "ROAR COFFEE",
    short_name: (cfg.appName.trim() || "ROAR").slice(0, 14),
    icons: [
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    theme_color: themeHex,
    background_color: cfg.bgStyle === "dark" ? "#141714" : "#FFFFFF",
    display: "standalone",
  };
  zip.file("site.webmanifest", JSON.stringify(manifest, null, 2));
  zip.file(
    "HUONG-DAN-GAN-HEAD.html",
    buildFaviconHeadHtml(
      cfg.appName,
      themeHex,
      cfg.thumbTitle,
      cfg.thumbSubtitle,
      cfg.thumbSize
    )
  );

  const zipBlob = await zip.generateAsync({ type: "blob" });
  triggerDownloadBlob(zipBlob, "roar-avatar-favicon-thumbnail-pack.zip");
}
