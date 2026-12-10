import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";

export interface BrandSwatch {
  role: string;
  name: string;
  hex: string;
  rgbLabel: string;
  isDark: boolean;
}

export type WordPageNumPosition =
  | "header-left"
  | "header-center"
  | "header-right"
  | "footer-left"
  | "footer-center"
  | "footer-right";

export type WordPageNumFormat =
  | "page-of-total"
  | "slash-total"
  | "page-only"
  | "dash"
  | "padded";

export type WordTextAlign = "left" | "center" | "right";

export interface WordHeaderFooterConfig {
  showHeader: boolean;
  headerText: string;
  headerAlign: WordTextAlign;
  showFooter: boolean;
  footerText: string;
  footerAlign: WordTextAlign;
  showDividerRule: boolean;
  showPageNumber: boolean;
  pageNumberPosition: WordPageNumPosition;
  pageNumberFormat: WordPageNumFormat;
  startPageNumber: number;
  totalPages: number;
  differentFirstPage: boolean;
}

export interface BrandSheetConfig {
  brandName: string;
  tagline: string;
  contactInfo: string;
  editionLabel: string;
  pageIndex: number; // 1-based page in multi-page brand book (1..4)
  wordLayout: WordHeaderFooterConfig;
}

export const DEFAULT_WORD_HEADER_FOOTER: WordHeaderFooterConfig = {
  showHeader: true,
  headerText: "BỘ QUY CHUẨN NHẬN DIỆN THƯƠNG HIỆU · BRAND GUIDELINE",
  headerAlign: "left",
  showFooter: true,
  footerText: "Tài liệu bản quyền thương hiệu · Lưu hành nội bộ & đối tác in ấn",
  footerAlign: "left",
  showDividerRule: true,
  showPageNumber: true,
  pageNumberPosition: "footer-right",
  pageNumberFormat: "page-of-total",
  startPageNumber: 1,
  totalPages: 4,
  differentFirstPage: false,
};

export const BRAND_BOOK_PAGES = [
  { index: 1, title: "Trang 1 · Tổng quan & Logo" },
  { index: 2, title: "Trang 2 · Bảng màu chuẩn" },
  { index: 3, title: "Trang 3 · Chữ viết & Bố cục" },
  { index: 4, title: "Trang 4 · Quy chuẩn in ấn" },
] as const;

export function formatWordPageNumber(
  pageNumber: number,
  totalPages: number,
  format: WordPageNumFormat
): string {
  const p = Math.max(1, Math.round(pageNumber));
  const total = Math.max(p, Math.round(totalPages));
  switch (format) {
    case "slash-total":
      return `${p} / ${total}`;
    case "page-only":
      return `Trang ${p}`;
    case "dash":
      return `— ${p} —`;
    case "padded":
      return String(p).padStart(2, "0");
    case "page-of-total":
    default:
      return `Trang ${p} / ${total}`;
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`.toUpperCase();
}

function luma(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function extractBrandPalette(logo: SegmentedLogo): BrandSwatch[] {
  const [dr, dg, db] = logo.dominantRgb;
  const [sr, sg, sb] = logo.secondaryRgb;

  const deepR = Math.round(dr * 0.42);
  const deepG = Math.round(dg * 0.42);
  const deepB = Math.round(db * 0.42);

  const tintR = Math.round(255 - (255 - dr) * 0.12);
  const tintG = Math.round(255 - (255 - dg) * 0.12);
  const tintB = Math.round(255 - (255 - db) * 0.12);

  return [
    {
      role: "Màu chủ đạo",
      name: "Primary Brand",
      hex: rgbToHex(dr, dg, db),
      rgbLabel: `RGB(${dr}, ${dg}, ${db})`,
      isDark: luma(dr, dg, db) < 140,
    },
    {
      role: "Màu nhấn phụ",
      name: "Accent Tone",
      hex: rgbToHex(sr, sg, sb),
      rgbLabel: `RGB(${sr}, ${sg}, ${sb})`,
      isDark: luma(sr, sg, sb) < 140,
    },
    {
      role: "Nền đậm sang trọng",
      name: "Deep Surface",
      hex: rgbToHex(deepR, deepG, deepB),
      rgbLabel: `RGB(${deepR}, ${deepG}, ${deepB})`,
      isDark: true,
    },
    {
      role: "Nền giấy mỹ thuật",
      name: "Soft Canvas",
      hex: rgbToHex(tintR, tintG, tintB),
      rgbLabel: `RGB(${tintR}, ${tintG}, ${tintB})`,
      isDark: false,
    },
    {
      role: "Màu chữ tiêu chuẩn",
      name: "Editorial Ink",
      hex: "#141714",
      rgbLabel: "RGB(20, 23, 20)",
      isDark: true,
    },
  ];
}

function drawWordHeaderFooterBand(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  padX: number,
  primaryHex: string,
  pageIndex: number,
  wl: WordHeaderFooterConfig
): { topInset: number; bottomInset: number } {
  const isFirstPageHidden = wl.differentFirstPage && pageIndex === 1;
  const pageNumInHeader = wl.showPageNumber && wl.pageNumberPosition.startsWith("header-");
  const pageNumInFooter = wl.showPageNumber && wl.pageNumberPosition.startsWith("footer-");

  const activeHeader = !isFirstPageHidden && (wl.showHeader || pageNumInHeader);
  const activeFooter = !isFirstPageHidden && (wl.showFooter || pageNumInFooter);

  const bandH = Math.round(height * 0.056);
  const displayNumber = Math.max(1, wl.startPageNumber + (pageIndex - 1));
  const totalDisplay = Math.max(displayNumber, wl.startPageNumber + Math.max(1, wl.totalPages) - 1);
  const pageNumLabel = formatWordPageNumber(displayNumber, totalDisplay, wl.pageNumberFormat);

  const fontSize = Math.max(11, Math.round(width * 0.0102));
  const numFontSize = Math.max(11, Math.round(width * 0.0108));

  const drawSlotText = (
    text: string,
    align: WordTextAlign,
    y: number,
    color: string,
    isMono = false
  ) => {
    if (!text.trim()) return;
    ctx.save();
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.font = isMono
      ? `700 ${numFontSize}px "JetBrains Mono", monospace`
      : `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    if (align === "left") {
      ctx.textAlign = "left";
      ctx.fillText(text, padX, y, (width - padX * 2) * 0.65);
    } else if (align === "right") {
      ctx.textAlign = "right";
      ctx.fillText(text, width - padX, y, (width - padX * 2) * 0.65);
    } else {
      ctx.textAlign = "center";
      ctx.fillText(text, width * 0.5, y, (width - padX * 2) * 0.62);
    }
    ctx.restore();
  };

  if (activeHeader) {
    const headerY = Math.round(bandH * 0.54);
    const numAlign = pageNumInHeader
      ? (wl.pageNumberPosition.replace("header-", "") as WordTextAlign)
      : null;

    if (wl.showHeader && wl.headerText.trim()) {
      // Avoid direct collision if header text and page number share exact same slot
      const resolvedAlign: WordTextAlign =
        numAlign === wl.headerAlign
          ? numAlign === "right"
            ? "left"
            : "right"
          : wl.headerAlign;
      drawSlotText(wl.headerText.trim(), resolvedAlign, headerY, "#5A625A", false);
    }

    if (pageNumInHeader && numAlign) {
      drawSlotText(pageNumLabel, numAlign, headerY, primaryHex, true);
    }

    if (wl.showDividerRule) {
      ctx.save();
      ctx.strokeStyle = "#DDE1DC";
      ctx.lineWidth = Math.max(1, width * 0.0009);
      ctx.beginPath();
      ctx.moveTo(padX, bandH);
      ctx.lineTo(width - padX, bandH);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (activeFooter) {
    const footerTop = height - bandH;
    const footerY = footerTop + Math.round(bandH * 0.5);
    const numAlign = pageNumInFooter
      ? (wl.pageNumberPosition.replace("footer-", "") as WordTextAlign)
      : null;

    if (wl.showDividerRule) {
      ctx.save();
      ctx.strokeStyle = "#DDE1DC";
      ctx.lineWidth = Math.max(1, width * 0.0009);
      ctx.beginPath();
      ctx.moveTo(padX, footerTop);
      ctx.lineTo(width - padX, footerTop);
      ctx.stroke();
      ctx.restore();
    }

    if (wl.showFooter && wl.footerText.trim()) {
      const resolvedAlign: WordTextAlign =
        numAlign === wl.footerAlign
          ? numAlign === "right"
            ? "left"
            : "right"
          : wl.footerAlign;
      drawSlotText(wl.footerText.trim(), resolvedAlign, footerY, "#5A625A", false);
    }

    if (pageNumInFooter && numAlign) {
      drawSlotText(pageNumLabel, numAlign, footerY, primaryHex, true);
    }
  }

  return {
    topInset: activeHeader ? bandH : 0,
    bottomInset: activeFooter ? bandH : 0,
  };
}

export function renderBrandSheet(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logo: SegmentedLogo,
  cfg: BrandSheetConfig
): void {
  const swatches = extractBrandPalette(logo);
  const primary = swatches[0];
  const deep = swatches[2];
  const soft = swatches[3];
  const pageIndex = Math.max(1, Math.min(4, cfg.pageIndex || 1));

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Canvas background
  ctx.fillStyle = "#F8F8F5";
  ctx.fillRect(0, 0, width, height);

  const padX = Math.round(width * 0.042);
  const { topInset, bottomInset } = drawWordHeaderFooterBand(
    ctx,
    width,
    height,
    padX,
    primary.hex,
    pageIndex,
    cfg.wordLayout
  );

  const padTop = topInset + Math.round(height * 0.028);
  const padBottom = bottomInset + Math.round(height * 0.028);
  const contentW = width - padX * 2;
  const contentH = Math.max(200, height - padTop - padBottom);
  const hPadX = Math.round(width * 0.026);
  const cardGap = Math.round(width * 0.016);
  const titleFs = Math.round(width * 0.0135);
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;

  // --- SHARED DOCUMENT HEADER CARD ---
  const headerH = Math.round(contentH * 0.145);
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(padX, padTop, contentW, headerH, Math.round(width * 0.013));
  ctx.fill();
  ctx.strokeStyle = "#E3E6E1";
  ctx.lineWidth = Math.max(1.2, width * 0.001);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${Math.round(width * 0.0108)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = primary.hex;
  ctx.fillText(
    (cfg.editionLabel.trim() || "BẢNG QUY CHUẨN NHẬN DIỆN THƯƠNG HIỆU").toUpperCase(),
    padX + hPadX,
    padTop + headerH * 0.3
  );

  ctx.font = `800 ${Math.round(width * 0.027)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#141714";
  ctx.fillText(
    cfg.brandName.trim() || "ROAR COFFEE",
    padX + hPadX,
    padTop + headerH * 0.66,
    contentW * 0.56
  );

  ctx.textAlign = "right";
  ctx.font = `500 ${Math.round(width * 0.0125)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#5A625A";
  ctx.fillText(
    cfg.tagline.trim() || "Hệ thống quy chuẩn Logo, Màu sắc & Chữ viết",
    padX + contentW - hPadX,
    padTop + headerH * 0.42,
    contentW * 0.38
  );
  ctx.font = `600 ${Math.round(width * 0.0112)}px "JetBrains Mono", monospace`;
  ctx.fillStyle = "#2C332C";
  ctx.fillText(
    cfg.contactInfo.trim() || "roarcoffee.vn · Hotline 1900 6868",
    padX + contentW - hPadX,
    padTop + headerH * 0.7,
    contentW * 0.38
  );

  const bodyTop = padTop + headerH + Math.round(contentH * 0.032);
  const bodyH = padTop + contentH - bodyTop;

  if (pageIndex === 1) {
    // PAGE 1: Full 1-Page Executive Brand Sheet (Logo 4 backgrounds + Palette + Typography & Print Notes)
    ctx.textAlign = "left";
    ctx.font = `700 ${titleFs}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#141714";
    ctx.fillText("01. Quy chuẩn hiển thị Logo trên các nền ứng dụng", padX, bodyTop);

    const cardsY = bodyTop + Math.round(bodyH * 0.042);
    const cardW = (contentW - cardGap * 3) / 4;
    const cardH = Math.round(bodyH * 0.34);

    const logoModes = [
      { label: "Nền trắng tiêu chuẩn", bg: "#FFFFFF", border: "#E3E6E1", tint: null, darkLabel: false },
      { label: "Nền giấy mỹ thuật", bg: soft.hex, border: "#DCE2DA", tint: null, darkLabel: false },
      { label: "Nền thương hiệu đậm", bg: deep.hex, border: deep.hex, tint: "#F7F4EC", darkLabel: true },
      { label: "Nền tối ánh kim", bg: "#141614", border: "#262926", tint: "#DEB155", darkLabel: true },
    ];

    logoModes.forEach((mode, idx) => {
      const cx = padX + idx * (cardW + cardGap);
      ctx.fillStyle = mode.bg;
      ctx.beginPath();
      ctx.roundRect(cx, cardsY, cardW, cardH, Math.round(width * 0.011));
      ctx.fill();
      ctx.strokeStyle = mode.border;
      ctx.lineWidth = Math.max(1, width * 0.001);
      ctx.stroke();

      const fit = Math.min((cardW * 0.64) / Math.max(1, bw), (cardH * 0.56) / Math.max(1, bh));
      const dw = bw * fit;
      const dh = bh * fit;
      const lx = cx + (cardW - dw) / 2;
      const ly = cardsY + (cardH * 0.84 - dh) / 2;

      if (idx === 0) {
        const m = Math.round(Math.min(dw, dh) * 0.14);
        ctx.save();
        ctx.strokeStyle = "rgba(13, 79, 9, 0.28)";
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(lx - m, ly - m, dw + m * 2, dh + m * 2);
        ctx.setLineDash([]);
        ctx.restore();
      }

      const tinted = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, mode.tint);
      ctx.drawImage(tinted, bx, by, bw, bh, lx, ly, dw, dh);

      ctx.textAlign = "left";
      ctx.font = `600 ${Math.round(width * 0.0098)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = mode.darkLabel ? "rgba(255,255,255,0.75)" : "#5A625A";
      ctx.fillText(mode.label, cx + cardW * 0.07, cardsY + cardH - cardH * 0.09);
    });

    const sec2Y = cardsY + cardH + Math.round(bodyH * 0.045);
    ctx.textAlign = "left";
    ctx.font = `700 ${titleFs}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#141714";
    ctx.fillText("02. Hệ thống bảng màu thương hiệu (Tự động trích xuất từ Logo)", padX, sec2Y);

    const swY = sec2Y + Math.round(bodyH * 0.04);
    const swW = (contentW - cardGap * 4) / 5;
    const swH = Math.round(bodyH * 0.235);

    swatches.forEach((sw, idx) => {
      const sx = padX + idx * (swW + cardGap);
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(sx, swY, swW, swH, Math.round(width * 0.01));
      ctx.fill();
      ctx.strokeStyle = "#E3E6E1";
      ctx.stroke();

      const blockH = Math.round(swH * 0.52);
      ctx.fillStyle = sw.hex;
      ctx.beginPath();
      ctx.roundRect(sx + 6, swY + 6, swW - 12, blockH - 6, [8, 8, 4, 4]);
      ctx.fill();

      const tx = sx + Math.round(swW * 0.07);
      ctx.textAlign = "left";
      ctx.font = `700 ${Math.round(width * 0.0102)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = "#141714";
      ctx.fillText(sw.role, tx, swY + blockH + swH * 0.14, swW * 0.86);

      ctx.font = `700 ${Math.round(width * 0.012)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = "#0D4F09";
      ctx.fillText(sw.hex, tx, swY + blockH + swH * 0.29);

      ctx.font = `500 ${Math.round(width * 0.0088)}px "JetBrains Mono", monospace`;
      ctx.fillStyle = "#6B736B";
      ctx.fillText(sw.rgbLabel, tx, swY + blockH + swH * 0.41);
    });

    const sec3Y = swY + swH + Math.round(bodyH * 0.036);
    const botH = padTop + contentH - sec3Y;
    const colW = (contentW - cardGap) / 2;

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(padX, sec3Y, colW, botH, Math.round(width * 0.011));
    ctx.fill();
    ctx.strokeStyle = "#E3E6E1";
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = `700 ${Math.round(width * 0.011)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#141714";
    ctx.fillText("03. Hệ thống chữ viết khuyến nghị", padX + hPadX * 0.7, sec3Y + botH * 0.24);
    ctx.font = `800 ${Math.round(width * 0.022)}px "Outfit", sans-serif`;
    ctx.fillStyle = primary.hex;
    ctx.fillText("Aa Bb Cc · Outfit / Jakarta Sans", padX + hPadX * 0.7, sec3Y + botH * 0.56, colW - hPadX * 1.4);
    ctx.font = `500 ${Math.round(width * 0.011)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#4F574F";
    ctx.fillText(
      "Tiêu đề: Outfit Bold · Nội dung: Plus Jakarta Sans · Số bảng giá: JetBrains Mono",
      padX + hPadX * 0.7,
      sec3Y + botH * 0.82,
      colW - hPadX * 1.4
    );

    const rx = padX + colW + cardGap;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(rx, sec3Y, colW, botH, Math.round(width * 0.011));
    ctx.fill();
    ctx.strokeStyle = "#E3E6E1";
    ctx.stroke();

    ctx.font = `700 ${Math.round(width * 0.011)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#141714";
    ctx.fillText("04. Hướng dẫn in ấn & hiển thị số", rx + hPadX * 0.7, sec3Y + botH * 0.24);
    ctx.font = `500 ${Math.round(width * 0.011)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#3F473F";
    ctx.fillText(
      "• Giữ khoảng trống an toàn tối thiểu 14% xung quanh viền Logo.",
      rx + hPadX * 0.7,
      sec3Y + botH * 0.54,
      colW - hPadX * 1.4
    );
    ctx.fillText(
      "• Dùng bản trắng ngà / vàng kim trên nền tối; giữ nguyên tỷ lệ khung gốc.",
      rx + hPadX * 0.7,
      sec3Y + botH * 0.8,
      colW - hPadX * 1.4
    );
  } else if (pageIndex === 2) {
    // PAGE 2: Extended Color System & Usage Ratio
    ctx.textAlign = "left";
    ctx.font = `700 ${Math.round(width * 0.016)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#141714";
    ctx.fillText("Hệ thống Bảng màu Thương hiệu & Tỷ lệ ứng dụng 60-30-10", padX, bodyTop + 10);

    const gridTop = bodyTop + Math.round(bodyH * 0.08);
    const cardW = (contentW - cardGap * 4) / 5;
    const cardH = Math.round(bodyH * 0.56);
    const ratios = ["30% Nhận diện", "10% Điểm nhấn", "Nền tối VIP", "60% Nền sáng", "Chữ & Biểu mẫu"];

    swatches.forEach((sw, idx) => {
      const sx = padX + idx * (cardW + cardGap);
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(sx, gridTop, cardW, cardH, 16);
      ctx.fill();
      ctx.strokeStyle = "#E3E6E1";
      ctx.stroke();

      const swatchH = Math.round(cardH * 0.62);
      ctx.fillStyle = sw.hex;
      ctx.beginPath();
      ctx.roundRect(sx + 10, gridTop + 10, cardW - 20, swatchH - 10, [12, 12, 6, 6]);
      ctx.fill();

      ctx.textAlign = "left";
      ctx.fillStyle = sw.isDark ? "#FFFFFF" : "#141714";
      ctx.font = `700 ${Math.round(width * 0.0115)}px "JetBrains Mono", monospace`;
      ctx.fillText(ratios[idx] ?? "", sx + 22, gridTop + swatchH - 22);

      const tx = sx + 18;
      ctx.fillStyle = "#141714";
      ctx.font = `700 ${Math.round(width * 0.0125)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(sw.role, tx, gridTop + swatchH + cardH * 0.1, cardW - 36);

      ctx.fillStyle = primary.hex;
      ctx.font = `700 ${Math.round(width * 0.015)}px "JetBrains Mono", monospace`;
      ctx.fillText(sw.hex, tx, gridTop + swatchH + cardH * 0.21);

      ctx.fillStyle = "#5A625A";
      ctx.font = `500 ${Math.round(width * 0.0105)}px "JetBrains Mono", monospace`;
      ctx.fillText(sw.rgbLabel, tx, gridTop + swatchH + cardH * 0.3);
    });

    // Bottom proportional color bar
    const barY = gridTop + cardH + Math.round(bodyH * 0.08);
    const barH = Math.round(bodyH * 0.2);
    const segments = [
      { frac: 0.56, hex: soft.hex, label: "60% Nền sáng thoáng", dark: false },
      { frac: 0.3, hex: primary.hex, label: "30% Màu thương hiệu", dark: true },
      { frac: 0.14, hex: swatches[1].hex, label: "10% Điểm nhấn", dark: swatches[1].isDark },
    ];
    let curX = padX;
    segments.forEach((seg) => {
      const w = contentW * seg.frac;
      ctx.fillStyle = seg.hex;
      ctx.fillRect(curX, barY, w, barH);
      ctx.textAlign = "center";
      ctx.fillStyle = seg.dark ? "#FFFFFF" : "#141714";
      ctx.font = `700 ${Math.round(width * 0.012)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(seg.label, curX + w * 0.5, barY + barH * 0.5);
      curX += w;
    });
  } else if (pageIndex === 3) {
    // PAGE 3: Typography Specimen & Safe Clear-Space Grid
    ctx.textAlign = "left";
    ctx.font = `700 ${Math.round(width * 0.016)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#141714";
    ctx.fillText("Hệ thống Chữ viết (Typography) & Lưới khoảng trống an toàn", padX, bodyTop + 10);

    const gridTop = bodyTop + Math.round(bodyH * 0.08);
    const colW = (contentW - cardGap) / 2;
    const panelH = bodyH - Math.round(bodyH * 0.1);

    // Left: Type Hierarchy
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(padX, gridTop, colW, panelH, 16);
    ctx.fill();
    ctx.strokeStyle = "#E3E6E1";
    ctx.stroke();

    const lx = padX + 36;
    ctx.fillStyle = primary.hex;
    ctx.font = `700 ${Math.round(width * 0.011)}px "JetBrains Mono", monospace`;
    ctx.fillText("DISPLAY · OUTFIT BOLD", lx, gridTop + panelH * 0.14);

    ctx.fillStyle = "#141714";
    ctx.font = `800 ${Math.round(width * 0.045)}px "Outfit", sans-serif`;
    ctx.fillText("Aa Bb Cc 123", lx, gridTop + panelH * 0.3, colW - 72);

    ctx.fillStyle = "#5A625A";
    ctx.font = `600 ${Math.round(width * 0.014)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("BODY · PLUS JAKARTA SANS", lx, gridTop + panelH * 0.52);
    ctx.fillStyle = "#2C332C";
    ctx.font = `500 ${Math.round(width * 0.0155)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      "Chữ nội dung thân thiện, hỗ trợ đầy đủ dấu tiếng Việt sắc nét",
      lx,
      gridTop + panelH * 0.62,
      colW - 72
    );
    ctx.fillText(
      "trên mọi ấn phẩm in ấn, thực đơn, bảng hiệu và màn hình số.",
      lx,
      gridTop + panelH * 0.7,
      colW - 72
    );

    ctx.fillStyle = primary.hex;
    ctx.font = `700 ${Math.round(width * 0.014)}px "JetBrains Mono", monospace`;
    ctx.fillText("TABULAR · 45.000đ · 07:00 – 22:00 · 1900 6868", lx, gridTop + panelH * 0.86, colW - 72);

    // Right: Clear-space logo blueprint
    const rx = padX + colW + cardGap;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(rx, gridTop, colW, panelH, 16);
    ctx.fill();
    ctx.strokeStyle = "#E3E6E1";
    ctx.stroke();

    const fit = Math.min((colW * 0.56) / Math.max(1, bw), (panelH * 0.52) / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    const cx = rx + (colW - dw) * 0.5;
    const cy = gridTop + (panelH - dh) * 0.5;
    const margin = Math.round(Math.min(dw, dh) * 0.18);

    ctx.save();
    ctx.fillStyle = "rgba(13, 79, 9, 0.05)";
    ctx.fillRect(cx - margin, cy - margin, dw + margin * 2, dh + margin * 2);
    ctx.strokeStyle = primary.hex;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(cx - margin, cy - margin, dw + margin * 2, dh + margin * 2);
    ctx.setLineDash([]);
    ctx.restore();

    ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, cx, cy, dw, dh);
    ctx.textAlign = "center";
    ctx.fillStyle = primary.hex;
    ctx.font = `700 ${Math.round(width * 0.0115)}px "JetBrains Mono", monospace`;
    ctx.fillText("VÙNG AN TOÀN TỐI THIỂU = 18% CHIỀU CAO LOGO", rx + colW * 0.5, gridTop + panelH - 34);
  } else {
    // PAGE 4: Print Specs & Handover Checklist
    ctx.textAlign = "left";
    ctx.font = `700 ${Math.round(width * 0.016)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#141714";
    ctx.fillText("Quy chuẩn In ấn, Định dạng Tệp & Hướng dẫn Bàn giao", padX, bodyTop + 10);

    const gridTop = bodyTop + Math.round(bodyH * 0.08);
    const cardW = (contentW - cardGap) / 2;
    const cardH = (bodyH - Math.round(bodyH * 0.1) - cardGap) / 2;

    const specs = [
      {
        title: "01. Ấn phẩm in Offset / Kỹ thuật số",
        lines: [
          "• Danh thiếp & Thẻ tích điểm: 90 × 54 mm · Bù xén 3mm · 300 DPI.",
          "• Poster / Standee / Menu: Xuất PNG HD sắc nét, không vỡ hình.",
          "• Giấy khuyên dùng: Couche 300gsm hoặc giấy mỹ thuật không cán bóng.",
        ],
      },
      {
        title: "02. Kênh Mạng xã hội & Màn hình quán",
        lines: [
          "• Avatar 1:1 GIF · Reels/TikTok 9:16 60fps · Màn hình TV 16:9.",
          "• Ảnh bìa Facebook / YouTube / Zalo OA căn sẵn vùng an toàn.",
          "• Sticker 512×512 trong suốt sẵn sàng tải lên Zalo / Telegram.",
        ],
      },
      {
        title: "03. Các lỗi cần tránh khi dùng Logo",
        lines: [
          "• Không kéo giãn sai tỷ lệ, không xoay nghiêng tùy tiện.",
          "• Không đặt logo màu đậm lên nền ảnh tối chưa phủ lớp tối.",
          "• Không tự ý thay đổi bảng màu thương hiệu ngoài quy chuẩn.",
        ],
      },
      {
        title: "04. Liên hệ & Lưu trữ tệp gốc",
        lines: [
          `• Thương hiệu: ${cfg.brandName.trim() || "ROAR COFFEE"}`,
          `• Liên hệ: ${cfg.contactInfo.trim() || "roarcoffee.vn · Hotline 1900 6868"}`,
          "• Lưu trữ bản sao dự án (.roar.json) để chỉnh sửa nhanh bất kỳ lúc nào.",
        ],
      },
    ];

    specs.forEach((sp, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const sx = padX + col * (cardW + cardGap);
      const sy = gridTop + row * (cardH + cardGap);

      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(sx, sy, cardW, cardH, 16);
      ctx.fill();
      ctx.strokeStyle = "#E3E6E1";
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.fillStyle = primary.hex;
      ctx.font = `700 ${Math.round(width * 0.013)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(sp.title, sx + 28, sy + cardH * 0.22);

      ctx.fillStyle = "#2C332C";
      ctx.font = `500 ${Math.round(width * 0.012)}px "Plus Jakarta Sans", sans-serif`;
      sp.lines.forEach((line, li) => {
        ctx.fillText(line, sx + 28, sy + cardH * (0.44 + li * 0.2), cardW - 56);
      });
    });
  }

  ctx.restore();
}

export async function renderBrandSheetPageToBlob(
  logo: SegmentedLogo,
  cfg: BrandSheetConfig,
  pageIndex = cfg.pageIndex
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1360;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas Brand Sheet.");

  renderBrandSheet(ctx, 1920, 1360, logo, { ...cfg, pageIndex });
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Lỗi xuất Brand Sheet."))),
      "image/png"
    );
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

export async function exportBrandSheetPng(
  logo: SegmentedLogo,
  cfg: BrandSheetConfig
): Promise<void> {
  const blob = await renderBrandSheetPageToBlob(logo, cfg, cfg.pageIndex);
  triggerDownload(blob, `roar-brand-guideline-trang-${cfg.pageIndex}.png`);
}

export async function exportMultiPageBrandBookZip(
  logo: SegmentedLogo,
  cfg: BrandSheetConfig
): Promise<void> {
  const zip = new JSZip();
  const pageCount = Math.max(1, Math.min(4, cfg.wordLayout.totalPages || 4));
  const dataUrls: string[] = [];

  for (let p = 1; p <= pageCount; p++) {
    const blob = await renderBrandSheetPageToBlob(logo, cfg, p);
    zip.file(`0${p}-brand-guideline-trang-${p}.png`, blob);
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ""));
      reader.readAsDataURL(blob);
    });
    dataUrls.push(dataUrl);
  }

  // Also include a ready-to-print A4 Landscape HTML document so client can Ctrl+P -> Save PDF directly
  const htmlDoc = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${cfg.brandName || "ROAR COFFEE"} — Brand Guideline (${pageCount} trang)</title>
<style>
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #ECEEEB; font-family: system-ui, sans-serif; }
  .toolbar { position: sticky; top: 0; background: #141714; color: #fff; padding: 12px 20px; display: flex; align-items: center; justify-content: space-between; z-index: 10; }
  .toolbar button { background: #0D4F09; color: #fff; border: 0; padding: 8px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; }
  .sheet { width: 297mm; height: 210mm; margin: 16px auto; background: #fff; box-shadow: 0 8px 28px rgba(0,0,0,0.12); page-break-after: always; overflow: hidden; }
  .sheet img { width: 100%; height: 100%; object-fit: contain; display: block; }
  @media print {
    body { background: #fff; }
    .toolbar { display: none; }
    .sheet { margin: 0; box-shadow: none; width: 100vw; height: 100vh; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <strong>${cfg.brandName || "ROAR COFFEE"} · Bộ Quy Chuẩn Nhận Diện (${pageCount} trang · Đánh số Header/Footer chuẩn Word)</strong>
    <button onclick="window.print()">In / Lưu thành PDF (A4 Ngang)</button>
  </div>
  ${dataUrls.map((src, i) => `<section class="sheet"><img src="${src}" alt="Trang ${i + 1}" /></section>`).join("\n")}
</body>
</html>`;

  zip.file("IN-PDF-BO-QUY-CHUAN-A4.html", htmlDoc);
  const zipBlob = await zip.generateAsync({ type: "blob" });
  triggerDownload(zipBlob, `roar-brand-book-${pageCount}-trang.zip`);
}
