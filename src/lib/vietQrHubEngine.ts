import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";
import { downloadBlobFile } from "./logoImageLabEngine";

export interface VietnamBankInfo {
  bin: string;
  shortName: string;
  name: string;
}

export const VIETNAM_BANKS: VietnamBankInfo[] = [
  { bin: "970436", shortName: "Vietcombank", name: "Ngân hàng TMCP Ngoại thương Việt Nam" },
  { bin: "970407", shortName: "Techcombank", name: "Ngân hàng TMCP Kỹ thương Việt Nam" },
  { bin: "970422", shortName: "MB Bank", name: "Ngân hàng TMCP Quân đội" },
  { bin: "970418", shortName: "BIDV", name: "Ngân hàng TMCP Đầu tư & Phát triển VN" },
  { bin: "970415", shortName: "VietinBank", name: "Ngân hàng TMCP Công thương Việt Nam" },
  { bin: "970416", shortName: "ACB", name: "Ngân hàng TMCP Á Châu" },
  { bin: "970432", shortName: "VPBank", name: "Ngân hàng TMCP Việt Nam Thịnh Vượng" },
  { bin: "970423", shortName: "TPBank", name: "Ngân hàng TMCP Tiên Phong" },
  { bin: "970405", shortName: "Agribank", name: "Ngân hàng Nông nghiệp & PTNT VN" },
  { bin: "970403", shortName: "Sacombank", name: "Ngân hàng TMCP Sài Gòn Thương Tín" },
  { bin: "970441", shortName: "VIB", name: "Ngân hàng TMCP Quốc tế Việt Nam" },
  { bin: "970437", shortName: "HDBank", name: "Ngân hàng TMCP Phát triển TP.HCM" },
  { bin: "970443", shortName: "SHB", name: "Ngân hàng TMCP Sài Gòn - Hà Nội" },
  { bin: "970448", shortName: "OCB", name: "Ngân hàng TMCP Phương Đông" },
  { bin: "970426", shortName: "MSB", name: "Ngân hàng TMCP Hàng Hải" },
  { bin: "970431", shortName: "Eximbank", name: "Ngân hàng TMCP Xuất Nhập Khẩu" },
  { bin: "970449", shortName: "LPBank", name: "Ngân hàng TMCP Lộc Phát Việt Nam" },
  { bin: "970440", shortName: "SeABank", name: "Ngân hàng TMCP Đông Nam Á" },
  { bin: "546034", shortName: "CAKE", name: "Ngân hàng số CAKE by VPBank" },
  { bin: "963388", shortName: "Timo", name: "Ngân hàng số Timo by BVBank" },
];

export type QrStandeeThemeId = "roar-forest" | "minimal-white" | "warm-marble" | "dark-gold";

export interface VietQrConfig {
  bankBin: string;
  accountNo: string;
  accountName: string;
  amount: string;
  memo: string;
  brandName: string;
  theme: QrStandeeThemeId;
  embedLogoInQr: boolean;
  qrColor: string;
}

export type SmartQrKind = "google-review" | "zalo" | "wifi" | "vcard";

export interface SmartQrConfig {
  kind: SmartQrKind;
  brandName: string;
  theme: QrStandeeThemeId;
  embedLogoInQr: boolean;
  qrColor: string;
  // Google 5-star review
  reviewUrl: string;
  reviewReward: string;
  // Zalo OA / Order
  zaloPhoneOrUrl: string;
  zaloCta: string;
  // Wi-Fi
  wifiSsid: string;
  wifiPassword: string;
  wifiSecurity: "WPA" | "WEP" | "nopass";
  // vCard
  vcardName: string;
  vcardRole: string;
  vcardPhone: string;
  vcardEmail: string;
  vcardWebsite: string;
}

export const QR_STANDEE_THEMES: Array<{
  id: QrStandeeThemeId;
  label: string;
  bgA: string;
  bgB: string;
  cardBg: string;
  ink: string;
  muted: string;
  accent: string;
  isDark: boolean;
}> = [
  {
    id: "roar-forest",
    label: "ROAR Xanh Rừng",
    bgA: "#0D4F09",
    bgB: "#072E05",
    cardBg: "#FFFFFF",
    ink: "#141714",
    muted: "#586258",
    accent: "#0D4F09",
    isDark: true,
  },
  {
    id: "minimal-white",
    label: "Trắng Tối Giản",
    bgA: "#F7F8F5",
    bgB: "#ECEFE9",
    cardBg: "#FFFFFF",
    ink: "#141714",
    muted: "#5E665E",
    accent: "#0D4F09",
    isDark: false,
  },
  {
    id: "warm-marble",
    label: "Kem Cafe Ấm",
    bgA: "#F4EDE2",
    bgB: "#E6DAC8",
    cardBg: "#FFFFFF",
    ink: "#231B14",
    muted: "#6B5A49",
    accent: "#8C5220",
    isDark: false,
  },
  {
    id: "dark-gold",
    label: "Đen VIP Ánh Kim",
    bgA: "#161916",
    bgB: "#0C0E0C",
    cardBg: "#FFFFFF",
    ink: "#141714",
    muted: "#5C645C",
    accent: "#C59B43",
    isDark: true,
  },
];

/* ============================================================================
 * REAL EMVCo / NAPAS VIETQR PAYLOAD ENCODER (CRC-16/CCITT-FALSE)
 * Scannable on all Vietnamese mobile banking apps (VCB, TCB, MB, BIDV, MoMo...)
 * ============================================================================ */

function tlv(id: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${id}${len}${value}`;
}

function crc16CcittFalse(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function stripVietnameseDiacritics(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9 .\-_/]/g, "")
    .trim();
}

export function buildVietQrPayload(cfg: VietQrConfig): string {
  const cleanBin = cfg.bankBin.replace(/\D/g, "") || "970436";
  const cleanAccount = cfg.accountNo.replace(/\s+/g, "").trim() || "0000000000";
  const cleanAmount = cfg.amount.replace(/\D/g, "");
  const cleanMemo = stripVietnameseDiacritics(cfg.memo).slice(0, 50);

  // Tag 38: Merchant Account Information (NAPAS VietQR)
  const beneficiary = tlv("00", cleanBin) + tlv("01", cleanAccount);
  const tag38 =
    tlv("00", "A000000727") + tlv("01", beneficiary) + tlv("02", "QRIBFTTA");

  let body = "";
  body += tlv("00", "01"); // Payload Format Indicator
  body += tlv("01", cleanAmount ? "12" : "11"); // 11 = static, 12 = dynamic with amount
  body += tlv("38", tag38);
  body += tlv("53", "704"); // VND currency code
  if (cleanAmount) {
    body += tlv("54", cleanAmount);
  }
  body += tlv("58", "VN"); // Country code
  if (cleanMemo) {
    body += tlv("62", tlv("08", cleanMemo));
  }
  body += "6304"; // CRC tag + length

  return body + crc16CcittFalse(body);
}

export function buildSmartQrPayload(cfg: SmartQrConfig): string {
  if (cfg.kind === "google-review") {
    const raw = cfg.reviewUrl.trim();
    if (!raw) return "https://maps.google.com";
    if (/^https?:\/\//i.test(raw)) return raw;
    // Allow pasting Google Place ID directly (starts with ChIJ...)
    if (/^ChIJ[a-zA-Z0-9_-]+$/.test(raw)) {
      return `https://search.google.com/local/writereview?placeid=${raw}`;
    }
    return `https://${raw}`;
  }

  if (cfg.kind === "zalo") {
    const raw = cfg.zaloPhoneOrUrl.trim();
    if (!raw) return "https://zalo.me";
    if (/^https?:\/\//i.test(raw)) return raw;
    const digits = raw.replace(/\D/g, "");
    return digits ? `https://zalo.me/${digits}` : `https://zalo.me/${raw}`;
  }

  if (cfg.kind === "wifi") {
    const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
    const ssid = esc(cfg.wifiSsid.trim() || "ROAR_FREE_WIFI");
    const pass = esc(cfg.wifiPassword);
    return `WIFI:T:${cfg.wifiSecurity};S:${ssid};P:${pass};;`;
  }

  // vCard 3.0
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${cfg.vcardName.trim() || cfg.brandName || "ROAR COFFEE"}`,
    `ORG:${cfg.brandName.trim() || "ROAR COFFEE"}`,
    cfg.vcardRole.trim() ? `TITLE:${cfg.vcardRole.trim()}` : "",
    cfg.vcardPhone.trim() ? `TEL;TYPE=CELL:${cfg.vcardPhone.trim()}` : "",
    cfg.vcardEmail.trim() ? `EMAIL:${cfg.vcardEmail.trim()}` : "",
    cfg.vcardWebsite.trim() ? `URL:${cfg.vcardWebsite.trim()}` : "",
    "END:VCARD",
  ].filter(Boolean);
  return lines.join("\n");
}

function drawQrWithOptionalLogo(
  ctx: CanvasRenderingContext2D,
  qrCanvas: HTMLCanvasElement,
  logo: SegmentedLogo | null,
  embedLogo: boolean,
  x: number,
  y: number,
  size: number
): void {
  ctx.drawImage(qrCanvas, x, y, size, size);

  if (embedLogo && logo) {
    const badgeSize = Math.round(size * 0.22);
    const bx = x + (size - badgeSize) / 2;
    const by = y + (size - badgeSize) / 2;

    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeSize, badgeSize, Math.round(badgeSize * 0.22));
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const { x: lx, y: ly, w: lw, h: lh } = logo.bounds;
    const pad = badgeSize * 0.14;
    const fit = Math.min(
      (badgeSize - pad * 2) / Math.max(1, lw),
      (badgeSize - pad * 2) / Math.max(1, lh)
    );
    const dw = lw * fit;
    const dh = lh * fit;
    ctx.drawImage(
      logo.fullCanvas,
      lx,
      ly,
      lw,
      lh,
      bx + (badgeSize - dw) / 2,
      by + (badgeSize - dh) / 2,
      dw,
      dh
    );
    ctx.restore();
  }
}

export async function renderVietQrStandeeCanvas(
  cfg: VietQrConfig,
  logo: SegmentedLogo | null,
  scale = 1
): Promise<HTMLCanvasElement> {
  const w = Math.round(1240 * scale);
  const h = Math.round(1748 * scale);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const theme = QR_STANDEE_THEMES.find((t) => t.id === cfg.theme) ?? QR_STANDEE_THEMES[0];
  const bank = VIETNAM_BANKS.find((b) => b.bin === cfg.bankBin) ?? VIETNAM_BANKS[0];

  // Background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, theme.bgA);
  bg.addColorStop(1, theme.bgB);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative geometric accent ring
  ctx.save();
  ctx.strokeStyle = theme.isDark ? "rgba(255,255,255,0.08)" : "rgba(13,79,9,0.08)";
  ctx.lineWidth = Math.max(2, 4 * scale);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.14, w * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Top Brand Logo
  if (logo) {
    const tinted = getTintedCanvas(
      logo.fullCanvas,
      logo.fullTintedCache,
      theme.isDark ? "#FAFBF9" : null
    );
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min((260 * scale) / Math.max(1, bw), (124 * scale) / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, (w - dw) / 2, Math.round(86 * scale), dw, dh);
  }

  // Title
  ctx.fillStyle = theme.isDark ? "#FFFFFF" : theme.ink;
  ctx.font = `800 ${Math.round(52 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("QUÉT MÃ THANH TOÁN", w / 2, Math.round(284 * scale));

  ctx.fillStyle = theme.isDark ? "rgba(255,255,255,0.78)" : theme.muted;
  ctx.font = `500 ${Math.round(28 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText("Hỗ trợ mọi ứng dụng Ngân hàng & Ví điện tử (VietQR)", w / 2, Math.round(334 * scale));

  // Center White Card Container
  const cardX = Math.round(130 * scale);
  const cardY = Math.round(390 * scale);
  const cardW = w - cardX * 2;
  const cardH = Math.round(1150 * scale);
  ctx.save();
  ctx.fillStyle = theme.cardBg;
  ctx.shadowColor = "rgba(0,0,0,0.16)";
  ctx.shadowBlur = Math.round(42 * scale);
  ctx.shadowOffsetY = Math.round(18 * scale);
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, Math.round(36 * scale));
  ctx.fill();
  ctx.restore();

  // VietQR / Bank Header Row inside card
  ctx.fillStyle = theme.accent;
  ctx.font = `800 ${Math.round(34 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(`VietQR  ·  ${bank.shortName.toUpperCase()}`, w / 2, cardY + Math.round(78 * scale));

  // QR Code
  const payload = buildVietQrPayload(cfg);
  const qrCanvas = await ensureQrReady(payload, cfg.qrColor || "#141714", "#FFFFFF");
  const qrSize = Math.round(690 * scale);
  const qrX = (w - qrSize) / 2;
  const qrY = cardY + Math.round(118 * scale);

  if (qrCanvas) {
    drawQrWithOptionalLogo(ctx, qrCanvas, logo, cfg.embedLogoInQr, qrX, qrY, qrSize);
  }

  // Account Holder & Number Details
  const infoStartY = qrY + qrSize + Math.round(74 * scale);
  ctx.fillStyle = theme.ink;
  ctx.font = `800 ${Math.round(42 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    (cfg.accountName || cfg.brandName || "CHỦ TÀI KHOẢN").toUpperCase().slice(0, 32),
    w / 2,
    infoStartY
  );

  ctx.fillStyle = theme.accent;
  ctx.font = `700 ${Math.round(44 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(cfg.accountNo.trim() || "0123 456 789", w / 2, infoStartY + Math.round(66 * scale));

  ctx.fillStyle = theme.muted;
  ctx.font = `500 ${Math.round(26 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(bank.name, w / 2, infoStartY + Math.round(118 * scale));

  const amtNum = Number(cfg.amount.replace(/\D/g, ""));
  if (amtNum > 0) {
    ctx.fillStyle = theme.ink;
    ctx.font = `700 ${Math.round(30 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      `Số tiền mặc định: ${amtNum.toLocaleString("vi-VN")} đ`,
      w / 2,
      infoStartY + Math.round(168 * scale)
    );
  } else if (cfg.memo.trim()) {
    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(24 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(`Nội dung: ${cfg.memo.trim()}`, w / 2, infoStartY + Math.round(166 * scale));
  }

  // Footer Brand Name
  ctx.fillStyle = theme.isDark ? "rgba(255,255,255,0.82)" : theme.muted;
  ctx.font = `600 ${Math.round(28 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    `${(cfg.brandName || "ROAR COFFEE").toUpperCase()}  ·  CẢM ƠN QUÝ KHÁCH`,
    w / 2,
    h - Math.round(78 * scale)
  );

  return c;
}

export async function renderSmartQrStandeeCanvas(
  cfg: SmartQrConfig,
  logo: SegmentedLogo | null,
  scale = 1
): Promise<HTMLCanvasElement> {
  const w = Math.round(1240 * scale);
  const h = Math.round(1748 * scale);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  const theme = QR_STANDEE_THEMES.find((t) => t.id === cfg.theme) ?? QR_STANDEE_THEMES[0];

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, theme.bgA);
  bg.addColorStop(1, theme.bgB);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (logo) {
    const tinted = getTintedCanvas(
      logo.fullCanvas,
      logo.fullTintedCache,
      theme.isDark ? "#FAFBF9" : null
    );
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min((260 * scale) / Math.max(1, bw), (124 * scale) / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(tinted, bx, by, bw, bh, (w - dw) / 2, Math.round(86 * scale), dw, dh);
  }

  const headlineMap: Record<SmartQrKind, string> = {
    "google-review": "ĐÁNH GIÁ 5 SAO GOOGLE",
    zalo: "QUÉT MÃ NHẮN ZALO",
    wifi: "WI-FI MIỄN PHÍ",
    vcard: "LƯU DANH BẠ 1 CHẠM",
  };
  const subMap: Record<SmartQrKind, string> = {
    "google-review": "Ý kiến của bạn giúp quán phục vụ tốt hơn mỗi ngày",
    zalo: cfg.zaloCta || "Đặt món nhanh · Nhận ưu đãi thành viên mới",
    wifi: "Mở camera điện thoại quét để kết nối tự động",
    vcard: "Quét mã để lưu ngay số điện thoại & thông tin liên hệ",
  };

  ctx.fillStyle = theme.isDark ? "#FFFFFF" : theme.ink;
  ctx.font = `800 ${Math.round(52 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(headlineMap[cfg.kind], w / 2, Math.round(284 * scale));

  ctx.fillStyle = theme.isDark ? "rgba(255,255,255,0.8)" : theme.muted;
  ctx.font = `500 ${Math.round(28 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(subMap[cfg.kind], w / 2, Math.round(334 * scale));

  // Center Card
  const cardX = Math.round(130 * scale);
  const cardY = Math.round(396 * scale);
  const cardW = w - cardX * 2;
  const cardH = Math.round(1136 * scale);
  ctx.save();
  ctx.fillStyle = theme.cardBg;
  ctx.shadowColor = "rgba(0,0,0,0.16)";
  ctx.shadowBlur = Math.round(42 * scale);
  ctx.shadowOffsetY = Math.round(18 * scale);
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, Math.round(36 * scale));
  ctx.fill();
  ctx.restore();

  // Five gold stars for Google Review mode
  if (cfg.kind === "google-review") {
    ctx.fillStyle = "#F59E0B";
    ctx.font = `700 ${Math.round(62 * scale)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("★  ★  ★  ★  ★", w / 2, cardY + Math.round(92 * scale));
  } else {
    ctx.fillStyle = theme.accent;
    ctx.font = `700 ${Math.round(32 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), w / 2, cardY + Math.round(80 * scale));
  }

  const payload = buildSmartQrPayload(cfg);
  const qrCanvas = await ensureQrReady(payload, cfg.qrColor || "#141714", "#FFFFFF");
  const qrSize = Math.round(680 * scale);
  const qrX = (w - qrSize) / 2;
  const qrY = cardY + Math.round(126 * scale);
  if (qrCanvas) {
    drawQrWithOptionalLogo(ctx, qrCanvas, logo, cfg.embedLogoInQr, qrX, qrY, qrSize);
  }

  const footY = qrY + qrSize + Math.round(78 * scale);
  if (cfg.kind === "google-review") {
    ctx.fillStyle = theme.accent;
    ctx.font = `800 ${Math.round(36 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      (cfg.reviewReward || "TẶNG NGAY TOPPING / GIẢM 10%").slice(0, 36),
      w / 2,
      footY
    );
    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(25 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("Xuất trình màn hình đã đánh giá cho nhân viên tại quầy", w / 2, footY + Math.round(54 * scale));
  } else if (cfg.kind === "wifi") {
    ctx.fillStyle = theme.ink;
    ctx.font = `700 ${Math.round(36 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(`Wi-Fi: ${cfg.wifiSsid || "ROAR_FREE_WIFI"}`, w / 2, footY);
    ctx.fillStyle = theme.muted;
    ctx.font = `600 ${Math.round(32 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      cfg.wifiSecurity === "nopass" ? "Không mật khẩu" : `Pass: ${cfg.wifiPassword || "12345678"}`,
      w / 2,
      footY + Math.round(56 * scale)
    );
  } else if (cfg.kind === "zalo") {
    ctx.fillStyle = theme.accent;
    ctx.font = `800 ${Math.round(36 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(cfg.zaloPhoneOrUrl || "zalo.me/roarcoffee", w / 2, footY);
    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(25 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText("Mở ứng dụng Zalo → Quét mã QR để kết nối ngay", w / 2, footY + Math.round(54 * scale));
  } else {
    ctx.fillStyle = theme.ink;
    ctx.font = `800 ${Math.round(38 * scale)}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(cfg.vcardName || cfg.brandName || "ROAR COFFEE", w / 2, footY);
    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(26 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      [cfg.vcardRole, cfg.vcardPhone].filter(Boolean).join("  ·  "),
      w / 2,
      footY + Math.round(52 * scale)
    );
  }

  ctx.fillStyle = theme.isDark ? "rgba(255,255,255,0.82)" : theme.muted;
  ctx.font = `600 ${Math.round(28 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), w / 2, h - Math.round(78 * scale));

  return c;
}

export async function exportRawQrPng(
  payload: string,
  qrColor: string,
  logo: SegmentedLogo | null,
  embedLogo: boolean,
  filename: string
): Promise<void> {
  const qr = await ensureQrReady(payload, qrColor || "#141714", "#FFFFFF");
  if (!qr) return;
  const c = document.createElement("canvas");
  c.width = 1000;
  c.height = 1000;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 1000, 1000);
  drawQrWithOptionalLogo(ctx, qr, logo, embedLogo, 50, 50, 900);
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, "image/png"));
  if (blob) downloadBlobFile(blob, filename);
}
