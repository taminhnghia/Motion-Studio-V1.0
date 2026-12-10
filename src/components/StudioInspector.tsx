import { useRef, useState } from "react";
import {
  Activity,
  Archive,
  Briefcase,
  Download,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Music,
  Paintbrush,
  QrCode,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Volume2,
} from "lucide-react";
import type {
  BackdropId,
  LogoColorId,
  MotionConfig,
  SegmentedLogo,
  StudioSceneStyleId,
} from "../types/motion";
import {
  AURA_STYLES,
  BACKDROPS,
  BG_REMOVAL_MODES,
  CURATED_BG_PHOTOS,
  HEADLINE_FONTS,
  HEADLINE_STYLES,
  LOGO_COLORS,
  LOGO_MATERIALS,
  LOGO_POSITIONS,
  PARTICLE_STYLES,
  SOUND_STINGS,
  SPLIT_MODES,
  STUDIO_SCENE_STYLES,
  type CuratedBgPhoto,
} from "../lib/motionPresets";
import { getSupportedVideoFormat } from "../lib/exporters";
import { VoiceoverRecorderCard } from "./VoiceoverRecorderCard";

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
  hasManualMask: boolean;
  bgPhotoSrc: string | null;
  bgPhotoLabel: string | null;
  customAudioName: string | null;
  customAudioError: string | null;
  beatEnvelope?: number[] | null;
  exportState: {
    active: boolean;
    kind: "gif" | "video" | "zip" | null;
    progress: number;
    stepLabel: string | null;
    error: string | null;
    lastSaved: string | null;
  };
  onUpdateConfig: (patch: Partial<MotionConfig>) => void;
  onSelectBackdrop: (id: BackdropId) => void;
  onSelectCuratedBgPhoto: (photo: CuratedBgPhoto) => void;
  onGenerateStudioScene: (style: StudioSceneStyleId, prompt: string) => void;
  onUploadBgPhoto: (file: File) => void;
  onClearBgPhoto: () => void;
  onUploadCustomAudio: (file: File) => void;
  onClearCustomAudio: () => void;
  onPreviewSound: () => void;
  onOpenBrushModal: () => void;
  onResetImagePolish: () => void;
  onUploadLogo: (file: File) => void;
  onResetDefaultLogo: () => void;
  onExportGif: (quality: "standard" | "hd") => void;
  onExportVideo: () => void;
  onExportPng: () => void;
  onExportZipPack: () => void;
  onExportDeliveryKit: () => void;
  onQuickExport: (target: QuickExportTarget) => void;
  onExportProjectJson: () => void;
  onImportProjectJson: (file: File) => void;
}

export function StudioInspector({
  activeTab,
  onTabChange,
  config,
  logoSrc,
  logoName,
  segmentedLogo,
  isCustomLogo,
  hasManualMask,
  bgPhotoSrc,
  bgPhotoLabel,
  customAudioName,
  customAudioError,
  beatEnvelope,
  exportState,
  onUpdateConfig,
  onSelectBackdrop,
  onSelectCuratedBgPhoto,
  onGenerateStudioScene,
  onUploadBgPhoto,
  onClearBgPhoto,
  onUploadCustomAudio,
  onClearCustomAudio,
  onPreviewSound,
  onOpenBrushModal,
  onResetImagePolish,
  onUploadLogo,
  onResetDefaultLogo,
  onExportGif,
  onExportVideo,
  onExportPng,
  onExportZipPack,
  onExportDeliveryKit,
  onQuickExport,
  onExportProjectJson,
  onImportProjectJson,
}: StudioInspectorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const projectFileInputRef = useRef<HTMLInputElement | null>(null);
  const [gifQuality, setGifQuality] = useState<"standard" | "hd">("standard");
  const [sceneStyle, setSceneStyle] = useState<StudioSceneStyleId>("sunlight");
  const [scenePrompt, setScenePrompt] = useState("");
  const videoFormat = getSupportedVideoFormat();

  const domRgb = segmentedLogo?.dominantRgb ?? [13, 79, 9];
  const secRgb = segmentedLogo?.secondaryRgb ?? [214, 168, 86];
  const brandSoftCss = `radial-gradient(circle at 40% 35%, #FFFFFF 0%, rgba(${domRgb[0]}, ${domRgb[1]}, ${domRgb[2]}, 0.18) 100%)`;
  const brandDeepCss = `radial-gradient(circle at 40% 35%, rgb(${Math.round(domRgb[0] * 0.65)}, ${Math.round(domRgb[1] * 0.65)}, ${Math.round(domRgb[2] * 0.65)}) 0%, rgb(${Math.round(secRgb[0] * 0.2)}, ${Math.round(secRgb[1] * 0.2)}, ${Math.round(secRgb[2] * 0.2)}) 100%)`;

  return (
    <aside
      id="xuat-tep"
      className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 lg:h-full lg:min-h-0"
      aria-label="Bảng tùy chỉnh hiệu ứng, ảnh nền, cắt nền, chữ động và xuất tệp"
    >
      {/* Hidden File Inputs */}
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
      <input
        ref={audioFileInputRef}
        type="file"
        accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onUploadCustomAudio(file);
          e.target.value = "";
        }}
      />
      <input
        ref={projectFileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportProjectJson(file);
          e.target.value = "";
        }}
      />

      {/* Compact Active Logo Source Bar */}
      <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#ECEEEB] shrink-0">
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
            { id: "endcard", label: "Chữ & QR" },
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
        {/* TAB 1: 3D MATERIALS, FX, CUSTOM AUDIO & MOTION TIMING */}
        {activeTab === "motion" && (
          <div className="flex flex-col gap-3">
            {/* 3D Surface Materials */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">Chất liệu bề mặt 3D</span>
              <div className="grid grid-cols-2 gap-1">
                {LOGO_MATERIALS.map((mat) => {
                  const active = config.logoMaterial === mat.id;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => onUpdateConfig({ logoMaterial: mat.id })}
                      className={`px-2 min-h-[34px] lg:min-h-[28px] text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F] hover:border-[#BCC4BA]"
                      }`}
                    >
                      {mat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Surface Finish Toggles including Mirror Reflection */}
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { key: "showSheen", label: "Quét ánh kim" },
                  { key: "showShadow", label: "Bóng nổi 3D" },
                  { key: "showReflection", label: "Phản chiếu gương" },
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
                    className={`px-2 min-h-[34px] lg:min-h-[28px] text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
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

            {/* Particle FX Style */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5">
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

            {/* Brand Sound FX + Custom MP3/WAV Upload */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#141714]">Âm thanh & Nhạc riêng</span>
                <div className="flex items-center gap-2">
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
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2C332C] hover:text-[#0D4F09] cursor-pointer"
                  >
                    <Music className="w-3 h-3" />
                    <span>Tải MP3/WAV</span>
                  </button>
                </div>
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

              {customAudioName && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#F3F8F2] border border-[#CFE4CD]">
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ soundSting: "custom" })}
                    className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                  >
                    <Music className="w-3.5 h-3.5 text-[#0D4F09] shrink-0" />
                    <span className="text-[11px] font-medium text-[#0D4F09] truncate">
                      {customAudioName}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearCustomAudio}
                    className="text-[#5E665E] hover:text-[#991B1B] shrink-0 cursor-pointer"
                    aria-label="Xóa tệp nhạc riêng"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {customAudioError && (
                <p className="text-[11px] text-[#991B1B]">{customAudioError}</p>
              )}

              {/* Free Browser Voiceover Recorder -> Auto-muxed into WebM + Beat Sync */}
              <VoiceoverRecorderCard
                onApplyVoiceoverFile={onUploadCustomAudio}
                onEnableBeatSync={() =>
                  onUpdateConfig({ enableBeatSync: true, soundSting: "custom" })
                }
              />

              {/* Audio Beat Sync Controls (100% Free Web Audio API) */}
              <div className="mt-1 rounded-xl bg-[#F8F9F7] border border-[#E7EAE5] p-2 flex flex-col gap-1.5">
                <button
                  type="button"
                  aria-pressed={config.enableBeatSync}
                  onClick={() => onUpdateConfig({ enableBeatSync: !config.enableBeatSync })}
                  className={`w-full inline-flex items-center justify-between gap-2 px-2 min-h-[30px] text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                    config.enableBeatSync
                      ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                      : "border-[#DFE3DE] bg-white text-[#2C332C]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" />
                    <span>Nhảy theo nhịp nhạc (Beat Sync)</span>
                  </span>
                  <span>{config.enableBeatSync ? "Bật" : "Tắt"}</span>
                </button>

                {config.enableBeatSync && (
                  <>
                    <div className="flex items-end gap-[2px] h-6 px-1 pt-1">
                      {(beatEnvelope && beatEnvelope.length > 0
                        ? beatEnvelope.filter((_, idx) => idx % 2 === 0)
                        : Array.from({ length: 32 }, (_, idx) =>
                            0.18 + 0.72 * Math.abs(Math.sin(idx * 0.55))
                          )
                      ).map((v, i) => (
                        <span
                          key={i}
                          className="flex-1 rounded-xs bg-[#0D4F09]/65"
                          style={{ height: `${Math.max(15, Math.round(v * 100))}%` }}
                        />
                      ))}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center justify-between text-[10px]">
                        <label htmlFor="beat-sens-slider" className="font-medium text-[#4F574F]">
                          Độ nảy theo nhịp Bass/Beat
                        </label>
                        <span className="font-mono-nums text-[#141714]">
                          {Math.round(config.beatSensitivity * 100)}%
                        </span>
                      </div>
                      <input
                        id="beat-sens-slider"
                        type="range"
                        min={0.25}
                        max={1.5}
                        step={0.05}
                        value={config.beatSensitivity}
                        onChange={(e) =>
                          onUpdateConfig({ beatSensitivity: Number(e.target.value) })
                        }
                        className="studio-slider w-full"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Motion Sliders + Outro Toggle */}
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

              <button
                type="button"
                aria-pressed={config.enableOutro}
                onClick={() => onUpdateConfig({ enableOutro: !config.enableOutro })}
                className={`mt-0.5 w-full px-2.5 min-h-[34px] lg:min-h-[28px] text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                  config.enableOutro
                    ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                    : "border-[#E3E6E1] text-[#3F473F] hover:border-[#BCC4BA]"
                }`}
              >
                Hiệu ứng đóng màn (Intro → Giữ → Outro): {config.enableOutro ? "Bật" : "Tắt"}
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: 8 INDUSTRY BACKGROUNDS, FREE STUDIO SCENE GEN, WATERMARK, CUTOUT BRUSH & POLISH */}
        {activeTab === "style" && (
          <div className="flex flex-col gap-3.5">
            {/* Section A: Background Photo Picker (8 Industries + Product Photo Upload) */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#141714]">
                  Ảnh nền & Ảnh sản phẩm
                </span>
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
                      className={`group relative h-12 rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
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
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-1.5 py-0.5">
                        <span className="text-[10px] font-medium text-white block truncate">
                          {photo.name}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* 100% Free Studio Scene Generator (Zero paid API!) */}
              <div className="bg-[#F8F9F7] border border-[#E7EAE5] rounded-xl p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#141714]">
                    Tạo nền Studio tự động (Miễn phí)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={scenePrompt}
                    onChange={(e) => setScenePrompt(e.target.value)}
                    placeholder="VD: spa sáng, cà phê gỗ, công nghệ..."
                    className="flex-1 min-w-0 px-2 py-1.5 text-base sm:text-[11px] text-[#141714] bg-white border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                  <button
                    type="button"
                    onClick={() => onGenerateStudioScene(sceneStyle, scenePrompt)}
                    className="inline-flex items-center gap-1 px-2.5 min-h-[32px] lg:min-h-[28px] text-[11px] font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Tạo</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {STUDIO_SCENE_STYLES.map((st) => {
                    const active = sceneStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setSceneStyle(st.id);
                          onGenerateStudioScene(st.id, scenePrompt);
                        }}
                        className={`px-1.5 min-h-[28px] lg:min-h-[24px] text-[10px] font-medium rounded-md border transition-colors cursor-pointer ${
                          active
                            ? "border-[#0D4F09] bg-white text-[#0D4F09]"
                            : "border-transparent bg-white/70 text-[#4F574F] hover:border-[#CFD5CE]"
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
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

            {/* Section B: Watermark Corner Position & Opacity (for Product Photos) */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#141714]">
                  Vị trí & Đóng dấu (Watermark)
                </span>
                {config.logoPosition !== "center" && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig({ logoPosition: "center", scale: 0.74, logoOpacity: 1 })
                    }
                    className="text-[11px] font-medium text-[#0D4F09] hover:underline cursor-pointer"
                  >
                    Về giữa
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {LOGO_POSITIONS.map((pos) => {
                  const active = config.logoPosition === pos.id;
                  return (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig({
                          logoPosition: pos.id,
                          scale: pos.id === "center" ? Math.max(config.scale, 0.68) : Math.min(config.scale, 0.34),
                        })
                      }
                      className={`px-1.5 min-h-[32px] lg:min-h-[26px] text-[10px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F] hover:border-[#BCC4BA]"
                      }`}
                    >
                      {pos.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="scale-slider" className="font-medium text-[#141714]">
                      Cỡ logo
                    </label>
                    <span className="font-mono-nums text-[#4F574F]">
                      {Math.round(config.scale * 100)}%
                    </span>
                  </div>
                  <input
                    id="scale-slider"
                    type="range"
                    min={0.18}
                    max={0.86}
                    step={0.02}
                    value={Math.min(config.scale, 0.86)}
                    onChange={(e) => onUpdateConfig({ scale: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="opacity-slider" className="font-medium text-[#141714]">
                      Độ rõ logo
                    </label>
                    <span className="font-mono-nums text-[#4F574F]">
                      {Math.round(config.logoOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    id="opacity-slider"
                    type="range"
                    min={0.25}
                    max={1}
                    step={0.05}
                    value={config.logoOpacity}
                    onChange={(e) => onUpdateConfig({ logoOpacity: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>
              </div>
            </div>

            {/* Section C: Solid & Smart Logo-Extracted Gradients + Logo Tint */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">
                Phông màu & Gradient tự động
              </span>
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
                      className={`flex items-center justify-between px-2.5 min-h-[34px] lg:min-h-[30px] rounded-lg border text-left transition-colors cursor-pointer ${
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

              <div className="grid grid-cols-2 gap-1.5 pt-1.5">
                {LOGO_COLORS.map((color) => {
                  const active = config.logoColor === color.id;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => onUpdateConfig({ logoColor: color.id as LogoColorId })}
                      className={`flex items-center gap-2 px-2.5 min-h-[34px] lg:min-h-[28px] rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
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
            </div>

            {/* Section D: Pro Background Cutout, Manual Brush Editor & Original Image Polish */}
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

              {/* Manual Cutout Brush & Before/After Modal Trigger */}
              <button
                type="button"
                onClick={onOpenBrushModal}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] lg:min-h-[32px] text-xs font-semibold text-[#0D4F09] bg-[#F1F7F0] hover:bg-[#E4EFE2] border border-[#C6DEC3] rounded-xl transition-colors cursor-pointer"
              >
                <Paintbrush className="w-3.5 h-3.5" />
                <span>
                  {hasManualMask
                    ? "Chỉnh cọ cắt nền (Đã tinh chỉnh)"
                    : "Cọ tẩy/khôi phục & So sánh Trước/Sau"}
                </span>
              </button>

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

        {/* TAB 3: ANIMATED PROMO HEADLINE, END-CARD CTA & SCANNABLE QR CODE */}
        {activeTab === "endcard" && (
          <div className="flex flex-col gap-3">
            {/* Animated Promo Headline */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="headline-input"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141714]"
                >
                  <Type className="w-3.5 h-3.5 text-[#0D4F09]" />
                  <span>Tiêu đề động / Khuyến mãi</span>
                </label>
                {config.headlineText ? (
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ headlineText: "" })}
                    className="text-[11px] text-[#5E665E] hover:text-[#141714] cursor-pointer"
                  >
                    Xóa
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConfig({ headlineText: "KHAI TRƯƠNG GIẢM 30%" })
                    }
                    className="text-[11px] font-medium text-[#0D4F09] hover:underline cursor-pointer"
                  >
                    Điền mẫu
                  </button>
                )}
              </div>

              <input
                id="headline-input"
                type="text"
                value={config.headlineText}
                onChange={(e) => onUpdateConfig({ headlineText: e.target.value })}
                placeholder="VD: KHAI TRƯƠNG GIẢM 30% · MENU MỚI"
                className="w-full px-2.5 py-2 text-base sm:text-xs text-[#141714] bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />

              {config.headlineText.trim().length > 0 && (
                <div className="flex flex-col gap-2 bg-[#F8F9F7] border border-[#E7EAE5] rounded-xl p-2.5">
                  <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#ECEEEB] rounded-lg">
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ headlinePosition: "top" })}
                      className={`min-h-[28px] text-[11px] font-medium rounded-md cursor-pointer ${
                        config.headlinePosition === "top"
                          ? "bg-white text-[#141714] shadow-xs"
                          : "text-[#5A625A]"
                      }`}
                    >
                      Phía trên logo
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateConfig({ headlinePosition: "bottom" })}
                      className={`min-h-[28px] text-[11px] font-medium rounded-md cursor-pointer ${
                        config.headlinePosition === "bottom"
                          ? "bg-white text-[#141714] shadow-xs"
                          : "text-[#5A625A]"
                      }`}
                    >
                      Phía dưới logo
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1">
                    {HEADLINE_STYLES.map((hs) => {
                      const active = config.headlineStyle === hs.id;
                      return (
                        <button
                          key={hs.id}
                          type="button"
                          onClick={() => onUpdateConfig({ headlineStyle: hs.id })}
                          className={`px-2 min-h-[28px] text-[10px] font-medium rounded-md border cursor-pointer ${
                            active
                              ? "border-[#0D4F09] bg-white text-[#0D4F09]"
                              : "border-transparent bg-white/70 text-[#4F574F]"
                          }`}
                        >
                          {hs.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {HEADLINE_FONTS.map((hf) => {
                      const active = config.headlineFont === hf.id;
                      return (
                        <button
                          key={hf.id}
                          type="button"
                          onClick={() => onUpdateConfig({ headlineFont: hf.id })}
                          className={`px-1.5 min-h-[26px] text-[10px] font-medium rounded-md border cursor-pointer ${
                            active
                              ? "border-[#0D4F09] bg-white text-[#0D4F09]"
                              : "border-transparent bg-white/70 text-[#4F574F]"
                          }`}
                        >
                          {hf.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <label htmlFor="headline-size-slider" className="font-medium text-[#141714]">
                        Cỡ chữ tiêu đề
                      </label>
                      <span className="font-mono-nums text-[#4F574F]">
                        {Math.round(config.headlineSize * 100)}%
                      </span>
                    </div>
                    <input
                      id="headline-size-slider"
                      type="range"
                      min={0.7}
                      max={1.4}
                      step={0.05}
                      value={config.headlineSize}
                      onChange={(e) => onUpdateConfig({ headlineSize: Number(e.target.value) })}
                      className="studio-slider w-full"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Store Address & CTA */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-2.5">
              <div className="flex flex-col gap-1">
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

              <div className="flex flex-col gap-1">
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
            </div>

            {/* Scannable QR Code */}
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
            </div>
          </div>
        )}

        {/* TAB 4: ONE-CLICK BRAND PACK ZIP + QUICK EXPORTS + MP4/GIF/PNG */}
        {activeTab === "export" && (
          <div className="flex flex-col gap-3">
            {/* One-Click Multi-Channel Brand Pack ZIP */}
            <div className="rounded-xl bg-[#F3F8F2] border border-[#CFE4CD] p-3 flex flex-col gap-2">
              <div>
                <div className="text-xs font-semibold text-[#0D4F09]">
                  Xuất trọn bộ nhận diện 1 chạm (.ZIP)
                </div>
                <p className="mt-0.5 text-[11px] text-[#3F523E] leading-snug">
                  Gồm đủ 5 tệp: Avatar 1:1 GIF, Reels 9:16, TV 16:9, Logo PNG tách nền & Ảnh HD.
                </p>
              </div>
              <button
                type="button"
                disabled={exportState.active}
                onClick={onExportZipPack}
                className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[40px] lg:min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Archive className="w-4 h-4" />
                <span>
                  {exportState.active && exportState.kind === "zip"
                    ? `Đang đóng gói ZIP (${exportState.progress}%)`
                    : "Tải trọn bộ nhận diện (.ZIP)"}
                </span>
              </button>

              <button
                type="button"
                disabled={exportState.active}
                onClick={onExportDeliveryKit}
                className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[36px] lg:min-h-[32px] text-[11px] font-semibold text-[#0D4F09] bg-white hover:bg-[#E7F2E6] border border-[#BFD9BC] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Gói Bàn Giao Khách Hàng + Trang HTML (.ZIP)</span>
              </button>
            </div>

            {/* Client Proof Watermark Mode (Before Payment) */}
            <div className="rounded-xl bg-[#FDFBF5] border border-[#E9DFC5] p-2.5 flex flex-col gap-1.5">
              <button
                type="button"
                aria-pressed={config.proofMode}
                onClick={() => onUpdateConfig({ proofMode: !config.proofMode })}
                className={`w-full inline-flex items-center justify-between gap-2 px-2 min-h-[30px] text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                  config.proofMode
                    ? "border-[#B45309] bg-[#B45309] text-white"
                    : "border-[#E3D8BA] bg-white text-[#5C4813]"
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Chế độ Duyệt mẫu (Đóng dấu bản quyền)</span>
                </span>
                <span>{config.proofMode ? "Đang bật" : "Tắt"}</span>
              </button>
              {config.proofMode && (
                <input
                  type="text"
                  value={config.proofText}
                  onChange={(e) => onUpdateConfig({ proofText: e.target.value })}
                  placeholder="BẢN XEM TRƯỚC · CHƯA THANH TOÁN"
                  className="w-full px-2 py-1.5 text-base sm:text-[11px] text-[#141714] bg-white border border-[#E3D8BA] rounded-lg focus:outline-none focus:border-[#B45309]"
                />
              )}
            </div>

            {/* Quick Platform One-Click Exports */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">Xuất nhanh từng kênh</span>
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
                    className="px-2 min-h-[36px] lg:min-h-[30px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[42px] lg:min-h-[36px] text-xs font-semibold text-white bg-[#141714] hover:bg-[#282D28] active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all cursor-pointer"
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 min-h-[40px] lg:min-h-[36px] text-xs font-medium text-[#141714] bg-[#F2F4F1] hover:bg-[#E7EBE6] active:scale-[0.99] disabled:opacity-60 rounded-xl transition-all cursor-pointer"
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
                  {exportState.stepLabel || "Đang kết xuất trực tiếp trên trình duyệt..."}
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

            {/* Portable Project Snapshot (.roar.json) */}
            <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">
                Sao lưu & Chia sẻ dự án (.JSON)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onExportProjectJson}
                  className="inline-flex items-center justify-center gap-1.5 px-2 min-h-[34px] lg:min-h-[30px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] rounded-lg cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[#0D4F09]" />
                  <span>Lưu dự án</span>
                </button>
                <button
                  type="button"
                  onClick={() => projectFileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-2 min-h-[34px] lg:min-h-[30px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] rounded-lg cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#0D4F09]" />
                  <span>Mở dự án</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
