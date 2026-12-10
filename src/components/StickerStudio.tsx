import { useEffect, useRef, useState } from "react";
import { Download, Film, Image as ImageIcon, Pause, Play } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import {
  exportStickerGif512,
  exportStickerPng512,
  exportTelegramWebm512,
  renderStickerFrame,
  type StickerConfig,
  type StickerOutlineColor,
} from "../lib/stickerEngine";

interface StickerStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
}

type PreviewTheme = "checker" | "zalo-light" | "telegram-dark";

const QUICK_LABELS = ["", "CHỐT ĐƠN!", "CẢM ƠN!", "MỞ CỬA", "SALE HOT", "OK LUÔN!"];

const OUTLINE_COLORS: Array<{ hex: StickerOutlineColor; label: string }> = [
  { hex: "#FFFFFF", label: "Trắng" },
  { hex: "#FAF6EE", label: "Kem sữa" },
  { hex: "#E6B84C", label: "Vàng kim" },
  { hex: "#141714", label: "Đen tuyền" },
];

const BADGE_THEMES = [
  { id: "forest", label: "Xanh ROAR", bg: "#0D4F09", fg: "#FFFFFF" },
  { id: "crimson", label: "Đỏ Sale", bg: "#B91C1C", fg: "#FFFFFF" },
  { id: "gold", label: "Vàng Kem", bg: "#D99B26", fg: "#141714" },
  { id: "noir", label: "Đen Sang", bg: "#141714", fg: "#F7F4EC" },
];

export function StickerStudio({ logo, config }: StickerStudioProps) {
  const [sticker, setSticker] = useState<StickerConfig>({
    outlineWidth: 10,
    outlineColor: "#FFFFFF",
    dropShadow: true,
    labelText: "CHỐT ĐƠN!",
    labelBgHex: "#0D4F09",
    labelTextHex: "#FFFFFF",
    logoScale: 0.72,
    durationSec: 2.6,
  });
  const [previewTheme, setPreviewTheme] = useState<PreviewTheme>("zalo-light");
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [exportState, setExportState] = useState<{
    active: boolean;
    kind: "gif" | "webm" | null;
    progress: number;
    message: string | null;
    error: string | null;
  }>({ active: false, kind: null, progress: 0, message: null, error: null });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progRef = useRef(0);
  progRef.current = progress;

  useEffect(() => {
    if (!isPlaying || !logo) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const next = (progRef.current + dt / Math.max(1.2, sticker.durationSec)) % 1;
      progRef.current = next;
      setProgress(next);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, logo, sticker.durationSec]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !logo) return;
    if (canvas.width !== 512 || canvas.height !== 512) {
      canvas.width = 512;
      canvas.height = 512;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderStickerFrame(ctx, 512, progress, logo, config, sticker);
  }, [logo, progress, config, sticker]);

  const handleExportPng = async () => {
    if (!logo) return;
    setExportState((s) => ({ ...s, error: null, message: null }));
    await exportStickerPng512(logo, config, sticker, progRef.current);
    setExportState((s) => ({
      ...s,
      message: "Đã lưu Sticker tĩnh PNG 512×512 (nền trong suốt).",
    }));
  };

  const handleExportGif = async () => {
    if (!logo || exportState.active) return;
    setExportState({ active: true, kind: "gif", progress: 0, message: null, error: null });
    try {
      await exportStickerGif512(logo, config, sticker, (pct) =>
        setExportState((prev) => ({ ...prev, progress: pct }))
      );
      setExportState({
        active: false,
        kind: null,
        progress: 100,
        message: "Đã tải Sticker động GIF 512×512 nền trong suốt (dùng tốt cho Zalo/Chat).",
        error: null,
      });
    } catch (err: unknown) {
      setExportState({
        active: false,
        kind: null,
        progress: 0,
        message: null,
        error: err instanceof Error ? err.message : "Lỗi xuất Sticker GIF.",
      });
    }
  };

  const handleExportWebm = async () => {
    if (!logo || exportState.active) return;
    setExportState({ active: true, kind: "webm", progress: 0, message: null, error: null });
    try {
      await exportTelegramWebm512(logo, config, sticker, (pct) =>
        setExportState((prev) => ({ ...prev, progress: pct }))
      );
      setExportState({
        active: false,
        kind: null,
        progress: 100,
        message: "Đã tải Telegram Video Sticker WebM 512×512 (chuẩn ≤ 3 giây).",
        error: null,
      });
    } catch (err: unknown) {
      setExportState({
        active: false,
        kind: null,
        progress: 0,
        message: null,
        error: err instanceof Error ? err.message : "Lỗi xuất WebM Sticker.",
      });
    }
  };

  const stageBgClass =
    previewTheme === "zalo-light"
      ? "bg-[#E4ECF7]"
      : previewTheme === "telegram-dark"
      ? "bg-[#17212B]"
      : "checkerboard-stage";

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* LEFT / CENTER STAGE: Realistic Chat Preview + 512x512 Canvas */}
      <section className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col lg:h-full lg:min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#4F574F]">
            <span className="font-semibold text-[#141714]">Sticker Zalo / Telegram</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums">512 × 512 px · Nền trong suốt</span>
          </div>

          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
            {(
              [
                { id: "zalo-light", label: "Chat sáng" },
                { id: "telegram-dark", label: "Chat tối" },
                { id: "checker", label: "Nền trong suốt" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPreviewTheme(t.id)}
                className={`px-2.5 min-h-[28px] text-[11px] font-medium rounded-md cursor-pointer ${
                  previewTheme === t.id ? "bg-white text-[#141714] shadow-xs" : "text-[#5A625A]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`flex-1 min-h-[260px] my-2.5 rounded-xl border border-[#E3E6E1] flex flex-col items-center justify-center p-4 transition-colors ${stageBgClass}`}
        >
          <div className="w-[220px] h-[220px] sm:w-[270px] sm:h-[270px] flex items-center justify-center">
            <canvas
              ref={canvasRef}
              className="w-full h-full object-contain block"
              aria-label="Xem trước Sticker 512x512"
            />
          </div>
          {previewTheme !== "checker" && (
            <p
              className={`mt-3 text-[11px] ${
                previewTheme === "telegram-dark" ? "text-white/65" : "text-[#475569]"
              }`}
            >
              Chỉ là nền xem thử trong khung chat — tệp xuất ra luôn tách nền trong suốt 100%
            </p>
          )}
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#0D4F09] text-white hover:bg-[#083805] cursor-pointer"
            aria-label={isPlaying ? "Tạm dừng" : "Phát"}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={1000}
            value={Math.round(progress * 1000)}
            onChange={(e) => {
              setIsPlaying(false);
              const p = Number(e.target.value) / 1000;
              progRef.current = p;
              setProgress(p);
            }}
            className="studio-slider flex-1"
            aria-label="Thanh thời gian Sticker"
          />
          <span className="font-mono-nums text-[11px] text-[#4F574F] whitespace-nowrap">
            {(progress * sticker.durationSec).toFixed(1)}s / {sticker.durationSec.toFixed(1)}s
          </span>
        </div>
      </section>

      {/* RIGHT INSPECTOR: Die-cut Border, Caption Badge & 3 Transparent Exports */}
      <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#141714]">Viền trắng cắt bế (Die-cut)</span>
              <span className="font-mono-nums text-[#4F574F]">{sticker.outlineWidth}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={18}
              step={1}
              value={sticker.outlineWidth}
              onChange={(e) =>
                setSticker((s) => ({ ...s, outlineWidth: Number(e.target.value) }))
              }
              className="studio-slider w-full"
            />
            <div className="grid grid-cols-4 gap-1 pt-0.5">
              {OUTLINE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setSticker((s) => ({ ...s, outlineColor: c.hex }))}
                  className={`flex items-center justify-center gap-1 px-1.5 min-h-[28px] text-[10px] font-medium rounded-lg border cursor-pointer ${
                    sticker.outlineColor === c.hex
                      ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#3F473F]"
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Chữ biểu cảm Sticker</span>
            <input
              type="text"
              value={sticker.labelText}
              onChange={(e) => setSticker((s) => ({ ...s, labelText: e.target.value }))}
              placeholder="Để trống nếu chỉ dùng Logo..."
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <div className="flex flex-wrap gap-1">
              {QUICK_LABELS.map((txt) => (
                <button
                  key={txt || "none"}
                  type="button"
                  onClick={() => setSticker((s) => ({ ...s, labelText: txt }))}
                  className={`px-2 min-h-[26px] text-[10px] font-medium rounded-md border cursor-pointer ${
                    sticker.labelText === txt
                      ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#4F574F]"
                  }`}
                >
                  {txt || "Không chữ"}
                </button>
              ))}
            </div>

            {sticker.labelText.trim().length > 0 && (
              <div className="grid grid-cols-4 gap-1 pt-1">
                {BADGE_THEMES.map((bt) => (
                  <button
                    key={bt.id}
                    type="button"
                    onClick={() =>
                      setSticker((s) => ({
                        ...s,
                        labelBgHex: bt.bg,
                        labelTextHex: bt.fg,
                      }))
                    }
                    className={`px-1.5 min-h-[26px] text-[10px] font-medium rounded-md border cursor-pointer ${
                      sticker.labelBgHex === bt.bg
                        ? "border-[#0D4F09] ring-1 ring-[#0D4F09]"
                        : "border-[#E3E6E1]"
                    }`}
                    style={{ backgroundColor: bt.bg, color: bt.fg }}
                  >
                    {bt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[#141714]">Tỷ lệ Logo trong khung 512px</span>
                <span className="font-mono-nums text-[#4F574F]">
                  {Math.round(sticker.logoScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.54}
                max={0.84}
                step={0.02}
                value={sticker.logoScale}
                onChange={(e) =>
                  setSticker((s) => ({ ...s, logoScale: Number(e.target.value) }))
                }
                className="studio-slider w-full"
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[#141714]">Thời lượng lặp (Telegram ≤ 3s)</span>
                <span className="font-mono-nums text-[#4F574F]">
                  {sticker.durationSec.toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                min={1.4}
                max={2.9}
                step={0.1}
                value={sticker.durationSec}
                onChange={(e) =>
                  setSticker((s) => ({ ...s, durationSec: Number(e.target.value) }))
                }
                className="studio-slider w-full"
              />
            </div>

            <button
              type="button"
              aria-pressed={sticker.dropShadow}
              onClick={() => setSticker((s) => ({ ...s, dropShadow: !s.dropShadow }))}
              className={`w-full px-2.5 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                sticker.dropShadow
                  ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                  : "border-[#E3E6E1] text-[#3F473F]"
              }`}
            >
              Đổ bóng nổi Sticker: {sticker.dropShadow ? "Bật" : "Tắt"}
            </button>
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={exportState.active || !logo}
            onClick={() => void handleExportGif()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {exportState.active && exportState.kind === "gif"
                ? `Đang xuất GIF 512px (${exportState.progress}%)`
                : "Tải Sticker động GIF 512×512"}
            </span>
          </button>

          <button
            type="button"
            disabled={exportState.active || !logo}
            onClick={() => void handleExportWebm()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[34px] text-xs font-medium text-[#141714] bg-[#F2F4F1] hover:bg-[#E7EBE6] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" />
            <span>
              {exportState.active && exportState.kind === "webm"
                ? `Đang ghi WebM (${exportState.progress}%)`
                : "Tải Telegram Video Sticker (.WebM)"}
            </span>
          </button>

          <button
            type="button"
            disabled={exportState.active || !logo}
            onClick={() => void handleExportPng()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[34px] text-xs font-medium text-[#2C332C] border border-[#DFE3DE] hover:bg-[#F8F9F7] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Tải Sticker tĩnh PNG 512×512</span>
          </button>

          {exportState.active && (
            <div className="h-1.5 w-full bg-[#ECEEEB] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0D4F09] transition-all duration-150"
                style={{ width: `${exportState.progress}%` }}
              />
            </div>
          )}
          {exportState.error && <p className="text-[11px] text-[#991B1B]">{exportState.error}</p>}
          {exportState.message && !exportState.active && (
            <p className="text-[11px] text-[#0D4F09]">{exportState.message}</p>
          )}
        </div>
      </aside>
    </div>
  );
}
