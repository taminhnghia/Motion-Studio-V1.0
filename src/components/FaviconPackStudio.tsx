import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, Check, Copy, Download, Globe, Image as ImageIcon, UserCircle2 } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import {
  FAVICON_SIZES,
  THUMBNAIL_DIMS,
  buildFaviconHeadHtml,
  exportAvatarPng,
  exportFaviconPackZip,
  exportThumbnailPng,
  renderAvatarToCanvas,
  renderFaviconToCanvas,
  renderThumbnailToCanvas,
  type AvatarBorderStyle,
  type FaviconBgStyle,
  type FaviconPackConfig,
  type FaviconShape,
  type ThumbnailSizeId,
  type ThumbnailStyleId,
} from "../lib/faviconPackEngine";

interface FaviconPackStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
  activeTagline?: string;
  activeBgImage?: HTMLImageElement | null;
}

type AssetTab = "avatar" | "favicon" | "thumbnail";

const BG_STYLES: Array<{ id: FaviconBgStyle; label: string }> = [
  { id: "white", label: "Nền trắng" },
  { id: "brand", label: "Màu chủ đạo" },
  { id: "gradient", label: "Gradient hãng" },
  { id: "dark", label: "Nền tối" },
  { id: "transparent", label: "Trong suốt" },
];

const SHAPES: Array<{ id: FaviconShape; label: string }> = [
  { id: "rounded", label: "Bo tròn iOS" },
  { id: "circle", label: "Hình tròn" },
  { id: "square", label: "Góc vuông" },
];

const AVATAR_BORDERS: Array<{ id: AvatarBorderStyle; label: string }> = [
  { id: "none", label: "Không viền" },
  { id: "gold-ring", label: "Viền vàng kim" },
  { id: "brand-ring", label: "Viền màu hãng" },
  { id: "double-ring", label: "Viền kép" },
];

const THUMB_STYLES: Array<{ id: ThumbnailStyleId; label: string }> = [
  { id: "brand-hero", label: "Màu thương hiệu" },
  { id: "dark-luxury", label: "Sang trọng tối" },
  { id: "editorial-light", label: "Sáng biên tập" },
  { id: "bg-photo", label: "Ảnh nền Xưởng" },
];

export function FaviconPackStudio({
  logo,
  activeBrandName,
  activeTagline,
  activeBgImage,
}: FaviconPackStudioProps) {
  const [activeTab, setActiveTab] = useState<AssetTab>("avatar");
  const [cfg, setCfg] = useState<FaviconPackConfig>({
    appName: activeBrandName || "ROAR COFFEE",
    bgStyle: "gradient",
    shape: "rounded",
    paddingFrac: 0.14,
    avatarBorder: "gold-ring",
    avatarBadgeText: "OFFICIAL",
    thumbSize: "og",
    thumbStyle: "dark-luxury",
    thumbTag: "THƯƠNG HIỆU CHÍNH THỨC",
    thumbTitle: activeBrandName || "ROAR COFFEE",
    thumbSubtitle:
      activeTagline || "Đậm vị rang xay nguyên bản — Trải nghiệm không gian hiện đại",
    thumbDomain: "roarcoffee.vn",
  });

  // Sync brand name when switching active brand workspace
  useEffect(() => {
    if (!activeBrandName) return;
    setCfg((prev) => ({
      ...prev,
      appName: activeBrandName,
      thumbTitle: activeBrandName,
      ...(activeTagline ? { thumbSubtitle: activeTagline } : {}),
    }));
  }, [activeBrandName, activeTagline]);

  const [copied, setCopied] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const avatarCircleRef = useRef<HTMLCanvasElement | null>(null);
  const avatarSquareRef = useRef<HTMLCanvasElement | null>(null);
  const tabCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const iosCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hdCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const thumbCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const themeHex = useMemo(() => {
    if (!logo) return "#0D4F09";
    if (cfg.bgStyle === "dark") return "#141714";
    const [r, g, b] = logo.dominantRgb;
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  }, [logo, cfg.bgStyle]);

  const headHtml = useMemo(
    () =>
      buildFaviconHeadHtml(
        cfg.appName,
        themeHex,
        cfg.thumbTitle,
        cfg.thumbSubtitle,
        cfg.thumbSize
      ),
    [cfg.appName, themeHex, cfg.thumbTitle, cfg.thumbSubtitle, cfg.thumbSize]
  );

  // Render live previews whenever active tab / logo / config changes
  useEffect(() => {
    if (!logo) return;

    if (activeTab === "avatar") {
      const c1 = avatarCircleRef.current;
      if (c1) {
        c1.width = 480;
        c1.height = 480;
        const ctx = c1.getContext("2d");
        if (ctx) renderAvatarToCanvas(ctx, 480, logo, cfg, true);
      }
      const c2 = avatarSquareRef.current;
      if (c2) {
        c2.width = 480;
        c2.height = 480;
        const ctx = c2.getContext("2d");
        if (ctx) renderAvatarToCanvas(ctx, 480, logo, cfg, false);
      }
    } else if (activeTab === "favicon") {
      const drawFav = (canvas: HTMLCanvasElement | null, size: number) => {
        if (!canvas) return;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (ctx) renderFaviconToCanvas(ctx, size, logo, cfg);
      };
      drawFav(tabCanvasRef.current, 64);
      drawFav(iosCanvasRef.current, 180);
      drawFav(hdCanvasRef.current, 256);
    } else if (activeTab === "thumbnail") {
      const canvas = thumbCanvasRef.current;
      if (canvas) {
        const dim = THUMBNAIL_DIMS[cfg.thumbSize];
        canvas.width = dim.width;
        canvas.height = dim.height;
        const ctx = canvas.getContext("2d");
        if (ctx) renderThumbnailToCanvas(ctx, dim.width, dim.height, logo, cfg, activeBgImage);
      }
    }
  }, [logo, cfg, activeTab, activeBgImage]);

  const handleCopyHead = async () => {
    try {
      await navigator.clipboard.writeText(headHtml);
    } catch {
      // ignore
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExportAvatar = async () => {
    if (!logo) return;
    await exportAvatarPng(logo, cfg);
    setDoneMsg("Đã tải Logo Avatar HD (1080×1080 PNG) sắc nét cho Facebook, Zalo, TikTok.");
  };

  const handleExportThumb = async () => {
    if (!logo) return;
    await exportThumbnailPng(logo, cfg, activeBgImage);
    const dim = THUMBNAIL_DIMS[cfg.thumbSize];
    setDoneMsg(`Đã tải Ảnh Thumbnail HD (${dim.width}×${dim.height} PNG).`);
  };

  const handleExportZip = async () => {
    if (!logo) return;
    await exportFaviconPackZip(logo, cfg, activeBgImage);
    setDoneMsg("Đã tải trọn bộ 10 tệp: Avatar 1080px + 6 Favicon/PWA + Thumbnail HD + HTML (.ZIP).");
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* LEFT STAGE: 3-TAB LIVE PREVIEW (AVATAR / FAVICON / THUMBNAIL) */}
      <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-4 lg:h-full lg:min-h-0 lg:overflow-y-auto">
        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
          <div className="flex items-center gap-1 bg-[#F4F6F3] p-1 rounded-xl">
            {(
              [
                { id: "avatar", label: "Logo Avatar", icon: UserCircle2 },
                { id: "favicon", label: "Favicon & App", icon: Globe },
                { id: "thumbnail", label: "Ảnh Thumbnail", icon: ImageIcon },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-white text-[#0D4F09] shadow-xs"
                      : "text-[#4F574F] hover:text-[#141714]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-[#5E665E]">
            {activeTab === "avatar"
              ? "Chuẩn 1080 × 1080 px (FB / Zalo / TikTok)"
              : activeTab === "favicon"
                ? "6 kích thước Web/iOS/Android + Manifest"
                : THUMBNAIL_DIMS[cfg.thumbSize].label}
          </span>
        </div>

        {/* TAB 1: LOGO AVATAR PREVIEW */}
        {activeTab === "avatar" && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Circular Social Profile Preview */}
              <div className="rounded-xl border border-[#E3E6E1] bg-[#F8F9F7] p-4 flex flex-col items-center gap-3">
                <span className="text-[11px] font-semibold text-[#4F574F] self-start">
                  Ảnh đại diện tròn (Facebook / Zalo / TikTok)
                </span>
                <div className="w-44 h-44 rounded-full overflow-hidden shadow-md ring-4 ring-white">
                  <canvas
                    ref={avatarCircleRef}
                    className="w-full h-full block"
                    aria-label="Logo Avatar hình tròn"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#141714]">
                  <span>{cfg.appName || "ROAR COFFEE"}</span>
                  <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#0D4F09] text-white text-[9px]">
                    ✓
                  </span>
                </div>
              </div>

              {/* Square Storefront / Shopee / Google Maps Preview */}
              <div className="rounded-xl border border-[#E3E6E1] bg-[#141714] p-4 flex flex-col items-center gap-3 text-white">
                <span className="text-[11px] font-semibold text-white/75 self-start">
                  Ảnh đại diện vuông HD (Google Maps / Shopee / Kênh)
                </span>
                <div className="w-44 h-44 rounded-2xl overflow-hidden shadow-lg ring-1 ring-white/15">
                  <canvas
                    ref={avatarSquareRef}
                    className="w-full h-full block"
                    aria-label="Logo Avatar hình vuông 1080px"
                  />
                </div>
                <span className="text-[11px] text-white/65 font-mono-nums">
                  Xuất gốc 1080 × 1080 px · PNG sắc nét
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#E3E6E1] bg-[#FAFBF9] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="text-xs text-[#4F574F]">
                Tự động căn giữa vùng an toàn tròn — không bị cắt chữ hay viền khi tải lên mạng xã hội.
              </div>
              <button
                type="button"
                disabled={!logo}
                onClick={() => void handleExportAvatar()}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141714] hover:bg-[#252B25] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải Avatar PNG</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: FAVICON & APP ICON PREVIEW */}
        {activeTab === "favicon" && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Browser Tab Preview */}
              <div className="rounded-xl border border-[#E3E6E1] bg-[#F4F6F3] p-4 flex flex-col gap-3">
                <span className="text-[11px] font-semibold text-[#4F574F]">
                  Hiển thị trên tab trình duyệt
                </span>
                <div className="rounded-lg bg-[#E4E7E2] p-1.5 pb-0">
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-t-lg bg-white border border-b-0 border-[#D5DAD3] max-w-[220px]">
                    <canvas
                      ref={tabCanvasRef}
                      className="w-4 h-4 shrink-0 block"
                      aria-label="Favicon 16px"
                    />
                    <span className="text-xs font-medium text-[#141714] truncate">
                      {cfg.appName || "ROAR COFFEE"}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-[#5E665E]">
                  Kiểm tra độ rõ nét của biểu tượng ở cỡ siêu nhỏ 16×16 & 32×32 px.
                </p>
              </div>

              {/* Mobile App Icon Preview */}
              <div className="rounded-xl border border-[#E3E6E1] bg-[#141714] p-4 flex items-center gap-4 text-white">
                <div className="flex flex-col items-center gap-1.5 shrink-0">
                  <div
                    className={`w-16 h-16 overflow-hidden shadow-md ${
                      cfg.bgStyle === "transparent" ? "checkerboard-stage rounded-2xl" : ""
                    }`}
                  >
                    <canvas
                      ref={iosCanvasRef}
                      className="w-full h-full block"
                      aria-label="iOS Apple Touch Icon 180px"
                    />
                  </div>
                  <span className="text-[11px] font-medium text-white/90 truncate max-w-[84px]">
                    {cfg.appName || "ROAR"}
                  </span>
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-semibold">
                    Biểu tượng màn hình chính iOS / Android
                  </span>
                  <p className="text-[11px] text-white/70 leading-relaxed">
                    Gồm đủ ảnh 180×180 (Apple Touch), 192×192 và 512×512 (PWA) kèm tệp khai báo{" "}
                    <span className="font-mono">site.webmanifest</span>.
                  </p>
                </div>
              </div>
            </div>

            {/* Crisp 512px Master + Size Breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-[150px_minmax(0,1fr)] gap-3 items-center">
              <div className="flex flex-col items-center gap-1.5 p-3 rounded-xl border border-[#E3E6E1] bg-[#F8F9F7]">
                <div
                  className={`w-24 h-24 overflow-hidden ${
                    cfg.bgStyle === "transparent" ? "checkerboard-stage rounded-xl" : ""
                  }`}
                >
                  <canvas ref={hdCanvasRef} className="w-full h-full block" />
                </div>
                <span className="text-[10px] font-mono-nums text-[#5E665E]">
                  Bản gốc 512 × 512 px
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {FAVICON_SIZES.map((item) => (
                  <div
                    key={item.filename}
                    className="px-2.5 py-2 rounded-lg border border-[#ECEEEB] bg-[#FAFBF9]"
                  >
                    <div className="text-xs font-mono-nums font-semibold text-[#141714]">
                      {item.size} × {item.size}
                    </div>
                    <div className="text-[10px] text-[#5E665E] truncate">{item.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ready-to-paste <head> HTML (Favicon + OG Thumbnail) */}
            <div className="rounded-xl border border-[#E3E6E1] bg-[#141714] text-[#E6EAE6] p-3 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#9BA39B]">
                <span>Mã gắn thẻ &lt;head&gt; (Favicon + OpenGraph Thumbnail)</span>
                <button
                  type="button"
                  onClick={() => void handleCopyHead()}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/18 text-white cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-3 h-3 text-[#4ADE80]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copied ? "Đã chép" : "Chép mã"}</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono text-[#D7E0D7] overflow-x-auto leading-relaxed">
                {headHtml}
              </pre>
            </div>
          </div>
        )}

        {/* TAB 3: SOCIAL / OG / YOUTUBE THUMBNAIL PREVIEW */}
        {activeTab === "thumbnail" && (
          <div className="flex flex-col gap-3">
            {/* Simulated Zalo / Facebook Share Card */}
            <div className="rounded-xl border border-[#DFE3DE] bg-[#F4F6F3] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] text-[#4F574F]">
                <span className="font-semibold">
                  Xem trước thẻ chia sẻ link (Zalo / Facebook / YouTube)
                </span>
                <span className="font-mono-nums">
                  {THUMBNAIL_DIMS[cfg.thumbSize].width} × {THUMBNAIL_DIMS[cfg.thumbSize].height} px
                </span>
              </div>

              <div className="rounded-xl overflow-hidden border border-[#D8DDD6] bg-white shadow-xs max-w-[680px] mx-auto w-full">
                <canvas
                  ref={thumbCanvasRef}
                  className="w-full h-auto block"
                  aria-label="Ảnh Thumbnail thương hiệu"
                />
                <div className="px-3.5 py-2.5 bg-[#FAFBF9] border-t border-[#ECEEEB]">
                  <div className="text-[10px] uppercase tracking-wider text-[#646D64] font-mono">
                    {cfg.thumbDomain || "roarcoffee.vn"}
                  </div>
                  <div className="text-xs font-semibold text-[#141714] truncate mt-0.5">
                    {cfg.thumbTitle || cfg.appName || "ROAR COFFEE"}
                  </div>
                  <div className="text-[11px] text-[#5E665E] truncate">
                    {cfg.thumbSubtitle || "Bộ nhận diện thương hiệu chính thức"}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E3E6E1] bg-[#FAFBF9] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="text-xs text-[#4F574F]">
                Ảnh Thumbnail tự động đồng bộ logo, màu nhận diện và ảnh nền đang chọn ở Xưởng hoạt ảnh.
              </div>
              <button
                type="button"
                disabled={!logo}
                onClick={() => void handleExportThumb()}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141714] hover:bg-[#252B25] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải Thumbnail PNG</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* RIGHT INSPECTOR */}
      <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          {/* Shared App / Brand Name */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold text-[#141714]">Tên Thương hiệu / Website</label>
            <input
              type="text"
              value={cfg.appName}
              onChange={(e) => setCfg((c) => ({ ...c, appName: e.target.value }))}
              placeholder="VD: ROAR COFFEE"
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
          </div>

          {/* Controls for Avatar & Favicon */}
          {activeTab !== "thumbnail" && (
            <>
              <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#141714]">Nền biểu tượng</span>
                <div className="grid grid-cols-2 gap-1">
                  {BG_STYLES.filter((b) =>
                    activeTab === "avatar" ? b.id !== "transparent" : true
                  ).map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setCfg((c) => ({ ...c, bgStyle: b.id }))}
                      className={`px-2 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                        cfg.bgStyle === b.id
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F]"
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>

              {activeTab === "avatar" && (
                <>
                  <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#141714]">Khung viền Avatar</span>
                    <div className="grid grid-cols-2 gap-1">
                      {AVATAR_BORDERS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setCfg((c) => ({ ...c, avatarBorder: b.id }))}
                          className={`px-2 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                            cfg.avatarBorder === b.id
                              ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                              : "border-[#E3E6E1] text-[#3F473F]"
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-xs font-semibold text-[#141714]">
                      Nhãn nổi góc dưới (để trống nếu tắt)
                    </label>
                    <input
                      type="text"
                      value={cfg.avatarBadgeText}
                      onChange={(e) => setCfg((c) => ({ ...c, avatarBadgeText: e.target.value }))}
                      placeholder="VD: OFFICIAL, MỚI, 2026"
                      maxLength={14}
                      className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                    />
                  </div>
                </>
              )}

              {activeTab === "favicon" && cfg.bgStyle !== "transparent" && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#141714]">Bo góc khung Favicon</span>
                  <div className="grid grid-cols-3 gap-1">
                    {SHAPES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setCfg((c) => ({ ...c, shape: s.id }))}
                        className={`px-1.5 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                          cfg.shape === s.id
                            ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                            : "border-[#E3E6E1] text-[#3F473F]"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Khoảng lề xung quanh Logo</span>
                  <span className="font-mono-nums text-[#4F574F]">
                    {Math.round(cfg.paddingFrac * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.04}
                  max={0.26}
                  step={0.02}
                  value={cfg.paddingFrac}
                  onChange={(e) => setCfg((c) => ({ ...c, paddingFrac: Number(e.target.value) }))}
                  className="studio-slider w-full"
                />
              </div>
            </>
          )}

          {/* Controls for Thumbnail */}
          {activeTab === "thumbnail" && (
            <>
              <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#141714]">Tỷ lệ Thumbnail</span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: "og", label: "Link Share 1200×630" },
                      { id: "youtube", label: "YouTube 1280×720" },
                    ] as Array<{ id: ThumbnailSizeId; label: string }>
                  ).map((sz) => (
                    <button
                      key={sz.id}
                      type="button"
                      onClick={() => setCfg((c) => ({ ...c, thumbSize: sz.id }))}
                      className={`px-2 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                        cfg.thumbSize === sz.id
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F]"
                      }`}
                    >
                      {sz.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#141714]">Phong cách nền</span>
                <div className="grid grid-cols-2 gap-1">
                  {THUMB_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setCfg((c) => ({ ...c, thumbStyle: st.id }))}
                      className={`px-2 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                        cfg.thumbStyle === st.id
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F]"
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                {cfg.thumbStyle === "bg-photo" && !activeBgImage && (
                  <p className="text-[10px] text-[#7A5B14]">
                    Chưa chọn ảnh nền ở Xưởng hoạt ảnh — đang dùng nền tối dự phòng.
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#141714]">Nhãn nổi bật phía trên</label>
                  <input
                    type="text"
                    value={cfg.thumbTag}
                    onChange={(e) => setCfg((c) => ({ ...c, thumbTag: e.target.value }))}
                    placeholder="VD: THƯƠNG HIỆU CHÍNH THỨC"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#141714]">Tiêu đề Thumbnail</label>
                  <input
                    type="text"
                    value={cfg.thumbTitle}
                    onChange={(e) => setCfg((c) => ({ ...c, thumbTitle: e.target.value }))}
                    placeholder="VD: ROAR COFFEE — Đậm Vị Rang Xay"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#141714]">Mô tả phụ</label>
                  <textarea
                    rows={2}
                    value={cfg.thumbSubtitle}
                    onChange={(e) => setCfg((c) => ({ ...c, thumbSubtitle: e.target.value }))}
                    placeholder="Mô tả ngắn gọn xuất hiện trên ảnh Thumbnail"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09] resize-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-semibold text-[#141714]">Tên miền / Kênh</label>
                  <input
                    type="text"
                    value={cfg.thumbDomain}
                    onChange={(e) => setCfg((c) => ({ ...c, thumbDomain: e.target.value }))}
                    placeholder="VD: roarcoffee.vn"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Bottom Primary Export CTA */}
        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!logo}
            onClick={() => void handleExportZip()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Archive className="w-4 h-4" />
            <span>Tải trọn bộ Avatar + Favicon + Thumb (.ZIP)</span>
          </button>
          {doneMsg && <p className="text-[11px] text-[#0D4F09]">{doneMsg}</p>}
        </div>
      </aside>
    </div>
  );
}
