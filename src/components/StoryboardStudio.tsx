import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  Film,
  ImagePlus,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AspectRatioId, MotionConfig, SegmentedLogo } from "../types/motion";
import { ASPECT_RATIOS, CURATED_BG_PHOTOS, getAspectRatioMeta } from "../lib/motionPresets";
import { loadImageElement } from "../lib/logoSegmenter";
import { getSupportedVideoFormat } from "../lib/exporters";
import {
  exportStoryboardGif,
  exportStoryboardVideo,
  getTotalStoryboardDuration,
  renderStoryboardFrame,
  type StoryboardKenBurnsId,
  type StoryboardLogoPlacementId,
  type StoryboardProject,
  type StoryboardScene,
  type StoryboardTransitionId,
} from "../lib/storyboardEngine";

interface StoryboardStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
  customAudioBuffer: AudioBuffer | null;
}

const DEFAULT_SCENES: StoryboardScene[] = [
  {
    id: "scene-1",
    title: "Cảnh 1 · Giới thiệu thương hiệu",
    bgType: "logo-card",
    caption: "KHỞI ĐẦU NĂNG LƯỢNG",
    subCaption: "Hương vị nguyên bản mỗi ngày",
    durationSec: 3.0,
    kenBurns: "none",
    logoPlacement: "center-hero",
    overlayOpacity: 0.25,
  },
  {
    id: "scene-2",
    title: "Cảnh 2 · Không gian quán",
    bgType: "photo",
    photoSrc: CURATED_BG_PHOTOS[0].src,
    photoLabel: CURATED_BG_PHOTOS[0].name,
    caption: "KHÔNG GIAN THƯ GIÃN",
    subCaption: "Góc làm việc & gặp gỡ đầy cảm hứng",
    durationSec: 3.2,
    kenBurns: "zoom-in",
    logoPlacement: "watermark-tr",
    overlayOpacity: 0.38,
  },
  {
    id: "scene-3",
    title: "Cảnh 3 · Sản phẩm nổi bật",
    bgType: "photo",
    photoSrc: CURATED_BG_PHOTOS[1].src,
    photoLabel: CURATED_BG_PHOTOS[1].name,
    caption: "RANG XAY THỦ CÔNG",
    subCaption: "Ưu đãi 20% khi đặt trước hôm nay",
    durationSec: 3.2,
    kenBurns: "pan-right",
    logoPlacement: "watermark-br",
    overlayOpacity: 0.42,
  },
];

const TRANSITIONS: Array<{ id: StoryboardTransitionId; label: string }> = [
  { id: "crossfade", label: "Mờ dần" },
  { id: "slide-left", label: "Trượt ngang" },
  { id: "zoom-cut", label: "Thu phóng" },
];

const KEN_BURNS_OPTIONS: Array<{ id: StoryboardKenBurnsId; label: string }> = [
  { id: "zoom-in", label: "Phóng gần" },
  { id: "zoom-out", label: "Lùi rộng" },
  { id: "pan-right", label: "Lia máy" },
  { id: "none", label: "Tĩnh" },
];

const LOGO_PLACEMENTS: Array<{ id: StoryboardLogoPlacementId; label: string }> = [
  { id: "watermark-tr", label: "Góc trên phải" },
  { id: "watermark-br", label: "Góc dưới phải" },
  { id: "watermark-tl", label: "Góc trên trái" },
  { id: "center-hero", label: "Logo trung tâm" },
  { id: "none", label: "Ẩn logo" },
];

export function StoryboardStudio({
  logo,
  config,
  customAudioBuffer,
}: StoryboardStudioProps) {
  const [project, setProject] = useState<StoryboardProject>({
    scenes: DEFAULT_SCENES,
    aspectRatio: "9:16",
    transition: "crossfade",
    transitionSec: 0.55,
    logoScale: 0.26,
  });
  const [selectedSceneId, setSelectedSceneId] = useState<string>(DEFAULT_SCENES[0].id);
  const [isPlaying, setIsPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [timeSec, setTimeSec] = useState(0);
  const [imgTick, setImgTick] = useState(0);
  const [exportState, setExportState] = useState<{
    active: boolean;
    kind: "video" | "gif" | null;
    progress: number;
    message: string | null;
    error: string | null;
  }>({ active: false, kind: null, progress: 0, message: null, error: null });

  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replacePhotoRef = useRef<HTMLInputElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const objectUrlsRef = useRef<string[]>([]);
  const timeRef = useRef(0);
  timeRef.current = timeSec;

  const [boxSize, setBoxSize] = useState({ w: 420, h: 360 });
  const totalDuration = useMemo(() => getTotalStoryboardDuration(project), [project]);
  const videoFormat = getSupportedVideoFormat();

  const selectedScene =
    project.scenes.find((s) => s.id === selectedSceneId) ?? project.scenes[0] ?? null;

  // Cleanup uploaded object URLs on unmount
  useEffect(() => {
    return () => {
      objectUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Preload all referenced scene photos into cache
  useEffect(() => {
    let cancelled = false;
    const urls = new Set<string>();
    project.scenes.forEach((s) => {
      if (s.bgType === "photo" && s.photoSrc) urls.add(s.photoSrc);
    });
    urls.forEach((src) => {
      if (!imageCacheRef.current.has(src)) {
        loadImageElement(src)
          .then((img) => {
            if (cancelled) return;
            imageCacheRef.current.set(src, img);
            setImgTick((n) => n + 1);
          })
          .catch(() => {});
      }
    });
    return () => {
      cancelled = true;
    };
  }, [project.scenes]);

  // Measure preview stage box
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

  // Playback clock
  useEffect(() => {
    if (!isPlaying || !logo || project.scenes.length === 0) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const next = timeRef.current + dt;
      if (next >= totalDuration) {
        if (loop) {
          timeRef.current = next % totalDuration;
          setTimeSec(timeRef.current);
          rafId = requestAnimationFrame(tick);
        } else {
          timeRef.current = totalDuration - 0.001;
          setTimeSec(timeRef.current);
          setIsPlaying(false);
        }
      } else {
        timeRef.current = next;
        setTimeSec(next);
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, loop, totalDuration, logo, project.scenes.length]);

  const ratioMeta = getAspectRatioMeta(project.aspectRatio);
  const fitted = useMemo(() => {
    const scale = Math.min(
      Math.max(80, boxSize.w) / ratioMeta.width,
      Math.max(80, boxSize.h) / ratioMeta.height
    );
    return {
      width: Math.max(80, Math.floor(ratioMeta.width * scale)),
      height: Math.max(80, Math.floor(ratioMeta.height * scale)),
    };
  }, [boxSize, ratioMeta]);

  // Draw live storyboard canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !logo) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const maxSide = 760;
    const scale = Math.min(1, maxSide / Math.max(ratioMeta.width, ratioMeta.height));
    const targetW = Math.round(ratioMeta.width * scale * dpr);
    const targetH = Math.round(ratioMeta.height * scale * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderStoryboardFrame(
      ctx,
      targetW,
      targetH,
      timeSec,
      project,
      logo,
      config,
      imageCacheRef.current
    );
  }, [logo, timeSec, project, config, ratioMeta, imgTick]);

  const updateScene = (id: string, patch: Partial<StoryboardScene>) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const addLogoScene = () => {
    const num = project.scenes.length + 1;
    const newScene: StoryboardScene = {
      id: `scene-${Date.now()}`,
      title: `Cảnh ${num} · Khung Logo`,
      bgType: "logo-card",
      caption: "HẸN GẶP LẠI BẠN",
      subCaption: config.locationBadge || "Đặt hàng ngay hôm nay",
      durationSec: 3.0,
      kenBurns: "none",
      logoPlacement: "center-hero",
      overlayOpacity: 0.2,
    };
    setProject((prev) => ({ ...prev, scenes: [...prev.scenes, newScene] }));
    setSelectedSceneId(newScene.id);
  };

  const addUploadedPhotoScenes = (files: FileList) => {
    const added: StoryboardScene[] = [];
    Array.from(files).forEach((file, idx) => {
      if (!file.type.startsWith("image/")) return;
      const url = URL.createObjectURL(file);
      objectUrlsRef.current.push(url);
      added.push({
        id: `scene-${Date.now()}-${idx}`,
        title: `Cảnh ${project.scenes.length + added.length + 1} · Ảnh tải lên`,
        bgType: "photo",
        photoSrc: url,
        photoLabel: file.name,
        caption: "",
        subCaption: "",
        durationSec: 3.0,
        kenBurns: added.length % 2 === 0 ? "zoom-in" : "pan-right",
        logoPlacement: "watermark-br",
        overlayOpacity: 0.34,
      });
    });
    if (added.length > 0) {
      setProject((prev) => ({ ...prev, scenes: [...prev.scenes, ...added] }));
      setSelectedSceneId(added[0].id);
    }
  };

  const moveScene = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= project.scenes.length) return;
    setProject((prev) => {
      const copy = [...prev.scenes];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, scenes: copy };
    });
  };

  const deleteScene = (id: string) => {
    if (project.scenes.length <= 1) return;
    setProject((prev) => {
      const next = prev.scenes.filter((s) => s.id !== id);
      if (selectedSceneId === id && next[0]) setSelectedSceneId(next[0].id);
      return { ...prev, scenes: next };
    });
  };

  const handleExportVideo = async () => {
    if (!logo || exportState.active) return;
    setExportState({
      active: true,
      kind: "video",
      progress: 0,
      message: null,
      error: null,
    });
    try {
      const fmt = await exportStoryboardVideo(project, logo, config, imageCacheRef.current, {
        customAudioBuffer,
        onProgress: (pct) => setExportState((prev) => ({ ...prev, progress: pct })),
      });
      setExportState({
        active: false,
        kind: null,
        progress: 100,
        message: `Đã xuất video Storyboard ${fmt.label} (${totalDuration.toFixed(1)}s).`,
        error: null,
      });
    } catch (err: unknown) {
      setExportState({
        active: false,
        kind: null,
        progress: 0,
        message: null,
        error: err instanceof Error ? err.message : "Không thể xuất video Storyboard.",
      });
    }
  };

  const handleExportGif = async () => {
    if (!logo || exportState.active) return;
    setExportState({
      active: true,
      kind: "gif",
      progress: 0,
      message: null,
      error: null,
    });
    try {
      await exportStoryboardGif(project, logo, config, imageCacheRef.current, {
        onProgress: (pct) => setExportState((prev) => ({ ...prev, progress: pct })),
      });
      setExportState({
        active: false,
        kind: null,
        progress: 100,
        message: "Đã tải xuống ảnh động GIF Storyboard.",
        error: null,
      });
    } catch (err: unknown) {
      setExportState({
        active: false,
        kind: null,
        progress: 0,
        message: null,
        error: err instanceof Error ? err.message : "Không thể xuất GIF Storyboard.",
      });
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[270px_minmax(0,1fr)_316px] xl:grid-cols-[290px_minmax(0,1fr)_336px]">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            addUploadedPhotoScenes(e.target.files);
          }
          e.target.value = "";
        }}
      />
      <input
        ref={replacePhotoRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && selectedScene) {
            const url = URL.createObjectURL(file);
            objectUrlsRef.current.push(url);
            updateScene(selectedScene.id, {
              bgType: "photo",
              photoSrc: url,
              photoLabel: file.name,
            });
          }
          e.target.value = "";
        }}
      />

      {/* LEFT RAIL: Scene Timeline List */}
      <aside className="order-2 lg:order-1 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-2.5 lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2 className="text-xs font-semibold text-[#141714]">Chuỗi Storyboard</h2>
            <p className="text-[11px] text-[#5E665E] font-mono-nums">
              {project.scenes.length} cảnh · {totalDuration.toFixed(1)}s
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2 min-h-[30px] text-[11px] font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer whitespace-nowrap"
              title="Thêm một hoặc nhiều ảnh sản phẩm"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Thêm ảnh</span>
            </button>
            <button
              type="button"
              onClick={addLogoScene}
              className="inline-flex items-center justify-center w-8 h-8 text-[#0D4F09] bg-[#F1F7F0] hover:bg-[#E4EFE2] rounded-lg cursor-pointer"
              title="Thêm cảnh Intro/Outro Logo"
              aria-label="Thêm cảnh Logo"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5">
          {project.scenes.map((scene, index) => {
            const active = selectedScene?.id === scene.id;
            return (
              <div
                key={scene.id}
                onClick={() => setSelectedSceneId(scene.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setSelectedSceneId(scene.id);
                }}
                className={`p-2 rounded-xl border transition-colors cursor-pointer flex items-center gap-2 ${
                  active
                    ? "border-[#0D4F09] bg-[#F3F8F2]"
                    : "border-[#E6E9E4] bg-white hover:border-[#C2CBC0]"
                }`}
              >
                <div className="w-11 h-11 rounded-lg overflow-hidden border border-black/10 bg-[#141714] shrink-0 flex items-center justify-center">
                  {scene.bgType === "photo" && scene.photoSrc ? (
                    <img
                      src={scene.photoSrc}
                      alt={scene.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#D6A856]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold text-[#141714] truncate">
                    {index + 1}. {scene.caption || (scene.bgType === "logo-card" ? "Khung Logo động" : "Ảnh sản phẩm")}
                  </div>
                  <div className="text-[10px] text-[#5E665E] font-mono-nums">
                    {scene.durationSec.toFixed(1)}s ·{" "}
                    {scene.bgType === "logo-card" ? "Logo Intro" : "Ảnh + Watermark"}
                  </div>
                </div>

                <div className="flex flex-col gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveScene(index, -1)}
                      className="p-1 text-[#5A625A] hover:text-[#141714] disabled:opacity-30 cursor-pointer"
                      aria-label="Chuyển lên"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={index === project.scenes.length - 1}
                      onClick={() => moveScene(index, 1)}
                      className="p-1 text-[#5A625A] hover:text-[#141714] disabled:opacity-30 cursor-pointer"
                      aria-label="Chuyển xuống"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                  {project.scenes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteScene(scene.id)}
                      className="p-1 text-[#6B736B] hover:text-[#991B1B] self-end cursor-pointer"
                      aria-label="Xóa cảnh"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      {/* CENTER STAGE: Live Storyboard Canvas Player */}
      <section className="order-1 lg:order-2 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
            {ASPECT_RATIOS.map((ar) => {
              const active = project.aspectRatio === ar.id;
              return (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() =>
                    setProject((prev) => ({ ...prev, aspectRatio: ar.id as AspectRatioId }))
                  }
                  className={`px-2.5 min-h-[30px] text-xs font-medium rounded-md cursor-pointer ${
                    active ? "bg-white text-[#141714] shadow-xs" : "text-[#5A625A]"
                  }`}
                >
                  {ar.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 p-0.5 bg-[#F2F4F1] rounded-lg">
            {TRANSITIONS.map((tr) => {
              const active = project.transition === tr.id;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => setProject((prev) => ({ ...prev, transition: tr.id }))}
                  className={`px-2 min-h-[28px] text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                    active ? "bg-white text-[#0D4F09] shadow-xs" : "text-[#5A625A]"
                  }`}
                >
                  {tr.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={stageBoxRef}
          className="w-full h-[36dvh] min-h-[220px] max-h-[300px] lg:h-auto lg:max-h-none lg:flex-1 lg:min-h-0 my-2.5 flex items-center justify-center"
        >
          <div
            className="rounded-xl overflow-hidden border border-[#E3E6E1] bg-[#141714]"
            style={{ width: `${fitted.width}px`, height: `${fitted.height}px` }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block"
              aria-label="Xem trước video Storyboard nhiều cảnh"
            />
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#0D4F09] text-white hover:bg-[#083805] cursor-pointer shrink-0"
            aria-label={isPlaying ? "Tạm dừng" : "Phát"}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              timeRef.current = 0;
              setTimeSec(0);
              setIsPlaying(true);
            }}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#DFE3DE] text-[#2C332C] hover:bg-[#F4F6F3] cursor-pointer shrink-0"
            aria-label="Phát lại"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setLoop((l) => !l)}
            className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border cursor-pointer shrink-0 ${
              loop
                ? "border-[#0D4F09]/35 bg-[#0D4F09]/8 text-[#0D4F09]"
                : "border-[#DFE3DE] text-[#6B736B]"
            }`}
            aria-label="Lặp lại"
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(10, Math.round(totalDuration * 100))}
            value={Math.round(timeSec * 100)}
            onChange={(e) => {
              setIsPlaying(false);
              const next = Number(e.target.value) / 100;
              timeRef.current = next;
              setTimeSec(next);
            }}
            className="studio-slider flex-1 min-w-0"
            aria-label="Thanh thời gian Storyboard"
          />
          <span className="font-mono-nums text-[11px] text-[#4F574F] whitespace-nowrap shrink-0">
            {timeSec.toFixed(1)}s / {totalDuration.toFixed(1)}s
          </span>
        </div>
      </section>

      {/* RIGHT INSPECTOR: Active Scene Editor & Storyboard Export */}
      <aside className="order-3 bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          {selectedScene && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#141714]">Chỉnh sửa cảnh đang chọn</span>
                <div className="inline-flex gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
                  <button
                    type="button"
                    onClick={() => updateScene(selectedScene.id, { bgType: "logo-card" })}
                    className={`px-2 min-h-[26px] text-[10px] font-medium rounded-md cursor-pointer ${
                      selectedScene.bgType === "logo-card"
                        ? "bg-white text-[#0D4F09]"
                        : "text-[#5A625A]"
                    }`}
                  >
                    Cảnh Logo
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateScene(selectedScene.id, {
                        bgType: "photo",
                        photoSrc: selectedScene.photoSrc || CURATED_BG_PHOTOS[0].src,
                      })
                    }
                    className={`px-2 min-h-[26px] text-[10px] font-medium rounded-md cursor-pointer ${
                      selectedScene.bgType === "photo"
                        ? "bg-white text-[#0D4F09]"
                        : "text-[#5A625A]"
                    }`}
                  >
                    Ảnh sản phẩm
                  </button>
                </div>
              </div>

              {selectedScene.bgType === "photo" && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#4F574F]">Chọn ảnh cho cảnh</span>
                    <button
                      type="button"
                      onClick={() => replacePhotoRef.current?.click()}
                      className="text-[11px] font-semibold text-[#0D4F09] hover:underline cursor-pointer"
                    >
                      Tải ảnh riêng
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {CURATED_BG_PHOTOS.slice(0, 8).map((p) => {
                      const active = selectedScene.photoSrc === p.src;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            updateScene(selectedScene.id, {
                              bgType: "photo",
                              photoSrc: p.src,
                              photoLabel: p.name,
                            })
                          }
                          className={`h-10 rounded-md overflow-hidden border cursor-pointer ${
                            active ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/50" : "border-[#E3E6E1]"
                          }`}
                          title={p.name}
                        >
                          <img
                            src={p.src}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium text-[#141714]">Tiêu đề cảnh</label>
                <input
                  type="text"
                  value={selectedScene.caption}
                  onChange={(e) => updateScene(selectedScene.id, { caption: e.target.value })}
                  placeholder="VD: MÓN MỚI MÙA HÈ"
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
                <input
                  type="text"
                  value={selectedScene.subCaption}
                  onChange={(e) => updateScene(selectedScene.id, { subCaption: e.target.value })}
                  placeholder="Mô tả ngắn dưới tiêu đề..."
                  className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              </div>

              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Thời lượng cảnh</span>
                  <span className="font-mono-nums text-[#4F574F]">
                    {selectedScene.durationSec.toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={1.8}
                  max={6.0}
                  step={0.2}
                  value={selectedScene.durationSec}
                  onChange={(e) =>
                    updateScene(selectedScene.id, { durationSec: Number(e.target.value) })
                  }
                  className="studio-slider w-full"
                />
              </div>

              {selectedScene.bgType === "photo" && (
                <>
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#141714]">
                      Chuyển động máy quay (Ken Burns)
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      {KEN_BURNS_OPTIONS.map((kb) => (
                        <button
                          key={kb.id}
                          type="button"
                          onClick={() => updateScene(selectedScene.id, { kenBurns: kb.id })}
                          className={`px-2 min-h-[28px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                            selectedScene.kenBurns === kb.id
                              ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                              : "border-[#E3E6E1] text-[#3F473F]"
                          }`}
                        >
                          {kb.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#141714]">
                      Đóng dấu Logo chuyển động
                    </span>
                    <div className="grid grid-cols-2 gap-1">
                      {LOGO_PLACEMENTS.map((lp) => (
                        <button
                          key={lp.id}
                          type="button"
                          onClick={() => updateScene(selectedScene.id, { logoPlacement: lp.id })}
                          className={`px-2 min-h-[28px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                            selectedScene.logoPlacement === lp.id
                              ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                              : "border-[#E3E6E1] text-[#3F473F]"
                          }`}
                        >
                          {lp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-[#141714]">Phủ tối nền ảnh</span>
                      <span className="font-mono-nums text-[#4F574F]">
                        {Math.round(selectedScene.overlayOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.75}
                      step={0.05}
                      value={selectedScene.overlayOpacity}
                      onChange={(e) =>
                        updateScene(selectedScene.id, { overlayOpacity: Number(e.target.value) })
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Export Storyboard Actions pinned at bottom of right inspector */}
        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={exportState.active || !logo}
            onClick={() => void handleExportVideo()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Film className="w-4 h-4" />
            <span>
              {exportState.active && exportState.kind === "video"
                ? `Đang xuất Video (${exportState.progress}%)`
                : `Xuất Video Storyboard (${videoFormat.label})`}
            </span>
          </button>
          <button
            type="button"
            disabled={exportState.active || !logo}
            onClick={() => void handleExportGif()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[34px] text-xs font-medium text-[#141714] bg-[#F2F4F1] hover:bg-[#E7EBE6] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>
              {exportState.active && exportState.kind === "gif"
                ? `Đang tạo GIF (${exportState.progress}%)`
                : "Xuất ảnh động GIF"}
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
          {exportState.error && (
            <p className="text-[11px] text-[#991B1B]">{exportState.error}</p>
          )}
          {exportState.message && !exportState.active && (
            <p className="text-[11px] text-[#0D4F09]">{exportState.message}</p>
          )}
        </div>
      </aside>
    </div>
  );
}
