/* ============================================================================
 * 1. BÁC SĨ KHÁM ẢNH BÁN HÀNG (PIXEL AUDIT) & TỰ CHỮA 1 CHẠM (AUTO-DOCTOR)
 * ============================================================================ */

export interface AuditMetricItem {
  id: string;
  label: string;
  valueText: string;
  status: "good" | "warn" | "fix";
  advice: string;
}

export interface PhotoAuditReport {
  metrics: AuditMetricItem[];
  meanLuma: number;
  sharpnessScore: number;
  warmCastDelta: number;
  contrastSpread: number;
  subjectFillPct: number;
  overallSummary: string;
}

export function createSampleAuditDishCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 760;
  c.height = 760;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Slightly underexposed & warm-cast indoor café table shot so Auto-Doctor makes a dramatic visible improvement!
  const bg = ctx.createLinearGradient(0, 0, 760, 760);
  bg.addColorStop(0, "#75634F");
  bg.addColorStop(1, "#554434");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 760, 760);

  // Ceramic saucer + coffee cup slightly dim
  ctx.fillStyle = "rgba(24,18,12,0.38)";
  ctx.beginPath();
  ctx.ellipse(390, 425, 225, 210, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#C9BEA9";
  ctx.beginPath();
  ctx.arc(380, 390, 205, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#B8AC96";
  ctx.beginPath();
  ctx.arc(380, 390, 148, 0, Math.PI * 2);
  ctx.fill();

  // Latte art inside cup
  const coffee = ctx.createRadialGradient(380, 390, 18, 380, 390, 134);
  coffee.addColorStop(0, "#8B5E38");
  coffee.addColorStop(0.82, "#5E3B1F");
  coffee.addColorStop(1, "#3E2412");
  ctx.fillStyle = coffee;
  ctx.beginPath();
  ctx.arc(380, 390, 132, 0, Math.PI * 2);
  ctx.fill();

  // Soft rosetta foam heart
  ctx.fillStyle = "#D8C8AE";
  ctx.beginPath();
  ctx.arc(356, 368, 36, 0, Math.PI * 2);
  ctx.arc(404, 368, 36, 0, Math.PI * 2);
  ctx.moveTo(324, 384);
  ctx.lineTo(380, 456);
  ctx.lineTo(436, 384);
  ctx.closePath();
  ctx.fill();

  // Croissant accent top-right
  ctx.fillStyle = "#9C6B35";
  ctx.beginPath();
  ctx.ellipse(605, 195, 76, 44, 0.55, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

export function analyzeMarketplacePhoto(
  source: HTMLImageElement | HTMLCanvasElement
): PhotoAuditReport {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const w = 240;
  const h = Math.max(80, Math.round((sh / Math.max(1, sw)) * w));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      metrics: [],
      meanLuma: 128,
      sharpnessScore: 50,
      warmCastDelta: 0,
      contrastSpread: 120,
      subjectFillPct: 75,
      overallSummary: "Không thể đọc dữ liệu ảnh.",
    };
  }

  ctx.drawImage(source, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const totalPx = w * h;

  const luma = new Float32Array(totalPx);
  const hist = new Int32Array(256);
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumLuma = 0;

  for (let i = 0; i < totalPx; i++) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    luma[i] = y;
    hist[Math.min(255, Math.max(0, Math.round(y)))]++;
    sumR += r;
    sumG += g;
    sumB += b;
    sumLuma += y;
  }

  const meanLuma = sumLuma / totalPx;
  const warmCastDelta = (sumR - sumB) / totalPx; // positive = warm yellow/orange cast

  // Contrast spread (5th to 95th percentile)
  let acc = 0;
  let p5 = 0;
  let p95 = 255;
  for (let b = 0; b < 256; b++) {
    acc += hist[b];
    if (acc >= totalPx * 0.05 && p5 === 0) p5 = b;
    if (acc >= totalPx * 0.95) {
      p95 = b;
      break;
    }
  }
  const contrastSpread = p95 - p5;

  // Laplacian sharpness estimate
  let edgeEnergy = 0;
  let count = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const lap =
        Math.abs(4 * luma[p] - luma[p - 1] - luma[p + 1] - luma[p - w] - luma[p + w]);
      edgeEnergy += lap;
      count++;
    }
  }
  const sharpnessScore = Math.min(100, Math.round((edgeEnergy / Math.max(1, count)) * 4.2));

  // Subject framing estimate vs border color
  const bR = (data[0] + data[(w - 1) * 4] + data[((h - 1) * w) * 4]) / 3;
  const bG = (data[1] + data[(w - 1) * 4 + 1] + data[((h - 1) * w) * 4 + 1]) / 3;
  const bB = (data[2] + data[(w - 1) * 4 + 2] + data[((h - 1) * w) * 4 + 2]) / 3;
  let minX = w;
  let maxX = 0;
  let minY = h;
  let maxY = 0;
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const idx = (y * w + x) * 4;
      const diff =
        Math.abs(data[idx] - bR) + Math.abs(data[idx + 1] - bG) + Math.abs(data[idx + 2] - bB);
      if (diff > 58) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const subjectFillPct =
    maxX > minX && maxY > minY
      ? Math.round((Math.max((maxX - minX) / w, (maxY - minY) / h)) * 100)
      : 78;

  const metrics: AuditMetricItem[] = [
    {
      id: "exposure",
      label: "Độ sáng phơi sáng",
      valueText: `${Math.round(meanLuma)} / 255`,
      status: meanLuma >= 122 && meanLuma <= 205 ? "good" : meanLuma < 105 ? "fix" : "warn",
      advice:
        meanLuma < 105
          ? "Ảnh hơi tối, dễ bị chìm trên sàn — nên tăng sáng + bù vùng tối."
          : meanLuma > 210
          ? "Ảnh hơi cháy sáng — nên kéo nhẹ highlight."
          : "Độ sáng cân đối, rõ chi tiết sản phẩm.",
    },
    {
      id: "sharpness",
      label: "Độ nét cạnh chi tiết",
      valueText: `${sharpnessScore} / 100`,
      status: sharpnessScore >= 36 ? "good" : sharpnessScore >= 22 ? "warn" : "fix",
      advice:
        sharpnessScore < 22
          ? "Ảnh hơi mềm/rung nhẹ — cần tăng nét Unsharp khi thu nhỏ 120px."
          : "Chi tiết sắc nét, hiển thị tốt trên di động.",
    },
    {
      id: "wb",
      label: "Cân bằng màu / Ám đèn",
      valueText: warmCastDelta > 0 ? `+${Math.round(warmCastDelta)} ấm` : `${Math.round(warmCastDelta)} lạnh`,
      status: Math.abs(warmCastDelta) <= 22 ? "good" : Math.abs(warmCastDelta) <= 38 ? "warn" : "fix",
      advice:
        warmCastDelta > 28
          ? "Ảnh bị ám vàng đèn quán — bấm Tự Chữa để khử ám trong trẻo."
          : warmCastDelta < -22
          ? "Ảnh hơi ngả xanh lạnh — nên cân lại ấm áp hơn."
          : "Cân bằng trắng tự nhiên, chuẩn màu thật.",
    },
    {
      id: "contrast",
      label: "Dải tương phản nổi khối",
      valueText: `${contrastSpread} / 255`,
      status: contrastSpread >= 135 ? "good" : contrastSpread >= 95 ? "warn" : "fix",
      advice:
        contrastSpread < 135
          ? "Ảnh hơi phẳng/mù nhẹ — cần kéo tương phản để nổi khối sản phẩm."
          : "Tương phản sâu, tách biệt tốt chủ thể và nền.",
    },
    {
      id: "framing",
      label: "Tỉ lệ chủ thể chiếm khung",
      valueText: `${subjectFillPct}%`,
      status: subjectFillPct >= 62 && subjectFillPct <= 88 ? "good" : "warn",
      advice:
        subjectFillPct < 62
          ? "Sản phẩm còn hơi nhỏ trong khung — nên crop sát 75–80%."
          : subjectFillPct > 88
          ? "Sát mép khung — lưu ý chừa lề tránh bị nút sàn che."
          : "Bố cục cân đối chuẩn gian hàng Shopee/GrabFood.",
    },
  ];

  const fixCount = metrics.filter((m) => m.status === "fix").length;
  const warnCount = metrics.filter((m) => m.status === "warn").length;
  const overallSummary =
    fixCount > 0
      ? `Phát hiện ${fixCount} lỗi ảnh hưởng tỉ lệ click — bấm "Tự Chữa Ảnh 1 Chạm" để xử lý ngay.`
      : warnCount > 0
      ? `Ảnh khá ổn (${warnCount} điểm có thể tối ưu thêm để nổi bật hơn đối thủ).`
      : "Ảnh đạt chuẩn hiển thị chuyên nghiệp trên Shopee, GrabFood & Facebook Ads.";

  return {
    metrics,
    meanLuma,
    sharpnessScore,
    warmCastDelta,
    contrastSpread,
    subjectFillPct,
    overallSummary,
  };
}

/** 1-Click Auto-Doctor: White-balance de-cast + Exposure normalization + S-Curve Contrast + Unsharp Mask */
export function applyAutoDoctorFix(
  source: HTMLImageElement | HTMLCanvasElement,
  report: PhotoAuditReport,
  strength = 1,
  highRes = false
): HTMLCanvasElement {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const maxSide = highRes ? 1500 : 820;
  const scale = Math.min(1, maxSide / Math.max(1, sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return c;

  ctx.drawImage(source, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  // Compute adaptive gains based on audit measurements
  const targetLuma = 148;
  const expGain =
    report.meanLuma < 126
      ? 1 + Math.min(0.45, ((targetLuma - report.meanLuma) / 140) * strength)
      : report.meanLuma > 208
      ? 1 - Math.min(0.18, ((report.meanLuma - 185) / 160) * strength)
      : 1;

  // De-cast warm/cool tint smoothly
  const castFix = Math.max(-28, Math.min(28, report.warmCastDelta * 0.55)) * strength;
  const contrastGain = report.contrastSpread < 145 ? 1 + 0.16 * strength : 1 + 0.06 * strength;
  const vibGain = 1 + 0.14 * strength;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] - castFix * 0.55;
    let g = data[i + 1];
    let b = data[i + 2] + castFix * 0.65;

    // Gentle shadow lift + exposure gain
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const shadowLift = Math.pow(1 - Math.min(1, Math.max(0, lum)), 2.1) * 26 * strength;
    r = r * expGain + shadowLift;
    g = g * expGain + shadowLift;
    b = b * expGain + shadowLift;

    // Contrast around midtone
    r = (r - 128) * contrastGain + 128;
    g = (g - 128) * contrastGain + 128;
    b = (b - 128) * contrastGain + 128;

    // Crisp commercial vibrance
    const avg = (r + g + b) / 3;
    r = avg + (r - avg) * vibGain;
    g = avg + (g - avg) * vibGain;
    b = avg + (b - avg) * vibGain;

    data[i] = Math.min(255, Math.max(0, Math.round(r)));
    data[i + 1] = Math.min(255, Math.max(0, Math.round(g)));
    data[i + 2] = Math.min(255, Math.max(0, Math.round(b)));
  }

  // Fast 3x3 unsharp mask pass to crisp up mobile thumbnail legibility
  const sharpAmt = (report.sharpnessScore < 35 ? 0.52 : 0.25) * strength;
  if (sharpAmt > 0.05) {
    const copy = new Uint8ClampedArray(data);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const center = copy[idx + ch];
          const avgNbr =
            (copy[idx - 4 + ch] +
              copy[idx + 4 + ch] +
              copy[idx - w * 4 + ch] +
              copy[idx + w * 4 + ch]) *
            0.25;
          const sharpened = center + (center - avgNbr) * sharpAmt;
          data[idx + ch] = Math.min(255, Math.max(0, Math.round(sharpened)));
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

/* ============================================================================
 * 2. BẢN ĐỒ NHIỆT CHÚ Ý (VISUAL SALIENCY ATTENTION HEATMAP)
 * ============================================================================ */

function jetColor(t: number): [number, number, number] {
  const v = Math.max(0, Math.min(1, t));
  const r = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * v - 3)));
  const g = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * v - 2)));
  const b = Math.max(0, Math.min(1, 1.5 - Math.abs(4 * v - 1)));
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

export function renderSaliencyHeatmapCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  overlayOpacity = 0.62
): HTMLCanvasElement {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const outW = 640;
  const outH = Math.max(240, Math.round((sh / Math.max(1, sw)) * outW));

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const octx = out.getContext("2d");
  if (!octx) return out;
  octx.drawImage(source, 0, 0, outW, outH);

  // Compute low-res multi-feature visual saliency map (64x64 grid)
  const mw = 64;
  const mh = Math.max(32, Math.round((outH / outW) * mw));
  const mini = document.createElement("canvas");
  mini.width = mw;
  mini.height = mh;
  const mctx = mini.getContext("2d", { willReadFrequently: true });
  if (!mctx) return out;

  mctx.drawImage(source, 0, 0, mw, mh);
  const { data } = mctx.getImageData(0, 0, mw, mh);
  const sal = new Float32Array(mw * mh);

  // Mean image luma & color
  let avgL = 0;
  let avgR = 0;
  let avgG = 0;
  let avgB = 0;
  for (let i = 0; i < mw * mh; i++) {
    const idx = i * 4;
    avgR += data[idx];
    avgG += data[idx + 1];
    avgB += data[idx + 2];
    avgL += 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }
  avgR /= mw * mh;
  avgG /= mw * mh;
  avgB /= mw * mh;
  avgL /= mw * mh;

  let maxSal = 0.001;
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      const i = y * mw + x;
      const idx = i * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      // Local edge contrast
      let edge = 0;
      if (x > 0 && x < mw - 1 && y > 0 && y < mh - 1) {
        const lL = 0.299 * data[(i - 1) * 4] + 0.587 * data[(i - 1) * 4 + 1] + 0.114 * data[(i - 1) * 4 + 2];
        const lR = 0.299 * data[(i + 1) * 4] + 0.587 * data[(i + 1) * 4 + 1] + 0.114 * data[(i + 1) * 4 + 2];
        const lU = 0.299 * data[(i - mw) * 4] + 0.587 * data[(i - mw) * 4 + 1] + 0.114 * data[(i - mw) * 4 + 2];
        const lD = 0.299 * data[(i + mw) * 4] + 0.587 * data[(i + mw) * 4 + 1] + 0.114 * data[(i + mw) * 4 + 2];
        edge = (Math.abs(lR - lL) + Math.abs(lD - lU)) / 255;
      }

      const colorPop =
        (Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB)) / (255 * 3);
      const lumaPop = Math.abs(lum - avgL) / 255;

      // Subtle human center-gaze bias
      const nx = (x / mw - 0.5) * 2;
      const ny = (y / mh - 0.5) * 2;
      const centerBias = Math.exp(-(nx * nx + ny * ny) * 0.65);

      const score = (edge * 0.42 + colorPop * 0.32 + sat * 0.18 + lumaPop * 0.22) * (0.45 + 0.55 * centerBias);
      sal[i] = score;
      if (score > maxSal) maxSal = score;
    }
  }

  // Smooth saliency grid with 2 box-blur passes so heatmap looks organic like real eye-tracking
  const heat = document.createElement("canvas");
  heat.width = mw;
  heat.height = mh;
  const hctx = heat.getContext("2d");
  if (!hctx) return out;
  const hImg = hctx.createImageData(mw, mh);

  for (let i = 0; i < mw * mh; i++) {
    const norm = Math.pow(sal[i] / maxSal, 0.85);
    const [jr, jg, jb] = jetColor(norm);
    const alpha = norm < 0.22 ? 0 : Math.min(255, Math.round(((norm - 0.22) / 0.78) * 235));
    hImg.data[i * 4] = jr;
    hImg.data[i * 4 + 1] = jg;
    hImg.data[i * 4 + 2] = jb;
    hImg.data[i * 4 + 3] = alpha;
  }
  hctx.putImageData(hImg, 0, 0);

  octx.save();
  octx.globalAlpha = overlayOpacity;
  octx.filter = "blur(14px)";
  octx.drawImage(heat, 0, 0, outW, outH);
  octx.restore();

  return out;
}

/* ============================================================================
 * 3. THỦY VÂN TÀNG HÌNH CHỐNG ĂN CẮP ẢNH (INVISIBLE LSB FORENSIC WATERMARK)
 * ============================================================================ */

const WM_MAGIC = "ROARWM1|";

export interface DecodedWatermarkInfo {
  found: boolean;
  ownerName: string;
  hotline: string;
  timestamp: string;
  rawPayload: string;
}

function stringToBits(str: string): number[] {
  const bytes = new TextEncoder().encode(str);
  const len = bytes.length;
  // 16-bit length header + UTF-8 bytes
  const bits: number[] = [];
  for (let b = 15; b >= 0; b--) bits.push((len >> b) & 1);
  for (let i = 0; i < len; i++) {
    for (let b = 7; b >= 0; b--) {
      bits.push((bytes[i] >> b) & 1);
    }
  }
  return bits;
}

export function embedInvisibleWatermark(
  source: HTMLImageElement | HTMLCanvasElement,
  ownerName: string,
  hotline: string
): HTMLCanvasElement {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(1, sw, sh));
  const w = Math.max(64, Math.round(sw * scale));
  const h = Math.max(64, Math.round(sh * scale));

  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return c;

  ctx.drawImage(source, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const dateStr = new Date().toLocaleDateString("vi-VN");
  const payload = `${WM_MAGIC}${ownerName.trim() || "ROAR SHOP"}|${hotline.trim() || "0909888666"}|${dateStr}`;
  const bits = stringToBits(payload);

  // Repeat signature 3x sequentially across RGB LSBs for resilience
  let channelCursor = 0;
  const totalChannels = Math.floor((data.length / 4) * 3);

  for (let rep = 0; rep < 3; rep++) {
    for (let i = 0; i < bits.length; i++) {
      if (channelCursor >= totalChannels) break;
      const px = Math.floor(channelCursor / 3);
      const ch = channelCursor % 3;
      const idx = px * 4 + ch;
      data[idx] = (data[idx] & 0xfe) | bits[i];
      channelCursor++;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

export function scanInvisibleWatermark(
  source: HTMLImageElement | HTMLCanvasElement
): DecodedWatermarkInfo {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const sh = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const c = document.createElement("canvas");
  c.width = sw;
  c.height = sh;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return { found: false, ownerName: "", hotline: "", timestamp: "", rawPayload: "" };
  }

  ctx.drawImage(source, 0, 0, sw, sh);
  const { data } = ctx.getImageData(0, 0, sw, sh);

  const readBitAt = (channelPos: number): number => {
    const px = Math.floor(channelPos / 3);
    const ch = channelPos % 3;
    const idx = px * 4 + ch;
    if (idx >= data.length) return 0;
    return data[idx] & 1;
  };

  let len = 0;
  for (let b = 0; b < 16; b++) {
    len = (len << 1) | readBitAt(b);
  }

  if (len <= WM_MAGIC.length || len > 512) {
    return { found: false, ownerName: "", hotline: "", timestamp: "", rawPayload: "" };
  }

  const bytes = new Uint8Array(len);
  let cursor = 16;
  for (let i = 0; i < len; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | readBitAt(cursor++);
    }
    bytes[i] = val;
  }

  const decoded = new TextDecoder().decode(bytes);
  if (!decoded.startsWith(WM_MAGIC)) {
    return { found: false, ownerName: "", hotline: "", timestamp: "", rawPayload: "" };
  }

  const parts = decoded.slice(WM_MAGIC.length).split("|");
  return {
    found: true,
    ownerName: parts[0] || "",
    hotline: parts[1] || "",
    timestamp: parts[2] || "",
    rawPayload: decoded,
  };
}
