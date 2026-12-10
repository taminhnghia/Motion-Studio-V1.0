import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas, loadImageElement } from "./logoSegmenter";

export type PhysicalMockupId = "paper-cup" | "kraft-bag" | "storefront-sign" | "cotton-tshirt" | "custom";

export type MockupBlendMode = "multiply" | "source-over" | "screen";
export type MockupLogoInk = "original" | "charcoal" | "white" | "gold";

export interface PhysicalMockupPreset {
  id: Exclude<PhysicalMockupId, "custom">;
  name: string;
  subtitle: string;
  src: string;
  aspect: string;
  fallbackCss: string;
  /** Normalized default placement coordinates (0..1) */
  defaultCx: number;
  defaultCy: number;
  defaultMaxWidth: number;
  defaultMaxHeight: number;
  defaultBlend: MockupBlendMode;
  defaultOpacity: number;
  /** Optional curved cylinder or circular clipping feel */
  surfaceShape: "cylinder" | "flat-kraft" | "circle-sign" | "fabric";
}

export const PHYSICAL_MOCKUPS: PhysicalMockupPreset[] = [
  {
    id: "paper-cup",
    name: "Ly giấy Takeaway",
    subtitle: "Ly trắng nắp đen trên đá travertine",
    src: "/src/assets/images/mockup_paper_cup_1796897247223.jpg",
    aspect: "4:3",
    fallbackCss: "linear-gradient(135deg, #EAE4D9 0%, #D3C9B8 100%)",
    defaultCx: 0.498,
    defaultCy: 0.565,
    defaultMaxWidth: 0.165,
    defaultMaxHeight: 0.27,
    defaultBlend: "multiply",
    defaultOpacity: 0.9,
    surfaceShape: "cylinder",
  },
  {
    id: "kraft-bag",
    name: "Túi Kraft đóng gói",
    subtitle: "Túi giấy nâu đựng hạt cà phê & bánh",
    src: "/src/assets/images/mockup_kraft_bag_1796897023586.jpg",
    aspect: "4:3",
    fallbackCss: "linear-gradient(135deg, #B8936C 0%, #7C5C3D 100%)",
    defaultCx: 0.498,
    defaultCy: 0.545,
    defaultMaxWidth: 0.21,
    defaultMaxHeight: 0.33,
    defaultBlend: "multiply",
    defaultOpacity: 0.88,
    surfaceShape: "flat-kraft",
  },
  {
    id: "storefront-sign",
    name: "Biển hiệu mặt tiền",
    subtitle: "Biển tròn treo tường bê tông quán",
    src: "/src/assets/images/mockup_storefront_sign_1796897079665.jpg",
    aspect: "16:9",
    fallbackCss: "linear-gradient(135deg, #C9C0B3 0%, #8C8274 100%)",
    defaultCx: 0.655,
    defaultCy: 0.38,
    defaultMaxWidth: 0.112,
    defaultMaxHeight: 0.2,
    defaultBlend: "multiply",
    defaultOpacity: 0.92,
    surfaceShape: "circle-sign",
  },
  {
    id: "cotton-tshirt",
    name: "Áo thun Cotton",
    subtitle: "Áo đồng phục vải cotton trắng kem",
    src: "/src/assets/images/mockup_cotton_tshirt_1796897174841.jpg",
    aspect: "4:3",
    fallbackCss: "linear-gradient(135deg, #D5B895 0%, #B8966E 100%)",
    defaultCx: 0.502,
    defaultCy: 0.54,
    defaultMaxWidth: 0.24,
    defaultMaxHeight: 0.31,
    defaultBlend: "multiply",
    defaultOpacity: 0.86,
    surfaceShape: "fabric",
  },
];

export interface MockupRenderParams {
  scale: number; // 0.5 to 1.6 multiplier of default box
  offsetX: number; // -0.18 to 0.18 of image width
  offsetY: number; // -0.18 to 0.18 of image height
  rotationDeg: number; // -20 to 20
  opacity: number; // 0.3 to 1.0
  blendMode: MockupBlendMode;
  inkColor: MockupLogoInk;
  embossDepth: boolean;
}

const INK_HEX: Record<MockupLogoInk, string | null> = {
  original: null,
  charcoal: "#1B1E1B",
  white: "#FAFAF7",
  gold: "#C89B42",
};

export function renderPhysicalMockupToCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  bgImage: HTMLImageElement,
  logo: SegmentedLogo,
  preset: Pick<
    PhysicalMockupPreset,
    "defaultCx" | "defaultCy" | "defaultMaxWidth" | "defaultMaxHeight" | "surfaceShape"
  >,
  params: MockupRenderParams
): void {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Draw base mockup photograph with cover fit
  const iw = bgImage.naturalWidth || bgImage.width || 1;
  const ih = bgImage.naturalHeight || bgImage.height || 1;
  const coverScale = Math.max(width / iw, height / ih);
  const dw = iw * coverScale;
  const dh = ih * coverScale;
  const ox = (width - dw) / 2;
  const oy = (height - dh) / 2;
  ctx.drawImage(bgImage, ox, oy, dw, dh);

  // Prepare tinted logo canvas cropped tightly to non-transparent bounds
  const tintHex = INK_HEX[params.inkColor];
  const fullCanvas = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, tintHex);
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;

  const targetCx = ox + dw * (preset.defaultCx + params.offsetX);
  const targetCy = oy + dh * (preset.defaultCy + params.offsetY);
  const maxBoxW = dw * preset.defaultMaxWidth * params.scale;
  const maxBoxH = dh * preset.defaultMaxHeight * params.scale;

  const fit = Math.min(maxBoxW / Math.max(1, bw), maxBoxH / Math.max(1, bh));
  const drawW = bw * fit;
  const drawH = bh * fit;

  // Render onto an intermediate logo patch so cylindrical / lighting effects apply cleanly
  const patchW = Math.max(2, Math.round(drawW));
  const patchH = Math.max(2, Math.round(drawH));
  const patch = document.createElement("canvas");
  patch.width = patchW;
  patch.height = patchH;
  const pctx = patch.getContext("2d");
  if (pctx) {
    if (preset.surfaceShape === "cylinder") {
      // Subtle horizontal cylindrical wrap (16 vertical strips slightly curved downward in the center)
      const strips = 18;
      for (let i = 0; i < strips; i++) {
        const u0 = i / strips;
        const u1 = (i + 1) / strips;
        const midU = (u0 + u1) * 0.5 - 0.5; // -0.5 .. 0.5
        // Slightly compress outer edges horizontally like a cylinder
        const curveDrop = Math.cos(midU * Math.PI) * patchH * 0.022;
        const sx = bx + u0 * bw;
        const sw = Math.max(1, (u1 - u0) * bw);
        const dx = u0 * patchW;
        const dwStrip = Math.max(1, (u1 - u0) * patchW + 0.6);
        pctx.drawImage(fullCanvas, sx, by, sw, bh, dx, curveDrop, dwStrip, patchH * 0.97);
      }

      // Soft cylindrical lighting gradient (bright left highlight -> gentle right falloff)
      pctx.globalCompositeOperation = "source-atop";
      const cylGrad = pctx.createLinearGradient(0, 0, patchW, 0);
      cylGrad.addColorStop(0, "rgba(255,255,255,0.16)");
      cylGrad.addColorStop(0.32, "rgba(255,255,255,0.06)");
      cylGrad.addColorStop(0.75, "rgba(0,0,0,0.06)");
      cylGrad.addColorStop(1, "rgba(0,0,0,0.22)");
      pctx.fillStyle = cylGrad;
      pctx.fillRect(0, 0, patchW, patchH);
    } else {
      pctx.drawImage(fullCanvas, bx, by, bw, bh, 0, 0, patchW, patchH);
      if (preset.surfaceShape === "fabric") {
        // Subtle matte fabric softening
        pctx.globalCompositeOperation = "source-atop";
        pctx.fillStyle = "rgba(245, 240, 232, 0.08)";
        pctx.fillRect(0, 0, patchW, patchH);
      } else if (preset.surfaceShape === "flat-kraft") {
        // Warm kraft absorption tint
        pctx.globalCompositeOperation = "source-atop";
        pctx.fillStyle = "rgba(110, 74, 38, 0.08)";
        pctx.fillRect(0, 0, patchW, patchH);
      }
    }
  }

  ctx.save();
  ctx.translate(targetCx, targetCy);
  ctx.rotate((params.rotationDeg * Math.PI) / 180);

  if (params.embossDepth) {
    ctx.shadowColor = "rgba(20, 18, 14, 0.22)";
    ctx.shadowBlur = Math.max(2, width * 0.004);
    ctx.shadowOffsetX = Math.max(1, width * 0.0012);
    ctx.shadowOffsetY = Math.max(1, width * 0.0018);
  }

  // If ink is white on light/kraft surface, avoid multiply disappearing white
  const effectiveBlend: GlobalCompositeOperation =
    params.inkColor === "white" && params.blendMode === "multiply"
      ? "source-over"
      : params.blendMode;
  ctx.globalCompositeOperation = effectiveBlend;
  ctx.globalAlpha = params.opacity;

  ctx.drawImage(patch, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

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

export async function exportSingleMockupPng(
  bgImage: HTMLImageElement,
  logo: SegmentedLogo,
  preset: Pick<
    PhysicalMockupPreset,
    "defaultCx" | "defaultCy" | "defaultMaxWidth" | "defaultMaxHeight" | "surfaceShape"
  >,
  params: MockupRenderParams,
  filenameSlug: string
): Promise<void> {
  const iw = bgImage.naturalWidth || 1600;
  const ih = bgImage.naturalHeight || 1200;
  const maxSide = 1920;
  const scale = Math.min(1, maxSide / Math.max(iw, ih));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(iw * scale);
  canvas.height = Math.round(ih * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể khởi tạo Canvas Mockup.");

  renderPhysicalMockupToCanvas(ctx, canvas.width, canvas.height, bgImage, logo, preset, params);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Lỗi xuất PNG."))), "image/png");
  });
  triggerDownload(blob, `roar-mockup-${filenameSlug}.png`);
}

export async function exportAllMockupsZip(
  logo: SegmentedLogo,
  inkColor: MockupLogoInk,
  onProgress?: (pct: number) => void
): Promise<void> {
  const zip = new JSZip();
  for (let i = 0; i < PHYSICAL_MOCKUPS.length; i++) {
    const preset = PHYSICAL_MOCKUPS[i];
    const img = await loadImageElement(preset.src);
    const iw = img.naturalWidth || 1600;
    const ih = img.naturalHeight || 1200;
    const scale = Math.min(1, 1600 / Math.max(iw, ih));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(iw * scale);
    canvas.height = Math.round(ih * scale);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      renderPhysicalMockupToCanvas(ctx, canvas.width, canvas.height, img, logo, preset, {
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        rotationDeg: 0,
        opacity: preset.defaultOpacity,
        blendMode: preset.defaultBlend,
        inkColor,
        embossDepth: preset.surfaceShape === "circle-sign",
      });
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
      if (blob) {
        zip.file(`0${i + 1}-mockup-${preset.id}.png`, blob);
      }
    }
    onProgress?.(Math.round(((i + 1) / PHYSICAL_MOCKUPS.length) * 90));
  }
  const zipBlob = await zip.generateAsync({ type: "blob" });
  onProgress?.(100);
  triggerDownload(zipBlob, "roar-bo-mockup-thuc-te.zip");
}
