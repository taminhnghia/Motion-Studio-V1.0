import * as THREE from "three";
import type { SegmentedLogo } from "../types/motion";
import { getTintedCanvas } from "./logoSegmenter";

export type Mockup3DModelId = "coffee-cup" | "led-sign" | "vip-card" | "paper-bag";
export type Mockup3DThemeId = "studio-light" | "night-led" | "gold-luxury";
export type Mockup3DFinishId = "brand" | "cream" | "obsidian" | "kraft";

export interface Mockup3DOptions {
  model: Mockup3DModelId;
  theme: Mockup3DThemeId;
  finish: Mockup3DFinishId;
  brandName: string;
}

export const MOCKUP_3D_MODELS: Array<{ id: Mockup3DModelId; label: string }> = [
  { id: "coffee-cup", label: "Ly cà phê 3D" },
  { id: "led-sign", label: "Biển hộp đèn LED" },
  { id: "vip-card", label: "Thẻ VIP ánh kim" },
  { id: "paper-bag", label: "Túi giấy hãng" },
];

export const MOCKUP_3D_THEMES: Array<{
  id: Mockup3DThemeId;
  label: string;
  bgHex: number;
  fogHex: number;
  floorHex: number;
  keyIntensity: number;
  keyColor: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
}> = [
  {
    id: "studio-light",
    label: "Studio Sáng",
    bgHex: 0xefefe9,
    fogHex: 0xefefe9,
    floorHex: 0xe6e7e0,
    keyIntensity: 2.3,
    keyColor: 0xfff4e0,
    hemiSky: 0xdde9f8,
    hemiGround: 0x8b8679,
    hemiIntensity: 1.05,
    rimColor: 0xe5b857,
    rimIntensity: 0.9,
  },
  {
    id: "night-led",
    label: "Đêm Đèn LED",
    bgHex: 0x0d120f,
    fogHex: 0x0d120f,
    floorHex: 0x111713,
    keyIntensity: 1.45,
    keyColor: 0xffeed2,
    hemiSky: 0x2a4538,
    hemiGround: 0x090c0a,
    hemiIntensity: 0.65,
    rimColor: 0x4ade80,
    rimIntensity: 1.65,
  },
  {
    id: "gold-luxury",
    label: "Ánh Kim Sang Trọng",
    bgHex: 0x161411,
    fogHex: 0x161411,
    floorHex: 0x1c1915,
    keyIntensity: 2.0,
    keyColor: 0xffe4b3,
    hemiSky: 0x3b352a,
    hemiGround: 0x110e0b,
    hemiIntensity: 0.72,
    rimColor: 0xf4c76b,
    rimIntensity: 1.85,
  },
];

export const MOCKUP_3D_FINISHES: Array<{
  id: Mockup3DFinishId;
  label: string;
  swatch: string;
}> = [
  { id: "brand", label: "Màu hãng", swatch: "#0D4F09" },
  { id: "cream", label: "Kem sữa", swatch: "#F5F0E4" },
  { id: "obsidian", label: "Đen nhám", swatch: "#1B1E1B" },
  { id: "kraft", label: "Giấy Kraft", swatch: "#C49A6C" },
];

function rgbToHex(rgb: [number, number, number]): string {
  const c = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${c(rgb[0])}${c(rgb[1])}${c(rgb[2])}`;
}

function resolveFinishColors(finish: Mockup3DFinishId, logo: SegmentedLogo | null) {
  const domHex = rgbToHex(logo?.dominantRgb ?? [13, 79, 9]);
  switch (finish) {
    case "brand":
      return { base: domHex, accent: "#E5B857", inkTint: "#F7F4EC" as string | null, dark: true };
    case "obsidian":
      return { base: "#1B1E1B", accent: "#E5B857", inkTint: "#F2CF7E" as string | null, dark: true };
    case "kraft":
      return { base: "#C9A173", accent: "#3B2818", inkTint: "#231910" as string | null, dark: false };
    case "cream":
    default:
      return { base: "#F6F2E8", accent: domHex, inkTint: null as string | null, dark: false };
  }
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.05,
      size / 2,
      size / 2,
      size * 0.48
    );
    grad.addColorStop(0, "rgba(0, 0, 0, 0.46)");
    grad.addColorStop(0.55, "rgba(0, 0, 0, 0.18)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function drawLogoOnCanvas(
  ctx: CanvasRenderingContext2D,
  logo: SegmentedLogo | null,
  tint: string | null,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number
) {
  if (!logo) return;
  const src = getTintedCanvas(logo.fullCanvas, logo.fullTintedCache, tint);
  const { x: bx, y: by, w: bw, h: bh } = logo.bounds;
  const fit = Math.min(maxW / Math.max(1, bw), maxH / Math.max(1, bh));
  const dw = bw * fit;
  const dh = bh * fit;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(src, bx, by, bw, bh, cx - dw / 2, cy - dh / 2, dw, dh);
}

function createCylindricalCupTexture(
  logo: SegmentedLogo | null,
  finish: Mockup3DFinishId,
  brandName: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 1536;
  const h = 768;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const pal = resolveFinishColors(finish, logo);

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, w, h);

  // Subtle paper grain fibers
  ctx.fillStyle = pal.dark ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.022)";
  for (let i = 0; i < 650; i++) {
    const rx = (i * 239) % w;
    const ry = (i * 173) % h;
    ctx.fillRect(rx, ry, 2, 1);
  }

  // Subtle top & bottom brand trim bands
  ctx.fillStyle = pal.accent;
  ctx.fillRect(0, 26, w, 10);
  ctx.fillRect(0, h - 42, w, 8);

  // Place logo centered on front (u = 0.5) so it faces camera cleanly
  drawLogoOnCanvas(ctx, logo, pal.inkTint, w * 0.5, h * 0.44, w * 0.25, h * 0.46);

  // Secondary micro tagline on back (u = 0.0 / 1.0)
  ctx.fillStyle = pal.dark ? "rgba(247,244,236,0.68)" : "rgba(20,23,20,0.58)";
  ctx.font = '600 26px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText((brandName || "ROAR COFFEE").toUpperCase(), w * 0.5, h * 0.78);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createSquareFaceTexture(
  logo: SegmentedLogo | null,
  bgColor: string,
  accentColor: string,
  inkTint: string | null,
  brandName: string,
  maxAnisotropy: number,
  isLightBox = false
): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;

  if (isLightBox) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.05,
      size / 2,
      size / 2,
      size * 0.52
    );
    grad.addColorStop(0, "#FFFDF7");
    grad.addColorStop(0.78, "#F5EFE0");
    grad.addColorStop(1, "#DED5C1");
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = bgColor;
  }
  ctx.fillRect(0, 0, size, size);

  if (isLightBox) {
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawLogoOnCanvas(ctx, logo, inkTint, size / 2, size * 0.47, size * 0.62, size * 0.56);

  if (brandName.trim()) {
    ctx.fillStyle = isLightBox ? "#141714" : accentColor;
    ctx.font = '700 40px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(brandName.trim().toUpperCase(), size / 2, size * 0.83, size * 0.72);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createVipCardTexture(
  logo: SegmentedLogo | null,
  finish: Mockup3DFinishId,
  brandName: string,
  side: "front" | "back",
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 640;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const pal = resolveFinishColors(finish, logo);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (finish === "obsidian") {
    grad.addColorStop(0, "#1E221F");
    grad.addColorStop(0.5, "#111412");
    grad.addColorStop(1, "#22261F");
  } else if (finish === "brand") {
    grad.addColorStop(0, pal.base);
    grad.addColorStop(1, "#072604");
  } else {
    grad.addColorStop(0, pal.base);
    grad.addColorStop(1, "#E5DFD2");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle brushed metal horizontal micro lines
  ctx.fillStyle = pal.dark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)";
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }

  // Hairline metallic frame
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  if (side === "front") {
    // VIP chip on left
    ctx.fillStyle = "#E5B857";
    ctx.beginPath();
    ctx.roundRect(76, 250, 92, 72, 12);
    ctx.fill();
    ctx.strokeStyle = "#8F6A1E";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(94, 266, 56, 40);

    drawLogoOnCanvas(ctx, logo, pal.inkTint, w * 0.54, h * 0.43, w * 0.44, h * 0.44);

    ctx.fillStyle = pal.accent;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.fillText("VIP MEMBER · PRIORITY", 76, 94);

    ctx.fillStyle = pal.dark ? "#F7F4EC" : "#141714";
    ctx.font = '700 32px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText((brandName || "ROAR COFFEE").toUpperCase(), 76, h - 86);

    ctx.textAlign = "right";
    ctx.fillStyle = pal.accent;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText("NO. 0001 · 2026", w - 76, h - 86);
  } else {
    // Magnetic stripe
    ctx.fillStyle = "#0B0D0B";
    ctx.fillRect(0, 88, w, 92);

    // Signature panel
    ctx.fillStyle = "#F4F1E8";
    ctx.fillRect(76, 248, w - 152, 74);

    ctx.fillStyle = pal.dark ? "rgba(247,244,236,0.75)" : "#3F473F";
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(
      `Thẻ thành viên chính thức — ${(brandName || "ROAR COFFEE").toUpperCase()}`,
      76,
      400
    );
    ctx.fillStyle = pal.accent;
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText("SCAN · EARN REWARDS · EXCLUSIVE PRIVILEGES", 76, 444);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds one of 4 multi-part procedural PBR models (each 5-9 distinct parts, bottom-center pivoted at y = 0).
 */
export function buildMockup3DGroup(
  opts: Mockup3DOptions,
  logo: SegmentedLogo | null,
  maxAnisotropy: number
): THREE.Group {
  const root = new THREE.Group();
  const pal = resolveFinishColors(opts.finish, logo);

  if (opts.model === "coffee-cup") {
    // 1. Main tapered double-wall paper cup body (open-ended LatheGeometry for accurate cylindrical UVs)
    const cupTex = createCylindricalCupTexture(logo, opts.finish, opts.brandName, maxAnisotropy);
    const cupGeo = new THREE.CylinderGeometry(0.92, 0.64, 2.38, 64, 1, true);
    const cupMat = new THREE.MeshStandardMaterial({
      map: cupTex,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const cupMesh = new THREE.Mesh(cupGeo, cupMat);
    cupMesh.position.y = 1.24;
    cupMesh.rotation.y = Math.PI; // align u=0.5 front face to +Z
    cupMesh.castShadow = true;
    cupMesh.receiveShadow = true;
    root.add(cupMesh);

    // 2. Recessed base disc + bottom rolled lip
    const baseRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.035, 16, 48),
      new THREE.MeshStandardMaterial({ color: pal.base, roughness: 0.75, metalness: 0.04 })
    );
    baseRim.rotation.x = Math.PI / 2;
    baseRim.position.y = 0.04;
    baseRim.castShadow = true;
    root.add(baseRim);

    const bottomDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.63, 48),
      new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.85, metalness: 0 })
    );
    bottomDisc.rotation.x = Math.PI / 2;
    bottomDisc.position.y = 0.09;
    root.add(bottomDisc);

    // 3. Textured kraft/gold insulating grip sleeve ring (lower portion)
    const sleeveGeo = new THREE.CylinderGeometry(0.805, 0.715, 0.68, 64, 1, true);
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: opts.finish === "kraft" ? 0x1e261e : 0xc69d6b,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat);
    sleeve.position.y = 0.78;
    sleeve.castShadow = true;
    root.add(sleeve);

    // 4. Molded matte-gloss sipping lid (multi-part LatheGeometry profile)
    const lidMat = new THREE.MeshPhysicalMaterial({
      color: opts.finish === "obsidian" ? 0x1a1c1a : 0xfafaf8,
      roughness: 0.26,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
    });
    const lidPoints = [
      new THREE.Vector2(0.955, 2.38),
      new THREE.Vector2(0.975, 2.41),
      new THREE.Vector2(0.975, 2.51),
      new THREE.Vector2(0.92, 2.55),
      new THREE.Vector2(0.86, 2.71),
      new THREE.Vector2(0.76, 2.72),
      new THREE.Vector2(0.72, 2.64),
      new THREE.Vector2(0.0, 2.64),
    ];
    const lidGeo = new THREE.LatheGeometry(lidPoints, 64);
    const lidMesh = new THREE.Mesh(lidGeo, lidMat);
    lidMesh.castShadow = true;
    lidMesh.receiveShadow = true;
    root.add(lidMesh);

    // 5. Raised sipping spout lip on front-top of lid
    const spout = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.14, 0.16),
      lidMat
    );
    spout.position.set(0, 2.73, 0.78);
    spout.castShadow = true;
    root.add(spout);

    // 6. Dark sip hole accent
    const sipHole = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.022, 0.09, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x161816, roughness: 0.9 })
    );
    sipHole.rotation.z = Math.PI / 2;
    sipHole.position.set(0, 2.805, 0.79);
    root.add(sipHole);
  } else if (opts.model === "led-sign") {
    // Architectural double-sided circular LED Lightbox Sign on wall-mount stand
    const frameMat = new THREE.MeshPhysicalMaterial({
      color: opts.finish === "cream" ? 0x262a26 : 0x161916,
      roughness: 0.34,
      metalness: 0.86,
      clearcoat: 0.2,
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9aa4c,
      roughness: 0.22,
      metalness: 0.92,
    });

    // 1. Display stone plinth base (grounded at y = 0)
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.24, 0.18, 48),
      new THREE.MeshStandardMaterial({ color: 0x242824, roughness: 0.68, metalness: 0.15 })
    );
    plinth.position.y = 0.09;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    root.add(plinth);

    // 2. Vertical brushed iron post + side mounting arm
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 2.65, 24), frameMat);
    post.position.set(-1.05, 1.48, 0);
    post.castShadow = true;
    root.add(post);

    const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.09, 0.09), frameMat);
    armTop.position.set(-0.85, 2.02, 0);
    root.add(armTop);

    const armBot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.09, 0.09), frameMat);
    armBot.position.set(-0.85, 1.38, 0);
    root.add(armBot);

    // 3. Brass flange collars
    for (const py of [2.02, 1.38]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 20), brassMat);
      collar.position.set(-1.05, py, 0);
      root.add(collar);
    }

    // 4. Cylindrical aluminum lightbox drum housing
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 0.32, 64, 1, true), frameMat);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0.22, 1.7, 0);
    drum.castShadow = true;
    root.add(drum);

    // 5. Front & Back beveled metallic trim rings
    for (const zSign of [1, -1]) {
      const trim = new THREE.Mesh(new THREE.TorusGeometry(1.045, 0.036, 16, 64), brassMat);
      trim.position.set(0.22, 1.7, zSign * 0.16);
      root.add(trim);
    }

    // 6. Backlit glowing acrylic face plates carrying the active logo
    const signTex = createSquareFaceTexture(
      logo,
      "#FAF7EE",
      pal.accent,
      null,
      opts.brandName,
      maxAnisotropy,
      true
    );
    const acrylicMat = new THREE.MeshPhysicalMaterial({
      map: signTex,
      emissive: new THREE.Color(0xfff4dc),
      emissiveMap: signTex,
      emissiveIntensity: opts.theme === "night-led" ? 0.92 : 0.42,
      roughness: 0.16,
      metalness: 0.02,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const frontFace = new THREE.Mesh(new THREE.CircleGeometry(1.02, 64), acrylicMat);
    frontFace.position.set(0.22, 1.7, 0.155);
    root.add(frontFace);

    const backFace = new THREE.Mesh(new THREE.CircleGeometry(1.02, 64), acrylicMat);
    backFace.rotation.y = Math.PI;
    backFace.position.set(0.22, 1.7, -0.155);
    root.add(backFace);
  } else if (opts.model === "vip-card") {
    // Luxury Metallic VIP Card standing on a brushed slate & brass pedestal
    // 1. Sculpted display pedestal (grounded at y = 0)
    const pedBase = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.22, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x202320, roughness: 0.72, metalness: 0.15 })
    );
    pedBase.position.y = 0.11;
    pedBase.castShadow = true;
    pedBase.receiveShadow = true;
    root.add(pedBase);

    // 2. Brass accent trim strip on pedestal front
    const pedStrip = new THREE.Mesh(
      new THREE.BoxGeometry(2.72, 0.04, 0.97),
      new THREE.MeshPhysicalMaterial({ color: 0xdfb257, roughness: 0.2, metalness: 0.95 })
    );
    pedStrip.position.y = 0.21;
    root.add(pedStrip);

    // 3. Reclined Metallic VIP Card Group
    const cardGroup = new THREE.Group();
    cardGroup.position.set(0, 1.05, 0.04);
    cardGroup.rotation.x = -0.16;

    const cardW = 2.65;
    const cardH = 1.66;
    const cardD = 0.048;

    const edgeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe5b857,
      roughness: 0.18,
      metalness: 0.96,
      clearcoat: 0.5,
    });

    const frontTex = createVipCardTexture(logo, opts.finish, opts.brandName, "front", maxAnisotropy);
    const backTex = createVipCardTexture(logo, opts.finish, opts.brandName, "back", maxAnisotropy);

    const isMetallic = opts.finish === "obsidian" || opts.finish === "brand";
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      roughness: isMetallic ? 0.28 : 0.42,
      metalness: isMetallic ? 0.78 : 0.18,
      clearcoat: 0.55,
      clearcoatRoughness: 0.2,
    });
    const backMat = new THREE.MeshPhysicalMaterial({
      map: backTex,
      roughness: isMetallic ? 0.32 : 0.46,
      metalness: isMetallic ? 0.72 : 0.15,
      clearcoat: 0.45,
    });

    // Core beveled metallic plate
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(cardW, cardH, cardD),
      [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat]
    );
    core.castShadow = true;
    core.receiveShadow = true;
    cardGroup.add(core);

    // 4. Subtle metallic perimeter bezel frame
    const bezelTop = new THREE.Mesh(new THREE.BoxGeometry(cardW + 0.02, 0.025, cardD + 0.01), edgeMat);
    bezelTop.position.y = cardH / 2;
    cardGroup.add(bezelTop);
    const bezelBot = new THREE.Mesh(new THREE.BoxGeometry(cardW + 0.02, 0.025, cardD + 0.01), edgeMat);
    bezelBot.position.y = -cardH / 2;
    cardGroup.add(bezelBot);

    root.add(cardGroup);
  } else {
    // Boutique Paper Bag (multi-part composite: body + gussets + top cuff + eyelets + twin rope handles)
    const bagW = 1.9;
    const bagH = 2.25;
    const bagD = 0.88;

    const bagFaceTex = createSquareFaceTexture(
      logo,
      pal.base,
      pal.accent,
      pal.inkTint,
      opts.brandName,
      maxAnisotropy,
      false
    );

    const sideMat = new THREE.MeshStandardMaterial({
      color: pal.base,
      roughness: 0.88,
      metalness: 0.02,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: bagFaceTex,
      roughness: 0.84,
      metalness: 0.03,
    });

    // 1. Main Bag Body (grounded at y = 0)
    const body = new THREE.Mesh(new THREE.BoxGeometry(bagW, bagH, bagD), [
      sideMat,
      sideMat,
      new THREE.MeshStandardMaterial({ color: 0x161916, roughness: 0.95 }), // dark hollow top opening
      sideMat,
      faceMat,
      faceMat,
    ]);
    body.position.y = bagH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    // 2. Folded top cuff rim
    const cuff = new THREE.Mesh(
      new THREE.BoxGeometry(bagW + 0.03, 0.18, bagD + 0.03),
      new THREE.MeshStandardMaterial({
        color: pal.dark ? pal.accent : pal.base,
        roughness: 0.78,
        metalness: 0.05,
      })
    );
    cuff.position.y = bagH - 0.11;
    cuff.castShadow = true;
    root.add(cuff);

    // 3. Side accordion crease accent strips
    const creaseMat = new THREE.MeshStandardMaterial({
      color: pal.dark ? 0x091708 : 0xa58359,
      roughness: 0.92,
    });
    for (const xSign of [-1, 1]) {
      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.025, bagH - 0.25, 0.04), creaseMat);
      crease.position.set(xSign * (bagW / 2 + 0.005), bagH / 2 - 0.06, 0);
      root.add(crease);
    }

    // 4. Four brass grommet eyelets + Twin arched TubeGeometry cord handles
    const grommetMat = new THREE.MeshPhysicalMaterial({
      color: 0xd9aa4c,
      roughness: 0.25,
      metalness: 0.92,
    });
    const cordMat = new THREE.MeshStandardMaterial({
      color: opts.finish === "cream" ? 0x1c241b : 0xeadcc2,
      roughness: 0.85,
      metalness: 0.02,
    });

    for (const zSign of [1, -1]) {
      const zPos = zSign * (bagD / 2 + 0.015);
      for (const xPos of [-0.36, 0.36]) {
        const grommet = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 12, 24), grommetMat);
        grommet.position.set(xPos, bagH - 0.14, zPos);
        root.add(grommet);
      }

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.36, bagH - 0.14, zPos),
        new THREE.Vector3(-0.34, bagH + 0.36, zPos + zSign * 0.05),
        new THREE.Vector3(0, bagH + 0.58, zPos + zSign * 0.07),
        new THREE.Vector3(0.34, bagH + 0.36, zPos + zSign * 0.05),
        new THREE.Vector3(0.36, bagH - 0.14, zPos),
      ]);
      const handleGeo = new THREE.TubeGeometry(curve, 32, 0.026, 12, false);
      const handle = new THREE.Mesh(handleGeo, cordMat);
      handle.castShadow = true;
      root.add(handle);
    }
  }

  return root;
}

export function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat) continue;
        const std = mat as THREE.MeshStandardMaterial;
        std.map?.dispose();
        std.emissiveMap?.dispose();
        mat.dispose();
      }
    }
  });
}
