import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";
import { downloadBlobFile } from "./logoImageLabEngine";
import { buildMultiPagePdfBlob, type PdfPhotoItem } from "./pdfExifPosterEngine";

/* ============================================================================
 * 1. TẠO CATALOG / LOOKBOOK BÁO GIÁ PDF NHIỀU TRANG GỬI ZALO / MESSENGER
 * ============================================================================ */

export type CatalogThemeId = "clean-white" | "boutique-cream" | "luxury-dark";
export type CatalogGridId = "2x2" | "2x3" | "3x3";

export interface CatalogItem {
  id: string;
  name: string;
  price: string;
  sku: string;
  img: HTMLImageElement | HTMLCanvasElement;
  previewUrl: string;
}

export interface CatalogConfig {
  theme: CatalogThemeId;
  grid: CatalogGridId;
  brandName: string;
  title: string;
  subtitle: string;
  hotline: string;
  includeCover: boolean;
  accentColor: string;
}

export function createStarterCatalogItems(): CatalogItem[] {
  const specs = [
    { name: "Cà Phê Hạt Arabica 500g", price: "185.000đ", sku: "CF-01", color: "#0D4F09" },
    { name: "Trà Ô Long Nướng Hộp Thiếc", price: "145.000đ", sku: "TR-02", color: "#A2492B" },
    { name: "Ly Giữ Nhiệt Inox 500ml", price: "229.000đ", sku: "LY-03", color: "#27374D" },
    { name: "Combo Quà Tặng Khai Xuân", price: "490.000đ", sku: "CB-04", color: "#6F4E37" },
  ];

  return specs.map((sp, i) => {
    const c = document.createElement("canvas");
    c.width = 540;
    c.height = 540;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#F4F5F2";
      ctx.fillRect(0, 0, 540, 540);
      const grad = ctx.createLinearGradient(130, 90, 410, 440);
      grad.addColorStop(0, sp.color);
      grad.addColorStop(1, "#161B16");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(145, 96, 250, 348, 28);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath();
      ctx.roundRect(175, 200, 190, 134, 14);
      ctx.fill();

      ctx.fillStyle = "#141714";
      ctx.textAlign = "center";
      ctx.font = '800 22px "Outfit", sans-serif';
      ctx.fillText(sp.sku, 270, 252);
      ctx.fillStyle = "#5B645B";
      ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText("SIGNATURE SERIES", 270, 284);
      ctx.fillStyle = sp.color;
      ctx.fillRect(225, 304, 90, 4);
    }
    return {
      id: `starter-${i}`,
      name: sp.name,
      price: sp.price,
      sku: sp.sku,
      img: c,
      previewUrl: c.toDataURL("image/png"),
    };
  });
}

function getCatalogPalette(theme: CatalogThemeId, customAccent: string) {
  const accent = /^#[0-9a-fA-F]{6}$/.test(customAccent) ? customAccent : "#0D4F09";
  if (theme === "luxury-dark") {
    return {
      bg: "#151715",
      card: "#1F231F",
      ink: "#F6F5F0",
      muted: "#A6ADA6",
      border: "#303630",
      accent: "#D9A441",
      dark: true,
    };
  }
  if (theme === "boutique-cream") {
    return {
      bg: "#F8F4EC",
      card: "#FFFFFF",
      ink: "#1E1915",
      muted: "#6B5E52",
      border: "#E2D8C8",
      accent,
      dark: false,
    };
  }
  return {
    bg: "#FFFFFF",
    card: "#F8F9F7",
    ink: "#141714",
    muted: "#5B645B",
    border: "#E3E6E1",
    accent,
    dark: false,
  };
}

export function renderCatalogPages(
  items: CatalogItem[],
  cfg: CatalogConfig,
  logo: SegmentedLogo | null,
  highRes = false
): HTMLCanvasElement[] {
  const w = highRes ? 1654 : 827; // A4 ratio crisp (1654x2339 ~ 200 DPI lightweight Zalo PDF)
  const h = highRes ? 2339 : 1170;
  const s = w / 827;
  const pal = getCatalogPalette(cfg.theme, cfg.accentColor);
  const pages: HTMLCanvasElement[] = [];

  // Optional Cover Page
  if (cfg.includeCover) {
    const cover = document.createElement("canvas");
    cover.width = w;
    cover.height = h;
    const ctx = cover.getContext("2d");
    if (ctx) {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);

      // Clean frame & top band
      ctx.fillStyle = pal.accent;
      ctx.fillRect(0, 0, w, 26 * s);

      ctx.strokeStyle = pal.border;
      ctx.lineWidth = Math.max(1.5, 2 * s);
      ctx.strokeRect(42 * s, 58 * s, w - 84 * s, h - 116 * s);

      let cy = 150 * s;
      if (logo) {
        const src = pal.dark
          ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF")
          : logo.fullCanvas;
        const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
        const fit = Math.min((150 * s) / Math.max(1, bw), (110 * s) / Math.max(1, bh));
        const dw = bw * fit;
        const dh = bh * fit;
        ctx.drawImage(src, bx, by, bw, bh, (w - dw) / 2, cy, dw, dh);
        cy += dh + 36 * s;
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = pal.accent;
      ctx.font = `800 ${Math.round(18 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText((cfg.brandName || "ROAR SHOP").toUpperCase(), w / 2, cy);
      cy += 42 * s;

      ctx.fillStyle = pal.ink;
      ctx.font = `800 ${Math.round(48 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
      ctx.fillText((cfg.title || "CATALOG BÁO GIÁ 2026").slice(0, 26), w / 2, cy);
      cy += 72 * s;

      ctx.fillStyle = pal.muted;
      ctx.font = `500 ${Math.round(18 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText((cfg.subtitle || "Bảng giá bán lẻ & sỉ mới nhất").slice(0, 56), w / 2, cy);
      cy += 64 * s;

      // Featured 2x2 collage preview on cover using first 4 products
      const previewItems = items.slice(0, 4);
      const boxS = 220 * s;
      const gap = 20 * s;
      const gridW = boxS * 2 + gap;
      const startX = (w - gridW) / 2;

      previewItems.forEach((it, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const gx = startX + col * (boxS + gap);
        const gy = cy + row * (boxS + gap);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(gx, gy, boxS, boxS, 14 * s);
        ctx.clip();
        const iw = it.img instanceof HTMLImageElement ? it.img.naturalWidth || it.img.width : it.img.width;
        const ih = it.img instanceof HTMLImageElement ? it.img.naturalHeight || it.img.height : it.img.height;
        const scale = Math.max(boxS / Math.max(1, iw), boxS / Math.max(1, ih));
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.drawImage(it.img, gx + (boxS - dw) / 2, gy + (boxS - dh) / 2, dw, dh);
        ctx.restore();

        ctx.strokeStyle = pal.border;
        ctx.lineWidth = Math.max(1, s);
        ctx.beginPath();
        ctx.roundRect(gx, gy, boxS, boxS, 14 * s);
        ctx.stroke();
      });

      // Cover Footer
      ctx.fillStyle = pal.ink;
      ctx.font = `700 ${Math.round(18 * s)}px "JetBrains Mono", monospace`;
      ctx.fillText(cfg.hotline || "Zalo đặt hàng: 0909 888 666", w / 2, h - 116 * s);
      ctx.fillStyle = pal.muted;
      ctx.font = `500 ${Math.round(14 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(`Tổng cộng ${items.length} sản phẩm trong bộ sưu tập`, w / 2, h - 86 * s);
    }
    pages.push(cover);
  }

  // Product Grid Pages
  const [cols, rows] = cfg.grid === "3x3" ? [3, 3] : cfg.grid === "2x3" ? [2, 3] : [2, 2];
  const perPage = cols * rows;
  const totalProductPages = Math.max(1, Math.ceil(items.length / perPage));

  for (let p = 0; p < totalProductPages; p++) {
    const chunk = items.slice(p * perPage, (p + 1) * perPage);
    const page = document.createElement("canvas");
    page.width = w;
    page.height = h;
    const ctx = page.getContext("2d");
    if (!ctx) continue;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    const pad = 44 * s;

    // Running page header
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = pal.accent;
    ctx.font = `800 ${Math.round(14 * s)}px "Outfit", sans-serif`;
    ctx.fillText((cfg.brandName || "ROAR SHOP").toUpperCase(), pad, 42 * s);

    ctx.textAlign = "right";
    ctx.fillStyle = pal.muted;
    ctx.font = `600 ${Math.round(12 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      `${cfg.title || "CATALOG BÁO GIÁ"} · Trang ${p + 1}/${totalProductPages}`,
      w - pad,
      42 * s
    );

    ctx.fillStyle = pal.border;
    ctx.fillRect(pad, 62 * s, w - pad * 2, Math.max(1, s));

    const gridTop = 82 * s;
    const gridBottom = h - 66 * s;
    const gap = 20 * s;
    const cellW = (w - pad * 2 - gap * (cols - 1)) / cols;
    const cellH = (gridBottom - gridTop - gap * (rows - 1)) / rows;

    chunk.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = pad + col * (cellW + gap);
      const y = gridTop + row * (cellH + gap);

      // Card container
      ctx.fillStyle = pal.card;
      ctx.beginPath();
      ctx.roundRect(x, y, cellW, cellH, 12 * s);
      ctx.fill();
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = Math.max(1, s);
      ctx.stroke();

      // Photo slot (72% of card height)
      const imgPad = 10 * s;
      const imgW = cellW - imgPad * 2;
      const imgH = cellH * 0.7 - imgPad;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + imgPad, y + imgPad, imgW, imgH, 8 * s);
      ctx.clip();
      const iw = item.img instanceof HTMLImageElement ? item.img.naturalWidth || item.img.width : item.img.width;
      const ih = item.img instanceof HTMLImageElement ? item.img.naturalHeight || item.img.height : item.img.height;
      const scale = Math.max(imgW / Math.max(1, iw), imgH / Math.max(1, ih));
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(item.img, x + imgPad + (imgW - dw) / 2, y + imgPad + (imgH - dh) / 2, dw, dh);
      ctx.restore();

      // SKU + Name + Price cleanly aligned below photo
      const metaY = y + imgPad + imgH + 12 * s;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      if (item.sku.trim()) {
        ctx.fillStyle = pal.muted;
        ctx.font = `700 ${Math.round((cols === 3 ? 10 : 11.5) * s)}px "JetBrains Mono", monospace`;
        ctx.fillText(`MÃ: ${item.sku.trim().toUpperCase().slice(0, 14)}`, x + imgPad, metaY);
      }

      ctx.fillStyle = pal.ink;
      ctx.font = `700 ${Math.round((cols === 3 ? 13 : 16) * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(
        item.name.slice(0, cols === 3 ? 22 : 30),
        x + imgPad,
        metaY + (cols === 3 ? 15 : 18) * s
      );

      ctx.fillStyle = pal.accent;
      ctx.font = `800 ${Math.round((cols === 3 ? 15 : 19) * s)}px "JetBrains Mono", monospace`;
      ctx.fillText(
        item.price.slice(0, 16),
        x + imgPad,
        metaY + (cols === 3 ? 35 : 42) * s
      );
    });

    // Running footer
    ctx.fillStyle = pal.border;
    ctx.fillRect(pad, h - 52 * s, w - pad * 2, Math.max(1, s));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = pal.muted;
    ctx.font = `600 ${Math.round(12 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      cfg.hotline || "Liên hệ Zalo đặt hàng nhanh · Giao hỏa tốc toàn quốc",
      w / 2,
      h - 28 * s
    );

    pages.push(page);
  }

  return pages;
}

export async function exportCatalogPdf(
  items: CatalogItem[],
  cfg: CatalogConfig,
  logo: SegmentedLogo | null
): Promise<void> {
  const pages = renderCatalogPages(items, cfg, logo, true);
  const pdfItems: PdfPhotoItem[] = pages.map((canvas, idx) => ({
    id: `cat-p-${idx + 1}`,
    name: `catalog-page-${idx + 1}.jpg`,
    source: canvas,
    previewUrl: "",
    rotationDeg: 0,
    originalBytes: 0,
  }));

  const blob = await buildMultiPagePdfBlob(pdfItems, {
    pageMode: "a4-portrait",
    marginPx: 0,
    showPageNumbers: false,
    brandFooter: "",
    jpegQuality: 0.88,
  });
  downloadBlobFile(blob, `catalog-bao-gia-${Date.now()}.pdf`);
}

/* ============================================================================
 * 2. ẢNH BILL XÁC NHẬN ĐƠN HÀNG GỬI ZALO (MINI-INVOICE + QR CHUYỂN KHOẢN)
 * ============================================================================ */

export interface ZaloBillConfig {
  brandName: string;
  accentColor: string;
  hotline: string;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  rawItems: string; // "Tên món/SP | SL | Đơn giá (số)"
  shippingFee: number;
  discount: number;
  bankInfo: string;
  qrPayload: string;
  paidStatus: "pending" | "paid";
}

function formatVnd(n: number): string {
  return `${Math.max(0, Math.round(n)).toLocaleString("vi-VN")}đ`;
}

export async function renderZaloBillCanvas(
  cfg: ZaloBillConfig,
  logo: SegmentedLogo | null
): Promise<HTMLCanvasElement> {
  const w = 960;
  const h = 1360;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";

  // Soft outer backdrop + crisp receipt card
  ctx.fillStyle = "#EFF2ED";
  ctx.fillRect(0, 0, w, h);

  const cardX = 48;
  const cardY = 44;
  const cardW = w - 96;
  const cardH = h - 88;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 24);
  ctx.fill();
  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top colored header strip
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, 148, [24, 24, 0, 0]);
  ctx.fill();

  let hx = cardX + 40;
  if (logo) {
    const tinted = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF");
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(82 / Math.max(1, bw), 82 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, hx, cardY + (148 - dh) / 2, dw, dh);
    hx += dw + 20;
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 34px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR SHOP").toUpperCase().slice(0, 22), hx, cardY + 38);

  ctx.fillStyle = "rgba(255,255,255,0.84)";
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `PHIẾU XÁC NHẬN ĐƠN HÀNG · ${cfg.hotline || "0909 888 666"}`,
    hx,
    cardY + 88
  );

  // Order meta + status strip
  let y = cardY + 178;
  ctx.fillStyle = "#141714";
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.fillText(`MÃ ĐƠN: ${(cfg.orderCode || "#DH2026-089").toUpperCase()}`, cardX + 40, y);

  // Status label right aligned
  const statusLabel = cfg.paidStatus === "paid" ? "ĐÃ THANH TOÁN" : "CHỜ CHUYỂN KHOẢN";
  const statusBg = cfg.paidStatus === "paid" ? "#E7F5E6" : "#FFF3CD";
  const statusInk = cfg.paidStatus === "paid" ? "#0D4F09" : "#8A5A00";
  ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
  const sw = ctx.measureText(statusLabel).width + 32;
  ctx.fillStyle = statusBg;
  ctx.beginPath();
  ctx.roundRect(cardX + cardW - 40 - sw, y - 4, sw, 36, 8);
  ctx.fill();
  ctx.fillStyle = statusInk;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(statusLabel, cardX + cardW - 40 - sw / 2, y + 14);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  y += 48;

  // Customer info box
  ctx.fillStyle = "#F7F9F6";
  ctx.beginPath();
  ctx.roundRect(cardX + 40, y, cardW - 80, 126, 14);
  ctx.fill();
  ctx.fillStyle = "#4A524A";
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Khách hàng: ${cfg.customerName || "Chị Minh Anh"}`, cardX + 62, y + 20);
  ctx.fillText(`Điện thoại: ${cfg.customerPhone || "0912 345 678"}`, cardX + 62, y + 54);
  ctx.fillText(
    `Giao tới: ${(cfg.customerAddress || "128 Nguyễn Huệ, Quận 1, TP.HCM").slice(0, 56)}`,
    cardX + 62,
    y + 88
  );

  y += 154;

  // Line items table header
  ctx.fillStyle = "#141714";
  ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("SẢN PHẨM", cardX + 40, y);
  ctx.textAlign = "center";
  ctx.fillText("SL", cardX + cardW - 260, y);
  ctx.textAlign = "right";
  ctx.fillText("THÀNH TIỀN", cardX + cardW - 40, y);
  ctx.textAlign = "left";

  y += 28;
  ctx.fillStyle = "#DCE1DA";
  ctx.fillRect(cardX + 40, y, cardW - 80, 2);
  y += 16;

  // Parse line items
  const parsed = cfg.rawItems
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6)
    .map((l) => {
      const p = l.split("|").map((x) => x.trim());
      const qty = Math.max(1, Number(p[1]) || 1);
      const unit = Math.max(0, Number((p[2] || "0").replace(/[^\d]/g, "")) || 0);
      return { name: p[0] || "Sản phẩm", qty, unit, total: qty * unit };
    });

  let subtotal = 0;
  parsed.forEach((row) => {
    subtotal += row.total;
    ctx.fillStyle = "#1E241E";
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.name.slice(0, 34), cardX + 40, y);

    ctx.textAlign = "center";
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`x${row.qty}`, cardX + cardW - 260, y);

    ctx.textAlign = "right";
    ctx.fillStyle = "#141714";
    ctx.fillText(formatVnd(row.total), cardX + cardW - 40, y);
    ctx.textAlign = "left";

    y += 46;
    ctx.strokeStyle = "#ECEFE9";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cardX + 40, y - 10);
    ctx.lineTo(cardX + cardW - 40, y - 10);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // Totals block
  y = Math.max(y + 12, cardY + 760);
  const drawTotalRow = (label: string, val: string, bold = false) => {
    ctx.fillStyle = bold ? "#141714" : "#586058";
    ctx.font = bold ? '800 24px "Plus Jakarta Sans", sans-serif' : '600 19px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(label, cardX + 40, y);

    ctx.fillStyle = bold ? accent : "#141714";
    ctx.font = bold ? '800 32px "JetBrains Mono", monospace' : '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillText(val, cardX + cardW - 40, bold ? y - 4 : y);
    ctx.textAlign = "left";
    y += bold ? 52 : 36;
  };

  drawTotalRow("Tạm tính", formatVnd(subtotal));
  drawTotalRow("Phí giao hàng", cfg.shippingFee > 0 ? formatVnd(cfg.shippingFee) : "Miễn phí");
  if (cfg.discount > 0) {
    drawTotalRow("Ưu đãi / Giảm giá", `-${formatVnd(cfg.discount)}`);
  }

  ctx.fillStyle = "#141714";
  ctx.fillRect(cardX + 40, y - 6, cardW - 80, 2);
  y += 14;
  const grandTotal = Math.max(0, subtotal + cfg.shippingFee - cfg.discount);
  drawTotalRow("TỔNG THANH TOÁN", formatVnd(grandTotal), true);

  // Bottom Bank & QR Transfer section
  const qrBoxY = cardY + cardH - 252;
  ctx.fillStyle = "#F7F9F6";
  ctx.beginPath();
  ctx.roundRect(cardX + 40, qrBoxY, cardW - 80, 212, 18);
  ctx.fill();
  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (cfg.qrPayload.trim()) {
    const qr = await ensureQrReady(cfg.qrPayload.trim(), "#141714", "#FFFFFF");
    if (qr) {
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(cardX + 64, qrBoxY + 22, 168, 168, 12);
      ctx.fill();
      ctx.drawImage(qr, cardX + 74, qrBoxY + 32, 148, 148);
    }
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = accent;
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("QUÉT MÃ CHUYỂN KHOẢN NHANH", cardX + 258, qrBoxY + 32);

  const bankLines = (cfg.bankInfo || "Vietcombank · 0123 456 789\nChủ TK: NGUYEN VAN A\nNội dung: Ma don hang")
    .split(/\r?\n/)
    .slice(0, 3);
  ctx.fillStyle = "#1E241E";
  ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
  bankLines.forEach((line, idx) => {
    ctx.fillText(line.slice(0, 40), cardX + 258, qrBoxY + 72 + idx * 34);
  });

  ctx.fillStyle = "#626B62";
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Cảm ơn Quý khách đã tin tưởng ủng hộ shop!", cardX + 258, qrBoxY + 178);

  return c;
}

/* ============================================================================
 * 3. TEM NIÊM PHONG CHỐNG KHUI & PHIẾU BẢO HÀNH CHÍNH HÃNG (A4 300 DPI)
 * ============================================================================ */

export type SealModeId = "tamper-seal" | "warranty-card";

export interface SealWarrantyConfig {
  mode: SealModeId;
  brandName: string;
  accentColor: string;
  hotline: string;
  // Tamper seal fields
  sealHeadline: string;
  sealSubline: string;
  // Warranty fields
  warrantyTitle: string;
  warrantyPeriod: string;
  warrantyConditions: string;
  qrUrl: string;
}

export async function renderSealOrWarrantyCanvas(
  cfg: SealWarrantyConfig,
  logo: SegmentedLogo | null
): Promise<HTMLCanvasElement> {
  const c = document.createElement("canvas");
  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";

  if (cfg.mode === "tamper-seal") {
    // Strip label 960x320 (ideal box-edge anti-tamper seal)
    c.width = 960;
    c.height = 320;
    const ctx = c.getContext("2d");
    if (!ctx) return c;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, 960, 320);

    // Security hazard stripes top & bottom
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 960, 26);
    ctx.fillRect(0, 294, 960, 26);

    ctx.fillStyle = "rgba(255,255,255,0.28)";
    for (let x = -40; x < 1000; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 2, 26);
      ctx.lineTo(x - 14, 26);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x, 294);
      ctx.lineTo(x + 16, 294);
      ctx.lineTo(x + 2, 320);
      ctx.lineTo(x - 14, 320);
      ctx.closePath();
      ctx.fill();
    }

    // Left seal emblem / logo
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(136, 160, 92, 0, Math.PI * 2);
    ctx.stroke();

    if (logo) {
      const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
      const fit = Math.min(120 / Math.max(1, bw), 120 / Math.max(1, bh));
      const dw = bw * fit;
      const dh = bh * fit;
      ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, 136 - dw / 2, 160 - dh / 2, dw, dh);
    } else {
      ctx.fillStyle = accent;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '800 22px "Outfit", sans-serif';
      ctx.fillText("SEALED", 136, 160);
    }

    // Center warning copy
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = accent;
    ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `TEM NIÊM PHONG CHÍNH HÃNG · ${(cfg.brandName || "ROAR SHOP").toUpperCase()}`,
      264,
      58
    );

    ctx.fillStyle = "#141714";
    ctx.font = '800 34px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.sealHeadline || "VUI LÒNG QUAY VIDEO KHI MỞ HÀNG").slice(0, 34), 264, 98);

    ctx.fillStyle = "#4B544B";
    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      (cfg.sealSubline || "Không nhận hàng nếu tem rách · Hotline: " + (cfg.hotline || "0909 888 666")).slice(0, 56),
      264,
      154
    );

    ctx.fillStyle = "#141714";
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText(`HỖ TRỢ ĐỔI TRẢ 24/7: ${cfg.hotline || "0909 888 666"}`, 264, 212);

    return c;
  }

  // Warranty Card (1120x740 crisp 300 DPI half-A5 card)
  c.width = 1120;
  c.height = 740;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 1120, 740);

  // Double gold/brand border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, 1080, 700);
  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, 1056, 676);

  // Header band
  ctx.fillStyle = accent;
  ctx.fillRect(32, 32, 1056, 126);

  let hx = 68;
  if (logo) {
    const tinted = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF");
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(82 / Math.max(1, bw), 82 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, hx, 32 + (126 - dh) / 2, dw, dh);
    hx += dw + 20;
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 40px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.warrantyTitle || "PHIẾU BẢO HÀNH CHÍNH HÃNG").slice(0, 30), hx, 58);
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${(cfg.brandName || "ROAR SHOP").toUpperCase()} · THỜI HẠN: ${cfg.warrantyPeriod || "12 THÁNG"}`,
    hx,
    112
  );

  // Fillable customer fields on left
  let fy = 200;
  const fields = [
    "Tên khách hàng:",
    "Số điện thoại:",
    "Sản phẩm / Mã đơn:",
    "Ngày mua hàng:",
  ];
  ctx.fillStyle = "#1E241E";
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  fields.forEach((label) => {
    ctx.fillText(label, 68, fy);
    ctx.strokeStyle = "#9BA59B";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(286, fy + 24);
    ctx.lineTo(748, fy + 24);
    ctx.stroke();
    ctx.setLineDash([]);
    fy += 60;
  });

  // Conditions block
  ctx.fillStyle = "#F5F7F4";
  ctx.beginPath();
  ctx.roundRect(68, 456, 680, 214, 14);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("ĐIỀU KIỆN BẢO HÀNH & ĐỔI MỚI:", 92, 476);

  const condLines = (
    cfg.warrantyConditions ||
    "• Bảo hành 1 đổi 1 trong 7 ngày đầu nếu có lỗi nhà sản xuất.\n• Sản phẩm còn nguyên tem niêm phong và không hư hại do rơi vỡ.\n• Hỗ trợ kiểm tra & tiếp nhận bảo hành nhanh qua Zalo Shop."
  )
    .split(/\r?\n/)
    .slice(0, 4);
  ctx.fillStyle = "#343D34";
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  condLines.forEach((line, idx) => {
    ctx.fillText(line.slice(0, 62), 92, 514 + idx * 34);
  });

  // Right QR & Hotline panel
  ctx.fillStyle = "#FAFBF9";
  ctx.beginPath();
  ctx.roundRect(784, 198, 268, 472, 18);
  ctx.fill();
  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (cfg.qrUrl.trim()) {
    const qr = await ensureQrReady(cfg.qrUrl.trim(), "#141714", "#FFFFFF");
    if (qr) {
      ctx.drawImage(qr, 818, 234, 200, 200);
    }
  }

  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("KÍCH HOẠT BẢO HÀNH", 918, 462);
  ctx.fillStyle = "#4F574F";
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Quét mã QR hoặc nhắn Zalo", 918, 496);
  ctx.fillStyle = "#141714";
  ctx.font = '800 22px "JetBrains Mono", monospace';
  ctx.fillText((cfg.hotline || "0909 888 666").slice(0, 18), 918, 566);
  ctx.fillStyle = "#6B746B";
  ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Hiệu lực: ${cfg.warrantyPeriod || "12 Tháng"}`, 918, 610);

  return c;
}

export async function exportSealWarrantyA4Png(
  cfg: SealWarrantyConfig,
  logo: SegmentedLogo | null
): Promise<void> {
  const single = await renderSealOrWarrantyCanvas(cfg, logo);
  const a4 = document.createElement("canvas");
  a4.width = 2480;
  a4.height = 3508;
  const ctx = a4.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, a4.width, a4.height);

  const cols = cfg.mode === "tamper-seal" ? 2 : 2;
  const rows = cfg.mode === "tamper-seal" ? 8 : 4;
  const marginX = 96;
  const marginY = 120;
  const gap = 36;
  const availW = a4.width - marginX * 2 - gap * (cols - 1);
  const availH = a4.height - marginY * 2 - gap * (rows - 1);
  const cellW = availW / cols;
  const cellH = availH / rows;
  const scale = Math.min(cellW / single.width, cellH / single.height);
  const drawW = single.width * scale;
  const drawH = single.height * scale;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const cx = marginX + col * (cellW + gap) + (cellW - drawW) / 2;
      const cy = marginY + r * (cellH + gap) + (cellH - drawH) / 2;
      ctx.drawImage(single, cx, cy, drawW, drawH);

      ctx.strokeStyle = "#CBD2CA";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(cx - 2, cy - 2, drawW + 4, drawH + 4);
      ctx.setLineDash([]);
    }
  }

  ctx.fillStyle = "#6E766E";
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(
    `Tờ in A4 300 DPI · ${cols * rows} ${cfg.mode === "tamper-seal" ? "tem niêm phong" : "phiếu bảo hành"} (${cfg.brandName || "ROAR SHOP"})`,
    a4.width / 2,
    a4.height - 48
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    a4.toBlob((b) => resolve(b), "image/png")
  );
  if (blob) {
    downloadBlobFile(blob, `to-in-a4-${cfg.mode}-${cols * rows}ban.png`);
  }
}
