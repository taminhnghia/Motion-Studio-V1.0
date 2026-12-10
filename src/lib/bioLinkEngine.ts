import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { ensureQrReady } from "./qrCanvas";

export type BioThemeId = "roar-forest" | "editorial-cream" | "obsidian-gold" | "clean-light";

export interface BioLinkButton {
  id: string;
  label: string;
  subtitle: string;
  url: string;
  highlight?: boolean;
}

export interface BioMenuItem {
  id: string;
  name: string;
  price: string;
  tag: string;
}

export interface BioLinkConfig {
  theme: BioThemeId;
  brandName: string;
  bio: string;
  hours: string;
  address: string;
  hotline: string;
  pageUrl: string;
  links: BioLinkButton[];
  menuItems: BioMenuItem[];
}

export const BIO_THEMES: Array<{
  id: BioThemeId;
  label: string;
  swatch: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentText: string;
  border: string;
  isDark: boolean;
}> = [
  {
    id: "roar-forest",
    label: "Xanh rừng ROAR",
    swatch: "#0B3B07",
    bg: "#092B06",
    surface: "#103D0B",
    ink: "#F7F4EC",
    muted: "rgba(247,244,236,0.72)",
    accent: "#E5B857",
    accentText: "#141714",
    border: "rgba(229,184,87,0.28)",
    isDark: true,
  },
  {
    id: "editorial-cream",
    label: "Kem mỹ thuật",
    swatch: "#FAF7F0",
    bg: "#F6F2E9",
    surface: "#FFFFFF",
    ink: "#162415",
    muted: "#5A6559",
    accent: "#0D4F09",
    accentText: "#FFFFFF",
    border: "#E3DFD3",
    isDark: false,
  },
  {
    id: "obsidian-gold",
    label: "Đêm ánh kim",
    swatch: "#141614",
    bg: "#0E100E",
    surface: "#181B18",
    ink: "#F6F3EC",
    muted: "rgba(246,243,236,0.68)",
    accent: "#E5B857",
    accentText: "#141614",
    border: "rgba(229,184,87,0.25)",
    isDark: true,
  },
  {
    id: "clean-light",
    label: "Sáng hiện đại",
    swatch: "#FFFFFF",
    bg: "#F4F6F3",
    surface: "#FFFFFF",
    ink: "#141714",
    muted: "#5E665E",
    accent: "#0D4F09",
    accentText: "#FFFFFF",
    border: "#E2E6E0",
    isDark: false,
  },
];

export const DEFAULT_BIO_CONFIG: BioLinkConfig = {
  theme: "editorial-cream",
  brandName: "ROAR COFFEE",
  bio: "Cà phê rang xay nguyên bản · Không gian làm việc & gặp gỡ hiện đại.",
  hours: "07:00 – 22:30 hằng ngày",
  address: "Quận 1, TP. Hồ Chí Minh",
  hotline: "1900 6868",
  pageUrl: "https://roarcoffee.vn",
  links: [
    {
      id: "l1",
      label: "Đặt hàng nhanh qua Zalo OA",
      subtitle: "Giao tận nơi trong 20 phút · Miễn phí ship < 3km",
      url: "https://zalo.me",
      highlight: true,
    },
    {
      id: "l2",
      label: "Đặt trên ShopeeFood / GrabFood",
      subtitle: "Nhiều mã giảm giá 30% mỗi ngày",
      url: "https://shopeefood.vn",
    },
    {
      id: "l3",
      label: "Chỉ đường Google Maps tới quán",
      subtitle: "Có chỗ đậu xe rộng rãi & Wi-Fi tốc độ cao",
      url: "https://maps.google.com",
    },
    {
      id: "l4",
      label: "Fanpage Facebook chính thức",
      subtitle: "Cập nhật ưu đãi thành viên & món mới",
      url: "https://facebook.com",
    },
  ],
  menuItems: [
    { id: "m1", name: "ROAR Signature Cold Brew", price: "55.000đ", tag: "Best Seller" },
    { id: "m2", name: "Bạc Xỉu Kem Muối Rang Xay", price: "49.000đ", tag: "Yêu thích" },
    { id: "m3", name: "Espresso Tonic Cam Sành", price: "58.000đ", tag: "Món mới" },
    { id: "m4", name: "Matcha Latte Uji Nhật Bản", price: "59.000đ", tag: "" },
  ],
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "#";
  if (/^(https?:\/\/|tel:|mailto:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function renderLogoToDataUrl(logo: SegmentedLogo | null, isDarkBg: boolean): string {
  if (!logo) return "";
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const src = getTintedCanvas(
    logo.fullCanvas,
    logo.fullTintedCache,
    isDarkBg ? "#F7F4EC" : null
  );
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
  const usable = size * 0.84;
  const fit = Math.min(usable / Math.max(1, bw), usable / Math.max(1, bh));
  const dw = bw * fit;
  const dh = bh * fit;
  ctx.drawImage(src, bx, by, bw, bh, (size - dw) / 2, (size - dh) / 2, dw, dh);
  return c.toDataURL("image/png");
}

export function buildStandaloneBioHtml(cfg: BioLinkConfig, logoDataUrl: string): string {
  const theme = BIO_THEMES.find((t) => t.id === cfg.theme) ?? BIO_THEMES[0];
  const linksHtml = cfg.links
    .filter((l) => l.label.trim().length > 0)
    .map(
      (l) => `
      <a class="link-card ${l.highlight ? "highlight" : ""}" href="${escapeHtml(
        sanitizeHref(l.url)
      )}" target="_blank" rel="noopener noreferrer">
        <div>
          <div class="link-title">${escapeHtml(l.label)}</div>
          ${l.subtitle.trim() ? `<div class="link-sub">${escapeHtml(l.subtitle)}</div>` : ""}
        </div>
        <span class="arrow">→</span>
      </a>`
    )
    .join("");

  const menuHtml = cfg.menuItems
    .filter((m) => m.name.trim().length > 0)
    .map(
      (m) => `
      <div class="menu-row">
        <div class="menu-info">
          <span class="menu-name">${escapeHtml(m.name)}</span>
          ${m.tag.trim() ? `<span class="menu-tag">${escapeHtml(m.tag)}</span>` : ""}
        </div>
        <span class="menu-price">${escapeHtml(m.price)}</span>
      </div>`
    )
    .join("");

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(cfg.brandName)} — Bio-Link & Thực Đơn</title>
  <meta name="description" content="${escapeHtml(cfg.bio)}" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: ${theme.bg};
      color: ${theme.ink};
      min-height: 100vh;
      display: flex;
      justify-content: center;
      padding: 28px 16px 48px;
    }
    .wrap { width: 100%; max-width: 440px; display: flex; flex-direction: column; gap: 18px; }
    .hero { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .avatar {
      width: 96px; height: 96px; border-radius: 24px;
      background: ${theme.surface}; border: 2px solid ${theme.border};
      display: flex; align-items: center; justify-content: center; padding: 12px;
      box-shadow: 0 10px 28px rgba(0,0,0,0.14);
    }
    .avatar img { max-width: 100%; max-height: 100%; object-fit: contain; }
    h1 { font-size: 22px; font-weight: 800; letter-spacing: -0.02em; }
    .bio { font-size: 13.5px; color: ${theme.muted}; line-height: 1.5; max-width: 340px; }
    .meta {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 8px;
      font-size: 12px; color: ${theme.muted};
    }
    .meta span {
      padding: 4px 10px; border-radius: 999px;
      background: ${theme.surface}; border: 1px solid ${theme.border};
    }
    .section-title {
      font-size: 11px; font-weight: 700; text-transform: uppercase;
      letter-spacing: 0.08em; color: ${theme.muted}; margin-bottom: 8px;
    }
    .links { display: flex; flex-direction: column; gap: 10px; }
    .link-card {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 14px 16px; border-radius: 14px; text-decoration: none;
      background: ${theme.surface}; color: ${theme.ink};
      border: 1px solid ${theme.border};
      transition: transform 0.15s ease, opacity 0.15s ease;
    }
    .link-card:hover { transform: translateY(-2px); }
    .link-card.highlight {
      background: ${theme.accent}; color: ${theme.accentText}; border-color: transparent;
    }
    .link-card.highlight .link-sub { color: ${theme.accentText}; opacity: 0.85; }
    .link-title { font-size: 14px; font-weight: 700; }
    .link-sub { font-size: 12px; color: ${theme.muted}; margin-top: 2px; }
    .arrow { font-size: 16px; font-weight: 700; flex-shrink: 0; }
    .menu-box {
      background: ${theme.surface}; border: 1px solid ${theme.border};
      border-radius: 16px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px;
    }
    .menu-row {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding-bottom: 10px; border-bottom: 1px solid ${theme.border};
    }
    .menu-row:last-child { padding-bottom: 0; border-bottom: none; }
    .menu-info { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .menu-name { font-size: 13.5px; font-weight: 600; }
    .menu-tag {
      font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 999px;
      background: ${theme.accent}; color: ${theme.accentText};
    }
    .menu-price { font-size: 13.5px; font-weight: 700; color: ${theme.accent}; white-space: nowrap; }
    .footer { text-align: center; font-size: 11.5px; color: ${theme.muted}; padding-top: 6px; }
  </style>
</head>
<body>
  <main class="wrap">
    <header class="hero">
      ${logoDataUrl ? `<div class="avatar"><img src="${logoDataUrl}" alt="${escapeHtml(cfg.brandName)}" /></div>` : ""}
      <h1>${escapeHtml(cfg.brandName)}</h1>
      ${cfg.bio.trim() ? `<p class="bio">${escapeHtml(cfg.bio)}</p>` : ""}
      <div class="meta">
        ${cfg.hours.trim() ? `<span>${escapeHtml(cfg.hours)}</span>` : ""}
        ${cfg.hotline.trim() ? `<span>Hotline: ${escapeHtml(cfg.hotline)}</span>` : ""}
      </div>
    </header>

    ${linksHtml ? `<section><div class="section-title">Liên kết nhanh</div><div class="links">${linksHtml}</div></section>` : ""}

    ${menuHtml ? `<section><div class="section-title">Thực đơn nổi bật</div><div class="menu-box">${menuHtml}</div></section>` : ""}

    <footer class="footer">
      ${cfg.address.trim() ? `<div>${escapeHtml(cfg.address)}</div>` : ""}
    </footer>
  </main>
</body>
</html>`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function renderBioQrCardBlob(
  cfg: BioLinkConfig,
  logo: SegmentedLogo | null
): Promise<Blob> {
  const size = 1000;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const theme = BIO_THEMES.find((t) => t.id === cfg.theme) ?? BIO_THEMES[0];

  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, size - 72, size - 72);

  if (logo) {
    const src = getTintedCanvas(
      logo.fullCanvas,
      logo.fullTintedCache,
      theme.isDark ? "#F7F4EC" : null
    );
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(220 / Math.max(1, bw), 110 / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(src, bx, by, bw, bh, (size - dw) / 2, 74, dw, dh);
  }

  ctx.fillStyle = theme.ink;
  ctx.font = '700 38px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText((cfg.brandName || "ROAR COFFEE").toUpperCase(), size / 2, 232);

  const qr = await ensureQrReady(cfg.pageUrl.trim() || "https://roarcoffee.vn", "#141714", "#FFFFFF");
  const qBox = 470;
  const qx = (size - qBox) / 2;
  const qy = 276;
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(qx, qy, qBox, qBox, 28);
  ctx.fill();
  if (qr) {
    ctx.drawImage(qr, qx + 28, qy + 28, qBox - 56, qBox - 56);
  }

  ctx.fillStyle = theme.accent;
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText("QUÉT MÃ XEM MENU & ĐẶT MÓN", size / 2, 815);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText([cfg.hours, cfg.hotline].filter(Boolean).join("  ·  "), size / 2, 868);
  ctx.fillText(cfg.address, size / 2, 912);

  return new Promise<Blob>((resolve, reject) => {
    c.toBlob((blob) => {
      if (!blob) reject(new Error("Không thể xuất mã QR."));
      else resolve(blob);
    }, "image/png");
  });
}

export function exportBioHtmlFile(cfg: BioLinkConfig, logo: SegmentedLogo | null): void {
  const theme = BIO_THEMES.find((t) => t.id === cfg.theme) ?? BIO_THEMES[0];
  const logoData = renderLogoToDataUrl(logo, theme.isDark);
  const html = buildStandaloneBioHtml(cfg, logoData);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  downloadBlob(blob, "bio-link-menu.html");
}

export async function exportBioPackZip(
  cfg: BioLinkConfig,
  logo: SegmentedLogo | null
): Promise<void> {
  const zip = new JSZip();
  const theme = BIO_THEMES.find((t) => t.id === cfg.theme) ?? BIO_THEMES[0];
  const logoData = renderLogoToDataUrl(logo, theme.isDark);
  zip.file("index.html", buildStandaloneBioHtml(cfg, logoData));
  const qrBlob = await renderBioQrCardBlob(cfg, logo);
  zip.file("qr-menu-dat-ban-1000px.png", qrBlob);
  zip.file(
    "HUONG-DAN-DANG-WEB.txt",
    [
      "HUONG DAN DANG TRANG BIO-LINK & QR MENU MIEN PHI:",
      "1. Mo file index.html bang trinh duyet de xem thu ngay.",
      "2. Keo tha file index.html len Netlify Drop (app.netlify.com/drop) hoac GitHub Pages de nhan link web chinh thuc mien phi.",
      "3. In file qr-menu-dat-ban-1000px.png de dat tai ban hoac quay thu ngan cho khach quet truc tiep.",
    ].join("\n")
  );
  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlob(zipBlob, "roar-bio-link-qr-menu-pack.zip");
}
