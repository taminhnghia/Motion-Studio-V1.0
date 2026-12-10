import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";

export type PrintCardType = "namecard" | "loyalty";
export type PrintCardThemeId =
  | "editorial-cream"
  | "roar-forest"
  | "obsidian-gold"
  | "minimal-white";
export type LoyaltyStampCount = 6 | 8 | 10;
export type LoyaltyStampIcon = "coffee" | "star" | "crown" | "heart" | "check";

export interface PrintCardConfig {
  cardType: PrintCardType;
  theme: PrintCardThemeId;
  showBleedAndMarks: boolean;
  // Shared brand info
  brandName: string;
  tagline: string;
  address: string;
  hotline: string;
  website: string;
  // Name Card (vCard) fields
  personName: string;
  personTitle: string;
  email: string;
  includeVCardQr: boolean;
  // Loyalty Card fields
  loyaltyTitle: string;
  rewardHeadline: string;
  rewardNote: string;
  stampCount: LoyaltyStampCount;
  stampIcon: LoyaltyStampIcon;
  previewStamped: number; // 0 = blank ready for print
  loyaltyQrUrl: string;
}

export const DEFAULT_PRINT_CARD_CONFIG: PrintCardConfig = {
  cardType: "loyalty",
  theme: "editorial-cream",
  showBleedAndMarks: true,
  brandName: "ROAR COFFEE",
  tagline: "Đậm vị rang xay · Bản lĩnh mỗi ngày",
  address: "Quận 1, TP. Hồ Chí Minh",
  hotline: "1900 6868",
  website: "roarcoffee.vn",
  personName: "Nguyễn Minh Anh",
  personTitle: "Founder & Quản lý cửa hàng",
  email: "hello@roarcoffee.vn",
  includeVCardQr: true,
  loyaltyTitle: "THẺ TÍCH ĐIỂM THÀNH VIÊN",
  rewardHeadline: "Tích đủ 8 ly · Tặng ngay 1 ly bất kỳ",
  rewardNote: "Mỗi hóa đơn từ 45.000đ nhận 1 dấu · Không áp dụng đồng thời CTKM khác",
  stampCount: 8,
  stampIcon: "coffee",
  previewStamped: 3,
  loyaltyQrUrl: "https://roarcoffee.vn",
};

export const PRINT_CARD_THEMES: Array<{
  id: PrintCardThemeId;
  label: string;
  swatch: string;
}> = [
  { id: "editorial-cream", label: "Kem mỹ thuật", swatch: "#FAF7F0" },
  { id: "roar-forest", label: "Xanh rừng ROAR", swatch: "#0B3B07" },
  { id: "obsidian-gold", label: "Đen ánh kim", swatch: "#141514" },
  { id: "minimal-white", label: "Trắng tối giản", swatch: "#FFFFFF" },
];

// 90 x 54 mm @ 300 DPI
const TRIM_W = 1063;
const TRIM_H = 638;
const BLEED_PX = 35; // 3mm bleed at 300 DPI
const MARK_PAD = 42; // outer quiet zone for crop marks

export function getPrintCardDimensions(showBleedAndMarks: boolean): {
  width: number;
  height: number;
  trimX: number;
  trimY: number;
  trimW: number;
  trimH: number;
  bleedX: number;
  bleedY: number;
  bleedW: number;
  bleedH: number;
} {
  if (!showBleedAndMarks) {
    return {
      width: TRIM_W,
      height: TRIM_H,
      trimX: 0,
      trimY: 0,
      trimW: TRIM_W,
      trimH: TRIM_H,
      bleedX: 0,
      bleedY: 0,
      bleedW: TRIM_W,
      bleedH: TRIM_H,
    };
  }
  const bleedW = TRIM_W + BLEED_PX * 2;
  const bleedH = TRIM_H + BLEED_PX * 2;
  return {
    width: bleedW + MARK_PAD * 2,
    height: bleedH + MARK_PAD * 2,
    trimX: MARK_PAD + BLEED_PX,
    trimY: MARK_PAD + BLEED_PX,
    trimW: TRIM_W,
    trimH: TRIM_H,
    bleedX: MARK_PAD,
    bleedY: MARK_PAD,
    bleedW,
    bleedH,
  };
}

export function buildVCardPayload(cfg: PrintCardConfig): string {
  const fn = cfg.personName.trim() || cfg.brandName.trim() || "ROAR COFFEE";
  const org = cfg.brandName.trim() || "ROAR COFFEE";
  const title = cfg.personTitle.trim();
  const tel = cfg.hotline.trim();
  const email = cfg.email.trim();
  const webRaw = cfg.website.trim();
  const url = webRaw
    ? webRaw.startsWith("http")
      ? webRaw
      : `https://${webRaw}`
    : "";
  const adr = cfg.address.trim();

  const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${fn}`, `ORG:${org}`];
  if (title) lines.push(`TITLE:${title}`);
  if (tel) lines.push(`TEL;TYPE=WORK,VOICE:${tel}`);
  if (email) lines.push(`EMAIL:${email}`);
  if (url) lines.push(`URL:${url}`);
  if (adr) lines.push(`ADR;TYPE=WORK:;;${adr};;;;`);
  lines.push("END:VCARD");
  return lines.join("\n");
}

function rgbToHex(rgb: [number, number, number]): string {
  const c = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(rgb[0])}${c(rgb[1])}${c(rgb[2])}`;
}

interface CardPalette {
  bg: string;
  bgAlt: string;
  ink: string;
  subInk: string;
  accent: string;
  gold: string;
  rule: string;
  logoTint: string | null;
  stampBg: string;
  stampBorder: string;
  isDark: boolean;
}

function resolvePalette(theme: PrintCardThemeId, logo: SegmentedLogo): CardPalette {
  const domHex = rgbToHex(logo.dominantRgb ?? [13, 79, 9]);
  switch (theme) {
    case "roar-forest":
      return {
        bg: "#0B3B07",
        bgAlt: "#072804",
        ink: "#F7F4EC",
        subInk: "rgba(247, 244, 236, 0.74)",
        accent: "#D6A856",
        gold: "#E4BE72",
        rule: "rgba(214, 168, 86, 0.35)",
        logoTint: "#F7F4EC",
        stampBg: "rgba(255, 255, 255, 0.08)",
        stampBorder: "rgba(214, 168, 86, 0.55)",
        isDark: true,
      };
    case "obsidian-gold":
      return {
        bg: "#141514",
        bgAlt: "#0A0B0A",
        ink: "#F6F3EC",
        subInk: "rgba(246, 243, 236, 0.72)",
        accent: "#DEB155",
        gold: "#F2CF7E",
        rule: "rgba(222, 177, 85, 0.38)",
        logoTint: "#DEB155",
        stampBg: "rgba(222, 177, 85, 0.08)",
        stampBorder: "rgba(222, 177, 85, 0.52)",
        isDark: true,
      };
    case "minimal-white":
      return {
        bg: "#FFFFFF",
        bgAlt: "#F5F7F4",
        ink: "#141714",
        subInk: "#5A625A",
        accent: domHex,
        gold: "#C49238",
        rule: "#E3E6E1",
        logoTint: null,
        stampBg: "#F7F8F6",
        stampBorder: "#CFD6CD",
        isDark: false,
      };
    case "editorial-cream":
    default:
      return {
        bg: "#FAF7F0",
        bgAlt: "#F0EAE0",
        ink: "#162415",
        subInk: "#546053",
        accent: domHex,
        gold: "#B8842B",
        rule: "rgba(22, 36, 21, 0.16)",
        logoTint: null,
        stampBg: "#FFFFFF",
        stampBorder: "rgba(13, 79, 9, 0.34)",
        isDark: false,
      };
  }
}

function drawStampSymbol(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  icon: LoyaltyStampIcon,
  color: string,
  filled: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, r * 0.13);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (icon === "star") {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r * 0.62 : r * 0.28;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (filled) ctx.fill();
    else ctx.stroke();
  } else if (icon === "crown") {
    const w = r * 0.96;
    const h = r * 0.64;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, h * 0.45);
    ctx.lineTo(-w * 0.58, -h * 0.32);
    ctx.lineTo(-w * 0.2, h * 0.04);
    ctx.lineTo(0, -h * 0.5);
    ctx.lineTo(w * 0.2, h * 0.04);
    ctx.lineTo(w * 0.58, -h * 0.32);
    ctx.lineTo(w * 0.5, h * 0.45);
    ctx.closePath();
    if (filled) ctx.fill();
    else ctx.stroke();
  } else if (icon === "heart") {
    const s = r * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.85);
    ctx.bezierCurveTo(-s * 1.35, s * 0.05, -s * 0.95, -s * 1.15, 0, -s * 0.32);
    ctx.bezierCurveTo(s * 0.95, -s * 1.15, s * 1.35, s * 0.05, 0, s * 0.85);
    ctx.closePath();
    if (filled) ctx.fill();
    else ctx.stroke();
  } else if (icon === "check") {
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, r * 0.02);
    ctx.lineTo(-r * 0.1, r * 0.36);
    ctx.lineTo(r * 0.46, -r * 0.32);
    ctx.stroke();
  } else {
    // Coffee bean icon
    ctx.rotate(-0.45);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.42, r * 0.58, 0, 0, Math.PI * 2);
    if (filled) {
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.46);
      ctx.quadraticCurveTo(r * 0.14, 0, 0, r * 0.46);
      ctx.stroke();
    } else {
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.48);
      ctx.quadraticCurveTo(r * 0.14, 0, 0, r * 0.48);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCropMarks(
  ctx: CanvasRenderingContext2D,
  dim: ReturnType<typeof getPrintCardDimensions>
): void {
  const { trimX, trimY, trimW, trimH, width, height } = dim;
  const markLen = 24;
  const gap = 8;

  ctx.save();
  // Quiet outer paper background around bleed
  ctx.fillStyle = "#E8EBE6";
  ctx.fillRect(0, 0, width, dim.bleedY);
  ctx.fillRect(0, dim.bleedY + dim.bleedH, width, height - (dim.bleedY + dim.bleedH));
  ctx.fillRect(0, dim.bleedY, dim.bleedX, dim.bleedH);
  ctx.fillRect(dim.bleedX + dim.bleedW, dim.bleedY, width - (dim.bleedX + dim.bleedW), dim.bleedH);

  // Subtle dashed trim guide inside bleed
  ctx.strokeStyle = "rgba(13, 79, 9, 0.25)";
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(trimX, trimY, trimW, trimH);
  ctx.setLineDash([]);

  // Crisp 100% black registration crop marks at all 4 corners
  ctx.strokeStyle = "#141714";
  ctx.lineWidth = 1.6;
  const corners = [
    [trimX, trimY, -1, -1],
    [trimX + trimW, trimY, 1, -1],
    [trimX, trimY + trimH, -1, 1],
    [trimX + trimW, trimY + trimH, 1, 1],
  ] as const;

  for (const [cx, cy, dx, dy] of corners) {
    // Horizontal mark
    ctx.beginPath();
    ctx.moveTo(cx + dx * (BLEED_PX + gap), cy);
    ctx.lineTo(cx + dx * (BLEED_PX + gap + markLen), cy);
    ctx.stroke();

    // Vertical mark
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * (BLEED_PX + gap));
    ctx.lineTo(cx, cy + dy * (BLEED_PX + gap + markLen));
    ctx.stroke();
  }

  // Tiny print spec caption in bottom quiet zone
  ctx.fillStyle = "#5A625A";
  ctx.font = '500 13px "JetBrains Mono", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    "90 × 54 mm · BLEED 3mm · 300 DPI PRINT READY",
    width * 0.5,
    dim.bleedY + dim.bleedH + MARK_PAD * 0.52
  );
  ctx.restore();
}

export function renderPrintCard(
  ctx: CanvasRenderingContext2D,
  logo: SegmentedLogo,
  cfg: PrintCardConfig,
  side: "front" | "back",
  qrCanvas?: HTMLCanvasElement | null
): void {
  const dim = getPrintCardDimensions(cfg.showBleedAndMarks);
  const pal = resolvePalette(cfg.theme, logo);

  ctx.save();
  ctx.clearRect(0, 0, dim.width, dim.height);

  // Fill full bleed area with card background gradient
  const grad = ctx.createLinearGradient(
    dim.bleedX,
    dim.bleedY,
    dim.bleedX + dim.bleedW,
    dim.bleedY + dim.bleedH
  );
  grad.addColorStop(0, pal.bg);
  grad.addColorStop(1, pal.bgAlt);
  ctx.fillStyle = grad;
  ctx.fillRect(dim.bleedX, dim.bleedY, dim.bleedW, dim.bleedH);

  // Subtle decorative architectural top accent bar inside bleed
  ctx.fillStyle = pal.accent;
  ctx.fillRect(dim.bleedX, dim.bleedY, dim.bleedW, cfg.showBleedAndMarks ? BLEED_PX + 10 : 10);

  const tx = dim.trimX;
  const ty = dim.trimY;
  const tw = dim.trimW;
  const th = dim.trimH;
  const padX = 64;
  const padY = 54;

  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
  const tintedLogo = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, pal.logoTint);

  if (cfg.cardType === "namecard") {
    if (side === "front") {
      // Subtle editorial inner border
      ctx.strokeStyle = pal.rule;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx + 28, ty + 28, tw - 56, th - 56);

      // Centered Logo
      const maxLogoW = tw * 0.44;
      const maxLogoH = th * 0.44;
      const fit = Math.min(maxLogoW / Math.max(1, bw), maxLogoH / Math.max(1, bh));
      const dw = bw * fit;
      const dh = bh * fit;
      ctx.drawImage(tintedLogo, bx, by, bw, bh, tx + (tw - dw) * 0.5, ty + th * 0.4 - dh * 0.5, dw, dh);

      // Brand Name + Tagline
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = pal.ink;
      ctx.font = '700 34px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        (cfg.brandName.trim() || "ROAR COFFEE").toUpperCase(),
        tx + tw * 0.5,
        ty + th * 0.72,
        tw - padX * 2
      );

      // Accent divider
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tx + tw * 0.5 - 36, ty + th * 0.785);
      ctx.lineTo(tx + tw * 0.5 + 36, ty + th * 0.785);
      ctx.stroke();

      ctx.fillStyle = pal.subInk;
      ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        cfg.tagline.trim() || "Đậm vị rang xay · Bản lĩnh mỗi ngày",
        tx + tw * 0.5,
        ty + th * 0.85,
        tw - padX * 2
      );
    } else {
      // NAME CARD BACK: Contact Details (Left) + Scannable vCard QR (Right)
      const leftX = tx + padX;
      const rightColW = cfg.includeVCardQr ? 268 : 0;
      const leftMaxW = tw - padX * 2 - (cfg.includeVCardQr ? rightColW + 34 : 0);

      // Small corner logo top-left
      const smallFit = Math.min(130 / Math.max(1, bw), 78 / Math.max(1, bh));
      const sdw = bw * smallFit;
      const sdh = bh * smallFit;
      ctx.drawImage(tintedLogo, bx, by, bw, bh, leftX, ty + padY, sdw, sdh);

      // Person Name & Title
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = pal.ink;
      ctx.font = '700 38px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        cfg.personName.trim() || "Nguyễn Minh Anh",
        leftX,
        ty + padY + 132,
        leftMaxW
      );

      ctx.fillStyle = pal.accent;
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        cfg.personTitle.trim() || "Founder & Quản lý",
        leftX,
        ty + padY + 172,
        leftMaxW
      );

      // Hairline rule
      ctx.strokeStyle = pal.rule;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(leftX, ty + padY + 208);
      ctx.lineTo(leftX + Math.min(leftMaxW, 380), ty + padY + 208);
      ctx.stroke();

      // Contact rows
      const rows = [
        { k: "TEL", v: cfg.hotline.trim() },
        { k: "MAIL", v: cfg.email.trim() },
        { k: "WEB", v: cfg.website.trim() },
        { k: "ADD", v: cfg.address.trim() },
      ].filter((r) => r.v.length > 0);

      rows.forEach((row, idx) => {
        const ry = ty + padY + 258 + idx * 54;
        ctx.fillStyle = pal.gold;
        ctx.font = '700 17px "JetBrains Mono", monospace';
        ctx.fillText(row.k, leftX, ry);

        ctx.fillStyle = pal.ink;
        ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(row.v, leftX + 74, ry, leftMaxW - 74);
      });

      // Right Column: Scannable QR vCard
      if (cfg.includeVCardQr) {
        const cardW = 248;
        const cardH = 292;
        const qx = tx + tw - padX - cardW;
        const qy = ty + (th - cardH) * 0.5;

        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(qx, qy, cardW, cardH, 18);
        ctx.fill();
        ctx.strokeStyle = pal.rule;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (qrCanvas && qrCanvas.width > 0) {
          ctx.drawImage(qrCanvas, qx + 20, qy + 20, cardW - 40, cardW - 40);
        }

        ctx.textAlign = "center";
        ctx.fillStyle = "#141714";
        ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
        ctx.fillText("QUÉT LƯU DANH BẠ", qx + cardW * 0.5, qy + cardH - 26);
      }
    }
  } else {
    // LOYALTY CARD (THẺ TÍCH ĐIỂM 2 MẶT 90×54mm)
    if (side === "front") {
      // Subtle editorial double-corner frame
      ctx.strokeStyle = pal.rule;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx + 28, ty + 28, tw - 56, th - 56);

      // Top Loyalty Label
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = pal.gold;
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(
        (cfg.loyaltyTitle.trim() || "THẺ TÍCH ĐIỂM THÀNH VIÊN").toUpperCase(),
        tx + tw * 0.5,
        ty + 78,
        tw - padX * 2
      );

      // Prominent Centered Logo
      const maxLogoW = tw * 0.42;
      const maxLogoH = th * 0.38;
      const fit = Math.min(maxLogoW / Math.max(1, bw), maxLogoH / Math.max(1, bh));
      const dw = bw * fit;
      const dh = bh * fit;
      ctx.drawImage(tintedLogo, bx, by, bw, bh, tx + (tw - dw) * 0.5, ty + th * 0.42 - dh * 0.5, dw, dh);

      // Bold Reward Callout Strip
      const stripW = tw - padX * 2.2;
      const stripH = 68;
      const stripX = tx + (tw - stripW) * 0.5;
      const stripY = ty + th * 0.67;

      ctx.fillStyle = pal.isDark ? "rgba(214, 168, 86, 0.16)" : "rgba(13, 79, 9, 0.08)";
      ctx.beginPath();
      ctx.roundRect(stripX, stripY, stripW, stripH, 14);
      ctx.fill();
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = pal.ink;
      ctx.font = '700 26px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        cfg.rewardHeadline.trim() || "Tích đủ 8 ly · Tặng ngay 1 ly bất kỳ",
        tx + tw * 0.5,
        stripY + stripH * 0.52,
        stripW - 36
      );

      // Bottom brand address & hotline
      const footerLine = [cfg.brandName.trim(), cfg.hotline.trim(), cfg.address.trim()]
        .filter(Boolean)
        .join("  ·  ");
      ctx.fillStyle = pal.subInk;
      ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(footerLine, tx + tw * 0.5, ty + th - 58, tw - padX * 2);
    } else {
      // LOYALTY CARD BACK: Header + 6/8/10 Stamp Grid + Reward Conditions + Optional Mini QR
      const topY = ty + 48;

      // Mini Logo + Header Title
      const miniFit = Math.min(92 / Math.max(1, bw), 64 / Math.max(1, bh));
      const mdw = bw * miniFit;
      const mdh = bh * miniFit;
      ctx.drawImage(tintedLogo, bx, by, bw, bh, tx + padX, topY, mdw, mdh);

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = pal.ink;
      ctx.font = '700 26px "Outfit", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        (cfg.brandName.trim() || "ROAR COFFEE").toUpperCase(),
        tx + padX + mdw + 20,
        topY + 20
      );

      ctx.fillStyle = pal.subInk;
      ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        cfg.rewardHeadline.trim() || "Tích đủ dấu nhận quà miễn phí",
        tx + padX + mdw + 20,
        topY + 49,
        tw * 0.48
      );

      // Customer write-in line on top-right
      ctx.textAlign = "right";
      ctx.fillStyle = pal.subInk;
      ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("Khách hàng: ______________________", tx + tw - padX, topY + 24);
      ctx.fillText("SĐT: ____________________________", tx + tw - padX, topY + 52);

      // Divider
      ctx.strokeStyle = pal.rule;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tx + padX, topY + 80);
      ctx.lineTo(tx + tw - padX, topY + 80);
      ctx.stroke();

      // Stamp Circles Grid (6 -> 3x2, 8 -> 4x2, 10 -> 5x2)
      const cols = cfg.stampCount === 6 ? 3 : cfg.stampCount === 8 ? 4 : 5;
      const rowsCount = 2;
      const gridTop = topY + 106;
      const gridH = 310;
      const hasMiniQr = Boolean(qrCanvas && cfg.loyaltyQrUrl.trim().length > 0);
      const gridW = tw - padX * 2 - (hasMiniQr ? 154 : 0);
      const cellW = gridW / cols;
      const cellH = gridH / rowsCount;
      const radius = Math.min(cellW, cellH) * 0.38;

      for (let i = 0; i < cfg.stampCount; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = tx + padX + col * cellW + cellW * 0.5;
        const cy = gridTop + row * cellH + cellH * 0.5;
        const isRewardSlot = i === cfg.stampCount - 1;
        const isStamped = i < cfg.previewStamped;

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        if (isRewardSlot) {
          ctx.fillStyle = pal.isDark ? "rgba(222, 177, 85, 0.24)" : "rgba(184, 132, 43, 0.14)";
          ctx.fill();
          ctx.strokeStyle = pal.gold;
          ctx.lineWidth = 3;
          ctx.stroke();
        } else if (isStamped) {
          ctx.fillStyle = pal.accent;
          ctx.fill();
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        } else {
          ctx.fillStyle = pal.stampBg;
          ctx.fill();
          ctx.strokeStyle = pal.stampBorder;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();

        if (isStamped) {
          drawStampSymbol(
            ctx,
            cx,
            cy,
            radius * 0.66,
            cfg.stampIcon,
            pal.isDark && !isRewardSlot ? "#141714" : "#FFFFFF",
            true
          );
        } else if (isRewardSlot) {
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = pal.gold;
          ctx.font = '800 20px "Outfit", "Plus Jakarta Sans", sans-serif';
          ctx.fillText("FREE", cx, cy - 8);
          ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
          ctx.fillText("TẶNG 1 LY", cx, cy + 16);
        } else {
          // Subtle slot number + light icon hint
          ctx.save();
          ctx.globalAlpha = pal.isDark ? 0.22 : 0.18;
          drawStampSymbol(ctx, cx, cy, radius * 0.56, cfg.stampIcon, pal.ink, false);
          ctx.restore();

          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = pal.subInk;
          ctx.font = '700 14px "JetBrains Mono", monospace';
          ctx.fillText(String(i + 1).padStart(2, "0"), cx, cy + radius + 16);
        }
      }

      // Optional Mini QR on right side of stamp grid
      if (hasMiniQr && qrCanvas) {
        const qBox = 128;
        const qx = tx + tw - padX - qBox;
        const qy = gridTop + (gridH - (qBox + 28)) * 0.5;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(qx, qy, qBox, qBox + 28, 12);
        ctx.fill();
        ctx.strokeStyle = pal.rule;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.drawImage(qrCanvas, qx + 10, qy + 10, qBox - 20, qBox - 20);
        ctx.textAlign = "center";
        ctx.fillStyle = "#141714";
        ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText("QUÉT MENU", qx + qBox * 0.5, qy + qBox + 14);
      }

      // Bottom reward conditions & contact line
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = pal.subInk;
      ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        cfg.rewardNote.trim() || "Mỗi lần mua nhận 1 dấu · Không quy đổi thành tiền mặt",
        tx + padX,
        ty + th - 46,
        tw - padX * 2
      );
    }
  }

  if (cfg.showBleedAndMarks) {
    drawCropMarks(ctx, dim);
  }

  ctx.restore();
}

export async function renderPrintCardToBlob(
  logo: SegmentedLogo,
  cfg: PrintCardConfig,
  side: "front" | "back"
): Promise<Blob> {
  const dim = getPrintCardDimensions(cfg.showBleedAndMarks);
  const canvas = document.createElement("canvas");
  canvas.width = dim.width;
  canvas.height = dim.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas in ấn.");

  let qrCanvas: HTMLCanvasElement | null = null;
  if (side === "back") {
    if (cfg.cardType === "namecard" && cfg.includeVCardQr) {
      qrCanvas = await ensureQrReady(buildVCardPayload(cfg), "#141714", "#FFFFFF");
    } else if (cfg.cardType === "loyalty" && cfg.loyaltyQrUrl.trim()) {
      qrCanvas = await ensureQrReady(cfg.loyaltyQrUrl.trim(), "#141714", "#FFFFFF");
    }
  }

  renderPrintCard(ctx, logo, cfg, side, qrCanvas);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("Không thể xuất tệp PNG chuẩn nhà in."));
      else resolve(blob);
    }, "image/png");
  });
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

export async function exportPrintCardPng(
  logo: SegmentedLogo,
  cfg: PrintCardConfig,
  side: "front" | "back"
): Promise<void> {
  const blob = await renderPrintCardToBlob(logo, cfg, side);
  const base = cfg.cardType === "loyalty" ? "the-tich-diem" : "danh-thiep";
  const sideLabel = side === "front" ? "mat-truoc" : "mat-sau";
  triggerDownload(blob, `roar-${base}-${sideLabel}-300dpi.png`);
}

export async function exportPrintCardPackZip(
  logo: SegmentedLogo,
  cfg: PrintCardConfig
): Promise<void> {
  const zip = new JSZip();
  const base = cfg.cardType === "loyalty" ? "the-tich-diem" : "danh-thiep";
  // For print pack, always export clean blank stamp slots for loyalty card if user had preview stamps
  const printReadyCfg: PrintCardConfig =
    cfg.cardType === "loyalty" ? { ...cfg, previewStamped: 0 } : cfg;

  const frontBlob = await renderPrintCardToBlob(logo, printReadyCfg, "front");
  const backBlob = await renderPrintCardToBlob(logo, printReadyCfg, "back");

  zip.file(`01-${base}-mat-truoc-300dpi.png`, frontBlob);
  zip.file(`02-${base}-mat-sau-300dpi.png`, backBlob);
  zip.file(
    "THONG-SO-GUI-NHA-IN.txt",
    [
      `LOAI AN PHAM: ${cfg.cardType === "loyalty" ? "THE TICH DIEM 2 MAT (LOYALTY CARD)" : "DANH THIEP 2 MAT (NAME CARD + QR VCARD)"}`,
      `THUONG HIEU: ${cfg.brandName}`,
      `KICH THUOC THANH PHAM (TRIM): 90 x 54 mm`,
      `BU XEN (BLEED): ${cfg.showBleedAndMarks ? "Co (3mm moi canh, da kem dau cat goc)" : "Khong"}`,
      `DO PHAN GIAI: 300 DPI`,
      `GIAY KHUYEN NGHI: Couche 300gsm / Bristol 300gsm / Giay My Thuat (khong can mang bong voi the tich diem de dong dau muc tham tot).`,
    ].join("\n")
  );

  const zipBlob = await zip.generateAsync({ type: "blob" });
  triggerDownload(zipBlob, `roar-bo-in-${base}-2-mat.zip`);
}
