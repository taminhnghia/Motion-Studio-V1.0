import type { SegmentedLogo } from "../types/motion";
import { ensureQrReady } from "./qrCanvas";

export type ComposerRatioId = "1:1" | "4:5" | "9:16" | "16:9";

export const COMPOSER_RATIOS: Array<{
  id: ComposerRatioId;
  label: string;
  w: number;
  h: number;
}> = [
  { id: "1:1", label: "Vuông 1:1", w: 1080, h: 1080 },
  { id: "4:5", label: "Đứng 4:5", w: 1080, h: 1350 },
  { id: "9:16", label: "Story 9:16", w: 1080, h: 1920 },
  { id: "16:9", label: "Bìa 16:9", w: 1600, h: 900 },
];

export type ComposerLayerKind = "text" | "badge" | "shape" | "image" | "qr";

export interface ComposerLayer {
  id: string;
  name: string;
  kind: ComposerLayerKind;
  x: number; // center x in canvas coordinates
  y: number; // center y in canvas coordinates
  w: number;
  h: number;
  rotation: number; // degrees
  opacity: number; // 0..1
  visible: boolean;
  locked: boolean;
  // Text / Badge fields
  text?: string;
  subText?: string;
  fontSize?: number;
  fontFamily?: "Outfit" | "Plus Jakarta Sans" | "JetBrains Mono";
  fontWeight?: 600 | 800;
  color?: string;
  bgColor?: string;
  bgEnabled?: boolean;
  borderRadius?: number;
  textAlign?: "left" | "center" | "right";
  shadow?: boolean;
  // Badge / Shape style
  badgeStyle?: "starburst" | "circle" | "ribbon";
  shapeStyle?: "rect" | "circle" | "outline";
  strokeColor?: string;
  // Image / Logo fields
  isBrandLogo?: boolean;
  imageDataUrl?: string;
  // QR field
  qrPayload?: string;
}

export interface ComposerDocument {
  ratio: ComposerRatioId;
  bgColor: string;
  bgGradientTo: string;
  useGradient: boolean;
  layers: ComposerLayer[];
}

export function createStarterTemplate(
  templateId: "coffee-open" | "shopee-sale" | "hiring" | "spa-luxury",
  brandName: string
): ComposerDocument {
  const brand = (brandName || "ROAR COFFEE").toUpperCase();

  if (templateId === "shopee-sale") {
    return {
      ratio: "1:1",
      bgColor: "#FFF5F0",
      bgGradientTo: "#FFE4D6",
      useGradient: true,
      layers: [
        {
          id: "sh-1",
          name: "Khung viền đỏ",
          kind: "shape",
          x: 540,
          y: 540,
          w: 980,
          h: 980,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          shapeStyle: "outline",
          bgColor: "transparent",
          strokeColor: "#C92A2A",
          borderRadius: 34,
        },
        {
          id: "lg-1",
          name: "Logo thương hiệu",
          kind: "image",
          isBrandLogo: true,
          x: 165,
          y: 130,
          w: 160,
          h: 110,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
        },
        {
          id: "bd-1",
          name: "Tem Sale Ngôi sao",
          kind: "badge",
          badgeStyle: "starburst",
          x: 880,
          y: 215,
          w: 240,
          h: 240,
          rotation: 8,
          opacity: 1,
          visible: true,
          locked: false,
          text: "-45%",
          subText: "FLASH SALE",
          bgColor: "#C92A2A",
          color: "#FFD43B",
        },
        {
          id: "tx-1",
          name: "Tiêu đề Sale",
          kind: "text",
          x: 470,
          y: 295,
          w: 760,
          h: 140,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: "SIÊU SALE GIỜ VÀNG",
          fontSize: 74,
          fontFamily: "Outfit",
          fontWeight: 800,
          color: "#B91C1C",
          textAlign: "left",
          shadow: false,
        },
        {
          id: "tx-2",
          name: "Giá sốc",
          kind: "text",
          x: 540,
          y: 560,
          w: 720,
          h: 170,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: "CHỈ 149.000đ",
          fontSize: 82,
          fontFamily: "JetBrains Mono",
          fontWeight: 800,
          color: "#FFFFFF",
          bgColor: "#C92A2A",
          bgEnabled: true,
          borderRadius: 28,
          textAlign: "center",
          shadow: true,
        },
        {
          id: "tx-3",
          name: "Chân trang ưu đãi",
          kind: "text",
          x: 540,
          y: 865,
          w: 840,
          h: 96,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: `${brand} · FREESHIP ĐƠN TỪ 299K · ZALO 0909 888 666`,
          fontSize: 28,
          fontFamily: "Plus Jakarta Sans",
          fontWeight: 800,
          color: "#261515",
          textAlign: "center",
        },
      ],
    };
  }

  if (templateId === "hiring") {
    return {
      ratio: "1:1",
      bgColor: "#F6F8F5",
      bgGradientTo: "#E7EFE6",
      useGradient: true,
      layers: [
        {
          id: "sh-top",
          name: "Dải đầu trang",
          kind: "shape",
          x: 540,
          y: 95,
          w: 1080,
          h: 190,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          shapeStyle: "rect",
          bgColor: "#0D4F09",
          borderRadius: 0,
        },
        {
          id: "tx-brand",
          name: "Tên quán",
          kind: "text",
          x: 540,
          y: 96,
          w: 840,
          h: 72,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: `${brand} · GIA NHẬP ĐỘI NGŨ`,
          fontSize: 34,
          fontFamily: "Outfit",
          fontWeight: 800,
          color: "#FFFFFF",
          textAlign: "center",
        },
        {
          id: "tx-main",
          name: "Tiêu đề Tuyển dụng",
          kind: "text",
          x: 540,
          y: 325,
          w: 900,
          h: 160,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: "TUYỂN DỤNG NHÂN VIÊN",
          fontSize: 72,
          fontFamily: "Outfit",
          fontWeight: 800,
          color: "#141714",
          textAlign: "center",
        },
        {
          id: "tx-roles",
          name: "Vị trí & Lương",
          kind: "text",
          x: 540,
          y: 550,
          w: 840,
          h: 220,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: "PHA CHẾ / THU NGÂN / PHỤC VỤ\nLương 28K – 35K/giờ + Thưởng doanh thu\nCa xoay linh hoạt cho sinh viên",
          fontSize: 34,
          fontFamily: "Plus Jakarta Sans",
          fontWeight: 600,
          color: "#1D261D",
          bgColor: "#FFFFFF",
          bgEnabled: true,
          borderRadius: 24,
          textAlign: "center",
        },
        {
          id: "qr-apply",
          name: "QR Ứng tuyển",
          kind: "qr",
          x: 840,
          y: 860,
          w: 190,
          h: 190,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          qrPayload: "https://roarcoffee.vn/tuyen-dung",
        },
        {
          id: "tx-contact",
          name: "Liên hệ ứng tuyển",
          kind: "text",
          x: 380,
          y: 860,
          w: 620,
          h: 140,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: "QUÉT QR HOẶC NHẮN ZALO:\n0909 888 666 (CHỊ LAN)",
          fontSize: 34,
          fontFamily: "JetBrains Mono",
          fontWeight: 800,
          color: "#0D4F09",
          textAlign: "left",
        },
      ],
    };
  }

  if (templateId === "spa-luxury") {
    return {
      ratio: "1:1",
      bgColor: "#161A16",
      bgGradientTo: "#232922",
      useGradient: true,
      layers: [
        {
          id: "sh-frame",
          name: "Khung viền vàng",
          kind: "shape",
          x: 540,
          y: 540,
          w: 960,
          h: 960,
          rotation: 0,
          opacity: 0.75,
          visible: true,
          locked: false,
          shapeStyle: "outline",
          strokeColor: "#D9A441",
          bgColor: "transparent",
          borderRadius: 24,
        },
        {
          id: "tx-kicker",
          name: "Dòng giới thiệu",
          kind: "text",
          x: 540,
          y: 180,
          w: 780,
          h: 60,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: `${brand} · VIP BEAUTY STUDIO`,
          fontSize: 28,
          fontFamily: "Plus Jakarta Sans",
          fontWeight: 800,
          color: "#D9A441",
          textAlign: "center",
        },
        {
          id: "tx-title",
          name: "Tiêu đề Spa",
          kind: "text",
          x: 540,
          y: 360,
          w: 840,
          h: 200,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: "ƯU ĐÃI CHĂM SÓC DA\nCHUYÊN SÂU 90 PHÚT",
          fontSize: 64,
          fontFamily: "Outfit",
          fontWeight: 800,
          color: "#F8F5EE",
          textAlign: "center",
        },
        {
          id: "bd-vip",
          name: "Tem Giảm VIP",
          kind: "badge",
          badgeStyle: "circle",
          x: 540,
          y: 635,
          w: 260,
          h: 260,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: "299K",
          subText: "GIÁ GỐC 550K",
          bgColor: "#D9A441",
          color: "#141714",
        },
        {
          id: "tx-foot",
          name: "Hotline đặt lịch",
          kind: "text",
          x: 540,
          y: 885,
          w: 820,
          h: 72,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          text: "ĐẶT LỊCH TRƯỚC QUA ZALO: 0909 888 666",
          fontSize: 28,
          fontFamily: "JetBrains Mono",
          fontWeight: 800,
          color: "#D9A441",
          textAlign: "center",
        },
      ],
    };
  }

  // Default: coffee-open
  return {
    ratio: "1:1",
    bgColor: "#F9F5EC",
    bgGradientTo: "#EFE6D5",
    useGradient: true,
    layers: [
      {
        id: "sh-card",
        name: "Khung nền trắng",
        kind: "shape",
        x: 540,
        y: 540,
        w: 940,
        h: 940,
        rotation: 0,
        opacity: 0.92,
        visible: true,
        locked: false,
        shapeStyle: "outline",
        strokeColor: "#0D4F09",
        bgColor: "transparent",
        borderRadius: 28,
      },
      {
        id: "lg-brand",
        name: "Logo quán",
        kind: "image",
        isBrandLogo: true,
        x: 540,
        y: 195,
        w: 220,
        h: 150,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
      },
      {
        id: "tx-head",
        name: "Tiêu đề chính",
        kind: "text",
        x: 540,
        y: 410,
        w: 840,
        h: 180,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        text: "KHAI TRƯƠNG RỘN RÀNG\nMUA 1 TẶNG 1",
        fontSize: 66,
        fontFamily: "Outfit",
        fontWeight: 800,
        color: "#141714",
        textAlign: "center",
      },
      {
        id: "bd-promo",
        name: "Tem Ưu đãi",
        kind: "badge",
        badgeStyle: "ribbon",
        x: 540,
        y: 625,
        w: 440,
        h: 112,
        rotation: -2,
        opacity: 1,
        visible: true,
        locked: false,
        text: "ĐỒNG GIÁ 29.000đ",
        subText: "ÁP DỤNG 15/12 – 22/12",
        bgColor: "#0D4F09",
        color: "#FFFFFF",
      },
      {
        id: "qr-menu",
        name: "QR Đặt món",
        kind: "qr",
        x: 825,
        y: 840,
        w: 170,
        h: 170,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        qrPayload: "https://roarcoffee.vn/menu",
      },
      {
        id: "tx-addr",
        name: "Thông tin quán",
        kind: "text",
        x: 390,
        y: 840,
        w: 600,
        h: 130,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        text: `${brand}\n128 Nguyễn Huệ, Quận 1\nHotline: 0909 888 666`,
        fontSize: 28,
        fontFamily: "Plus Jakarta Sans",
        fontWeight: 600,
        color: "#333D33",
        textAlign: "left",
      },
    ],
  };
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  rOuter: number,
  rInner: number,
  points: number
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const ang = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export async function renderComposerDocument(
  doc: ComposerDocument,
  logo: SegmentedLogo | null,
  imageCache: Map<string, HTMLImageElement>,
  selectedId: string | null,
  snapGuides: { x: boolean; y: boolean },
  forExport = false
): Promise<HTMLCanvasElement> {
  const spec = COMPOSER_RATIOS.find((r) => r.id === doc.ratio) ?? COMPOSER_RATIOS[0];
  const scale = forExport ? 1 : Math.min(1, 720 / Math.max(spec.w, spec.h));
  const cw = Math.round(spec.w * scale);
  const ch = Math.round(spec.h * scale);

  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.save();
  ctx.scale(scale, scale);

  // Canvas Background
  if (doc.useGradient) {
    const grad = ctx.createLinearGradient(0, 0, spec.w, spec.h);
    grad.addColorStop(0, doc.bgColor);
    grad.addColorStop(1, doc.bgGradientTo);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = doc.bgColor;
  }
  ctx.fillRect(0, 0, spec.w, spec.h);

  // Render Layers in stack order
  for (const layer of doc.layers) {
    if (!layer.visible) continue;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.translate(layer.x, layer.y);
    ctx.rotate((layer.rotation * Math.PI) / 180);

    const hw = layer.w / 2;
    const hh = layer.h / 2;

    if (layer.kind === "shape") {
      const r = layer.borderRadius ?? 20;
      if (layer.shapeStyle === "circle") {
        ctx.beginPath();
        ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
      } else {
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, layer.w, layer.h, r);
      }
      if (layer.shapeStyle !== "outline" && layer.bgColor && layer.bgColor !== "transparent") {
        ctx.fillStyle = layer.bgColor;
        ctx.fill();
      }
      if (layer.strokeColor) {
        ctx.strokeStyle = layer.strokeColor;
        ctx.lineWidth = layer.shapeStyle === "outline" ? 8 : 3;
        ctx.stroke();
      }
    } else if (layer.kind === "badge") {
      const fill = layer.bgColor || "#C92A2A";
      const ink = layer.color || "#FFFFFF";
      ctx.fillStyle = fill;
      if (layer.badgeStyle === "starburst") {
        drawStarburst(ctx, Math.min(hw, hh), Math.min(hw, hh) * 0.82, 16);
        ctx.fill();
      } else if (layer.badgeStyle === "circle") {
        ctx.beginPath();
        ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 4;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, layer.w, layer.h, 18);
        ctx.fill();
      }

      ctx.fillStyle = ink;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const mainSize = Math.round(Math.min(layer.h * 0.38, layer.w * 0.24));
      ctx.font = `800 ${Math.max(18, mainSize)}px "Outfit", sans-serif`;
      ctx.fillText((layer.text || "SALE").slice(0, 18), 0, layer.subText ? -mainSize * 0.34 : 0);
      if (layer.subText) {
        ctx.font = `700 ${Math.max(13, Math.round(mainSize * 0.44))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(layer.subText.slice(0, 24), 0, mainSize * 0.56);
      }
    } else if (layer.kind === "text") {
      if (layer.bgEnabled && layer.bgColor) {
        ctx.fillStyle = layer.bgColor;
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, layer.w, layer.h, layer.borderRadius ?? 18);
        ctx.fill();
      }

      if (layer.shadow) {
        ctx.shadowColor = "rgba(0,0,0,0.22)";
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 4;
      }

      const fSize = layer.fontSize ?? 48;
      const fFam = layer.fontFamily ?? "Outfit";
      const fWeight = layer.fontWeight ?? 800;
      const align = layer.textAlign ?? "center";
      ctx.fillStyle = layer.color || "#141714";
      ctx.font = `${fWeight} ${fSize}px "${fFam}", sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";

      const lines = (layer.text || "Chữ mới").split(/\r?\n/);
      const lineH = fSize * 1.24;
      const startY = -((lines.length - 1) * lineH) / 2;
      const tx = align === "left" ? -hw + 20 : align === "right" ? hw - 20 : 0;

      lines.forEach((line, idx) => {
        ctx.fillText(line, tx, startY + idx * lineH, layer.w - 32);
      });
    } else if (layer.kind === "image") {
      if (layer.isBrandLogo && logo) {
        const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
        const fit = Math.min(layer.w / Math.max(1, bw), layer.h / Math.max(1, bh));
        const dw = bw * fit;
        const dh = bh * fit;
        ctx.drawImage(logo.fullCanvas, bx, by, bw, bh, -dw / 2, -dh / 2, dw, dh);
      } else if (layer.imageDataUrl) {
        const img = imageCache.get(layer.imageDataUrl);
        if (img && img.complete) {
          const r = layer.borderRadius ?? 16;
          ctx.beginPath();
          ctx.roundRect(-hw, -hh, layer.w, layer.h, r);
          ctx.clip();
          const fit = Math.max(layer.w / Math.max(1, img.naturalWidth), layer.h / Math.max(1, img.naturalHeight));
          const dw = img.naturalWidth * fit;
          const dh = img.naturalHeight * fit;
          ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        }
      }
    } else if (layer.kind === "qr" && layer.qrPayload) {
      const qr = await ensureQrReady(layer.qrPayload, "#141714", "#FFFFFF");
      if (qr) {
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(-hw, -hh, layer.w, layer.h, 14);
        ctx.fill();
        const pad = Math.round(Math.min(layer.w, layer.h) * 0.08);
        ctx.drawImage(qr, -hw + pad, -hh + pad, layer.w - pad * 2, layer.h - pad * 2);
      }
    }

    ctx.restore();
  }

  // Interactive Selection Frame, Handles & Magnetic Snap Guides (Preview Only)
  if (!forExport) {
    if (snapGuides.x) {
      ctx.strokeStyle = "#0D4F09";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(spec.w / 2, 0);
      ctx.lineTo(spec.w / 2, spec.h);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (snapGuides.y) {
      ctx.strokeStyle = "#0D4F09";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(0, spec.h / 2);
      ctx.lineTo(spec.w, spec.h / 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const sel = doc.layers.find((l) => l.id === selectedId && l.visible);
    if (sel) {
      ctx.save();
      ctx.translate(sel.x, sel.y);
      ctx.rotate((sel.rotation * Math.PI) / 180);
      const hw = sel.w / 2;
      const hh = sel.h / 2;

      ctx.strokeStyle = "#0D4F09";
      ctx.lineWidth = 3 / scale;
      ctx.strokeRect(-hw, -hh, sel.w, sel.h);

      // Corner resize handles
      const handleSize = 14 / scale;
      const corners: Array<[number, number]> = [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
      ];
      ctx.fillStyle = "#FFFFFF";
      corners.forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.rect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
        ctx.fill();
        ctx.stroke();
      });

      // Top rotation handle knob
      const rotY = -hh - 34 / scale;
      ctx.beginPath();
      ctx.moveTo(0, -hh);
      ctx.lineTo(0, rotY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, rotY, 9 / scale, 0, Math.PI * 2);
      ctx.fillStyle = "#0D4F09";
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.stroke();

      ctx.restore();
    }
  }

  ctx.restore();
  return c;
}
