import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";
import { downloadBlobFile } from "./logoImageLabEngine";

export type VoucherThemeId =
  | "roar-forest"
  | "gold-vip"
  | "craft-cafe"
  | "flash-red"
  | "minimal-clean";

export interface VoucherConfig {
  brandName: string;
  theme: VoucherThemeId;
  kicker: string;
  headline: string;
  subline: string;
  condition: string;
  expiryText: string;
  hotline: string;
  prefix: string;
  startNumber: number;
  quantity: 6 | 12 | 24 | 50;
  redeemBaseUrl: string;
}

export const VOUCHER_THEMES: Array<{
  id: VoucherThemeId;
  label: string;
  bgA: string;
  bgB: string;
  stubBg: string;
  ink: string;
  muted: string;
  accent: string;
  isDark: boolean;
}> = [
  {
    id: "roar-forest",
    label: "ROAR Xanh Rừng",
    bgA: "#0D4F09",
    bgB: "#073005",
    stubBg: "#F7F8F5",
    ink: "#FFFFFF",
    muted: "rgba(255,255,255,0.78)",
    accent: "#E8C97E",
    isDark: true,
  },
  {
    id: "gold-vip",
    label: "VIP Đen Ánh Kim",
    bgA: "#1A1D1A",
    bgB: "#0F110F",
    stubBg: "#FAF6EC",
    ink: "#FAF6EC",
    muted: "rgba(250,246,236,0.72)",
    accent: "#DFB86C",
    isDark: true,
  },
  {
    id: "craft-cafe",
    label: "Giấy Kraft Cafe",
    bgA: "#F5EDE0",
    bgB: "#E8DAC4",
    stubBg: "#FFFFFF",
    ink: "#261B12",
    muted: "#6B5644",
    accent: "#8F4F1E",
    isDark: false,
  },
  {
    id: "flash-red",
    label: "Khuyến Mãi Đỏ",
    bgA: "#B91C1C",
    bgB: "#7F1D1D",
    stubBg: "#FFF8F6",
    ink: "#FFFFFF",
    muted: "rgba(255,255,255,0.8)",
    accent: "#FDE047",
    isDark: true,
  },
  {
    id: "minimal-clean",
    label: "Tối Giản Sáng",
    bgA: "#FFFFFF",
    bgB: "#F3F5F1",
    stubBg: "#0D4F09",
    ink: "#141714",
    muted: "#5A635A",
    accent: "#0D4F09",
    isDark: false,
  },
];

export const DEFAULT_VOUCHER_CONFIG: VoucherConfig = {
  brandName: "ROAR COFFEE",
  theme: "roar-forest",
  kicker: "PHIẾU QUÀ TẶNG ĐẶC BIỆT",
  headline: "GIẢM 20%",
  subline: "Áp dụng cho toàn bộ đồ uống tại quầy",
  condition: "Áp dụng 01 mã/hóa đơn · Không cộng dồn ưu đãi khác",
  expiryText: "HSD: 31/12/2026",
  hotline: "Hotline: 0909 123 456",
  prefix: "ROAR-",
  startNumber: 1,
  quantity: 12,
  redeemBaseUrl: "",
};

export function formatSerialCode(prefix: string, num: number): string {
  const cleanPrefix = (prefix || "VOUCHER-").toUpperCase().trim();
  return `${cleanPrefix}${String(num).padStart(3, "0")}`;
}

export async function renderVoucherCanvas(
  cfg: VoucherConfig,
  logo: SegmentedLogo | null,
  serialCode: string,
  scale = 1
): Promise<HTMLCanvasElement> {
  const w = Math.round(1200 * scale);
  const h = Math.round(520 * scale);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const theme = VOUCHER_THEMES.find((t) => t.id === cfg.theme) ?? VOUCHER_THEMES[0];
  const stubX = Math.round(836 * scale);
  const r = Math.round(28 * scale);
  const notchR = Math.round(24 * scale);

  // Outer rounded ticket clipping path with top & bottom semicircular notches
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(stubX - notchR, 0);
  ctx.arc(stubX, 0, notchR, Math.PI, 0, true);
  ctx.lineTo(w - r, 0);
  ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r);
  ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(stubX + notchR, h);
  ctx.arc(stubX, h, notchR, 0, Math.PI, true);
  ctx.lineTo(r, h);
  ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.clip();

  // Main left body gradient
  const bg = ctx.createLinearGradient(0, 0, stubX, h);
  bg.addColorStop(0, theme.bgA);
  bg.addColorStop(1, theme.bgB);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, stubX, h);

  // Decorative subtle ring on main body
  ctx.save();
  ctx.strokeStyle = theme.isDark ? "rgba(255,255,255,0.08)" : "rgba(13,79,9,0.07)";
  ctx.lineWidth = Math.max(1.5, 3 * scale);
  ctx.beginPath();
  ctx.arc(stubX * 0.85, h * 0.2, h * 0.48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Right stub section
  ctx.fillStyle = theme.stubBg;
  ctx.fillRect(stubX, 0, w - stubX, h);

  // Perforated vertical divider line
  ctx.save();
  ctx.strokeStyle = theme.isDark ? "rgba(255,255,255,0.35)" : "rgba(20,23,20,0.22)";
  ctx.lineWidth = Math.max(1.5, 3 * scale);
  ctx.setLineDash([Math.round(10 * scale), Math.round(10 * scale)]);
  ctx.beginPath();
  ctx.moveTo(stubX, notchR + Math.round(8 * scale));
  ctx.lineTo(stubX, h - notchR - Math.round(8 * scale));
  ctx.stroke();
  ctx.restore();

  // Brand logo + Kicker on left top
  const padX = Math.round(56 * scale);
  let headerOffsetX = padX;
  if (logo) {
    const tinted = getTintedCanvas(
      logo.fullCanvas,
      logo.fullTintedCache,
      theme.isDark ? "#FAFBF9" : null
    );
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min((132 * scale) / Math.max(1, bw), (74 * scale) / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, padX, Math.round(42 * scale), dw, dh);
    headerOffsetX = padX + dw + Math.round(24 * scale);
  }

  ctx.fillStyle = theme.accent;
  ctx.font = `700 ${Math.round(22 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText((cfg.kicker || "PHIẾU QUÀ TẶNG").toUpperCase().slice(0, 34), headerOffsetX, Math.round(72 * scale));

  ctx.fillStyle = theme.muted;
  ctx.font = `600 ${Math.round(20 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), headerOffsetX, Math.round(104 * scale));

  // Big Discount Headline
  ctx.fillStyle = theme.ink;
  ctx.font = `900 ${Math.round(102 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((cfg.headline || "GIẢM 20%").slice(0, 18), padX, Math.round(268 * scale));

  // Subline
  ctx.fillStyle = theme.isDark ? "#FFFFFF" : theme.ink;
  ctx.font = `600 ${Math.round(30 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((cfg.subline || "").slice(0, 48), padX, Math.round(326 * scale));

  // Bottom terms & expiry
  ctx.fillStyle = theme.muted;
  ctx.font = `500 ${Math.round(21 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((cfg.condition || "").slice(0, 62), padX, Math.round(422 * scale));
  ctx.fillText(
    [cfg.expiryText, cfg.hotline].filter(Boolean).join("  ·  "),
    padX,
    Math.round(462 * scale)
  );

  // Right stub: QR + Unique Serial Code
  const stubCenterX = stubX + (w - stubX) / 2;
  const stubIsDark = theme.id === "minimal-clean";
  const qrPayload = cfg.redeemBaseUrl.trim()
    ? `${cfg.redeemBaseUrl.trim().replace(/\/$/, "")}?voucher=${encodeURIComponent(serialCode)}`
    : `${cfg.brandName || "ROAR"}|${serialCode}|${cfg.headline}`;
  const qrCanvas = await ensureQrReady(qrPayload, "#141714", "#FFFFFF");

  const qrBox = Math.round(244 * scale);
  const qx = stubCenterX - qrBox / 2;
  const qy = Math.round(76 * scale);
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(qx - Math.round(12 * scale), qy - Math.round(12 * scale), qrBox + Math.round(24 * scale), qrBox + Math.round(24 * scale), Math.round(16 * scale));
  ctx.fill();
  if (qrCanvas) {
    ctx.drawImage(qrCanvas, qx, qy, qrBox, qrBox);
  }

  ctx.fillStyle = stubIsDark ? "rgba(255,255,255,0.75)" : "#5E665E";
  ctx.font = `600 ${Math.round(19 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("MÃ KIỂM SOÁT", stubCenterX, Math.round(378 * scale));

  ctx.fillStyle = stubIsDark ? "#FFFFFF" : "#141714";
  ctx.font = `800 ${Math.round(34 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(serialCode, stubCenterX, Math.round(426 * scale));

  ctx.fillStyle = stubIsDark ? "rgba(255,255,255,0.72)" : "#5E665E";
  ctx.font = `500 ${Math.round(18 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(cfg.expiryText || "", stubCenterX, Math.round(464 * scale));

  ctx.restore();

  // Subtle hairline frame border for light themes
  if (!theme.isDark) {
    ctx.save();
    ctx.strokeStyle = "rgba(20,23,20,0.14)";
    ctx.lineWidth = Math.max(1, 2 * scale);
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, r);
    ctx.stroke();
    ctx.restore();
  }

  return c;
}

/**
 * Render an A4 print sheet (2480x3508px @ 300 DPI) containing up to 6 vouchers arranged in 2x3 grid with trim guides.
 */
async function renderA4VoucherSheet(
  cfg: VoucherConfig,
  logo: SegmentedLogo | null,
  serials: string[]
): Promise<HTMLCanvasElement> {
  const a4W = 2480;
  const a4H = 3508;
  const c = document.createElement("canvas");
  c.width = a4W;
  c.height = a4H;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, a4W, a4H);

  // Header note outside cut area
  ctx.fillStyle = "#6B726B";
  ctx.font = '500 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText(
    `${cfg.brandName} · Trang in Voucher A4 (300 DPI) · Mã: ${serials[0]} → ${serials[serials.length - 1]}`,
    90,
    78
  );

  // 2 columns x 3 rows of horizontal vouchers? Even better: 1 column x 5 rows OR 2 cols x 5 rows!
  // At 1200x520 (ratio 2.31), 2 columns x 5 rows fits 10? Wait: 2 cols * 1120px = 2240px (fits 2480px nicely!)
  // Height per voucher at width 1120px = 1120 * (520/1200) = 485px. 6 rows * 485 = 2910px!
  // Let's do a super spacious, crisp 2 cols x 3 rows = 6 big vouchers per A4 sheet OR 2 cols x 6 rows!
  // Actually 2 cols x 3 rows with width 1120px looks clean; 6 vouchers per sheet at ~9.5x4.1cm each is standard physical coupon size!
  // Even better: 2 cols x 5 rows fits up to 10, or 2 cols x 3 rows = 6 large gift vouchers (10.5cm x 4.6cm each — real gift card size!).
  const cols = 2;
  const cardW = 1110;
  const cardH = Math.round(cardW * (520 / 1200)); // 481px
  const gapX = 76;
  const gapY = 90;
  const startX = Math.round((a4W - (cols * cardW + gapX)) / 2);
  const startY = 150;

  for (let i = 0; i < serials.length && i < 6; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    const voucherCanvas = await renderVoucherCanvas(cfg, logo, serials[i], 1);
    ctx.drawImage(voucherCanvas, x, y, cardW, cardH);

    // Subtle cut guides around card corners
    ctx.save();
    ctx.strokeStyle = "#9AA39A";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.strokeRect(x - 6, y - 6, cardW + 12, cardH + 12);
    ctx.restore();
  }

  return c;
}

export async function exportVoucherA4Sheets(
  cfg: VoucherConfig,
  logo: SegmentedLogo | null,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const allSerials = Array.from({ length: cfg.quantity }, (_, i) =>
    formatSerialCode(cfg.prefix, cfg.startNumber + i)
  );
  const pageCount = Math.ceil(allSerials.length / 6);

  if (pageCount === 1) {
    const sheet = await renderA4VoucherSheet(cfg, logo, allSerials);
    const blob = await new Promise<Blob | null>((resolve) => sheet.toBlob(resolve, "image/png"));
    onProgress?.(1, 1);
    if (blob) downloadBlobFile(blob, `voucher-a4-sheet-01.png`);
    return;
  }

  const zip = new JSZip();
  for (let p = 0; p < pageCount; p++) {
    const chunk = allSerials.slice(p * 6, (p + 1) * 6);
    const sheet = await renderA4VoucherSheet(cfg, logo, chunk);
    const blob = await new Promise<Blob | null>((resolve) => sheet.toBlob(resolve, "image/png"));
    if (blob) {
      zip.file(`voucher-A4-page-${String(p + 1).padStart(2, "0")}.png`, blob);
    }
    onProgress?.(p + 1, pageCount);
  }

  const csvRows = [
    "Ma_Voucher,Uu_Dai,Han_Su_Dung,Trang_Thai",
    ...allSerials.map((s) => `"${s}","${cfg.headline}","${cfg.expiryText}","Chua su dung"`),
  ].join("\n");
  zip.file("danh-sach-ma-voucher.csv", `\uFEFF${csvRows}`);

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `voucher-A4-${cfg.quantity}-phieu.zip`);
}

export async function exportIndividualVouchersZip(
  cfg: VoucherConfig,
  logo: SegmentedLogo | null,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  const serials: string[] = [];

  for (let i = 0; i < cfg.quantity; i++) {
    const serial = formatSerialCode(cfg.prefix, cfg.startNumber + i);
    serials.push(serial);
    const canvas = await renderVoucherCanvas(cfg, logo, serial, 1);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) {
      zip.file(`${serial}.png`, blob);
    }
    onProgress?.(i + 1, cfg.quantity);
  }

  const csvRows = [
    "Ma_Voucher,Uu_Dai,Han_Su_Dung,Trang_Thai",
    ...serials.map((s) => `"${s}","${cfg.headline}","${cfg.expiryText}","Chua su dung"`),
  ].join("\n");
  zip.file("danh-sach-ma-voucher.csv", `\uFEFF${csvRows}`);

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `vouchers-zalo-${cfg.quantity}-ma.zip`);
}
