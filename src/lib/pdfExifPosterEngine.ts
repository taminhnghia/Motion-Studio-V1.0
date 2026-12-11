import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "./logoImageLabEngine";

/* ============================================================================
 * 1. CURATED STUDIO PHOTO BACKDROPS (For Demo PDF Pages & Quick Poster)
 * ============================================================================ */

export type StarterSceneId = "espresso-warm" | "cream-editorial" | "forest-luxury" | "night-roast";

export const STARTER_SCENES: Array<{ id: StarterSceneId; label: string; swatch: string }> = [
  { id: "espresso-warm", label: "Cà phê ấm áp", swatch: "#5C3A21" },
  { id: "cream-editorial", label: "Kem thanh lịch", swatch: "#EDE8DF" },
  { id: "forest-luxury", label: "Rừng xanh ROAR", swatch: "#0D4F09" },
  { id: "night-roast", label: "Đêm sang trọng", swatch: "#1A1E1B" },
];

export function createStarterSceneCanvas(
  scene: StarterSceneId,
  width = 1080,
  height = 1350,
  brandName = "ROAR COFFEE",
  pageLabel?: string
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  const grad = ctx.createLinearGradient(0, 0, width * 0.8, height);
  if (scene === "espresso-warm") {
    grad.addColorStop(0, "#4B2E1A");
    grad.addColorStop(0.55, "#784B2A");
    grad.addColorStop(1, "#2A180D");
  } else if (scene === "cream-editorial") {
    grad.addColorStop(0, "#F7F4EE");
    grad.addColorStop(0.6, "#ECE5D9");
    grad.addColorStop(1, "#DDD4C3");
  } else if (scene === "forest-luxury") {
    grad.addColorStop(0, "#0A3D07");
    grad.addColorStop(0.55, "#156311");
    grad.addColorStop(1, "#072705");
  } else {
    grad.addColorStop(0, "#141816");
    grad.addColorStop(0.55, "#232B26");
    grad.addColorStop(1, "#0D100E");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft studio spotlight glow
  const glow = ctx.createRadialGradient(
    width * 0.52,
    height * 0.36,
    width * 0.04,
    width * 0.52,
    height * 0.36,
    width * 0.65
  );
  if (scene === "cream-editorial") {
    glow.addColorStop(0, "rgba(255,255,255,0.75)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
  } else {
    glow.addColorStop(0, "rgba(255,232,190,0.22)");
    glow.addColorStop(1, "rgba(255,232,190,0)");
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural tabletop & botanical rings
  ctx.save();
  ctx.strokeStyle =
    scene === "cream-editorial" ? "rgba(13,79,9,0.08)" : "rgba(255,255,255,0.08)";
  ctx.lineWidth = Math.max(2, width * 0.0025);
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.44, Math.min(width, height) * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle =
    scene === "cream-editorial" ? "rgba(13,79,9,0.04)" : "rgba(0,0,0,0.22)";
  ctx.fillRect(0, height * 0.74, width, height * 0.26);
  ctx.restore();

  if (pageLabel) {
    const isLight = scene === "cream-editorial";
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isLight ? "#0D4F09" : "#D4AF37";
    ctx.font = `700 ${Math.round(width * 0.032)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(brandName.toUpperCase(), width * 0.5, height * 0.38);

    ctx.fillStyle = isLight ? "#141714" : "#FFFFFF";
    ctx.font = `800 ${Math.round(width * 0.058)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(pageLabel, width * 0.5, height * 0.46);

    ctx.fillStyle = isLight ? "#5E665E" : "rgba(255,255,255,0.74)";
    ctx.font = `500 ${Math.round(width * 0.024)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText("Tài liệu mẫu · Bạn có thể tải ảnh Menu / Báo giá thật lên", width * 0.5, height * 0.53);
    ctx.restore();
  }

  return canvas;
}

/* ============================================================================
 * 2. MULTI-IMAGE TO PDF 1.4 BINARY WRITER & EXIF/GPS STRIPPER (100% CLIENT)
 * ============================================================================ */

export type PdfPageMode = "a4-portrait" | "a4-landscape" | "fit-image";
export type CleanImageFormat = "image/jpeg" | "image/webp" | "image/png";

export interface PdfPhotoItem {
  id: string;
  name: string;
  source: HTMLImageElement | HTMLCanvasElement;
  previewUrl: string;
  rotationDeg: 0 | 90 | 180 | 270;
  originalBytes: number;
}

export interface PdfExportOptions {
  pageMode: PdfPageMode;
  marginPx: number;
  showPageNumbers: boolean;
  brandFooter: string;
  jpegQuality: number; // 0.65..0.95
}

function getSourceDimensions(src: HTMLImageElement | HTMLCanvasElement): { w: number; h: number } {
  if (src instanceof HTMLImageElement) {
    return {
      w: src.naturalWidth || src.width || 1,
      h: src.naturalHeight || src.height || 1,
    };
  }
  return { w: src.width || 1, h: src.height || 1 };
}

export function renderRotatedCleanCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  rotationDeg: 0 | 90 | 180 | 270,
  maxSide = 0
): HTMLCanvasElement {
  const { w: rawW, h: rawH } = getSourceDimensions(source);
  const rotated = rotationDeg === 90 || rotationDeg === 270;
  let outW = rotated ? rawH : rawW;
  let outH = rotated ? rawW : rawH;

  if (maxSide > 0 && Math.max(outW, outH) > maxSide) {
    const scale = maxSide / Math.max(outW, outH);
    outW = Math.max(1, Math.round(outW * scale));
    outH = Math.max(1, Math.round(outH * scale));
  }

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.translate(outW * 0.5, outH * 0.5);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  const drawW = rotated ? outH : outW;
  const drawH = rotated ? outW : outH;
  ctx.drawImage(source, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  ctx.restore();
  return canvas;
}

function renderPdfPageCanvas(
  item: PdfPhotoItem,
  pageIndex: number,
  totalPages: number,
  opts: PdfExportOptions
): { canvas: HTMLCanvasElement; ptW: number; ptH: number } {
  const rotatedImg = renderRotatedCleanCanvas(item.source, item.rotationDeg, 2200);

  let pagePxW = 1240;
  let pagePxH = 1754;
  let ptW = 595.28;
  let ptH = 841.89;

  if (opts.pageMode === "a4-landscape") {
    pagePxW = 1754;
    pagePxH = 1240;
    ptW = 841.89;
    ptH = 595.28;
  } else if (opts.pageMode === "fit-image") {
    const maxPx = 1800;
    const scale = Math.min(1, maxPx / Math.max(rotatedImg.width, rotatedImg.height));
    pagePxW = Math.max(300, Math.round(rotatedImg.width * scale) + opts.marginPx * 2);
    pagePxH =
      Math.max(300, Math.round(rotatedImg.height * scale) + opts.marginPx * 2) +
      (opts.showPageNumbers ? 44 : 0);
    const ptScale = 841.89 / Math.max(pagePxW, pagePxH);
    ptW = Math.round(pagePxW * ptScale * 100) / 100;
    ptH = Math.round(pagePxH * ptScale * 100) / 100;
  }

  const canvas = document.createElement("canvas");
  canvas.width = pagePxW;
  canvas.height = pagePxH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { canvas, ptW, ptH };

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, pagePxW, pagePxH);

  const footerH = opts.showPageNumbers ? 46 : 0;
  const availW = Math.max(60, pagePxW - opts.marginPx * 2);
  const availH = Math.max(60, pagePxH - opts.marginPx * 2 - footerH);
  const fitScale = Math.min(availW / rotatedImg.width, availH / rotatedImg.height);
  const drawW = rotatedImg.width * fitScale;
  const drawH = rotatedImg.height * fitScale;
  const dx = (pagePxW - drawW) * 0.5;
  const dy = opts.marginPx + (availH - drawH) * 0.5;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(rotatedImg, dx, dy, drawW, drawH);

  if (opts.showPageNumbers) {
    ctx.save();
    ctx.fillStyle = "#6E766E";
    ctx.font = `500 20px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textBaseline = "middle";
    const footerY = pagePxH - Math.max(24, footerH * 0.55);

    if (opts.brandFooter.trim()) {
      ctx.textAlign = "left";
      ctx.fillText(opts.brandFooter.trim(), Math.max(44, opts.marginPx), footerY);
    }
    ctx.textAlign = "right";
    ctx.fillText(
      `Trang ${pageIndex + 1} / ${totalPages}`,
      pagePxW - Math.max(44, opts.marginPx),
      footerY
    );
    ctx.restore();
  }

  return { canvas, ptW, ptH };
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", Math.max(0.5, Math.min(0.96, quality)))
  );
  if (!blob) throw new Error("Không thể mã hóa trang ảnh sang JPEG.");
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Pure client-side PDF 1.4 binary writer embedding JPEG image streams (/DCTDecode).
 * Zero external PDF library needed, 100% offline and compliant with Adobe/Chrome/Preview/Zalo.
 */
export async function buildMultiPagePdfBlob(
  items: PdfPhotoItem[],
  opts: PdfExportOptions,
  onProgress?: (current: number, total: number) => void
): Promise<Blob> {
  if (items.length === 0) {
    throw new Error("Vui lòng thêm ít nhất 1 hình ảnh để ghép PDF.");
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;

  const pushStr = (s: string) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    byteOffset += bytes.length;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteOffset += bytes.length;
  };

  // Header + binary marker
  pushStr("%PDF-1.4\n");
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const totalPages = items.length;
  const totalObjs = 2 + totalPages * 3;
  const offsets: number[] = new Array(totalObjs + 1).fill(0);

  // 1 0 obj: Catalog
  offsets[1] = byteOffset;
  pushStr("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  // 2 0 obj: Pages tree
  const kidRefs = items.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  offsets[2] = byteOffset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [ ${kidRefs} ] /Count ${totalPages} >>\nendobj\n`);

  for (let i = 0; i < totalPages; i++) {
    onProgress?.(i + 1, totalPages);
    const { canvas, ptW, ptH } = renderPdfPageCanvas(items[i], i, totalPages, opts);
    const jpegBytes = await canvasToJpegBytes(canvas, opts.jpegQuality);

    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imgObjId = 5 + i * 3;

    // Page object
    offsets[pageObjId] = byteOffset;
    pushStr(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [ 0 0 ${ptW.toFixed(2)} ${ptH.toFixed(2)} ] /Resources << /XObject << /Im${i} ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );

    // Content stream drawing the full-page JPEG
    const streamCmd = `q ${ptW.toFixed(2)} 0 0 ${ptH.toFixed(2)} 0 0 cm /Im${i} Do Q\n`;
    const streamBytes = encoder.encode(streamCmd);
    offsets[contentObjId] = byteOffset;
    pushStr(
      `${contentObjId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`
    );
    pushBytes(streamBytes);
    pushStr("endstream\nendobj\n");

    // Image XObject
    offsets[imgObjId] = byteOffset;
    pushStr(
      `${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushStr("\nendstream\nendobj\n");
  }

  // XRef table
  const xrefOffset = byteOffset;
  pushStr(`xref\n0 ${totalObjs + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjs; id++) {
    pushStr(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }

  // Trailer
  pushStr(
    `trailer\n<< /Size ${totalObjs + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}

export async function exportExifFreeZip(
  items: PdfPhotoItem[],
  format: CleanImageFormat,
  quality: number
): Promise<{ count: number; totalOutBytes: number }> {
  if (items.length === 0) {
    throw new Error("Chưa có ảnh nào để xóa EXIF/GPS.");
  }

  const ext = format === "image/webp" ? "webp" : format === "image/png" ? "png" : "jpg";
  const q = format === "image/png" ? undefined : Math.max(0.5, Math.min(0.98, quality));

  if (items.length === 1) {
    const cleanCanvas = renderRotatedCleanCanvas(items[0].source, items[0].rotationDeg, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      cleanCanvas.toBlob(resolve, format, q)
    );
    if (!blob) throw new Error("Không thể tạo ảnh sạch EXIF.");
    const base =
      items[0].name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") || "clean-photo";
    downloadBlobFile(blob, `${base}-no-exif.${ext}`);
    return { count: 1, totalOutBytes: blob.size };
  }

  const zip = new JSZip();
  let totalOutBytes = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const cleanCanvas = renderRotatedCleanCanvas(item.source, item.rotationDeg, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      cleanCanvas.toBlob(resolve, format, q)
    );
    if (!blob) continue;
    totalOutBytes += blob.size;
    const base =
      item.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") || `photo-${i + 1}`;
    zip.file(`${String(i + 1).padStart(2, "0")}-${base}-clean.${ext}`, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `anh-sach-exif-gps-${items.length}-anh.zip`);
  return { count: items.length, totalOutBytes };
}

/* ============================================================================
 * 3. QUICK POSTER & TYPOGRAPHY LAYER STUDIO (CANVA MINI — 100% LOCAL)
 * ============================================================================ */

export type PosterRatioId = "1:1" | "4:5" | "9:16" | "16:9";
export type PosterLayerKind = "text" | "badge" | "bubble" | "arrow" | "logo";

export interface PosterLayer {
  id: string;
  kind: PosterLayerKind;
  text: string;
  x: number; // 0..1 normalized center
  y: number; // 0..1 normalized center
  scale: number; // 0.4..2.5
  rotationDeg: number; // -180..180
  color: string;
  bgColor: string; // hex or "transparent"
  fontSize: number; // base font px at 1080 width
}

export interface PosterTemplateEntry {
  id: string;
  name: string;
  ratio: PosterRatioId;
  scene: StarterSceneId;
  overlayOpacity: number;
  layers: PosterLayer[];
}

export const POSTER_RATIOS: Array<{ id: PosterRatioId; label: string; w: number; h: number }> = [
  { id: "1:1", label: "1:1 Vuông", w: 1080, h: 1080 },
  { id: "4:5", label: "4:5 FB/IG", w: 1080, h: 1350 },
  { id: "9:16", label: "9:16 Story", w: 1080, h: 1920 },
  { id: "16:9", label: "16:9 Banner", w: 1920, h: 1080 },
];

export const SALES_BADGE_PRESETS: Array<{ label: string; color: string; bgColor: string }> = [
  { label: "GIẢM 50%", color: "#FFFFFF", bgColor: "#D92D20" },
  { label: "FREESHIP", color: "#FFFFFF", bgColor: "#0D4F09" },
  { label: "MỚI", color: "#141714", bgColor: "#F5C542" },
  { label: "HOT", color: "#FFFFFF", bgColor: "#EA580C" },
  { label: "ĐÁNH GIÁ 5★", color: "#141714", bgColor: "#FDE047" },
  { label: "MUA 1 TẶNG 1", color: "#FFFFFF", bgColor: "#B42318" },
];

export const BUILTIN_POSTER_TEMPLATES: PosterTemplateEntry[] = [
  {
    id: "tpl-flash-sale",
    name: "Flash Sale Cuối Tuần",
    ratio: "4:5",
    scene: "espresso-warm",
    overlayOpacity: 35,
    layers: [
      {
        id: "l-logo",
        kind: "logo",
        text: "LOGO",
        x: 0.5,
        y: 0.14,
        scale: 0.9,
        rotationDeg: 0,
        color: "#FFFFFF",
        bgColor: "transparent",
        fontSize: 48,
      },
      {
        id: "l-badge",
        kind: "badge",
        text: "GIẢM 50%",
        x: 0.78,
        y: 0.25,
        scale: 1.05,
        rotationDeg: 10,
        color: "#FFFFFF",
        bgColor: "#D92D20",
        fontSize: 44,
      },
      {
        id: "l-title",
        kind: "text",
        text: "ƯU ĐÃI CUỐI TUẦN\nCHỈ TỪ 29K",
        x: 0.5,
        y: 0.52,
        scale: 1,
        rotationDeg: 0,
        color: "#FFFFFF",
        bgColor: "transparent",
        fontSize: 82,
      },
      {
        id: "l-bubble",
        kind: "bubble",
        text: "Đặt ngay qua Zalo · Giao 15 phút!",
        x: 0.5,
        y: 0.74,
        scale: 1,
        rotationDeg: 0,
        color: "#141714",
        bgColor: "#FFFFFF",
        fontSize: 34,
      },
      {
        id: "l-sub",
        kind: "text",
        text: "Áp dụng Thứ 6 – Chủ Nhật · Số lượng có hạn",
        x: 0.5,
        y: 0.89,
        scale: 1,
        rotationDeg: 0,
        color: "#F5DFC2",
        bgColor: "rgba(0,0,0,0.45)",
        fontSize: 30,
      },
    ],
  },
  {
    id: "tpl-new-arrival",
    name: "Món Mới Ra Mắt",
    ratio: "1:1",
    scene: "cream-editorial",
    overlayOpacity: 0,
    layers: [
      {
        id: "l-logo",
        kind: "logo",
        text: "LOGO",
        x: 0.19,
        y: 0.14,
        scale: 0.8,
        rotationDeg: 0,
        color: "#141714",
        bgColor: "transparent",
        fontSize: 48,
      },
      {
        id: "l-badge",
        kind: "badge",
        text: "MỚI",
        x: 0.82,
        y: 0.16,
        scale: 1.1,
        rotationDeg: -8,
        color: "#141714",
        bgColor: "#F5C542",
        fontSize: 46,
      },
      {
        id: "l-title",
        kind: "text",
        text: "BỘ SƯU TẬP\nMÙA HÈ 2026",
        x: 0.5,
        y: 0.48,
        scale: 1,
        rotationDeg: 0,
        color: "#0D4F09",
        bgColor: "transparent",
        fontSize: 86,
      },
      {
        id: "l-arrow",
        kind: "arrow",
        text: "",
        x: 0.5,
        y: 0.67,
        scale: 0.9,
        rotationDeg: 90,
        color: "#0D4F09",
        bgColor: "transparent",
        fontSize: 40,
      },
      {
        id: "l-cta",
        kind: "text",
        text: "THỬ NGAY HÔM NAY · FREESHIP 3KM",
        x: 0.5,
        y: 0.82,
        scale: 1,
        rotationDeg: 0,
        color: "#FFFFFF",
        bgColor: "#0D4F09",
        fontSize: 34,
      },
    ],
  },
  {
    id: "tpl-vip-story",
    name: "Story Đánh Giá 5★",
    ratio: "9:16",
    scene: "forest-luxury",
    overlayOpacity: 20,
    layers: [
      {
        id: "l-logo",
        kind: "logo",
        text: "LOGO",
        x: 0.5,
        y: 0.14,
        scale: 1.0,
        rotationDeg: 0,
        color: "#FFFFFF",
        bgColor: "transparent",
        fontSize: 48,
      },
      {
        id: "l-badge",
        kind: "badge",
        text: "ĐÁNH GIÁ 5★",
        x: 0.5,
        y: 0.3,
        scale: 1.15,
        rotationDeg: -3,
        color: "#141714",
        bgColor: "#FDE047",
        fontSize: 46,
      },
      {
        id: "l-title",
        kind: "text",
        text: "CHECK-IN QUÁN\nNHẬN QUÀ NGAY",
        x: 0.5,
        y: 0.5,
        scale: 1,
        rotationDeg: 0,
        color: "#FFFFFF",
        bgColor: "transparent",
        fontSize: 82,
      },
      {
        id: "l-bubble",
        kind: "bubble",
        text: "Tặng ngay 1 Topping / Giảm 15%",
        x: 0.5,
        y: 0.72,
        scale: 1.05,
        rotationDeg: 0,
        color: "#0D4F09",
        bgColor: "#FFFFFF",
        fontSize: 38,
      },
    ],
  },
];

const POSTER_TEMPLATES_STORAGE_KEY = "roar_quick_poster_templates_v1";

export function loadSavedPosterTemplates(): PosterTemplateEntry[] {
  try {
    const raw = window.localStorage.getItem(POSTER_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePosterTemplate(entry: PosterTemplateEntry): PosterTemplateEntry[] {
  const existing = loadSavedPosterTemplates().filter((t) => t.id !== entry.id);
  const next = [entry, ...existing].slice(0, 12);
  try {
    window.localStorage.setItem(POSTER_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function deleteSavedPosterTemplate(id: string): PosterTemplateEntry[] {
  const next = loadSavedPosterTemplates().filter((t) => t.id !== id);
  try {
    window.localStorage.setItem(POSTER_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export interface LayerBounds {
  id: string;
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
}

function measureAndDrawLayer(
  ctx: CanvasRenderingContext2D,
  layer: PosterLayer,
  canvasW: number,
  canvasH: number,
  logo: SegmentedLogo | null,
  selected: boolean
): LayerBounds {
  const cx = layer.x * canvasW;
  const cy = layer.y * canvasH;
  const unit = Math.min(canvasW, canvasH) / 1080;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((layer.rotationDeg * Math.PI) / 180);
  ctx.scale(layer.scale, layer.scale);

  let boxW = 240 * unit;
  let boxH = 100 * unit;

  if (layer.kind === "logo") {
    if (logo) {
      const { x, y, w, h } = logo.bounds;
      const targetMax = 250 * unit;
      const s = Math.min(targetMax / Math.max(1, w), (targetMax * 0.82) / Math.max(1, h));
      boxW = w * s;
      boxH = h * s;
      ctx.shadowColor = "rgba(0,0,0,0.18)";
      ctx.shadowBlur = 16 * unit;
      ctx.drawImage(logo.fullCanvas, x, y, w, h, -boxW / 2, -boxH / 2, boxW, boxH);
    } else {
      boxW = 220 * unit;
      boxH = 84 * unit;
      ctx.fillStyle = "rgba(13,79,9,0.85)";
      roundRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 16 * unit);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `700 ${Math.round(30 * unit)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("LOGO", 0, 0);
    }
  } else if (layer.kind === "arrow") {
    boxW = 190 * unit;
    boxH = 92 * unit;
    ctx.strokeStyle = layer.color;
    ctx.fillStyle = layer.color;
    ctx.lineWidth = 14 * unit;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = "rgba(0,0,0,0.22)";
    ctx.shadowBlur = 12 * unit;

    ctx.beginPath();
    ctx.moveTo(-boxW * 0.42, 0);
    ctx.lineTo(boxW * 0.34, 0);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(boxW * 0.44, 0);
    ctx.lineTo(boxW * 0.14, -boxH * 0.38);
    ctx.lineTo(boxW * 0.14, boxH * 0.38);
    ctx.closePath();
    ctx.fill();
  } else if (layer.kind === "badge") {
    const fs = Math.round(layer.fontSize * unit);
    ctx.font = `800 ${fs}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const textW = ctx.measureText(layer.text || "HOT").width;
    const padX = fs * 0.72;
    const padY = fs * 0.42;
    boxW = textW + padX * 2;
    boxH = fs * 1.2 + padY * 2;

    ctx.shadowColor = "rgba(0,0,0,0.28)";
    ctx.shadowBlur = 22 * unit;
    ctx.shadowOffsetY = 8 * unit;
    ctx.fillStyle = layer.bgColor === "transparent" ? "#D92D20" : layer.bgColor;
    roundRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 16 * unit);
    ctx.fill();

    // Inner dashed sticker outline
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = Math.max(2, 3 * unit);
    ctx.setLineDash([8 * unit, 6 * unit]);
    roundRectPath(ctx, -boxW / 2 + 8 * unit, -boxH / 2 + 8 * unit, boxW - 16 * unit, boxH - 16 * unit, 11 * unit);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = layer.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(layer.text || "HOT", 0, 2 * unit);
  } else if (layer.kind === "bubble") {
    const fs = Math.round(layer.fontSize * unit);
    ctx.font = `700 ${fs}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const lines = (layer.text || "Nhắn tin ngay!").split("\n");
    const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), fs * 3);
    const lineH = fs * 1.32;
    const padX = fs * 0.9;
    const padY = fs * 0.55;
    boxW = maxLineW + padX * 2;
    boxH = lines.length * lineH + padY * 2;

    ctx.shadowColor = "rgba(0,0,0,0.24)";
    ctx.shadowBlur = 24 * unit;
    ctx.shadowOffsetY = 8 * unit;
    ctx.fillStyle = layer.bgColor === "transparent" ? "#FFFFFF" : layer.bgColor;
    roundRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 22 * unit);
    ctx.fill();

    // Tail pointer at bottom-left
    ctx.beginPath();
    ctx.moveTo(-boxW * 0.24, boxH / 2 - 2 * unit);
    ctx.lineTo(-boxW * 0.34, boxH / 2 + 26 * unit);
    ctx.lineTo(-boxW * 0.1, boxH / 2 - 2 * unit);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.fillStyle = layer.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const startY = -((lines.length - 1) * lineH) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lineH);
    });
  } else {
    // kind === "text"
    const fs = Math.round(layer.fontSize * unit);
    ctx.font = `800 ${fs}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const lines = (layer.text || "Tiêu đề nổi bật").split("\n");
    const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), fs * 2);
    const lineH = fs * 1.24;
    const hasBg = layer.bgColor && layer.bgColor !== "transparent";
    const padX = hasBg ? fs * 0.65 : 16 * unit;
    const padY = hasBg ? fs * 0.38 : 12 * unit;
    boxW = maxLineW + padX * 2;
    boxH = lines.length * lineH + padY * 2;

    if (hasBg) {
      ctx.fillStyle = layer.bgColor;
      roundRectPath(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 16 * unit);
      ctx.fill();
    } else {
      ctx.shadowColor = "rgba(0,0,0,0.38)";
      ctx.shadowBlur = 16 * unit;
      ctx.shadowOffsetY = 4 * unit;
    }

    ctx.fillStyle = layer.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const startY = -((lines.length - 1) * lineH) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lineH);
    });
  }

  // Interactive selection outline (preview only)
  if (selected) {
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "#10B981";
    ctx.lineWidth = Math.max(2.5, 4 * unit) / Math.max(0.4, layer.scale);
    ctx.setLineDash([12 * unit, 8 * unit]);
    const pad = 12 * unit;
    ctx.strokeRect(-boxW / 2 - pad, -boxH / 2 - pad, boxW + pad * 2, boxH + pad * 2);
    ctx.setLineDash([]);

    // Corner dots
    const r = Math.max(6, 9 * unit) / Math.max(0.4, layer.scale);
    const corners = [
      [-boxW / 2 - pad, -boxH / 2 - pad],
      [boxW / 2 + pad, -boxH / 2 - pad],
      [-boxW / 2 - pad, boxH / 2 + pad],
      [boxW / 2 + pad, boxH / 2 + pad],
    ];
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#0D4F09";
    ctx.lineWidth = Math.max(2, 3 * unit) / Math.max(0.4, layer.scale);
    for (const [hx, hy] of corners) {
      ctx.beginPath();
      ctx.arc(hx, hy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();

  return {
    id: layer.id,
    cx,
    cy,
    halfW: (boxW * layer.scale) / 2 + 18 * unit,
    halfH: (boxH * layer.scale) / 2 + 18 * unit,
  };
}

export function renderQuickPosterCanvas(opts: {
  ratio: PosterRatioId;
  bgPhoto: HTMLImageElement | null;
  scene: StarterSceneId;
  overlayOpacity: number; // 0..75
  layers: PosterLayer[];
  logo: SegmentedLogo | null;
  selectedLayerId: string | null;
  brandName?: string;
}): { canvas: HTMLCanvasElement; bounds: LayerBounds[] } {
  const spec = POSTER_RATIOS.find((r) => r.id === opts.ratio) ?? POSTER_RATIOS[1];
  const canvas = document.createElement("canvas");
  canvas.width = spec.w;
  canvas.height = spec.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { canvas, bounds: [] };

  // 1. Background (uploaded photo cover-cropped OR starter scene)
  if (opts.bgPhoto) {
    const iw = opts.bgPhoto.naturalWidth || opts.bgPhoto.width || 1;
    const ih = opts.bgPhoto.naturalHeight || opts.bgPhoto.height || 1;
    const scale = Math.max(spec.w / iw, spec.h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(opts.bgPhoto, (spec.w - dw) / 2, (spec.h - dh) / 2, dw, dh);
  } else {
    const sceneCanvas = createStarterSceneCanvas(opts.scene, spec.w, spec.h, opts.brandName);
    ctx.drawImage(sceneCanvas, 0, 0);
  }

  // 2. Dark readability scrim
  if (opts.overlayOpacity > 0) {
    const alpha = Math.max(0, Math.min(0.8, opts.overlayOpacity / 100));
    const scrim = ctx.createLinearGradient(0, 0, 0, spec.h);
    scrim.addColorStop(0, `rgba(12,15,12,${alpha * 0.72})`);
    scrim.addColorStop(0.5, `rgba(12,15,12,${alpha})`);
    scrim.addColorStop(1, `rgba(12,15,12,${alpha * 0.92})`);
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, spec.w, spec.h);
  }

  // 3. Draw layers in order
  const bounds: LayerBounds[] = [];
  for (const layer of opts.layers) {
    bounds.push(
      measureAndDrawLayer(
        ctx,
        layer,
        spec.w,
        spec.h,
        opts.logo,
        opts.selectedLayerId === layer.id
      )
    );
  }

  return { canvas, bounds };
}
