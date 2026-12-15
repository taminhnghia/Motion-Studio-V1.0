import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";
import { downloadBlobFile } from "./logoImageLabEngine";
import { buildMultiPagePdfBlob, type PdfPhotoItem } from "./pdfExifPosterEngine";

/* ============================================================================
 * 1. NHÀ MÁY HÀNG LOẠT TỪ EXCEL / CSV (BULK DATA-TO-DESIGN FACTORY)
 * ============================================================================ */

export type BulkTemplateId = "shelf-price-tag" | "promo-card" | "vip-invite";

export interface BulkRowItem {
  col1: string; // Product Name or Guest Name
  col2: string; // Sale Price or Voucher Value
  col3: string; // Old Price or Code
  col4: string; // SKU or Note
  col5: string; // Badge tag (HOT / MỚI / VIP)
}

export interface BulkFactoryConfig {
  template: BulkTemplateId;
  brandName: string;
  accentColor: string;
  hotline: string;
  rawTableText: string; // Supports Tab-separated paste from Excel OR "|" separated
}

export const BULK_STARTER_DATA: Record<BulkTemplateId, string> = {
  "shelf-price-tag": `Cà Phê Hạt Arabica 500g | 185.000đ | 220.000đ | SKU-CF01 | BÁN CHẠY
Trà Ô Long Nướng Hộp 250g | 145.000đ | 175.000đ | SKU-TR02 | GIẢM 17%
Matcha Uji Nhật Bản 100g | 210.000đ | 250.000đ | SKU-MT03 | NHẬP KHẨU
Siro Đường Đen Hàn Quốc | 95.000đ | 115.000đ | SKU-SR04 | MỚI
Ly Giữ Nhiệt Inox 500ml | 229.000đ | 289.000đ | SKU-LY05 | HOT
Túi Tote Canvas Roar | 129.000đ | 169.000đ | SKU-TT06 | COMBO`,
  "promo-card": `Cà Phê Muối Kem Phô Mai | 39.000đ | 49.000đ | Tặng topping | BEST SELLER
Trà Đào Cam Sả Size L | 42.000đ | 48.000đ | Đào giòn tươi | HOT
Matcha Latte Yến Mạch | 49.000đ | 55.000đ | Ít đường béo | MỚI
Combo Sáng Cà Phê + Bánh | 59.000đ | 75.000đ | 7:00 – 10:30 | TIẾT KIỆM`,
  "vip-invite": `Anh Nguyễn Minh Tuấn | TẶNG 200.000Đ | VIP-TUAN200 | Hạn dùng 30/12 | KHÁCH VIP
Chị Trần Ngọc Lan | TẶNG 200.000Đ | VIP-LAN200 | Hạn dùng 30/12 | KHÁCH VIP
Chị Phạm Thu Hà | TẶNG 150.000Đ | VIP-HA150 | Hạn dùng 30/12 | THÂN THIẾT
Anh Lê Hoàng Nam | TẶNG 150.000Đ | VIP-NAM150 | Hạn dùng 30/12 | THÂN THIẾT`,
};

export function parseBulkTableRows(raw: string): BulkRowItem[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 100)
    .map((line) => {
      const parts = line.includes("\t")
        ? line.split("\t").map((p) => p.trim())
        : line.split("|").map((p) => p.trim());
      return {
        col1: parts[0] || "",
        col2: parts[1] || "",
        col3: parts[2] || "",
        col4: parts[3] || "",
        col5: parts[4] || "",
      };
    })
    .filter((r) => Boolean(r.col1));
}

export function renderBulkSingleCard(
  row: BulkRowItem,
  cfg: BulkFactoryConfig,
  logo: SegmentedLogo | null
): HTMLCanvasElement {
  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";
  const c = document.createElement("canvas");

  if (cfg.template === "shelf-price-tag") {
    c.width = 960;
    c.height = 560;
    const ctx = c.getContext("2d");
    if (!ctx) return c;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 960, 560);

    // Crisp outer shelf border
    ctx.strokeStyle = "#141714";
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 932, 532);

    // Top brand header bar
    ctx.fillStyle = accent;
    ctx.fillRect(14, 14, 932, 92);

    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.fillText((cfg.brandName || "ROAR SHOP").toUpperCase().slice(0, 26), 44, 60);

    if (row.col5) {
      ctx.fillStyle = "#FFD43B";
      ctx.beginPath();
      ctx.roundRect(700, 32, 220, 56, 12);
      ctx.fill();
      ctx.fillStyle = "#141714";
      ctx.textAlign = "center";
      ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(row.col5.toUpperCase().slice(0, 12), 810, 60);
    }

    // Product Title
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#141714";
    ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.col1.slice(0, 34), 44, 138);

    // Giant Sale Price
    ctx.fillStyle = accent;
    ctx.font = '800 106px "JetBrains Mono", monospace';
    ctx.fillText((row.col2 || "0đ").slice(0, 14), 44, 214);

    // Old Price strikethrough
    if (row.col3) {
      ctx.fillStyle = "#778077";
      ctx.font = '700 40px "JetBrains Mono", monospace';
      const oldW = ctx.measureText(row.col3).width;
      ctx.fillText(row.col3, 44, 348);
      ctx.fillRect(42, 368, oldW + 6, 4);
    }

    // Bottom SKU & Hotline strip
    ctx.fillStyle = "#F4F6F3";
    ctx.fillRect(20, 448, 920, 92);
    ctx.fillStyle = "#3A423A";
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.textBaseline = "middle";
    ctx.fillText(`MÃ: ${(row.col4 || "SP-001").toUpperCase()}`, 44, 494);
    ctx.textAlign = "right";
    ctx.fillText(cfg.hotline || "0909 888 666", 916, 494);
    return c;
  }

  if (cfg.template === "vip-invite") {
    c.width = 1120;
    c.height = 680;
    const ctx = c.getContext("2d");
    if (!ctx) return c;

    ctx.fillStyle = "#151815";
    ctx.fillRect(0, 0, 1120, 680);

    // Gold luxury inner double frame
    ctx.strokeStyle = "#D9A441";
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 1064, 624);
    ctx.strokeStyle = "rgba(217,164,65,0.35)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, 1036, 596);

    // Logo top center
    let ty = 74;
    if (logo) {
      const whiteLogo = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF");
      const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
      const fit = Math.min(120 / Math.max(1, bw), 84 / Math.max(1, bh));
      const dw = bw * fit;
      const dh = bh * fit;
      ctx.drawImage(whiteLogo, bx, by, bw, bh, 560 - dw / 2, ty, dw, dh);
      ty += dh + 18;
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#D9A441";
    ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `THƯ MỜI & QUÀ TẶNG ĐẶC QUYỀN · ${(cfg.brandName || "ROAR SHOP").toUpperCase()}`,
      560,
      ty
    );
    ty += 44;

    ctx.fillStyle = "#A9B2A9";
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Trân trọng kính gửi Quý khách hàng", 560, ty);
    ty += 38;

    ctx.fillStyle = "#FFFFFF";
    ctx.font = '800 54px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.col1.slice(0, 30), 560, ty);
    ty += 82;

    // Gold Gift Banner
    ctx.fillStyle = "#D9A441";
    ctx.beginPath();
    ctx.roundRect(220, ty, 680, 96, 18);
    ctx.fill();
    ctx.fillStyle = "#141714";
    ctx.textBaseline = "middle";
    ctx.font = '800 44px "Outfit", sans-serif';
    ctx.fillText((row.col2 || "ƯU ĐÃI VIP").slice(0, 24), 560, ty + 48);
    ty += 126;

    ctx.textBaseline = "top";
    ctx.fillStyle = "#E8ECE8";
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(`MÃ QUÀ RIÊNG: ${(row.col3 || "VIP").toUpperCase()}`, 560, ty);
    ty += 44;

    ctx.fillStyle = "#9BA59B";
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${row.col4 || "Áp dụng tại cửa hàng & giao tận nơi"} · ${cfg.hotline}`, 560, ty);

    return c;
  }

  // Promo Square Card (1080x1080)
  c.width = 1080;
  c.height = 1080;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.fillStyle = "#FAF8F3";
  ctx.fillRect(0, 0, 1080, 1080);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 1080, 150);

  let hx = 56;
  if (logo) {
    const whiteLogo = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF");
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(88 / Math.max(1, bw), 88 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(whiteLogo, bx, by, bw, bh, hx, (150 - dh) / 2, dw, dh);
    hx += dw + 20;
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 36px "Outfit", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR SHOP").toUpperCase().slice(0, 22), hx, 75);

  if (row.col5) {
    ctx.fillStyle = "#FFD43B";
    ctx.beginPath();
    ctx.roundRect(780, 44, 244, 62, 14);
    ctx.fill();
    ctx.fillStyle = "#141714";
    ctx.textAlign = "center";
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.col5.toUpperCase().slice(0, 14), 902, 75);
  }

  // Center typographic spotlight card
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(64, 210, 952, 680, 32);
  ctx.fill();
  ctx.strokeStyle = "#E1DED5";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#141714";
  ctx.font = '800 64px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(row.col1.slice(0, 26), 540, 300);

  if (row.col4) {
    ctx.fillStyle = "#5F675F";
    ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.col4.slice(0, 40), 540, 402);
  }

  // Price Box
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(220, 492, 640, 176, 26);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.font = '800 84px "JetBrains Mono", monospace';
  ctx.fillText((row.col2 || "39.000đ").slice(0, 14), 540, 580);

  if (row.col3) {
    ctx.fillStyle = "#7D857D";
    ctx.font = '700 38px "JetBrains Mono", monospace';
    const ow = ctx.measureText(row.col3).width;
    ctx.fillText(`Giá gốc: ${row.col3}`, 540, 742);
    ctx.fillRect(540 + 44, 740, ow + 6, 3);
  }

  ctx.fillStyle = "#3A423A";
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Đặt hàng ngay · Hotline / Zalo: ${cfg.hotline || "0909 888 666"}`, 540, 968);

  return c;
}

export async function exportBulkCardsZip(
  rows: BulkRowItem[],
  cfg: BulkFactoryConfig,
  logo: SegmentedLogo | null,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  for (let i = 0; i < rows.length; i++) {
    const canvas = renderBulkSingleCard(rows[i], cfg, logo);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (blob) {
      const slug = rows[i].col1
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 26);
      zip.file(`${String(i + 1).padStart(2, "0")}-${slug || "item"}.png`, blob);
    }
    onProgress?.(i + 1, rows.length);
  }
  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `hang-loat-${cfg.template}-${rows.length}file.zip`);
}

/** Auto-impose generated bulk cards onto A4 300 DPI multi-page PDF sheets */
export async function exportBulkCardsA4Pdf(
  rows: BulkRowItem[],
  cfg: BulkFactoryConfig,
  logo: SegmentedLogo | null
): Promise<void> {
  const cols = cfg.template === "promo-card" ? 2 : 2;
  const rowsPerSheet = cfg.template === "shelf-price-tag" ? 4 : cfg.template === "vip-invite" ? 3 : 2;
  const perSheet = cols * rowsPerSheet;
  const sheetCanvases: HTMLCanvasElement[] = [];

  for (let start = 0; start < rows.length; start += perSheet) {
    const chunk = rows.slice(start, start + perSheet);
    const a4 = document.createElement("canvas");
    a4.width = 1654;
    a4.height = 2339;
    const ctx = a4.getContext("2d");
    if (!ctx) continue;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, a4.width, a4.height);

    const mx = 68;
    const my = 76;
    const gap = 26;
    const cw = (a4.width - mx * 2 - gap * (cols - 1)) / cols;
    const ch = (a4.height - my * 2 - gap * (rowsPerSheet - 1)) / rowsPerSheet;

    chunk.forEach((row, idx) => {
      const card = renderBulkSingleCard(row, cfg, logo);
      const col = idx % cols;
      const rIdx = Math.floor(idx / cols);
      const scale = Math.min(cw / card.width, ch / card.height);
      const dw = card.width * scale;
      const dh = card.height * scale;
      const dx = mx + col * (cw + gap) + (cw - dw) / 2;
      const dy = my + rIdx * (ch + gap) + (ch - dh) / 2;
      ctx.drawImage(card, dx, dy, dw, dh);

      ctx.strokeStyle = "#CBD2CA";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(dx - 2, dy - 2, dw + 4, dh + 4);
      ctx.setLineDash([]);
    });

    sheetCanvases.push(a4);
  }

  const pdfItems: PdfPhotoItem[] = sheetCanvases.map((src, i) => ({
    id: `bulk-a4-${i}`,
    name: `sheet-${i + 1}.jpg`,
    source: src,
    previewUrl: "",
    rotationDeg: 0,
    originalBytes: 0,
  }));

  const blob = await buildMultiPagePdfBlob(pdfItems, {
    pageMode: "a4-portrait",
    marginPx: 0,
    showPageNumbers: false,
    brandFooter: "",
    jpegQuality: 0.9,
  });
  downloadBlobFile(blob, `in-a4-${cfg.template}-${rows.length}ban.pdf`);
}

/* ============================================================================
 * 2. TẠO HÀNG LOẠT STANDEE QR SỐ BÀN 01 → 50 (TABLE QR ORDERING FACTORY)
 * ============================================================================ */

export type TableQrThemeId = "craft" | "clean" | "dark-gold";

export interface TableQrFactoryConfig {
  theme: TableQrThemeId;
  brandName: string;
  accentColor: string;
  prefix: string; // "BÀN" | "PHÒNG" | "QUẦY"
  startNum: number;
  endNum: number;
  baseUrlPattern: string; // e.g. "https://roarcoffee.vn/order?ban={num}"
  headline: string;
  wifiLine: string;
}

export async function renderSingleTableQrCard(
  tableNum: number,
  cfg: TableQrFactoryConfig,
  logo: SegmentedLogo | null
): Promise<HTMLCanvasElement> {
  const w = 900;
  const h = 1280;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";
  const isDark = cfg.theme === "dark-gold";
  const bg = isDark ? "#151815" : cfg.theme === "craft" ? "#F8F3EA" : "#FFFFFF";
  const ink = isDark ? "#F7F4EC" : "#141714";
  const muted = isDark ? "#A6ADA6" : "#5B645B";
  const primary = isDark ? "#D9A441" : accent;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = primary;
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Header brand + logo
  let y = 76;
  if (logo) {
    const src = isDark
      ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF")
      : logo.fullCanvas;
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(130 / Math.max(1, bw), 100 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(src, bx, by, bw, bh, w / 2 - dw / 2, y, dw, dh);
    y += dh + 20;
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = primary;
  ctx.font = '800 28px "Outfit", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase().slice(0, 26), w / 2, y);
  y += 56;

  // Big Table Number Badge
  const numStr = String(tableNum).padStart(2, "0");
  const tableLabel = `${(cfg.prefix || "BÀN").trim().toUpperCase()} ${numStr}`;
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(140, y, w - 280, 142, 26);
  ctx.fill();

  ctx.fillStyle = isDark ? "#141714" : "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.font = '800 78px "Outfit", "JetBrains Mono", sans-serif';
  ctx.fillText(tableLabel, w / 2, y + 72);
  y += 186;

  // Headline
  ctx.textBaseline = "top";
  ctx.fillStyle = ink;
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.headline || "QUÉT QR XEM MENU & GỌI MÓN").slice(0, 34), w / 2, y);
  y += 66;

  // Scannable unique QR per table
  const targetUrl = (cfg.baseUrlPattern || "https://roarcoffee.vn/order?ban={num}").replace(
    /\{num\}/gi,
    numStr
  );
  const qr = await ensureQrReady(targetUrl, "#141714", "#FFFFFF");
  const qrBox = 440;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(w / 2 - qrBox / 2, y, qrBox, qrBox, 28);
  ctx.fill();
  ctx.strokeStyle = isDark ? "#D9A441" : "#DCE1DA";
  ctx.lineWidth = 4;
  ctx.stroke();

  if (qr) {
    ctx.drawImage(qr, w / 2 - 190, y + 30, 380, 380);
  }
  y += qrBox + 38;

  ctx.fillStyle = muted;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Mở Camera hoặc Zalo để quét trực tiếp tại bàn", w / 2, y);

  if (cfg.wifiLine.trim()) {
    ctx.fillStyle = ink;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(cfg.wifiLine.trim().slice(0, 44), w / 2, h - 102);
  }

  return c;
}

export async function exportTableQrsZip(
  cfg: TableQrFactoryConfig,
  logo: SegmentedLogo | null,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const start = Math.max(1, Math.min(99, Math.round(cfg.startNum)));
  const end = Math.max(start, Math.min(start + 59, Math.round(cfg.endNum)));
  const total = end - start + 1;
  const zip = new JSZip();

  for (let n = start; n <= end; n++) {
    const canvas = await renderSingleTableQrCard(n, cfg, logo);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (blob) {
      zip.file(`qr-ban-${String(n).padStart(2, "0")}.png`, blob);
    }
    onProgress?.(n - start + 1, total);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `qr-so-ban-${start}-den-${end}.zip`);
}

export async function exportTableQrsA4Pdf(
  cfg: TableQrFactoryConfig,
  logo: SegmentedLogo | null,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const start = Math.max(1, Math.min(99, Math.round(cfg.startNum)));
  const end = Math.max(start, Math.min(start + 59, Math.round(cfg.endNum)));
  const nums: number[] = [];
  for (let n = start; n <= end; n++) nums.push(n);

  // 4 table standees (2x2) per A4 portrait page
  const sheets: HTMLCanvasElement[] = [];
  let done = 0;

  for (let i = 0; i < nums.length; i += 4) {
    const chunk = nums.slice(i, i + 4);
    const a4 = document.createElement("canvas");
    a4.width = 1654;
    a4.height = 2339;
    const ctx = a4.getContext("2d");
    if (!ctx) continue;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, a4.width, a4.height);

    const mx = 60;
    const my = 68;
    const gap = 32;
    const cw = (a4.width - mx * 2 - gap) / 2;
    const ch = (a4.height - my * 2 - gap) / 2;

    for (let k = 0; k < chunk.length; k++) {
      const card = await renderSingleTableQrCard(chunk[k], cfg, logo);
      const col = k % 2;
      const row = Math.floor(k / 2);
      const scale = Math.min(cw / card.width, ch / card.height);
      const dw = card.width * scale;
      const dh = card.height * scale;
      const dx = mx + col * (cw + gap) + (cw - dw) / 2;
      const dy = my + row * (ch + gap) + (ch - dh) / 2;
      ctx.drawImage(card, dx, dy, dw, dh);

      ctx.strokeStyle = "#CBD2CA";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(dx - 2, dy - 2, dw + 4, dh + 4);
      ctx.setLineDash([]);

      done++;
      onProgress?.(done, nums.length);
    }

    sheets.push(a4);
  }

  const pdfItems: PdfPhotoItem[] = sheets.map((src, i) => ({
    id: `tbl-a4-${i}`,
    name: `tables-a4-${i + 1}.jpg`,
    source: src,
    previewUrl: "",
    rotationDeg: 0,
    originalBytes: 0,
  }));

  const blob = await buildMultiPagePdfBlob(pdfItems, {
    pageMode: "a4-portrait",
    marginPx: 0,
    showPageNumbers: false,
    brandFooter: "",
    jpegQuality: 0.9,
  });
  downloadBlobFile(blob, `in-a4-qr-ban-${start}-den-${end}.pdf`);
}
