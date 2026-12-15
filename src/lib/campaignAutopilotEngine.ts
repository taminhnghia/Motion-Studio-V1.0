import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";
import { downloadBlobFile } from "./logoImageLabEngine";

export type CampaignThemeId =
  | "grand-opening"
  | "flash-sale"
  | "new-launch"
  | "luxury-vip"
  | "coffee-warm";

export type CampaignAssetId =
  | "square-1x1"
  | "story-9x16"
  | "cover-16x9"
  | "voucher-qr"
  | "standee-a4"
  | "live-overlay"
  | "cup-sticker";

export interface CampaignThemeSpec {
  id: CampaignThemeId;
  label: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  highlight: string;
  dark: boolean;
}

export const CAMPAIGN_THEMES: CampaignThemeSpec[] = [
  {
    id: "grand-opening",
    label: "Khai Trương Rực Rỡ",
    bg: "#F8F5EE",
    surface: "#FFFFFF",
    ink: "#161B16",
    muted: "#5A625A",
    accent: "#0D4F09",
    highlight: "#E59A1A",
    dark: false,
  },
  {
    id: "flash-sale",
    label: "Flash Sale Đỏ Vàng",
    bg: "#FFF5F2",
    surface: "#FFFFFF",
    ink: "#241313",
    muted: "#704E4E",
    accent: "#C92A2A",
    highlight: "#FFD43B",
    dark: false,
  },
  {
    id: "new-launch",
    label: "Ra Mắt Món / SP Mới",
    bg: "#F4F7F4",
    surface: "#FFFFFF",
    ink: "#141A16",
    muted: "#57655B",
    accent: "#1B6B4F",
    highlight: "#F2A65A",
    dark: false,
  },
  {
    id: "luxury-vip",
    label: "Đen Vàng Sang Trọng",
    bg: "#141714",
    surface: "#1E231E",
    ink: "#F7F4EC",
    muted: "#ABA79B",
    accent: "#D9A441",
    highlight: "#F5D06B",
    dark: true,
  },
  {
    id: "coffee-warm",
    label: "Cà Phê / Bakery Mộc",
    bg: "#F9F3EA",
    surface: "#FFFDF9",
    ink: "#261B14",
    muted: "#6F5B4B",
    accent: "#7C4726",
    highlight: "#D98A3C",
    dark: false,
  },
];

export interface CampaignAutopilotConfig {
  theme: CampaignThemeId;
  brandName: string;
  kicker: string;
  headline: string;
  offerBadge: string;
  priceNow: string;
  priceOld: string;
  promoCode: string;
  dateRange: string;
  hotline: string;
  address: string;
  qrUrl: string;
}

export interface CampaignAssetMeta {
  id: CampaignAssetId;
  label: string;
  sizeLabel: string;
  fileName: string;
}

export const CAMPAIGN_ASSETS: CampaignAssetMeta[] = [
  { id: "square-1x1", label: "Ảnh Vuông FB / Shopee", sizeLabel: "1080×1080", fileName: "01-anh-vuong-shopee-fb-1x1.png" },
  { id: "story-9x16", label: "Story / TikTok Cover", sizeLabel: "1080×1920", fileName: "02-story-tiktok-reels-9x16.png" },
  { id: "cover-16x9", label: "Ảnh Bìa Fanpage / TV", sizeLabel: "1640×924", fileName: "03-anh-bia-fanpage-16x9.png" },
  { id: "voucher-qr", label: "Voucher Giảm Giá QR", sizeLabel: "1200×620", fileName: "04-voucher-giam-gia-qr.png" },
  { id: "standee-a4", label: "Standee Để Bàn A4", sizeLabel: "1240×1754", fileName: "05-standee-de-ban-a4.png" },
  { id: "live-overlay", label: "Khung Live 9:16 Trong Suốt", sizeLabel: "1080×1920", fileName: "06-khung-livestream-9x16.png" },
  { id: "cup-sticker", label: "Tem Tròn Dán Ly / Hộp", sizeLabel: "720×720", fileName: "07-tem-tron-dan-ly-hop.png" },
];

export const CAMPAIGN_STARTER_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<CampaignAutopilotConfig>;
}> = [
  {
    id: "opening",
    label: "Khai Trương Quán",
    patch: {
      theme: "grand-opening",
      kicker: "TUẦN LỄ KHAI TRƯƠNG · ƯU ĐÃI ĐẶC BIỆT",
      headline: "MUA 1 TẶNG 1 TOÀN MENU",
      offerBadge: "GIẢM 30%",
      priceNow: "CHỈ 29.000đ",
      priceOld: "42.000đ",
      promoCode: "KHAITRUONG30",
      dateRange: "Áp dụng 15/12 – 22/12 · Tại quán & Giao hàng",
    },
  },
  {
    id: "flash",
    label: "Flash Sale Shopee/FB",
    patch: {
      theme: "flash-sale",
      kicker: "SIÊU SALE GIỜ VÀNG · SỐ LƯỢNG CÓ HẠN",
      headline: "XẢ KHO ĐỒNG GIÁ HÔM NAY",
      offerBadge: "SALE -45%",
      priceNow: "149.000đ",
      priceOld: "269.000đ",
      promoCode: "SALE45K",
      dateRange: "Chỉ duy nhất hôm nay · Freeship đơn từ 299K",
    },
  },
  {
    id: "new-drink",
    label: "Ra Mắt Món Mới",
    patch: {
      theme: "coffee-warm",
      kicker: "BỘ SƯU TẬP MỚI · SIGNATURE WINTER",
      headline: "CÀ PHÊ MUỐI KEM PHÔ MAI",
      offerBadge: "MÓN MỚI",
      priceNow: "39.000đ",
      priceOld: "49.000đ",
      promoCode: "MONMOI10K",
      dateRange: "Tặng kèm bánh cookie cho 50 đơn đầu tiên mỗi ngày",
    },
  },
  {
    id: "vip-spa",
    label: "Ưu Đãi Spa / Nail VIP",
    patch: {
      theme: "luxury-vip",
      kicker: "ĐẶC QUYỀN KHÁCH HÀNG MỚI",
      headline: "COMBO THƯ GIÃN TOÀN DIỆN",
      offerBadge: "TẶNG 200K",
      priceNow: "299.000đ",
      priceOld: "499.000đ",
      promoCode: "VIPRELAX",
      dateRange: "Đặt lịch trước qua Zalo · Không phát sinh phụ phí",
    },
  },
];

export function createSampleCampaignHeroCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 720;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const bg = ctx.createRadialGradient(360, 320, 40, 360, 360, 420);
  bg.addColorStop(0, "#FAF4EA");
  bg.addColorStop(1, "#DFD2BF");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 720, 720);

  // Pedestal shadow
  ctx.fillStyle = "rgba(40,26,14,0.22)";
  ctx.beginPath();
  ctx.ellipse(360, 560, 170, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // Signature Drink / Product Glass
  const drink = ctx.createLinearGradient(250, 210, 470, 540);
  drink.addColorStop(0, "#F7E9D7");
  drink.addColorStop(0.35, "#C78E54");
  drink.addColorStop(0.75, "#6E3F1E");
  drink.addColorStop(1, "#3B2010");
  ctx.fillStyle = drink;
  ctx.beginPath();
  ctx.moveTo(246, 224);
  ctx.lineTo(474, 224);
  ctx.lineTo(438, 544);
  ctx.quadraticCurveTo(360, 566, 282, 544);
  ctx.closePath();
  ctx.fill();

  // Thick cream cap
  ctx.fillStyle = "#FFFDF8";
  ctx.beginPath();
  ctx.ellipse(360, 226, 114, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#F4E5CE";
  ctx.beginPath();
  ctx.roundRect(248, 226, 224, 52, [0, 0, 24, 24]);
  ctx.fill();

  // Specular vertical shine
  ctx.fillStyle = "rgba(255,255,255,0.24)";
  ctx.beginPath();
  ctx.roundRect(274, 250, 24, 270, 12);
  ctx.fill();

  // Coffee beans accent at base
  ctx.fillStyle = "#3D2212";
  ctx.beginPath();
  ctx.ellipse(230, 548, 24, 15, -0.35, 0, Math.PI * 2);
  ctx.ellipse(498, 542, 22, 14, 0.45, 0, Math.PI * 2);
  ctx.ellipse(466, 564, 18, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 20
) {
  const iw = img instanceof HTMLImageElement ? img.naturalWidth || img.width : img.width;
  const ih = img instanceof HTMLImageElement ? img.naturalHeight || img.height : img.height;
  const scale = Math.max(w / Math.max(1, iw), h / Math.max(1, ih));
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

function drawBrandLockup(
  ctx: CanvasRenderingContext2D,
  logo: SegmentedLogo | null,
  brandName: string,
  x: number,
  y: number,
  size: number,
  ink: string,
  darkBg: boolean
) {
  let tx = x;
  if (logo) {
    const src = darkBg
      ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF")
      : logo.fullCanvas;
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(size / Math.max(1, bw), size / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(src, bx, by, bw, bh, x, y, dw, dh);
    tx += dw + Math.round(size * 0.25);
  }
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${Math.round(size * 0.44)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((brandName || "ROAR COFFEE").toUpperCase().slice(0, 24), tx, y + size / 2);
}

function drawFittedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.trim().split(/\s+/);
  let line = "";
  let curY = y;
  let count = 0;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      count++;
      line = word;
      if (count >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

export async function renderCampaignAsset(
  assetId: CampaignAssetId,
  cfg: CampaignAutopilotConfig,
  heroPhoto: HTMLImageElement | HTMLCanvasElement,
  logo: SegmentedLogo | null,
  highRes = false
): Promise<HTMLCanvasElement> {
  const theme = CAMPAIGN_THEMES.find((t) => t.id === cfg.theme) ?? CAMPAIGN_THEMES[0];
  const dims: Record<CampaignAssetId, [number, number]> = {
    "square-1x1": highRes ? [1080, 1080] : [540, 540],
    "story-9x16": highRes ? [1080, 1920] : [405, 720],
    "cover-16x9": highRes ? [1640, 924] : [640, 360],
    "voucher-qr": highRes ? [1200, 620] : [600, 310],
    "standee-a4": highRes ? [1240, 1754] : [496, 702],
    "live-overlay": highRes ? [1080, 1920] : [405, 720],
    "cup-sticker": highRes ? [720, 720] : [420, 420],
  };

  const [w, h] = dims[assetId];
  const baseW =
    assetId === "cover-16x9"
      ? 1640
      : assetId === "voucher-qr"
      ? 1200
      : assetId === "standee-a4"
      ? 1240
      : assetId === "cup-sticker"
      ? 720
      : 1080;
  const s = w / baseW;

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const qrCanvas = cfg.qrUrl.trim()
    ? await ensureQrReady(cfg.qrUrl.trim(), "#141714", "#FFFFFF")
    : null;

  ctx.save();
  ctx.scale(s, s);
  const vw = w / s;
  const vh = h / s;

  /* -------------------- 1. SQUARE 1:1 PROMO POST -------------------- */
  if (assetId === "square-1x1") {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, vw, vh);

    // Subtle right accent block
    ctx.fillStyle = theme.accent;
    ctx.fillRect(vw - 26, 0, 26, vh);

    drawBrandLockup(ctx, logo, cfg.brandName, 54, 44, 58, theme.ink, theme.dark);

    // Offer Badge top-right
    ctx.fillStyle = theme.highlight;
    ctx.beginPath();
    ctx.roundRect(vw - 270, 44, 200, 56, 14);
    ctx.fill();
    ctx.fillStyle = "#141714";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 26px "Outfit", sans-serif';
    ctx.fillText((cfg.offerBadge || "SALE 30%").slice(0, 12), vw - 170, 72);

    // Kicker + Headline
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = theme.accent;
    ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.kicker || "").slice(0, 48), 54, 126);

    ctx.fillStyle = theme.ink;
    ctx.font = '800 58px "Outfit", "Plus Jakarta Sans", sans-serif';
    drawFittedLines(ctx, cfg.headline || "MUA 1 TẶNG 1", 54, 162, 920, 66, 2);

    // Split Hero Photo + Price Card
    drawCoverImage(ctx, heroPhoto, 54, 326, 560, 560, 28);

    // Right Price & QR Stack
    const rx = 648;
    const rw = 358;
    ctx.fillStyle = theme.surface;
    ctx.beginPath();
    ctx.roundRect(rx, 326, rw, 560, 24);
    ctx.fill();
    ctx.strokeStyle = theme.dark ? "#323A32" : "#DCE1DA";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = theme.muted;
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("GIÁ ƯU ĐÃI HÔM NAY", rx + 28, 360);

    ctx.fillStyle = theme.accent;
    ctx.font = '800 46px "JetBrains Mono", monospace';
    ctx.fillText((cfg.priceNow || "39.000đ").slice(0, 14), rx + 28, 394);

    if (cfg.priceOld.trim()) {
      ctx.fillStyle = theme.muted;
      ctx.font = '600 24px "JetBrains Mono", monospace';
      const oldW = ctx.measureText(cfg.priceOld).width;
      ctx.fillText(cfg.priceOld, rx + 28, 456);
      ctx.fillRect(rx + 26, 470, oldW + 4, 2.5);
    }

    // Promo code box
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(rx + 28, 514, rw - 56, 76, 14);
    ctx.fill();
    ctx.fillStyle = theme.dark ? "#141714" : "#FFFFFF";
    ctx.textAlign = "center";
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("MÃ ƯU ĐÃI", rx + rw / 2, 526);
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.fillText((cfg.promoCode || "UUDAI").toUpperCase().slice(0, 14), rx + rw / 2, 550);

    if (qrCanvas) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(rx + rw / 2 - 96, 622, 192, 192, 14);
      ctx.fill();
      ctx.drawImage(qrCanvas, rx + rw / 2 - 84, 634, 168, 168);
      ctx.fillStyle = theme.muted;
      ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("QUÉT ĐẶT NGAY", rx + rw / 2, 830);
    }

    // Bottom Strip
    ctx.textAlign = "left";
    ctx.fillStyle = theme.ink;
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.dateRange || "").slice(0, 62), 54, 932);
    ctx.fillStyle = theme.muted;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(`HOTLINE: ${cfg.hotline} · ${cfg.address}`.slice(0, 68), 54, 974);
  }

  /* -------------------- 2. STORY / TIKTOK 9:16 -------------------- */
  else if (assetId === "story-9x16") {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, vw, 28);

    drawBrandLockup(ctx, logo, cfg.brandName, 64, 88, 68, theme.ink, theme.dark);

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = theme.accent;
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.kicker || "").slice(0, 42), 64, 196);

    ctx.fillStyle = theme.ink;
    ctx.font = '800 78px "Outfit", "Plus Jakarta Sans", sans-serif';
    drawFittedLines(ctx, cfg.headline || "MUA 1 TẶNG 1", 64, 240, 952, 88, 2);

    // Big Hero Photo
    drawCoverImage(ctx, heroPhoto, 64, 466, 952, 840, 36);

    // Floating Offer Sticker over photo corner
    ctx.fillStyle = theme.highlight;
    ctx.beginPath();
    ctx.arc(918, 536, 98, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#141714";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.fillText((cfg.offerBadge || "SALE").slice(0, 10), 918, 536);

    // Price & Code Card below photo
    ctx.fillStyle = theme.surface;
    ctx.beginPath();
    ctx.roundRect(64, 1344, 952, 370, 30);
    ctx.fill();
    ctx.strokeStyle = theme.dark ? "#323A32" : "#DCE1DA";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = theme.muted;
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("GIÁ ƯU ĐÃI CHỈ CÒN", 104, 1390);
    ctx.fillStyle = theme.accent;
    ctx.font = '800 72px "JetBrains Mono", monospace';
    ctx.fillText((cfg.priceNow || "39.000đ").slice(0, 14), 104, 1430);

    ctx.fillStyle = theme.ink;
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`MÃ GIẢM: ${(cfg.promoCode || "UUDAI").toUpperCase()}`, 104, 1546);
    ctx.fillStyle = theme.muted;
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.dateRange || "").slice(0, 46), 104, 1600);
    ctx.fillText(`ZALO / HOTLINE: ${cfg.hotline}`, 104, 1644);

    if (qrCanvas) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(752, 1408, 224, 224, 18);
      ctx.fill();
      ctx.drawImage(qrCanvas, 766, 1422, 196, 196);
    }

    // Bottom CTA bar
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(64, 1756, 952, 96, 22);
    ctx.fill();
    ctx.fillStyle = theme.dark ? "#141714" : "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("NHẮN TIN ĐẶT NGAY · GIAO HỎA TỐC", vw / 2, 1804);
  }

  /* -------------------- 3. FANPAGE COVER / TV BANNER 16:9 -------------------- */
  else if (assetId === "cover-16x9") {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, vw, vh);

    // Right split hero photo
    drawCoverImage(ctx, heroPhoto, 930, 64, 646, 796, 32);

    drawBrandLockup(ctx, logo, cfg.brandName, 76, 68, 66, theme.ink, theme.dark);

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = theme.accent;
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.kicker || "").slice(0, 48), 76, 178);

    ctx.fillStyle = theme.ink;
    ctx.font = '800 76px "Outfit", "Plus Jakarta Sans", sans-serif';
    drawFittedLines(ctx, cfg.headline || "MUA 1 TẶNG 1", 76, 224, 800, 86, 2);

    // Price pill strip
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(76, 444, 480, 126, 22);
    ctx.fill();
    ctx.fillStyle = theme.dark ? "#141714" : "#FFFFFF";
    ctx.font = '800 58px "JetBrains Mono", monospace';
    ctx.fillText((cfg.priceNow || "39.000đ").slice(0, 14), 108, 462);
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`MÃ: ${(cfg.promoCode || "UUDAI").toUpperCase()} · ${cfg.offerBadge}`, 108, 530);

    if (qrCanvas) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(592, 434, 156, 156, 16);
      ctx.fill();
      ctx.drawImage(qrCanvas, 604, 446, 132, 132);
    }

    ctx.fillStyle = theme.ink;
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.dateRange || "").slice(0, 56), 76, 648);
    ctx.fillStyle = theme.muted;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(`HOTLINE: ${cfg.hotline}`, 76, 700);
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.address || "").slice(0, 58), 76, 748);
  }

  /* -------------------- 4. VOUCHER COUPON QR -------------------- */
  else if (assetId === "voucher-qr") {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, vw, vh);

    // Left colored ticket stub
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, 0, 800, vh);

    drawBrandLockup(
      ctx,
      logo,
      cfg.brandName,
      54,
      46,
      58,
      theme.dark ? "#141714" : "#FFFFFF",
      !theme.dark
    );

    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = theme.highlight;
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("PHIẾU QUÀ TẶNG / E-VOUCHER", 54, 144);

    ctx.fillStyle = theme.dark ? "#141714" : "#FFFFFF";
    ctx.font = '800 84px "Outfit", sans-serif';
    ctx.fillText((cfg.offerBadge || "GIẢM 30%").slice(0, 14), 54, 186);

    ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.headline || "").slice(0, 34), 54, 300);

    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.dateRange || "").slice(0, 52), 54, 378);

    // Code strip
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.roundRect(54, 466, 420, 84, 14);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '800 38px "JetBrains Mono", monospace';
    ctx.fillText((cfg.promoCode || "UUDAI").toUpperCase().slice(0, 16), 82, 486);

    // Tear perforation line
    ctx.strokeStyle = theme.dark ? "#323A32" : "#CBD2CA";
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(800, 20);
    ctx.lineTo(800, vh - 20);
    ctx.stroke();
    ctx.setLineDash([]);

    // Right QR stub
    if (qrCanvas) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(872, 92, 256, 256, 18);
      ctx.fill();
      ctx.drawImage(qrCanvas, 890, 110, 220, 220);
    }
    ctx.textAlign = "center";
    ctx.fillStyle = theme.ink;
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("QUÉT ĐỂ ÁP DỤNG", 1000, 388);
    ctx.fillStyle = theme.muted;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText((cfg.hotline || "").slice(0, 18), 1000, 444);
    ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Đưa mã này tại quầy", 1000, 496);
  }

  /* -------------------- 5. TABLETOP STANDEE A4 -------------------- */
  else if (assetId === "standee-a4") {
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, vw, vh);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 14;
    ctx.strokeRect(24, 24, vw - 48, vh - 48);

    drawBrandLockup(ctx, logo, cfg.brandName, 74, 72, 74, theme.ink, theme.dark);

    ctx.fillStyle = theme.highlight;
    ctx.beginPath();
    ctx.roundRect(vw - 320, 76, 246, 68, 16);
    ctx.fill();
    ctx.fillStyle = "#141714";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.fillText((cfg.offerBadge || "SALE").slice(0, 12), vw - 197, 110);

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = theme.accent;
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.kicker || "").slice(0, 46), vw / 2, 198);

    ctx.fillStyle = theme.ink;
    ctx.font = '800 76px "Outfit", sans-serif';
    drawFittedLines(ctx, cfg.headline || "MUA 1 TẶNG 1", vw / 2, 244, 1080, 86, 2);

    drawCoverImage(ctx, heroPhoto, 110, 456, 1020, 740, 32);

    // Bottom price + QR standee footer
    ctx.fillStyle = theme.surface;
    ctx.beginPath();
    ctx.roundRect(74, 1244, vw - 148, 390, 26);
    ctx.fill();
    ctx.strokeStyle = theme.dark ? "#323A32" : "#DCE1DA";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = theme.muted;
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("ƯU ĐÃI NGAY TẠI QUẦY", 120, 1292);
    ctx.fillStyle = theme.accent;
    ctx.font = '800 74px "JetBrains Mono", monospace';
    ctx.fillText((cfg.priceNow || "39.000đ").slice(0, 14), 120, 1336);
    ctx.fillStyle = theme.ink;
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`MÃ QUÀ: ${(cfg.promoCode || "UUDAI").toUpperCase()}`, 120, 1446);
    ctx.fillStyle = theme.muted;
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.dateRange || "").slice(0, 48), 120, 1500);
    ctx.fillText(`HOTLINE: ${cfg.hotline}`, 120, 1546);

    if (qrCanvas) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(856, 1304, 256, 256, 16);
      ctx.fill();
      ctx.drawImage(qrCanvas, 874, 1322, 220, 220);
    }
  }

  /* -------------------- 6. TRANSPARENT LIVE OVERLAY 9:16 -------------------- */
  else if (assetId === "live-overlay") {
    // Center stays genuinely transparent for OBS/TikTok Live!
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, vw - 18, vh - 18);

    // Top bar
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(34, 148, vw - 68, 134, 26);
    ctx.fill();
    drawBrandLockup(
      ctx,
      logo,
      cfg.brandName,
      64,
      174,
      78,
      theme.dark ? "#141714" : "#FFFFFF",
      !theme.dark
    );

    // Right deal badge
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(vw - 336, 308, 302, 166, 24);
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = theme.accent;
    ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.offerBadge || "DEAL LIVE").slice(0, 12), vw - 185, 348);
    ctx.fillStyle = "#141714";
    ctx.font = '800 44px "JetBrains Mono", monospace';
    ctx.fillText((cfg.priceNow || "149K").slice(0, 11), vw - 185, 404);
    ctx.fillStyle = "#555";
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`MÃ: ${(cfg.promoCode || "A01").slice(0, 12)}`, vw - 185, 448);

    // Bottom pinned ticker
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(34, vh - 152, vw - 68, 112, 24);
    ctx.fill();
    ctx.fillStyle = theme.dark ? "#141714" : "#FFFFFF";
    ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `${cfg.headline} · ZALO: ${cfg.hotline}`.slice(0, 52),
      vw / 2,
      vh - 96
    );
  }

  /* -------------------- 7. DIE-CUT PROMO CUP STICKER -------------------- */
  else if (assetId === "cup-sticker") {
    ctx.save();
    ctx.beginPath();
    ctx.arc(360, 360, 344, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, 720, 720);

    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(360, 360, 326, 0, Math.PI * 2);
    ctx.stroke();

    if (logo) {
      const src = theme.dark
        ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF")
        : logo.fullCanvas;
      const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
      const fit = Math.min(180 / Math.max(1, bw), 130 / Math.max(1, bh));
      const dw = bw * fit;
      const dh = bh * fit;
      ctx.drawImage(src, bx, by, bw, bh, 360 - dw / 2, 86, dw, dh);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = theme.accent;
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase().slice(0, 20), 360, 238);

    ctx.fillStyle = theme.highlight;
    ctx.beginPath();
    ctx.roundRect(140, 294, 440, 88, 20);
    ctx.fill();
    ctx.fillStyle = "#141714";
    ctx.textBaseline = "middle";
    ctx.font = '800 44px "Outfit", sans-serif';
    ctx.fillText((cfg.offerBadge || "GIẢM 30%").slice(0, 14), 360, 338);

    ctx.fillStyle = theme.ink;
    ctx.font = '800 30px "JetBrains Mono", monospace';
    ctx.fillText((cfg.priceNow || "39.000đ").slice(0, 16), 360, 434);

    ctx.fillStyle = theme.muted;
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`MÃ: ${(cfg.promoCode || "UUDAI").toUpperCase()}`, 360, 494);
    ctx.fillText((cfg.hotline || "0909 888 666").slice(0, 20), 360, 544);

    ctx.restore();
  }

  ctx.restore();
  return c;
}

export function generateCampaignCopyText(cfg: CampaignAutopilotConfig): string {
  return `=== MẪU BÀI ĐĂNG FACEBOOK / FANPAGE ===
🔥 [${cfg.offerBadge}] ${cfg.headline} — TẠI ${cfg.brandName.toUpperCase()}! 🔥

✨ ${cfg.kicker}
💥 Giá ưu đãi chỉ còn: ${cfg.priceNow}${cfg.priceOld ? ` (Giá gốc ${cfg.priceOld})` : ""}
🎁 Nhập / Đọc mã: ${cfg.promoCode.toUpperCase()}
⏰ ${cfg.dateRange}

👉 Inbox trực tiếp Fanpage hoặc nhắn Zalo ${cfg.hotline} để giữ suất ưu đãi ngay hôm nay!
📍 Địa chỉ: ${cfg.address}
${cfg.qrUrl ? `🔗 Đặt nhanh: ${cfg.qrUrl}` : ""}

--------------------------------------------------
=== MẪU CAPTION TIKTOK / REELS ===
${cfg.offerBadge} ${cfg.headline} chỉ ${cfg.priceNow}! Chốt ngay mã ${cfg.promoCode.toUpperCase()} tại ${cfg.brandName} 🔥 #${cfg.brandName.replace(/\s+/g, "")} #UuDaiHomNay #DealHot

--------------------------------------------------
=== TIN NHẮN CHĂM SÓC KHÁCH ZALO OA ===
Chào bạn, ${cfg.brandName} gửi tặng bạn ưu đãi ${cfg.offerBadge} (${cfg.headline}) chỉ còn ${cfg.priceNow}. Dùng mã ${cfg.promoCode.toUpperCase()} trước khi hết hạn (${cfg.dateRange}). Hotline hỗ trợ: ${cfg.hotline}.
`;
}

export async function exportCompleteCampaignZip(
  cfg: CampaignAutopilotConfig,
  heroPhoto: HTMLImageElement | HTMLCanvasElement,
  logo: SegmentedLogo | null,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  const total = CAMPAIGN_ASSETS.length + 1;

  for (let i = 0; i < CAMPAIGN_ASSETS.length; i++) {
    const asset = CAMPAIGN_ASSETS[i];
    const canvas = await renderCampaignAsset(asset.id, cfg, heroPhoto, logo, true);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (blob) zip.file(asset.fileName, blob);
    onProgress?.(i + 1, total);
  }

  zip.file("08-caption-ban-hang-fb-tiktok-zalo.txt", generateCampaignCopyText(cfg));
  onProgress?.(total, total);

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(
    zipBlob,
    `chien-dich-8-an-pham-${cfg.promoCode.toLowerCase().replace(/[^a-z0-9]/g, "") || "shop"}.zip`
  );
}
