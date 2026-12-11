import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Crop,
  Crosshair,
  Download,
  Palette,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  BRAND_LUTS,
  DEFAULT_GRADE_CONFIG,
  MULTI_CROP_RATIOS,
  computeSmartCropRect,
  createDemoCafePhotoCanvas,
  encodeCanvasBlob,
  exportBatchGradedZip,
  exportSmartMultiCropZip,
  formatExt,
  renderGradedCanvas,
  type CompressFormat,
  type CompressOptions,
  type CropRatioSpec,
  type PhotoGradeConfig,
} from "../lib/photoGradingCropEngine";

interface UploadedPhotoItem {
  id: string;
  name: string;
  originalBytes: number;
  image: HTMLImageElement;
}

interface PhotoGradingCropStudioProps {
  logo: SegmentedLogo | null;
}

function formatKb(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PhotoGradingCropStudio({ logo }: PhotoGradingCropStudioProps) {
  const [mode, setMode] = useState<"grade" | "multicrop">("grade");
  const [photos, setPhotos] = useState<UploadedPhotoItem[]>([]);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [grade, setGrade] = useState<PhotoGradeConfig>(DEFAULT_GRADE_CONFIG);
  const [compress, setCompress] = useState<CompressOptions>({
    format: "image/webp",
    quality: 84,
    maxWidth: 1920,
  });
  const [splitPos, setSplitPos] = useState(50);
  const [focalX, setFocalX] = useState(0.5);
  const [focalY, setFocalY] = useState(0.5);
  const [estBytes, setEstBytes] = useState<number | null>(null);
  const [demoBytes, setDemoBytes] = useState<number>(480_000);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const afterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const focalBoxRef = useRef<HTMLDivElement | null>(null);
  const cropRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  const demoCanvas = useMemo(() => createDemoCafePhotoCanvas(logo), [logo]);

  useEffect(() => {
    demoCanvas.toBlob((b) => {
      if (b) setDemoBytes(b.size);
    }, "image/png");
  }, [demoCanvas]);

  const activePhoto = photos[activePhotoIdx] ?? null;
  const activeSource: HTMLImageElement | HTMLCanvasElement = activePhoto
    ? activePhoto.image
    : demoCanvas;
  const activeName = activePhoto ? activePhoto.name : "roar-cafe-sample.png";
  const activeOrigBytes = activePhoto ? activePhoto.originalBytes : demoBytes;

  // Render Grade Before/After preview + compute live WebP/JPG size estimate
  useEffect(() => {
    if (mode !== "grade") return;
    const previewMax = 960;
    const beforeRendered = renderGradedCanvas(
      activeSource,
      {
        lut: "original",
        exposure: 0,
        contrast: 0,
        saturation: 0,
        warmth: 0,
        fade: 0,
        vignette: 0,
      },
      previewMax
    );
    const afterRendered = renderGradedCanvas(activeSource, grade, previewMax);

    const drawTo = (target: HTMLCanvasElement | null, src: HTMLCanvasElement) => {
      if (!target) return;
      target.width = src.width;
      target.height = src.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(src, 0, 0);
      }
    };
    drawTo(beforeCanvasRef.current, beforeRendered);
    drawTo(afterCanvasRef.current, afterRendered);

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const fullCanvas = renderGradedCanvas(activeSource, grade, compress.maxWidth);
        const blob = await encodeCanvasBlob(fullCanvas, compress);
        if (!cancelled) setEstBytes(blob.size);
      } catch {
        // Ignore transient estimation errors
      }
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeSource, grade, compress, mode]);

  // Render all 5 Smart Multi-Crop live previews
  useEffect(() => {
    if (mode !== "multicrop") return;
    const srcW =
      activeSource instanceof HTMLImageElement
        ? activeSource.naturalWidth
        : activeSource.width;
    const srcH =
      activeSource instanceof HTMLImageElement
        ? activeSource.naturalHeight
        : activeSource.height;

    MULTI_CROP_RATIOS.forEach((spec) => {
      const target = cropRefs.current[spec.id];
      if (!target) return;
      const pScale = 360 / Math.max(spec.w, spec.h);
      const pw = Math.round(spec.w * pScale);
      const ph = Math.round(spec.h * pScale);
      const rect = computeSmartCropRect(srcW, srcH, pw, ph, focalX, focalY);
      const rendered = renderGradedCanvas(activeSource, grade, 0, rect);
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    });
  }, [activeSource, focalX, focalY, grade, mode]);

  const handleUploadFiles = async (fileList: FileList) => {
    const incoming: UploadedPhotoItem[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (!f.type.startsWith("image/")) continue;
      const url = URL.createObjectURL(f);
      try {
        const img = await loadImageElement(url);
        incoming.push({
          id: `${Date.now()}-${i}`,
          name: f.name,
          originalBytes: f.size,
          image: img,
        });
      } catch {
        // Skip unreadable image
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    if (incoming.length > 0) {
      setPhotos((prev) => [...prev, ...incoming]);
      setActivePhotoIdx(photos.length);
      setNotice(`Đã tải lên ${incoming.length} ảnh sẵn sàng chỉnh màu & nén WebP.`);
    }
  };

  const applyLutPreset = (presetId: PhotoGradeConfig["lut"]) => {
    const p = BRAND_LUTS.find((l) => l.id === presetId);
    if (!p) return;
    setGrade({
      lut: p.id,
      exposure: p.exposure,
      contrast: p.contrast,
      saturation: p.saturation,
      warmth: p.warmth,
      fade: p.fade,
      vignette: p.vignette,
    });
  };

  const handleDownloadCurrent = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const full = renderGradedCanvas(activeSource, grade, compress.maxWidth);
      const blob = await encodeCanvasBlob(full, compress);
      const ext = formatExt(compress.format);
      const base = activeName.replace(/\.[^.]+$/, "");
      downloadBlobFile(blob, `${base}-${grade.lut}.${ext}`);
      setNotice(`Đã tải ảnh tối ưu (${formatKb(blob.size)}) định dạng .${ext.toUpperCase()}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadBatchZip = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const list =
        photos.length > 0
          ? photos.map((p) => ({ name: p.name, image: p.image }))
          : [{ name: activeName, image: activeSource }];
      await exportBatchGradedZip(list, grade, compress);
      setNotice(`Đã đồng bộ màu & nén xong ${list.length} ảnh vào file (.zip).`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadSingleCrop = async (spec: CropRatioSpec) => {
    if (busy) return;
    setBusy(true);
    try {
      const srcW =
        activeSource instanceof HTMLImageElement
          ? activeSource.naturalWidth
          : activeSource.width;
      const srcH =
        activeSource instanceof HTMLImageElement
          ? activeSource.naturalHeight
          : activeSource.height;
      const rect = computeSmartCropRect(srcW, srcH, spec.w, spec.h, focalX, focalY);
      const canvas = renderGradedCanvas(activeSource, grade, 0, rect);
      const blob = await encodeCanvasBlob(canvas, compress);
      const ext = formatExt(compress.format);
      const base = activeName.replace(/\.[^.]+$/, "");
      downloadBlobFile(blob, `${base}-${spec.id}.${ext}`);
      setNotice(`Đã tải ảnh cắt chuẩn ${spec.label}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadAllCropsZip = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await exportSmartMultiCropZip(
        activeSource,
        activeName,
        focalX,
        focalY,
        grade,
        compress
      );
      setNotice("Đã xuất trọn bộ 5 tỷ lệ cắt thông minh (.zip).");
    } finally {
      setBusy(false);
    }
  };

  const handleFocalPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!focalBoxRef.current) return;
    const rect = focalBoxRef.current.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / Math.max(1, rect.height)));
    setFocalX(Number(nx.toFixed(3)));
    setFocalY(Number(ny.toFixed(3)));
  };

  const savedPercent =
    estBytes !== null && activeOrigBytes > 0
      ? Math.round((1 - estBytes / activeOrigBytes) * 100)
      : null;

  const previewSourceUrl = useMemo(() => {
    if (activePhoto) return activePhoto.image.src;
    return demoCanvas.toDataURL("image/jpeg", 0.85);
  }, [activePhoto, demoCanvas]);

  return (
    <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-3">
      {/* LEFT INSPECTOR */}
      <aside className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3.5 lg:overflow-y-auto">
        <div>
          <h2 className="text-sm font-semibold text-[#141714]">
            Chỉnh màu LUT, Cắt & Nén WebP
          </h2>
          <p className="text-xs text-[#5E665E] mt-0.5">
            Đồng bộ màu feed hàng loạt · Cắt 5 tỷ lệ giữ tâm · Giảm 70–85% dung lượng
          </p>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F0] rounded-lg">
          <button
            type="button"
            onClick={() => setMode("grade")}
            className={`flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-medium rounded-md cursor-pointer transition-colors ${
              mode === "grade"
                ? "bg-white text-[#0D4F09] shadow-xs"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Màu LUT & Nén WebP</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("multicrop")}
            className={`flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-medium rounded-md cursor-pointer transition-colors ${
              mode === "multicrop"
                ? "bg-white text-[#0D4F09] shadow-xs"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Crop className="w-3.5 h-3.5" />
            <span>Cắt 5 tỷ lệ thông minh</span>
          </button>
        </div>

        {/* Batch Upload Photos */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void handleUploadFiles(e.target.files);
              }
              e.currentTarget.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[36px] px-3 text-xs font-semibold text-[#0D4F09] bg-[#EFF6EE] hover:bg-[#E1F0DF] border border-[#C6DFC2] rounded-lg cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>
              {photos.length > 0
                ? `Thêm ảnh khác (đang có ${photos.length} ảnh)`
                : "Tải 1 hoặc nhiều ảnh quán / sản phẩm"}
            </span>
          </button>
        </div>

        {photos.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {photos.map((p, idx) => (
              <div
                key={p.id}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs shrink-0 ${
                  idx === activePhotoIdx
                    ? "border-[#0D4F09] bg-[#EFF6EE] text-[#0D4F09] font-medium"
                    : "border-[#DCE1DA] bg-white text-[#4F574F]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActivePhotoIdx(idx)}
                  className="max-w-[96px] truncate cursor-pointer"
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhotos((prev) => prev.filter((_, i) => i !== idx));
                    setActivePhotoIdx((prev) => Math.max(0, prev - 1));
                  }}
                  className="text-[#6E776E] hover:text-red-700 cursor-pointer"
                  title="Xóa ảnh"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Brand LUT Presets */}
        <div>
          <span className="block text-xs font-medium text-[#2C332C] mb-1.5">
            Bộ lọc màu thương hiệu (Brand LUT)
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {BRAND_LUTS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => applyLutPreset(l.id)}
                className={`flex items-center gap-2 px-2.5 min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                  grade.lut === l.id
                    ? "border-[#0D4F09] bg-[#F1F7F0] text-[#0D4F09]"
                    : "border-[#DCE1DA] bg-white text-[#2C332C] hover:bg-[#F7F8F5]"
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                  style={{ backgroundColor: l.swatch }}
                />
                <span className="truncate">{l.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Fine Sliders */}
        {mode === "grade" && (
          <div className="flex flex-col gap-2.5 pt-2 border-t border-[#ECEFE9]">
            {(
              [
                { key: "exposure", label: "Độ sáng", min: -30, max: 30 },
                { key: "contrast", label: "Tương phản", min: -30, max: 40 },
                { key: "saturation", label: "Độ rực màu", min: -100, max: 60 },
                { key: "warmth", label: "Nhiệt màu (Lạnh / Ấm)", min: -40, max: 40 },
                { key: "fade", label: "Chất phim mờ (Fade)", min: 0, max: 40 },
                { key: "vignette", label: "Tối góc (Vignette)", min: 0, max: 70 },
              ] as const
            ).map(({ key, label, min, max }) => (
              <div key={key}>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="text-[#2C332C]">{label}</span>
                  <span className="font-mono tabular-nums text-[#5E665E]">
                    {grade[key]}
                  </span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={grade[key]}
                  onChange={(e) =>
                    setGrade((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="w-full accent-[#0D4F09]"
                />
              </div>
            ))}
          </div>
        )}

        {/* Smart Web Compressor Settings */}
        <div className="pt-2 border-t border-[#ECEFE9] flex flex-col gap-2.5">
          <span className="text-xs font-semibold text-[#141714]">
            Tối ưu & Nén ảnh cho Web
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "image/webp", label: "WebP" },
                { id: "image/jpeg", label: "JPG" },
                { id: "image/png", label: "PNG" },
              ] as Array<{ id: CompressFormat; label: string }>
            ).map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => setCompress((p) => ({ ...p, format: fmt.id }))}
                className={`min-h-[32px] text-xs font-semibold rounded-lg border cursor-pointer ${
                  compress.format === fmt.id
                    ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                    : "bg-white text-[#2C332C] border-[#DCE1DA]"
                }`}
              >
                {fmt.label}
              </button>
            ))}
          </div>

          {compress.format !== "image/png" && (
            <div>
              <div className="flex items-center justify-between text-xs mb-0.5">
                <span className="text-[#2C332C]">Chất lượng nén</span>
                <span className="font-mono tabular-nums text-[#5E665E]">
                  {compress.quality}%
                </span>
              </div>
              <input
                type="range"
                min={40}
                max={100}
                value={compress.quality}
                onChange={(e) =>
                  setCompress((p) => ({ ...p, quality: Number(e.target.value) }))
                }
                className="w-full accent-[#0D4F09]"
              />
            </div>
          )}

          {mode === "grade" && (
            <div className="grid grid-cols-4 gap-1">
              {[0, 1920, 1280, 800].map((mw) => (
                <button
                  key={mw}
                  type="button"
                  onClick={() => setCompress((p) => ({ ...p, maxWidth: mw }))}
                  className={`min-h-[30px] text-[11px] font-medium rounded-md border tabular-nums cursor-pointer ${
                    compress.maxWidth === mw
                      ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                      : "bg-white text-[#4F574F] border-[#DCE1DA]"
                  }`}
                >
                  {mw === 0 ? "Gốc" : `${mw}px`}
                </button>
              ))}
            </div>
          )}

          {mode === "grade" && estBytes !== null && (
            <div className="flex items-center justify-between text-xs bg-[#F7F8F5] border border-[#E6EAE3] rounded-lg px-2.5 py-2 tabular-nums">
              <span className="text-[#5E665E]">
                Gốc {formatKb(activeOrigBytes)} →{" "}
                <strong className="text-[#141714]">{formatKb(estBytes)}</strong>
              </span>
              {savedPercent !== null && savedPercent > 0 && (
                <span className="font-semibold text-[#0D4F09]">
                  Giảm {savedPercent}%
                </span>
              )}
            </div>
          )}
        </div>

        {/* EXPORT CTA */}
        <div className="mt-auto pt-3 border-t border-[#ECEFE9] flex flex-col gap-2">
          {mode === "grade" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDownloadCurrent()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải ảnh hiện tại (.{formatExt(compress.format).toUpperCase()})</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDownloadBatchZip()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[34px] px-4 text-xs font-medium text-[#2C332C] bg-[#F5F7F3] hover:bg-[#EAEFE7] border border-[#DCE1DA] rounded-lg cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>
                  Xuất đồng loạt {Math.max(1, photos.length)} ảnh (.ZIP)
                </span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDownloadAllCropsZip()}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Tải đủ 5 tỷ lệ đã cắt (.ZIP)</span>
            </button>
          )}
        </div>

        {notice && (
          <p className="text-xs text-[#0D4F09] bg-[#EFF6EE] border border-[#CBE2C8] rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
      </aside>

      {/* RIGHT STAGE */}
      <section className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-y-auto">
        {mode === "grade" ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECEFE9]">
              <div className="text-xs text-[#4F574F]">
                <span className="font-semibold text-[#141714]">So sánh Trước / Sau chỉnh màu</span>
                <span className="mx-1.5">·</span>
                <span>{activeName}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#4F574F]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0D4F09]" />
                <span>Kéo so sánh</span>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={splitPos}
                  onChange={(e) => setSplitPos(Number(e.target.value))}
                  className="w-28 accent-[#0D4F09]"
                />
              </div>
            </div>

            <div className="relative flex-1 min-h-[380px] rounded-xl border border-[#E3E6E1] bg-[#F5F6F2] flex items-center justify-center p-4 overflow-hidden select-none">
              <div className="relative max-w-full max-h-[520px] inline-block">
                <canvas
                  ref={afterCanvasRef}
                  className="max-h-[500px] max-w-full w-auto h-auto rounded-lg block"
                />
                <div
                  className="absolute inset-0 overflow-hidden rounded-lg"
                  style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                >
                  <canvas
                    ref={beforeCanvasRef}
                    className="max-h-[500px] max-w-full w-auto h-auto block"
                  />
                </div>
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-sm pointer-events-none"
                  style={{ left: `${splitPos}%` }}
                />
              </div>
              <span className="absolute top-3 left-3 text-xs font-medium text-[#141714] bg-white/90 px-2.5 py-1 rounded-md border border-[#DCE1DA]">
                Ảnh gốc
              </span>
              <span className="absolute top-3 right-3 text-xs font-semibold text-white bg-[#0D4F09] px-2.5 py-1 rounded-md">
                {BRAND_LUTS.find((l) => l.id === grade.lut)?.label || "Đã chỉnh màu"}
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECEFE9]">
              <div className="flex items-center gap-1.5 text-xs text-[#4F574F]">
                <Crosshair className="w-3.5 h-3.5 text-[#0D4F09]" />
                <span>Bấm vào chủ thể chính trên ảnh gốc để 5 khung hình tự căn giữ tâm</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFocalX(0.5);
                  setFocalY(0.5);
                }}
                className="inline-flex items-center gap-1 text-xs text-[#0D4F09] hover:underline cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Đặt lại tâm giữa</span>
              </button>
            </div>

            {/* Focal Point Selector Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-4 p-3 bg-[#F7F8F5] border border-[#E6EAE3] rounded-xl">
              <div
                ref={focalBoxRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleFocalPointer(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons === 1) handleFocalPointer(e);
                }}
                className="relative w-full sm:w-64 h-36 rounded-lg overflow-hidden border border-[#DCE1DA] cursor-crosshair shrink-0 select-none"
              >
                <img
                  src={previewSourceUrl}
                  alt="Chọn tâm chủ thể"
                  className="w-full h-full object-cover pointer-events-none"
                />
                <div
                  className="absolute w-6 h-6 -ml-3 -mt-3 rounded-full border-2 border-white bg-[#0D4F09]/85 shadow-sm pointer-events-none flex items-center justify-center"
                  style={{ left: `${focalX * 100}%`, top: `${focalY * 100}%` }}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                </div>
              </div>
              <div className="text-xs text-[#4F574F] space-y-1">
                <p className="font-semibold text-[#141714]">
                  Tọa độ tâm chủ thể: X {Math.round(focalX * 100)}% · Y {Math.round(focalY * 100)}%
                </p>
                <p>
                  Mọi khung hình (1:1, 4:5, 9:16, 16:9, 2:3) sẽ luôn giữ điểm xanh lá này nằm trong vùng an toàn, đồng thời tự áp màu LUT và định dạng nén bạn chọn.
                </p>
              </div>
            </div>

            {/* 5-Ratio Live Preview Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {MULTI_CROP_RATIOS.map((spec) => (
                <div
                  key={spec.id}
                  className="border border-[#E3E6E1] rounded-xl overflow-hidden flex flex-col bg-[#F9FAF7]"
                >
                  <div className="h-48 p-3 flex items-center justify-center overflow-hidden">
                    <canvas
                      ref={(el) => {
                        cropRefs.current[spec.id] = el;
                      }}
                      className="max-h-full max-w-full w-auto h-auto rounded-md shadow-xs"
                    />
                  </div>
                  <div className="px-3 py-2 bg-white border-t border-[#ECEFE9] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#141714] truncate">
                        {spec.label}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#5E665E]">
                        {spec.w}×{spec.h}px
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadSingleCrop(spec)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0D4F09] hover:bg-[#EFF6EE] rounded-md shrink-0 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tải</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
