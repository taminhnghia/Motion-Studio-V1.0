import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Eye, EyeOff } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { CURATED_BG_PHOTOS } from "../lib/motionPresets";
import { loadImageElement } from "../lib/logoSegmenter";
import { ensureQrReady, getOrCreateQrCanvas } from "../lib/qrCanvas";
import {
  SOCIAL_BANNER_SPECS,
  exportSocialBannerPng,
  renderSocialBanner,
  type SocialBannerConfig,
  type SocialBannerLayoutId,
  type SocialBannerThemeId,
} from "../lib/socialBannerEngine";

interface SocialBannerStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
  activeBgImage: HTMLImageElement | null;
}

const LAYOUT_OPTIONS: Array<{ id: SocialBannerLayoutId; label: string }> = [
  { id: "split-left", label: "Logo trái · Chữ phải" },
  { id: "centered", label: "Căn giữa đối xứng" },
  { id: "split-right", label: "Chữ trái · Logo phải" },
];

const THEME_OPTIONS: Array<{ id: SocialBannerThemeId; label: string }> = [
  { id: "brand-deep", label: "Màu thương hiệu đậm" },
  { id: "brand-light", label: "Sáng tối giản" },
  { id: "espresso", label: "Đen sang trọng" },
  { id: "photo", label: "Ảnh nền Studio" },
];

export function SocialBannerStudio({
  logo,
  config,
  activeBgImage,
}: SocialBannerStudioProps) {
  const [banner, setBanner] = useState<SocialBannerConfig>({
    platform: "facebook",
    layout: "split-left",
    theme: activeBgImage ? "photo" : "brand-deep",
    headline: config.headlineText || "ROAR COFFEE · CÀ PHÊ RANG XAY",
    subline: config.locationBadge || "Không gian làm việc & thưởng thức cà phê nguyên bản",
    ctaLine: config.ctaText || "Mở cửa 07:00 – 22:00 · Hotline 1900 6868",
    logoScale: 0.95,
    overlayOpacity: 0.45,
    showSafeGuides: true,
    includeQr: Boolean(config.qrUrl.trim()),
  });

  const [selectedPhotoSrc, setSelectedPhotoSrc] = useState<string>(CURATED_BG_PHOTOS[0].src);
  const [loadedPhoto, setLoadedPhoto] = useState<HTMLImageElement | null>(activeBgImage);
  const [qrTick, setQrTick] = useState(0);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 640, h: 360 });

  const spec = useMemo(
    () => SOCIAL_BANNER_SPECS.find((s) => s.id === banner.platform) ?? SOCIAL_BANNER_SPECS[0],
    [banner.platform]
  );

  useEffect(() => {
    if (activeBgImage) {
      setLoadedPhoto(activeBgImage);
      return;
    }
    let cancelled = false;
    loadImageElement(selectedPhotoSrc)
      .then((img) => {
        if (!cancelled) setLoadedPhoto(img);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeBgImage, selectedPhotoSrc]);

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
    const scale = Math.min(
      Math.max(120, boxSize.w) / spec.width,
      Math.max(100, boxSize.h) / spec.height
    );
    return {
      width: Math.max(120, Math.floor(spec.width * scale)),
      height: Math.max(80, Math.floor(spec.height * scale)),
    };
  }, [boxSize, spec]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !logo) return;
    const qrCanvas =
      banner.includeQr && config.qrUrl.trim()
        ? getOrCreateQrCanvas(config.qrUrl, "#141714", "#FFFFFF", () => setQrTick((n) => n + 1))
        : null;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(fitted.width * dpr);
    const targetH = Math.round(fitted.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderSocialBanner(ctx, targetW, targetH, logo, banner, {
      bgImage: loadedPhoto,
      qrCanvas,
      forExport: false,
    });
  }, [logo, banner, loadedPhoto, config.qrUrl, fitted, qrTick]);

  const handleExport = async () => {
    if (!logo) return;
    const qrCanvas =
      banner.includeQr && config.qrUrl.trim()
        ? await ensureQrReady(config.qrUrl, "#141714", "#FFFFFF")
        : null;
    await exportSocialBannerPng(logo, banner, { bgImage: loadedPhoto, qrCanvas });
    setExportMsg(`Đã tải ${spec.name} chuẩn ${spec.aspectLabel} (không dính lưới căn chỉnh).`);
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* MAIN PREVIEW STAGE */}
      <section className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col lg:h-full lg:min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
            {SOCIAL_BANNER_SPECS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setBanner((b) => ({ ...b, platform: s.id }));
                  setExportMsg(null);
                }}
                className={`px-2.5 min-h-[30px] text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  banner.platform === s.id
                    ? "bg-white text-[#0D4F09] shadow-xs"
                    : "text-[#5A625A] hover:text-[#141714]"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setBanner((b) => ({ ...b, showSafeGuides: !b.showSafeGuides }))}
            className={`inline-flex items-center gap-1.5 px-2.5 min-h-[30px] text-xs font-medium rounded-lg border cursor-pointer ${
              banner.showSafeGuides
                ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                : "border-[#E3E6E1] text-[#4F574F]"
            }`}
          >
            {banner.showSafeGuides ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Lưới vùng an toàn</span>
          </button>
        </div>

        <div
          ref={stageBoxRef}
          className="w-full h-[34dvh] min-h-[200px] max-h-[300px] lg:h-auto lg:max-h-none lg:flex-1 lg:min-h-0 my-2.5 flex items-center justify-center"
        >
          <div
            className="rounded-xl overflow-hidden border border-[#E3E6E1] shadow-xs"
            style={{ width: `${fitted.width}px`, height: `${fitted.height}px` }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block"
              aria-label={`Xem trước ${spec.name}`}
            />
          </div>
        </div>

        <div className="pt-2 border-t border-[#ECEEEB] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A625A] shrink-0">
          <span>{spec.safeNote}</span>
          <span className="font-mono-nums text-[#141714] font-medium">{spec.aspectLabel}</span>
        </div>
      </section>

      {/* RIGHT INSPECTOR */}
      <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Bố cục căn vùng an toàn</span>
            <div className="grid grid-cols-1 gap-1">
              {LAYOUT_OPTIONS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setBanner((b) => ({ ...b, layout: l.id }))}
                  className={`px-2.5 min-h-[30px] text-left text-[11px] font-medium rounded-lg border cursor-pointer ${
                    banner.layout === l.id
                      ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#3F473F]"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Nền ảnh bìa</span>
            <div className="grid grid-cols-2 gap-1">
              {THEME_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBanner((b) => ({ ...b, theme: t.id }))}
                  className={`px-2 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                    banner.theme === t.id
                      ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#3F473F]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {banner.theme === "photo" && (
              <div className="grid grid-cols-4 gap-1 pt-1">
                {CURATED_BG_PHOTOS.slice(0, 8).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPhotoSrc(p.src);
                      loadImageElement(p.src).then(setLoadedPhoto).catch(() => {});
                    }}
                    className={`h-9 rounded-md overflow-hidden border cursor-pointer ${
                      selectedPhotoSrc === p.src
                        ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/50"
                        : "border-[#E3E6E1]"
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
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Nội dung trên ảnh bìa</span>
            <input
              type="text"
              value={banner.headline}
              onChange={(e) => setBanner((b) => ({ ...b, headline: e.target.value }))}
              placeholder="Tiêu đề thương hiệu..."
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <input
              type="text"
              value={banner.subline}
              onChange={(e) => setBanner((b) => ({ ...b, subline: e.target.value }))}
              placeholder="Mô tả ngắn / Slogan..."
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <input
              type="text"
              value={banner.ctaLine}
              onChange={(e) => setBanner((b) => ({ ...b, ctaLine: e.target.value }))}
              placeholder="Hotline · Giờ mở cửa · Website..."
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
          </div>

          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[#141714]">Kích cỡ Logo</span>
                <span className="font-mono-nums text-[#4F574F]">
                  {Math.round(banner.logoScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.65}
                max={1.25}
                step={0.05}
                value={banner.logoScale}
                onChange={(e) =>
                  setBanner((b) => ({ ...b, logoScale: Number(e.target.value) }))
                }
                className="studio-slider w-full"
              />
            </div>

            {banner.theme === "photo" && (
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Phủ tối ảnh nền</span>
                  <span className="font-mono-nums text-[#4F574F]">
                    {Math.round(banner.overlayOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.15}
                  max={0.78}
                  step={0.05}
                  value={banner.overlayOpacity}
                  onChange={(e) =>
                    setBanner((b) => ({ ...b, overlayOpacity: Number(e.target.value) }))
                  }
                  className="studio-slider w-full"
                />
              </div>
            )}

            {config.qrUrl.trim().length > 0 && (
              <button
                type="button"
                aria-pressed={banner.includeQr}
                onClick={() => setBanner((b) => ({ ...b, includeQr: !b.includeQr }))}
                className={`w-full px-2.5 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                  banner.includeQr
                    ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                    : "border-[#E3E6E1] text-[#3F473F]"
                }`}
              >
                Chèn mã QR vào vùng an toàn: {banner.includeQr ? "Bật" : "Tắt"}
              </button>
            )}
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!logo}
            onClick={() => void handleExport()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Tải {spec.name} ({spec.aspectLabel})</span>
          </button>
          {exportMsg && <p className="text-[11px] text-[#0D4F09]">{exportMsg}</p>}
        </div>
      </aside>
    </div>
  );
}
