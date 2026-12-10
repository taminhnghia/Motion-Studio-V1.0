import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, Download, ImagePlus, Trash2 } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { CURATED_BG_PHOTOS } from "../lib/motionPresets";
import { loadImageElement } from "../lib/logoSegmenter";
import {
  exportBatchWatermarkZip,
  exportSingleWatermarkedImage,
  renderWatermarkedPhoto,
  type BatchPhotoItem,
  type BatchWatermarkConfig,
  type WatermarkInk,
  type WatermarkPlacement,
} from "../lib/batchWatermarkEngine";

interface BatchWatermarkStudioProps {
  logo: SegmentedLogo | null;
}

const PLACEMENTS: Array<{ id: WatermarkPlacement; label: string }> = [
  { id: "bottom-right", label: "Dưới phải" },
  { id: "bottom-left", label: "Dưới trái" },
  { id: "top-right", label: "Trên phải" },
  { id: "top-left", label: "Trên trái" },
  { id: "center", label: "Giữa ảnh" },
  { id: "tiled", label: "Lưới chéo" },
];

const INKS: Array<{ id: WatermarkInk; label: string; dot: string }> = [
  { id: "original", label: "Màu gốc", dot: "#0D4F09" },
  { id: "white", label: "Trắng nổi", dot: "#FFFFFF" },
  { id: "gold", label: "Vàng kim", dot: "#E0B454" },
  { id: "dark", label: "Đen mực", dot: "#141714" },
];

const INITIAL_DEMO_PHOTOS: BatchPhotoItem[] = CURATED_BG_PHOTOS.slice(0, 3).map((p, idx) => ({
  id: `demo-${idx}`,
  name: `${p.name}.jpg`,
  url: p.src,
  width: 1280,
  height: 720,
}));

export function BatchWatermarkStudio({ logo }: BatchWatermarkStudioProps) {
  const [photos, setPhotos] = useState<BatchPhotoItem[]>(INITIAL_DEMO_PHOTOS);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_DEMO_PHOTOS[0].id);
  const [loadedPhoto, setLoadedPhoto] = useState<HTMLImageElement | null>(null);

  const [wm, setWm] = useState<BatchWatermarkConfig>({
    placement: "bottom-right",
    scale: 0.22,
    opacity: 0.85,
    margin: 0.05,
    ink: "white",
    addShadow: true,
    captionText: "",
    outputFormat: "jpeg",
  });

  const [exportState, setExportState] = useState<{
    active: boolean;
    progress: number;
    label: string | null;
    doneMsg: string | null;
  }>({ active: false, progress: 0, label: null, doneMsg: null });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const [boxSize, setBoxSize] = useState({ w: 540, h: 360 });

  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const selectedPhoto = photos.find((p) => p.id === selectedId) ?? photos[0] ?? null;

  useEffect(() => {
    if (!selectedPhoto) {
      setLoadedPhoto(null);
      return;
    }
    let cancelled = false;
    loadImageElement(selectedPhoto.url)
      .then((img) => {
        if (!cancelled) setLoadedPhoto(img);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedPhoto]);

  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setBoxSize({ w: rect.width, h: rect.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitted = useMemo(() => {
    const nw = loadedPhoto?.naturalWidth || 1280;
    const nh = loadedPhoto?.naturalHeight || 720;
    const scale = Math.min(Math.max(100, boxSize.w) / nw, Math.max(100, boxSize.h) / nh);
    return {
      width: Math.max(100, Math.floor(nw * scale)),
      height: Math.max(80, Math.floor(nh * scale)),
    };
  }, [boxSize, loadedPhoto]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedPhoto || !logo) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(fitted.width * dpr);
    const th = Math.round(fitted.height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderWatermarkedPhoto(ctx, tw, th, loadedPhoto, logo, wm);
  }, [loadedPhoto, logo, wm, fitted]);

  const handleUploadFiles = (fileList: FileList) => {
    const incoming: BatchPhotoItem[] = [];
    Array.from(fileList).forEach((file, idx) => {
      if (!file.type.startsWith("image/")) return;
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.push(url);
      incoming.push({
        id: `photo-${Date.now()}-${idx}`,
        name: file.name || `anh-${idx + 1}.jpg`,
        url,
        width: 1200,
        height: 900,
      });
    });
    if (incoming.length > 0) {
      setPhotos((prev) => {
        const onlyDemos = prev.every((p) => p.id.startsWith("demo-"));
        return onlyDemos ? incoming : [...prev, ...incoming];
      });
      setSelectedId(incoming[0].id);
      setExportState((s) => ({ ...s, doneMsg: null }));
    }
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (selectedId === id && next[0]) setSelectedId(next[0].id);
      return next;
    });
  };

  const handleBatchZip = async () => {
    if (!logo || photos.length === 0 || exportState.active) return;
    setExportState({ active: true, progress: 2, label: "Đang bắt đầu...", doneMsg: null });
    try {
      await exportBatchWatermarkZip(photos, logo, wm, (pct, label) =>
        setExportState({ active: true, progress: pct, label, doneMsg: null })
      );
      setExportState({
        active: false,
        progress: 100,
        label: null,
        doneMsg: `Đã xuất & nén ${photos.length} ảnh đã đóng dấu (.ZIP).`,
      });
    } catch {
      setExportState({
        active: false,
        progress: 0,
        label: null,
        doneMsg: null,
      });
    }
  };

  const handleSingleDownload = async () => {
    if (!logo || !selectedPhoto) return;
    await exportSingleWatermarkedImage(selectedPhoto, logo, wm);
    setExportState((s) => ({ ...s, doneMsg: "Đã lưu ảnh đang xem." }));
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[260px_minmax(0,1fr)_316px] xl:grid-cols-[280px_minmax(0,1fr)_336px]">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) handleUploadFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* LEFT RAIL: Batch Photo Queue */}
      <aside className="order-2 lg:order-1 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-2.5 lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-xs font-semibold text-[#141714]">Danh sách ảnh ({photos.length})</h2>
            <p className="text-[11px] text-[#5E665E]">Chọn nhiều ảnh cùng lúc</p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 min-h-[30px] text-[11px] font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Chọn ảnh</span>
          </button>
        </div>

        <div className="grid grid-cols-3 lg:grid-cols-2 gap-1.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 content-start">
          {photos.map((p) => {
            const active = selectedPhoto?.id === p.id;
            return (
              <div
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setSelectedId(p.id);
                }}
                className={`group relative rounded-lg overflow-hidden border aspect-[4/3] cursor-pointer ${
                  active ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/45" : "border-[#E3E6E1]"
                }`}
              >
                <img
                  src={p.url}
                  alt={p.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemovePhoto(p.id);
                  }}
                  className="absolute top-1 right-1 w-6 h-6 rounded-md bg-black/60 text-white flex items-center justify-center opacity-80 hover:opacity-100 cursor-pointer"
                  aria-label={`Xóa ${p.name}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-1.5 py-0.5">
                  <span className="text-[10px] text-white block truncate">{p.name}</span>
                </div>
              </div>
            );
          })}
        </div>

        {photos.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setPhotos([]);
              setSelectedId("");
            }}
            className="text-[11px] text-[#5E665E] hover:text-[#991B1B] self-start cursor-pointer shrink-0"
          >
            Xóa toàn bộ danh sách
          </button>
        )}
      </aside>

      {/* CENTER STAGE: Live Watermark Preview */}
      <section className="order-1 lg:order-2 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#4F574F] min-w-0">
            <span className="font-semibold text-[#141714] truncate">
              {selectedPhoto ? selectedPhoto.name : "Chưa có ảnh"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">Áp dụng đồng loạt cho cả {photos.length} ảnh</span>
          </div>
          {selectedPhoto && (
            <button
              type="button"
              onClick={() => void handleSingleDownload()}
              className="inline-flex items-center gap-1 px-2.5 min-h-[28px] text-[11px] font-medium text-[#0D4F09] bg-[#F1F7F0] hover:bg-[#E4EFE2] rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Lưu ảnh này</span>
            </button>
          )}
        </div>

        <div
          ref={stageBoxRef}
          className="w-full h-[35dvh] min-h-[210px] max-h-[300px] lg:h-auto lg:max-h-none lg:flex-1 lg:min-h-0 my-2.5 flex items-center justify-center"
        >
          {!selectedPhoto ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-6 rounded-2xl border-2 border-dashed border-[#CFD6CE] hover:border-[#0D4F09] text-center cursor-pointer flex flex-col items-center gap-2"
            >
              <ImagePlus className="w-6 h-6 text-[#0D4F09]" />
              <span className="text-xs font-semibold text-[#141714]">
                Bấm chọn nhiều ảnh sản phẩm để đóng dấu hàng loạt
              </span>
            </button>
          ) : (
            <div
              className="rounded-xl overflow-hidden border border-[#E3E6E1]"
              style={{ width: `${fitted.width}px`, height: `${fitted.height}px` }}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full block"
                aria-label="Xem trước ảnh đóng dấu Logo"
              />
            </div>
          )}
        </div>
      </section>

      {/* RIGHT INSPECTOR */}
      <aside className="order-3 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Vị trí đóng dấu</span>
            <div className="grid grid-cols-3 gap-1">
              {PLACEMENTS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setWm((w) => ({ ...w, placement: p.id }))}
                  className={`px-1.5 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                    wm.placement === p.id
                      ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#3F473F]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Màu dấu Logo</span>
            <div className="grid grid-cols-2 gap-1.5">
              {INKS.map((ink) => (
                <button
                  key={ink.id}
                  type="button"
                  onClick={() => setWm((w) => ({ ...w, ink: ink.id }))}
                  className={`flex items-center gap-2 px-2.5 min-h-[30px] rounded-lg border text-[11px] font-medium cursor-pointer ${
                    wm.ink === ink.id
                      ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#2C332C]"
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: ink.dot }}
                  />
                  <span>{ink.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[#141714]">Kích cỡ dấu Logo</span>
                <span className="font-mono-nums text-[#4F574F]">{Math.round(wm.scale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.08}
                max={0.44}
                step={0.02}
                value={wm.scale}
                onChange={(e) => setWm((w) => ({ ...w, scale: Number(e.target.value) }))}
                className="studio-slider w-full"
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[#141714]">Độ rõ (Opacity)</span>
                <span className="font-mono-nums text-[#4F574F]">
                  {Math.round(wm.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={wm.opacity}
                onChange={(e) => setWm((w) => ({ ...w, opacity: Number(e.target.value) }))}
                className="studio-slider w-full"
              />
            </div>

            {wm.placement !== "tiled" && wm.placement !== "center" && (
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Khoảng cách mép ảnh</span>
                  <span className="font-mono-nums text-[#4F574F]">
                    {Math.round(wm.margin * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.02}
                  max={0.12}
                  step={0.01}
                  value={wm.margin}
                  onChange={(e) => setWm((w) => ({ ...w, margin: Number(e.target.value) }))}
                  className="studio-slider w-full"
                />
              </div>
            )}

            <button
              type="button"
              aria-pressed={wm.addShadow}
              onClick={() => setWm((w) => ({ ...w, addShadow: !w.addShadow }))}
              className={`w-full px-2.5 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                wm.addShadow
                  ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                  : "border-[#E3E6E1] text-[#3F473F]"
              }`}
            >
              Đổ bóng nhẹ tăng độ nổi: {wm.addShadow ? "Bật" : "Tắt"}
            </button>
          </div>

          {wm.placement !== "tiled" && (
            <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#141714]">
                Dòng chữ nhỏ dưới logo (tùy chọn)
              </label>
              <input
                type="text"
                value={wm.captionText}
                onChange={(e) => setWm((w) => ({ ...w, captionText: e.target.value }))}
                placeholder="VD: @roarcoffee.vn · 1900 6868"
                className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
            </div>
          )}

          <div className="pt-2 border-t border-[#ECEEEB] flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#141714]">Định dạng ảnh xuất</span>
            <div className="inline-flex gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
              {(["jpeg", "png"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setWm((w) => ({ ...w, outputFormat: fmt }))}
                  className={`px-2.5 min-h-[26px] text-[10px] font-semibold uppercase rounded-md cursor-pointer ${
                    wm.outputFormat === fmt ? "bg-white text-[#0D4F09]" : "text-[#5A625A]"
                  }`}
                >
                  {fmt === "jpeg" ? "JPG nhẹ" : "PNG gốc"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={exportState.active || !logo || photos.length === 0}
            onClick={() => void handleBatchZip()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Archive className="w-4 h-4" />
            <span>
              {exportState.active
                ? `${exportState.label ?? "Đang xử lý"} (${exportState.progress}%)`
                : `Đóng dấu & Tải ${photos.length} ảnh (.ZIP)`}
            </span>
          </button>
          {exportState.active && (
            <div className="h-1.5 w-full bg-[#ECEEEB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0D4F09] transition-all duration-150"
                style={{ width: `${exportState.progress}%` }}
              />
            </div>
          )}
          {exportState.doneMsg && !exportState.active && (
            <p className="text-[11px] text-[#0D4F09]">{exportState.doneMsg}</p>
          )}
        </div>
      </aside>
    </div>
  );
}
