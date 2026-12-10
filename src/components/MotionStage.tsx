import { useEffect, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  Heart,
  Maximize2,
  MessageCircle,
  Move,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Share2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { MockupMode, MotionConfig, SegmentedLogo } from "../types/motion";
import { renderMotionFrame } from "../lib/motionEngine";
import {
  ASPECT_RATIOS,
  MOCKUP_MODES,
  MOTION_PRESETS,
  getAspectRatioMeta,
  getBackdropMeta,
} from "../lib/motionPresets";
import { getOrCreateQrCanvas } from "../lib/qrCanvas";

interface MotionStageProps {
  logo: SegmentedLogo | null;
  logoName: string;
  logoLoading: boolean;
  logoError: string | null;
  customBgImage: HTMLImageElement | null;
  beatEnvelope?: number[] | null;
  config: MotionConfig;
  mockupMode: MockupMode;
  soundEnabled: boolean;
  isPlaying: boolean;
  loop: boolean;
  progress: number;
  lightboxOpen: boolean;
  onTogglePlay: () => void;
  onReplay: () => void;
  onToggleLoop: () => void;
  onToggleSound: () => void;
  onScrub: (nextProgress: number) => void;
  onSelectRatio: (ratio: MotionConfig["aspectRatio"]) => void;
  onSelectMockupMode: (mode: MockupMode) => void;
  onUploadLogo: (file: File) => void;
  onUpdateConfig?: (patch: Partial<MotionConfig>) => void;
  onOpenLightbox: () => void;
  onCloseLightbox: () => void;
}

function formatSeconds(sec: number): string {
  const clamped = Math.max(0, sec);
  const mins = Math.floor(clamped / 60);
  const rem = clamped - mins * 60;
  return `${String(mins).padStart(2, "0")}:${rem.toFixed(1).padStart(4, "0")}`;
}

export function MotionStage({
  logo,
  logoName,
  logoLoading,
  logoError,
  customBgImage,
  beatEnvelope,
  config,
  mockupMode,
  soundEnabled,
  isPlaying,
  loop,
  progress,
  lightboxOpen,
  onTogglePlay,
  onReplay,
  onToggleLoop,
  onToggleSound,
  onScrub,
  onSelectRatio,
  onSelectMockupMode,
  onUploadLogo,
  onUpdateConfig,
  onOpenLightbox,
  onCloseLightbox,
}: MotionStageProps) {
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lightboxBoxRef = useRef<HTMLDivElement | null>(null);
  const lightboxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [boxSize, setBoxSize] = useState({ w: 480, h: 360 });
  const [lightboxSize, setLightboxSize] = useState({ w: 720, h: 540 });
  const [qrTick, setQrTick] = useState(0);

  // Interactive Canvas Composer State (Drag logo / headline + smart center snap guides)
  const [composeMode, setComposeMode] = useState(false);
  const [composeTarget, setComposeTarget] = useState<"logo" | "headline">("logo");
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const dragOriginRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    initOffX: number;
    initOffY: number;
    stageW: number;
    stageH: number;
  } | null>(null);

  const hasCustomLayoutOffsets =
    (config.logoOffsetX ?? 0) !== 0 ||
    (config.logoOffsetY ?? 0) !== 0 ||
    (config.headlineOffsetX ?? 0) !== 0 ||
    (config.headlineOffsetY ?? 0) !== 0;

  const handleComposePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!composeMode || !onUpdateConfig) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const isLogo = composeTarget === "logo" || !config.headlineText.trim();
    dragOriginRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      initOffX: isLogo ? config.logoOffsetX ?? 0 : config.headlineOffsetX ?? 0,
      initOffY: isLogo ? config.logoOffsetY ?? 0 : config.headlineOffsetY ?? 0,
      stageW: rect.width,
      stageH: rect.height,
    };
  };

  const handleComposePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragOriginRef.current;
    if (!drag || !composeMode || !onUpdateConfig) return;
    const dx = (e.clientX - drag.startX) / drag.stageW;
    const dy = (e.clientY - drag.startY) / drag.stageH;
    let nextX = Math.max(-0.42, Math.min(0.42, drag.initOffX + dx));
    let nextY = Math.max(-0.42, Math.min(0.42, drag.initOffY + dy));

    const snapThreshold = 0.018;
    const snappedX = Math.abs(nextX) < snapThreshold;
    const snappedY = Math.abs(nextY) < snapThreshold;
    if (snappedX) nextX = 0;
    if (snappedY) nextY = 0;
    setSnapGuides({ x: snappedX, y: snappedY });

    const isLogo = composeTarget === "logo" || !config.headlineText.trim();
    if (isLogo) {
      onUpdateConfig({ logoOffsetX: Number(nextX.toFixed(4)), logoOffsetY: Number(nextY.toFixed(4)) });
    } else {
      onUpdateConfig({
        headlineOffsetX: Number(nextX.toFixed(4)),
        headlineOffsetY: Number(nextY.toFixed(4)),
      });
    }
  };

  const handleComposePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragOriginRef.current?.pointerId === e.pointerId) {
      dragOriginRef.current = null;
      setSnapGuides({ x: false, y: false });
    }
  };

  const ratioMeta = getAspectRatioMeta(config.aspectRatio);
  const backdropMeta = getBackdropMeta(config.backdrop);
  const effectiveDuration = config.durationSec / Math.max(0.25, config.speed);
  const showCheckerboard = Boolean(backdropMeta.isTransparent) && !customBgImage;

  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!lightboxOpen) return;
    const el = lightboxBoxRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setLightboxSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [lightboxOpen]);

  const fitInside = (availW: number, availH: number, padX = 0, padY = 0) => {
    const w = Math.max(80, availW - padX);
    const h = Math.max(80, availH - padY);
    const scale = Math.min(w / ratioMeta.width, h / ratioMeta.height);
    return {
      width: Math.max(80, Math.floor(ratioMeta.width * scale)),
      height: Math.max(80, Math.floor(ratioMeta.height * scale)),
    };
  };

  const mockupPadX = mockupMode === "tv" ? 28 : mockupMode === "reels" ? 24 : 0;
  const mockupPadY = mockupMode === "tv" ? 44 : mockupMode === "reels" ? 28 : mockupMode === "avatar" ? 20 : 0;
  const fittedStage = fitInside(boxSize.w, boxSize.h, mockupPadX, mockupPadY);
  const fittedLightbox = fitInside(lightboxSize.w, lightboxSize.h);
  const avatarDiameter = Math.min(fittedStage.width, fittedStage.height);

  useEffect(() => {
    if (!logo) return;

    const qrCanvas = config.qrUrl.trim()
      ? getOrCreateQrCanvas(config.qrUrl, "#141714", "#FFFFFF", () =>
          setQrTick((n) => n + 1)
        )
      : null;

    const drawToCanvas = (canvas: HTMLCanvasElement | null, maxRenderSide: number) => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min(1, maxRenderSide / Math.max(ratioMeta.width, ratioMeta.height));
      const targetW = Math.round(ratioMeta.width * scale * dpr);
      const targetH = Math.round(ratioMeta.height * scale * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      renderMotionFrame(ctx, targetW, targetH, progress, config, logo, {
        customBgImage,
        qrCanvas,
        beatEnvelope,
      });
    };

    drawToCanvas(canvasRef.current, 920);
    if (lightboxOpen) {
      drawToCanvas(lightboxCanvasRef.current, 1280);
    }
  }, [logo, progress, config, ratioMeta, lightboxOpen, customBgImage, beatEnvelope, qrTick]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseLightbox();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, onCloseLightbox]);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const related = e.relatedTarget as Node | null;
    if (!related || !e.currentTarget.contains(related)) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = Array.from(e.dataTransfer.files).find((f) =>
      f.type.startsWith("image/")
    );
    if (file) {
      onUploadLogo(file);
    }
  };

  const renderStagePreview = () => {
    if (mockupMode === "avatar") {
      return (
        <div className="flex flex-col items-center gap-2">
          <div
            className={`rounded-full overflow-hidden border-[3px] border-[#0D4F09]/25 shadow-sm ${
              showCheckerboard ? "checkerboard-stage" : ""
            }`}
            style={{
              width: `${avatarDiameter}px`,
              height: `${avatarDiameter}px`,
            }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full object-cover block"
              aria-label={`Xem trước Avatar tròn cho ${logoName}`}
            />
          </div>
          <span className="text-[11px] text-[#5E665E]">Khung cắt tròn Avatar</span>
        </div>
      );
    }

    if (mockupMode === "reels") {
      return (
        <div className="relative rounded-[26px] p-2 bg-[#141714] shadow-md">
          <div className="w-12 h-1.5 rounded-full bg-white/15 mx-auto mb-1.5" />
          <div
            className={`relative rounded-[18px] overflow-hidden ${
              showCheckerboard ? "checkerboard-stage" : ""
            }`}
            style={{
              width: `${fittedStage.width}px`,
              height: `${fittedStage.height}px`,
            }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block"
              aria-label={`Xem trước Reels cho ${logoName}`}
            />
            {/* Minimal Reels/TikTok right-side safe-zone icon guides */}
            <div className="pointer-events-none absolute right-2 bottom-5 flex flex-col items-center gap-2.5 text-white/85 drop-shadow">
              <Heart className="w-4 h-4" />
              <MessageCircle className="w-4 h-4" />
              <Share2 className="w-4 h-4" />
            </div>
          </div>
        </div>
      );
    }

    if (mockupMode === "tv") {
      return (
        <div className="flex flex-col items-center">
          <div className="rounded-xl p-2 bg-[#181A18] border border-[#2F332F] shadow-md">
            <div
              className={`rounded-md overflow-hidden ${
                showCheckerboard ? "checkerboard-stage" : ""
              }`}
              style={{
                width: `${fittedStage.width}px`,
                height: `${fittedStage.height}px`,
              }}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full block"
                aria-label={`Xem trước màn hình TV quán cho ${logoName}`}
              />
            </div>
          </div>
          <div className="w-10 h-3 bg-[#2B2F2B]" />
          <div className="w-28 h-1.5 rounded-full bg-[#1C1F1C]" />
        </div>
      );
    }

    return (
      <div
        className={`relative rounded-xl overflow-hidden border ${
          composeMode ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/25" : "border-[#E3E6E1]"
        } ${showCheckerboard ? "checkerboard-stage" : ""}`}
        style={{
          width: `${fittedStage.width}px`,
          height: `${fittedStage.height}px`,
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handleComposePointerDown}
          onPointerMove={handleComposePointerMove}
          onPointerUp={handleComposePointerUp}
          onPointerCancel={handleComposePointerUp}
          className={`w-full h-full block touch-none ${
            composeMode ? "cursor-move" : ""
          }`}
          aria-label={`Khung xem trước logo ${logoName} chuyển động`}
        />
        {composeMode && (
          <>
            {/* Smart Center Snap Crosshair Guides */}
            <div
              className={`pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-px transition-opacity ${
                snapGuides.x ? "bg-[#0D4F09] opacity-90" : "bg-[#0D4F09]/20 opacity-50 border-l border-dashed border-[#0D4F09]/40"
              }`}
            />
            <div
              className={`pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-px transition-opacity ${
                snapGuides.y ? "bg-[#0D4F09] opacity-90" : "bg-[#0D4F09]/20 opacity-50 border-t border-dashed border-[#0D4F09]/40"
              }`}
            />
            <div className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#141714]/82 text-white text-[10px] font-medium">
              Kéo thả tự do {composeTarget === "headline" && config.headlineText.trim() ? "Tiêu đề" : "Logo"} · Tự bắt tâm
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative bg-white border rounded-2xl p-3 sm:p-3.5 flex flex-col lg:h-full lg:min-h-0 transition-colors ${
        isDragging ? "border-[#0D4F09] bg-[#F2F7F1]" : "border-[#E3E6E1]"
      }`}
    >
      <input
        ref={stageFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadLogo(file);
          e.target.value = "";
        }}
      />

      {/* Drag-and-drop overlay */}
      {isDragging && (
        <div className="absolute inset-2.5 z-20 rounded-xl border-2 border-dashed border-[#0D4F09] bg-white/94 flex flex-col items-center justify-center gap-2 p-4 text-center pointer-events-none">
          <Upload className="w-6 h-6 text-[#0D4F09]" />
          <p className="text-sm font-semibold text-[#141714]">
            Thả tệp logo vào đây để tạo hiệu ứng ngay
          </p>
          <p className="text-xs text-[#5A625A]">
            Hỗ trợ PNG, SVG, JPG, WebP — tự động tách nền và chia lớp
          </p>
        </div>
      )}

      {/* Compact Stage Toolbar: Ratios + Mockup Frames + Actions */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
          <div
            className="inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg shrink-0"
            role="group"
            aria-label="Tỷ lệ khung hình"
          >
            {ASPECT_RATIOS.map((ar) => {
              const active = config.aspectRatio === ar.id;
              return (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => onSelectRatio(ar.id)}
                  className={`px-2 min-h-[34px] lg:min-h-[28px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-white text-[#141714] shadow-xs"
                      : "text-[#5A625A] hover:text-[#141714]"
                  }`}
                >
                  {ar.label}
                </button>
              );
            })}
          </div>

          {/* Mockup Preview Switcher */}
          <div
            className="hidden sm:inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg shrink-0"
            role="group"
            aria-label="Khung giả lập thực tế"
          >
            {MOCKUP_MODES.map((m) => {
              const active = mockupMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMockupMode(m.id)}
                  className={`px-2 min-h-[28px] text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-white text-[#0D4F09] shadow-xs"
                      : "text-[#5A625A] hover:text-[#141714]"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-[#5A625A] shrink-0">
          {onUpdateConfig && mockupMode === "none" && (
            <button
              type="button"
              aria-pressed={composeMode}
              onClick={() => setComposeMode((v) => !v)}
              className={`inline-flex items-center justify-center gap-1 px-2 min-h-[36px] lg:min-h-[30px] text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                composeMode
                  ? "bg-[#0D4F09] text-white"
                  : "text-[#2C332C] bg-[#F2F4F1] hover:bg-[#E7EBE6]"
              }`}
              title="Bật chế độ kéo thả tự do vị trí Logo & Tiêu đề"
            >
              <Move className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Kéo bố cục</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => stageFileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[36px] lg:min-h-[30px] text-xs font-medium text-[#0D4F09] bg-[#0D4F09]/8 hover:bg-[#0D4F09]/14 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Tải logo khác"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Tải logo</span>
          </button>
          <button
            type="button"
            onClick={onOpenLightbox}
            className="inline-flex items-center justify-center w-9 h-9 lg:w-8 lg:h-8 text-[#141714] bg-[#F2F4F1] hover:bg-[#E7EBE6] rounded-lg transition-colors shrink-0 cursor-pointer"
            aria-label="Xem toàn màn hình"
            title="Phóng to toàn màn hình"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive Canvas Composer Mini-Bar (only shown when composeMode is active) */}
      {composeMode && onUpdateConfig && mockupMode === "none" && (
        <div className="mt-2 px-2.5 py-1.5 rounded-xl bg-[#F2F7F1] border border-[#CFE4CD] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-[#0D4F09]">Đang kéo:</span>
            <button
              type="button"
              onClick={() => setComposeTarget("logo")}
              className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                composeTarget === "logo" ? "bg-[#0D4F09] text-white" : "bg-white text-[#3F473F]"
              }`}
            >
              Logo
            </button>
            <button
              type="button"
              disabled={!config.headlineText.trim()}
              onClick={() => setComposeTarget("headline")}
              className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer disabled:opacity-45 ${
                composeTarget === "headline" ? "bg-[#0D4F09] text-white" : "bg-white text-[#3F473F]"
              }`}
            >
              Tiêu đề
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono-nums text-[#4F574F]">
              X: {Math.round(((composeTarget === "logo" ? config.logoOffsetX : config.headlineOffsetX) ?? 0) * 100)}% ·
              Y: {Math.round(((composeTarget === "logo" ? config.logoOffsetY : config.headlineOffsetY) ?? 0) * 100)}%
            </span>
            {hasCustomLayoutOffsets && (
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({
                    logoOffsetX: 0,
                    logoOffsetY: 0,
                    headlineOffsetX: 0,
                    headlineOffsetY: 0,
                  })
                }
                className="px-2 py-0.5 rounded-md bg-white border border-[#CFE4CD] text-[#0D4F09] font-semibold hover:bg-[#E7F3E5] cursor-pointer"
              >
                Căn giữa lại
              </button>
            )}
          </div>
        </div>
      )}

      {/* Auto-Fit Canvas Stage */}
      <div
        ref={stageBoxRef}
        className="w-full h-[33dvh] min-h-[200px] max-h-[280px] lg:h-auto lg:max-h-none lg:flex-1 lg:min-h-0 my-2.5 flex items-center justify-center"
      >
        {logoLoading ? (
          <div className="flex flex-col items-center gap-2 text-xs sm:text-sm text-[#5A625A]">
            <div className="w-7 h-7 rounded-full border-2 border-[#0D4F09]/20 border-t-[#0D4F09] animate-spin" />
            <span>Đang tách nền và phân tích lớp...</span>
          </div>
        ) : logoError ? (
          <div className="max-w-sm text-center text-xs sm:text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3">
            {logoError}
          </div>
        ) : (
          renderStagePreview()
        )}
      </div>

      {/* Compact Playback Bar pinned at bottom of stage */}
      <div className="pt-2.5 border-t border-[#ECEEEB] flex items-center gap-2 sm:gap-2.5 shrink-0">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center justify-center w-10 h-10 lg:w-8 lg:h-8 rounded-lg bg-[#0D4F09] text-white hover:bg-[#083805] active:scale-95 transition-all cursor-pointer"
            aria-label={isPlaying ? "Tạm dừng" : "Phát chuyển động"}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center justify-center w-10 h-10 lg:w-8 lg:h-8 rounded-lg border border-[#DFE3DE] text-[#2C332C] hover:bg-[#F4F6F3] active:scale-95 transition-all cursor-pointer"
            aria-label="Phát lại từ đầu"
            title="Phát lại từ đầu"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            className={`inline-flex items-center justify-center w-10 h-10 lg:w-8 lg:h-8 rounded-lg border transition-all cursor-pointer ${
              loop
                ? "border-[#0D4F09]/35 bg-[#0D4F09]/8 text-[#0D4F09]"
                : "border-[#DFE3DE] text-[#6B736B] hover:bg-[#F4F6F3]"
            }`}
            aria-label={loop ? "Đang bật lặp lại" : "Đang tắt lặp lại"}
            title={loop ? "Lặp vô hạn: Bật" : "Lặp vô hạn: Tắt"}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className={`inline-flex items-center justify-center w-10 h-10 lg:w-8 lg:h-8 rounded-lg border transition-all cursor-pointer ${
              soundEnabled && config.soundSting !== "none"
                ? "border-[#0D4F09]/35 bg-[#0D4F09]/8 text-[#0D4F09]"
                : "border-[#DFE3DE] text-[#6B736B] hover:bg-[#F4F6F3]"
            }`}
            aria-label={soundEnabled ? "Tắt âm thanh xem trước" : "Bật âm thanh xem trước"}
            title={soundEnabled ? "Âm thanh xem trước: Bật" : "Âm thanh xem trước: Tắt"}
          >
            {soundEnabled && config.soundSting !== "none" ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div className="flex-1 flex items-center gap-2 min-w-0">
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(progress * 1000)}
            onChange={(e) => onScrub(Number(e.target.value) / 1000)}
            className="studio-slider flex-1 min-w-0"
            aria-label="Thanh thời gian hoạt ảnh"
          />
          <span className="font-mono-nums text-[11px] text-[#4F574F] whitespace-nowrap shrink-0">
            {formatSeconds(progress * effectiveDuration)}
            <span className="hidden sm:inline"> / {formatSeconds(effectiveDuration)}</span>
          </span>
          <span
            className="hidden xl:inline font-mono-nums text-[10px] text-[#8B948B] whitespace-nowrap shrink-0 pl-1 border-l border-[#E5E8E3]"
            title="Phím tắt: Space (Phát/Dừng) · R (Phát lại) · F (Toàn màn hình) · M (Âm thanh)"
          >
            Space · R · F · M
          </span>
        </div>
      </div>

      {/* Fullscreen Lightbox Viewer */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0C0A]/94 flex flex-col p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Xem trước logo chuyển động toàn màn hình"
          onClick={onCloseLightbox}
        >
          <div
            className="w-full max-w-5xl mx-auto flex items-center justify-between text-white mb-4 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm min-w-0">
              <span className="font-semibold truncate">{logoName}</span>
              <span className="text-white/40 shrink-0" aria-hidden="true">
                ·
              </span>
              <span className="text-white/75 whitespace-nowrap shrink-0">
                {MOTION_PRESETS.find((p) => p.id === config.preset)?.name}
              </span>
              <span className="hidden sm:inline text-white/40 shrink-0" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline font-mono-nums text-white/75 shrink-0">
                {ratioMeta.label}
              </span>
            </div>
            <button
              type="button"
              onClick={onCloseLightbox}
              className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-white/12 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              aria-label="Đóng chế độ toàn màn hình"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            ref={lightboxBoxRef}
            className="flex-1 w-full max-w-5xl mx-auto min-h-0 flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`rounded-xl overflow-hidden border border-white/15 ${
                showCheckerboard ? "checkerboard-stage" : ""
              }`}
              style={{
                width: `${fittedLightbox.width}px`,
                height: `${fittedLightbox.height}px`,
              }}
            >
              <canvas ref={lightboxCanvasRef} className="w-full h-full block" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
