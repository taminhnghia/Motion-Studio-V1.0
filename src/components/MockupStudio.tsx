import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, Box, Download, Image as ImageIcon, RotateCcw, Upload } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import { Mockup3DStudio } from "./Mockup3DStudio";
import {
  PHYSICAL_MOCKUPS,
  exportAllMockupsZip,
  exportSingleMockupPng,
  renderPhysicalMockupToCanvas,
  type MockupBlendMode,
  type MockupLogoInk,
  type MockupRenderParams,
  type PhysicalMockupId,
  type PhysicalMockupPreset,
} from "../lib/mockupEngine";

interface MockupStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

const INK_OPTIONS: Array<{ id: MockupLogoInk; label: string; dot: string }> = [
  { id: "original", label: "Màu gốc", dot: "#0D4F09" },
  { id: "charcoal", label: "Đen mực", dot: "#1B1E1B" },
  { id: "gold", label: "Ép kim vàng", dot: "#C89B42" },
  { id: "white", label: "In trắng", dot: "#FFFFFF" },
];

const BLEND_OPTIONS: Array<{ id: MockupBlendMode; label: string }> = [
  { id: "multiply", label: "Tự nhiên (In chìm)" },
  { id: "source-over", label: "Sắc nét (Decal)" },
  { id: "screen", label: "Nổi sáng" },
];

export function MockupStudio({ logo, activeBrandName }: MockupStudioProps) {
  const [studioMode, setStudioMode] = useState<"3d" | "2d">("3d");
  const [activeId, setActiveId] = useState<PhysicalMockupId>("paper-cup");
  const [customPhotoSrc, setCustomPhotoSrc] = useState<string | null>(null);
  const [loadedBg, setLoadedBg] = useState<HTMLImageElement | null>(null);
  const [bgLoading, setBgLoading] = useState(true);

  const [params, setParams] = useState<MockupRenderParams>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 0,
    opacity: 0.9,
    blendMode: "multiply",
    inkColor: "original",
    embossDepth: false,
  });

  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [zipProgress, setZipProgress] = useState<number | null>(null);

  const customUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 540, h: 400 });

  useEffect(() => {
    return () => {
      if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
    };
  }, []);

  const activePreset = useMemo<
    Pick<
      PhysicalMockupPreset,
      "defaultCx" | "defaultCy" | "defaultMaxWidth" | "defaultMaxHeight" | "surfaceShape"
    >
  >(() => {
    const found = PHYSICAL_MOCKUPS.find((m) => m.id === activeId);
    if (found) return found;
    return {
      defaultCx: 0.5,
      defaultCy: 0.5,
      defaultMaxWidth: 0.34,
      defaultMaxHeight: 0.34,
      surfaceShape: "flat-kraft",
    };
  }, [activeId]);

  const activePhotoSrc = useMemo(() => {
    if (activeId === "custom" && customPhotoSrc) return customPhotoSrc;
    return (PHYSICAL_MOCKUPS.find((m) => m.id === activeId) ?? PHYSICAL_MOCKUPS[0]).src;
  }, [activeId, customPhotoSrc]);

  // Load selected mockup photo
  useEffect(() => {
    let cancelled = false;
    setBgLoading(true);
    loadImageElement(activePhotoSrc)
      .then((img) => {
        if (cancelled) return;
        setLoadedBg(img);
        setBgLoading(false);
      })
      .catch(() => {
        if (!cancelled) setBgLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activePhotoSrc]);

  // Observe preview container dimensions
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
    const natW = loadedBg?.naturalWidth || 1200;
    const natH = loadedBg?.naturalHeight || 900;
    const scale = Math.min(Math.max(100, boxSize.w) / natW, Math.max(100, boxSize.h) / natH);
    return {
      width: Math.max(100, Math.floor(natW * scale)),
      height: Math.max(100, Math.floor(natH * scale)),
    };
  }, [boxSize, loadedBg]);

  // Render live mockup preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !loadedBg || !logo) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(fitted.width * dpr);
    const targetH = Math.round(fitted.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderPhysicalMockupToCanvas(ctx, targetW, targetH, loadedBg, logo, activePreset, params);
  }, [loadedBg, logo, activePreset, params, fitted]);

  const handleSelectPreset = (preset: PhysicalMockupPreset) => {
    setActiveId(preset.id);
    setExportMsg(null);
    setParams((prev) => ({
      ...prev,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDeg: 0,
      opacity: preset.defaultOpacity,
      blendMode: preset.defaultBlend,
      embossDepth: preset.surfaceShape === "circle-sign",
    }));
  };

  const handleUploadCustomProduct = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
    const url = URL.createObjectURL(file);
    customUrlRef.current = url;
    setCustomPhotoSrc(url);
    setActiveId("custom");
    setParams((prev) => ({
      ...prev,
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      rotationDeg: 0,
      opacity: 0.92,
      blendMode: "multiply",
    }));
  };

  const handleDownloadPng = async () => {
    if (!loadedBg || !logo) return;
    setExportMsg(null);
    await exportSingleMockupPng(loadedBg, logo, activePreset, params, activeId);
    setExportMsg("Đã tải ảnh Mockup HD (.PNG) thành công.");
  };

  const handleDownloadAllZip = async () => {
    if (!logo || zipProgress !== null) return;
    setExportMsg(null);
    setZipProgress(5);
    try {
      await exportAllMockupsZip(logo, params.inkColor, (pct) => setZipProgress(pct));
      setExportMsg("Đã tải trọn bộ 4 ảnh Mockup thực tế (.ZIP).");
    } finally {
      setZipProgress(null);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
      {/* Mode Switcher Bar: 3D Interactive 360° vs 2D Real Photo Mockups */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E3E6E1] rounded-xl px-3 py-1.5">
        <div className="inline-flex items-center gap-1 p-0.5 bg-[#F2F4F1] rounded-lg">
          <button
            type="button"
            onClick={() => setStudioMode("3d")}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              studioMode === "3d"
                ? "bg-white text-[#0D4F09] shadow-xs"
                : "text-[#5A625A] hover:text-[#141714]"
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Mockup 3D xoay 360°</span>
          </button>
          <button
            type="button"
            onClick={() => setStudioMode("2d")}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              studioMode === "2d"
                ? "bg-white text-[#0D4F09] shadow-xs"
                : "text-[#5A625A] hover:text-[#141714]"
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Mockup 2D ảnh thực tế</span>
          </button>
        </div>
        <span className="text-[11px] text-[#5E665E]">
          {studioMode === "3d"
            ? "Xoay tương tác thời gian thực · Quay Video 360° (.WebM) & Chụp HD (.PNG)"
            : "Tự động ướm logo lên ảnh sản phẩm thực tế & tải trọn bộ 4 mẫu (.ZIP)"}
        </span>
      </div>

      {studioMode === "3d" ? (
        <Mockup3DStudio logo={logo} activeBrandName={activeBrandName} />
      ) : (
        <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[260px_minmax(0,1fr)_316px] xl:grid-cols-[280px_minmax(0,1fr)_336px]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUploadCustomProduct(file);
          e.target.value = "";
        }}
      />

      {/* LEFT RAIL: 4 Curated Studio Mockups + Custom Product Upload */}
      <aside className="order-2 lg:order-1 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-2.5 lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-xs font-semibold text-[#141714]">Mẫu Mockup thực tế</h2>
            <p className="text-[11px] text-[#5E665E]">Tự động ướm Logo đã cắt nền</p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 min-h-[30px] text-[11px] font-semibold text-[#0D4F09] bg-[#F1F7F0] hover:bg-[#E4EFE2] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Ảnh riêng</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5">
          {PHYSICAL_MOCKUPS.map((m) => {
            const active = activeId === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectPreset(m)}
                className={`group rounded-xl overflow-hidden border text-left transition-all cursor-pointer flex flex-col ${
                  active
                    ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/35 bg-[#F4F9F3]"
                    : "border-[#E3E6E1] hover:border-[#B5C0B3] bg-white"
                }`}
              >
                <div
                  className="h-24 lg:h-28 w-full overflow-hidden"
                  style={{ background: m.fallbackCss }}
                >
                  <img
                    src={m.src}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="px-2.5 py-2">
                  <div className="text-xs font-semibold text-[#141714] truncate">{m.name}</div>
                  <div className="text-[10px] text-[#5E665E] truncate">{m.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* CENTER STAGE: Live High-Res Mockup Preview */}
      <section className="order-1 lg:order-2 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#4F574F]">
            <span className="font-semibold text-[#141714]">
              {activeId === "custom"
                ? "Ảnh sản phẩm tải lên"
                : PHYSICAL_MOCKUPS.find((m) => m.id === activeId)?.name}
            </span>
            <span aria-hidden="true">·</span>
            <span>Mô phỏng ánh sáng & chất liệu bề mặt</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const found = PHYSICAL_MOCKUPS.find((m) => m.id === activeId);
              if (found) handleSelectPreset(found);
              else
                setParams((p) => ({
                  ...p,
                  scale: 1,
                  offsetX: 0,
                  offsetY: 0,
                  rotationDeg: 0,
                }));
            }}
            className="inline-flex items-center gap-1 px-2 min-h-[28px] text-[11px] font-medium text-[#4F574F] hover:text-[#141714] bg-[#F2F4F1] rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Căn giữa lại</span>
          </button>
        </div>

        <div
          ref={stageBoxRef}
          className="w-full h-[36dvh] min-h-[220px] max-h-[320px] lg:h-auto lg:max-h-none lg:flex-1 lg:min-h-0 my-2.5 flex items-center justify-center"
        >
          {bgLoading || !logo ? (
            <div className="flex flex-col items-center gap-2 text-xs text-[#5E665E]">
              <div className="w-6 h-6 rounded-full border-2 border-[#0D4F09]/20 border-t-[#0D4F09] animate-spin" />
              <span>Đang dựng phối cảnh Mockup...</span>
            </div>
          ) : (
            <div
              className="rounded-xl overflow-hidden border border-[#E3E6E1] shadow-xs"
              style={{ width: `${fitted.width}px`, height: `${fitted.height}px` }}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full block"
                aria-label="Khung xem trước Mockup sản phẩm"
              />
            </div>
          )}
        </div>
      </section>

      {/* RIGHT INSPECTOR: Ink, Placement, Surface Blend & Export */}
      <aside className="order-3 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Màu mực in trên sản phẩm</span>
            <div className="grid grid-cols-2 gap-1.5">
              {INK_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setParams((p) => ({ ...p, inkColor: opt.id }))}
                  className={`flex items-center gap-2 px-2.5 min-h-[32px] rounded-lg border text-[11px] font-medium cursor-pointer ${
                    params.inkColor === opt.id
                      ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#2C332C]"
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: opt.dot }}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Kiểu hòa trộn bề mặt</span>
            <div className="grid grid-cols-1 gap-1">
              {BLEND_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setParams((p) => ({ ...p, blendMode: b.id }))}
                  className={`px-2.5 min-h-[30px] text-left text-[11px] font-medium rounded-lg border cursor-pointer ${
                    params.blendMode === b.id
                      ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#3F473F]"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[#141714]">Kích cỡ Logo</span>
                <span className="font-mono-nums text-[#4F574F]">
                  {Math.round(params.scale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.6}
                step={0.05}
                value={params.scale}
                onChange={(e) => setParams((p) => ({ ...p, scale: Number(e.target.value) }))}
                className="studio-slider w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Dịch ngang</span>
                  <span className="font-mono-nums text-[#4F574F]">
                    {Math.round(params.offsetX * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-0.18}
                  max={0.18}
                  step={0.01}
                  value={params.offsetX}
                  onChange={(e) => setParams((p) => ({ ...p, offsetX: Number(e.target.value) }))}
                  className="studio-slider w-full"
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Dịch dọc</span>
                  <span className="font-mono-nums text-[#4F574F]">
                    {Math.round(params.offsetY * 100)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-0.18}
                  max={0.18}
                  step={0.01}
                  value={params.offsetY}
                  onChange={(e) => setParams((p) => ({ ...p, offsetY: Number(e.target.value) }))}
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Xoay nghiêng</span>
                  <span className="font-mono-nums text-[#4F574F]">{params.rotationDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-20}
                  max={20}
                  step={1}
                  value={params.rotationDeg}
                  onChange={(e) =>
                    setParams((p) => ({ ...p, rotationDeg: Number(e.target.value) }))
                  }
                  className="studio-slider w-full"
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Độ đậm mực</span>
                  <span className="font-mono-nums text-[#4F574F]">
                    {Math.round(params.opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={1}
                  step={0.05}
                  value={params.opacity}
                  onChange={(e) => setParams((p) => ({ ...p, opacity: Number(e.target.value) }))}
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <button
              type="button"
              aria-pressed={params.embossDepth}
              onClick={() => setParams((p) => ({ ...p, embossDepth: !p.embossDepth }))}
              className={`mt-1 w-full px-2.5 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                params.embossDepth
                  ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                  : "border-[#E3E6E1] text-[#3F473F]"
              }`}
            >
              Đổ bóng chữ nổi 3D (Biển hiệu): {params.embossDepth ? "Bật" : "Tắt"}
            </button>
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!loadedBg || !logo}
            onClick={() => void handleDownloadPng()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Tải ảnh Mockup HD (.PNG)</span>
          </button>
          <button
            type="button"
            disabled={!logo || zipProgress !== null}
            onClick={() => void handleDownloadAllZip()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[34px] text-xs font-medium text-[#141714] bg-[#F2F4F1] hover:bg-[#E7EBE6] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>
              {zipProgress !== null
                ? `Đang đóng gói 4 Mockup (${zipProgress}%)`
                : "Tải trọn bộ 4 Mockup (.ZIP)"}
            </span>
          </button>
          {exportMsg && <p className="text-[11px] text-[#0D4F09]">{exportMsg}</p>}
        </div>
      </aside>
        </div>
      )}
    </div>
  );
}
