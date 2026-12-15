import JSZip from "jszip";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";
import { downloadBlobFile } from "./logoImageLabEngine";

export type PackagingSceneId =
  | "iced-cup"
  | "kraft-bag"
  | "shipping-box"
  | "barista-apron"
  | "storefront-led"
  | "ceramic-mug";

export interface PackagingSceneSpec {
  id: PackagingSceneId;
  label: string;
  subtitle: string;
}

export const PACKAGING_SCENES: PackagingSceneSpec[] = [
  { id: "iced-cup", label: "Ly Cà Phê / Trà Sữa Đá", subtitle: "Ly nắp cầu có bọt đá & ánh sáng cong" },
  { id: "kraft-bag", label: "Túi Giấy Kraft Mang Về", subtitle: "Túi giấy cao cấp quai xoắn, nếp gấp nổi" },
  { id: "shipping-box", label: "Hộp Carton Giao Hàng", subtitle: "Hộp đóng hàng 3D in mặt nắp sắc nét" },
  { id: "barista-apron", label: "Tạp Dề / Đồng Phục Quán", subtitle: "Vải canvas có nếp rủ & thêu logo ngực" },
  { id: "storefront-led", label: "Biển Hiệu Đèn LED Quán", subtitle: "Hộp đèn tròn mặt tiền phát sáng ban đêm" },
  { id: "ceramic-mug", label: "Ly Sứ Quán Nóng", subtitle: "Ly gốm lì trên mặt bàn gỗ ánh sáng studio" },
];

export interface PackagingMockupConfig {
  scene: PackagingSceneId;
  brandName: string;
  tagline: string;
  brandColor: string;
  materialTone: "natural" | "white" | "brand" | "dark";
  logoScale: number; // 0.6..1.4
  logoOffsetY: number; // -40..40
  invertLogoWhite: boolean;
}

function drawLogoMark(
  ctx: CanvasRenderingContext2D,
  logo: SegmentedLogo | null,
  brandName: string,
  tagline: string,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
  inkColor: string,
  invertWhite: boolean,
  alpha = 0.94
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  if (logo) {
    const src = invertWhite
      ? getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, "#FFFFFF")
      : logo.fullCanvas;
    const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
    const fit = Math.min(maxW / Math.max(1, bw), (maxH * 0.72) / Math.max(1, bh));
    const dw = bw * fit;
    const dh = bh * fit;
    ctx.drawImage(src, bx, by, bw, bh, cx - dw / 2, cy - dh / 2 - (tagline ? 14 : 0), dw, dh);

    if (tagline.trim()) {
      ctx.fillStyle = invertWhite ? "rgba(255,255,255,0.9)" : inkColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = `700 ${Math.max(13, Math.round(maxW * 0.085))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(tagline.trim().toUpperCase().slice(0, 26), cx, cy + dh / 2 - 4);
    }
  } else {
    ctx.fillStyle = invertWhite ? "#FFFFFF" : inkColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.max(20, Math.round(maxW * 0.16))}px "Outfit", sans-serif`;
    ctx.fillText((brandName || "ROAR COFFEE").toUpperCase().slice(0, 18), cx, cy - 8);
    if (tagline.trim()) {
      ctx.font = `600 ${Math.max(12, Math.round(maxW * 0.075))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(tagline.trim().toUpperCase().slice(0, 26), cx, cy + Math.round(maxW * 0.11));
    }
  }

  ctx.restore();
}

export function renderPackagingMockupCanvas(
  cfg: PackagingMockupConfig,
  logo: SegmentedLogo | null,
  highRes = false
): HTMLCanvasElement {
  const w = highRes ? 1600 : 900;
  const h = highRes ? 1200 : 675;
  const s = w / 900;
  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg.brandColor) ? cfg.brandColor : "#0D4F09";

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  ctx.save();
  ctx.scale(s, s);

  const toneColor =
    cfg.materialTone === "brand"
      ? accent
      : cfg.materialTone === "dark"
      ? "#1B201B"
      : cfg.materialTone === "white"
      ? "#F6F7F5"
      : "#C8A67D"; // natural kraft/warm

  const autoWhite = cfg.invertLogoWhite || cfg.materialTone === "dark" || cfg.materialTone === "brand";

  /* ==================== 1. ICED COFFEE / MILK TEA CUP ==================== */
  if (cfg.scene === "iced-cup") {
    // Warm sunlit café marble backdrop + table surface
    const bg = ctx.createLinearGradient(0, 0, 0, 675);
    bg.addColorStop(0, "#F4F0E8");
    bg.addColorStop(0.7, "#E8E1D5");
    bg.addColorStop(0.701, "#DFD5C5");
    bg.addColorStop(1, "#CFC2AE");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 900, 675);

    // Table cast shadow
    const sh = ctx.createRadialGradient(450, 588, 22, 450, 588, 175);
    sh.addColorStop(0, "rgba(30,22,14,0.34)");
    sh.addColorStop(0.6, "rgba(30,22,14,0.12)");
    sh.addColorStop(1, "rgba(30,22,14,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(450, 588, 175, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Green/brand straw emerging through dome lid
    ctx.save();
    ctx.translate(458, 72);
    ctx.rotate(0.08);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(-11, 0, 22, 165, 6);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(-6, 4, 5, 145);
    ctx.restore();

    // Clear dome lid
    const domeGrad = ctx.createRadialGradient(418, 176, 18, 450, 215, 145);
    domeGrad.addColorStop(0, "rgba(255,255,255,0.85)");
    domeGrad.addColorStop(0.65, "rgba(235,240,242,0.42)");
    domeGrad.addColorStop(1, "rgba(180,192,198,0.52)");
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(450, 240, 128, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Tapered cup body with rich iced-latte gradient
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(318, 246);
    ctx.lineTo(582, 246);
    ctx.lineTo(540, 578);
    ctx.quadraticCurveTo(450, 600, 360, 578);
    ctx.closePath();
    ctx.clip();

    const drinkGrad = ctx.createLinearGradient(318, 246, 582, 590);
    drinkGrad.addColorStop(0, "#EFE3D3");
    drinkGrad.addColorStop(0.32, "#C89B6E");
    drinkGrad.addColorStop(0.68, "#7D4E2D");
    drinkGrad.addColorStop(1, "#4E2E1A");
    ctx.fillStyle = drinkGrad;
    ctx.fillRect(310, 240, 280, 365);

    // Cream foam layer at top
    const foam = ctx.createLinearGradient(0, 246, 0, 315);
    foam.addColorStop(0, "#FCF8F2");
    foam.addColorStop(1, "rgba(246,232,212,0.1)");
    ctx.fillStyle = foam;
    ctx.fillRect(310, 246, 280, 74);

    // Optional kraft/brand cup sleeve or direct sticker print
    const sleeveY = 344;
    const sleeveH = 166;
    if (cfg.materialTone !== "natural") {
      ctx.fillStyle = toneColor;
      ctx.fillRect(310, sleeveY, 280, sleeveH);
    } else {
      // Crisp white circular cup sticker on clear iced cup
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath();
      ctx.arc(450, 424, 78 * cfg.logoScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Logo centered on cup
    drawLogoMark(
      ctx,
      logo,
      cfg.brandName,
      cfg.tagline,
      450,
      424 + cfg.logoOffsetY * 0.6,
      138 * cfg.logoScale,
      128 * cfg.logoScale,
      accent,
      cfg.materialTone !== "natural" ? autoWhite : cfg.invertLogoWhite,
      0.95
    );

    // Cylindrical 3D specular & edge shadow overlay
    const cylShade = ctx.createLinearGradient(318, 0, 582, 0);
    cylShade.addColorStop(0, "rgba(20,14,10,0.28)");
    cylShade.addColorStop(0.16, "rgba(255,255,255,0.26)");
    cylShade.addColorStop(0.28, "rgba(255,255,255,0.04)");
    cylShade.addColorStop(0.76, "rgba(0,0,0,0)");
    cylShade.addColorStop(0.92, "rgba(20,14,10,0.22)");
    cylShade.addColorStop(1, "rgba(20,14,10,0.38)");
    ctx.fillStyle = cylShade;
    ctx.fillRect(310, 240, 280, 365);

    ctx.restore();

    // Crisp plastic rim
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.beginPath();
    ctx.roundRect(308, 236, 284, 16, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(180,185,180,0.6)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  /* ==================== 2. KRAFT PAPER TAKEAWAY BAG ==================== */
  else if (cfg.scene === "kraft-bag") {
    const bg = ctx.createLinearGradient(0, 0, 900, 675);
    bg.addColorStop(0, "#F5F6F3");
    bg.addColorStop(0.72, "#E8ECE6");
    bg.addColorStop(0.721, "#DDE2DB");
    bg.addColorStop(1, "#CFD6CD");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 900, 675);

    // Floor contact shadow
    const sh = ctx.createRadialGradient(455, 594, 40, 455, 594, 245);
    sh.addColorStop(0, "rgba(20,25,20,0.34)");
    sh.addColorStop(0.7, "rgba(20,25,20,0.1)");
    sh.addColorStop(1, "rgba(20,25,20,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(455, 594, 245, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twisted paper handles
    ctx.strokeStyle = cfg.materialTone === "dark" ? "#3A423A" : "#9E7E58";
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(356, 200);
    ctx.bezierCurveTo(356, 92, 514, 92, 514, 200);
    ctx.stroke();

    // Side gusset (3D depth on right)
    ctx.fillStyle = cfg.materialTone === "dark" ? "#111511" : "#A6845D";
    ctx.beginPath();
    ctx.moveTo(584, 186);
    ctx.lineTo(646, 212);
    ctx.lineTo(638, 566);
    ctx.lineTo(584, 592);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath();
    ctx.moveTo(616, 200);
    ctx.lineTo(646, 212);
    ctx.lineTo(638, 566);
    ctx.lineTo(612, 578);
    ctx.closePath();
    ctx.fill();

    // Front face of bag
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(268, 186);
    ctx.lineTo(584, 186);
    ctx.lineTo(584, 592);
    ctx.lineTo(268, 592);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = toneColor;
    ctx.fillRect(268, 186, 316, 406);

    // Subtle horizontal fold shadow near bottom + vertical light gradient
    const bagLight = ctx.createLinearGradient(268, 186, 584, 592);
    bagLight.addColorStop(0, "rgba(255,255,255,0.18)");
    bagLight.addColorStop(0.5, "rgba(255,255,255,0)");
    bagLight.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = bagLight;
    ctx.fillRect(268, 186, 316, 406);

    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(268, 514);
    ctx.lineTo(584, 514);
    ctx.stroke();

    // Stamped Logo on bag center
    drawLogoMark(
      ctx,
      logo,
      cfg.brandName,
      cfg.tagline,
      426,
      368 + cfg.logoOffsetY * 0.7,
      220 * cfg.logoScale,
      190 * cfg.logoScale,
      cfg.materialTone === "natural" ? "#2E2318" : accent,
      autoWhite,
      0.9
    );

    ctx.restore();

    // Crisp rim highlight
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(268, 187);
    ctx.lineTo(584, 187);
    ctx.stroke();
  }

  /* ==================== 3. E-COMMERCE SHIPPING BOX 3D ==================== */
  else if (cfg.scene === "shipping-box") {
    const bg = ctx.createLinearGradient(0, 0, 0, 675);
    bg.addColorStop(0, "#F2F4F1");
    bg.addColorStop(1, "#DEE4DC");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 900, 675);

    // Ground shadow
    ctx.fillStyle = "rgba(18,22,18,0.18)";
    ctx.beginPath();
    ctx.moveTo(205, 456);
    ctx.lineTo(480, 588);
    ctx.lineTo(748, 452);
    ctx.lineTo(475, 345);
    ctx.closePath();
    ctx.fill();

    const baseTop = cfg.materialTone === "natural" ? "#D5B58B" : toneColor;
    const baseLeft = cfg.materialTone === "natural" ? "#BE9B6E" : toneColor;
    const baseRight = cfg.materialTone === "natural" ? "#A38056" : toneColor;

    // Top Lid (isometric diamond)
    ctx.fillStyle = baseTop;
    ctx.beginPath();
    ctx.moveTo(450, 146);
    ctx.lineTo(706, 266);
    ctx.lineTo(450, 386);
    ctx.lineTo(194, 266);
    ctx.closePath();
    ctx.fill();

    // Left Front Face
    ctx.fillStyle = baseLeft;
    ctx.beginPath();
    ctx.moveTo(194, 266);
    ctx.lineTo(450, 386);
    ctx.lineTo(450, 566);
    ctx.lineTo(194, 446);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.fill();

    // Right Side Face
    ctx.fillStyle = baseRight;
    ctx.beginPath();
    ctx.moveTo(450, 386);
    ctx.lineTo(706, 266);
    ctx.lineTo(706, 446);
    ctx.lineTo(450, 566);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fill();

    // Packing tape seam across top lid
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(322, 206);
    ctx.lineTo(578, 326);
    ctx.stroke();

    // Isometric projected logo printed on box top lid!
    ctx.save();
    ctx.translate(450, 266 + cfg.logoOffsetY * 0.45);
    ctx.transform(0.86, 0.4, -0.86, 0.4, 0, 0);
    drawLogoMark(
      ctx,
      logo,
      cfg.brandName,
      cfg.tagline,
      0,
      0,
      195 * cfg.logoScale,
      155 * cfg.logoScale,
      cfg.materialTone === "natural" ? "#2C2116" : accent,
      autoWhite,
      0.92
    );
    ctx.restore();

    // Shipping address sticker on front-right panel
    ctx.save();
    ctx.translate(580, 412);
    ctx.transform(1, -0.46, 0, 1, 0, 0);
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.roundRect(-62, -38, 124, 76, 6);
    ctx.fill();
    ctx.fillStyle = "#141714";
    ctx.fillRect(-48, -22, 96, 8);
    ctx.fillStyle = "#6F786F";
    ctx.fillRect(-48, -6, 72, 5);
    ctx.fillRect(-48, 6, 84, 5);
    // Mini barcode bars
    ctx.fillStyle = "#141714";
    for (let bx = -48; bx < 46; bx += 7) {
      ctx.fillRect(bx, 18, bx % 14 === 0 ? 4 : 2, 14);
    }
    ctx.restore();
  }

  /* ==================== 4. BARISTA APRON / STAFF UNIFORM ==================== */
  else if (cfg.scene === "barista-apron") {
    const bg = ctx.createLinearGradient(0, 0, 900, 675);
    bg.addColorStop(0, "#ECEAE4");
    bg.addColorStop(1, "#DBD7CD");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 900, 675);

    const apronColor =
      cfg.materialTone === "brand"
        ? accent
        : cfg.materialTone === "white"
        ? "#F4F5F2"
        : cfg.materialTone === "natural"
        ? "#8B6F52"
        : "#212722";

    // Leather neck strap
    ctx.strokeStyle = "#5E3B22";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(354, 152);
    ctx.bezierCurveTo(366, 36, 534, 36, 546, 152);
    ctx.stroke();

    // Apron silhouette shadow
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath();
    ctx.moveTo(346, 162);
    ctx.lineTo(570, 162);
    ctx.quadraticCurveTo(582, 272, 652, 316);
    ctx.lineTo(664, 622);
    ctx.lineTo(252, 622);
    ctx.lineTo(264, 316);
    ctx.quadraticCurveTo(334, 272, 346, 162);
    ctx.closePath();
    ctx.fill();

    // Main canvas apron body
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(338, 152);
    ctx.lineTo(562, 152);
    ctx.quadraticCurveTo(574, 266, 644, 310);
    ctx.lineTo(656, 616);
    ctx.lineTo(244, 616);
    ctx.lineTo(256, 310);
    ctx.quadraticCurveTo(326, 266, 338, 152);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = apronColor;
    ctx.fillRect(240, 148, 420, 474);

    // Subtle fabric fold drape lighting
    const drape = ctx.createLinearGradient(244, 0, 656, 0);
    drape.addColorStop(0, "rgba(0,0,0,0.16)");
    drape.addColorStop(0.28, "rgba(255,255,255,0.08)");
    drape.addColorStop(0.55, "rgba(0,0,0,0.06)");
    drape.addColorStop(0.82, "rgba(255,255,255,0.07)");
    drape.addColorStop(1, "rgba(0,0,0,0.22)");
    ctx.fillStyle = drape;
    ctx.fillRect(240, 148, 420, 474);

    // Double stitching & front pocket
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(320, 412, 260, 154);
    ctx.beginPath();
    ctx.moveTo(450, 412);
    ctx.lineTo(450, 566);
    ctx.stroke();
    ctx.setLineDash([]);

    // Embroidered chest logo
    drawLogoMark(
      ctx,
      logo,
      cfg.brandName,
      cfg.tagline,
      450,
      284 + cfg.logoOffsetY * 0.6,
      190 * cfg.logoScale,
      155 * cfg.logoScale,
      cfg.materialTone === "white" ? accent : "#FFFFFF",
      cfg.materialTone !== "white",
      0.95
    );

    ctx.restore();

    // Brass grommets at strap corners
    ctx.fillStyle = "#C99A45";
    ctx.beginPath();
    ctx.arc(356, 174, 8, 0, Math.PI * 2);
    ctx.arc(544, 174, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  /* ==================== 5. STOREFRONT LED LIGHTBOX SIGN ==================== */
  else if (cfg.scene === "storefront-led") {
    // Evening architectural concrete wall with warm night ambient glow
    const wall = ctx.createLinearGradient(0, 0, 900, 675);
    wall.addColorStop(0, "#1C2120");
    wall.addColorStop(0.55, "#151918");
    wall.addColorStop(1, "#0E1110");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 900, 675);

    // Subtle vertical architectural slats on left wall
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    for (let x = 28; x < 240; x += 28) {
      ctx.fillRect(x, 0, 12, 675);
    }

    // Glowing cast halo behind circular LED sign
    const halo = ctx.createRadialGradient(470, 336, 95, 470, 336, 320);
    halo.addColorStop(0, "rgba(255, 244, 214, 0.34)");
    halo.addColorStop(0.55, "rgba(255, 232, 180, 0.10)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, 900, 675);

    // Steel wall mounting brackets on left
    ctx.fillStyle = "#0B0D0C";
    ctx.fillRect(198, 250, 118, 22);
    ctx.fillRect(198, 404, 118, 22);
    ctx.fillRect(184, 222, 22, 232);

    // 3D cylindrical metal rim of lightbox
    ctx.fillStyle = "#0B0D0C";
    ctx.beginPath();
    ctx.arc(482, 338, 198, 0, Math.PI * 2);
    ctx.fill();

    // Illuminated acrylic face
    const faceColor =
      cfg.materialTone === "brand"
        ? accent
        : cfg.materialTone === "dark"
        ? "#1C221D"
        : "#FFFDF7";

    ctx.fillStyle = faceColor;
    ctx.beginPath();
    ctx.arc(468, 336, 184, 0, Math.PI * 2);
    ctx.fill();

    // Inner backlit radial glow on acrylic
    const innerGlow = ctx.createRadialGradient(468, 320, 20, 468, 336, 184);
    innerGlow.addColorStop(0, "rgba(255,255,255,0.28)");
    innerGlow.addColorStop(0.8, "rgba(255,255,255,0)");
    innerGlow.addColorStop(1, "rgba(0,0,0,0.18)");
    ctx.fillStyle = innerGlow;
    ctx.beginPath();
    ctx.arc(468, 336, 184, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#2A302C";
    ctx.lineWidth = 10;
    ctx.stroke();

    drawLogoMark(
      ctx,
      logo,
      cfg.brandName,
      cfg.tagline,
      468,
      336 + cfg.logoOffsetY * 0.65,
      235 * cfg.logoScale,
      200 * cfg.logoScale,
      accent,
      cfg.materialTone === "dark" || cfg.materialTone === "brand" || cfg.invertLogoWhite,
      0.98
    );
  }

  /* ==================== 6. MATTE CERAMIC COFFEE MUG ==================== */
  else {
    // Warm wooden counter + sunlit studio wall
    const bg = ctx.createLinearGradient(0, 0, 0, 675);
    bg.addColorStop(0, "#F5F2EC");
    bg.addColorStop(0.68, "#E8E2D7");
    bg.addColorStop(0.681, "#C9A882");
    bg.addColorStop(1, "#AD8962");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 900, 675);

    // Table shadow
    const sh = ctx.createRadialGradient(435, 558, 30, 435, 558, 195);
    sh.addColorStop(0, "rgba(35,22,12,0.38)");
    sh.addColorStop(0.65, "rgba(35,22,12,0.14)");
    sh.addColorStop(1, "rgba(35,22,12,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(435, 558, 195, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    const mugColor =
      cfg.materialTone === "brand"
        ? accent
        : cfg.materialTone === "dark"
        ? "#1C211D"
        : cfg.materialTone === "natural"
        ? "#EFE7DB"
        : "#FAFBF9";

    // Ceramic handle on right
    ctx.strokeStyle = mugColor;
    ctx.lineWidth = 30;
    ctx.beginPath();
    ctx.arc(572, 382, 74, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,0.14)";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Mug cylinder body
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(292, 224, 290, 326, [18, 18, 42, 42]);
    ctx.clip();

    ctx.fillStyle = mugColor;
    ctx.fillRect(292, 224, 290, 326);

    drawLogoMark(
      ctx,
      logo,
      cfg.brandName,
      cfg.tagline,
      437,
      392 + cfg.logoOffsetY * 0.6,
      195 * cfg.logoScale,
      175 * cfg.logoScale,
      accent,
      cfg.materialTone === "dark" || cfg.materialTone === "brand" || cfg.invertLogoWhite,
      0.93
    );

    // Matte ceramic studio lighting wrap
    const wrap = ctx.createLinearGradient(292, 0, 582, 0);
    wrap.addColorStop(0, "rgba(0,0,0,0.20)");
    wrap.addColorStop(0.22, "rgba(255,255,255,0.28)");
    wrap.addColorStop(0.38, "rgba(255,255,255,0.03)");
    wrap.addColorStop(0.78, "rgba(0,0,0,0.04)");
    wrap.addColorStop(1, "rgba(0,0,0,0.26)");
    ctx.fillStyle = wrap;
    ctx.fillRect(292, 224, 290, 326);
    ctx.restore();

    // Top rim ellipse with dark coffee inside
    ctx.fillStyle = "#D8D2C8";
    ctx.beginPath();
    ctx.ellipse(437, 226, 145, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3E2618";
    ctx.beginPath();
    ctx.ellipse(437, 228, 128, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return c;
}

export async function exportAllPackagingMockupsZip(
  cfg: PackagingMockupConfig,
  logo: SegmentedLogo | null,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const zip = new JSZip();
  for (let i = 0; i < PACKAGING_SCENES.length; i++) {
    const sc = PACKAGING_SCENES[i];
    const canvas = renderPackagingMockupCanvas({ ...cfg, scene: sc.id }, logo, true);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (blob) {
      zip.file(`0${i + 1}-mockup-${sc.id}.png`, blob);
    }
    onProgress?.(i + 1, PACKAGING_SCENES.length);
  }
  const zipBlob = await zip.generateAsync({ type: "blob" });
  downloadBlobFile(zipBlob, `bo-6-mockup-thuong-hieu.zip`);
}
