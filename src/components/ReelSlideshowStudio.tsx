import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Film,
  ImagePlus,
  Music,
  Pause,
  Play,
  Trash2,
  Video,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import {
  REEL_ASPECTS,
  REEL_MUSIC_PRESETS,
  REEL_TRANSITIONS,
  createDemoReelSlides,
  exportReelVideoFile,
  renderReelFrame,
  type ReelAspectId,
  type ReelCaptionStyle,
  type ReelConfig,
  type ReelKenBurns,
  type ReelMusicPreset,
  type ReelSlide,
  type ReelTransition,
} from "../lib/reelSlideshowEngine";

interface ReelSlideshowStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

export function ReelSlideshowStudio({ logo, activeBrandName }: ReelSlideshowStudioProps) {
  const brandTitle = activeBrandName || "ROAR COFFEE";
  const [slides, setSlides] = useState<ReelSlide[]>(() => createDemoReelSlides(brandTitle));
  const [selectedSlideId, setSelectedSlideId] = useState<string>("demo-slide-1");
  const [cfg, setCfg] = useState<ReelConfig>(() => ({
    aspect: "9:16",
    slideDurationSec: 2.8,
    transition: "crossfade",
    kenBurns: "auto-alternate",
    captionStyle: "magazine",
    showBrandLogo: true,
    musicPreset: "lofi-cafe",
    brandName: brandTitle,
  }));

  const [isPlaying, setIsPlaying] = useState(true);
  const [timeSec, setTimeSec] = useState(0);
  const [customAudioBuffer, setCustomAudioBuffer] = useState<AudioBuffer | null>(null);
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [exportPct, setExportPct] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const urlsRef = useRef<string[]>([]);
  const timeRef = useRef(0);
  timeRef.current = timeSec;

  const totalDur = Math.max(1.5, slides.length * cfg.slideDurationSec);
  const aspectSpec = useMemo(
    () => REEL_ASPECTS.find((a) => a.id === cfg.aspect) ?? REEL_ASPECTS[0],
    [cfg.aspect]
  );

  useEffect(() => {
    setCfg((p) => ({ ...p, brandName: brandTitle }));
  }, [brandTitle]);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Playback rAF clock
  useEffect(() => {
    if (!isPlaying || slides.length === 0) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      const next = (timeRef.current + dt) % totalDur;
      timeRef.current = next;
      setTimeSec(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, slides.length, totalDur]);

  // Draw live preview frame
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || slides.length === 0) return;
    const previewScale = 0.55;
    const pw = Math.round(aspectSpec.w * previewScale);
    const ph = Math.round(aspectSpec.h * previewScale);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderReelFrame(ctx, pw, ph, slides, timeSec, cfg, logo);
  }, [slides, timeSec, cfg, logo, aspectSpec]);

  const selectedSlide = useMemo(
    () => slides.find((s) => s.id === selectedSlideId) ?? slides[0] ?? null,
    [slides, selectedSlideId]
  );

  const handleUploadSlides = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: ReelSlide[] = [];
    for (const f of Array.from(files).slice(0, 12)) {
      if (!f.type.startsWith("image/")) continue;
      const u = URL.createObjectURL(f);
      urlsRef.current.push(u);
      try {
        const img = await loadImageElement(u);
        added.push({
          id: `sl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: f.name,
          source: img,
          previewUrl: u,
          title: brandTitle.toUpperCase(),
          subtitle: "Sản phẩm nổi bật · Đặt ngay hôm nay",
          badge: "",
        });
      } catch {
        // Ignore broken image
      }
    }
    if (added.length > 0) {
      setSlides((prev) => {
        const onlyDemo = prev.every((s) => s.id.startsWith("demo-slide-"));
        const next = onlyDemo ? added : [...prev, ...added].slice(0, 12);
        setSelectedSlideId(next[0].id);
        return next;
      });
      setTimeSec(0);
      setNotice(`Đã nạp ${added.length} ảnh vào Video Reel. Bấm Xuất Video để tải ngay.`);
    }
  };

  const handleUploadAudio = async (file: File | undefined) => {
    if (!file) return;
    try {
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(await file.arrayBuffer());
      await ctx.close();
      setCustomAudioBuffer(buf);
      setCustomAudioName(file.name);
      setCfg((p) => ({ ...p, musicPreset: "custom" }));
      setNotice(`Đã ghép nhạc nền "${file.name}" vào video.`);
    } catch {
      setNotice("Không thể giải mã tệp âm thanh này (hỗ trợ MP3, WAV, M4A).");
    }
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    setSlides((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const updateSelectedSlide = (patch: Partial<ReelSlide>) => {
    if (!selectedSlide) return;
    setSlides((prev) =>
      prev.map((s) => (s.id === selectedSlide.id ? { ...s, ...patch } : s))
    );
  };

  const handleExportVideo = async () => {
    if (slides.length === 0) return;
    setIsPlaying(false);
    setExportPct(0);
    setNotice(null);
    try {
      const res = await exportReelVideoFile(
        slides,
        cfg,
        logo,
        customAudioBuffer,
        (pct) => setExportPct(pct)
      );
      setNotice(
        `Đã xuất xong Video "${res.filename}" (${res.durationSec.toFixed(1)}s) kèm nhạc nền sẵn sàng đăng TikTok / Reels.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Không thể xuất video.");
    } finally {
      setExportPct(null);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
      {/* Top Bar */}
      <div className="bg-white border border-[#E3E6E1] rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-[#0D4F09]" />
          <span className="text-xs font-bold text-[#141714]">
            Xưởng Biến Ảnh thành Video Reel / TikTok 9:16
          </span>
          <span className="hidden sm:inline text-xs text-[#5E665E]">
            · {slides.length} cảnh · {totalDur.toFixed(1)} giây
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleUploadSlides(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 min-h-[34px] text-xs font-semibold text-[#141714] bg-white hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg cursor-pointer"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#0D4F09]" />
            Tải bộ ảnh (3–12 ảnh)
          </button>

          <button
            type="button"
            disabled={exportPct !== null || slides.length === 0}
            onClick={() => void handleExportVideo()}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Video className="w-3.5 h-3.5" />
            {exportPct !== null ? `Đang xuất Video ${exportPct}%` : "Xuất Video Reel (Có nhạc)"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-3 py-1.5 text-xs font-medium text-[#0D4F09] bg-[#ECF5EB] border border-[#C6DFC4] rounded-lg shrink-0">
          {notice}
        </div>
      )}

      {/* 3-Column Video Editor */}
      <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[270px_minmax(0,1fr)_330px] gap-3">
        {/* Left: Ordered Slides List */}
        <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3 flex flex-col gap-2.5 lg:min-h-0 overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
              Kịch bản từng cảnh ({slides.length})
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-semibold text-[#0D4F09] hover:underline cursor-pointer"
            >
              + Thêm ảnh
            </button>
          </div>

          <div className="flex-1 overflow-y-auto studio-scroll space-y-2 pr-0.5">
            {slides.map((sl, idx) => {
              const active = selectedSlide?.id === sl.id;
              return (
                <div
                  key={sl.id}
                  onClick={() => {
                    setSelectedSlideId(sl.id);
                    setTimeSec(idx * cfg.slideDurationSec + 0.3);
                  }}
                  className={`p-2 rounded-xl border cursor-pointer transition-colors flex items-center gap-2 ${
                    active
                      ? "bg-[#ECF5EB] border-[#0D4F09]"
                      : "bg-[#FAFBF9] border-[#E3E6E1] hover:bg-white"
                  }`}
                >
                  <img
                    src={sl.previewUrl}
                    alt={sl.name}
                    className="w-11 h-14 rounded-lg object-cover shrink-0 bg-[#141714]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-bold text-[#0D4F09]">Cảnh {idx + 1}</div>
                    <div className="text-xs font-semibold text-[#141714] truncate">
                      {sl.title || sl.name}
                    </div>
                    <div className="text-[10px] text-[#5E665E] truncate">{sl.subtitle || "—"}</div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSlide(idx, -1)}
                      className="p-1 bg-white border border-[#DCE1DA] rounded text-[#2C332C] disabled:opacity-35 cursor-pointer"
                      title="Đưa lên"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slides.length - 1}
                      onClick={() => handleMoveSlide(idx, 1)}
                      className="p-1 bg-white border border-[#DCE1DA] rounded text-[#2C332C] disabled:opacity-35 cursor-pointer"
                      title="Đưa xuống"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    {slides.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setSlides((prev) => prev.filter((item) => item.id !== sl.id))}
                        className="p-1 bg-white border border-[#DCE1DA] rounded text-[#B42318] cursor-pointer"
                        title="Xóa cảnh"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center: Live Reel Preview Stage + Scrubber */}
        <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3 flex flex-col gap-2.5 lg:min-h-0">
          <div className="flex-1 min-h-[340px] bg-[#161A17] rounded-xl border border-[#2B332D] flex items-center justify-center p-3 overflow-hidden">
            <canvas
              ref={previewCanvasRef}
              className="max-w-full max-h-full object-contain rounded-lg shadow-xl"
            />
          </div>

          <div className="flex items-center gap-3 px-1">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#0D4F09] hover:bg-[#083805] text-white shrink-0 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={totalDur}
              step={0.05}
              value={Math.min(totalDur, timeSec)}
              onChange={(e) => {
                setIsPlaying(false);
                setTimeSec(Number(e.target.value));
              }}
              className="flex-1 studio-slider"
            />
            <span className="text-xs font-semibold text-[#141714] tabular-nums shrink-0">
              {timeSec.toFixed(1)}s / {totalDur.toFixed(1)}s
            </span>
          </div>
        </div>

        {/* Right: Caption Editor & Video Settings */}
        <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3.5 lg:min-h-0 overflow-y-auto studio-scroll">
          {/* Edit Selected Slide Text */}
          {selectedSlide && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#0D4F09]">
                Chữ nổi cho cảnh đang chọn
              </div>
              <input
                type="text"
                value={selectedSlide.badge}
                onChange={(e) => updateSelectedSlide({ badge: e.target.value })}
                placeholder="Nhãn nhỏ trên đầu (VD: GIẢM 30%, NEW)..."
                className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
              <input
                type="text"
                value={selectedSlide.title}
                onChange={(e) => updateSelectedSlide({ title: e.target.value })}
                placeholder="Tiêu đề chính..."
                className="w-full px-2.5 min-h-[34px] text-xs font-semibold bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
              <input
                type="text"
                value={selectedSlide.subtitle}
                onChange={(e) => updateSelectedSlide({ subtitle: e.target.value })}
                placeholder="Dòng mô tả phụ / Giá bán..."
                className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
            </div>
          )}

          <hr className="border-[#E3E6E1]" />

          {/* Video Aspect, Motion & Transition */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-[#141714]">Cấu hình Video & Chuyển cảnh</div>

            <div className="grid grid-cols-3 gap-1">
              {REEL_ASPECTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setCfg((p) => ({ ...p, aspect: a.id as ReelAspectId }))}
                  className={`min-h-[32px] text-[11px] font-semibold rounded-lg border cursor-pointer ${
                    cfg.aspect === a.id
                      ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                      : "bg-white text-[#2C332C] border-[#DCE1DA]"
                  }`}
                >
                  {a.id}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[#3A423A]">Thời lượng mỗi ảnh</span>
                <span className="font-semibold text-[#0D4F09] tabular-nums">
                  {cfg.slideDurationSec.toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={5}
                step={0.2}
                value={cfg.slideDurationSec}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, slideDurationSec: Number(e.target.value) }))
                }
                className="w-full studio-slider"
              />
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#3A423A]">Hiệu ứng chuyển cảnh</span>
              <select
                value={cfg.transition}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, transition: e.target.value as ReelTransition }))
                }
                className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
              >
                {REEL_TRANSITIONS.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#3A423A]">Chuyển động máy quay (Ken Burns)</span>
              <select
                value={cfg.kenBurns}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, kenBurns: e.target.value as ReelKenBurns }))
                }
                className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
              >
                <option value="auto-alternate">Tự động xen kẽ Zoom & Pan</option>
                <option value="zoom-in">Phóng cận dần (Zoom In)</option>
                <option value="zoom-out">Lùi toàn cảnh (Zoom Out)</option>
                <option value="pan-right">Lia máy ngang (Pan)</option>
              </select>
            </label>

            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: "minimal", label: "Tối giản" },
                  { id: "magazine", label: "Tạp chí" },
                  { id: "promo", label: "Sale nổi" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setCfg((p) => ({ ...p, captionStyle: st.id as ReelCaptionStyle }))}
                  className={`min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                    cfg.captionStyle === st.id
                      ? "bg-[#141714] text-white border-[#141714]"
                      : "bg-white text-[#2C332C] border-[#DCE1DA]"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between text-xs font-medium text-[#2C332C] cursor-pointer">
              <span>Gắn Logo thương hiệu góc trên</span>
              <input
                type="checkbox"
                checked={cfg.showBrandLogo}
                onChange={(e) => setCfg((p) => ({ ...p, showBrandLogo: e.target.checked }))}
                className="w-4 h-4 accent-[#0D4F09]"
              />
            </label>
          </div>

          <hr className="border-[#E3E6E1]" />

          {/* Audio Track */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#141714]">
              <Music className="w-3.5 h-3.5 text-[#0D4F09]" />
              Nhạc nền Video
            </div>

            <select
              value={cfg.musicPreset}
              onChange={(e) =>
                setCfg((p) => ({ ...p, musicPreset: e.target.value as ReelMusicPreset }))
              }
              className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
            >
              {REEL_MUSIC_PRESETS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              {customAudioBuffer && (
                <option value="custom">Nhạc tải lên: {customAudioName}</option>
              )}
            </select>

            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                void handleUploadAudio(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold text-[#0D4F09] bg-[#ECF5EB] hover:bg-[#DCEFD9] border border-[#C6DFC4] rounded-lg cursor-pointer"
            >
              <Music className="w-3.5 h-3.5" />
              Tải file nhạc MP3 / WAV của bạn
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
