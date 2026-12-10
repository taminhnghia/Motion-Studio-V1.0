import type { StudioSceneStyleId } from "../types/motion";

export interface GeneratedSceneResult {
  dataUrl: string;
  label: string;
  isDark: boolean;
  defaultOverlay: number;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function mix(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    clampByte(a[0] + (b[0] - a[0]) * t),
    clampByte(a[1] + (b[1] - a[1]) * t),
    clampByte(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgbStr(c: [number, number, number], a = 1): string {
  return a >= 0.999 ? `rgb(${c[0]}, ${c[1]}, ${c[2]})` : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
}

/**
 * Maps optional Vietnamese/English mood keywords to tailored studio palettes
 * (100% free, instant, offline Canvas generation — zero API calls).
 */
function resolvePaletteFromPrompt(
  prompt: string,
  dom: [number, number, number],
  sec: [number, number, number]
): { primary: [number, number, number]; accent: [number, number, number]; preferLight: boolean } {
  const p = prompt.toLowerCase();
  if (/spa|trắng|kem|sáng|tối giản|minimal|đá|trà sữa|sữa/.test(p)) {
    return { primary: [244, 240, 232], accent: [204, 179, 140], preferLight: true };
  }
  if (/cà phê|coffee|nâu|gỗ|bánh|bakery|ấm/.test(p)) {
    return { primary: [48, 32, 20], accent: [218, 162, 92], preferLight: false };
  }
  if (/vàng|gold|trang sức|luxury|sang|kim/.test(p)) {
    return { primary: [24, 21, 16], accent: [224, 178, 86], preferLight: false };
  }
  if (/công nghệ|tech|cyber|xanh dương|biển|ocean|gym/.test(p)) {
    return { primary: [12, 28, 44], accent: [56, 189, 248], preferLight: false };
  }
  if (/tết|đỏ|sale|khuyến mãi|ẩm thực|nhà hàng/.test(p)) {
    return { primary: [62, 14, 14], accent: [236, 176, 68], preferLight: false };
  }
  if (/hồng|mỹ phẩm|hoa|beauty|fashion|thời trang/.test(p)) {
    return { primary: [248, 236, 238], accent: [214, 134, 152], preferLight: true };
  }
  if (/xanh lá|thiên nhiên|organic|matcha|rừng/.test(p)) {
    return { primary: [14, 48, 22], accent: [110, 210, 128], preferLight: false };
  }
  return { primary: dom, accent: sec, preferLight: false };
}

/**
 * Generates a high-resolution studio-lit procedural backdrop directly in the browser.
 */
export function generateFreeStudioBackdrop(
  style: StudioSceneStyleId,
  prompt: string,
  dominantRgb: [number, number, number],
  secondaryRgb: [number, number, number],
  seed = Date.now()
): GeneratedSceneResult {
  const w = 1280;
  const h = 720;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { dataUrl: "", label: "Nền Studio", isDark: true, defaultOverlay: 0.2 };
  }

  const rand = seededRand(seed);
  const { primary, accent, preferLight } = resolvePaletteFromPrompt(
    prompt,
    dominantRgb,
    secondaryRgb
  );
  const isLight = style === "sunlight" || preferLight;

  // 1. Base studio gradient
  if (isLight) {
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, rgbStr(mix([252, 250, 246], primary, 0.14)));
    base.addColorStop(1, rgbStr(mix([234, 230, 220], accent, 0.2)));
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
  } else {
    const darkBase = mix([10, 12, 11], primary, 0.42);
    const deeper = mix([5, 7, 6], primary, 0.18);
    const base = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.5, w * 0.8);
    base.addColorStop(0, rgbStr(darkBase));
    base.addColorStop(1, rgbStr(deeper));
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Style-specific studio lighting & artistic textures
  if (style === "sunlight") {
    // Architectural warm window sunlight slats across minimalist plaster
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(-0.34 + (rand() - 0.5) * 0.16);
    for (let i = -4; i <= 4; i++) {
      const y = i * 115 + (rand() - 0.5) * 18;
      const g = ctx.createLinearGradient(0, y - 40, 0, y + 40);
      g.addColorStop(0, "rgba(255, 248, 232, 0)");
      g.addColorStop(0.5, "rgba(255, 250, 238, 0.48)");
      g.addColorStop(1, "rgba(255, 248, 232, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(-w, y - 40, w * 2, 80);
    }
    ctx.restore();

    // Subtle botanical shadow wash on edges
    const shadow = ctx.createRadialGradient(w * 0.12, h * 0.1, 10, w * 0.12, h * 0.1, w * 0.65);
    shadow.addColorStop(0, rgbStr(mix([60, 56, 48], primary, 0.3), 0.16));
    shadow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(0, 0, w, h);
  } else if (style === "aurora") {
    // Organic studio aurora mesh glow orbs
    const orbs = [
      { x: w * (0.2 + rand() * 0.2), y: h * (0.2 + rand() * 0.25), r: w * 0.48, c: primary, a: 0.55 },
      { x: w * (0.65 + rand() * 0.2), y: h * (0.25 + rand() * 0.3), r: w * 0.44, c: accent, a: 0.46 },
      { x: w * (0.4 + rand() * 0.2), y: h * (0.72 + rand() * 0.18), r: w * 0.5, c: mix(primary, accent, 0.5), a: 0.4 },
    ];
    for (const o of orbs) {
      const g = ctx.createRadialGradient(o.x, o.y, 10, o.x, o.y, o.r);
      g.addColorStop(0, rgbStr(o.c, o.a));
      g.addColorStop(0.55, rgbStr(o.c, o.a * 0.28));
      g.addColorStop(1, rgbStr(o.c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  } else if (style === "bokeh") {
    // Warm luxury cafe / stage bokeh depth-of-field circles
    for (let i = 0; i < 34; i++) {
      const bx = rand() * w;
      const by = rand() * h;
      const distCenter = Math.hypot((bx - w * 0.5) / w, (by - h * 0.5) / h);
      const r = (24 + rand() * 92) * (0.65 + distCenter * 0.7);
      const col = i % 3 === 0 ? accent : mix(accent, [255, 244, 220], 0.55);
      const alpha = (0.05 + rand() * 0.14) * (0.55 + distCenter * 0.7);
      const g = ctx.createRadialGradient(bx, by, r * 0.1, bx, by, r);
      g.addColorStop(0, rgbStr(col, alpha));
      g.addColorStop(0.75, rgbStr(col, alpha * 0.55));
      g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === "silk") {
    // Draped flowing silk light ribbons
    for (let i = 0; i < 6; i++) {
      const yBase = h * (0.12 + i * 0.16);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, yBase);
      ctx.bezierCurveTo(
        w * 0.32,
        yBase - 120 + rand() * 200,
        w * 0.68,
        yBase - 120 + rand() * 200,
        w,
        yBase + (rand() - 0.5) * 90
      );
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();

      const g = ctx.createLinearGradient(0, yBase - 80, 0, yBase + 220);
      const highlight = i % 2 === 0 ? accent : primary;
      g.addColorStop(0, rgbStr(highlight, isLight ? 0.16 : 0.24));
      g.addColorStop(0.35, rgbStr(highlight, isLight ? 0.05 : 0.08));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
    }
  } else if (style === "spotlight") {
    // Dramatic overhead studio cone spotlight + soft floor pool
    const cone = ctx.createRadialGradient(w * 0.5, -h * 0.1, 20, w * 0.5, h * 0.45, w * 0.68);
    cone.addColorStop(0, rgbStr(mix([255, 252, 240], accent, 0.35), isLight ? 0.45 : 0.36));
    cone.addColorStop(0.55, rgbStr(primary, isLight ? 0.08 : 0.18));
    cone.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, w, h);

    // Subtle reflective stage floor horizon
    const floor = ctx.createLinearGradient(0, h * 0.68, 0, h);
    floor.addColorStop(0, "rgba(255,255,255,0)");
    floor.addColorStop(0.35, rgbStr(accent, isLight ? 0.12 : 0.14));
    floor.addColorStop(1, "rgba(0,0,0,0.35)");
    ctx.fillStyle = floor;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
  } else if (style === "waves") {
    // Crisp layered architectural wave lines
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const ratio = i / 13;
      const y = h * (0.15 + ratio * 0.72);
      ctx.beginPath();
      for (let x = 0; x <= w; x += 40) {
        const wave =
          Math.sin((x / w) * Math.PI * 2.5 + ratio * 2.4 + seed * 0.001) * (35 + ratio * 30);
        if (x === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.strokeStyle = rgbStr(mix(primary, accent, ratio), isLight ? 0.16 : 0.22);
      ctx.lineWidth = 2 + (1 - Math.abs(ratio - 0.5) * 2) * 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Subtle studio vignette for natural center focus
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.2, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, isLight ? "rgba(30,28,24,0.12)" : "rgba(0,0,0,0.44)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  const styleLabels: Record<StudioSceneStyleId, string> = {
    sunlight: "Nắng cửa sổ",
    aurora: "Cực quang",
    bokeh: "Bokeh ấm",
    silk: "Lụa ánh kim",
    spotlight: "Sân khấu",
    waves: "Sóng lụa",
  };
  const label = prompt.trim()
    ? `${styleLabels[style]} · ${prompt.trim().slice(0, 22)}`
    : `Studio ${styleLabels[style]}`;

  return {
    dataUrl: canvas.toDataURL("image/jpeg", 0.92),
    label,
    isDark: !isLight,
    defaultOverlay: isLight ? 0.05 : 0.18,
  };
}
