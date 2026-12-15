import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";

/* ============================================================================
 * 1. SOCIAL PROOF FEEDBACK CARD + PRIVACY MOSAIC/BLUR BRUSH
 * ============================================================================ */

export type PrivacyBrushMode = "mosaic" | "blur" | "solid";
export type ProofRatioId = "1:1" | "4:5" | "9:16";

export interface PrivacyStroke {
  mode: PrivacyBrushMode;
  radiusNorm: number; // fraction of image width
  points: Array<{ x: number; y: number }>; // normalized 0..1 on screenshot
}

export interface SocialProofConfig {
  ratio: ProofRatioId;
  brandName: string;
  accentColor: string;
  bgTone: "cream" | "sage" | "charcoal";
  headline: string;
  quote: string;
  customerTag: string;
  stars: number;
}

export function createDemoFeedbackScreenshot(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 720;
  c.height = 880;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Clean Zalo/Messenger style chat background
  ctx.fillStyle = "#EEF2F7";
  ctx.fillRect(0, 0, 720, 880);

  // Header bar
  ctx.fillStyle = "#0068FF";
  ctx.fillRect(0, 0, 720, 96);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText("Chị Lan Anh · 0909 888 777", 36, 48);

  // Incoming message bubble 1
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(30, 134, 520, 150, 22);
  ctx.fill();
  ctx.fillStyle = "#1A1E24";
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Shop ơi mình nhận được 6 ly cà phê muối", 56, 178);
  ctx.fillText("với bánh rồi nha! Giao siêu nhanh, đóng", 56, 214);
  ctx.fillText("gói kỹ không đổ giọt nào luôn 😍", 56, 250);

  // Incoming message bubble 2
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(30, 306, 560, 184, 22);
  ctx.fill();
  ctx.fillText("Cả văn phòng ai uống cũng khen béo thơm", 56, 350);
  ctx.fillText("vừa miệng, không bị ngọt gắt. Chiều mai", 56, 386);
  ctx.fillText("ship thêm 10 ly qua 45 Lê Lợi Q.1 giúp", 56, 422);
  ctx.fillText("mình nhé! SĐT nhận: 0909 888 777", 56, 458);

  // Outgoing shop reply
  ctx.fillStyle = "#D8E9FF";
  ctx.beginPath();
  ctx.roundRect(190, 520, 500, 126, 22);
  ctx.fill();
  ctx.fillStyle = "#0B2545";
  ctx.fillText("Dạ em cảm ơn chị Lan Anh nhiều ạ 💚", 216, 566);
  ctx.fillText("Em đã note đơn chiều mai kèm mã VIP!", 216, 606);

  // 5-star review mini badge inside chat
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(30, 678, 420, 118, 22);
  ctx.fill();
  ctx.fillStyle = "#E59A1A";
  ctx.font = '700 32px sans-serif';
  ctx.fillText("★ ★ ★ ★ ★", 58, 722);
  ctx.fillStyle = "#3A423A";
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("Đánh giá 5/5 · Sẽ ủng hộ dài dài!", 58, 764);

  return c;
}

export function applyPrivacyStrokesToScreenshot(
  src: HTMLImageElement | HTMLCanvasElement,
  strokes: PrivacyStroke[]
): HTMLCanvasElement {
  const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const c = document.createElement("canvas");
  c.width = Math.max(1, sw);
  c.height = Math.max(1, sh);
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.drawImage(src, 0, 0, c.width, c.height);
  if (strokes.length === 0) return c;

  // Build reusable pixelated version and blurred version once if needed
  let mosaicCanvas: HTMLCanvasElement | null = null;
  let blurCanvas: HTMLCanvasElement | null = null;

  const ensureMosaic = () => {
    if (mosaicCanvas) return mosaicCanvas;
    const block = Math.max(10, Math.round(c.width / 36));
    const small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(c.width / block));
    small.height = Math.max(1, Math.round(c.height / block));
    const sctx = small.getContext("2d");
    if (sctx) sctx.drawImage(src, 0, 0, small.width, small.height);
    mosaicCanvas = document.createElement("canvas");
    mosaicCanvas.width = c.width;
    mosaicCanvas.height = c.height;
    const mctx = mosaicCanvas.getContext("2d");
    if (mctx) {
      mctx.imageSmoothingEnabled = false;
      mctx.drawImage(small, 0, 0, c.width, c.height);
    }
    return mosaicCanvas;
  };

  const ensureBlur = () => {
    if (blurCanvas) return blurCanvas;
    blurCanvas = document.createElement("canvas");
    blurCanvas.width = c.width;
    blurCanvas.height = c.height;
    const bctx = blurCanvas.getContext("2d");
    if (bctx) {
      bctx.filter = `blur(${Math.max(8, Math.round(c.width * 0.022))}px)`;
      bctx.drawImage(src, 0, 0, c.width, c.height);
      bctx.filter = "none";
    }
    return blurCanvas;
  };

  for (const stroke of strokes) {
    if (stroke.points.length === 0) continue;
    const lineW = Math.max(12, stroke.radiusNorm * c.width * 2);

    if (stroke.mode === "solid") {
      ctx.save();
      ctx.strokeStyle = "#1E241E";
      ctx.lineWidth = lineW;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      stroke.points.forEach((pt, idx) => {
        const px = pt.x * c.width;
        const py = pt.y * c.height;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      if (stroke.points.length === 1) {
        const pt = stroke.points[0];
        ctx.lineTo(pt.x * c.width + 0.5, pt.y * c.height + 0.5);
      }
      ctx.stroke();
      ctx.restore();
      continue;
    }

    // Masked stamp using mosaic or blur source
    const effectSrc = stroke.mode === "mosaic" ? ensureMosaic() : ensureBlur();
    const maskC = document.createElement("canvas");
    maskC.width = c.width;
    maskC.height = c.height;
    const mctx = maskC.getContext("2d");
    if (!mctx) continue;

    mctx.strokeStyle = "#FFFFFF";
    mctx.lineWidth = lineW;
    mctx.lineCap = "round";
    mctx.lineJoin = "round";
    mctx.beginPath();
    stroke.points.forEach((pt, idx) => {
      const px = pt.x * c.width;
      const py = pt.y * c.height;
      if (idx === 0) mctx.moveTo(px, py);
      else mctx.lineTo(px, py);
    });
    if (stroke.points.length === 1) {
      const pt = stroke.points[0];
      mctx.lineTo(pt.x * c.width + 0.5, pt.y * c.height + 0.5);
    }
    mctx.stroke();
    mctx.globalCompositeOperation = "source-in";
    mctx.drawImage(effectSrc, 0, 0);
    ctx.drawImage(maskC, 0, 0);
  }

  return c;
}

export function renderSocialProofCardCanvas(
  cleanScreenshot: HTMLCanvasElement,
  cfg: SocialProofConfig,
  logo: SegmentedLogo | null
): { canvas: HTMLCanvasElement; shotRect: { x: number; y: number; w: number; h: number } } {
  const dims =
    cfg.ratio === "9:16"
      ? { w: 1080, h: 1920 }
      : cfg.ratio === "4:5"
        ? { w: 1080, h: 1350 }
        : { w: 1080, h: 1080 };

  const c = document.createElement("canvas");
  c.width = dims.w;
  c.height = dims.h;
  const ctx = c.getContext("2d");
  if (!ctx) return { canvas: c, shotRect: { x: 0, y: 0, w: dims.w, h: dims.h } };

  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";
  const isDark = cfg.bgTone === "charcoal";
  const bg =
    cfg.bgTone === "charcoal" ? "#161A17" : cfg.bgTone === "sage" ? "#EAF2E8" : "#F7F4EC";
  const ink = isDark ? "#F7F8F5" : "#141714";
  const muted = isDark ? "#AEB8AE" : "#556055";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, dims.w, dims.h);

  // Header brand + 5 stars
  const pad = 64;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  ctx.fillStyle = "#E59A1A";
  ctx.font = '700 36px sans-serif';
  ctx.fillText("★ ".repeat(Math.max(1, Math.min(5, cfg.stars))).trim(), dims.w / 2, pad);

  ctx.fillStyle = ink;
  ctx.font = '800 44px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.headline || "KHÁCH HÀNG NÓI GÌ VỀ QUÁN?").slice(0, 34), dims.w / 2, pad + 52);

  if (cfg.quote.trim()) {
    ctx.fillStyle = accent;
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`“${cfg.quote.trim().slice(0, 56)}”`, dims.w / 2, pad + 114);
  }

  // Phone-style clean screenshot frame in center
  const topZone = pad + 178;
  const bottomZone = 148;
  const availW = dims.w - pad * 2;
  const availH = dims.h - topZone - bottomZone;
  const scale = Math.min(availW / cleanScreenshot.width, availH / cleanScreenshot.height);
  const drawW = Math.round(cleanScreenshot.width * scale);
  const drawH = Math.round(cleanScreenshot.height * scale);
  const drawX = Math.round((dims.w - drawW) / 2);
  const drawY = Math.round(topZone + (availH - drawH) / 2);

  // Soft shadow behind phone frame
  ctx.save();
  ctx.shadowColor = "rgba(12, 18, 12, 0.2)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(drawX - 16, drawY - 16, drawW + 32, drawH + 32, 34);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(drawX, drawY, drawW, drawH, 22);
  ctx.clip();
  ctx.drawImage(cleanScreenshot, drawX, drawY, drawW, drawH);
  ctx.restore();

  // Footer with verified customer tag + brand logo
  const footY = dims.h - 104;
  ctx.textAlign = "left";
  ctx.fillStyle = muted;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.customerTag || "Feedback thực tế · Đã che thông tin riêng tư").slice(0, 44), pad, footY);
  ctx.fillStyle = ink;
  ctx.font = '800 26px "Outfit", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase().slice(0, 26), pad, footY + 32);

  if (logo) {
    const tinted = isDark
      ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF")
      : logo.fullCanvas;
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(82 / Math.max(1, bw), 64 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, dims.w - pad - dw, footY - 2, dw, dh);
  }

  return {
    canvas: c,
    shotRect: { x: drawX, y: drawY, w: drawW, h: drawH },
  };
}

/* ============================================================================
 * 2. GHIM CHÚ THÍCH ĐO KÍCH THƯỚC & BẢNG SIZE SẢN PHẨM (SPEC & SIZE CHART)
 * ============================================================================ */

export interface SpecAnnotation {
  id: string;
  kind: "dimension" | "callout";
  x1: number; // normalized 0..1
  y1: number;
  x2: number;
  y2: number;
  label: string;
  color: string;
}

export function renderSpecAnnotatedCanvas(
  src: HTMLImageElement | HTMLCanvasElement,
  items: SpecAnnotation[],
  selectedId: string | null,
  brandName: string,
  showSelection = true
): HTMLCanvasElement {
  const w = 1080;
  const h = 1080;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // White studio card + centered cover product photo
  ctx.fillStyle = "#F7F7F4";
  ctx.fillRect(0, 0, w, h);

  const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const fit = Math.min((w - 80) / Math.max(1, sw), (h - 80) / Math.max(1, sh));
  const dw = sw * fit;
  const dh = sh * fit;
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);

  for (const item of items) {
    const px1 = item.x1 * w;
    const py1 = item.y1 * h;
    const px2 = item.x2 * w;
    const py2 = item.y2 * h;
    const isSel = showSelection && item.id === selectedId;
    const col = /^#[0-9a-fA-F]{6}$/.test(item.color) ? item.color : "#0D4F09";

    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = isSel ? 5.5 : 4;

    if (item.kind === "dimension") {
      // Line + arrowheads at both ends
      ctx.beginPath();
      ctx.moveTo(px1, py1);
      ctx.lineTo(px2, py2);
      ctx.stroke();

      const angle = Math.atan2(py2 - py1, px2 - px1);
      const drawHead = (hx: number, hy: number, a: number) => {
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - 18 * Math.cos(a - 0.42), hy - 18 * Math.sin(a - 0.42));
        ctx.lineTo(hx - 18 * Math.cos(a + 0.42), hy - 18 * Math.sin(a + 0.42));
        ctx.closePath();
        ctx.fill();
      };
      drawHead(px2, py2, angle);
      drawHead(px1, py1, angle + Math.PI);

      // Midpoint measurement label box
      const mx = (px1 + px2) / 2;
      const my = (py1 + py2) / 2;
      ctx.font = '800 28px "JetBrains Mono", "Plus Jakarta Sans", monospace';
      const tw = ctx.measureText(item.label).width + 32;
      const th = 46;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(mx - tw / 2, my - th / 2, tw, th, 10);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.label, mx, my);
    } else {
      // Feature Callout Pin: dot at (x1,y1), leader line to label at (x2,y2)
      ctx.beginPath();
      ctx.moveTo(px1, py1);
      ctx.lineTo(px2, py2);
      ctx.stroke();

      // Target pulse dot
      ctx.beginPath();
      ctx.arc(px1, py1, 13, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px1, py1, 6, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();

      // Label tag
      ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
      const tw = ctx.measureText(item.label).width + 34;
      const th = 48;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(px2 - tw / 2, py2 - th / 2, tw, th, 12);
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = isSel ? 4.5 : 3;
      ctx.stroke();

      ctx.fillStyle = "#141714";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.label, px2, py2);
    }

    if (isSel) {
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#0D4F09";
      ctx.lineWidth = 3;
      for (const [hx, hy] of [
        [px1, py1],
        [px2, py2],
      ]) {
        ctx.beginPath();
        ctx.arc(hx, hy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Subtle corner spec watermark
  ctx.fillStyle = "rgba(20,23,20,0.65)";
  ctx.font = '700 20px "Outfit", sans-serif';
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText(`${(brandName || "ROAR COFFEE").toUpperCase()} · THÔNG SỐ SẢN PHẨM`, w - 34, h - 26);

  return c;
}

export interface SizeChartConfig {
  brandName: string;
  title: string;
  subtitle: string;
  accentColor: string;
  headers: [string, string, string, string];
  rawRows: string;
  fitNote: string;
}

export const SIZE_CHART_PRESETS: Array<{
  id: string;
  label: string;
  title: string;
  subtitle: string;
  headers: [string, string, string, string];
  rawRows: string;
  fitNote: string;
}> = [
  {
    id: "tshirt",
    label: "Áo Thun / Unisex",
    title: "BẢNG SIZE ÁO THUN FORM BOXY",
    subtitle: "Thông số đo thực tế có thể chênh lệch ±1–2 cm",
    headers: ["SIZE", "CHIỀU CAO", "CÂN NẶNG", "DÀI / NGỰC"],
    rawRows: `S | 1m50 – 1m60 | 42 – 52 kg | 66 / 104 cm
M | 1m60 – 1m68 | 53 – 62 kg | 69 / 110 cm
L | 1m68 – 1m75 | 63 – 73 kg | 72 / 116 cm
XL | 1m75 – 1m82 | 74 – 84 kg | 75 / 122 cm
XXL | > 1m80 | 85 – 95 kg | 77 / 128 cm`,
    fitNote: "Mẹo chọn size: Thích mặc rộng rãi giấu quần hãy nhích lên 1 size · Đổi size miễn phí trong 7 ngày!",
  },
  {
    id: "drink-cup",
    label: "Size Ly Quán (S/M/L)",
    title: "BẢNG QUY CHUẨN SIZE LY ĐỒ UỐNG",
    subtitle: "Lựa chọn mức đá (0% · 50% · 100%) và mức đường theo khẩu vị",
    headers: ["SIZE LY", "DUNG TÍCH", "PHÙ HỢP", "PHỤ THU"],
    rawRows: `Size S | 360 ml | Uống nóng / Espresso | Giá chuẩn
Size M | 500 ml | Tiêu chuẩn mọi món đá | Giá chuẩn
Size L | 700 ml | Uống đã khát + Topping | + 7.000đ
Chai 1L | 1000 ml | Chia sẻ 3–4 người / Tủ lạnh | 99.000đ`,
    fitNote: "Tất cả ly đều dùng ống hút sinh học & nắp chống tràn kín 100% khi giao hàng.",
  },
  {
    id: "shoes",
    label: "Giày Dép (EU/CM)",
    title: "HƯỚNG DẪN CHỌN SIZE GIÀY CHUẨN",
    subtitle: "Đặt gót sát tường đo chiều dài bàn chân từ gót đến đầu ngón dài nhất",
    headers: ["SIZE EU", "CHIỀU DÀI CHÂN", "SIZE US", "GHI CHÚ"],
    rawRows: `36 | 22.5 – 23.0 cm | 5.5 | Form chuẩn
37 | 23.1 – 23.5 cm | 6.0 | Form chuẩn
38 | 23.6 – 24.0 cm | 6.5 | Phổ biến nữ
39 | 24.1 – 24.5 cm | 7.0 | Unisex
40 | 24.6 – 25.0 cm | 7.5 | Form chuẩn
41 | 25.1 – 25.8 cm | 8.5 | Phổ biến nam
42 | 25.9 – 26.5 cm | 9.0 | Form chuẩn`,
    fitNote: "Chân bè ngang hoặc mu bàn chân dày vui lòng tăng thêm 1 size để mang thoải mái nhất.",
  },
];

export function renderSizeChartCanvas(
  cfg: SizeChartConfig,
  logo: SegmentedLogo | null
): HTMLCanvasElement {
  const w = 1200;
  const h = 1200;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.accentColor) ? cfg.accentColor : "#0D4F09";
  ctx.fillStyle = "#F7F7F4";
  ctx.fillRect(0, 0, w, h);

  // Inner crisp white sheet
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(56, 56, w - 112, h - 112, 28);
  ctx.fill();
  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Header
  let tx = 104;
  if (logo) {
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(92 / Math.max(1, bw), 84 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, 104, 102, dw, dh);
    tx = 104 + dw + 24;
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = accent;
  ctx.font = '800 22px "Outfit", sans-serif';
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), tx, 104);

  ctx.fillStyle = "#141714";
  ctx.font = '800 40px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.title || "BẢNG SIZE SẢN PHẨM").slice(0, 34), tx, 134);

  ctx.fillStyle = "#5E665E";
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText((cfg.subtitle || "").slice(0, 68), 104, 214);

  // Table block
  const tableX = 104;
  const tableY = 278;
  const tableW = w - 208;
  const colW = tableW / 4;
  const rows = cfg.rawRows
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split("|").map((cell) => cell.trim()))
    .slice(0, 8);

  // Table Header Bar
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, tableW, 74, [16, 16, 0, 0]);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  cfg.headers.forEach((hd, ci) => {
    ctx.fillText(hd.toUpperCase(), tableX + ci * colW + colW / 2, tableY + 37);
  });

  // Table Body Rows
  const rowH = Math.min(92, Math.floor(620 / Math.max(1, rows.length)));
  rows.forEach((cells, ri) => {
    const ry = tableY + 74 + ri * rowH;
    ctx.fillStyle = ri % 2 === 0 ? "#FAFBF9" : "#FFFFFF";
    ctx.fillRect(tableX, ry, tableW, rowH);
    ctx.strokeStyle = "#E3E6E1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tableX, ry + rowH);
    ctx.lineTo(tableX + tableW, ry + rowH);
    ctx.stroke();

    for (let ci = 0; ci < 4; ci++) {
      const val = cells[ci] || "—";
      ctx.fillStyle = ci === 0 ? accent : "#1E241E";
      ctx.font =
        ci === 0
          ? '800 28px "Outfit", sans-serif'
          : '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(val.slice(0, 22), tableX + ci * colW + colW / 2, ry + rowH / 2);
    }
  });

  // Outer table border
  const totalTableH = 74 + rows.length * rowH;
  ctx.strokeStyle = "#DCE1DA";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(tableX, tableY, tableW, totalTableH, 16);
  ctx.stroke();

  // Fit Note Footer Box
  if (cfg.fitNote.trim()) {
    const noteY = Math.max(tableY + totalTableH + 36, 980);
    ctx.fillStyle = "#ECF5EB";
    ctx.beginPath();
    ctx.roundRect(tableX, noteY, tableW, 110, 16);
    ctx.fill();
    ctx.fillStyle = "#0D4F09";
    ctx.font = '700 23px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = cfg.fitNote.trim();
    if (text.length > 62) {
      const mid = text.lastIndexOf(" ", 62) || 62;
      ctx.fillText(text.slice(0, mid), w / 2, noteY + 38);
      ctx.fillText(text.slice(mid + 1).slice(0, 64), w / 2, noteY + 74);
    } else {
      ctx.fillText(text, w / 2, noteY + 55);
    }
  }

  return c;
}

/* ============================================================================
 * 3. CHỮ ẨN SAU SẢN PHẨM & PHẢN CHIẾU MẶT KÍNH (DEPTH TEXT BEHIND SUBJECT)
 * ============================================================================ */

export interface DepthTextConfig {
  ratio: "1:1" | "4:5" | "9:16";
  headline: string;
  subline: string;
  textColor: string;
  bgColor1: string;
  bgColor2: string;
  fontSizePct: number; // 12..34
  textOffsetY: number; // -35..35
  outlineOnly: boolean;
  cutoutTolerance: number; // 15..85
  reflectionStrength: number; // 0..70
  shadowStrength: number; // 0..80
  subjectScale: number; // 0.6..1.25
}

/** Creates a transparent-cutout foreground demo cup for instant Magazine Depth-Text preview */
export function createDemoTransparentProduct(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 760;
  c.height = 960;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Straw
  ctx.fillStyle = "#0D4F09";
  ctx.save();
  ctx.translate(432, 70);
  ctx.rotate(0.14);
  ctx.fillRect(-12, 0, 24, 240);
  ctx.restore();

  // Dome Lid
  const lidGrad = ctx.createLinearGradient(200, 200, 560, 320);
  lidGrad.addColorStop(0, "rgba(255,255,255,0.92)");
  lidGrad.addColorStop(1, "rgba(220,230,224,0.72)");
  ctx.fillStyle = lidGrad;
  ctx.beginPath();
  ctx.arc(380, 315, 175, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  // Main Tapered Cup Body (rich espresso gradient)
  const cupGrad = ctx.createLinearGradient(200, 315, 560, 860);
  cupGrad.addColorStop(0, "#F7ECE0");
  cupGrad.addColorStop(0.24, "#C48A55");
  cupGrad.addColorStop(0.65, "#4E2B18");
  cupGrad.addColorStop(1, "#2A150B");
  ctx.fillStyle = cupGrad;
  ctx.beginPath();
  ctx.moveTo(205, 315);
  ctx.lineTo(555, 315);
  ctx.lineTo(492, 860);
  ctx.lineTo(268, 860);
  ctx.closePath();
  ctx.fill();

  // Rim highlight
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(190, 298, 380, 30, 15);
  ctx.fill();

  // Signature Cup Sleeve
  ctx.fillStyle = "#FAF9F5";
  ctx.beginPath();
  ctx.roundRect(248, 495, 264, 165, 20);
  ctx.fill();
  ctx.fillStyle = "#0D4F09";
  ctx.font = '900 36px "Outfit", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ROAR", 380, 560);
  ctx.fillStyle = "#4F574F";
  ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("SIGNATURE ROAST", 380, 608);

  return c;
}

/** Extracts foreground subject cutout automatically (preserves native alpha or flood-strips uniform studio backdrop) */
export function extractForegroundSubject(
  src: HTMLImageElement | HTMLCanvasElement,
  tolerance: number
): HTMLCanvasElement {
  const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  const maxSide = 900;
  const scale = Math.min(1, maxSide / Math.max(1, sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.drawImage(src, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  // Check if image already has substantial transparency
  let transparentCount = 0;
  for (let i = 3; i < d.length; i += 16) {
    if (d[i] < 20) transparentCount++;
  }
  if (transparentCount > (w * h) / 40) {
    return c; // Already cutout PNG
  }

  // Sample 4 corners to estimate backdrop color & flood-fill strip from edges
  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  for (const idx of corners) {
    bgR += d[idx];
    bgG += d[idx + 1];
    bgB += d[idx + 2];
  }
  bgR /= 4;
  bgG /= 4;
  bgB /= 4;

  const thresh = Math.max(12, tolerance * 2.1);
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryPush = (px: number, py: number) => {
    const pos = py * w + px;
    if (visited[pos]) return;
    const idx = pos * 4;
    const dist = Math.hypot(d[idx] - bgR, d[idx + 1] - bgG, d[idx + 2] - bgB);
    if (dist <= thresh) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < w; x++) {
    tryPush(x, 0);
    tryPush(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryPush(0, y);
    tryPush(w - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const idx = pos * 4;
    d[idx + 3] = 0;
    const x = pos % w;
    const y = (pos - x) / w;
    if (x > 0) tryPush(x - 1, y);
    if (x < w - 1) tryPush(x + 1, y);
    if (y > 0) tryPush(x, y - 1);
    if (y < h - 1) tryPush(x, y + 1);
  }

  ctx.putImageData(img, 0, 0);
  return c;
}

export function renderDepthTextPosterCanvas(
  subjectCutout: HTMLCanvasElement,
  cfg: DepthTextConfig,
  logo: SegmentedLogo | null
): HTMLCanvasElement {
  const dims =
    cfg.ratio === "9:16"
      ? { w: 1080, h: 1920 }
      : cfg.ratio === "4:5"
        ? { w: 1080, h: 1350 }
        : { w: 1080, h: 1080 };

  const c = document.createElement("canvas");
  c.width = dims.w;
  c.height = dims.h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // 1. Editorial Gradient Backdrop + Soft Floor Plane
  const grad = ctx.createLinearGradient(0, 0, 0, dims.h);
  grad.addColorStop(0, cfg.bgColor1 || "#152515");
  grad.addColorStop(1, cfg.bgColor2 || "#0B120C");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, dims.w, dims.h);

  const floorY = Math.round(dims.h * 0.77);
  const floorGrad = ctx.createLinearGradient(0, floorY, 0, dims.h);
  floorGrad.addColorStop(0, "rgba(255,255,255,0.09)");
  floorGrad.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorY, dims.w, dims.h - floorY);

  // 2. GIANT EDITORIAL TEXT LAYER (BEHIND THE SUBJECT!)
  const lines = (cfg.headline || "SIGNATURE\nROAST")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 3);
  const fontSize = Math.round((dims.w * cfg.fontSizePct) / 100);
  const textCenterY = dims.h * (0.43 + cfg.textOffsetY / 100);

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${fontSize}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  const lineH = fontSize * 0.94;
  const startY = textCenterY - ((lines.length - 1) * lineH) / 2;

  lines.forEach((line, idx) => {
    const ly = startY + idx * lineH;
    if (cfg.outlineOnly) {
      ctx.strokeStyle = cfg.textColor || "#F5F2E8";
      ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.03));
      ctx.strokeText(line.toUpperCase(), dims.w / 2, ly);
    } else {
      ctx.fillStyle = cfg.textColor || "#F5F2E8";
      ctx.fillText(line.toUpperCase(), dims.w / 2, ly);
    }
  });
  ctx.restore();

  // Compute subject placement standing on the floor plane
  const baseMaxH = dims.h * 0.64 * cfg.subjectScale;
  const baseMaxW = dims.w * 0.76 * cfg.subjectScale;
  const fit = Math.min(
    baseMaxW / Math.max(1, subjectCutout.width),
    baseMaxH / Math.max(1, subjectCutout.height)
  );
  const dw = subjectCutout.width * fit;
  const dh = subjectCutout.height * fit;
  const dx = (dims.w - dw) / 2;
  const dy = floorY - dh + dh * 0.04;

  // 3. REALISTIC CONTACT SHADOW + GLASS SURFACE REFLECTION
  if (cfg.shadowStrength > 0) {
    const alpha = Math.min(0.75, (cfg.shadowStrength / 100) * 0.68);
    const sh = ctx.createRadialGradient(
      dims.w / 2,
      floorY + 8,
      dw * 0.08,
      dims.w / 2,
      floorY + 8,
      dw * 0.48
    );
    sh.addColorStop(0, `rgba(0,0,0,${alpha})`);
    sh.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(dims.w / 2, floorY + 8, dw * 0.46, Math.max(24, dw * 0.08), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (cfg.reflectionStrength > 0) {
    const refC = document.createElement("canvas");
    refC.width = Math.max(1, Math.round(dw));
    refC.height = Math.max(1, Math.round(dh * 0.45));
    const rctx = refC.getContext("2d");
    if (rctx) {
      rctx.save();
      rctx.translate(0, dh);
      rctx.scale(1, -1);
      rctx.drawImage(subjectCutout, 0, 0, dw, dh);
      rctx.restore();
      rctx.globalCompositeOperation = "destination-in";
      const fade = rctx.createLinearGradient(0, 0, 0, refC.height);
      fade.addColorStop(0, `rgba(255,255,255,${(cfg.reflectionStrength / 100) * 0.55})`);
      fade.addColorStop(1, "rgba(255,255,255,0)");
      rctx.fillStyle = fade;
      rctx.fillRect(0, 0, refC.width, refC.height);
      ctx.drawImage(refC, dx, floorY - 4);
    }
  }

  // 4. FOREGROUND SUBJECT LAYER (IN FRONT OF THE GIANT TEXT!)
  ctx.drawImage(subjectCutout, dx, dy, dw, dh);

  // Subtle top logo + bottom subline
  if (logo) {
    const tinted = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF");
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const lfit = Math.min(96 / Math.max(1, bw), 64 / Math.max(1, bh));
    const ldw = bw * lfit;
    const ldh = bh * lfit;
    ctx.globalAlpha = 0.9;
    ctx.drawImage(tinted, bx, by, bw, bh, (dims.w - ldw) / 2, 48, ldw, ldh);
    ctx.globalAlpha = 1;
  }

  if (cfg.subline.trim()) {
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(cfg.subline.trim().slice(0, 48), dims.w / 2, dims.h - 48);
  }

  return c;
}
