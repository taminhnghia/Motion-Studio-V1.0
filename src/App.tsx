import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  Briefcase,
  Cloud,
  Download,
  Layers,
  Link2,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type {
  AuraStyle,
  BackdropId,
  MockupMode,
  MotionConfig,
  ParticleStyle,
  PresetId,
  SavedBrandPreset,
  SegmentedLogo,
  StudioSceneStyleId,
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
  exportBrandPackZip,
  exportCurrentFramePng,
} from "./lib/exporters";
import { exportClientDeliveryKitZip } from "./lib/clientDeliveryKit";
import { decodeCustomAudioFile, playLiveSoundSting } from "./lib/audioSting";
import { extractBeatEnvelope } from "./lib/audioBeatSync";
import { generateFreeStudioBackdrop } from "./lib/studioBackdropGen";
import {
  deleteUserBrandPreset,
  loadSavedBrandPresets,
  saveUserBrandPreset,
} from "./lib/savedPresets";
import {
  deleteCloudBrandProfile,
  loadLocalAgencySettings,
  loadLocalBrands,
  saveCloudAgencySettings,
  saveCloudBrandProfile,
  saveLocalAgencySettings,
  saveLocalBrands,
  subscribeCloudAgencySettings,
  subscribeCloudBrands,
  type AgencyProfileSettings,
  type BrandWorkspaceProfile,
} from "./lib/brandCloudStore";
import { signInWithGoogle, signOutUser, subscribeAuth } from "./lib/firebase";
import { loadSavedLang, saveLang, UI_COPY, type AppLang } from "./lib/i18n";
import { MotionStage } from "./components/MotionStage";
import { PresetLibrary } from "./components/PresetLibrary";
import {
  StudioInspector,
  type InspectorTab,
  type QuickExportTarget,
} from "./components/StudioInspector";
import { OfflineIndicator } from "./components/OfflineIndicator";
import {
  CommandPaletteModal,
  ToolkitCategoryBar,
  ToolkitHubDirectory,
  type CommandJumpTarget,
} from "./components/ToolkitCommandHub";
import type { ToolkitTabId } from "./lib/toolkitCatalog";
import { exportProjectSnapshotJson, parseProjectSnapshotFile } from "./lib/projectFile";
import { recordToolUsage, type IndustryKitProfile } from "./lib/industryGrowthEngine";

// Lazy-loaded workspaces & 34 toolkit studios (splits initial bundle into fast on-demand chunks)
const MapsLocationFinder = lazy(() =>
  import("./components/MapsLocationFinder").then((m) => ({ default: m.MapsLocationFinder }))
);
const CutoutBrushModal = lazy(() =>
  import("./components/CutoutBrushModal").then((m) => ({ default: m.CutoutBrushModal }))
);
const StoryboardStudio = lazy(() =>
  import("./components/StoryboardStudio").then((m) => ({ default: m.StoryboardStudio }))
);
const MockupStudio = lazy(() =>
  import("./components/MockupStudio").then((m) => ({ default: m.MockupStudio }))
);
const StickerStudio = lazy(() =>
  import("./components/StickerStudio").then((m) => ({ default: m.StickerStudio }))
);
const SocialBannerStudio = lazy(() =>
  import("./components/SocialBannerStudio").then((m) => ({ default: m.SocialBannerStudio }))
);
const WebEmbedStudio = lazy(() =>
  import("./components/WebEmbedStudio").then((m) => ({ default: m.WebEmbedStudio }))
);
const BatchWatermarkStudio = lazy(() =>
  import("./components/BatchWatermarkStudio").then((m) => ({ default: m.BatchWatermarkStudio }))
);
const PosterStandeeStudio = lazy(() =>
  import("./components/PosterStandeeStudio").then((m) => ({ default: m.PosterStandeeStudio }))
);
const BrandSheetStudio = lazy(() =>
  import("./components/BrandSheetStudio").then((m) => ({ default: m.BrandSheetStudio }))
);
const FaviconPackStudio = lazy(() =>
  import("./components/FaviconPackStudio").then((m) => ({ default: m.FaviconPackStudio }))
);
const PrintCardStudio = lazy(() =>
  import("./components/PrintCardStudio").then((m) => ({ default: m.PrintCardStudio }))
);
const BioLinkStudio = lazy(() =>
  import("./components/BioLinkStudio").then((m) => ({ default: m.BioLinkStudio }))
);
const LogoImageLabStudio = lazy(() =>
  import("./components/LogoImageLabStudio").then((m) => ({ default: m.LogoImageLabStudio }))
);
const ProductPhotoStudio = lazy(() =>
  import("./components/ProductPhotoStudio").then((m) => ({ default: m.ProductPhotoStudio }))
);
const CarouselStudio = lazy(() =>
  import("./components/CarouselStudio").then((m) => ({ default: m.CarouselStudio }))
);
const PhotoGradingCropStudio = lazy(() =>
  import("./components/PhotoGradingCropStudio").then((m) => ({
    default: m.PhotoGradingCropStudio,
  }))
);
const VietQrHubStudio = lazy(() =>
  import("./components/VietQrHubStudio").then((m) => ({ default: m.VietQrHubStudio }))
);
const VoucherFactoryStudio = lazy(() =>
  import("./components/VoucherFactoryStudio").then((m) => ({ default: m.VoucherFactoryStudio }))
);
const IdentityCampaignStudio = lazy(() =>
  import("./components/IdentityCampaignStudio").then((m) => ({
    default: m.IdentityCampaignStudio,
  }))
);
const PdfExifPosterStudio = lazy(() =>
  import("./components/PdfExifPosterStudio").then((m) => ({ default: m.PdfExifPosterStudio }))
);
const ProPhotoLabStudio = lazy(() =>
  import("./components/ProPhotoLabStudio").then((m) => ({ default: m.ProPhotoLabStudio }))
);
const ColorTransferRelightStudio = lazy(() =>
  import("./components/ColorTransferRelightStudio").then((m) => ({
    default: m.ColorTransferRelightStudio,
  }))
);
const ReelSlideshowStudio = lazy(() =>
  import("./components/ReelSlideshowStudio").then((m) => ({ default: m.ReelSlideshowStudio }))
);
const ArtPrintCollageIdStudio = lazy(() =>
  import("./components/ArtPrintCollageIdStudio").then((m) => ({
    default: m.ArtPrintCollageIdStudio,
  }))
);
const ClientReviewModal = lazy(() =>
  import("./components/ClientReviewModal").then((m) => ({ default: m.ClientReviewModal }))
);
const ClientReviewPage = lazy(() =>
  import("./components/ClientReviewPage").then((m) => ({ default: m.ClientReviewPage }))
);
const WorkspaceModal = lazy(() =>
  import("./components/WorkspaceModal").then((m) => ({ default: m.WorkspaceModal }))
);
const MenuLabelStudio = lazy(() =>
  import("./components/MenuLabelStudio").then((m) => ({ default: m.MenuLabelStudio }))
);
const ShopBatchFbStudio = lazy(() =>
  import("./components/ShopBatchFbStudio").then((m) => ({ default: m.ShopBatchFbStudio }))
);
const SocialProofDepthStudio = lazy(() =>
  import("./components/SocialProofDepthStudio").then((m) => ({
    default: m.SocialProofDepthStudio,
  }))
);
const MallLiquifyAdsStudio = lazy(() =>
  import("./components/MallLiquifyAdsStudio").then((m) => ({
    default: m.MallLiquifyAdsStudio,
  }))
);
const LiveCompareSocialStudio = lazy(() =>
  import("./components/LiveCompareSocialStudio").then((m) => ({
    default: m.LiveCompareSocialStudio,
  }))
);
const CatalogBillSealStudio = lazy(() =>
  import("./components/CatalogBillSealStudio").then((m) => ({
    default: m.CatalogBillSealStudio,
  }))
);
const PackagingMockupStudio = lazy(() =>
  import("./components/PackagingMockupStudio").then((m) => ({
    default: m.PackagingMockupStudio,
  }))
);
const CampaignAutopilotStudio = lazy(() =>
  import("./components/CampaignAutopilotStudio").then((m) => ({
    default: m.CampaignAutopilotStudio,
  }))
);
const ProCanvasComposerStudio = lazy(() =>
  import("./components/ProCanvasComposerStudio").then((m) => ({
    default: m.ProCanvasComposerStudio,
  }))
);
const AuditHeatmapGuardStudio = lazy(() =>
  import("./components/AuditHeatmapGuardStudio").then((m) => ({
    default: m.AuditHeatmapGuardStudio,
  }))
);
const BulkExcelTablesStudio = lazy(() =>
  import("./components/BulkExcelTablesStudio").then((m) => ({
    default: m.BulkExcelTablesStudio,
  }))
);
const LiveMotionRealspaceStudio = lazy(() =>
  import("./components/LiveMotionRealspaceStudio").then((m) => ({
    default: m.LiveMotionRealspaceStudio,
  }))
);
const IndustryGrowthStudio = lazy(() =>
  import("./components/IndustryGrowthStudio").then((m) => ({
    default: m.IndustryGrowthStudio,
  }))
);

function StudioChunkFallback() {
  return (
    <div className="flex-1 min-h-[320px] bg-white border border-[#E3E6E1] rounded-2xl p-6 flex flex-col items-center justify-center gap-2.5 text-center">
      <div className="w-6 h-6 rounded-full border-2 border-[#0D4F09]/25 border-t-[#0D4F09] animate-spin" />
      <p className="text-xs font-medium text-[#5E665E]">Đang mở xưởng làm việc...</p>
    </div>
  );
}

const DEFAULT_LOGO_NAME = "ROAR COFFEE (Logo mẫu)";

type MobileSection = "presets" | "customize" | "export" | "suite" | "maps";
type DesktopView = "studio" | "storyboard" | "mockup" | "toolkit" | "maps";
type ToolkitTab = ToolkitTabId;
type MobileSuiteTool = "storyboard" | "mockup" | ToolkitTab;

export default function App() {
  const [logoSrc, setLogoSrc] = useState<string>(DEFAULT_LOGO_PATH);
  const [logoName, setLogoName] = useState<string>(DEFAULT_LOGO_NAME);
  const [isCustomLogo, setIsCustomLogo] = useState(false);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [segmentedLogo, setSegmentedLogo] = useState<SegmentedLogo | null>(null);
  const [logoLoading, setLogoLoading] = useState(true);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Manual Brush Cutout Mask
  const [manualMaskCanvas, setManualMaskCanvas] = useState<HTMLCanvasElement | null>(null);
  const [brushModalOpen, setBrushModalOpen] = useState(false);

  // Studio / Custom Photo Background State
  const [bgPhotoSrc, setBgPhotoSrc] = useState<string | null>(null);
  const [bgPhotoLabel, setBgPhotoLabel] = useState<string | null>(null);
  const [customBgImage, setCustomBgImage] = useState<HTMLImageElement | null>(null);

  // Custom Uploaded Audio State (MP3/WAV/M4A)
  const [customAudioBuffer, setCustomAudioBuffer] = useState<AudioBuffer | null>(null);
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [customAudioError, setCustomAudioError] = useState<string | null>(null);

  const [config, setConfig] = useState<MotionConfig>(DEFAULT_MOTION_CONFIG);
  const [savedPresets, setSavedPresets] = useState<SavedBrandPreset[]>(() =>
    loadSavedBrandPresets()
  );
  const [mockupMode, setMockupMode] = useState<MockupMode>("none");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<InspectorTab>("motion");
  const [mobileSection, setMobileSection] = useState<MobileSection>("presets");
  const [desktopView, setDesktopView] = useState<DesktopView>("studio");
  const [toolkitTab, setToolkitTab] = useState<ToolkitTab>("color-relight");
  const [mobileSuiteTool, setMobileSuiteTool] = useState<MobileSuiteTool>("color-relight");
  const [toolkitHubOpen, setToolkitHubOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [progress, setProgress] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Commercial Workspace: Bilingual VI/EN, Firebase Auth, Multi-Brand Profiles & White-Label Agency
  const [lang, setLang] = useState<AppLang>(() => loadSavedLang());
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(() => {
    try {
      return new URLSearchParams(window.location.search).get("review");
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [brands, setBrands] = useState<BrandWorkspaceProfile[]>(() => loadLocalBrands());
  const [activeBrandId, setActiveBrandId] = useState<string | null>(null);
  const [agency, setAgency] = useState<AgencyProfileSettings>(() => loadLocalAgencySettings());

  const t = UI_COPY[lang];
  const activeBrand = useMemo(
    () => brands.find((b) => b.id === activeBrandId) ?? null,
    [brands, activeBrandId]
  );

  // Compute Beat Sync Energy Envelope whenever custom MP3/WAV or duration changes
  const beatEnvelope = useMemo(() => {
    if (!customAudioBuffer) return null;
    const dur = Math.max(0.5, config.durationSec / Math.max(0.25, config.speed));
    return extractBeatEnvelope(customAudioBuffer, dur, 64);
  }, [customAudioBuffer, config.durationSec, config.speed]);

  // Subscribe to Firebase Auth & Cloud Firestore Multi-Brand + White-Label Agency Sync
  useEffect(() => {
    const unsubAuth = subscribeAuth((nextUser) => {
      setUser(nextUser);
    });
    return () => unsubAuth();
  }, []);

  const userId = user?.uid ?? null;

  useEffect(() => {
    if (!userId) return;
    const unsubBrands = subscribeCloudBrands(
      userId,
      (cloudBrands) => setBrands(cloudBrands),
      (msg) => setAuthError(msg)
    );
    const unsubAgency = subscribeCloudAgencySettings(userId, (cloudAgency) => {
      setAgency(cloudAgency);
    });
    return () => {
      unsubBrands();
      unsubAgency();
    };
  }, [userId]);

  const handleChangeLang = useCallback((nextLang: AppLang) => {
    setLang(nextLang);
    saveLang(nextLang);
  }, []);

  // Global ⌘K / Ctrl+K shortcut to jump instantly to any of 33 studios
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  const openToolkitStudio = useCallback((id: ToolkitTabId) => {
    recordToolUsage(id);
    setDesktopView("toolkit");
    setToolkitTab(id);
    setMobileSection("suite");
    setMobileSuiteTool(id);
    setToolkitHubOpen(false);
  }, []);

  const handleApplyIndustryKit = useCallback((kit: IndustryKitProfile) => {
    setConfig((prev) => ({
      ...prev,
      ...kit.motionPatch,
    }));
  }, []);

  const handleCommandJump = useCallback(
    (target: CommandJumpTarget) => {
      if (target.kind === "view") {
        setDesktopView(target.view);
        setToolkitHubOpen(false);
        if (target.view === "studio") setMobileSection("presets");
        else if (target.view === "maps") setMobileSection("maps");
        else {
          setMobileSection("suite");
          setMobileSuiteTool(target.view);
        }
        return;
      }
      openToolkitStudio(target.tab);
    },
    [openToolkitStudio]
  );

  const handleSignInGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error
          ? "Không thể đăng nhập Google lúc này. Vui lòng thử lại."
          : "Lỗi đăng nhập."
      );
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
    } catch {
      // Ignore
    }
  }, []);

  const handleSaveCurrentAsBrand = useCallback(
    async (draft: {
      id?: string;
      brandName: string;
      tagline: string;
      address: string;
      hotline: string;
      qrUrl: string;
    }) => {
      const payload = {
        ...draft,
        config,
      };
      if (user) {
        const saved = await saveCloudBrandProfile(user.uid, payload);
        setActiveBrandId(saved.id);
      } else {
        const id =
          draft.id || `brand_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const entry: BrandWorkspaceProfile = {
          id,
          brandName: draft.brandName,
          tagline: draft.tagline,
          address: draft.address,
          hotline: draft.hotline,
          qrUrl: draft.qrUrl,
          config,
          updatedAtMs: Date.now(),
        };
        setBrands((prev) => {
          const next = [entry, ...prev.filter((b) => b.id !== id)];
          saveLocalBrands(next);
          return next;
        });
        setActiveBrandId(id);
      }
    },
    [user, config]
  );

  const handleSelectBrand = useCallback((brand: BrandWorkspaceProfile) => {
    setActiveBrandId(brand.id);
    setConfig({
      ...DEFAULT_MOTION_CONFIG,
      ...brand.config,
      locationBadge: brand.address || brand.config.locationBadge,
      ctaText: brand.hotline || brand.config.ctaText,
      qrUrl: brand.qrUrl || brand.config.qrUrl,
    });
    progressRef.current = 0;
    setProgress(0);
    setIsPlaying(true);
  }, []);

  const handleDeleteBrand = useCallback(
    async (id: string) => {
      if (activeBrandId === id) setActiveBrandId(null);
      if (user) {
        await deleteCloudBrandProfile(user.uid, id);
      } else {
        setBrands((prev) => {
          const next = prev.filter((b) => b.id !== id);
          saveLocalBrands(next);
          return next;
        });
      }
    },
    [user, activeBrandId]
  );

  const handleSaveAgency = useCallback(
    async (next: AgencyProfileSettings) => {
      setAgency(next);
      saveLocalAgencySettings(next);
      setConfig((prev) => ({
        ...prev,
        proofText: next.defaultProofText || prev.proofText,
      }));
      if (user) {
        await saveCloudAgencySettings(user.uid, next);
      }
    },
    [user]
  );

  const [exportState, setExportState] = useState<{
    active: boolean;
    kind: "gif" | "video" | "zip" | null;
    progress: number;
    stepLabel: string | null;
    error: string | null;
    lastSaved: string | null;
  }>({
    active: false,
    kind: null,
    progress: 0,
    stepLabel: null,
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

  // Step 3: Re-segment & polish foreground whenever image, cutout/polish controls, or manual brush mask change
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
          manualMaskCanvas,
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
    manualMaskCanvas,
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
    (
      sting = config.soundSting,
      dur = config.durationSec / Math.max(0.25, config.speed),
      buf = customAudioBuffer
    ) => {
      if (!soundEnabled || sting === "none") return;
      playLiveSoundSting(sting, dur, buf);
    },
    [soundEnabled, config.soundSting, config.durationSec, config.speed, customAudioBuffer]
  );

  // Global Desktop Keyboard Shortcuts (Space: Play/Pause, R: Replay, F: Fullscreen, M: Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (brushModalOpen || desktopView !== "studio") return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        progressRef.current = 0;
        setProgress(0);
        setIsPlaying(true);
        triggerStingIfEnabled();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        setLightboxOpen((open) => !open);
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        setSoundEnabled((s) => !s);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [brushModalOpen, desktopView, triggerStingIfEnabled]);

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
    setManualMaskCanvas(null);
    setLogoSrc(url);
    setLogoName(file.name || "Logo tải lên");
    setIsCustomLogo(true);
    setDesktopView("studio");
    setConfig((prev) => ({
      ...prev,
      logoColor: "original",
      logoMaterial: "flat",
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
    setManualMaskCanvas(null);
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
            next.durationSec / Math.max(0.25, next.speed),
            customAudioBuffer
          );
        }
        return next;
      });
    },
    [soundEnabled, customAudioBuffer]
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
      triggerStingIfEnabled(
        config.soundSting,
        meta.defaultDuration / Math.max(0.25, config.speed)
      );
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

  const handleGenerateStudioScene = useCallback(
    (style: StudioSceneStyleId, prompt: string) => {
      if (customBgUrlRef.current) {
        URL.revokeObjectURL(customBgUrlRef.current);
        customBgUrlRef.current = null;
      }
      const dom = segmentedLogo?.dominantRgb ?? [13, 79, 9];
      const sec = segmentedLogo?.secondaryRgb ?? [214, 168, 86];
      const generated = generateFreeStudioBackdrop(style, prompt, dom, sec, Date.now());
      if (!generated.dataUrl) return;
      setBgPhotoSrc(generated.dataUrl);
      setBgPhotoLabel(generated.label);
      setConfig((prev) => ({
        ...prev,
        bgBlur: 0,
        bgOverlay: generated.defaultOverlay,
        logoColor: isCustomLogo ? prev.logoColor : generated.isDark ? "ivory" : "original",
      }));
    },
    [segmentedLogo, isCustomLogo]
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
      bgBlur: 0,
      bgOverlay: prev.bgOverlay < 0.1 ? 0.2 : prev.bgOverlay,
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

  const handleUploadCustomAudio = useCallback(
    async (file: File) => {
      setCustomAudioError(null);
      try {
        const buffer = await decodeCustomAudioFile(file);
        setCustomAudioBuffer(buffer);
        setCustomAudioName(file.name || "Nhạc riêng");
        setConfig((prev) => ({ ...prev, soundSting: "custom", enableBeatSync: true }));
        if (soundEnabled) {
          playLiveSoundSting(
            "custom",
            config.durationSec / Math.max(0.25, config.speed),
            buffer
          );
        }
      } catch {
        setCustomAudioError("Không đọc được tệp âm thanh. Hãy dùng MP3, WAV hoặc M4A.");
      }
    },
    [soundEnabled, config.durationSec, config.speed]
  );

  const handleClearCustomAudio = useCallback(() => {
    setCustomAudioBuffer(null);
    setCustomAudioName(null);
    setCustomAudioError(null);
    setConfig((prev) => ({
      ...prev,
      soundSting: prev.soundSting === "custom" ? "whoosh-chime" : prev.soundSting,
    }));
  }, []);

  const handleResetImagePolish = useCallback(() => {
    setManualMaskCanvas(null);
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
        stepLabel: "Đang kết xuất từng khung hình GIF...",
        error: null,
        lastSaved: null,
      });

      try {
        await exportAnimatedGif(segmentedLogo, activeCfg, {
          maxSide: quality === "hd" ? 760 : 560,
          fps: quality === "hd" ? 24 : 20,
          filenamePrefix: exportPrefix,
          customBgImage,
          beatEnvelope,
          onProgress: (pct) => {
            setExportState((prev) => ({ ...prev, progress: pct }));
          },
        });
        setExportState({
          active: false,
          kind: null,
          progress: 100,
          stepLabel: null,
          error: null,
          lastSaved: "Đã tải xuống ảnh động GIF thành công.",
        });
      } catch (err: unknown) {
        setExportState({
          active: false,
          kind: null,
          progress: 0,
          stepLabel: null,
          error:
            err instanceof Error ? err.message : "Không thể xuất ảnh GIF lúc này.",
          lastSaved: null,
        });
      }
    },
    [segmentedLogo, config, customBgImage, beatEnvelope, exportState.active, exportPrefix]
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
        stepLabel: "Đang ghi video 60fps kèm âm thanh...",
        error: null,
        lastSaved: null,
      });

      try {
        const format = await exportAnimatedVideo(segmentedLogo, activeCfg, {
          fps: 60,
          filenamePrefix: exportPrefix,
          customBgImage,
          customAudioBuffer,
          beatEnvelope,
          onProgress: (pct) => {
            setExportState((prev) => ({ ...prev, progress: pct }));
          },
        });
        setExportState({
          active: false,
          kind: null,
          progress: 100,
          stepLabel: null,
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
          stepLabel: null,
          error:
            err instanceof Error ? err.message : "Không thể ghi video lúc này.",
          lastSaved: null,
        });
      }
    },
    [
      segmentedLogo,
      config,
      customBgImage,
      customAudioBuffer,
      beatEnvelope,
      exportState.active,
      exportPrefix,
    ]
  );

  const runBrandPackZipExport = useCallback(async () => {
    if (!segmentedLogo || exportState.active) return;
    setDesktopView("studio");
    setActiveTab("export");
    setMobileSection("export");
    setExportState({
      active: true,
      kind: "zip",
      progress: 0,
      stepLabel: "Đang chuẩn bị bộ nhận diện...",
      error: null,
      lastSaved: null,
    });

    try {
      await exportBrandPackZip(segmentedLogo, config, {
        filenamePrefix: exportPrefix,
        customBgImage,
        beatEnvelope,
        progress01: progressRef.current,
        onProgress: (pct, stepLabel) => {
          setExportState((prev) => ({ ...prev, progress: pct, stepLabel }));
        },
      });
      setExportState({
        active: false,
        kind: null,
        progress: 100,
        stepLabel: null,
        error: null,
        lastSaved: "Đã tải xuống trọn bộ nhận diện đa kênh (.ZIP) gồm 5 tệp.",
      });
    } catch (err: unknown) {
      setExportState({
        active: false,
        kind: null,
        progress: 0,
        stepLabel: null,
        error:
          err instanceof Error ? err.message : "Không thể nén tệp ZIP lúc này.",
        lastSaved: null,
      });
    }
  }, [segmentedLogo, config, customBgImage, beatEnvelope, exportState.active, exportPrefix]);

  const runClientDeliveryKitExport = useCallback(async () => {
    if (!segmentedLogo || exportState.active) return;
    setDesktopView("studio");
    setActiveTab("export");
    setMobileSection("export");
    setExportState({
      active: true,
      kind: "zip",
      progress: 0,
      stepLabel: "Đang tạo Gói Bàn Giao Khách Hàng White-Label...",
      error: null,
      lastSaved: null,
    });

    try {
      await exportClientDeliveryKitZip(segmentedLogo, config, {
        brandName: activeBrand?.brandName || (isCustomLogo ? logoName : "ROAR COFFEE"),
        tagline: activeBrand?.tagline || config.locationBadge,
        agency,
        customBgImage,
        beatEnvelope,
        onProgress: (pct, stepLabel) => {
          setExportState((prev) => ({ ...prev, progress: pct, stepLabel }));
        },
      });
      setExportState({
        active: false,
        kind: null,
        progress: 100,
        stepLabel: null,
        error: null,
        lastSaved:
          "Đã tải Gói Bàn Giao Khách Hàng (.ZIP) gồm Logo động, Brand Sheet, Danh thiếp, Thẻ Tích Điểm & Trang HTML White-Label.",
      });
    } catch (err: unknown) {
      setExportState({
        active: false,
        kind: null,
        progress: 0,
        stepLabel: null,
        error:
          err instanceof Error ? err.message : "Không thể tạo Gói Bàn Giao lúc này.",
        lastSaved: null,
      });
    }
  }, [
    segmentedLogo,
    config,
    activeBrand,
    isCustomLogo,
    logoName,
    agency,
    customBgImage,
    beatEnvelope,
    exportState.active,
  ]);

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

  const handleExportProjectJson = useCallback(() => {
    exportProjectSnapshotJson(config, savedPresets, exportPrefix);
    setExportState((prev) => ({
      ...prev,
      error: null,
      lastSaved: "Đã lưu tệp dự án (.roar.json) để sao lưu hoặc gửi đồng nghiệp.",
    }));
  }, [config, savedPresets, exportPrefix]);

  const handleImportProjectJson = useCallback(async (file: File) => {
    try {
      const { config: nextCfg, customPresets } = await parseProjectSnapshotFile(file);
      setConfig(nextCfg);
      if (customPresets.length > 0) {
        setSavedPresets((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const merged = [...prev];
          customPresets.forEach((cp) => {
            if (!existingIds.has(cp.id)) merged.push(cp);
          });
          return merged;
        });
      }
      progressRef.current = 0;
      setProgress(0);
      setIsPlaying(true);
      setExportState((prev) => ({
        ...prev,
        error: null,
        lastSaved: `Đã khôi phục cấu hình dự án từ "${file.name}".`,
      }));
    } catch (err: unknown) {
      setExportState((prev) => ({
        ...prev,
        lastSaved: null,
        error:
          err instanceof Error ? err.message : "Không thể mở tệp dự án JSON này.",
      }));
    }
  }, []);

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

  const handleCloseReviewPage = useCallback(() => {
    setActiveReviewId(null);
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete("review");
      window.history.replaceState({}, "", u.toString());
    } catch {
      // Ignore history errors
    }
  }, []);

  if (activeReviewId) {
    return (
      <Suspense fallback={<StudioChunkFallback />}>
        <ClientReviewPage
          reviewId={activeReviewId}
          logo={segmentedLogo}
          user={user}
          authBusy={authBusy}
          onSignInGoogle={() => void handleSignInGoogle()}
          onBackToStudio={handleCloseReviewPage}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden flex flex-col bg-[#F7F7F4] text-[#141714] pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0">
      {/* Compact 3-Zone Top Bar */}
      <header className="shrink-0 bg-[#F7F7F4] border-b border-[#E3E6E1]">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 h-12 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: White-Label Studio Avatar + Wordmark */}
          <button
            type="button"
            onClick={() => {
              setDesktopView("studio");
              setMobileSection("presets");
            }}
            className="inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-[#0D4F09] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/logo-avatar.png"
              alt="ROAR Motion Studio"
              className="w-6 h-6 rounded-md object-cover shadow-xs ring-1 ring-[#0D4F09]/15 shrink-0"
            />
            <span>{agency.studioName || "ROAR Motion Studio"}</span>
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            className="hidden lg:flex items-center gap-7 text-xs font-medium text-[#4F574F]"
            aria-label="Điều hướng chính"
          >
            {(
              [
                { id: "studio", label: t.navStudio },
                { id: "storyboard", label: t.navStoryboard },
                { id: "mockup", label: t.navMockup },
                { id: "toolkit", label: t.navToolkit },
                { id: "maps", label: t.navMaps },
              ] as const
            ).map((navItem) => {
              const active = desktopView === navItem.id;
              return (
                <button
                  key={navItem.id}
                  type="button"
                  onClick={() => {
                    setDesktopView(navItem.id);
                    if (navItem.id === "storyboard") {
                      setMobileSuiteTool("storyboard");
                      setToolkitHubOpen(false);
                    } else if (navItem.id === "mockup") {
                      setMobileSuiteTool("mockup");
                      setToolkitHubOpen(false);
                    } else if (navItem.id === "toolkit") {
                      setMobileSuiteTool(toolkitTab);
                    }
                  }}
                  className={`h-12 inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "border-[#0D4F09] text-[#0D4F09] font-semibold"
                      : "border-transparent hover:text-[#141714]"
                  }`}
                >
                  {navItem.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Search (⌘K) + Live Review + Compact Multi-Brand/Account Trigger + Primary Export CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 min-h-[34px] text-xs font-medium text-[#4F574F] bg-white hover:bg-[#EFF2EE] hover:text-[#141714] border border-[#DCE1DA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Tìm nhanh bất kỳ công cụ nào trong 34 xưởng (⌘K / Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-[#0D4F09]" />
              <kbd className="hidden xl:inline text-[10px] font-mono text-[#6E766E]">⌘K</kbd>
            </button>

            <button
              type="button"
              onClick={() => setReviewModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 min-h-[34px] text-xs font-medium text-[#2C332C] bg-white hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Tạo link duyệt mẫu online (Client Live Review) để khách hàng xem trước và phê duyệt"
            >
              <Link2 className="w-3.5 h-3.5 text-[#0D4F09]" />
              <span className="hidden sm:inline">{t.reviewBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspaceOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium text-[#2C332C] bg-white hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Quản lý Đa thương hiệu, Đăng nhập Google, White-Label, Song ngữ & Cài đặt App"
            >
              {user ? (
                <Cloud className="w-3.5 h-3.5 text-[#0D4F09]" />
              ) : (
                <Briefcase className="w-3.5 h-3.5 text-[#0D4F09]" />
              )}
              <span className="max-w-[110px] truncate">
                {activeBrand ? activeBrand.brandName : t.workspaceBtn}
              </span>
            </button>

            <button
              type="button"
              disabled={exportState.active || !segmentedLogo}
              onClick={() => void runGifExport("standard")}
              className="px-3.5 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {exportState.active && exportState.kind === "gif"
                ? `${t.exporting} ${exportState.progress}%`
                : t.exportGif}
            </button>
          </div>
        </div>
      </header>

      {/* Main Single-Viewport Workspace */}
      <main
        id="xuong-hoat-anh"
        className="flex-1 lg:min-h-0 max-w-[1440px] w-full mx-auto px-3 sm:px-5 py-3 flex flex-col"
      >
        {/* 1. PRIMARY ANIMATED LOGO STUDIO */}
        <div
          className={`flex-1 lg:min-h-0 flex-col gap-3 lg:grid-cols-[260px_minmax(0,1fr)_316px] xl:grid-cols-[280px_minmax(0,1fr)_336px] ${
            mobileSection === "maps" || mobileSection === "suite" ? "hidden" : "flex"
          } ${desktopView === "studio" ? "lg:grid" : "lg:hidden"}`}
        >
          {/* CENTER STAGE */}
          <div className="lg:order-2 lg:h-full lg:min-h-0 block">
            <MotionStage
              logo={segmentedLogo}
              logoName={logoName}
              logoLoading={logoLoading}
              logoError={logoError}
              customBgImage={customBgImage}
              beatEnvelope={beatEnvelope}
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
              onUpdateConfig={handleUpdateConfig}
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
              hasManualMask={Boolean(manualMaskCanvas)}
              bgPhotoSrc={bgPhotoSrc}
              bgPhotoLabel={bgPhotoLabel}
              customAudioName={customAudioName}
              customAudioError={customAudioError}
              beatEnvelope={beatEnvelope}
              exportState={exportState}
              onUpdateConfig={handleUpdateConfig}
              onSelectBackdrop={handleSelectBackdrop}
              onSelectCuratedBgPhoto={handleSelectCuratedBgPhoto}
              onGenerateStudioScene={handleGenerateStudioScene}
              onUploadBgPhoto={handleUploadBgPhoto}
              onClearBgPhoto={handleClearBgPhoto}
              onUploadCustomAudio={(file) => void handleUploadCustomAudio(file)}
              onClearCustomAudio={handleClearCustomAudio}
              onPreviewSound={() =>
                playLiveSoundSting(
                  config.soundSting,
                  config.durationSec / Math.max(0.25, config.speed),
                  customAudioBuffer
                )
              }
              onOpenBrushModal={() => setBrushModalOpen(true)}
              onResetImagePolish={handleResetImagePolish}
              onUploadLogo={handleUploadLogo}
              onResetDefaultLogo={handleResetDefaultLogo}
              onExportGif={(q) => void runGifExport(q)}
              onExportVideo={() => void runVideoExport()}
              onExportPng={() => void handleExportPng(false)}
              onExportZipPack={() => void runBrandPackZipExport()}
              onExportDeliveryKit={() => void runClientDeliveryKitExport()}
              onQuickExport={handleQuickExport}
              onExportProjectJson={handleExportProjectJson}
              onImportProjectJson={(file) => void handleImportProjectJson(file)}
            />
          </div>
        </div>

        {/* 2. EXTENDED CREATIVE SUITE (Storyboard · Physical Mockup · Sticker 512 · FB/YT Banner · Web Embed) */}
        {(desktopView === "storyboard" ||
          desktopView === "mockup" ||
          desktopView === "toolkit" ||
          mobileSection === "suite") && (
          <div
            className={`flex-1 lg:min-h-0 flex-col gap-2.5 ${
              mobileSection === "suite" ? "flex" : "hidden"
            } ${
              desktopView === "storyboard" ||
              desktopView === "mockup" ||
              desktopView === "toolkit"
                ? "lg:flex"
                : "lg:hidden"
            }`}
          >
            {/* Mobile Compact Suite Switcher (3 Top Tabs + Grouped Toolkit Bar when in Toolkit) */}
            <div className="lg:hidden flex flex-col gap-2 shrink-0">
              <div className="flex items-center justify-between gap-1.5 p-1 bg-white border border-[#E3E6E1] rounded-xl">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDesktopView("toolkit");
                      setMobileSuiteTool(toolkitTab);
                    }}
                    className={`px-3 min-h-[32px] text-xs font-semibold rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                      mobileSuiteTool !== "storyboard" && mobileSuiteTool !== "mockup"
                        ? "bg-[#0D4F09] text-white"
                        : "text-[#4F574F] hover:text-[#141714]"
                    }`}
                  >
                    {lang === "en" ? "Toolkit (34)" : "Kho công cụ (34)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSuiteTool("storyboard");
                      setDesktopView("storyboard");
                      setToolkitHubOpen(false);
                    }}
                    className={`px-3 min-h-[32px] text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                      mobileSuiteTool === "storyboard"
                        ? "bg-[#0D4F09] text-white font-semibold"
                        : "text-[#4F574F] hover:text-[#141714]"
                    }`}
                  >
                    Storyboard
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSuiteTool("mockup");
                      setDesktopView("mockup");
                      setToolkitHubOpen(false);
                    }}
                    className={`px-3 min-h-[32px] text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                      mobileSuiteTool === "mockup"
                        ? "bg-[#0D4F09] text-white font-semibold"
                        : "text-[#4F574F] hover:text-[#141714]"
                    }`}
                  >
                    Mockup
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(true)}
                  className="p-2 text-[#0D4F09] hover:bg-[#ECF5EB] rounded-lg cursor-pointer"
                  aria-label="Tìm nhanh công cụ"
                >
                  <Search className="w-4 h-4" />
                </button>
              </div>

              {mobileSuiteTool !== "storyboard" && mobileSuiteTool !== "mockup" && (
                <ToolkitCategoryBar
                  activeTab={toolkitTab}
                  showHubGrid={toolkitHubOpen}
                  lang={lang}
                  onSelectTool={openToolkitStudio}
                  onToggleHubGrid={() => setToolkitHubOpen((v) => !v)}
                  onOpenCommandPalette={() => setCommandPaletteOpen(true)}
                />
              )}
            </div>

            {/* Desktop Grouped 4-Category Toolkit Bar (Zero Horizontal Clutter) */}
            {desktopView === "toolkit" && (
              <div className="hidden lg:block shrink-0">
                <ToolkitCategoryBar
                  activeTab={toolkitTab}
                  showHubGrid={toolkitHubOpen}
                  lang={lang}
                  onSelectTool={openToolkitStudio}
                  onToggleHubGrid={() => setToolkitHubOpen((v) => !v)}
                  onOpenCommandPalette={() => setCommandPaletteOpen(true)}
                />
              </div>
            )}

            {/* Render Active Extended Tool */}
            <Suspense fallback={<StudioChunkFallback />}>
            {(desktopView === "storyboard" ||
              (mobileSection === "suite" && mobileSuiteTool === "storyboard")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "storyboard"
                    ? "flex"
                    : "hidden"
                } ${desktopView === "storyboard" ? "lg:flex" : "lg:hidden"}`}
              >
                <StoryboardStudio
                  logo={segmentedLogo}
                  config={config}
                  customAudioBuffer={customAudioBuffer}
                />
              </div>
            )}

            {(desktopView === "mockup" ||
              (mobileSection === "suite" && mobileSuiteTool === "mockup")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "mockup"
                    ? "flex"
                    : "hidden"
                } ${desktopView === "mockup" ? "lg:flex" : "lg:hidden"}`}
              >
                <MockupStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {/* All 33 Tools Visual Directory Hub */}
            {toolkitHubOpen &&
              (desktopView === "toolkit" ||
                (mobileSection === "suite" &&
                  mobileSuiteTool !== "storyboard" &&
                  mobileSuiteTool !== "mockup")) && (
                <div
                  className={`flex-1 lg:min-h-0 flex-col ${
                    mobileSection === "suite" &&
                    mobileSuiteTool !== "storyboard" &&
                    mobileSuiteTool !== "mockup"
                      ? "flex"
                      : "hidden"
                  } ${desktopView === "toolkit" ? "lg:flex" : "lg:hidden"}`}
                >
                  <ToolkitHubDirectory
                    activeTab={toolkitTab}
                    lang={lang}
                    onSelectTool={openToolkitStudio}
                    onApplyIndustryKit={handleApplyIndustryKit}
                  />
                </div>
              )}

            {!toolkitHubOpen && (
              <>
            {((desktopView === "toolkit" && toolkitTab === "menu-label-print") ||
              (mobileSection === "suite" && mobileSuiteTool === "menu-label-print")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "menu-label-print"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "menu-label-print"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <MenuLabelStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                  activeHotline={activeBrand?.hotline || config.ctaText}
                  activeAddress={activeBrand?.address || config.locationBadge}
                  activeQrUrl={activeBrand?.qrUrl || config.qrUrl}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "shop-batch-fb") ||
              (mobileSection === "suite" && mobileSuiteTool === "shop-batch-fb")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "shop-batch-fb"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "shop-batch-fb"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <ShopBatchFbStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "social-proof-depth") ||
              (mobileSection === "suite" && mobileSuiteTool === "social-proof-depth")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "social-proof-depth"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "social-proof-depth"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <SocialProofDepthStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "color-relight") ||
              (mobileSection === "suite" && mobileSuiteTool === "color-relight")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "color-relight"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "color-relight"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <ColorTransferRelightStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "reel-maker") ||
              (mobileSection === "suite" && mobileSuiteTool === "reel-maker")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "reel-maker"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "reel-maker"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <ReelSlideshowStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "art-collage-id") ||
              (mobileSection === "suite" && mobileSuiteTool === "art-collage-id")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "art-collage-id"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "art-collage-id"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <ArtPrintCollageIdStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "pro-photo-lab") ||
              (mobileSection === "suite" && mobileSuiteTool === "pro-photo-lab")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "pro-photo-lab"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "pro-photo-lab"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <ProPhotoLabStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "vietqr") ||
              (mobileSection === "suite" && mobileSuiteTool === "vietqr")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "vietqr"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "vietqr"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <VietQrHubStudio
                  logo={segmentedLogo}
                  config={config}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "voucher") ||
              (mobileSection === "suite" && mobileSuiteTool === "voucher")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "voucher"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "voucher"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <VoucherFactoryStudio
                  logo={segmentedLogo}
                  config={config}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "identity-campaign") ||
              (mobileSection === "suite" && mobileSuiteTool === "identity-campaign")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "identity-campaign"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "identity-campaign"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <IdentityCampaignStudio
                  logo={segmentedLogo}
                  config={config}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "pdf-poster") ||
              (mobileSection === "suite" && mobileSuiteTool === "pdf-poster")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "pdf-poster"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "pdf-poster"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <PdfExifPosterStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "product-photo") ||
              (mobileSection === "suite" && mobileSuiteTool === "product-photo")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "product-photo"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "product-photo"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <ProductPhotoStudio logo={segmentedLogo} />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "logo-lab") ||
              (mobileSection === "suite" && mobileSuiteTool === "logo-lab")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "logo-lab"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "logo-lab"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <LogoImageLabStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "carousel") ||
              (mobileSection === "suite" && mobileSuiteTool === "carousel")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "carousel"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "carousel"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <CarouselStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "photo-grading") ||
              (mobileSection === "suite" && mobileSuiteTool === "photo-grading")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "photo-grading"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "photo-grading"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <PhotoGradingCropStudio logo={segmentedLogo} />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "batch-watermark") ||
              (mobileSection === "suite" && mobileSuiteTool === "batch-watermark")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "batch-watermark"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "batch-watermark"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <BatchWatermarkStudio logo={segmentedLogo} />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "poster") ||
              (mobileSection === "suite" && mobileSuiteTool === "poster")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "poster"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "poster" ? "lg:flex" : "lg:hidden"
                }`}
              >
                <PosterStandeeStudio logo={segmentedLogo} config={config} />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "print-card") ||
              (mobileSection === "suite" && mobileSuiteTool === "print-card")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "print-card"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "print-card" ? "lg:flex" : "lg:hidden"
                }`}
              >
                <PrintCardStudio
                  logo={segmentedLogo}
                  config={config}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "bio-link") ||
              (mobileSection === "suite" && mobileSuiteTool === "bio-link")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "bio-link"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "bio-link" ? "lg:flex" : "lg:hidden"
                }`}
              >
                <BioLinkStudio
                  logo={segmentedLogo}
                  config={config}
                  activeBrandName={activeBrand?.brandName}
                  activeTagline={activeBrand?.tagline}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "brand-sheet") ||
              (mobileSection === "suite" && mobileSuiteTool === "brand-sheet")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "brand-sheet"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "brand-sheet"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <BrandSheetStudio
                  logo={segmentedLogo}
                  config={config}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "favicon") ||
              (mobileSection === "suite" && mobileSuiteTool === "favicon")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "favicon"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "favicon" ? "lg:flex" : "lg:hidden"
                }`}
              >
                <FaviconPackStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                  activeTagline={activeBrand?.tagline}
                  activeBgImage={customBgImage}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "sticker") ||
              (mobileSection === "suite" && mobileSuiteTool === "sticker")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "sticker"
                    ? "flex"
                    : "hidden"
                } ${desktopView === "toolkit" && toolkitTab === "sticker" ? "lg:flex" : "lg:hidden"}`}
              >
                <StickerStudio logo={segmentedLogo} config={config} />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "banner") ||
              (mobileSection === "suite" && mobileSuiteTool === "banner")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "banner"
                    ? "flex"
                    : "hidden"
                } ${desktopView === "toolkit" && toolkitTab === "banner" ? "lg:flex" : "lg:hidden"}`}
              >
                <SocialBannerStudio
                  logo={segmentedLogo}
                  config={config}
                  activeBgImage={customBgImage}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "embed") ||
              (mobileSection === "suite" && mobileSuiteTool === "embed")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "embed"
                    ? "flex"
                    : "hidden"
                } ${desktopView === "toolkit" && toolkitTab === "embed" ? "lg:flex" : "lg:hidden"}`}
              >
                <WebEmbedStudio logo={segmentedLogo} config={config} />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "mall-liquify-ads") ||
              (mobileSection === "suite" && mobileSuiteTool === "mall-liquify-ads")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "mall-liquify-ads"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "mall-liquify-ads"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <MallLiquifyAdsStudio />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "live-compare-social") ||
              (mobileSection === "suite" && mobileSuiteTool === "live-compare-social")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "live-compare-social"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "live-compare-social"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <LiveCompareSocialStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "catalog-bill-seal") ||
              (mobileSection === "suite" && mobileSuiteTool === "catalog-bill-seal")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "catalog-bill-seal"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "catalog-bill-seal"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <CatalogBillSealStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "packaging-mockup-3d") ||
              (mobileSection === "suite" && mobileSuiteTool === "packaging-mockup-3d")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "packaging-mockup-3d"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "packaging-mockup-3d"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <PackagingMockupStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                  activeTagline={activeBrand?.tagline}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "campaign-autopilot") ||
              (mobileSection === "suite" && mobileSuiteTool === "campaign-autopilot")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "campaign-autopilot"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "campaign-autopilot"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <CampaignAutopilotStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "pro-canvas-composer") ||
              (mobileSection === "suite" && mobileSuiteTool === "pro-canvas-composer")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "pro-canvas-composer"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "pro-canvas-composer"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <ProCanvasComposerStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "audit-heatmap-guard") ||
              (mobileSection === "suite" && mobileSuiteTool === "audit-heatmap-guard")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "audit-heatmap-guard"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "audit-heatmap-guard"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <AuditHeatmapGuardStudio activeBrandName={activeBrand?.brandName} />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "bulk-excel-tables") ||
              (mobileSection === "suite" && mobileSuiteTool === "bulk-excel-tables")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "bulk-excel-tables"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "bulk-excel-tables"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <BulkExcelTablesStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "live-motion-realspace") ||
              (mobileSection === "suite" && mobileSuiteTool === "live-motion-realspace")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "live-motion-realspace"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "live-motion-realspace"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <LiveMotionRealspaceStudio
                  logo={segmentedLogo}
                  activeBrandName={activeBrand?.brandName}
                />
              </div>
            )}

            {((desktopView === "toolkit" && toolkitTab === "industry-growth-hub") ||
              (mobileSection === "suite" && mobileSuiteTool === "industry-growth-hub")) && (
              <div
                className={`flex-1 lg:min-h-0 flex-col ${
                  mobileSection === "suite" && mobileSuiteTool === "industry-growth-hub"
                    ? "flex"
                    : "hidden"
                } ${
                  desktopView === "toolkit" && toolkitTab === "industry-growth-hub"
                    ? "lg:flex"
                    : "lg:hidden"
                }`}
              >
                <IndustryGrowthStudio
                  activeBrandName={activeBrand?.brandName}
                  activeHotline={activeBrand?.hotline || agency.agencyHotline}
                  onApplyIndustryKit={handleApplyIndustryKit}
                  onJumpToTool={openToolkitStudio}
                />
              </div>
            )}
              </>
            )}
            </Suspense>
          </div>
        )}

        {/* 3. Google Maps Grounding Store Finder (loaded on demand) */}
        {(desktopView === "maps" || mobileSection === "maps") && (
          <div
            className={`flex-1 lg:min-h-0 flex flex-col ${
              mobileSection === "maps" ? "flex" : "hidden"
            } ${desktopView === "maps" ? "lg:flex" : "lg:hidden"}`}
          >
            <Suspense fallback={<StudioChunkFallback />}>
              <MapsLocationFinder
                activeLocationBadge={config.locationBadge}
                onApplyLocationBadge={handleApplyLocationBadge}
              />
            </Suspense>
          </div>
        )}
      </main>

      {/* Manual Cutout Brush & Before/After Split Comparison Modal */}
      {brushModalOpen && (
        <Suspense fallback={null}>
          <CutoutBrushModal
            open={brushModalOpen}
            loadedImage={loadedImage}
            segmentedLogo={segmentedLogo}
            config={config}
            existingMaskCanvas={manualMaskCanvas}
            onApplyMask={(mask) => setManualMaskCanvas(mask)}
            onClose={() => setBrushModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Multi-Brand Cloud Workspace, White-Label Agency, Bilingual VI/EN & PWA Modal */}
      {workspaceOpen && (
        <Suspense fallback={null}>
          <WorkspaceModal
            open={workspaceOpen}
            onClose={() => setWorkspaceOpen(false)}
            user={user}
            authBusy={authBusy}
            authError={authError}
            onSignInGoogle={() => void handleSignInGoogle()}
            onSignOut={() => void handleSignOut()}
            brands={brands}
            activeBrandId={activeBrandId}
            onSaveCurrentAsBrand={handleSaveCurrentAsBrand}
            onSelectBrand={handleSelectBrand}
            onDeleteBrand={handleDeleteBrand}
            agency={agency}
            onSaveAgency={handleSaveAgency}
            onExportDeliveryKit={() => void runClientDeliveryKitExport()}
            lang={lang}
            onChangeLang={handleChangeLang}
            currentLocation={config.locationBadge}
            currentHotline={config.ctaText}
            currentQrUrl={config.qrUrl}
          />
        </Suspense>
      )}

      {/* Client Live Review Links Modal */}
      {reviewModalOpen && (
        <Suspense fallback={null}>
          <ClientReviewModal
            open={reviewModalOpen}
            onClose={() => setReviewModalOpen(false)}
            user={user}
            authBusy={authBusy}
            onSignInGoogle={() => void handleSignInGoogle()}
            brandName={activeBrand?.brandName || "ROAR COFFEE"}
            studioName={agency.studioName || "ROAR Motion Studio"}
            config={config}
            onOpenPreviewReviewId={(id) => {
              try {
                const u = new URL(window.location.href);
                u.searchParams.set("review", id);
                window.history.replaceState({}, "", u.toString());
              } catch {
                // Ignore history errors
              }
              setReviewModalOpen(false);
              setActiveReviewId(id);
            }}
          />
        </Suspense>
      )}

      {/* Global ⌘K Quick Command Palette */}
      <CommandPaletteModal
        open={commandPaletteOpen}
        lang={lang}
        onClose={() => setCommandPaletteOpen(false)}
        onSelect={handleCommandJump}
      />

      {/* PWA Offline Status Banner */}
      <OfflineIndicator />

      {/* Mobile Fixed Thumb-Zone Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="Điều hướng di động"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/94 backdrop-blur-md border-t border-[#E3E6E1] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-14 max-w-lg mx-auto">
          {(
            [
              { id: "presets", label: t.mobilePresets, Icon: Sparkles },
              { id: "customize", label: t.mobileCustomize, Icon: SlidersHorizontal },
              { id: "export", label: t.mobileExport, Icon: Download },
              { id: "suite", label: t.mobileSuite, Icon: Layers },
              { id: "maps", label: t.mobileMaps, Icon: MapPin },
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
