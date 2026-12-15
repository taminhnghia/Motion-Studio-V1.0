import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";
import { downloadBlobFile } from "./logoImageLabEngine";

/* ============================================================================
 * 1. EMAIL SIGNATURE HTML GENERATOR (Gmail / Outlook / Apple Mail Safe Tables)
 * ============================================================================ */

export type EmailSigLayout = "classic-split" | "accent-card" | "compact-bar";

export interface EmailSignatureConfig {
  layout: EmailSigLayout;
  fullName: string;
  role: string;
  company: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  zaloOrFb: string;
  accentColor: string;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderCompactLogoDataUrl(logo: SegmentedLogo | null, maxW = 160): string {
  if (!logo) return "";
  const { x, y, w, h } = logo.bounds;
  const scale = Math.min(1, maxW / Math.max(1, w), 110 / Math.max(1, h));
  const dw = Math.max(1, Math.round(w * scale));
  const dh = Math.max(1, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = dw;
  c.height = dh;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(logo.fullCanvas, x, y, w, h, 0, 0, dw, dh);
  return c.toDataURL("image/png");
}

export function buildEmailSignatureHtml(
  cfg: EmailSignatureConfig,
  logoDataUrl: string
): string {
  const rawAccent = (cfg.accentColor || "#0D4F09").trim();
  const safeAccent = /^#[0-9a-fA-F]{3,8}$/.test(rawAccent) ? rawAccent : "#0D4F09";
  const name = escapeHtml(cfg.fullName || "Nguyễn Minh Anh");
  const roleCompany = escapeHtml([cfg.role, cfg.company].filter(Boolean).join(" · "));
  const phone = escapeHtml(cfg.phone);
  const email = escapeHtml(cfg.email);
  const website = escapeHtml(cfg.website);
  const address = escapeHtml(cfg.address);
  const social = escapeHtml(cfg.zaloOrFb);

  const safeLogoUrl = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(logoDataUrl)
    ? logoDataUrl
    : "";
  const logoCell = safeLogoUrl
    ? `<td style="padding-right:16px;vertical-align:middle;"><img src="${safeLogoUrl}" alt="${escapeHtml(cfg.company)}" style="display:block;max-width:96px;max-height:76px;height:auto;border:0;" /></td>`
    : "";

  const rawWebsite = cfg.website.trim();
  const safeHrefWebsite = rawWebsite
    ? /^https?:\/\//i.test(rawWebsite)
      ? escapeHtml(rawWebsite)
      : `https://${escapeHtml(rawWebsite.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:/, ""))}`
    : "";

  const linksRow = [
    phone ? `<a href="tel:${escapeHtml(cfg.phone.replace(/[^0-9+]/g, ""))}" style="color:#141714;text-decoration:none;">${phone}</a>` : "",
    email ? `<a href="mailto:${email}" style="color:#141714;text-decoration:none;">${email}</a>` : "",
    website && safeHrefWebsite
      ? `<a href="${safeHrefWebsite}" style="color:${safeAccent};text-decoration:none;font-weight:600;">${website}</a>`
      : "",
  ]
    .filter(Boolean)
    .join(' <span style="color:#B5BDB5;">|</span> ');

  const extraRow = [
    address ? `<span>${address}</span>` : "",
    social ? `<span style="color:${safeAccent};font-weight:600;">${social}</span>` : "",
  ]
    .filter(Boolean)
    .join(' <span style="color:#B5BDB5;">·</span> ');

  if (cfg.layout === "accent-card") {
    return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;border:1px solid #E3E6E1;border-radius:10px;background:#FAFBF9;padding:14px 18px;max-width:540px;color:#141714;">
  <tr>
    ${logoCell}
    <td style="vertical-align:middle;">
      <div style="font-size:16px;font-weight:700;color:#141714;line-height:1.3;">${name}</div>
      <div style="font-size:12px;font-weight:600;color:${safeAccent};margin-top:2px;">${roleCompany}</div>
      <div style="height:1px;background:#E3E6E1;margin:8px 0;"></div>
      <div style="font-size:12px;color:#3A423A;line-height:1.6;">${linksRow}</div>
      ${extraRow ? `<div style="font-size:11px;color:#5E665E;margin-top:3px;line-height:1.5;">${extraRow}</div>` : ""}
    </td>
  </tr>
</table>`;
  }

  if (cfg.layout === "compact-bar") {
    return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;border-top:2px solid ${safeAccent};padding-top:10px;max-width:560px;color:#141714;">
  <tr>
    ${logoCell}
    <td style="vertical-align:middle;">
      <div style="font-size:14px;font-weight:700;color:#141714;">${name} <span style="font-weight:400;color:#5E665E;">— ${roleCompany}</span></div>
      <div style="font-size:12px;color:#3A423A;margin-top:4px;">${linksRow}</div>
      ${extraRow ? `<div style="font-size:11px;color:#6A736A;margin-top:2px;">${extraRow}</div>` : ""}
    </td>
  </tr>
</table>`;
  }

  // classic-split
  return `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;max-width:540px;color:#141714;">
  <tr>
    ${logoCell}
    <td style="border-left:2px solid ${safeAccent};padding-left:16px;vertical-align:middle;">
      <div style="font-size:16px;font-weight:700;color:#141714;line-height:1.25;">${name}</div>
      <div style="font-size:12px;font-weight:600;color:${safeAccent};margin-top:2px;margin-bottom:8px;">${roleCompany}</div>
      <div style="font-size:12px;color:#2C332C;line-height:1.6;">${linksRow}</div>
      ${extraRow ? `<div style="font-size:11px;color:#5E665E;margin-top:3px;line-height:1.5;">${extraRow}</div>` : ""}
    </td>
  </tr>
</table>`;
}

/* ============================================================================
 * 2. STAFF ID BADGE & PIN NAME TAG (300 DPI)
 * ============================================================================ */

export type StaffBadgeStyle = "lanyard-vertical" | "pin-horizontal";

export interface StaffBadgeConfig {
  style: StaffBadgeStyle;
  brandName: string;
  staffName: string;
  role: string;
  department: string;
  staffCode: string;
  accentColor: string;
  darkHeader: boolean;
}

function drawCoverCirclePhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  radius: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  const d = radius * 2;
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
  let dw = d;
  let dh = d;
  if (ir > 1) dw = d * ir;
  else dh = d / ir;
  ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  ctx.restore();
}

export async function renderStaffBadgeCanvas(
  cfg: StaffBadgeConfig,
  logo: SegmentedLogo | null,
  avatarPhoto: HTMLImageElement | null
): Promise<HTMLCanvasElement> {
  const accent = cfg.accentColor || "#0D4F09";
  const c = document.createElement("canvas");

  if (cfg.style === "pin-horizontal") {
    c.width = 900;
    c.height = 360;
    const ctx = c.getContext("2d");
    if (!ctx) return c;

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(0, 0, 900, 360, 28);
    ctx.fill();

    // Left colored brand band
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(0, 0, 270, 360, [28, 0, 0, 28]);
    ctx.fill();

    if (logo) {
      const tinted = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF");
      const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
      const fit = Math.min(180 / Math.max(1, bw), 150 / Math.max(1, bh));
      const dw = bw * fit;
      const dh = bh * fit;
      ctx.drawImage(tinted, bx, by, bw, bh, 135 - dw / 2, 145 - dh / 2, dw, dh);
    }

    ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.font = '700 22px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase().slice(0, 18), 135, 290);

    // Right name & role
    ctx.fillStyle = "#141714";
    ctx.font = '800 54px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText((cfg.staffName || "Minh Anh").slice(0, 22), 320, 152);

    ctx.fillStyle = accent;
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.role || "Trưởng ca Barista").slice(0, 28), 320, 210);

    ctx.fillStyle = "#646D64";
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(
      [cfg.department, cfg.staffCode].filter(Boolean).join("  ·  "),
      320,
      276
    );

    ctx.strokeStyle = "#DCE1DA";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(2, 2, 896, 356, 28);
    ctx.stroke();
    return c;
  }

  // Portrait Lanyard Card (640 x 1012)
  c.width = 640;
  c.height = 1012;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(0, 0, 640, 1012, 34);
  ctx.fill();

  // Header band
  ctx.fillStyle = cfg.darkHeader ? "#161916" : accent;
  ctx.beginPath();
  ctx.roundRect(0, 0, 640, 310, [34, 34, 0, 0]);
  ctx.fill();

  // Lanyard slot cutout guide at top center
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(260, 28, 120, 22, 11);
  ctx.fill();

  if (logo) {
    const tinted = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF");
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(200 / Math.max(1, bw), 100 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, 320 - dw / 2, 86, dw, dh);
  }

  // Staff circular avatar overlapping header/body
  const cx = 320;
  const cy = 320;
  const rad = 118;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(cx, cy, rad + 10, 0, Math.PI * 2);
  ctx.fill();

  if (avatarPhoto) {
    drawCoverCirclePhoto(ctx, avatarPhoto, cx, cy, rad);
  } else {
    ctx.fillStyle = "#EFF3EE";
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
    const initials = (cfg.staffName || "MA")
      .split(/\s+/)
      .slice(-2)
      .map((s) => s[0] || "")
      .join("")
      .toUpperCase();
    ctx.fillStyle = accent;
    ctx.font = '800 72px "Outfit", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(initials || "NV", cx, cy + 25);
  }

  // Staff Name & Role
  ctx.fillStyle = "#141714";
  ctx.font = '800 46px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText((cfg.staffName || "Nguyễn Minh Anh").slice(0, 24), 320, 514);

  ctx.fillStyle = accent;
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.role || "Trưởng ca Barista").toUpperCase().slice(0, 28), 320, 566);

  ctx.fillStyle = "#5E665E";
  ctx.font = '600 24px "JetBrains Mono", monospace';
  ctx.fillText(
    [cfg.department, cfg.staffCode].filter(Boolean).join("  ·  "),
    320,
    616
  );

  // Scannable Staff QR
  const qr = await ensureQrReady(
    `STAFF|${cfg.brandName}|${cfg.staffCode}|${cfg.staffName}|${cfg.role}`,
    "#141714",
    "#FFFFFF"
  );
  if (qr) {
    ctx.drawImage(qr, 210, 668, 220, 220);
  }

  // Bottom color accent strip
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(0, 950, 640, 62, [0, 0, 34, 34]);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), 320, 989);

  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(2, 2, 636, 1008, 34);
  ctx.stroke();

  return c;
}

/* ============================================================================
 * 3. CAMPAIGN AVATAR FRAME & HOLIDAY GREETING CARD (1080px)
 * ============================================================================ */

export type AvatarFrameId =
  | "grand-opening"
  | "tet-holiday"
  | "brand-birthday"
  | "womens-day"
  | "christmas"
  | "roar-minimal";

export interface CampaignFrameConfig {
  frameId: AvatarFrameId;
  brandName: string;
  ribbonText: string;
  photoScale: number;
  transparentFrameOnly: boolean;
}

export const AVATAR_FRAMES: Array<{
  id: AvatarFrameId;
  label: string;
  primary: string;
  secondary: string;
  defaultRibbon: string;
}> = [
  {
    id: "grand-opening",
    label: "Khai trương",
    primary: "#0D4F09",
    secondary: "#EAB308",
    defaultRibbon: "GRAND OPENING · KHAI TRƯƠNG",
  },
  {
    id: "tet-holiday",
    label: "Tết Nguyên Đán",
    primary: "#B91C1C",
    secondary: "#FACC15",
    defaultRibbon: "CHÚC MỪNG NĂM MỚI 2026",
  },
  {
    id: "brand-birthday",
    label: "Sinh nhật quán",
    primary: "#1E3A8A",
    secondary: "#F59E0B",
    defaultRibbon: "HAPPY ANNIVERSARY",
  },
  {
    id: "womens-day",
    label: "Lễ 8/3 · 20/10",
    primary: "#BE185D",
    secondary: "#FBCFE8",
    defaultRibbon: "CHÚC MỪNG NGÀY PHỤ NỮ",
  },
  {
    id: "christmas",
    label: "Giáng sinh",
    primary: "#166534",
    secondary: "#DC2626",
    defaultRibbon: "MERRY CHRISTMAS",
  },
  {
    id: "roar-minimal",
    label: "ROAR Tối giản",
    primary: "#0D4F09",
    secondary: "#DDE8DA",
    defaultRibbon: "TEAM ROAR COFFEE",
  },
];

export function renderCampaignAvatarCanvas(
  cfg: CampaignFrameConfig,
  logo: SegmentedLogo | null,
  portrait: HTMLImageElement | null
): HTMLCanvasElement {
  const size = 1080;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const meta = AVATAR_FRAMES.find((f) => f.id === cfg.frameId) ?? AVATAR_FRAMES[0];

  if (!cfg.transparentFrameOnly) {
    if (portrait) {
      const ir = portrait.naturalWidth / Math.max(1, portrait.naturalHeight);
      const base = size * cfg.photoScale;
      const dw = ir >= 1 ? base * ir : base;
      const dh = ir >= 1 ? base : base / ir;
      ctx.drawImage(portrait, (size - dw) / 2, (size - dh) / 2, dw, dh);
    } else {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, "#F1F4EF");
      grad.addColorStop(1, "#DDE4DB");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "#899489";
      ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Tải ảnh chân dung của bạn vào đây", size / 2, size / 2 - 20);
    }
  }

  // Outer festive circular ring border (leaves center completely clean for face)
  ctx.save();
  ctx.strokeStyle = meta.primary;
  ctx.lineWidth = 64;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 32, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = meta.secondary;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 68, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Bottom curved campaign banner
  ctx.save();
  ctx.fillStyle = meta.primary;
  ctx.beginPath();
  ctx.roundRect(120, 868, 840, 124, 62);
  ctx.fill();
  ctx.strokeStyle = meta.secondary;
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 38px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText((cfg.ribbonText || meta.defaultRibbon).toUpperCase().slice(0, 30), size / 2, 944);
  ctx.restore();

  // Top-right circular Brand Logo medallion
  if (logo) {
    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(902, 178, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = meta.secondary;
    ctx.lineWidth = 6;
    ctx.stroke();

    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(126 / Math.max(1, bw), 126 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, 902 - dw / 2, 178 - dh / 2, dw, dh);
    ctx.restore();
  }

  return c;
}

export type HolidayNoticeKind = "holiday-hours" | "grand-opening" | "new-year" | "thank-you";

export interface HolidayCardConfig {
  kind: HolidayNoticeKind;
  brandName: string;
  headline: string;
  dateRange: string;
  message: string;
  footerContact: string;
}

export function renderHolidayCardCanvas(
  cfg: HolidayCardConfig,
  logo: SegmentedLogo | null
): HTMLCanvasElement {
  const w = 1080;
  const h = 1350;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const styles: Record<
    HolidayNoticeKind,
    { bgA: string; bgB: string; ink: string; accent: string; dark: boolean }
  > = {
    "holiday-hours": {
      bgA: "#0D4F09",
      bgB: "#072B05",
      ink: "#FFFFFF",
      accent: "#E8C97E",
      dark: true,
    },
    "grand-opening": {
      bgA: "#FAF6EE",
      bgB: "#EFE5D2",
      ink: "#1E1914",
      accent: "#0D4F09",
      dark: false,
    },
    "new-year": {
      bgA: "#991B1B",
      bgB: "#5C0D0D",
      ink: "#FFFBEB",
      accent: "#FDE047",
      dark: true,
    },
    "thank-you": {
      bgA: "#F7F8F5",
      bgB: "#E6ECE3",
      ink: "#141714",
      accent: "#0D4F09",
      dark: false,
    },
  };
  const st = styles[cfg.kind];

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, st.bgA);
  bg.addColorStop(1, st.bgB);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Elegant inner border frame
  ctx.strokeStyle = st.accent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, w - 112, h - 112);
  ctx.globalAlpha = 1;

  if (logo) {
    const tinted = getTintedCanvas(
      logo.fullCanvas,
      logo.fullTintedCache,
      st.dark ? "#FFFFFF" : null
    );
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(260 / Math.max(1, bw), 140 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, (w - dw) / 2, 130, dw, dh);
  }

  ctx.fillStyle = st.accent;
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), w / 2, 336);

  ctx.fillStyle = st.ink;
  ctx.font = '800 84px "Outfit", "Plus Jakarta Sans", sans-serif';
  const headWords = (cfg.headline || "THÔNG BÁO LỊCH NGHỈ LỄ").split(" ");
  const line1 = headWords.slice(0, Math.ceil(headWords.length / 2)).join(" ");
  const line2 = headWords.slice(Math.ceil(headWords.length / 2)).join(" ");
  ctx.fillText(line1, w / 2, 480);
  if (line2) ctx.fillText(line2, w / 2, 578);

  // Highlighted Date/Time Box
  ctx.fillStyle = st.dark ? "rgba(255,255,255,0.12)" : "rgba(13,79,9,0.08)";
  ctx.beginPath();
  ctx.roundRect(140, 646, w - 280, 128, 22);
  ctx.fill();
  ctx.fillStyle = st.accent;
  ctx.font = '800 40px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(cfg.dateRange || "Từ 30/04 đến hết 01/05", w / 2, 725);

  // Message wrapped cleanly
  ctx.fillStyle = st.dark ? "rgba(255,255,255,0.88)" : "#3C443C";
  ctx.font = '500 34px "Plus Jakarta Sans", sans-serif';
  const words = (cfg.message || "").split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width > w - 240) {
      if (cur) lines.push(cur);
      cur = word;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  let my = 874;
  lines.slice(0, 5).forEach((ln) => {
    ctx.fillText(ln, w / 2, my);
    my += 56;
  });

  ctx.fillStyle = st.accent;
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(cfg.footerContact || "Hotline: 0909 123 456", w / 2, h - 118);

  return c;
}

export async function exportCanvasAsPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (blob) downloadBlobFile(blob, filename);
}
