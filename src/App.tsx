import { useCallback, useEffect, useRef, useState } from "react";
import { Download, MapPin, SlidersHorizontal, Sparkles } from "lucide-react";
import type {
  AuraStyle,
  BackdropId,
  MockupMode,
  MotionConfig,
  ParticleStyle,
  PresetId,
  SavedBrandPreset,
  SegmentedLogo,
} from "./types/motion";
import { loadImageElement, segmentLogoImage } from "./lib/logoSegmenter";
import {
  AURA_STYLES,
  DEFAULT_LOGO_PATH,
  DEFAULT_MOTION_CONFIG,
  MOTION_PRESETS,
  PARTICLE_STYLES,
  getBackdropMeta,
  getPresetMeta,
  type CuratedBgPhoto,
} from "./lib/motionPresets";
import {
  exportAnimatedGif,
  exportAnimatedVideo,
  exportCurrentFramePng,
} from "./lib/exporters";
import { playLiveSoundSting } from "./lib/audioSting";
import {
  deleteUserBrandPreset,
  loadSavedBrandPresets,
  saveUserBrandPreset,
} from "./lib/savedPresets";
import { MotionStage } from "./components/MotionStage";
import { PresetLibrary } from "./components/PresetLibrary";
import {
  StudioInspector,
  type InspectorTab,
  type QuickExportTarget,
} from "./components/StudioInspector";
import { MapsLocationFinder } from "./components/MapsLocationFinder";

const DEFAULT_LOGO_NAME = "ROAR COFFEE (Logo mẫu)";

type MobileSection = "presets" | "customize" | "export" | "maps";
type DesktopView = "studio" | "maps";

export default function App() {
  const [logoSrc, setLogoSrc] = useState<string>(DEFAULT_LOGO_PATH);
  const [logoName, setLogoName] = useState<string>(DEFAULT_LOGO_NAME);
  const [isCustomLogo, setIsCustomLogo] = useState(false);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [segmentedLogo, setSegmentedLogo] = useState<SegmentedLogo | null>(null);
  const [logoLoading, setLogoLoading] = useState(true);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Studio / Custom Photo Background State
  const [bgPhotoSrc, setBgPhotoSrc] = useState<string | null>(null);
  const [bgPhotoLabel, setBgPhotoLabel] = useState<string | null>(null);
  const [customBgImage, setCustomBgImage] = useState<HTMLImageElement | null>(null);

  const [config, setConfig] = useState<MotionConfig>(DEFAULT_MOTION_CONFIG);
  const [savedPresets, setSavedPresets] = useState<SavedBrandPreset[]>(() =>
    loadSavedBrandPresets()
  );
  const [mockupMode, setMockupMode] = useState<MockupMode>("none");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<InspectorTab>("motion");
  const [mobileSection, setMobileSection] = useState<MobileSection>("presets");
  const [desktopView, setDesktopView] = useState<DesktopView>("studio");
  const [isPlaying, setIsPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [progress, setProgress] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [exportState, setExportState] = useState<{
    active: boolean;
    kind: "gif" | "video" | null;
    progress: number;
    error: string | null;
    lastSaved: string | null;
  }>({
    active: false,
    kind: null,
    progress: 0,
    error: null,
    lastSaved: null,
  });

  const customUrlRef = useRef<string | null>(null);
  const customBgUrlRef = useRef<string | null>(null);

  // Step 1: Load logo HTMLImageElement whenever logoSrc changes
  useEffect(() => {
    let cancelled = false;
    setLogoLoading(true);
    setLogoError(null);

    loadImageElement(logoSrc)
      .then((img) => {
        if (cancelled) return;
        setLoadedImage(img);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadedImage(null);
        setSegmentedLogo(null);
        setLogoError(
          err instanceof Error ? err.message : "Không thể đọc tệp ảnh logo."
        );
        setLogoLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [logoSrc]);

  // Step 2: Load background photo HTMLImageElement whenever bgPhotoSrc changes
  useEffect(() => {
    if (!bgPhotoSrc) {
      setCustomBgImage(null);
      return;
    }
    let cancelled = false;
    loadImageElement(bgPhotoSrc)
      .then((img) => {
        if (!cancelled) setCustomBgImage(img);
      })
      .catch(() => {
        if (!cancelled) setCustomBgImage(null);
      });
    return () => {
      cancelled = true;
    };
  }, [bgPhotoSrc]);

  // Step 3: Re-segment & polish foreground whenever image or cutout/polish controls change (debounced for smooth sliders)
  useEffect(() => {
    if (!loadedImage) return;
    const timer = window.setTimeout(() => {
      try {
        const segmented = segmentLogoImage(loadedImage, {
          bgRemoval: config.bgRemoval,
          bgTolerance: config.bgTolerance,
          bgRemoveHoles: config.bgRemoveHoles,
          bgDefringe: config.bgDefringe,
          logoSharpen: config.logoSharpen,
          logoContrast: config.logoContrast,
          logoVibrance: config.logoVibrance,
          splitMode: config.splitMode,
        });
        setSegmentedLogo(segmented);
        setLogoError(null);
      } catch (err: unknown) {
        setLogoError(
          err instanceof Error ? err.message : "Không thể tách lớp tệp ảnh logo."
        );
      } finally {
        setLogoLoading(false);
      }
    }, 55);

    return () => window.clearTimeout(timer);
  }, [
    loadedImage,
    config.bgRemoval,
    config.bgTolerance,
    config.bgRemoveHoles,
    config.bgDefringe,
    config.logoSharpen,
    config.logoContrast,
    config.logoVibrance,
    config.splitMode,
  ]);

  useEffect(() => {
    return () => {
      if (customUrlRef.current) URL.revokeObjectURL(customUrlRef.current);
      if (customBgUrlRef.current) URL.revokeObjectURL(customBgUrlRef.current);
    };
  }, []);

  const progressRef = useRef(0);
  progressRef.current = progress;

  // Deterministic rAF animation clock
  useEffect(() => {
    if (!isPlaying || !segmentedLogo) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      const effectiveDuration = Math.max(
        0.5,
        config.durationSec / Math.max(0.25, config.speed)
      );
      const next = progressRef.current + dtSec / effectiveDuration;

      if (next >= 1) {
        if (loop) {
          const wrapped = next % 1;
          progressRef.current = wrapped;
          setProgress(wrapped);
          rafId = requestAnimationFrame(tick);
        } else {
          progressRef.current = 0.999;
          setProgress(0.999);
          setIsPlaying(false);
        }
      } else {
        progressRef.current = next;
        setProgress(next);
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, loop, config.durationSec, config.speed, segmentedLogo]);

  const triggerStingIfEnabled = useCallback(
    (sting = config.soundSting, dur = config.durationSec / Math.max(0.25, config.speed)) => {
      if (!soundEnabled || sting === "none") return;
      playLiveSoundSting(sting, dur);
    },
    [soundEnabled, config.soundSting, config.durationSec, config.speed]
  );

  const handleUploadLogo = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setLogoError("Vui lòng chọn tệp hình ảnh hợp lệ (PNG, SVG, JPG hoặc WebP).");
      return;
    }
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    customUrlRef.current = url;
    setLogoSrc(url);
    setLogoName(file.name || "Logo tải lên");
    setIsCustomLogo(true);
    setDesktopView("studio");
    setConfig((prev) => ({
      ...prev,
      logoColor: "original",
      bgRemoval: "auto",
      splitMode: "smart",
    }));
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
  }, []);

  // Support Ctrl+V / Cmd+V pasting any logo image directly from clipboard
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleUploadLogo(
              new File([file], `logo-dan-${Date.now()}.png`, { type: file.type })
            );
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleUploadLogo]);

  const handleResetDefaultLogo = useCallback(() => {
    if (customUrlRef.current) {
      URL.revokeObjectURL(customUrlRef.current);
      customUrlRef.current = null;
    }
    setLogoSrc(DEFAULT_LOGO_PATH);
    setLogoName(DEFAULT_LOGO_NAME);
    setIsCustomLogo(false);
    setConfig((prev) => ({
      ...prev,
      bgRemoval: "auto",
      splitMode: "smart",
      logoColor: getBackdropMeta(prev.backdrop).recommendedLogoColor,
    }));
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
  }, []);

  const handleUpdateConfig = useCallback(
    (patch: Partial<MotionConfig>) => {
      setConfig((prev) => {
        const next = { ...prev, ...patch };
        if (patch.soundSting && patch.soundSting !== "none" && soundEnabled) {
          playLiveSoundSting(
            patch.soundSting,
            next.durationSec / Math.max(0.25, next.speed)
          );
        }
        return next;
      });
    },
    [soundEnabled]
  );

  const handleSelectPreset = useCallback(
    (preset: PresetId) => {
      const meta = getPresetMeta(preset);
      setConfig((prev) => ({
        ...prev,
        preset,
        durationSec: meta.defaultDuration,
      }));
      progressRef.current = 0;
      setProgress(0);
      setIsPlaying(true);
      triggerStingIfEnabled(config.soundSting, meta.defaultDuration / Math.max(0.25, config.speed));
    },
    [config.soundSting, config.speed, triggerStingIfEnabled]
  );

  const handleRandomize = useCallback(() => {
    const otherPresets = MOTION_PRESETS.filter((p) => p.id !== config.preset);
    const chosenPreset =
      otherPresets[Math.floor(Math.random() * otherPresets.length)] ?? MOTION_PRESETS[0];
    const particlePool: ParticleStyle[] = PARTICLE_STYLES.map((p) => p.id);
    const auraPool: AuraStyle[] = AURA_STYLES.map((a) => a.id);

    const chosenParticle = particlePool[Math.floor(Math.random() * particlePool.length)];
    const chosenAura = auraPool[Math.floor(Math.random() * auraPool.length)];

    setConfig((prev) => ({
      ...prev,
      preset: chosenPreset.id,
      durationSec: chosenPreset.defaultDuration,
      particleStyle: chosenParticle,
      auraStyle: chosenAura,
      showSheen: Math.random() > 0.25,
      showShadow: Math.random() > 0.45,
      showChromatic: chosenPreset.id === "glitch-pulse" || Math.random() > 0.78,
    }));
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
    triggerStingIfEnabled(
      config.soundSting,
      chosenPreset.defaultDuration / Math.max(0.25, config.speed)
    );
  }, [config.preset, config.soundSting, config.speed, triggerStingIfEnabled]);

  const handleSelectBackdrop = useCallback(
    (backdropId: BackdropId) => {
      // Clear background photo when selecting a solid/gradient studio backdrop
      setBgPhotoSrc(null);
      setBgPhotoLabel(null);
      const meta = getBackdropMeta(backdropId);
      setConfig((prev) => ({
        ...prev,
        backdrop: backdropId,
        logoColor: isCustomLogo ? prev.logoColor : meta.recommendedLogoColor,
      }));
    },
    [isCustomLogo]
  );

  const handleSelectCuratedBgPhoto = useCallback(
    (photo: CuratedBgPhoto) => {
      if (customBgUrlRef.current) {
        URL.revokeObjectURL(customBgUrlRef.current);
        customBgUrlRef.current = null;
      }
      setBgPhotoSrc(photo.src);
      setBgPhotoLabel(photo.name);
      setConfig((prev) => ({
        ...prev,
        bgOverlay: photo.defaultOverlay,
        logoColor: isCustomLogo ? prev.logoColor : photo.isDark ? "ivory" : "original",
      }));
    },
    [isCustomLogo]
  );

  const handleUploadBgPhoto = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    if (customBgUrlRef.current) {
      URL.revokeObjectURL(customBgUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    customBgUrlRef.current = url;
    setBgPhotoSrc(url);
    setBgPhotoLabel(file.name || "Ảnh nền tải lên");
    setConfig((prev) => ({
      ...prev,
      bgOverlay: prev.bgOverlay < 0.15 ? 0.35 : prev.bgOverlay,
    }));
  }, []);

  const handleClearBgPhoto = useCallback(() => {
    if (customBgUrlRef.current) {
      URL.revokeObjectURL(customBgUrlRef.current);
      customBgUrlRef.current = null;
    }
    setBgPhotoSrc(null);
    setBgPhotoLabel(null);
    setCustomBgImage(null);
  }, []);

  const handleResetImagePolish = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      bgRemoval: "auto",
      bgTolerance: DEFAULT_MOTION_CONFIG.bgTolerance,
      bgRemoveHoles: DEFAULT_MOTION_CONFIG.bgRemoveHoles,
      bgDefringe: DEFAULT_MOTION_CONFIG.bgDefringe,
      logoSharpen: DEFAULT_MOTION_CONFIG.logoSharpen,
      logoContrast: DEFAULT_MOTION_CONFIG.logoContrast,
      logoVibrance: DEFAULT_MOTION_CONFIG.logoVibrance,
      splitMode: "smart",
    }));
  }, []);

  const handleSelectMockupMode = useCallback((mode: MockupMode) => {
    setMockupMode(mode);
    if (mode === "avatar") {
      setConfig((prev) => ({ ...prev, aspectRatio: "1:1" }));
    } else if (mode === "reels") {
      setConfig((prev) => ({ ...prev, aspectRatio: "9:16" }));
    } else if (mode === "tv") {
      setConfig((prev) => ({ ...prev, aspectRatio: "16:9" }));
    }
  }, []);

  const handleSaveBrandPreset = useCallback(
    (name: string) => {
      setSavedPresets((prev) => saveUserBrandPreset(name, config, prev));
    },
    [config]
  );

  const handleApplyBrandPreset = useCallback(
    (kit: SavedBrandPreset) => {
      setBgPhotoSrc(null);
      setBgPhotoLabel(null);
      setConfig((prev) => ({
        ...prev,
        ...kit.config,
        // Keep user's active store location & QR intact unless the kit explicitly sets one
        locationBadge: kit.config.locationBadge || prev.locationBadge,
        ctaText: kit.config.ctaText || prev.ctaText,
        qrUrl: kit.config.qrUrl || prev.qrUrl,
        qrLabel: kit.config.qrLabel || prev.qrLabel,
      }));
      progressRef.current = 0;
      setProgress(0);
      setIsPlaying(true);
      triggerStingIfEnabled(
        kit.config.soundSting,
        kit.config.durationSec / Math.max(0.25, kit.config.speed)
      );
    },
    [triggerStingIfEnabled]
  );

  const handleDeleteBrandPreset = useCallback((id: string) => {
    setSavedPresets((prev) => deleteUserBrandPreset(id, prev));
  }, []);

  const handleReplay = useCallback(() => {
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
    triggerStingIfEnabled();
  }, [triggerStingIfEnabled]);

  const handleScrub = useCallback((nextProgress: number) => {
    setIsPlaying(false);
    const clamped = Math.max(0, Math.min(0.999, nextProgress));
    progressRef.current = clamped;
    setProgress(clamped);
  }, []);

  const handleMobileNavSelect = useCallback((section: MobileSection) => {
    setMobileSection(section);
    if (section === "customize") {
      setActiveTab((prev) => (prev === "export" ? "motion" : prev));
    } else if (section === "export") {
      setActiveTab("export");
    }
  }, []);

  const exportPrefix = isCustomLogo ? logoName : "roar-coffee-logo";

  const runGifExport = useCallback(
    async (quality: "standard" | "hd", overrideConfig?: MotionConfig) => {
      if (!segmentedLogo || exportState.active) return;
      const activeCfg = overrideConfig ?? config;
      setDesktopView("studio");
      setActiveTab("export");
      setMobileSection("export");
      setExportState({
        active: true,
        kind: "gif",
        progress: 0,
        error: null,
        lastSaved: null,
      });

      try {
        await exportAnimatedGif(segmentedLogo, activeCfg, {
          maxSide: quality === "hd" ? 760 : 560,
          fps: quality === "hd" ? 24 : 20,
          filenamePrefix: exportPrefix,
          customBgImage,
          onProgress: (pct) => {
            setExportState((prev) => ({ ...prev, progress: pct }));
          },
        });
        setExportState({
          active: false,
          kind: null,
          progress: 100,
          error: null,
          lastSaved: "Đã tải xuống ảnh động GIF thành công.",
        });
      } catch (err: unknown) {
        setExportState({
          active: false,
          kind: null,
          progress: 0,
          error:
            err instanceof Error ? err.message : "Không thể xuất ảnh GIF lúc này.",
          lastSaved: null,
        });
      }
    },
    [segmentedLogo, config, customBgImage, exportState.active, exportPrefix]
  );

  const runVideoExport = useCallback(
    async (overrideConfig?: MotionConfig) => {
      if (!segmentedLogo || exportState.active) return;
      const activeCfg = overrideConfig ?? config;
      setDesktopView("studio");
      setActiveTab("export");
      setMobileSection("export");
      setExportState({
        active: true,
        kind: "video",
        progress: 0,
        error: null,
        lastSaved: null,
      });

      try {
        const format = await exportAnimatedVideo(segmentedLogo, activeCfg, {
          fps: 60,
          filenamePrefix: exportPrefix,
          customBgImage,
          onProgress: (pct) => {
            setExportState((prev) => ({ ...prev, progress: pct }));
          },
        });
        setExportState({
          active: false,
          kind: null,
          progress: 100,
          error: null,
          lastSaved: `Đã tải xuống video ${format.label} 60fps${
            activeCfg.soundSting !== "none" ? " kèm âm thanh" : ""
          }.`,
        });
      } catch (err: unknown) {
        setExportState({
          active: false,
          kind: null,
          progress: 0,
          error:
            err instanceof Error ? err.message : "Không thể ghi video lúc này.",
          lastSaved: null,
        });
      }
    },
    [segmentedLogo, config, customBgImage, exportState.active, exportPrefix]
  );

  const handleExportPng = useCallback(
    async (transparentOnly = false) => {
      if (!segmentedLogo) return;
      const targetCfg: MotionConfig = transparentOnly
        ? { ...config, backdrop: "transparent" }
        : config;
      await exportCurrentFramePng(segmentedLogo, targetCfg, progressRef.current, {
        filenamePrefix: transparentOnly ? `${exportPrefix}-tach-nen` : exportPrefix,
        customBgImage: transparentOnly ? null : customBgImage,
      });
      setExportState((prev) => ({
        ...prev,
        error: null,
        lastSaved: transparentOnly
          ? "Đã lưu ảnh PNG trong suốt đã tách nền."
          : "Đã lưu ảnh khung hình PNG độ phân giải cao.",
      }));
    },
    [segmentedLogo, config, customBgImage, exportPrefix]
  );

  const handleQuickExport = useCallback(
    (target: QuickExportTarget) => {
      if (target === "avatar-gif") {
        void runGifExport("standard", { ...config, aspectRatio: "1:1" });
      } else if (target === "reels-video") {
        void runVideoExport({ ...config, aspectRatio: "9:16" });
      } else if (target === "tv-video") {
        void runVideoExport({ ...config, aspectRatio: "16:9" });
      } else if (target === "transparent-png") {
        void handleExportPng(true);
      }
    },
    [config, runGifExport, runVideoExport, handleExportPng]
  );

  const handleApplyLocationBadge = useCallback((label: string, mapsUri?: string) => {
    setConfig((prev) => ({
      ...prev,
      locationBadge: label,
      qrUrl: mapsUri !== undefined ? mapsUri : prev.qrUrl,
      qrLabel: mapsUri ? "Chỉ đường Maps" : prev.qrLabel,
    }));
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
    if (label) {
      setDesktopView("studio");
      setMobileSection("presets");
    }
  }, []);

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col bg-[#F7F7F4] text-[#141714] pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0">
      {/* Compact 3-Zone Top Bar */}
      <header className="shrink-0 bg-[#F7F7F4] border-b border-[#E3E6E1]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-12 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => {
              setDesktopView("studio");
              setMobileSection("presets");
            }}
            className="font-display text-base font-bold tracking-tight text-[#0D4F09] whitespace-nowrap shrink-0 cursor-pointer"
          >
            ROAR Motion Studio
          </button>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            className="hidden lg:flex items-center gap-7 text-xs font-medium text-[#4F574F]"
            aria-label="Điều hướng chính"
          >
            <button
              type="button"
              onClick={() => {
                setDesktopView("studio");
                setActiveTab("motion");
              }}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                desktopView === "studio" && activeTab === "motion"
                  ? "text-[#0D4F09] font-semibold"
                  : "hover:text-[#141714]"
              }`}
            >
              Xưởng hoạt ảnh
            </button>
            <button
              type="button"
              onClick={() => {
                setDesktopView("studio");
                setActiveTab("style");
              }}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                desktopView === "studio" && activeTab === "style"
                  ? "text-[#0D4F09] font-semibold"
                  : "hover:text-[#141714]"
              }`}
            >
              Ảnh nền & Cắt nền
            </button>
            <button
              type="button"
              onClick={() => {
                setDesktopView("studio");
                setActiveTab("export");
              }}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                desktopView === "studio" && (activeTab === "export" || activeTab === "endcard")
                  ? "text-[#0D4F09] font-semibold"
                  : "hover:text-[#141714]"
              }`}
            >
              QR & Xuất tệp
            </button>
            <button
              type="button"
              onClick={() => setDesktopView("maps")}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                desktopView === "maps"
                  ? "text-[#0D4F09] font-semibold"
                  : "hover:text-[#141714]"
              }`}
            >
              Địa điểm quán
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={exportState.active || !segmentedLogo}
              onClick={() => void runGifExport("standard")}
              className="px-3.5 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exportState.active && exportState.kind === "gif"
                ? `Đang xuất ${exportState.progress}%`
                : "Tải ảnh GIF"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Single-Viewport Workspace */}
      <main
        id="xuong-hoat-anh"
        className="flex-1 lg:min-h-0 max-w-[1440px] w-full mx-auto px-3 sm:px-5 py-3 flex flex-col"
      >
        <div
          className={`flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid-cols-[260px_minmax(0,1fr)_316px] xl:grid-cols-[280px_minmax(0,1fr)_336px] ${
            desktopView === "maps" ? "lg:hidden" : "lg:grid"
          }`}
        >
          {/* CENTER STAGE */}
          <div
            className={`lg:order-2 lg:h-full lg:min-h-0 ${
              mobileSection === "maps" ? "hidden lg:block" : "block"
            }`}
          >
            <MotionStage
              logo={segmentedLogo}
              logoName={logoName}
              logoLoading={logoLoading}
              logoError={logoError}
              customBgImage={customBgImage}
              config={config}
              mockupMode={mockupMode}
              soundEnabled={soundEnabled}
              isPlaying={isPlaying}
              loop={loop}
              progress={progress}
              lightboxOpen={lightboxOpen}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onReplay={handleReplay}
              onToggleLoop={() => setLoop((l) => !l)}
              onToggleSound={() => setSoundEnabled((s) => !s)}
              onScrub={handleScrub}
              onSelectRatio={(aspectRatio) => {
                setMockupMode("none");
                handleUpdateConfig({ aspectRatio });
              }}
              onSelectMockupMode={handleSelectMockupMode}
              onUploadLogo={handleUploadLogo}
              onOpenLightbox={() => setLightboxOpen(true)}
              onCloseLightbox={() => setLightboxOpen(false)}
            />
          </div>

          {/* LEFT RAIL: 14 Presets Library + Saved Brand Kits */}
          <div
            className={`lg:order-1 lg:h-full lg:min-h-0 ${
              mobileSection === "presets" ? "block" : "hidden lg:block"
            }`}
          >
            <PresetLibrary
              activePreset={config.preset}
              segmentCount={segmentedLogo ? segmentedLogo.segments.length : null}
              savedPresets={savedPresets}
              onSelectPreset={handleSelectPreset}
              onRandomize={handleRandomize}
              onSaveBrandPreset={handleSaveBrandPreset}
              onApplyBrandPreset={handleApplyBrandPreset}
              onDeleteBrandPreset={handleDeleteBrandPreset}
            />
          </div>

          {/* RIGHT RAIL: 4-Tab Studio Inspector */}
          <div
            className={`lg:order-3 lg:h-full lg:min-h-0 ${
              mobileSection === "customize" || mobileSection === "export"
                ? "block"
                : "hidden lg:block"
            }`}
          >
            <StudioInspector
              activeTab={activeTab}
              onTabChange={(tab) => {
                setActiveTab(tab);
                setMobileSection(tab === "export" ? "export" : "customize");
              }}
              config={config}
              logoSrc={logoSrc}
              logoName={logoName}
              segmentedLogo={segmentedLogo}
              isCustomLogo={isCustomLogo}
              bgPhotoSrc={bgPhotoSrc}
              bgPhotoLabel={bgPhotoLabel}
              exportState={exportState}
              onUpdateConfig={handleUpdateConfig}
              onSelectBackdrop={handleSelectBackdrop}
              onSelectCuratedBgPhoto={handleSelectCuratedBgPhoto}
              onUploadBgPhoto={handleUploadBgPhoto}
              onClearBgPhoto={handleClearBgPhoto}
              onPreviewSound={() =>
                playLiveSoundSting(
                  config.soundSting,
                  config.durationSec / Math.max(0.25, config.speed)
                )
              }
              onResetImagePolish={handleResetImagePolish}
              onUploadLogo={handleUploadLogo}
              onResetDefaultLogo={handleResetDefaultLogo}
              onExportGif={(q) => void runGifExport(q)}
              onExportVideo={() => void runVideoExport()}
              onExportPng={() => void handleExportPng(false)}
              onQuickExport={handleQuickExport}
            />
          </div>
        </div>

        {/* Google Maps Grounding Store Finder */}
        <div
          className={`flex-1 lg:min-h-0 ${
            mobileSection === "maps" ? "block" : "hidden"
          } ${desktopView === "maps" ? "lg:block" : "lg:hidden"}`}
        >
          <MapsLocationFinder
            activeLocationBadge={config.locationBadge}
            onApplyLocationBadge={handleApplyLocationBadge}
          />
        </div>
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Điều hướng di động"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/94 backdrop-blur-md border-t border-[#E3E6E1] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-14 max-w-lg mx-auto">
          {(
            [
              { id: "presets", label: "Kịch bản", Icon: Sparkles },
              { id: "customize", label: "Hiệu ứng", Icon: SlidersHorizontal },
              { id: "export", label: "Xuất tệp", Icon: Download },
              { id: "maps", label: "Địa điểm", Icon: MapPin },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mobileSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleMobileNavSelect(id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                  active ? "text-[#0D4F09]" : "text-[#646D64] hover:text-[#141714]"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                <span className="text-[11px] font-medium leading-none tracking-tight">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
