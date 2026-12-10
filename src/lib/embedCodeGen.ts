import type { SegmentedLogo } from "../types/motion";

export type EmbedTemplateId =
  | "hero-float-sheen"
  | "spin-3d-card"
  | "preloader-splash"
  | "floating-badge"
  | "email-signature";

export interface EmbedGeneratorOptions {
  template: EmbedTemplateId;
  brandName: string;
  tagline: string;
  contactLine: string;
  websiteUrl: string;
  accentHex: string;
  bgHex: string;
  logoWidthPx: number;
  speedSec: number;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Generates a lightweight, Retina-crisp transparent PNG data URI of the user's cutout logo
 * so the exported HTML/CSS snippet works standalone anywhere with zero external hosting.
 */
export function buildOptimizedLogoDataUri(logo: SegmentedLogo, maxSide = 280): string {
  const { x, y, w, h } = logo.bounds;
  const scale = Math.min(1, maxSide / Math.max(1, w, h));
  const cw = Math.max(16, Math.round(w * scale));
  const ch = Math.max(16, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(logo.fullCanvas, x, y, w, h, 0, 0, cw, ch);
  return c.toDataURL("image/png");
}

export function generateEmbedHtmlSnippet(
  logoDataUri: string,
  opts: EmbedGeneratorOptions
): string {
  const brand = escapeHtml(opts.brandName.trim() || "ROAR COFFEE");
  const tagline = escapeHtml(opts.tagline.trim() || "Hương vị nguyên bản mỗi ngày");
  const contact = escapeHtml(opts.contactLine.trim() || "Hotline: 1900 6868 · TP.HCM");
  const site = escapeHtml(opts.websiteUrl.trim() || "https://roarcoffee.vn");
  const accent = opts.accentHex || "#0D4F09";
  const bg = opts.bgHex || "#FFFFFF";
  const dur = Math.max(1.2, opts.speedSec).toFixed(1);
  const wPx = Math.max(48, Math.min(280, Math.round(opts.logoWidthPx)));

  if (opts.template === "email-signature") {
    return `<!-- Chữ ký Email chuyên nghiệp (Tương thích Gmail, Outlook, Apple Mail) -->
<table cellpadding="0" cellspacing="0" border="0" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #141714; background: ${bg}; border: 1px solid #E3E6E1; border-radius: 12px; padding: 14px 18px; max-width: 460px;">
  <tr>
    <td style="padding-right: 16px; vertical-align: middle; border-right: 1px solid #E3E6E1;">
      <img src="${logoDataUri}" alt="${brand}" width="${Math.min(110, wPx)}" style="display: block; max-width: 110px; height: auto; border: 0;" />
    </td>
    <td style="padding-left: 16px; vertical-align: middle;">
      <div style="font-size: 15px; font-weight: 700; color: ${accent}; line-height: 1.3;">${brand}</div>
      <div style="font-size: 12px; color: #4F574F; margin-top: 2px;">${tagline}</div>
      <div style="font-size: 12px; color: #2C332C; margin-top: 8px;">${contact}</div>
      <div style="margin-top: 6px;">
        <a href="${site}" style="font-size: 12px; font-weight: 600; color: ${accent}; text-decoration: none;">${site.replace(/^https?:\/\//, "")}</a>
      </div>
    </td>
  </tr>
</table>`;
  }

  if (opts.template === "preloader-splash") {
    return `<!-- Màn hình chờ tải trang (Website Preloader) - Nhẹ < 2KB CSS -->
<style>
  .brand-preloader {
    position: fixed; inset: 0; z-index: 9999;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px;
    background: ${bg};
    animation: brandSplashOut 0.6s ease ${dur}s forwards;
  }
  .brand-preloader-logo {
    width: ${wPx}px; height: auto;
    animation: brandPulse ${dur}s cubic-bezier(0.22, 1, 0.36, 1) infinite;
  }
  .brand-preloader-bar {
    width: 120px; height: 3px; border-radius: 99px; background: rgba(0,0,0,0.08); overflow: hidden;
  }
  .brand-preloader-bar::after {
    content: ""; display: block; width: 45%; height: 100%; background: ${accent};
    animation: brandSlide 1.1s ease-in-out infinite;
  }
  @keyframes brandPulse {
    0%, 100% { transform: scale(0.95); opacity: 0.85; }
    50% { transform: scale(1.04); opacity: 1; }
  }
  @keyframes brandSlide {
    0% { transform: translateX(-110%); }
    100% { transform: translateX(260%); }
  }
  @keyframes brandSplashOut {
    to { opacity: 0; visibility: hidden; pointer-events: none; }
  }
</style>
<div class="brand-preloader" role="status" aria-label="Đang tải ${brand}">
  <img class="brand-preloader-logo" src="${logoDataUri}" alt="${brand}" />
  <div class="brand-preloader-bar"></div>
</div>`;
  }

  if (opts.template === "spin-3d-card") {
    return `<!-- Logo xoay không gian 3D thuần CSS (Siêu nhẹ, không cần JS) -->
<style>
  .brand-3d-wrap {
    display: inline-flex; align-items: center; justify-content: center;
    perspective: 700px; padding: 16px; background: ${bg}; border-radius: 16px;
  }
  .brand-3d-logo {
    width: ${wPx}px; height: auto; display: block;
    filter: drop-shadow(0 10px 18px rgba(0,0,0,0.14));
    animation: brandSpin3D ${dur}s ease-in-out infinite;
  }
  @keyframes brandSpin3D {
    0%, 100% { transform: rotateY(-16deg) translateY(0); }
    50% { transform: rotateY(16deg) translateY(-6px); }
  }
</style>
<div class="brand-3d-wrap">
  <img class="brand-3d-logo" src="${logoDataUri}" alt="${brand}" />
</div>`;
  }

  if (opts.template === "floating-badge") {
    return `<!-- Huy hiệu thương hiệu nổi góc Website -->
<style>
  .brand-float-link {
    position: fixed; right: 20px; bottom: 20px; z-index: 999;
    display: inline-flex; align-items: center; gap: 10px;
    padding: 8px 14px 8px 10px; border-radius: 999px;
    background: ${bg}; border: 1px solid rgba(0,0,0,0.09);
    box-shadow: 0 10px 28px rgba(0,0,0,0.12);
    text-decoration: none; color: ${accent};
    font-family: system-ui, sans-serif; font-size: 13px; font-weight: 700;
    transition: transform 0.2s ease;
  }
  .brand-float-link:hover { transform: translateY(-3px); }
  .brand-float-link img {
    width: ${Math.min(54, Math.max(32, Math.round(wPx * 0.36)))}px; height: auto;
    animation: brandBob ${dur}s ease-in-out infinite;
  }
  @keyframes brandBob {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-3px); }
  }
</style>
<a class="brand-float-link" href="${site}" target="_blank" rel="noopener">
  <img src="${logoDataUri}" alt="${brand}" />
  <span>${brand}</span>
</a>`;
  }

  // Default: hero-float-sheen
  return `<!-- Logo động nổi êm & ánh sáng lướt (Dán trực tiếp vào Website / Blog) -->
<style>
  .brand-motion-box {
    position: relative; display: inline-flex; align-items: center; justify-content: center;
    padding: 18px 24px; border-radius: 16px; background: ${bg}; overflow: hidden;
  }
  .brand-motion-box img {
    width: ${wPx}px; height: auto; display: block;
    animation: brandFloat ${dur}s ease-in-out infinite;
  }
  .brand-motion-box::after {
    content: ""; position: absolute; inset: 0;
    background: linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.45) 50%, transparent 70%);
    transform: translateX(-120%);
    animation: brandSheen ${dur}s ease-in-out infinite;
    pointer-events: none;
  }
  @keyframes brandFloat {
    0%, 100% { transform: translateY(0) scale(1); }
    50% { transform: translateY(-6px) scale(1.025); }
  }
  @keyframes brandSheen {
    0%, 35% { transform: translateX(-120%); }
    75%, 100% { transform: translateX(130%); }
  }
</style>
<div class="brand-motion-box">
  <img src="${logoDataUri}" alt="${brand}" />
</div>`;
}
