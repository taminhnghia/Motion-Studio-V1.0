import JSZip from "jszip";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import type { AgencyProfileSettings } from "./brandCloudStore";
import {
  DEFAULT_WORD_HEADER_FOOTER,
  extractBrandPalette,
  renderBrandSheetPageToBlob,
  type BrandSheetConfig,
} from "./brandSheetEngine";
import { buildAnimatedGifBytes, buildFramePngBlob } from "./exporters";
import {
  DEFAULT_PRINT_CARD_CONFIG,
  renderPrintCardToBlob,
  type PrintCardConfig,
} from "./printCardEngine";
import { ensureQrReady } from "./qrCanvas";

export interface ClientDeliveryKitOptions {
  brandName: string;
  tagline: string;
  agency: AgencyProfileSettings;
  customBgImage?: HTMLImageElement | null;
  beatEnvelope?: number[] | null;
  onProgress?: (pct: number, stepLabel: string) => void;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugify(raw: string): string {
  return (
    raw
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "thuong-hieu"
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.readAsDataURL(blob);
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

/**
 * Generates a commercial White-Label Client Delivery Package (.ZIP) containing:
 * - Animated Logo GIF (1:1)
 * - Transparent Cutout Logo PNG
 * - Brand Guideline Sheet PNG (with Word-style Header/Footer & Page Number)
 * - Print-Ready 2-sided Name Card (QR vCard) + Loyalty Card PNGs
 * - Branded standalone HTML Client Handover Portal (`BAN-GIAO-THUONG-HIEU.html`)
 */
export async function exportClientDeliveryKitZip(
  logo: SegmentedLogo,
  config: MotionConfig,
  options: ClientDeliveryKitOptions
): Promise<void> {
  const zip = new JSZip();
  const brand = options.brandName.trim() || "ROAR COFFEE";
  const slug = slugify(brand);
  const swatches = extractBrandPalette(logo);
  const primaryHex = swatches[0]?.hex || "#0D4F09";

  const qrCanvas = config.qrUrl.trim()
    ? await ensureQrReady(config.qrUrl, "#141714", "#FFFFFF")
    : null;

  // 1. Avatar 1:1 Animated GIF
  options.onProgress?.(10, "Đang tạo Logo động Avatar 1:1...");
  const avatarGifBytes = await buildAnimatedGifBytes(
    logo,
    { ...config, aspectRatio: "1:1" },
    {
      maxSide: 480,
      fps: 18,
      customBgImage: options.customBgImage,
      qrCanvas,
      beatEnvelope: options.beatEnvelope,
      onFrameProgress: (f) =>
        options.onProgress?.(10 + Math.round(f * 35), "Đang tạo Logo động Avatar 1:1..."),
    }
  );
  zip.file(`01-logo-dong/${slug}-avatar-1x1.gif`, avatarGifBytes);

  // 2. Transparent Cutout Logo PNG
  options.onProgress?.(50, "Đang xuất Logo PNG tách nền HD...");
  const cutoutBlob = await buildFramePngBlob(
    logo,
    {
      ...config,
      aspectRatio: "1:1",
      backdrop: "transparent",
      logoPosition: "center",
      headlineText: "",
      locationBadge: "",
      ctaText: "",
      qrUrl: "",
    },
    0.75,
    { customBgImage: null, qrCanvas: null }
  );
  zip.file(`02-logo-goc/${slug}-logo-tach-nen.png`, cutoutBlob);
  const cutoutDataUrl = await blobToDataUrl(cutoutBlob);

  // 3. Brand Guideline Sheet PNG (with Word Header/Footer)
  options.onProgress?.(64, "Đang xuất Bảng Quy Chuẩn Nhận Diện...");
  const sheetCfg: BrandSheetConfig = {
    brandName: brand,
    tagline: options.tagline || config.locationBadge || "Hệ thống quy chuẩn nhận diện thương hiệu",
    contactInfo: config.ctaText || `${options.agency.agencyWebsite} · ${options.agency.agencyHotline}`,
    editionLabel: `BỘ BÀN GIAO THƯƠNG HIỆU · ${new Date().getFullYear()}`,
    pageIndex: 1,
    wordLayout: {
      ...DEFAULT_WORD_HEADER_FOOTER,
      headerText: `BỘ BÀN GIAO NHẬN DIỆN · ${brand.toUpperCase()}`,
      footerText: `Thực hiện bởi ${options.agency.studioName} · ${options.agency.agencyHotline}`,
      totalPages: 1,
    },
  };
  const brandSheetBlob = await renderBrandSheetPageToBlob(logo, sheetCfg, 1);
  zip.file(`03-quy-chuan/${slug}-bang-nhan-dien.png`, brandSheetBlob);
  const sheetDataUrl = await blobToDataUrl(brandSheetBlob);

  // 4. Print-Ready 2-sided Name Card & Loyalty Card
  options.onProgress?.(78, "Đang tạo Danh thiếp & Thẻ Tích Điểm 300 DPI...");
  const nameCardCfg: PrintCardConfig = {
    ...DEFAULT_PRINT_CARD_CONFIG,
    cardType: "namecard",
    brandName: brand,
    tagline: options.tagline || DEFAULT_PRINT_CARD_CONFIG.tagline,
    address: config.locationBadge || DEFAULT_PRINT_CARD_CONFIG.address,
    hotline: config.ctaText || DEFAULT_PRINT_CARD_CONFIG.hotline,
    website: options.agency.agencyWebsite || DEFAULT_PRINT_CARD_CONFIG.website,
  };
  const ncFront = await renderPrintCardToBlob(logo, nameCardCfg, "front");
  const ncBack = await renderPrintCardToBlob(logo, nameCardCfg, "back");
  zip.file(`04-an-pham-in/danh-thiep-mat-truoc-300dpi.png`, ncFront);
  zip.file(`04-an-pham-in/danh-thiep-mat-sau-300dpi.png`, ncBack);

  const loyaltyCfg: PrintCardConfig = {
    ...nameCardCfg,
    cardType: "loyalty",
    previewStamped: 0,
    loyaltyQrUrl: config.qrUrl || DEFAULT_PRINT_CARD_CONFIG.loyaltyQrUrl,
  };
  const lcFront = await renderPrintCardToBlob(logo, loyaltyCfg, "front");
  const lcBack = await renderPrintCardToBlob(logo, loyaltyCfg, "back");
  zip.file(`04-an-pham-in/the-tich-diem-mat-truoc-300dpi.png`, lcFront);
  zip.file(`04-an-pham-in/the-tich-diem-mat-sau-300dpi.png`, lcBack);

  // 5. White-Label Client Handover Portal HTML
  options.onProgress?.(92, "Đang tạo trang Bàn giao White-Label...");
  const todayStr = new Date().toLocaleDateString("vi-VN");
  const proofBanner = config.proofMode
    ? `<div style="background:#FEF3C7;border:1px solid #F59E0B;color:#92400E;padding:10px 16px;border-radius:10px;font-weight:600;font-size:13px;margin-bottom:20px;">
        ⚠ ĐANG Ở CHẾ ĐỘ DUYỆT MẪU: ${escapeHtml(config.proofText || "BẢN XEM TRƯỚC · CHƯA THANH TOÁN")}
      </div>`
    : "";

  const handoverHtml = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Bàn giao Bộ Nhận Diện — ${escapeHtml(brand)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Plus Jakarta Sans", system-ui, -apple-system, sans-serif; background: #F7F7F4; color: #141714; line-height: 1.5; }
    .wrap { max-width: 980px; margin: 0 auto; padding: 32px 20px 64px; }
    .hero { background: #fff; border: 1px solid #E3E6E1; border-radius: 20px; padding: 28px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 20px; }
    .badge { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: ${primaryHex}; background: #F1F7F0; padding: 5px 10px; border-radius: 999px; }
    h1 { margin: 10px 0 4px; font-size: 28px; letter-spacing: -0.02em; }
    .sub { color: #5A625A; font-size: 14px; margin: 0; }
    .logo-box { width: 120px; height: 120px; border-radius: 16px; border: 1px solid #E3E6E1; background: #FAFBF9; display: flex; align-items: center; justify-content: center; padding: 14px; }
    .logo-box img { max-width: 100%; max-height: 100%; object-fit: contain; }
    .section { margin-top: 24px; background: #fff; border: 1px solid #E3E6E1; border-radius: 20px; padding: 24px; }
    .section h2 { margin: 0 0 14px; font-size: 17px; }
    .swatches { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
    .swatch { border: 1px solid #E3E6E1; border-radius: 12px; padding: 10px; cursor: pointer; background: #FAFBF9; }
    .swatch-color { height: 54px; border-radius: 8px; border: 1px solid rgba(0,0,0,0.08); margin-bottom: 8px; }
    .hex { font-family: monospace; font-weight: 700; font-size: 14px; color: ${primaryHex}; }
    .sheet-img { width: 100%; border-radius: 12px; border: 1px solid #E3E6E1; display: block; }
    .files { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
    .files li { padding: 12px 14px; border: 1px solid #E3E6E1; border-radius: 12px; background: #FAFBF9; font-size: 13px; }
    .footer { margin-top: 28px; padding-top: 18px; border-top: 1px solid #DDE1DC; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; font-size: 12px; color: #5A625A; }
    .btn { background: ${primaryHex}; color: #fff; border: 0; padding: 10px 18px; border-radius: 10px; font-weight: 600; cursor: pointer; font-size: 13px; }
    @media print { .btn { display: none; } body { background: #fff; } .section, .hero { break-inside: avoid; } }
  </style>
</head>
<body>
  <div class="wrap">
    ${proofBanner}
    <header class="hero">
      <div>
        <span class="badge">Hồ sơ bàn giao thương hiệu · ${todayStr}</span>
        <h1>${escapeHtml(brand)}</h1>
        <p class="sub">${escapeHtml(options.tagline || "Trọn bộ tài sản nhận diện số & ấn phẩm in ấn 300 DPI")}</p>
        <div style="margin-top:14px;">
          <button class="btn" onclick="window.print()">In hồ sơ / Lưu PDF</button>
        </div>
      </div>
      <div class="logo-box"><img src="${cutoutDataUrl}" alt="${escapeHtml(brand)}" /></div>
    </header>

    <section class="section">
      <h2>01. Bảng màu thương hiệu chuẩn (Bấm vào ô màu để sao chép mã HEX)</h2>
      <div class="swatches">
        ${swatches
          .map(
            (sw) => `<div class="swatch" onclick="navigator.clipboard?.writeText('${sw.hex}');this.querySelector('.hex').textContent='Đã chép ${sw.hex}'">
              <div class="swatch-color" style="background:${sw.hex}"></div>
              <div style="font-weight:600;font-size:13px">${escapeHtml(sw.role)}</div>
              <div class="hex">${sw.hex}</div>
              <div style="font-size:11px;color:#5A625A;font-family:monospace">${sw.rgbLabel}</div>
            </div>`
          )
          .join("")}
      </div>
    </section>

    <section class="section">
      <h2>02. Danh mục tệp tin đã đóng gói trong thư mục ZIP</h2>
      <ul class="files">
        <li><strong>01-logo-dong/</strong><br />Logo chuyển động Avatar 1:1 (.GIF)</li>
        <li><strong>02-logo-goc/</strong><br />Logo PNG tách nền trong suốt HD</li>
        <li><strong>03-quy-chuan/</strong><br />Bảng Quy Chuẩn Nhận Diện 1920×1360px</li>
        <li><strong>04-an-pham-in/</strong><br />Danh thiếp 2 mặt (QR vCard) &amp; Thẻ Tích Điểm 300 DPI</li>
      </ul>
    </section>

    <section class="section">
      <h2>03. Bản xem trước Quy chuẩn Thương hiệu</h2>
      <img class="sheet-img" src="${sheetDataUrl}" alt="Brand Guideline Sheet" />
    </section>

    <footer class="footer">
      <div><strong>${escapeHtml(options.agency.studioName)}</strong> · ${escapeHtml(options.agency.agencyWebsite)}</div>
      <div>Hỗ trợ kỹ thuật: ${escapeHtml(options.agency.agencyHotline)} · ${escapeHtml(options.agency.agencyEmail)}</div>
    </footer>
  </div>
</body>
</html>`;

  zip.file("BAN-GIAO-THUONG-HIEU.html", handoverHtml);

  options.onProgress?.(97, "Đang nén Gói Bàn Giao Khách Hàng (.ZIP)...");
  const zipBlob = await zip.generateAsync({ type: "blob" });
  options.onProgress?.(100, "Hoàn tất Gói Bàn Giao!");
  triggerDownload(zipBlob, `${slug}-goi-ban-giao-khach-hang.zip`);
}
