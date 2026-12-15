import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";
import { downloadBlobFile } from "./logoImageLabEngine";
import { buildMultiPagePdfBlob } from "./pdfExifPosterEngine";

/* ============================================================================
 * 1. MENU QUÁN & BẢNG GIÁ DỊCH VỤ (300 DPI A4 / A3 / TV 16:9 / ĐỂ BÀN)
 * ============================================================================ */

export type MenuFormatId = "a4" | "a3" | "tv-16x9" | "table-tent";
export type MenuThemeId =
  | "coffee-craft"
  | "tea-pastel"
  | "bistro-dark"
  | "spa-ivory"
  | "shop-clean";

export interface MenuThemeSpec {
  id: MenuThemeId;
  label: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
  border: string;
  dark: boolean;
}

export const MENU_THEMES: MenuThemeSpec[] = [
  {
    id: "coffee-craft",
    label: "Cà phê Mộc",
    bg: "#F8F4EC",
    surface: "#FFFDF9",
    ink: "#1E1915",
    muted: "#6B5E52",
    accent: "#0D4F09",
    badgeBg: "#0D4F09",
    badgeText: "#FFFFFF",
    border: "#DFD5C5",
    dark: false,
  },
  {
    id: "tea-pastel",
    label: "Trà sữa Tươi",
    bg: "#FFF7F2",
    surface: "#FFFFFF",
    ink: "#261B1A",
    muted: "#7A6260",
    accent: "#C84B31",
    badgeBg: "#C84B31",
    badgeText: "#FFFFFF",
    border: "#F0DBD1",
    dark: false,
  },
  {
    id: "bistro-dark",
    label: "Nhà hàng Sang",
    bg: "#151715",
    surface: "#1E221E",
    ink: "#F6F3EC",
    muted: "#ABA79B",
    accent: "#D9A441",
    badgeBg: "#D9A441",
    badgeText: "#151715",
    border: "#323832",
    dark: true,
  },
  {
    id: "spa-ivory",
    label: "Spa & Nail",
    bg: "#F6F4F0",
    surface: "#FFFFFF",
    ink: "#262825",
    muted: "#737A71",
    accent: "#5D7A64",
    badgeBg: "#5D7A64",
    badgeText: "#FFFFFF",
    border: "#E1DFD8",
    dark: false,
  },
  {
    id: "shop-clean",
    label: "Shop Hiện đại",
    bg: "#FFFFFF",
    surface: "#F7F8F5",
    ink: "#141714",
    muted: "#5A635A",
    accent: "#0D4F09",
    badgeBg: "#141714",
    badgeText: "#FFFFFF",
    border: "#DCE1DA",
    dark: false,
  },
];

export const MENU_FORMATS: Array<{
  id: MenuFormatId;
  label: string;
  previewW: number;
  previewH: number;
  printW: number;
  printH: number;
}> = [
  { id: "a4", label: "Menu A4 Đứng", previewW: 900, previewH: 1272, printW: 2480, printH: 3508 },
  { id: "tv-16x9", label: "Menu TV 16:9", previewW: 1280, previewH: 720, printW: 2560, printH: 1440 },
  { id: "table-tent", label: "Menu Để bàn", previewW: 840, previewH: 1260, printW: 1800, printH: 2700 },
  { id: "a3", label: "Poster A3", previewW: 960, previewH: 1358, printW: 2480, printH: 3508 },
];

export interface MenuPresetData {
  id: string;
  label: string;
  theme: MenuThemeId;
  title: string;
  subtitle: string;
  promoBanner: string;
  rawItems: string;
}

export const MENU_STARTER_PRESETS: MenuPresetData[] = [
  {
    id: "coffee",
    label: "Quán Cà Phê",
    theme: "coffee-craft",
    title: "MENU ĐỒ UỐNG",
    subtitle: "Hạt Arabica & Robusta rang mộc mỗi sáng",
    promoBanner: "COMBO SÁNG: CÀ PHÊ + BÁNH NGỌT CHỈ 59K (7:00 – 10:30)",
    rawItems: `# CÀ PHÊ ĐẶC SẢN
Cà Phê Muối Kem Béo | 39.000đ | Cà phê phin đậm vị cùng lớp kem muối mặn ngọt | BEST
Bạc Xỉu Hạnh Nhân | 35.000đ | Sữa tươi béo ngậy, hương hạnh nhân rang thơm | HOT
Cold Brew Cam Sả | 45.000đ | Ủ lạnh 18 giờ thanh mát, ít đắng | MỚI
Espresso Sữa Đá | 32.000đ | Chiết xuất máy Ý chuẩn đậm đà

# TRÀ TRÁI CÂY & MATCHA
Trà Đào Cam Sả | 42.000đ | Đào miếng giòn ngọt, hương sả dịu nhẹ | BEST
Matcha Latte Uji | 49.000đ | Bột matcha Nhật thượng hạng & sữa yến mạch | MỚI
Trà Vải Hoa Hồng | 42.000đ | Vải thiều mọng nước, thơm dịu cánh hồng
Trà Chanh Mật Ong | 32.000đ | Giải khát mát lạnh tức thì`,
  },
  {
    id: "milktea",
    label: "Trà Sữa & Ăn Vặt",
    theme: "tea-pastel",
    title: "TRÀ SỮA & TOPPING",
    subtitle: "Size M · Size L (+7K) · Tùy chọn đường & đá",
    promoBanner: "MUA 2 LY SIZE L TẶNG 1 PHẦN TRÂN CHÂU HOÀNG KIM",
    rawItems: `# TRÀ SỮA SIGNATURE
Trà Sữa Ô Long Nướng | 38.000đ | Thơm mùi lá trà rang, vị béo thanh | BEST
Sữa Tươi Trân Châu Đường Đen | 42.000đ | Trân châu nấu nóng mỗi 2 giờ | HOT
Trà Sữa Kem Cheese | 45.000đ | Phủ lớp kem phô mai mặn béo mịn
Trà Sữa Thái Xanh | 32.000đ | Hương trà Thái đậm đà giải nhiệt

# TOPPING & BÁNH KÈM
Trân Châu Trắng / Đen | 8.000đ | Giòn dai nấu mới trong ngày
Pudding Trứng / Phô Mai Tươi | 10.000đ | Mềm mịn tan ngay đầu lưỡi
Bánh Tráng Trộn Bơ Tỏi | 28.000đ | Đậm vị ăn vặt siêu cuốn | BEST
Khoai Tây Lắc Phô Mai | 30.000đ | Chiên giòn rụm nóng hổi`,
  },
  {
    id: "restaurant",
    label: "Quán Ăn / Bistro",
    theme: "bistro-dark",
    title: "THỰC ĐƠN ĐẶC BIỆT",
    subtitle: "Nguyên liệu tươi mới chế biến ngay khi gọi món",
    promoBanner: "GIẢM 15% HÓA ĐƠN NHÓM TỪ 4 KHÁCH · ĐẶT BÀN TRƯỚC",
    rawItems: `# MÓN CHÍNH NỔI BẬT
Bò Bít Tết Sốt Tiêu Đen | 165.000đ | Thăn ngoại Úc áp chảo kèm khoai nghiền | BEST
Cơm Chiên Hải Sản Trứng Muối | 89.000đ | Tôm mực tươi, hạt cơm tơi thơm
Mì Ý Sốt Kem Nấm Truffle | 125.000đ | Sợi mì tươi béo ngậy chuẩn vị Ý | MỚI
Sườn Nướng Mật Ong (Size M) | 189.000đ | Nướng chậm 4 giờ mềm róc xương | HOT

# KHAI VỊ & ĐỒ UỐNG
Salad Cá Hồi Sốt Mè Rang | 95.000đ | Rau hữu cơ giòn mát, cá hồi Na Uy
Súp Bí Đỏ Kem Tươi | 55.000đ | Ăn kèm bánh mì bơ tỏi nướng giòn
Soda Chanh Dây Bạc Hà | 45.000đ | Thanh mát giải ngấy hoàn hảo`,
  },
  {
    id: "spa",
    label: "Spa & Tiệm Nail",
    theme: "spa-ivory",
    title: "BẢNG GIÁ DỊCH VỤ",
    subtitle: "Chăm sóc thư giãn chuyên sâu · Mỹ phẩm chính hãng",
    promoBanner: "ƯU ĐÃI KHÁCH MỚI: GIẢM 20% COMBO GỘI ĐẦU + MASSAGE CỔ VAI GÁY",
    rawItems: `# CHĂM SÓC DA & THƯ GIÃN
Gội Đầu Dưỡng Sinh 60 Phút | 189.000đ | Thảo dược thiên nhiên & bấm huyệt thư giãn | BEST
Chăm Sóc Da Cấp Ẩm Chuyên Sâu | 320.000đ | Làm sạch sâu, điện di tinh chất HA | HOT
Massage Body Đá Nóng 75 Phút | 350.000đ | Giảm đau mỏi cơ, lưu thông khí huyết

# NAIL & LÀM ĐẸP
Sơn Gel Trơn Cao Cấp | 120.000đ | Nhặt da sạch, sơn bền bóng 3–4 tuần | BEST
Đắp Gel / Nối Móng Tự Nhiên | 260.000đ | Form móng thanh mảnh theo yêu cầu
Uốn Mi Collagen Keratin | 180.000đ | Cong tự nhiên không gây khô mi | MỚI`,
  },
  {
    id: "shop",
    label: "Bảng Giá Shop",
    theme: "shop-clean",
    title: "BẢNG GIÁ BÁN LẺ & SỈ",
    subtitle: "Đổi trả miễn phí 7 ngày · Giao hỏa tốc nội thành 2H",
    promoBanner: "FREESHIP TOÀN QUỐC CHO ĐƠN HÀNG TỪ 299.000Đ",
    rawItems: `# SẢN PHẨM BÁN CHẠY
Áo Thun Cotton 250GSM Form Boxy | 199.000đ | Vải dày mát, không xù lông (Size S–XXL) | BEST
Quần Ống Suông Vải Tuyết Mưa | 269.000đ | Tôn dáng, đứng form đi làm & đi chơi | HOT
Túi Tote Canvas Đeo Chéo | 149.000đ | Chống thấm nhẹ, đựng vừa laptop 14 inch | MỚI

# GÓI COMBO TIẾT KIỆM
Combo 2 Áo Thun Bất Kỳ | 359.000đ | Tiết kiệm 39.000đ + Tặng túi vải
Combo Set Đi Làm (Áo + Quần) | 429.000đ | Phối sẵn màu chuẩn xu hướng | BEST`,
  },
];

export interface MenuConfig {
  format: MenuFormatId;
  theme: MenuThemeId;
  brandName: string;
  title: string;
  subtitle: string;
  promoBanner: string;
  hotline: string;
  address: string;
  qrUrl: string;
  qrLabel: string;
  showQr: boolean;
  rawItems: string;
}

interface ParsedMenuSection {
  heading: string;
  items: Array<{
    name: string;
    price: string;
    desc: string;
    tag: string;
  }>;
}

export function parseMenuSections(raw: string): ParsedMenuSection[] {
  const lines = raw.split(/\r?\n/);
  const sections: ParsedMenuSection[] = [];
  let current: ParsedMenuSection = { heading: "DANH SÁCH NỔI BẬT", items: [] };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      if (current.items.length > 0) sections.push(current);
      current = { heading: line.replace(/^#+\s*/, "").trim() || "MỤC CHÍNH", items: [] };
      continue;
    }
    const parts = line.split("|").map((p) => p.trim());
    if (!parts[0]) continue;
    current.items.push({
      name: parts[0],
      price: parts[1] || "",
      desc: parts[2] || "",
      tag: parts[3] || "",
    });
  }
  if (current.items.length > 0) sections.push(current);
  return sections;
}

export async function renderMenuCanvas(
  cfg: MenuConfig,
  logo: SegmentedLogo | null,
  highRes = false
): Promise<HTMLCanvasElement> {
  const fmt = MENU_FORMATS.find((f) => f.id === cfg.format) ?? MENU_FORMATS[0];
  const theme = MENU_THEMES.find((t) => t.id === cfg.theme) ?? MENU_THEMES[0];
  const w = highRes ? fmt.printW : fmt.previewW;
  const h = highRes ? fmt.printH : fmt.previewH;
  const s = w / fmt.previewW;

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const isLandscape = w > h;
  const pad = Math.round((isLandscape ? 42 : 48) * s);

  // Background & crisp editorial frame
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative double border
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = Math.max(1.5, 2 * s);
  ctx.strokeRect(pad * 0.45, pad * 0.45, w - pad * 0.9, h - pad * 0.9);

  // Top Header Zone
  const headerTop = pad;
  const logoSize = Math.round((isLandscape ? 58 : 74) * s);
  let headerTextX = pad;

  if (logo) {
    const tinted = theme.dark
      ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF")
      : logo.fullCanvas;
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(logoSize / Math.max(1, bw), logoSize / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, pad, headerTop, dw, dh);
    headerTextX = pad + dw + 18 * s;
  }

  ctx.textBaseline = "top";
  ctx.textAlign = "left";

  // Brand micro-kicker
  ctx.fillStyle = theme.accent;
  ctx.font = `700 ${Math.round(13 * s)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), headerTextX, headerTop + 2 * s);

  // Main Menu Title
  ctx.fillStyle = theme.ink;
  ctx.font = `800 ${Math.round((isLandscape ? 32 : 38) * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(cfg.title || "MENU ĐỒ UỐNG", headerTextX, headerTop + 20 * s);

  // Subtitle
  if (cfg.subtitle.trim()) {
    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(13 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(cfg.subtitle.trim(), headerTextX, headerTop + (isLandscape ? 56 : 64) * s);
  }

  // Optional QR Code on top-right for TV or bottom-right for Print
  let qrCanvas: HTMLCanvasElement | null = null;
  if (cfg.showQr && cfg.qrUrl.trim()) {
    qrCanvas = await ensureQrReady(cfg.qrUrl.trim(), theme.dark ? "#151715" : theme.ink, "#FFFFFF");
  }

  if (isLandscape && qrCanvas) {
    const qSize = Math.round(74 * s);
    const qx = w - pad - qSize;
    const qy = headerTop - 4 * s;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(qx - 6 * s, qy - 6 * s, qSize + 12 * s, qSize + 12 * s, 10 * s);
    ctx.fill();
    ctx.drawImage(qrCanvas, qx, qy, qSize, qSize);
    if (cfg.qrLabel.trim()) {
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(10 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(cfg.qrLabel.trim(), qx - 14 * s, qy + qSize * 0.42);
      ctx.textAlign = "left";
    }
  }

  // Promo strip
  let contentTop = headerTop + (isLandscape ? 88 : 104) * s;
  if (cfg.promoBanner.trim()) {
    const stripH = Math.round(34 * s);
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(pad, contentTop, w - pad * 2, stripH, 8 * s);
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.font = `700 ${Math.round(12.5 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(cfg.promoBanner.trim().slice(0, 92), w / 2, contentTop + stripH / 2);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    contentTop += stripH + 22 * s;
  } else {
    ctx.fillStyle = theme.border;
    ctx.fillRect(pad, contentTop - 6 * s, w - pad * 2, Math.max(1, 1.5 * s));
    contentTop += 14 * s;
  }

  // Footer reservation
  const footerH = Math.round((isLandscape ? 54 : cfg.showQr ? 114 : 68) * s);
  const contentBottom = h - pad - footerH;
  const sections = parseMenuSections(cfg.rawItems);
  const totalItems = sections.reduce((acc, sec) => acc + sec.items.length, 0);
  const useTwoCols = isLandscape || (sections.length >= 2 && totalItems > 8);

  const drawSection = (
    sec: ParsedMenuSection,
    colX: number,
    startY: number,
    colW: number,
    maxY: number
  ): number => {
    let y = startY;
    if (y > maxY - 40 * s) return y;

    // Section heading with accent bar
    ctx.fillStyle = theme.accent;
    ctx.fillRect(colX, y + 3 * s, 4 * s, 16 * s);
    ctx.font = `800 ${Math.round(16 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(sec.heading.toUpperCase(), colX + 12 * s, y);
    y += 28 * s;

    ctx.fillStyle = theme.border;
    ctx.fillRect(colX, y - 5 * s, colW, Math.max(1, s));

    const itemFontSize = Math.round((useTwoCols ? 14.5 : 17) * s);
    const descFontSize = Math.round((useTwoCols ? 11.5 : 13) * s);

    for (const item of sec.items) {
      if (y > maxY - 24 * s) break;

      // Item name + optional tag badge
      ctx.fillStyle = theme.ink;
      ctx.font = `700 ${itemFontSize}px "Plus Jakarta Sans", sans-serif`;
      const nameText = item.name;
      ctx.fillText(nameText, colX, y);
      const nameW = ctx.measureText(nameText).width;

      if (item.tag) {
        const tagText = item.tag.toUpperCase().slice(0, 10);
        ctx.font = `700 ${Math.round(9.5 * s)}px "Plus Jakarta Sans", sans-serif`;
        const tw = ctx.measureText(tagText).width + 12 * s;
        const th = Math.round(16 * s);
        const tx = Math.min(colX + nameW + 8 * s, colX + colW - 110 * s);
        if (tx > colX + nameW + 4 * s) {
          ctx.fillStyle = theme.badgeBg;
          ctx.beginPath();
          ctx.roundRect(tx, y + 1 * s, tw, th, 4 * s);
          ctx.fill();
          ctx.fillStyle = theme.badgeText;
          ctx.textBaseline = "middle";
          ctx.fillText(tagText, tx + 6 * s, y + 1 * s + th / 2);
          ctx.textBaseline = "top";
        }
      }

      // Price right-aligned
      if (item.price) {
        ctx.fillStyle = theme.accent;
        ctx.font = `800 ${itemFontSize}px "JetBrains Mono", "Plus Jakarta Sans", monospace`;
        ctx.textAlign = "right";
        ctx.fillText(item.price, colX + colW, y);
        ctx.textAlign = "left";
      }

      y += itemFontSize + 5 * s;

      if (item.desc) {
        ctx.fillStyle = theme.muted;
        ctx.font = `400 ${descFontSize}px "Plus Jakarta Sans", sans-serif`;
        const clippedDesc =
          item.desc.length > (useTwoCols ? 54 : 84)
            ? `${item.desc.slice(0, useTwoCols ? 53 : 83)}…`
            : item.desc;
        ctx.fillText(clippedDesc, colX, y);
        y += descFontSize + 10 * s;
      } else {
        y += 8 * s;
      }

      // Dotted divider
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = Math.max(1, s);
      ctx.setLineDash([3 * s, 4 * s]);
      ctx.beginPath();
      ctx.moveTo(colX, y - 3 * s);
      ctx.lineTo(colX + colW, y - 3 * s);
      ctx.stroke();
      ctx.setLineDash([]);
      y += 8 * s;
    }

    return y + 12 * s;
  };

  if (useTwoCols) {
    const gap = Math.round(36 * s);
    const colW = (w - pad * 2 - gap) / 2;
    let leftY = contentTop;
    let rightY = contentTop;
    sections.forEach((sec, idx) => {
      if (idx % 2 === 0 || rightY >= leftY) {
        leftY = drawSection(sec, pad, leftY, colW, contentBottom);
      } else {
        rightY = drawSection(sec, pad + colW + gap, rightY, colW, contentBottom);
      }
    });
  } else {
    let curY = contentTop;
    for (const sec of sections) {
      curY = drawSection(sec, pad, curY, w - pad * 2, contentBottom);
    }
  }

  // Footer Zone (Contact + Print QR)
  const footerY = h - pad - footerH + 10 * s;
  ctx.fillStyle = theme.border;
  ctx.fillRect(pad, footerY, w - pad * 2, Math.max(1, 1.5 * s));

  const infoY = footerY + 14 * s;
  ctx.fillStyle = theme.ink;
  ctx.font = `700 ${Math.round(13.5 * s)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(cfg.hotline || "Hotline đặt hàng: 1900 6868", pad, infoY);
  if (cfg.address.trim()) {
    ctx.fillStyle = theme.muted;
    ctx.font = `400 ${Math.round(12 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(cfg.address.trim(), pad, infoY + 21 * s);
  }

  if (!isLandscape && qrCanvas) {
    const qSize = Math.round(82 * s);
    const qx = w - pad - qSize;
    const qy = footerY + 12 * s;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(qx - 5 * s, qy - 5 * s, qSize + 10 * s, qSize + 10 * s, 8 * s);
    ctx.fill();
    ctx.drawImage(qrCanvas, qx, qy, qSize, qSize);
    if (cfg.qrLabel.trim()) {
      ctx.fillStyle = theme.muted;
      ctx.font = `600 ${Math.round(11 * s)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(cfg.qrLabel.trim(), qx - 14 * s, qy + qSize * 0.44);
      ctx.textAlign = "left";
    }
  }

  return canvas;
}

export async function exportMenuAsPdf(
  cfg: MenuConfig,
  logo: SegmentedLogo | null
): Promise<void> {
  const highResCanvas = await renderMenuCanvas(cfg, logo, true);
  const isLandscape = highResCanvas.width > highResCanvas.height;
  const pdfBlob = await buildMultiPagePdfBlob(
    [
      {
        id: "menu-page-1",
        name: "menu.png",
        source: highResCanvas,
        previewUrl: "",
        rotationDeg: 0,
        originalBytes: 0,
      },
    ],
    {
      pageMode: isLandscape ? "a4-landscape" : "a4-portrait",
      marginPx: 0,
      showPageNumbers: false,
      brandFooter: "",
      jpegQuality: 0.93,
    }
  );
  downloadBlobFile(pdfBlob, `menu-${cfg.format}-${Date.now()}.pdf`);
}

/* ============================================================================
 * 2. TEM DÁN LY, TEM MÃ VẠCH BARCODE & THẺ CẢM ƠN (A4 DECAL 300 DPI / IN NHIỆT)
 * ============================================================================ */

export type LabelModeId = "cup-sticker" | "barcode-tag" | "thank-you";
export type LabelShapeId = "circle" | "rounded-rect";

export interface ShopLabelConfig {
  mode: LabelModeId;
  shape: LabelShapeId;
  brandName: string;
  accentColor: string;
  bgColor: string;
  // Cup sticker fields
  cupHeadline: string;
  cupSubline: string;
  hotline: string;
  qrUrl: string;
  // Barcode tag fields
  productName: string;
  skuCode: string;
  priceText: string;
  mfgExpText: string;
  // Thank-you card fields
  thankTitle: string;
  thankMessage: string;
  voucherCode: string;
  reviewQrLabel: string;
}

/** Deterministic high-contrast Code128-style visual barcode bars for thermal & A4 labels */
function drawBarcodeBars(
  ctx: CanvasRenderingContext2D,
  code: string,
  x: number,
  y: number,
  w: number,
  h: number,
  inkColor: string
): void {
  const clean = (code || "8936012345678").trim().toUpperCase();
  const bits: number[] = [1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0]; // Start pattern
  for (let i = 0; i < clean.length; i++) {
    const ch = clean.charCodeAt(i);
    // 11-module balanced bar encoding per char
    bits.push(
      1,
      (ch >> 0) & 1,
      0,
      1,
      (ch >> 1) & 1,
      (ch >> 2) & 1,
      0,
      1,
      (ch >> 3) & 1,
      0,
      (ch >> 4) & 1
    );
  }
  bits.push(1, 1, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1); // Stop pattern

  const modW = w / bits.length;
  ctx.fillStyle = inkColor;
  for (let i = 0; i < bits.length; i++) {
    if (bits[i]) {
      ctx.fillRect(x + i * modW, y, Math.max(1, modW + 0.2), h);
    }
  }
}

export async function renderSingleLabelCanvas(
  cfg: ShopLabelConfig,
  logo: SegmentedLogo | null
): Promise<HTMLCanvasElement> {
  const c = document.createElement("canvas");
  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";
  const bg = /^#[0-9a-fA-F]{6}$/.test(cfg.bgColor) ? cfg.bgColor : "#FFFFFF";

  if (cfg.mode === "cup-sticker") {
    c.width = 720;
    c.height = 720;
    const ctx = c.getContext("2d");
    if (!ctx) return c;

    ctx.save();
    if (cfg.shape === "circle") {
      ctx.beginPath();
      ctx.arc(360, 360, 344, 0, Math.PI * 2);
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.roundRect(16, 16, 688, 688, 64);
      ctx.clip();
    }

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 720, 720);

    // Outer double brand ring
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    if (cfg.shape === "circle") {
      ctx.beginPath();
      ctx.arc(360, 360, 326, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(360, 360, 306, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(32, 32, 656, 656, 52);
      ctx.stroke();
    }

    // Logo top center
    if (logo) {
      const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
      const fit = Math.min(220 / Math.max(1, bw), 160 / Math.max(1, bh));
      const dw = bw * fit;
      const dh = bh * fit;
      ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, 360 - dw / 2, 86, dw, dh);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = accent;
    ctx.font = '800 34px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase().slice(0, 22), 360, 266);

    ctx.fillStyle = "#141714";
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.cupHeadline || "CHUẨN VỊ RANG MỘC").slice(0, 30), 360, 314);

    if (cfg.qrUrl.trim()) {
      const qr = await ensureQrReady(cfg.qrUrl.trim(), "#141714", "#FFFFFF");
      if (qr) {
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(272, 364, 176, 176, 16);
        ctx.fill();
        ctx.strokeStyle = "#E3E6E1";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.drawImage(qr, 284, 376, 152, 152);
      }
    }

    ctx.fillStyle = "#4F574F";
    ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.cupSubline || "Quét đặt món · Freeship 2km").slice(0, 32), 360, 558);

    ctx.fillStyle = accent;
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.fillText((cfg.hotline || "1900 6868").slice(0, 24), 360, 594);

    ctx.restore();
    return c;
  }

  if (cfg.mode === "barcode-tag") {
    // Thermal 80x50mm ratio (800x500px crisp 300 DPI)
    c.width = 800;
    c.height = 500;
    const ctx = c.getContext("2d");
    if (!ctx) return c;

    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, 800, 500, 24);
    ctx.fill();

    ctx.strokeStyle = "#141714";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 12, 776, 476, 18);
    ctx.stroke();

    // Top brand bar
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(24, 24, 752, 68, 12);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = '800 28px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase().slice(0, 24), 46, 58);

    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillText(cfg.hotline || "1900 6868", 754, 58);

    // Product name
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#141714";
    ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((cfg.productName || "Cà Phê Hạt Arabica 500g").slice(0, 32), 40, 114);

    // Price pill-like crisp box
    ctx.fillStyle = "#141714";
    ctx.font = '800 50px "JetBrains Mono", monospace';
    ctx.fillText((cfg.priceText || "185.000đ").slice(0, 16), 40, 168);

    ctx.fillStyle = "#5E665E";
    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "right";
    ctx.fillText((cfg.mfgExpText || "NSX: 15/12/2026 · HSD: 12 tháng").slice(0, 36), 760, 190);

    // Divider
    ctx.fillStyle = "#E3E6E1";
    ctx.fillRect(40, 244, 720, 2);

    // Scannable-style barcode
    drawBarcodeBars(ctx, cfg.skuCode || "8936012345678", 70, 266, 660, 146, "#141714");

    ctx.textAlign = "center";
    ctx.fillStyle = "#141714";
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText((cfg.skuCode || "8936012345678").trim(), 400, 426);

    return c;
  }

  // Thank-You Card (5-Star Parcel Insert 1050x700px)
  c.width = 1050;
  c.height = 700;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1050, 700);

  // Left accent band
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 28, 700);

  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 1014, 664);

  // Header logo + brand
  let textStartY = 66;
  if (logo) {
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(110 / Math.max(1, bw), 84 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, 72, 54, dw, dh);
    ctx.fillStyle = accent;
    ctx.font = '800 22px "Outfit", sans-serif';
    ctx.textBaseline = "middle";
    ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), 72 + dw + 16, 54 + dh / 2);
    textStartY = 54 + dh + 28;
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#141714";
  ctx.font = '800 48px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.thankTitle || "CẢM ƠN BẠN ĐÃ ĐẶT HÀNG!").slice(0, 28), 72, textStartY);

  // 5 golden stars
  ctx.fillStyle = "#E59A1A";
  ctx.font = '700 32px sans-serif';
  ctx.fillText("★  ★  ★  ★  ★", 72, textStartY + 64);

  // Message wrapped nicely
  ctx.fillStyle = "#3A423A";
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  const words = (
    cfg.thankMessage ||
    "Mỗi đơn hàng của bạn đều là niềm vui lớn của quán. Nếu hài lòng, hãy tặng shop 1 đánh giá 5 sao để nhận ngay ưu đãi cho lần mua tiếp theo nhé!"
  ).split(/\s+/);
  let line = "";
  let ly = textStartY + 120;
  const maxW = 580;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, 72, ly);
      ly += 36;
      line = word;
      if (ly > 470) break;
    } else {
      line = test;
    }
  }
  if (line && ly <= 470) ctx.fillText(line, 72, ly);

  // Voucher dashed box bottom-left
  ctx.fillStyle = "#F4F7F3";
  ctx.beginPath();
  ctx.roundRect(72, 514, 560, 118, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "#4F574F";
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("QUÀ TẶNG ĐƠN HÀNG TIẾP THEO · NHẬP MÃ:", 98, 534);
  ctx.fillStyle = accent;
  ctx.font = '800 40px "JetBrains Mono", monospace';
  ctx.fillText((cfg.voucherCode || "CAMON10").toUpperCase().slice(0, 18), 98, 568);

  // Right QR Panel
  const qrPanelX = 708;
  ctx.fillStyle = "#FAFBF9";
  ctx.beginPath();
  ctx.roundRect(qrPanelX, 118, 280, 470, 22);
  ctx.fill();
  ctx.strokeStyle = "#E3E6E1";
  ctx.lineWidth = 2;
  ctx.stroke();

  if (cfg.qrUrl.trim()) {
    const qr = await ensureQrReady(cfg.qrUrl.trim(), "#141714", "#FFFFFF");
    if (qr) {
      ctx.drawImage(qr, qrPanelX + 34, 154, 212, 212);
    }
  }

  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.reviewQrLabel || "QUÉT ĐÁNH GIÁ 5★").slice(0, 22), qrPanelX + 140, 396);
  ctx.fillStyle = "#4F574F";
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Hoặc nhắn Zalo hỗ trợ 24/7", qrPanelX + 140, 434);
  ctx.fillStyle = "#141714";
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText((cfg.hotline || "1900 6868").slice(0, 18), qrPanelX + 140, 518);

  return c;
}

export async function exportLabelSheetA4Png(
  cfg: ShopLabelConfig,
  logo: SegmentedLogo | null
): Promise<void> {
  const single = await renderSingleLabelCanvas(cfg, logo);
  const a4 = document.createElement("canvas");
  a4.width = 2480;
  a4.height = 3508;
  const ctx = a4.getContext("2d");
  if (!ctx) return;

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, a4.width, a4.height);

  const cols = cfg.mode === "cup-sticker" ? 4 : cfg.mode === "barcode-tag" ? 3 : 2;
  const rows = cfg.mode === "cup-sticker" ? 6 : cfg.mode === "barcode-tag" ? 7 : 5;
  const marginX = 90;
  const marginY = 110;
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

      // Subtle cut guide
      ctx.strokeStyle = "#CBD2CA";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      if (cfg.mode === "cup-sticker" && cfg.shape === "circle") {
        ctx.beginPath();
        ctx.arc(cx + drawW / 2, cy + drawH / 2, drawW / 2 + 4, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(cx - 2, cy - 2, drawW + 4, drawH + 4);
      }
      ctx.setLineDash([]);
    }
  }

  ctx.fillStyle = "#6E766E";
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(
    `Tờ in Decal A4 300 DPI · ${cols * rows} tem (${cfg.brandName || "ROAR COFFEE"}) — Đường nét đứt dùng để cắt bế`,
    a4.width / 2,
    a4.height - 46
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    a4.toBlob((b) => resolve(b), "image/png")
  );
  if (blob) {
    downloadBlobFile(blob, `to-in-a4-${cfg.mode}-${cols * rows}tem.png`);
  }
}
