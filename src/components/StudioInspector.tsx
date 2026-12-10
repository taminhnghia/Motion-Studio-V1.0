import { useRef, useState } from "react";
import {
  Download,
  Film,
  Image as ImageIcon,
  QrCode,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import type {
  BackdropId,
  LogoColorId,
  MotionConfig,
  SegmentedLogo,
} from "../types/motion";
import {
  AURA_STYLES,
  BACKDROPS,
  BG_REMOVAL_MODES,
  CURATED_BG_PHOTOS,
  LOGO_COLORS,
  PARTICLE_STYLES,
  SOUND_STINGS,
  SPLIT_MODES,
  type CuratedBgPhoto,
} from "../lib/motionPresets";
import { getSupportedVideoFormat } from "../lib/exporters";

export type InspectorTab = "motion" | "style" | "endcard" | "export";

export type QuickExportTarget = "avatar-gif" | "reels-video" | "tv-video" | "transparent-png";

interface StudioInspectorProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  config: MotionConfig;
  logoSrc: string;
  logoName: string;
  segmentedLogo: SegmentedLogo | null;
  isCustomLogo: boolean;
  bgPhotoSrc: string | null;
  bgPhotoLabel: string | null;
  exportState: {
    active: boolean;
    kind: "gif" | "video" | null;
    progress: number;
    error: string | null;
    lastSaved: string | null;
  };
  onUpdateConfig: (patch: Partial<MotionConfig>) => void;
  onSelectBackdrop: (id: BackdropId) => void;
  onSelectCuratedBgPhoto: (photo: CuratedBgPhoto) => void;
  onUploadBgPhoto: (file: File) => void;
  onClearBgPhoto: () => void;
  onPreviewSound: () => void;
  onResetImagePolish: () => void;
  onUploadLogo: (file: File) => void;
  onResetDefaultLogo: () => void;
  onExportGif: (quality: "standard" | "hd") => void;
  onExportVideo: () => void;
  onExportPng: () => void;
  onQuickExport: (target: QuickExportTarget) => void;
}

export function StudioInspector({
  activeTab,
  onTabChange,
  config,
  logoSrc,
  logoName,
  segmentedLogo,
  isCustomLogo,
  bgPhotoSrc,
  bgPhotoLabel,
  exportState,
  onUpdateConfig,
  onSelectBackdrop,
  onSelectCuratedBgPhoto,
  onUploadBgPhoto,
  onClearBgPhoto,
  onPreviewSound,
  onResetImagePolish,
  onUploadLogo,
  onResetDefaultLogo,
  onExportGif,
  onExportVideo,
  onExportPng,
  onQuickExport,
}: StudioInspectorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const [gifQuality, setGifQuality] = useState<"standard" | "hd">("standard");
  const videoFormat = getSupportedVideoFormat();

  const domRgb = segmentedLogo?.dominantRgb ?? [13, 79, 9];
  const secRgb = segmentedLogo?.secondaryRgb ?? [214, 168, 86];
  const brandSoftCss = `radial-gradient(circle at 40% 35%, #FFFFFF 0%, rgba(${domRgb[0]}, ${domRgb[1]}, ${domRgb[2]}, 0.18) 100%)`;
  const brandDeepCss = `radial-gradient(circle at 40% 35%, rgb(${Math.round(domRgb[0] * 0.65)}, ${Math.round(domRgb[1] * 0.65)}, ${Math.round(domRgb[2] * 0.65)}) 0%, rgb(${Math.round(secRgb[0] * 0.2)}, ${Math.round(secRgb[1] * 0.2)}, ${Math.round(secRgb[2] * 0.2)}) 100%)`;

  return (
    <aside
      id="xuat-tep"
      className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 lg:h-full lg:min-h-0"
      aria-label="Bảng tùy chỉnh hiệu ứng, ảnh nền, cắt nền và xuất tệp"
    >
      {/* Compact Active Logo Source Bar */}
      <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#ECEEEB] shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadLogo(file);
            e.target.value = "";
          }}
        />
        <input
          ref={bgFileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadBgPhoto(file);
            e.target.value = "";
          }}
        />

        <div className="w-9 h-9 rounded-lg border border-[#E3E6E1] checkerboard-stage flex items-center justify-center p-1 shrink-0 overflow-hidden">
          <img
            src={logoSrc}
            alt={logoName}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full object-contain"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-[#141714] truncate">{logoName}</div>
          <div className="text-[11px] text-[#5E665E]">
            {segmentedLogo ? `${segmentedLogo.segments.length} lớp` : "Đang tải"}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1 px-2.5 min-h-[36px] lg:min-h-[30px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Tải logo</span>
          </button>
          {isCustomLogo && (
            <button
              type="button"
              onClick={onResetDefaultLogo}
              className="inline-flex items-center justify-center w-9 h-9 lg:w-8 lg:h-8 text-[#2C332C] border border-[#DFE3DE] hover:bg-[#F4F6F3] rounded-lg transition-colors cursor-pointer"
              title="Quay lại logo mẫu ROAR COFFEE"
              aria-label="Quay lại logo mẫu"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 4-Tab Segmented Inspector Control */}
      <div
        className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg shrink-0"
        role="tablist"
        aria-label="Nhóm công cụ"
      >
        {(
          [
            { id: "motion", label: "Hiệu ứng" },
            { id: "style", label: "Nền & Cắt" },
            { id: "endcard", label: "Kết & QR" },
            { id: "export", label: "Xuất tệp" },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={`px-1 min-h-[36px] lg:min-h-[28px] text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-white text-[#141714] shadow-xs"
                  : "text-[#5A625A] hover:text-[#141714]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Inner Tab Content so Desktop outer viewport NEVER scrolls */}
      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5">
        {/* TAB 1: RICH FX, AUDIO STING & MOTION TIMING */}
        {activeTab === "motion" && (
          <div className="flex flex-col gap-3">
            {/* Particle FX Style */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#141714]">Hiệu ứng hạt bay</span>
              <div className="grid grid-cols-3 gap-1">
                {PARTICLE_STYLES.map((item) => {
                  const active = config.particleStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateConfig({ particleStyle: item.id })}
                      className={`px-2 min-h-[34px] lg:min-h-[28px] text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F] hover:border-[#BCC4BA]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aura & Frame FX Style */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#141714]">Hào quang & Khung</span>
              <div className="grid grid-cols-3 gap-1">
                {AURA_STYLES.map((item) => {
                  const active = config.auraStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateConfig({ auraStyle: item.id })}
                      className={`px-2 min-h-[34px] lg:min-h-[28px] text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F] hover:border-[#BCC4BA]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Surface Finish Toggles */}
            <div className="pt-2.5 border-t border-[#ECEEEB] grid grid-cols-3 gap-1.5">
              {(
                [
                  { key: "showSheen", label: "Ánh kim" },
                  { key: "showShadow", label: "Bóng nổi 3D" },
                  { key: "showChromatic", label: "Tách sắc RGB" },
                ] as const
              ).map(({ key, label }) => {
                const active = config[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onUpdateConfig({ [key]: !active })}
                    className={`px-2 min-h-[36px] lg:min-h-[30px] text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                        : "border-[#E3E6E1] bg-white text-[#3F473F] hover:border-[#BCC4BA]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Procedural Brand Sound FX Sting */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#141714]">Âm thanh mở màn</span>
                {config.soundSting !== "none" && (
                  <button
                    type="button"
                    onClick={onPreviewSound}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0D4F09] hover:underline cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>Nghe thử</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {SOUND_STINGS.map((sting) => {
                  const active = config.soundSting === sting.id;
                  return (
                    <button
                      key={sting.id}
                      type="button"
                      onClick={() => onUpdateConfig({ soundSting: sting.id })}
                      className={`px-1.5 min-h-[34px] lg:min-h-[28px] text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F] hover:border-[#BCC4BA]"
                      }`}
                    >
                      {sting.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Motion Sliders */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-2">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="speed-slider" className="font-medium text-[#141714]">
                    Tốc độ phát
                  </label>
                  <span className="font-mono-nums text-[#4F574F]">{config.speed.toFixed(2)}×</span>
                </div>
                <input
                  id="speed-slider"
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={config.speed}
                  onChange={(e) => onUpdateConfig({ speed: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="duration-slider" className="font-medium text-[#141714]">
                    Thời lượng chu kỳ
                  </label>
                  <span className="font-mono-nums text-[#4F574F]">
                    {config.durationSec.toFixed(1)}s
                  </span>
                </div>
                <input
                  id="duration-slider"
                  type="range"
                  min={2.2}
                  max={6.5}
                  step={0.1}
                  value={config.durationSec}
                  onChange={(e) => onUpdateConfig({ durationSec: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="intensity-slider" className="font-medium text-[#141714]">
                    Biên độ chuyển động
                  </label>
                  <span className="font-mono-nums text-[#4F574F]">
                    {Math.round(config.intensity * 100)}%
                  </span>
                </div>
                <input
                  id="intensity-slider"
                  type="range"
                  min={0.4}
                  max={1.5}
                  step={0.05}
                  value={config.intensity}
                  onChange={(e) => onUpdateConfig({ intensity: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PHOTO BACKGROUNDS, STUDIO COLORS, PRO CUTOUT & ORIGINAL LOGO POLISH */}
        {activeTab === "style" && (
          <div className="flex flex-col gap-3.5">
            {/* Section A: Background Photo Picker */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#141714]">Chọn ảnh nền</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => bgFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2 min-h-[28px] text-[11px] font-medium text-[#0D4F09] bg-[#0D4F09]/8 hover:bg-[#0D4F09]/14 rounded-md transition-colors cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Tải ảnh riêng</span>
                  </button>
                  {bgPhotoSrc && (
                    <button
                      type="button"
                      onClick={onClearBgPhoto}
                      className="inline-flex items-center gap-1 px-1.5 min-h-[28px] text-[11px] font-medium text-[#6B736B] hover:text-[#991B1B] cursor-pointer"
                      title="Bỏ ảnh nền"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Bỏ</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {CURATED_BG_PHOTOS.map((photo) => {
                  const active = bgPhotoSrc === photo.src;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => onSelectCuratedBgPhoto(photo)}
                      className={`group relative h-14 rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/60"
                          : "border-[#E3E6E1] hover:border-[#A8B2A6]"
                      }`}
                      style={{ background: photo.fallbackCss }}
                    >
                      <img
                        src={photo.src}
                        alt={photo.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-2 py-1">
                        <span className="text-[10px] font-medium text-white block truncate">
                          {photo.name}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {bgPhotoSrc && (
                <div className="bg-[#F8F9F7] border border-[#E7EAE5] rounded-xl p-2.5 flex flex-col gap-2">
                  {bgPhotoLabel && (
                    <div className="text-[11px] text-[#4F574F] truncate">
                      Đang dùng: <strong className="text-[#141714]">{bgPhotoLabel}</strong>
                    </div>
                  )}
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <label htmlFor="bg-blur-slider" className="font-medium text-[#141714]">
                        Làm mờ ảnh nền
                      </label>
                      <span className="font-mono-nums text-[#4F574F]">{config.bgBlur}px</span>
                    </div>
                    <input
                      id="bg-blur-slider"
                      type="range"
                      min={0}
                      max={16}
                      step={1}
                      value={config.bgBlur}
                      onChange={(e) => onUpdateConfig({ bgBlur: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <label htmlFor="bg-overlay-slider" className="font-medium text-[#141714]">
                        Phủ tối tăng nổi logo
                      </label>
                      <span className="font-mono-nums text-[#4F574F]">
                        {Math.round(config.bgOverlay * 100)}%
                      </span>
                    </div>
                    <input
                      id="bg-overlay-slider"
                      type="range"
                      min={0}
                      max={0.8}
                      step={0.05}
                      value={config.bgOverlay}
                      onChange={(e) => onUpdateConfig({ bgOverlay: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section B: Solid & Smart Logo-Extracted Gradients */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">Phông màu & Gradient tự động</span>
              <div className="grid grid-cols-1 gap-1">
                {BACKDROPS.map((bg) => {
                  const active = !bgPhotoSrc && config.backdrop === bg.id;
                  const swatchStyle = bg.isTransparent
                    ? undefined
                    : bg.id === "brand-soft"
                    ? { background: brandSoftCss }
                    : bg.id === "brand-deep"
                    ? { background: brandDeepCss }
                    : { backgroundColor: bg.bgHex };

                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => onSelectBackdrop(bg.id)}
                      className={`flex items-center justify-between px-2.5 min-h-[36px] lg:min-h-[32px] rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#0D4F09] bg-[#0D4F09]/5"
                          : "border-[#E3E6E1] hover:border-[#BCC4BA]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-4 h-4 rounded border border-black/15 shrink-0 ${
                            bg.isTransparent ? "checkerboard-stage" : ""
                          }`}
                          style={swatchStyle}
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-medium text-[#141714]">{bg.name}</span>
                      </div>
                      {active && (
                        <span className="text-[10px] font-semibold text-[#0D4F09]">Chọn</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section C: Logo Tint & Scale */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-2">
              <span className="text-xs font-semibold text-[#141714]">Sắc độ & Tỷ lệ logo</span>
              <div className="grid grid-cols-2 gap-1.5">
                {LOGO_COLORS.map((color) => {
                  const active = config.logoColor === color.id;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => onUpdateConfig({ logoColor: color.id as LogoColorId })}
                      className={`flex items-center gap-2 px-2.5 min-h-[36px] lg:min-h-[30px] rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[#0D4F09] bg-[#0D4F09]/6 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#2C332C] hover:border-[#BCC4BA]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{
                          backgroundColor:
                            color.hex ?? `rgb(${domRgb[0]}, ${domRgb[1]}, ${domRgb[2]})`,
                        }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{color.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-0.5 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="scale-slider" className="font-medium text-[#141714]">
                    Tỷ lệ logo trong khung
                  </label>
                  <span className="font-mono-nums text-[#4F574F]">
                    {Math.round(config.scale * 100)}%
                  </span>
                </div>
                <input
                  id="scale-slider"
                  type="range"
                  min={0.5}
                  max={0.86}
                  step={0.02}
                  value={Math.min(config.scale, 0.86)}
                  onChange={(e) => onUpdateConfig({ scale: Number(e.target.value) })}
                  className="studio-slider w-full"
                />
              </div>
            </div>

            {/* Section D: Pro Background Cutout & Original Image Polish */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#141714]">
                  Cắt nền & Tinh chỉnh ảnh gốc
                </span>
                <button
                  type="button"
                  onClick={onResetImagePolish}
                  className="text-[11px] font-medium text-[#5E665E] hover:text-[#141714] cursor-pointer"
                >
                  Đặt lại
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4F574F]">Chế độ tách lớp</span>
                <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
                  {SPLIT_MODES.map((mode) => {
                    const active = config.splitMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onUpdateConfig({ splitMode: mode.id })}
                        className={`px-1.5 min-h-[32px] lg:min-h-[26px] text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? "bg-white text-[#141714] shadow-xs"
                            : "text-[#5A625A] hover:text-[#141714]"
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4F574F]">Tách nền ảnh tải lên</span>
                <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
                  {BG_REMOVAL_MODES.map((mode) => {
                    const active = config.bgRemoval === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onUpdateConfig({ bgRemoval: mode.id })}
                        className={`px-1 min-h-[32px] lg:min-h-[26px] text-[10px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? "bg-white text-[#141714] shadow-xs"
                            : "text-[#5A625A] hover:text-[#141714]"
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {config.bgRemoval !== "none" && (
                <>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <label htmlFor="bg-tol-slider" className="font-medium text-[#141714]">
                        Độ nhạy cắt nền
                      </label>
                      <span className="font-mono-nums text-[#4F574F]">{config.bgTolerance}</span>
                    </div>
                    <input
                      id="bg-tol-slider"
                      type="range"
                      min={10}
                      max={85}
                      step={1}
                      value={config.bgTolerance}
                      onChange={(e) => onUpdateConfig({ bgTolerance: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      aria-pressed={config.bgRemoveHoles}
                      onClick={() => onUpdateConfig({ bgRemoveHoles: !config.bgRemoveHoles })}
                      className={`px-2 min-h-[34px] lg:min-h-[28px] text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                        config.bgRemoveHoles
                          ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#4F574F]"
                      }`}
                    >
                      Xóa nền lọt chữ
                    </button>
                    <button
                      type="button"
                      aria-pressed={config.bgDefringe}
                      onClick={() => onUpdateConfig({ bgDefringe: !config.bgDefringe })}
                      className={`px-2 min-h-[34px] lg:min-h-[28px] text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                        config.bgDefringe
                          ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#4F574F]"
                      }`}
                    >
                      Khử viền trắng
                    </button>
                  </div>
                </>
              )}

              {/* Foreground Polish: Sharpen, Contrast, Vibrance */}
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="logo-sharpen-slider" className="font-medium text-[#141714]">
                      Làm nét hình gốc
                    </label>
                    <span className="font-mono-nums text-[#4F574F]">
                      {Math.round(config.logoSharpen * 100)}%
                    </span>
                  </div>
                  <input
                    id="logo-sharpen-slider"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.logoSharpen}
                    onChange={(e) => onUpdateConfig({ logoSharpen: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="logo-contrast-slider" className="font-medium text-[#141714]">
                      Tương phản logo
                    </label>
                    <span className="font-mono-nums text-[#4F574F]">
                      {Math.round(config.logoContrast * 100)}%
                    </span>
                  </div>
                  <input
                    id="logo-contrast-slider"
                    type="range"
                    min={0.85}
                    max={1.4}
                    step={0.05}
                    value={config.logoContrast}
                    onChange={(e) => onUpdateConfig({ logoContrast: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="logo-vibrance-slider" className="font-medium text-[#141714]">
                      Độ rực màu gốc
                    </label>
                    <span className="font-mono-nums text-[#4F574F]">
                      {Math.round(config.logoVibrance * 100)}%
                    </span>
                  </div>
                  <input
                    id="logo-vibrance-slider"
                    type="range"
                    min={0.8}
                    max={1.5}
                    step={0.05}
                    value={config.logoVibrance}
                    onChange={(e) => onUpdateConfig({ logoVibrance: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: END-CARD CTA & SCANNABLE QR CODE */}
        {activeTab === "endcard" && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="location-badge-input" className="text-xs font-medium text-[#141714]">
                  Dòng địa chỉ / chi nhánh
                </label>
                {config.locationBadge && (
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ locationBadge: "" })}
                    className="text-[11px] text-[#5E665E] hover:text-[#141714] cursor-pointer"
                  >
                    Xóa
                  </button>
                )}
              </div>
              <input
                id="location-badge-input"
                type="text"
                value={config.locationBadge}
                onChange={(e) => onUpdateConfig({ locationBadge: e.target.value })}
                placeholder="VD: Quận 1, TP.HCM · 07:00–22:00"
                className="w-full px-2.5 py-2 text-base sm:text-xs text-[#141714] bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="cta-text-input" className="text-xs font-medium text-[#141714]">
                  Hotline / Website / Kêu gọi
                </label>
                {config.ctaText && (
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ ctaText: "" })}
                    className="text-[11px] text-[#5E665E] hover:text-[#141714] cursor-pointer"
                  >
                    Xóa
                  </button>
                )}
              </div>
              <input
                id="cta-text-input"
                type="text"
                value={config.ctaText}
                onChange={(e) => onUpdateConfig({ ctaText: e.target.value })}
                placeholder="VD: Hotline 1900 6868 · roarcoffee.vn"
                className="w-full px-2.5 py-2 text-base sm:text-xs text-[#141714] bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
            </div>

            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="qr-url-input"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#141714]"
                >
                  <QrCode className="w-3.5 h-3.5 text-[#0D4F09]" />
                  <span>Liên kết tạo mã QR</span>
                </label>
                {config.qrUrl ? (
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ qrUrl: "" })}
                    className="text-[11px] text-[#5E665E] hover:text-[#141714] cursor-pointer"
                  >
                    Tắt QR
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig({
                        qrUrl: "https://roarcoffee.vn",
                        qrLabel: "Quét đặt món",
                      })
                    }
                    className="text-[11px] font-medium text-[#0D4F09] hover:underline cursor-pointer"
                  >
                    Điền mẫu
                  </button>
                )}
              </div>
              <input
                id="qr-url-input"
                type="url"
                value={config.qrUrl}
                onChange={(e) => onUpdateConfig({ qrUrl: e.target.value })}
                placeholder="https://... (menu, Fanpage hoặc Google Maps)"
                className="w-full px-2.5 py-2 text-base sm:text-xs text-[#141714] bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />

              {config.qrUrl.trim().length > 0 && (
                <div className="flex flex-col gap-1">
                  <label htmlFor="qr-label-input" className="text-[11px] font-medium text-[#4F574F]">
                    Nhãn ngắn dưới mã QR
                  </label>
                  <input
                    id="qr-label-input"
                    type="text"
                    value={config.qrLabel}
                    onChange={(e) => onUpdateConfig({ qrLabel: e.target.value })}
                    placeholder="Quét mã QR"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs text-[#141714] bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
              )}

              <p className="text-[11px] text-[#646D64] leading-relaxed">
                Khi chọn một chi nhánh ở mục <strong>Địa điểm quán</strong>, tên quán và liên kết
                Google Maps sẽ tự động tạo mã QR quét thật ngay trên góc khung hình.
              </p>
            </div>
          </div>
        )}

        {/* TAB 4: QUICK PLATFORM EXPORTS + MP4/WEBM + GIF + PNG */}
        {activeTab === "export" && (
          <div className="flex flex-col gap-3">
            {/* Quick Platform One-Click Exports */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">Xuất nhanh theo kênh</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "avatar-gif", label: "Avatar 1:1 GIF" },
                    { id: "reels-video", label: `Reels 9:16 ${videoFormat.label}` },
                    { id: "tv-video", label: `TV 16:9 ${videoFormat.label}` },
                    { id: "transparent-png", label: "Logo PNG tách nền" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={exportState.active}
                    onClick={() => onQuickExport(item.id)}
                    className="px-2 min-h-[36px] lg:min-h-[32px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#141714]">Độ phân giải ảnh động GIF</span>
              <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#F2F4F1] rounded-lg">
                <button
                  type="button"
                  onClick={() => setGifQuality("standard")}
                  className={`px-2 min-h-[34px] lg:min-h-[28px] text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    gifQuality === "standard"
                      ? "bg-white text-[#141714] shadow-xs"
                      : "text-[#5A625A] hover:text-[#141714]"
                  }`}
                >
                  560px · 20fps
                </button>
                <button
                  type="button"
                  onClick={() => setGifQuality("hd")}
                  className={`px-2 min-h-[34px] lg:min-h-[28px] text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    gifQuality === "hd"
                      ? "bg-white text-[#141714] shadow-xs"
                      : "text-[#5A625A] hover:text-[#141714]"
                  }`}
                >
                  760px · 24fps
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={exportState.active}
                onClick={() => onExportGif(gifQuality)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[44px] lg:min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {exportState.active && exportState.kind === "gif"
                    ? `Đang xuất GIF (${exportState.progress}%)`
                    : "Tải ảnh động GIF (.gif)"}
                </span>
              </button>

              <button
                type="button"
                disabled={exportState.active}
                onClick={onExportVideo}
                className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[42px] lg:min-h-[36px] text-xs font-medium text-[#141714] bg-[#F2F4F1] hover:bg-[#E7EBE6] active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all cursor-pointer"
              >
                <Film className="w-4 h-4" />
                <span>
                  {exportState.active && exportState.kind === "video"
                    ? `Đang ghi ${videoFormat.label} (${exportState.progress}%)`
                    : `Tải video ${videoFormat.label} 60fps${
                        config.soundSting !== "none" ? " + âm thanh" : ""
                      }`}
                </span>
              </button>

              <button
                type="button"
                disabled={exportState.active}
                onClick={onExportPng}
                className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[40px] lg:min-h-[36px] text-xs font-medium text-[#2C332C] border border-[#DFE3DE] hover:bg-[#F8F9F7] active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Tải khung hình hiện tại (.png)</span>
              </button>
            </div>

            {exportState.active && (
              <div className="flex flex-col gap-1">
                <div className="h-1.5 w-full bg-[#ECEEEB] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0D4F09] transition-all duration-150"
                    style={{ width: `${exportState.progress}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#5A625A]">
                  Đang kết xuất trực tiếp trên trình duyệt...
                </p>
              </div>
            )}

            {exportState.error && (
              <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                {exportState.error}
              </p>
            )}

            {exportState.lastSaved && !exportState.active && (
              <p className="text-xs text-[#0D4F09] bg-[#F0F7EF] border border-[#CFE4CD] rounded-lg px-3 py-2">
                {exportState.lastSaved}
              </p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
