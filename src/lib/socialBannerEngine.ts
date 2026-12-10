import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";

export type SocialBannerPlatformId = "facebook" | "youtube" | "zalo";
export type SocialBannerLayoutId = "split-left" | "centered" | "split-right";
export type SocialBannerThemeId = "brand-deep" | "brand-light" | "espresso" | "photo";

export interface BannerSafeZoneSpec {
  id: SocialBannerPlatformId;
  name: string;
  width: number;
  height: number;
  aspectLabel: string;
  /** Safe central rectangle visible on ALL devices (mobile + desktop) in normalized 0..1 */
  safeRect: { x: number; y: number; w: number; h: number };
  /** Secondary desktop-only strip (for YouTube) */
  desktopRect?: { x: number; y: number; w: number; h: number };
  /** Optional avatar cutout warning circle (for Facebook cover) */
  avatarCutout?: { cx: number; cy: number; r: number };
  safeNote: string;
}

export const SOCIAL_BANNER_SPECS: BannerSafeZoneSpec[] = [
  {
    id: "facebook",
    name: "Ảnh bìa Facebook",
    width: 1640,
    height: 720,
    aspectLabel: "1640 × 720 px",
    // Desktop shows 820x312 (center height 0.866), Mobile shows 640x360 (center width 0.78)
    safeRect: { x: 0.11, y: 0.067, w: 0.78, h: 0.866 },
    avatarCutout: { cx: 0.125, cy: 0.82, r: 0.095 },
    safeNote: "Vùng xanh hiển thị trọn vẹn trên cả Điện thoại & Máy tính (tránh góc Avatar trái)",
  },
  {
    id: "youtube",
    name: "Banner YouTube",
    width: 2560,
    height: 1440,
    aspectLabel: "2560 × 1440 px",
    // All-device safe area: 1546 x 423 centered in 2560 x 1440
    safeRect: { x: (2560 - 1546) / 2 / 2560, y: (1440 - 423) / 2 / 1440, w: 1546 / 2560, h: 423 / 1440 },
    // Desktop strip: 2560 x 423
    desktopRect: { x: 0, y: (1440 - 423) / 2 / 1440, w: 1, h: 423 / 1440 },
    safeNote: "Khung xanh giữa hiển thị chuẩn trên Mobile, khung đứt nét cho Desktop, toàn khung cho TV",
  },
  {
    id: "zalo",
    name: "Ảnh bìa Zalo OA",
    width: 1200,
    height: 675,
    aspectLabel: "1200 × 675 px",
    safeRect: { x: 0.1, y: 0.12, w: 0.8, h: 0.66 },
    safeNote: "Chừa khoảng trống phía dưới cho thanh tên & nút Quan tâm của Zalo OA",
  },
];

export interface SocialBannerConfig {
  platform: SocialBannerPlatformId;
  layout: SocialBannerLayoutId;
  theme: SocialBannerThemeId;
  headline: string;
  subline: string;
  ctaLine: string;
  logoScale: number; // 0.65 to 1.25
  overlayOpacity: number; // 0.15 to 0.78
  showSafeGuides: boolean;
  includeQr: boolean;
}

export function renderSocialBanner(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logo: SegmentedLogo,
  banner: SocialBannerConfig,
  options: {
    bgImage: HTMLImageElement | null;
    qrCanvas: HTMLCanvasElement | null;
    forExport?: boolean;
  }
): void {
  const spec =
    SOCIAL_BANNER_SPECS.find((s) => s.id === banner.platform) ?? SOCIAL_BANNER_SPECS[0];
  const [dr, dg, db] = logo.dominantRgb;
  const [sr, sg, sb] = logo.secondaryRgb;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const isLightTheme = banner.theme === "brand-light";

  // 1. Background Surface
  if (banner.theme === "photo" && options.bgImage && (options.bgImage.naturalWidth || 0) > 0) {
    const img = options.bgImage;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const scale = Math.max(width / iw, height / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);

    const scrim = ctx.createLinearGradient(0, 0, width, height);
    scrim.addColorStop(0, `rgba(10, 14, 10, ${Math.min(0.88, banner.overlayOpacity + 0.14)})`);
    scrim.addColorStop(1, `rgba(10, 14, 10, ${banner.overlayOpacity})`);
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else if (banner.theme === "brand-light") {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#FAF9F5");
    grad.addColorStop(0.55, "#F2F5EF");
    grad.addColorStop(1, `rgba(${dr}, ${dg}, ${db}, 0.16)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (banner.theme === "espresso") {
    const grad = ctx.createRadialGradient(
      width * 0.35,
      height * 0.4,
      width * 0.05,
      width * 0.5,
      height * 0.5,
      width * 0.78
    );
    grad.addColorStop(0, "#24201A");
    grad.addColorStop(1, "#0B0A08");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    // brand-deep
    const grad = ctx.createRadialGradient(
      width * 0.32,
      height * 0.42,
      width * 0.04,
      width * 0.5,
      height * 0.5,
      width * 0.8
    );
    grad.addColorStop(
      0,
      `rgb(${Math.round(dr * 0.85)}, ${Math.round(dg * 0.85)}, ${Math.round(db * 0.85)})`
    );
    grad.addColorStop(
      1,
      `rgb(${Math.round(sr * 0.15)}, ${Math.round(sg * 0.18)}, ${Math.round(sb * 0.15)})`
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle architectural hairline accent lines inside safe zone
  const sx = spec.safeRect.x * width;
  const sy = spec.safeRect.y * height;
  const sw = spec.safeRect.w * width;
  const sh = spec.safeRect.h * height;

  // Ambient soft radial glow inside safe zone
  const glow = ctx.createRadialGradient(
    sx + sw * 0.5,
    sy + sh * 0.5,
    sh * 0.08,
    sx + sw * 0.5,
    sy + sh * 0.5,
    sw * 0.55
  );
  glow.addColorStop(0, isLightTheme ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.08)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // 2. Compose Logo + Typography strictly inside safeRect (with extra left clearance on Facebook for Avatar)
  const padX = sw * 0.06;
  const extraLeft = banner.platform === "facebook" ? sw * 0.075 : 0;
  const contentX = sx + padX + extraLeft;
  const contentW = sw - padX * 2 - extraLeft;
  const contentCy = sy + sh * 0.5;

  const tintHex = isLightTheme ? null : "#F7F4EC";
  const logoCanvas = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, tintHex);
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;

  const textColor = isLightTheme ? "#141714" : "#F8F7F2";
  const subColor = isLightTheme ? "#475247" : "rgba(245, 244, 238, 0.82)";
  const accentColor = isLightTheme ? `rgb(${dr}, ${dg}, ${db})` : "#E2BA64";

  const hasText =
    banner.headline.trim().length > 0 ||
    banner.subline.trim().length > 0 ||
    banner.ctaLine.trim().length > 0;

  const headSize = Math.round(sh * 0.175);
  const subSize = Math.round(sh * 0.082);
  const ctaSize = Math.round(sh * 0.068);

  if (banner.layout === "centered" || !hasText) {
    const logoMaxH = sh * (hasText ? 0.42 : 0.68) * banner.logoScale;
    const logoMaxW = contentW * 0.46 * banner.logoScale;
    const fit = Math.min(logoMaxW / Math.max(1, bw), logoMaxH / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    const logoY = hasText ? sy + sh * 0.3 - dh / 2 : contentCy - dh / 2;
    const centerX = sx + sw * 0.5 + (banner.platform === "facebook" ? sw * 0.03 : 0);

    ctx.drawImage(logoCanvas, bx, by, bw, bh, centerX - dw / 2, logoY, dw, dh);

    if (hasText) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      let ty = logoY + dh + sh * 0.12;
      if (banner.headline.trim()) {
        ctx.font = `700 ${Math.round(headSize * 0.88)}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = textColor;
        ctx.fillText(banner.headline.trim(), centerX, ty, contentW * 0.92);
        ty += headSize * 0.92;
      }
      if (banner.subline.trim()) {
        ctx.font = `500 ${subSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = subColor;
        ctx.fillText(banner.subline.trim(), centerX, ty, contentW * 0.9);
        ty += subSize * 1.45;
      }
      if (banner.ctaLine.trim()) {
        ctx.font = `600 ${ctaSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = accentColor;
        ctx.fillText(banner.ctaLine.trim(), centerX, ty, contentW * 0.88);
      }
    }
  } else {
    // Split Left or Split Right
    const logoOnLeft = banner.layout === "split-left";
    const qrSpace = banner.includeQr && options.qrCanvas ? sh * 0.42 : 0;
    const logoColW = contentW * 0.34;
    const gap = contentW * 0.05;
    const textColW = Math.max(120, contentW - logoColW - gap - qrSpace);

    const logoBoxX = logoOnLeft ? contentX : contentX + textColW + gap;
    const textBoxX = logoOnLeft ? contentX + logoColW + gap : contentX;

    const logoMaxH = sh * 0.66 * banner.logoScale;
    const logoMaxW = logoColW * 0.92 * banner.logoScale;
    const fit = Math.min(logoMaxW / Math.max(1, bw), logoMaxH / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;

    ctx.drawImage(
      logoCanvas,
      bx,
      by,
      bw,
      bh,
      logoBoxX + (logoColW - dw) / 2,
      contentCy - dh / 2,
      dw,
      dh
    );

    // Subtle vertical divider
    ctx.strokeStyle = isLightTheme ? "rgba(20, 23, 20, 0.14)" : "rgba(255, 255, 255, 0.2)";
    ctx.lineWidth = Math.max(1, Math.round(width * 0.001));
    const divX = logoOnLeft ? contentX + logoColW + gap * 0.45 : contentX + textColW + gap * 0.55;
    ctx.beginPath();
    ctx.moveTo(divX, contentCy - sh * 0.24);
    ctx.lineTo(divX, contentCy + sh * 0.24);
    ctx.stroke();

    // Text stack
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const lines: Array<{ text: string; font: string; color: string; gapAfter: number }> = [];
    if (banner.headline.trim()) {
      lines.push({
        text: banner.headline.trim(),
        font: `700 ${headSize}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`,
        color: textColor,
        gapAfter: headSize * 0.85,
      });
    }
    if (banner.subline.trim()) {
      lines.push({
        text: banner.subline.trim(),
        font: `500 ${subSize}px "Plus Jakarta Sans", sans-serif`,
        color: subColor,
        gapAfter: subSize * 1.45,
      });
    }
    if (banner.ctaLine.trim()) {
      lines.push({
        text: banner.ctaLine.trim(),
        font: `600 ${ctaSize}px "Plus Jakarta Sans", sans-serif`,
        color: accentColor,
        gapAfter: 0,
      });
    }
    const totalH = lines.reduce((acc, l) => acc + l.gapAfter, 0);
    let cy = contentCy - totalH / 2;
    lines.forEach((l) => {
      ctx.font = l.font;
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, textBoxX, cy, textColW);
      cy += l.gapAfter;
    });

    // Optional scannable QR card at far right of safe area
    if (banner.includeQr && options.qrCanvas) {
      const qSize = Math.round(sh * 0.34);
      const qPad = Math.round(qSize * 0.1);
      const qx = sx + sw - padX - qSize - qPad;
      const qy = contentCy - (qSize + qPad * 2) / 2;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(qx, qy, qSize + qPad * 2, qSize + qPad * 2, qPad * 1.2);
      ctx.fill();
      ctx.drawImage(options.qrCanvas, qx + qPad, qy + qPad, qSize, qSize);
    }
  }

  // 3. Preview-only Safe-Zone Guide Overlay (NEVER baked into exported PNG!)
  if (banner.showSafeGuides && !options.forExport) {
    ctx.save();
    // Dim outside safe zone gently
    ctx.fillStyle = "rgba(10, 14, 10, 0.32)";
    ctx.fillRect(0, 0, width, sy);
    ctx.fillRect(0, sy + sh, width, height - (sy + sh));
    ctx.fillRect(0, sy, sx, sh);
    ctx.fillRect(sx + sw, sy, width - (sx + sw), sh);

    // Optional YouTube Desktop Strip
    if (spec.desktopRect) {
      const dx = spec.desktopRect.x * width;
      const dy = spec.desktopRect.y * height;
      const dw = spec.desktopRect.w * width;
      const dh = spec.desktopRect.h * height;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = Math.max(1.5, width * 0.0015);
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(dx + 1, dy + 1, dw - 2, dh - 2);
      ctx.setLineDash([]);
    }

    // Main All-Device Safe Zone Green Frame
    ctx.strokeStyle = "#4ADE80";
    ctx.lineWidth = Math.max(2, width * 0.0022);
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.setLineDash([]);

    // Label tag inside top-left of safe box
    const tagFs = Math.max(11, Math.round(width * 0.012));
    ctx.font = `600 ${tagFs}px "Plus Jakarta Sans", sans-serif`;
    const tagText = "VÙNG AN TOÀN MOBILE & DESKTOP";
    const tw = ctx.measureText(tagText).width + 14;
    const th = tagFs + 10;
    ctx.fillStyle = "rgba(13, 79, 9, 0.9)";
    ctx.fillRect(sx, sy, tw, th);
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(tagText, sx + 7, sy + th / 2);

    // Optional Facebook Avatar Cutout Warning Circle
    if (spec.avatarCutout) {
      const acx = spec.avatarCutout.cx * width;
      const acy = spec.avatarCutout.cy * height;
      const ar = spec.avatarCutout.r * height;
      ctx.beginPath();
      ctx.arc(acx, acy, ar, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(239, 68, 68, 0.24)";
      ctx.fill();
      ctx.strokeStyle = "rgba(248, 113, 113, 0.9)";
      ctx.lineWidth = Math.max(2, width * 0.002);
      ctx.stroke();

      ctx.font = `600 ${Math.max(10, Math.round(width * 0.01))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText("Avatar", acx, acy);
    }

    ctx.restore();
  }

  ctx.restore();
}

export async function exportSocialBannerPng(
  logo: SegmentedLogo,
  banner: SocialBannerConfig,
  options: {
    bgImage: HTMLImageElement | null;
    qrCanvas: HTMLCanvasElement | null;
  }
): Promise<void> {
  const spec =
    SOCIAL_BANNER_SPECS.find((s) => s.id === banner.platform) ?? SOCIAL_BANNER_SPECS[0];
  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas xuất ảnh bìa.");

  renderSocialBanner(ctx, spec.width, spec.height, logo, banner, {
    ...options,
    forExport: true,
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Lỗi xuất PNG ảnh bìa."))), "image/png");
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `roar-anh-bia-${spec.id}-${spec.width}x${spec.height}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
