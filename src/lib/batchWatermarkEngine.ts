import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas, loadImageElement } from "./logoSegmenter";

export type WatermarkPlacement =
  | "bottom-right"
  | "bottom-left"
  | "top-right"
  | "top-left"
  | "center"
  | "tiled";

export type WatermarkInk = "original" | "white" | "dark" | "gold";

export interface BatchWatermarkConfig {
  placement: WatermarkPlacement;
  scale: number; // 0.08 to 0.45 of photo short side
  opacity: number; // 0.15 to 1.0
  margin: number; // 0.02 to 0.12 of photo short side
  ink: WatermarkInk;
  addShadow: boolean;
  captionText: string;
  outputFormat: "jpeg" | "png";
}

export interface BatchPhotoItem {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
}

const INK_MAP: Record<WatermarkInk, string | null> = {
  original: null,
  white: "#FFFFFF",
  dark: "#141714",
  gold: "#E0B454",
};

export function renderWatermarkedPhoto(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  photo: HTMLImageElement,
  logo: SegmentedLogo,
  wm: BatchWatermarkConfig
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(photo, 0, 0, width, height);

  const logoCanvas = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, INK_MAP[wm.ink]);
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;

  const shortSide = Math.min(width, height);
  const targetMax = shortSide * wm.scale;
  const fit = Math.min(targetMax / Math.max(1, bw), targetMax / Math.max(1, bh));
  const dw = bw * fit;
  const dh = bh * fit;
  const pad = shortSide * wm.margin;

  ctx.globalAlpha = wm.opacity;
  if (wm.addShadow) {
    ctx.shadowColor = wm.ink === "dark" ? "rgba(255,255,255,0.45)" : "rgba(0,0,0,0.42)";
    ctx.shadowBlur = Math.max(4, shortSide * 0.012);
    ctx.shadowOffsetY = Math.max(1, shortSide * 0.004);
  }

  if (wm.placement === "tiled") {
    // Diagonal anti-theft repeating watermark grid
    const tileW = Math.max(dw * 1.9, shortSide * 0.28);
    const tileH = Math.max(dh * 2.1, shortSide * 0.28);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate((-24 * Math.PI) / 180);
    const diag = Math.hypot(width, height);
    for (let y = -diag / 2; y <= diag / 2; y += tileH) {
      for (let x = -diag / 2; x <= diag / 2; x += tileW) {
        const offset = Math.round(y / tileH) % 2 === 0 ? 0 : tileW * 0.5;
        ctx.drawImage(logoCanvas, bx, by, bw, bh, x + offset - dw / 2, y - dh / 2, dw, dh);
      }
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  const caption = wm.captionText.trim();
  const capSize = Math.max(11, Math.round(shortSide * 0.022));
  const capGap = caption ? capSize * 1.4 : 0;

  let dx = (width - dw) / 2;
  let dy = (height - dh - capGap) / 2;

  if (wm.placement === "top-left") {
    dx = pad;
    dy = pad;
  } else if (wm.placement === "top-right") {
    dx = width - dw - pad;
    dy = pad;
  } else if (wm.placement === "bottom-left") {
    dx = pad;
    dy = height - dh - pad - capGap;
  } else if (wm.placement === "bottom-right") {
    dx = width - dw - pad;
    dy = height - dh - pad - capGap;
  }

  ctx.drawImage(logoCanvas, bx, by, bw, bh, dx, dy, dw, dh);

  if (caption) {
    ctx.font = `600 ${capSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = wm.ink === "dark" ? "#141714" : "#FFFFFF";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(caption, dx + dw / 2, dy + dh + capSize * 0.3, Math.max(dw * 1.6, shortSide * 0.45));
  }

  ctx.restore();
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

function cleanFileBase(name: string, index: number): string {
  const base = name
    .replace(/\.[^.]+$/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${String(index + 1).padStart(2, "0")}-${base || "anh-san-pham"}`;
}

export async function exportSingleWatermarkedImage(
  item: BatchPhotoItem,
  logo: SegmentedLogo,
  wm: BatchWatermarkConfig
): Promise<void> {
  const img = await loadImageElement(item.url);
  const natW = img.naturalWidth || 1200;
  const natH = img.naturalHeight || 900;
  const scale = Math.min(1, 1920 / Math.max(natW, natH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(natW * scale);
  canvas.height = Math.round(natH * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas.");

  renderWatermarkedPhoto(ctx, canvas.width, canvas.height, img, logo, wm);
  const mime = wm.outputFormat === "png" ? "image/png" : "image/jpeg";
  const ext = wm.outputFormat === "png" ? "png" : "jpg";
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Lỗi xuất ảnh."))),
      mime,
      wm.outputFormat === "jpeg" ? 0.92 : undefined
    );
  });
  triggerDownload(blob, `${cleanFileBase(item.name, 0)}-watermark.${ext}`);
}

export async function exportBatchWatermarkZip(
  items: BatchPhotoItem[],
  logo: SegmentedLogo,
  wm: BatchWatermarkConfig,
  onProgress?: (pct: number, label: string) => void
): Promise<void> {
  const zip = new JSZip();
  const mime = wm.outputFormat === "png" ? "image/png" : "image/jpeg";
  const ext = wm.outputFormat === "png" ? "png" : "jpg";

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    onProgress?.(
      Math.round((i / items.length) * 90),
      `Đang đóng dấu ${i + 1}/${items.length} ảnh...`
    );
    const img = await loadImageElement(item.url);
    const natW = img.naturalWidth || 1200;
    const natH = img.naturalHeight || 900;
    const scale = Math.min(1, 1920 / Math.max(natW, natH));

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(natW * scale);
    canvas.height = Math.round(natH * scale);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      renderWatermarkedPhoto(ctx, canvas.width, canvas.height, img, logo, wm);
      const blob = await new Promise<Blob | null>((r) =>
        canvas.toBlob(r, mime, wm.outputFormat === "jpeg" ? 0.92 : undefined)
      );
      if (blob) {
        zip.file(`${cleanFileBase(item.name, i)}.${ext}`, blob);
      }
    }
    await new Promise((r) => setTimeout(r, 0));
  }

  onProgress?.(94, "Đang nén trọn bộ tệp ZIP...");
  const zipBlob = await zip.generateAsync({ type: "blob" });
  onProgress?.(100, "Hoàn tất đóng dấu hàng loạt!");
  triggerDownload(zipBlob, `roar-dong-dau-${items.length}-anh.zip`);
}
