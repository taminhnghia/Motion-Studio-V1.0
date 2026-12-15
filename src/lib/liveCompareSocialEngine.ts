import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";

/* ============================================================================
 * 1. KHUNG OVERLAY LIVESTREAM 9:16 TRONG SUỐT (TIKTOK LIVE / FB LIVE / OBS)
 * ============================================================================ */

export type LiveThemeId = "clean-mall" | "flash-red" | "luxury-dark" | "craft-coffee";

export interface LiveOverlayConfig {
  theme: LiveThemeId;
  shopName: string;
  dealCode: string;
  dealPrice: string;
  hotlineZalo: string;
  promoStrip: string;
  bottomTicker: string;
  showSafeZoneGuide: boolean;
}

interface LiveThemeSpec {
  id: LiveThemeId;
  label: string;
  primary: string;
  secondary: string;
  textOnPrimary: string;
  accent: string;
  frameAlpha: string;
}

export const LIVE_THEMES: LiveThemeSpec[] = [
  {
    id: "clean-mall",
    label: "Shop Hiện đại",
    primary: "#0D4F09",
    secondary: "#FFFFFF",
    textOnPrimary: "#FFFFFF",
    accent: "#E59A1A",
    frameAlpha: "rgba(13, 79, 9, 0.92)",
  },
  {
    id: "flash-red",
    label: "Sale Bùng nổ",
    primary: "#C92A2A",
    secondary: "#FFF9E6",
    textOnPrimary: "#FFFFFF",
    accent: "#FFD43B",
    frameAlpha: "rgba(195, 34, 34, 0.94)",
  },
  {
    id: "luxury-dark",
    label: "Sang Đen Vàng",
    primary: "#141714",
    secondary: "#F8F5EE",
    textOnPrimary: "#F8F5EE",
    accent: "#D9A441",
    frameAlpha: "rgba(20, 23, 20, 0.92)",
  },
  {
    id: "craft-coffee",
    label: "Quán Mộc Ấm",
    primary: "#5B3A29",
    secondary: "#FAF4EA",
    textOnPrimary: "#FFFFFF",
    accent: "#D6893B",
    frameAlpha: "rgba(91, 58, 41, 0.92)",
  },
];

export function renderLiveOverlayCanvas(
  cfg: LiveOverlayConfig,
  logo: SegmentedLogo | null,
  forExport = false
): HTMLCanvasElement {
  const w = forExport ? 1080 : 540;
  const h = forExport ? 1920 : 960;
  const s = w / 540;
  const theme = LIVE_THEMES.find((t) => t.id === cfg.theme) ?? LIVE_THEMES[0];

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Center remains genuinely transparent so merchants drop this PNG straight into OBS / CapCut / TikTok Live Studio
  if (!forExport && cfg.showSafeZoneGuide) {
    // Subtle checkerboard / camera guide backdrop only in preview
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#D5DCD4");
    grad.addColorStop(1, "#BFC8BE");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Safe Zone TikTok/FB Live UI overlay preview (top viewer pill, bottom comments, right icons)
    ctx.fillStyle = "rgba(20, 23, 20, 0.14)";
    ctx.fillRect(16 * s, 16 * s, 210 * s, 44 * s); // Top-left host bar
    ctx.fillRect(w - 64 * s, h * 0.56, 48 * s, 220 * s); // Right reaction column
    ctx.fillRect(16 * s, h * 0.64, 360 * s, 185 * s); // Bottom-left live comments zone

    ctx.fillStyle = "rgba(20, 23, 20, 0.45)";
    ctx.font = `600 ${Math.round(11 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("VÙNG CAMERA TRONG SUỐT (KHÔNG BỊ CHE MẶT)", w / 2, h * 0.43);
    ctx.textAlign = "left";
    ctx.fillText("Vùng bình luận TikTok / FB Live", 26 * s, h * 0.64 + 20 * s);
  }

  // Crisp subtle outer border frame
  ctx.strokeStyle = theme.primary;
  ctx.lineWidth = Math.round(10 * s);
  ctx.strokeRect(5 * s, 5 * s, w - 10 * s, h - 10 * s);

  // Top Header Strip (positioned safely below TikTok/FB top status bar at y=74)
  const topY = 74 * s;
  const topH = 68 * s;
  ctx.fillStyle = theme.frameAlpha;
  ctx.beginPath();
  ctx.roundRect(18 * s, topY, w - 36 * s, topH, 14 * s);
  ctx.fill();

  let brandX = 32 * s;
  if (logo) {
    const tinted = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF");
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min((44 * s) / Math.max(1, bw), (44 * s) / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, brandX, topY + (topH - dh) / 2, dw, dh);
    brandX += dw + 12 * s;
  }

  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = theme.textOnPrimary;
  ctx.font = `800 ${Math.round(18 * s)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((cfg.shopName || "ROAR COFFEE SHOP").slice(0, 22), brandX, topY + 13 * s);

  ctx.fillStyle = theme.accent;
  ctx.font = `700 ${Math.round(12 * s)}px "JetBrains Mono", monospace`;
  ctx.fillText(`ZALO CHỐT ĐƠN: ${(cfg.hotlineZalo || "0909 888 666").slice(0, 18)}`, brandX, topY + 39 * s);

  // Right floating Order Code card (above reaction buttons, high visibility!)
  const cardW = 148 * s;
  const cardH = 82 * s;
  const cardX = w - 18 * s - cardW;
  const cardY = topY + topH + 14 * s;

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 14 * s);
  ctx.fill();
  ctx.strokeStyle = theme.primary;
  ctx.lineWidth = Math.max(2, 2.5 * s);
  ctx.stroke();

  ctx.fillStyle = theme.primary;
  ctx.fillRect(cardX, cardY, cardW, 24 * s);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 ${Math.round(11 * s)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("CÚ PHÁP CHỐT ĐƠN", cardX + cardW / 2, cardY + 12 * s);

  ctx.fillStyle = "#141714";
  ctx.font = `800 ${Math.round(24 * s)}px "JetBrains Mono", monospace`;
  ctx.fillText((cfg.dealCode || "MÃ A01").slice(0, 10), cardX + cardW / 2, cardY + 44 * s);

  ctx.fillStyle = theme.primary;
  ctx.font = `800 ${Math.round(14 * s)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((cfg.dealPrice || "149.000đ").slice(0, 14), cardX + cardW / 2, cardY + 67 * s);

  // Left floating Promo Strip (compact so it leaves face completely open)
  if (cfg.promoStrip.trim()) {
    const pW = Math.min(342 * s, w - cardW - 50 * s);
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.roundRect(18 * s, cardY, pW, 34 * s, 10 * s);
    ctx.fill();

    ctx.fillStyle = "#141714";
    ctx.font = `800 ${Math.round(12 * s)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(cfg.promoStrip.trim().slice(0, 34), 30 * s, cardY + 17 * s);
  }

  // Bottom Pinned Ticker Bar (sits cleanly at very bottom under live comment input area)
  const botH = 56 * s;
  const botY = h - botH - 18 * s;
  ctx.fillStyle = theme.frameAlpha;
  ctx.beginPath();
  ctx.roundRect(18 * s, botY, w - 36 * s, botH, 14 * s);
  ctx.fill();

  ctx.fillStyle = theme.textOnPrimary;
  ctx.font = `700 ${Math.round(13.5 * s)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    (cfg.bottomTicker || "FREESHIP ĐƠN TỪ 299K · KIỂM HÀNG TRƯỚC KHI THANH TOÁN").slice(0, 56),
    w / 2,
    botY + botH / 2
  );

  return c;
}

/* ============================================================================
 * 2. THẺ SO SÁNH BẢNG GIÁ / COMBO / HÀNG LOẠI 1 VS HÀNG THƯỜNG
 * ============================================================================ */

export interface CompareCardConfig {
  brandName: string;
  accentColor: string;
  headline: string;
  subtitle: string;
  leftTitle: string;
  leftPrice: string;
  rightTitle: string;
  rightPrice: string;
  rightBadge: string;
  rawRows: string; // "Tiêu chí | Cột trái | Cột phải"
  footerCta: string;
}

export const COMPARE_PRESETS: Array<{ id: string; label: string; cfg: Partial<CompareCardConfig> }> = [
  {
    id: "combo",
    label: "Mua Lẻ vs Combo",
    cfg: {
      headline: "CHỌN COMBO TIẾT KIỆM HƠN 28%",
      subtitle: "Đặt ngay hôm nay · Giao hỏa tốc nội thành 2H",
      leftTitle: "MUA LẺ 1 MÓN",
      leftPrice: "199.000đ",
      rightTitle: "COMBO 3 MÓN",
      rightPrice: "429.000đ",
      rightBadge: "BÁN CHẠY NHẤT",
      rawRows: `Đơn giá từng sản phẩm | 199.000đ / món | Chỉ 143.000đ / món
Phí vận chuyển toàn quốc | 25.000đ | MIỄN PHÍ 100%
Quà tặng kèm đơn hàng | Không có | Tặng Túi Tote Canvas
Chính sách đổi size / vị | Đổi trong 3 ngày | Đổi miễn phí 14 ngày
Ưu tiên đóng gói hỏa tốc | Tiêu chuẩn | Ưu tiên giao ngay`,
      footerCta: "Nhắn tin 'COMBO' ngay để giữ ưu đãi trong hôm nay",
    },
  },
  {
    id: "quality",
    label: "Hàng Thường vs Loại 1",
    cfg: {
      headline: "VÌ SAO KHÁCH CHỌN HÀNG LOẠI 1?",
      subtitle: "Cam kết hoàn tiền 100% nếu không đúng mô tả",
      leftTitle: "HÀNG TRÔI NỔI",
      leftPrice: "Giá rẻ hơn 30K",
      rightTitle: "CHUẨN SHOP LOẠI 1",
      rightPrice: "Bảo hành 12 tháng",
      rightBadge: "KHUYÊN DÙNG",
      rawRows: `Chất liệu / Nguyên liệu | Pha tạp, nhanh bai xù | Cotton 250GSM dày mịn
Đường may & Hoàn thiện | Lệch form, nhiều chỉ thừa | May 2 kim chuẩn xuất
Đóng gói giao hàng | Túi nilon mỏng | Hộp cứng + Thẻ cảm ơn
Kiểm hàng khi nhận | Không cho kiểm | Đồng kiểm thoải mái
Hỗ trợ sau bán | Khó liên hệ | Đổi mới 1-1 trong 7 ngày`,
      footerCta: "Đặt hàng chính hãng trực tiếp tại Fanpage / Zalo Shop",
    },
  },
  {
    id: "spa-tier",
    label: "Gói Cơ Bản vs VIP",
    cfg: {
      headline: "SO SÁNH LIỆU TRÌNH CHĂM SÓC",
      subtitle: "Đặt lịch trước giảm thêm 10% · Không phát sinh phụ phí",
      leftTitle: "GÓI CƠ BẢN 45'",
      leftPrice: "189.000đ",
      rightTitle: "GÓI CHUYÊN SÂU 90'",
      rightPrice: "349.000đ",
      rightBadge: "ĐÁNG TIỀN NHẤT",
      rawRows: `Làm sạch sâu & Tẩy da chết | Có (Tiêu chuẩn) | Có + Xông tinh dầu
Đắp mặt nạ tinh chất HA | Mặt nạ giấy | Điện di tinh chất lạnh
Massage cổ vai gáy | 10 phút | 30 phút đá nóng thảo dược
Trà thảo mộc & Bánh nhẹ | Có | Có + Tặng Voucher 50K`,
      footerCta: "Inbox đặt lịch giữ chỗ · Hotline 1900 6868",
    },
  },
];

export function renderCompareCardCanvas(
  cfg: CompareCardConfig,
  logo: SegmentedLogo | null
): HTMLCanvasElement {
  const w = 1080;
  const h = 1080;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";

  // Crisp editorial background
  ctx.fillStyle = "#FAFBF9";
  ctx.fillRect(0, 0, w, h);

  // Header brand + logo
  const pad = 54;
  let titleX = pad;
  if (logo) {
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(72 / Math.max(1, bw), 72 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, pad, 44, dw, dh);
    titleX = pad + dw + 18;
  }

  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  ctx.fillStyle = accent;
  ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR SHOP").toUpperCase(), titleX, 46);

  ctx.fillStyle = "#141714";
  ctx.font = '800 38px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.headline || "SO SÁNH GÓI ƯU ĐÃI").slice(0, 34), titleX, 72);

  ctx.fillStyle = "#5B645B";
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.subtitle || "").slice(0, 62), pad, 134);

  // Table Container
  const tableX = pad;
  const tableY = 192;
  const tableW = w - pad * 2;
  const col1W = Math.round(tableW * 0.36);
  const col2W = Math.round(tableW * 0.3);
  const col3W = tableW - col1W - col2W;

  const col2X = tableX + col1W;
  const col3X = col2X + col2W;

  // Column headers
  const headerH = 128;

  // Col 1 header
  ctx.fillStyle = "#F0F3EE";
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, col1W - 8, headerH, 16);
  ctx.fill();
  ctx.fillStyle = "#485048";
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("TIÊU CHÍ SO SÁNH", tableX + 24, tableY + headerH / 2);

  // Col 2 header (Standard/Left)
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(col2X, tableY, col2W - 8, headerH, 16);
  ctx.fill();
  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#5B645B";
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.leftTitle || "GÓI THƯỜNG").slice(0, 18), col2X + (col2W - 8) / 2, tableY + 42);
  ctx.fillStyle = "#141714";
  ctx.font = '800 28px "JetBrains Mono", monospace';
  ctx.fillText((cfg.leftPrice || "199.000đ").slice(0, 16), col2X + (col2W - 8) / 2, tableY + 86);

  // Col 3 header (Highlighted Winner!)
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(col3X, tableY - 12, col3W, headerH + 12, 18);
  ctx.fill();

  if (cfg.rightBadge.trim()) {
    ctx.fillStyle = "#FFD43B";
    ctx.beginPath();
    ctx.roundRect(col3X + col3W / 2 - 86, tableY - 26, 172, 30, 8);
    ctx.fill();
    ctx.fillStyle = "#141714";
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(cfg.rightBadge.trim().toUpperCase().slice(0, 18), col3X + col3W / 2, tableY - 11);
  }

  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.rightTitle || "COMBO VIP").slice(0, 18), col3X + col3W / 2, tableY + 38);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 30px "JetBrains Mono", monospace';
  ctx.fillText((cfg.rightPrice || "429.000đ").slice(0, 16), col3X + col3W / 2, tableY + 84);

  // Parse comparison rows
  const rows = cfg.rawRows
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6)
    .map((l) => {
      const p = l.split("|").map((s) => s.trim());
      return { feat: p[0] || "", left: p[1] || "—", right: p[2] || "✓" };
    });

  const availH = 620;
  const rowH = Math.min(110, Math.floor(availH / Math.max(1, rows.length)));
  let ry = tableY + headerH + 16;

  rows.forEach((row, idx) => {
    const bgRow = idx % 2 === 0 ? "#FFFFFF" : "#F5F7F4";
    ctx.fillStyle = bgRow;
    ctx.beginPath();
    ctx.roundRect(tableX, ry, col1W + col2W - 8, rowH - 8, 12);
    ctx.fill();

    // Winner column soft tint highlight
    ctx.fillStyle = idx % 2 === 0 ? "#EEF6EE" : "#E5F1E5";
    ctx.beginPath();
    ctx.roundRect(col3X, ry, col3W, rowH - 8, 12);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const midY = ry + (rowH - 8) / 2;

    ctx.textAlign = "left";
    ctx.fillStyle = "#1E241E";
    ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.feat.slice(0, 28), tableX + 20, midY);

    ctx.textAlign = "center";
    ctx.fillStyle = "#626B62";
    ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.left.slice(0, 22), col2X + (col2W - 8) / 2, midY);

    ctx.fillStyle = accent;
    ctx.font = '800 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(row.right.slice(0, 22), col3X + col3W / 2, midY);

    ry += rowH;
  });

  // Footer CTA bar
  const footY = h - 104;
  ctx.fillStyle = "#141714";
  ctx.beginPath();
  ctx.roundRect(pad, footY, w - pad * 2, 62, 14);
  ctx.fill();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.footerCta || "Inbox ngay để nhận tư vấn & giữ ưu đãi").slice(0, 62), w / 2, footY + 31);

  return c;
}

/* ============================================================================
 * 3. KHO MẪU ĐĂNG BÀI TƯƠNG TÁC HẰNG NGÀY (MỞ CỬA / HẾT MÓN / SHIP 2H / MINI-GAME)
 * ============================================================================ */

export type SocialPackTemplateId = "open-hours" | "sold-out" | "fast-ship" | "minigame";

export interface SocialPostConfig {
  template: SocialPackTemplateId;
  brandName: string;
  accentColor: string;
  headline: string;
  bigHighlight: string;
  bodyLines: string;
  footerContact: string;
}

export const SOCIAL_POST_DEFAULTS: Record<SocialPackTemplateId, Omit<SocialPostConfig, "brandName" | "accentColor">> = {
  "open-hours": {
    template: "open-hours",
    headline: "THÔNG BÁO GIỜ MỞ CỬA",
    bigHighlight: "07:00 – 22:00",
    bodyLines: `Phục vụ tất cả các ngày trong tuần (Kể cả Thứ 7 & Chủ Nhật)
Nhận đặt bàn & Giao hàng tận nơi bán kính 5km
Ưu đãi Giờ Vàng 14:00 – 16:00: Giảm 15% toàn bộ menu`,
    footerContact: "Hotline đặt nhanh: 1900 6868 · 128 Nguyễn Huệ, Quận 1",
  },
  "sold-out": {
    template: "sold-out",
    headline: "CẢM ƠN KHÁCH YÊU · HÔM NAY ĐÃ",
    bigHighlight: "CHÁY HÀNG!",
    bodyLines: `Toàn bộ mẻ bánh & đồ uống hôm nay đã bán hết sớm hơn dự kiến
Shop sẽ ra lò mẻ mới thơm ngon nhất vào 07:30 sáng mai
Nhắn tin đặt trước ngay để được giữ suất & Freeship nhé!`,
    footerContact: "Inbox Fanpage hoặc Zalo: 0909 888 666",
  },
  "fast-ship": {
    template: "fast-ship",
    headline: "LỊCH ĐÓNG HÀNG & GIAO HỎA TỐC",
    bigHighlight: "GIAO NHANH 2H",
    bodyLines: `Đơn nội thành đặt trước 17:00: Ship hỏa tốc nhận ngay trong 2 giờ
Đơn đi tỉnh chốt trước 16:00: Bàn giao vận chuyển ngay trong ngày
Đóng gói chống sốc 3 lớp · Kiểm hàng thoải mái trước khi thanh toán`,
    footerContact: "Freeship đơn từ 299K · Zalo hỗ trợ: 0909 888 666",
  },
  minigame: {
    template: "minigame",
    headline: "MINI-GAME CUỐI TUẦN · ĐOÁN ĐÚNG NHẬN QUÀ",
    bigHighlight: "TẶNG VOUCHER 100K",
    bodyLines: `Bước 1: Thả tim bài viết & Bình luận 2 số may mắn (00 – 99)
Bước 2: Tag ngay 1 người bạn hay đi ăn/mua sắm cùng bạn
Chốt kết quả lúc 20:00 Chủ Nhật · 05 bạn đoán đúng sớm nhất trúng quà!`,
    footerContact: "Chúc cả nhà may mắn · Tham gia hoàn toàn miễn phí!",
  },
};

export function renderSocialPostCanvas(
  cfg: SocialPostConfig,
  logo: SegmentedLogo | null
): HTMLCanvasElement {
  const w = 1080;
  const h = 1080;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";
  const isDark = cfg.template === "sold-out" || cfg.template === "minigame";

  // Background
  ctx.fillStyle = isDark ? "#151815" : "#FAF8F3";
  ctx.fillRect(0, 0, w, h);

  // Clean architectural frame & accent geometry
  ctx.strokeStyle = isDark ? "rgba(255,255,255,0.14)" : "#DEDBD2";
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Top decorative accent band
  ctx.fillStyle = accent;
  ctx.fillRect(42, 42, w - 84, 18);

  // Logo + Brand top center
  let curY = 102;
  if (logo) {
    const srcCanvas = isDark
      ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF")
      : logo.fullCanvas;
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(110 / Math.max(1, bw), 84 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(srcCanvas, bx, by, bw, bh, (w - dw) / 2, curY, dw, dh);
    curY += dh + 22;
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = isDark ? "#D9A441" : accent;
  ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), w / 2, curY);
  curY += 46;

  // Headline
  ctx.fillStyle = isDark ? "#E7ECE7" : "#3A423A";
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.headline || "").slice(0, 44), w / 2, curY);
  curY += 56;

  // Big Focal Highlight Box
  const boxW = w - 168;
  const boxH = 166;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(84, curY, boxW, boxH, 24);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.font = '800 72px "Outfit", "Plus Jakarta Sans", sans-serif';
  const bigText = (cfg.bigHighlight || "07:00 – 22:00").slice(0, 20);
  // Auto scale down if long
  let bigSize = 72;
  while (ctx.measureText(bigText).width > boxW - 64 && bigSize > 38) {
    bigSize -= 4;
    ctx.font = `800 ${bigSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  }
  ctx.fillText(bigText, w / 2, curY + boxH / 2);
  curY += boxH + 46;

  // Structured details list
  const lines = cfg.bodyLines
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4);

  const cardBg = isDark ? "#1F241F" : "#FFFFFF";
  const cardBorder = isDark ? "#2F362F" : "#E5E2D9";
  ctx.fillStyle = cardBg;
  ctx.beginPath();
  ctx.roundRect(84, curY, boxW, 256, 20);
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let ly = curY + 52;
  lines.forEach((line, idx) => {
    // Crisp index marker
    ctx.fillStyle = isDark ? "#D9A441" : accent;
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.fillText(`0${idx + 1}.`, 118, ly);

    ctx.fillStyle = isDark ? "#F2F5F2" : "#1D221D";
    ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(line.slice(0, 56), 172, ly);
    ly += 56;
  });

  // Footer strip
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isDark ? "#A9B2A9" : "#4E574E";
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.footerContact || "").slice(0, 64), w / 2, h - 98);

  return c;
}
