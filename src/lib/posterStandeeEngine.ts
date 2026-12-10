import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";

export type PosterTemplateId = "wifi-tent" | "promo-poster" | "signature-menu" | "qr-counter";
export type PosterFormatId = "a4-print" | "story-916";
export type PosterThemeId = "cream-editorial" | "brand-deep" | "espresso-gold" | "minimal-white";

export interface MenuLineItem {
  name: string;
  price: string;
}

export interface PosterStandeeConfig {
  template: PosterTemplateId;
  format: PosterFormatId;
  theme: PosterThemeId;
  headline: string;
  subline: string;
  highlightBadge: string;
  footerLine: string;
  // Wi-Fi specific
  wifiSsid: string;
  wifiPassword: string;
  wifiSecurity: "WPA" | "nopass";
  // Generic QR specific
  qrUrl: string;
  qrPrompt: string;
  // Menu specific
  menuItems: MenuLineItem[];
}

export const POSTER_DIMENSIONS: Record<PosterFormatId, { width: number; height: number; label: string }> = {
  "a4-print": { width: 1240, height: 1754, label: "Standee A4/A5 (1240×1754)" },
  "story-916": { width: 1080, height: 1920, label: "Poster dọc Story (1080×1920)" },
};

function escapeWifiField(v: string): string {
  return v.replace(/([\\;,:"])/g, "\\$1");
}

export function buildPosterQrPayload(cfg: PosterStandeeConfig): string {
  if (cfg.template === "wifi-tent") {
    const ssid = cfg.wifiSsid.trim();
    if (!ssid) return "";
    if (cfg.wifiSecurity === "nopass") {
      return `WIFI:T:nopass;S:${escapeWifiField(ssid)};;`;
    }
    return `WIFI:T:WPA;S:${escapeWifiField(ssid)};P:${escapeWifiField(cfg.wifiPassword)};;`;
  }
  return cfg.qrUrl.trim();
}

export function renderPosterStandee(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logo: SegmentedLogo,
  cfg: PosterStandeeConfig,
  qrCanvas: HTMLCanvasElement | null
): void {
  const [dr, dg, db] = logo.dominantRgb;
  const brandHex = `rgb(${dr}, ${dg}, ${db})`;
  const isDark = cfg.theme === "brand-deep" || cfg.theme === "espresso-gold";

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Background Palette
  if (cfg.theme === "brand-deep") {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, `rgb(${Math.round(dr * 0.72)}, ${Math.round(dg * 0.72)}, ${Math.round(db * 0.72)})`);
    grad.addColorStop(1, `rgb(${Math.round(dr * 0.28)}, ${Math.round(dg * 0.28)}, ${Math.round(db * 0.28)})`);
    ctx.fillStyle = grad;
  } else if (cfg.theme === "espresso-gold") {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#1C1814");
    grad.addColorStop(1, "#0C0A08");
    ctx.fillStyle = grad;
  } else if (cfg.theme === "minimal-white") {
    ctx.fillStyle = "#FFFFFF";
  } else {
    // cream-editorial
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "#FAF8F2");
    grad.addColorStop(1, "#F0ECE0");
    ctx.fillStyle = grad;
  }
  ctx.fillRect(0, 0, width, height);

  const primaryText = isDark ? "#F9F7F1" : "#141714";
  const mutedText = isDark ? "rgba(249, 247, 241, 0.74)" : "#525B52";
  const accentColor = cfg.theme === "espresso-gold" ? "#DEB155" : isDark ? "#A3E635" : brandHex;
  const borderColor = isDark ? "rgba(255, 255, 255, 0.16)" : "rgba(20, 23, 20, 0.12)";
  const surfaceBg = isDark ? "rgba(255, 255, 255, 0.07)" : "rgba(255, 255, 255, 0.88)";

  // Architectural outer inset frame
  const inset = Math.round(width * 0.055);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(2, Math.round(width * 0.0022));
  ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

  // Inner subtle corner accents
  const innerPad = Math.round(width * 0.095);
  const contentW = width - innerPad * 2;

  // 2. Top Brand Logo Lockup
  const logoTint = isDark ? "#F7F4EC" : null;
  const logoCanvas = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, logoTint);
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
  const logoMaxW = contentW * 0.42;
  const logoMaxH = height * 0.135;
  const logoFit = Math.min(logoMaxW / Math.max(1, bw), logoMaxH / Math.max(1, bh));
  const ldw = bw * logoFit;
  const ldh = bh * logoFit;
  const logoTopY = Math.round(height * 0.088);
  ctx.drawImage(logoCanvas, bx, by, bw, bh, (width - ldw) / 2, logoTopY, ldw, ldh);

  // Subtle horizontal divider under logo
  const divY = logoTopY + ldh + Math.round(height * 0.03);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(1.5, width * 0.0015);
  ctx.beginPath();
  ctx.moveTo(width * 0.36, divY);
  ctx.lineTo(width * 0.64, divY);
  ctx.stroke();

  // 3. Headline + Subline
  let curY = divY + Math.round(height * 0.055);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (cfg.highlightBadge.trim()) {
    const badgeText = cfg.highlightBadge.trim().toUpperCase();
    const bfs = Math.round(width * 0.025);
    ctx.font = `700 ${bfs}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = accentColor;
    ctx.fillText(badgeText, width / 2, curY, contentW);
    curY += Math.round(height * 0.045);
  }

  if (cfg.headline.trim()) {
    const hfs = Math.round(width * 0.068);
    ctx.font = `800 ${hfs}px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = primaryText;
    // Wrap into max 2 lines neatly if long
    const words = cfg.headline.trim().split(/\s+/);
    const lines: string[] = [];
    let current = "";
    for (const w of words) {
      const test = current ? `${current} ${w}` : w;
      if (ctx.measureText(test).width > contentW * 0.96 && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    lines.slice(0, 2).forEach((line, idx) => {
      ctx.fillText(line, width / 2, curY + idx * hfs * 1.15, contentW);
    });
    curY += Math.min(2, lines.length) * hfs * 1.18 + Math.round(height * 0.015);
  }

  if (cfg.subline.trim()) {
    const sfs = Math.round(width * 0.032);
    ctx.font = `500 ${sfs}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = mutedText;
    ctx.fillText(cfg.subline.trim(), width / 2, curY, contentW * 0.92);
    curY += Math.round(height * 0.055);
  }

  // 4. Template-Specific Core Visual Section
  const footerReserve = Math.round(height * 0.115);
  const bodyBottom = height - footerReserve;
  const availH = Math.max(200, bodyBottom - curY);

  if (cfg.template === "wifi-tent") {
    // Prominent Auto-Connect Wi-Fi QR Card + SSID / Password table
    const qrBoxSize = Math.min(contentW * 0.56, availH * 0.56);
    const qrPad = Math.round(qrBoxSize * 0.09);
    const cardW = qrBoxSize + qrPad * 2;
    const cardX = (width - cardW) / 2;
    const cardY = curY + Math.round(availH * 0.02);

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardW, Math.round(width * 0.03));
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = Math.max(2, width * 0.002);
    ctx.stroke();

    if (qrCanvas) {
      ctx.drawImage(qrCanvas, cardX + qrPad, cardY + qrPad, qrBoxSize, qrBoxSize);
    }

    const infoY = cardY + cardW + Math.round(height * 0.045);
    const infoBoxH = Math.round(height * 0.145);
    ctx.fillStyle = surfaceBg;
    ctx.beginPath();
    ctx.roundRect(innerPad, infoY, contentW, infoBoxH, Math.round(width * 0.025));
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    const row1Y = infoY + infoBoxH * 0.32;
    const row2Y = infoY + infoBoxH * 0.7;
    const labelFs = Math.round(width * 0.026);
    const valFs = Math.round(width * 0.038);

    ctx.textAlign = "left";
    ctx.font = `600 ${labelFs}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = mutedText;
    ctx.fillText("TÊN MẠNG (WI-FI)", innerPad + width * 0.045, row1Y);
    ctx.fillText("MẬT KHẨU", innerPad + width * 0.045, row2Y);

    ctx.textAlign = "right";
    ctx.font = `700 ${valFs}px "JetBrains Mono", monospace`;
    ctx.fillStyle = primaryText;
    ctx.fillText(cfg.wifiSsid.trim() || "ROAR_COFFEE", width - innerPad - width * 0.045, row1Y, contentW * 0.56);
    ctx.fillText(
      cfg.wifiSecurity === "nopass" ? "Không mật khẩu" : cfg.wifiPassword || "••••••••",
      width - innerPad - width * 0.045,
      row2Y,
      contentW * 0.56
    );
  } else if (cfg.template === "signature-menu") {
    // Editorial Featured Menu List + Compact QR at bottom
    const listX = innerPad;
    const listY = curY + Math.round(height * 0.01);
    const rowH = Math.round(height * 0.088);
    const validItems = cfg.menuItems.filter((m) => m.name.trim().length > 0);
    const boxH = Math.max(rowH, validItems.length * rowH + Math.round(height * 0.04));

    ctx.fillStyle = surfaceBg;
    ctx.beginPath();
    ctx.roundRect(listX, listY, contentW, boxH, Math.round(width * 0.025));
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    const itemFs = Math.round(width * 0.036);
    const priceFs = Math.round(width * 0.038);
    const padIn = Math.round(width * 0.05);

    validItems.forEach((item, idx) => {
      const y = listY + Math.round(height * 0.02) + idx * rowH + rowH / 2;
      ctx.textAlign = "left";
      ctx.font = `600 ${itemFs}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = primaryText;
      ctx.fillText(`${String(idx + 1).padStart(2, "0")}. ${item.name.trim()}`, listX + padIn, y, contentW * 0.65);

      ctx.textAlign = "right";
      ctx.font = `700 ${priceFs}px "JetBrains Mono", monospace`;
      ctx.fillStyle = accentColor;
      ctx.fillText(item.price.trim(), listX + contentW - padIn, y);

      if (idx < validItems.length - 1) {
        ctx.strokeStyle = borderColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(listX + padIn, y + rowH / 2);
        ctx.lineTo(listX + contentW - padIn, y + rowH / 2);
        ctx.stroke();
      }
    });

    if (qrCanvas) {
      const qrY = listY + boxH + Math.round(height * 0.035);
      const qSize = Math.min(Math.round(width * 0.2), Math.max(96, bodyBottom - qrY - 24));
      if (qSize >= 84) {
        const qPad = Math.round(qSize * 0.1);
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(listX, qrY, qSize + qPad * 2, qSize + qPad * 2, 16);
        ctx.fill();
        ctx.drawImage(qrCanvas, listX + qPad, qrY + qPad, qSize, qSize);

        ctx.textAlign = "left";
        ctx.font = `700 ${Math.round(width * 0.032)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = primaryText;
        ctx.fillText(
          cfg.qrPrompt.trim() || "Quét mã xem toàn bộ Menu",
          listX + qSize + qPad * 2 + width * 0.04,
          qrY + qSize * 0.42,
          contentW - qSize - qPad * 2 - width * 0.05
        );
        ctx.font = `500 ${Math.round(width * 0.025)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = mutedText;
        ctx.fillText(
          cfg.qrUrl.replace(/^https?:\/\//, ""),
          listX + qSize + qPad * 2 + width * 0.04,
          qrY + qSize * 0.72,
          contentW - qSize - qPad * 2 - width * 0.05
        );
      }
    }
  } else {
    // Promo Poster OR Counter QR Standee
    const qrBoxSize = Math.min(contentW * 0.56, availH * 0.62);
    const qrPad = Math.round(qrBoxSize * 0.09);
    const cardW = qrBoxSize + qrPad * 2;
    const cardX = (width - cardW) / 2;
    const cardY = curY + Math.round((availH - cardW - height * 0.08) * 0.45);

    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardW, Math.round(width * 0.03));
    ctx.fill();
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = Math.max(2, width * 0.002);
    ctx.stroke();

    if (qrCanvas) {
      ctx.drawImage(qrCanvas, cardX + qrPad, cardY + qrPad, qrBoxSize, qrBoxSize);
    } else {
      ctx.textAlign = "center";
      ctx.font = `600 ${Math.round(width * 0.028)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = "#707870";
      ctx.fillText("Nhập đường dẫn để hiện mã QR", width / 2, cardY + cardW / 2);
    }

    ctx.textAlign = "center";
    ctx.font = `700 ${Math.round(width * 0.032)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = accentColor;
    ctx.fillText(
      cfg.qrPrompt.trim() || "Mở Camera điện thoại để quét mã",
      width / 2,
      cardY + cardW + Math.round(height * 0.045),
      contentW
    );
  }

  // 5. Bottom Footer Line
  if (cfg.footerLine.trim()) {
    const fy = height - Math.round(height * 0.088);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = Math.max(1, width * 0.0012);
    ctx.beginPath();
    ctx.moveTo(innerPad, fy - Math.round(height * 0.028));
    ctx.lineTo(width - innerPad, fy - Math.round(height * 0.028));
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = `600 ${Math.round(width * 0.027)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = mutedText;
    ctx.fillText(cfg.footerLine.trim(), width / 2, fy + Math.round(height * 0.004), contentW);
  }

  ctx.restore();
}

export async function exportPosterStandeePng(
  logo: SegmentedLogo,
  cfg: PosterStandeeConfig,
  qrCanvas: HTMLCanvasElement | null
): Promise<void> {
  const dims = POSTER_DIMENSIONS[cfg.format];
  const canvas = document.createElement("canvas");
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas Poster.");

  renderPosterStandee(ctx, dims.width, dims.height, logo, cfg, qrCanvas);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Lỗi xuất PNG Poster."))), "image/png");
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `roar-standee-${cfg.template}-${cfg.format}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
