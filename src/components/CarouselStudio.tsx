import { useEffect, useRef, useState } from "react";
import {
  Archive,
  Download,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import {
  CAROUSEL_THEMES,
  createDefaultCarouselSlides,
  exportCarouselSlidePng,
  exportCarouselZipPack,
  getSlideSize,
  renderPanoramicCarousel,
  type CarouselConfig,
  type CarouselSlide,
} from "../lib/carouselEngine";

interface CarouselStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

export function CarouselStudio({ logo, activeBrandName }: CarouselStudioProps) {
  const [cfg, setCfg] = useState<CarouselConfig>(() => ({
    theme: "roar-botanical",
    ratio: "4:5",
    brandHandle: `@${(activeBrandName || "roarcoffee").toLowerCase().replace(/[^a-z0-9]+/g, "")}`,
    showPageNumbers: true,
    showSwipeArrow: true,
    showLogoHeader: true,
    slides: createDefaultCarouselSlides(activeBrandName || "ROAR COFFEE"),
  }));
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showSeams, setShowSeams] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const activeSlide = cfg.slides[selectedIdx] ?? cfg.slides[0];

  useEffect(() => {
    const target = previewCanvasRef.current;
    if (!target) return;
    const master = renderPanoramicCarousel(logo, cfg, 0.36);
    target.width = master.width;
    target.height = master.height;
    const ctx = target.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(master, 0, 0);
    }
  }, [logo, cfg]);

  const updateSlide = (idx: number, patch: Partial<CarouselSlide>) => {
    setCfg((prev) => ({
      ...prev,
      slides: prev.slides.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const handleAddSlide = () => {
    if (cfg.slides.length >= 5) return;
    const nextNum = cfg.slides.length + 1;
    const newSlide: CarouselSlide = {
      id: `s-${Date.now()}`,
      kicker: `TRANG ${nextNum}`,
      headline: "Điểm nhấn thương hiệu tiếp theo",
      body: "Chia sẻ câu chuyện sản phẩm, ưu đãi hoặc lời kêu gọi hành động ngắn gọn.",
      photo: null,
      crossSeamPhoto: false,
    };
    setCfg((prev) => ({ ...prev, slides: [...prev.slides, newSlide] }));
    setSelectedIdx(cfg.slides.length);
  };

  const handleRemoveSlide = (idx: number) => {
    if (cfg.slides.length <= 2) return;
    setCfg((prev) => ({
      ...prev,
      slides: prev.slides.filter((_, i) => i !== idx),
    }));
    setSelectedIdx((prev) => Math.max(0, Math.min(prev, cfg.slides.length - 2)));
  };

  const handleUploadSlidePhoto = async (file: File) => {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(url);
      updateSlide(selectedIdx, { photo: img });
      setNotice(`Đã gắn ảnh "${file.name}" vào trang ${selectedIdx + 1}.`);
    } catch {
      setNotice("Không thể tải ảnh này.");
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleExportZip = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await exportCarouselZipPack(logo, cfg);
      setNotice(
        `Đã cắt thành công ${cfg.slides.length} trang độ phân giải 1080px đóng gói (.zip).`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportSingle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await exportCarouselSlidePng(logo, cfg, selectedIdx);
      setNotice(`Đã tải riêng trang ${selectedIdx + 1} (.png).`);
    } finally {
      setBusy(false);
    }
  };

  const slideDim = getSlideSize(cfg.ratio);

  return (
    <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-3">
      {/* LEFT EDITOR RAIL */}
      <aside className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3.5 lg:overflow-y-auto">
        <div>
          <h2 className="text-sm font-semibold text-[#141714]">
            Tạo Carousel trượt liền mạch
          </h2>
          <p className="text-xs text-[#5E665E] mt-0.5">
            Thiết kế dải ảnh nối tiếp Instagram · TikTok · Facebook và tự cắt ZIP
          </p>
        </div>

        {/* Theme & Ratio */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-[#2C332C]">Phong cách & Tỷ lệ</span>
          <div className="grid grid-cols-2 gap-1.5">
            {(["4:5", "1:1"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setCfg((p) => ({ ...p, ratio: r }))}
                className={`min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                  cfg.ratio === r
                    ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                    : "bg-white text-[#2C332C] border-[#DCE1DA]"
                }`}
              >
                {r === "4:5" ? "4:5 Dọc (1080×1350)" : "1:1 Vuông (1080×1080)"}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {CAROUSEL_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCfg((p) => ({ ...p, theme: t.id }))}
                className={`flex items-center gap-2 px-2.5 min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                  cfg.theme === t.id
                    ? "border-[#0D4F09] bg-[#F1F7F0] text-[#0D4F09]"
                    : "border-[#DCE1DA] bg-white text-[#2C332C]"
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                  style={{ backgroundColor: t.bgA }}
                />
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Slide Selector Strip */}
        <div className="pt-2 border-t border-[#ECEFE9] flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#2C332C]">
              Chọn trang đang sửa ({cfg.slides.length}/5 trang)
            </span>
            {cfg.slides.length < 5 && (
              <button
                type="button"
                onClick={handleAddSlide}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0D4F09] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm trang</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {cfg.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`flex-1 min-h-[34px] text-xs font-semibold rounded-lg border tabular-nums cursor-pointer ${
                  selectedIdx === idx
                    ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                    : "bg-white text-[#2C332C] border-[#DCE1DA] hover:bg-[#F5F7F3]"
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Active Slide Form */}
        {activeSlide && (
          <div className="flex flex-col gap-2.5 bg-[#F8F9F6] border border-[#E6EAE3] rounded-xl p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#141714]">
                Nội dung Trang {selectedIdx + 1}
              </span>
              {cfg.slides.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveSlide(selectedIdx)}
                  className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Xóa trang</span>
                </button>
              )}
            </div>

            <input
              type="text"
              value={activeSlide.kicker}
              onChange={(e) => updateSlide(selectedIdx, { kicker: e.target.value })}
              placeholder="Nhãn nhỏ phía trên (ví dụ: BỘ SƯU TẬP MỚI)"
              className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
            <input
              type="text"
              value={activeSlide.headline}
              onChange={(e) => updateSlide(selectedIdx, { headline: e.target.value })}
              placeholder="Tiêu đề lớn của trang"
              className="px-2.5 py-1.5 text-xs font-medium text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
            <textarea
              rows={3}
              value={activeSlide.body}
              onChange={(e) => updateSlide(selectedIdx, { body: e.target.value })}
              placeholder="Đoạn mô tả ngắn gọn..."
              className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg resize-none"
            />

            {/* Slide Photo Upload */}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUploadSlidePhoto(f);
                e.currentTarget.value = "";
              }}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[32px] px-2.5 text-xs font-medium text-[#0D4F09] bg-white hover:bg-[#EFF6EE] border border-[#C6DFC2] rounded-lg cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>{activeSlide.photo ? "Đổi ảnh trang này" : "Chèn ảnh sản phẩm"}</span>
              </button>
              {activeSlide.photo && (
                <button
                  type="button"
                  onClick={() => updateSlide(selectedIdx, { photo: null })}
                  className="p-1.5 text-[#5E665E] hover:text-red-700 bg-white border border-[#DCE1DA] rounded-lg cursor-pointer"
                  title="Gỡ ảnh"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {activeSlide.photo && selectedIdx < cfg.slides.length - 1 && (
              <label className="flex items-center justify-between gap-2 text-xs text-[#2C332C] cursor-pointer">
                <span>Ảnh tràn liền mạch sang trang {selectedIdx + 2}</span>
                <input
                  type="checkbox"
                  checked={activeSlide.crossSeamPhoto}
                  onChange={(e) =>
                    updateSlide(selectedIdx, { crossSeamPhoto: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#0D4F09]"
                />
              </label>
            )}
          </div>
        )}

        {/* Global Handle & Toggles */}
        <div className="flex flex-col gap-2 text-xs">
          <input
            type="text"
            value={cfg.brandHandle}
            onChange={(e) => setCfg((p) => ({ ...p, brandHandle: e.target.value }))}
            placeholder="@ten_thuong_hieu"
            className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
          />
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[#2C332C] cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.showLogoHeader}
                onChange={(e) => setCfg((p) => ({ ...p, showLogoHeader: e.target.checked }))}
                className="accent-[#0D4F09]"
              />
              <span>Logo đầu trang</span>
            </label>
            <label className="inline-flex items-center gap-1.5 text-[#2C332C] cursor-pointer">
              <input
                type="checkbox"
                checked={cfg.showSwipeArrow}
                onChange={(e) => setCfg((p) => ({ ...p, showSwipeArrow: e.target.checked }))}
                className="accent-[#0D4F09]"
              />
              <span>Mũi tên lướt</span>
            </label>
          </div>
        </div>

        {/* EXPORT BUTTONS */}
        <div className="mt-auto pt-3 border-t border-[#ECEFE9] flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportZip()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Cắt & Tải trọn bộ {cfg.slides.length} trang (.ZIP)</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportSingle()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[34px] px-4 text-xs font-medium text-[#2C332C] bg-[#F5F7F3] hover:bg-[#EAEFE7] border border-[#DCE1DA] rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải riêng Trang {selectedIdx + 1} (.PNG)</span>
          </button>
        </div>

        {notice && (
          <p className="text-xs text-[#0D4F09] bg-[#EFF6EE] border border-[#CBE2C8] rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
      </aside>

      {/* RIGHT PANORAMIC SEAMLESS PREVIEW */}
      <section className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECEFE9]">
          <div className="text-xs text-[#4F574F] tabular-nums">
            <span className="font-semibold text-[#141714]">Dải ảnh Carousel nối tiếp</span>
            <span className="mx-1.5">·</span>
            <span>
              {cfg.slides.length} trang × {slideDim.w}×{slideDim.h}px
            </span>
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs text-[#4F574F] cursor-pointer">
            <input
              type="checkbox"
              checked={showSeams}
              onChange={(e) => setShowSeams(e.target.checked)}
              className="accent-[#0D4F09]"
            />
            <span>Hiện đường cắt ranh giới trang</span>
          </label>
        </div>

        <div className="flex-1 overflow-x-auto overflow-y-auto rounded-xl border border-[#E3E6E1] bg-[#F5F6F2] p-5 flex items-center">
          <div className="relative inline-block shrink-0 shadow-sm rounded-lg overflow-hidden">
            <canvas
              ref={previewCanvasRef}
              className="block h-[420px] sm:h-[470px] w-auto"
            />
            {/* Clickable slide overlay & vertical seam guides */}
            <div className="absolute inset-0 flex">
              {cfg.slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`relative flex-1 h-full cursor-pointer transition-colors ${
                    showSeams && idx > 0 ? "border-l-2 border-dashed border-[#0D4F09]/65" : ""
                  } ${
                    selectedIdx === idx ? "ring-2 ring-inset ring-[#0D4F09]" : "hover:bg-black/5"
                  }`}
                  title={`Bấm để sửa Trang ${idx + 1}`}
                >
                  <span
                    className={`absolute top-2.5 left-2.5 px-2 py-0.5 text-[11px] font-semibold rounded tabular-nums ${
                      selectedIdx === idx
                        ? "bg-[#0D4F09] text-white"
                        : "bg-white/88 text-[#141714]"
                    }`}
                  >
                    Trang {idx + 1}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
