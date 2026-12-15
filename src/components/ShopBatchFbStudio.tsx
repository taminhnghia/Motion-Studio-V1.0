import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Download,
  Flame,
  LayoutGrid,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { exportCanvasPng } from "../lib/logoImageLabEngine";
import {
  FB_ALBUM_LAYOUTS,
  FOODIE_PRESETS,
  MARKET_FRAME_TEMPLATES,
  createStarterShopPhotos,
  exportBatchFoodieZip,
  exportBatchFramedZip,
  exportFbAlbumZip,
  renderFbAlbumTiles,
  renderFoodieEnhancedCanvas,
  renderShopFramedCanvas,
  type FbAlbumConfig,
  type FbAlbumLayoutId,
  type FoodieGlowConfig,
  type FoodiePresetId,
  type MarketFrameConfig,
  type MarketFrameTemplateId,
  type ShopPhotoEntry,
} from "../lib/shopBatchFbEngine";

interface ShopBatchFbStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

type StudioTab = "market-frame" | "foodie" | "fb-album";

async function fileToShopPhoto(file: File): Promise<ShopPhotoEntry | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Load error"));
      el.src = url;
    });
    const thumb = document.createElement("canvas");
    thumb.width = 160;
    thumb.height = 160;
    const tctx = thumb.getContext("2d");
    if (tctx) tctx.drawImage(img, 0, 0, 160, 160);
    return {
      id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      thumbUrl: thumb.toDataURL("image/jpeg", 0.72),
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ShopBatchFbStudio({ logo, activeBrandName }: ShopBatchFbStudioProps) {
  const [tab, setTab] = useState<StudioTab>("market-frame");
  const [photos, setPhotos] = useState<ShopPhotoEntry[]>(() => createStarterShopPhotos());
  const [activeIdx, setActiveIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [compareBefore, setCompareBefore] = useState(false);

  const [frameCfg, setFrameCfg] = useState<MarketFrameConfig>(() => ({
    template: "shopee-sale",
    brandName: activeBrandName || "ROAR COFFEE",
    topBadge: "FREESHIP XTRA",
    campaignBanner: "MUA 2 TẶNG 1 · GIAO HỎA TỐC",
    salePrice: "39.000đ",
    originalPrice: "55.000đ",
    discountTag: "-30%",
    showLogo: true,
  }));

  const [foodieCfg, setFoodieCfg] = useState<FoodieGlowConfig>({
    preset: "warm-crispy",
    intensity: 85,
    dehaze: 22,
    appetiteWarmth: 18,
    crispness: 30,
  });

  const [fbCfg, setFbCfg] = useState<FbAlbumConfig>(() => ({
    layout: "1-top-3-bottom",
    brandName: activeBrandName || "ROAR COFFEE",
    heroTitle: "MENU MỚI MÙA HÈ · GIẢM 20%",
    heroSubtitle: "Giao nhanh 30 phút · Nhắn tin đặt ngay hôm nay",
    accentColor: "#0D4F09",
    tileCaptions: ["", "Cà Phê Muối 39K", "Matcha Uji 49K", "Bánh Nướng 35K", "Tote ROAR 149K"],
  }));

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!activeBrandName) return;
    setFrameCfg((p) => ({ ...p, brandName: activeBrandName }));
    setFbCfg((p) => ({ ...p, brandName: activeBrandName }));
  }, [activeBrandName]);

  const activePhoto = photos[Math.min(activeIdx, Math.max(0, photos.length - 1))] ?? photos[0];

  // Live preview render for Market Frame & Foodie tabs
  useEffect(() => {
    if (tab === "fb-album" || !activePhoto || !previewCanvasRef.current) return;
    const dst = previewCanvasRef.current;
    const rendered =
      tab === "market-frame"
        ? renderShopFramedCanvas(activePhoto.source, frameCfg, logo)
        : compareBefore
          ? renderFoodieEnhancedCanvas(
              activePhoto.source,
              { preset: "original", intensity: 0, dehaze: 0, appetiteWarmth: 0, crispness: 0 },
              900
            )
          : renderFoodieEnhancedCanvas(activePhoto.source, foodieCfg, 900);
    dst.width = rendered.width;
    dst.height = rendered.height;
    const ctx = dst.getContext("2d");
    if (ctx) ctx.drawImage(rendered, 0, 0);
  }, [tab, activePhoto, frameCfg, foodieCfg, logo, compareBefore]);

  // Live preview data URLs for Facebook Album Mockup
  const fbPreviewUrls = useMemo(() => {
    if (tab !== "fb-album") return [];
    const tiles = renderFbAlbumTiles(photos, fbCfg, logo);
    return tiles.map((c) => c.toDataURL("image/jpeg", 0.78));
  }, [tab, photos, fbCfg, logo]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const loaded: ShopPhotoEntry[] = [];
      for (const file of Array.from(files).slice(0, 30)) {
        const entry = await fileToShopPhoto(file);
        if (entry) loaded.push(entry);
      }
      if (loaded.length > 0) {
        setPhotos((prev) => {
          const isOnlyDemo = prev.every((p) => p.id.startsWith("demo-"));
          return isOnlyDemo ? loaded : [...prev, ...loaded].slice(0, 30);
        });
        setActiveIdx(0);
        setNotice(`Đã nạp ${loaded.length} ảnh sản phẩm — sẵn sàng xử lý hàng loạt!`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportCurrentPng = async () => {
    if (!activePhoto) return;
    if (tab === "market-frame") {
      const c = renderShopFramedCanvas(activePhoto.source, frameCfg, logo);
      await exportCanvasPng(c, `khung-san-${activePhoto.name.replace(/\.[^.]+$/, "")}.png`);
      setNotice("Đã tải ảnh đóng khung sắc nét!");
    } else if (tab === "foodie") {
      const c = renderFoodieEnhancedCanvas(activePhoto.source, foodieCfg, 1600);
      await exportCanvasPng(c, `foodie-${activePhoto.name.replace(/\.[^.]+$/, "")}.png`);
      setNotice("Đã tải ảnh chỉnh màu Foodie sắc nét!");
    }
  };

  const handleExportBatchZip = async () => {
    if (photos.length === 0) return;
    setBusy(true);
    try {
      if (tab === "market-frame") {
        await exportBatchFramedZip(photos, frameCfg, logo);
        setNotice(`Đã đóng khung đồng loạt ${photos.length} ảnh và tải gói ZIP!`);
      } else if (tab === "foodie") {
        await exportBatchFoodieZip(photos, foodieCfg);
        setNotice(`Đã chỉnh màu Foodie đồng loạt ${photos.length} ảnh và tải gói ZIP!`);
      } else {
        await exportFbAlbumZip(photos, fbCfg, logo);
        setNotice("Đã xuất trọn bộ Album Facebook đánh số 01→05 (.ZIP) đúng thứ tự đăng bài!");
      }
    } finally {
      setBusy(false);
    }
  };

  const currentFbLayout =
    FB_ALBUM_LAYOUTS.find((l) => l.id === fbCfg.layout) ?? FB_ALBUM_LAYOUTS[0];

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
      {/* Top Bar: 3 Tabs + Multi-Upload Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E3E6E1] rounded-xl overflow-x-auto no-scrollbar">
          {(
            [
              { id: "market-frame", label: "Khung Sàn Shopee/TikTok (Hàng loạt)", Icon: ShoppingBag },
              { id: "foodie", label: "Foodie & Shop Glow (Hàng loạt)", Icon: Flame },
              { id: "fb-album", label: "Album Facebook 4–5 Ảnh", Icon: LayoutGrid },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === id ? "bg-[#0D4F09] text-white" : "text-[#4F574F] hover:text-[#141714]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              void handleUploadFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Tải nhiều ảnh ({photos.length})
          </button>
          {notice && (
            <span className="hidden xl:inline text-xs font-medium text-[#0D4F09] bg-[#ECF5EB] border border-[#CBE2C8] px-2.5 py-1 rounded-lg">
              {notice}
            </span>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-3">
        {/* LEFT STAGE: Preview + Photo Queue Filmstrip */}
        <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3 lg:min-h-0">
          {tab === "fb-album" ? (
            /* Live Facebook Post Feed Mockup Preview */
            <div className="flex-1 min-h-[340px] bg-[#F2F4F0] rounded-xl border border-[#E3E6E1] p-4 flex items-center justify-center overflow-y-auto studio-scroll">
              <div className="w-full max-w-[490px] bg-white border border-[#DCE1DA] rounded-xl shadow-sm overflow-hidden">
                <div className="px-3.5 py-2.5 flex items-center gap-2.5 border-b border-[#EFEFED]">
                  <div className="w-8 h-8 rounded-full bg-[#0D4F09] text-white text-xs font-bold flex items-center justify-center">
                    {(fbCfg.brandName || "R").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#141714] truncate">
                      {fbCfg.brandName || "ROAR COFFEE"}
                    </div>
                    <div className="text-[10px] text-[#6E766E]">
                      Xem trước hiển thị bài đăng Facebook · {currentFbLayout.count} ảnh
                    </div>
                  </div>
                </div>

                {/* Exact Facebook Album Tile Arrangement */}
                <div className="p-1 bg-white">
                  {fbCfg.layout === "1-top-3-bottom" && (
                    <div className="space-y-1">
                      <img
                        src={fbPreviewUrls[0]}
                        alt="Ảnh chính #1"
                        className="w-full aspect-[3/2] object-cover rounded-sm"
                      />
                      <div className="grid grid-cols-3 gap-1">
                        {[1, 2, 3].map((i) => (
                          <img
                            key={i}
                            src={fbPreviewUrls[i]}
                            alt={`Ảnh #${i + 1}`}
                            className="w-full aspect-square object-cover rounded-sm"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {fbCfg.layout === "1-left-3-right" && (
                    <div className="grid grid-cols-[2fr_1fr] gap-1">
                      <img
                        src={fbPreviewUrls[0]}
                        alt="Ảnh chính #1"
                        className="w-full h-full object-cover rounded-sm"
                      />
                      <div className="grid grid-rows-3 gap-1">
                        {[1, 2, 3].map((i) => (
                          <img
                            key={i}
                            src={fbPreviewUrls[i]}
                            alt={`Ảnh #${i + 1}`}
                            className="w-full aspect-square object-cover rounded-sm"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {fbCfg.layout === "2-top-3-bottom" && (
                    <div className="space-y-1">
                      <div className="grid grid-cols-2 gap-1">
                        {[0, 1].map((i) => (
                          <img
                            key={i}
                            src={fbPreviewUrls[i]}
                            alt={`Ảnh #${i + 1}`}
                            className="w-full aspect-square object-cover rounded-sm"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {[2, 3, 4].map((i) => (
                          <img
                            key={i}
                            src={fbPreviewUrls[i]}
                            alt={`Ảnh #${i + 1}`}
                            className="w-full aspect-square object-cover rounded-sm"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {fbCfg.layout === "4-grid" && (
                    <div className="grid grid-cols-2 gap-1">
                      {[0, 1, 2, 3].map((i) => (
                        <img
                          key={i}
                          src={fbPreviewUrls[i]}
                          alt={`Ảnh #${i + 1}`}
                          className="w-full aspect-square object-cover rounded-sm"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Single / Batch Stage Canvas */
            <>
              <div className="flex items-center justify-between text-xs text-[#5E665E]">
                <span className="font-semibold text-[#141714]">
                  {tab === "market-frame"
                    ? `Xem trước ảnh ${activeIdx + 1}/${photos.length} · Khung tự áp cho toàn bộ ảnh`
                    : `Xem trước bộ lọc Foodie ${activeIdx + 1}/${photos.length}`}
                </span>
                {tab === "foodie" && (
                  <button
                    type="button"
                    onMouseDown={() => setCompareBefore(true)}
                    onMouseUp={() => setCompareBefore(false)}
                    onMouseLeave={() => setCompareBefore(false)}
                    onClick={() => setCompareBefore((v) => !v)}
                    className={`px-2.5 min-h-[28px] text-[11px] font-semibold rounded-lg border cursor-pointer ${
                      compareBefore
                        ? "bg-[#141714] text-white border-[#141714]"
                        : "bg-[#FAFBF9] text-[#2C332C] border-[#DCE1DA]"
                    }`}
                  >
                    {compareBefore ? "Đang xem Ảnh Gốc" : "So sánh Trước / Sau"}
                  </button>
                )}
              </div>
              <div className="flex-1 min-h-[300px] bg-[#ECEFE9] rounded-xl border border-[#E3E6E1] p-4 flex items-center justify-center overflow-hidden">
                <canvas
                  ref={previewCanvasRef}
                  className="max-w-full max-h-[410px] object-contain rounded-lg shadow-md"
                />
              </div>
            </>
          )}

          {/* Filmstrip Queue of Loaded Product Photos */}
          <div className="flex items-center gap-2 overflow-x-auto studio-scroll pt-1 shrink-0">
            {photos.map((p, idx) => (
              <div key={p.id} className="relative shrink-0 group">
                <button
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`w-14 h-14 rounded-lg overflow-hidden border-2 cursor-pointer block ${
                    idx === activeIdx
                      ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/20"
                      : "border-[#DCE1DA] opacity-80 hover:opacity-100"
                  }`}
                >
                  <img src={p.thumbUrl} alt={p.name} className="w-full h-full object-cover" />
                </button>
                <span className="absolute bottom-0.5 left-0.5 px-1 text-[9px] font-bold bg-[#141714]/80 text-white rounded">
                  #{idx + 1}
                </span>
                {photos.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhotos((prev) => prev.filter((item) => item.id !== p.id));
                      setActiveIdx((i) => Math.max(0, Math.min(i, photos.length - 2)));
                    }}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#B42318] text-white hidden group-hover:flex items-center justify-center cursor-pointer"
                    title="Xóa ảnh"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* RIGHT INSPECTOR */}
        <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3.5 lg:min-h-0 overflow-y-auto studio-scroll">
          {tab === "market-frame" && (
            <>
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                  1. Chọn khung sàn thương mại
                </div>
                <div className="space-y-1">
                  {MARKET_FRAME_TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setFrameCfg((p) => ({ ...p, template: t.id as MarketFrameTemplateId }))
                      }
                      className={`w-full text-left px-3 min-h-[34px] text-xs font-medium rounded-lg border flex items-center justify-between cursor-pointer ${
                        frameCfg.template === t.id
                          ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                          : "bg-white border-[#DCE1DA] text-[#2C332C]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: t.primary }}
                        />
                        {t.label}
                      </span>
                      <span className="text-[10px] opacity-70">{t.ratio}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                  2. Nội dung chiến dịch & Giá
                </div>
                <input
                  type="text"
                  value={frameCfg.topBadge}
                  onChange={(e) => setFrameCfg((p) => ({ ...p, topBadge: e.target.value }))}
                  placeholder="Nhãn góc trái (VD: FREESHIP XTRA)"
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={frameCfg.campaignBanner}
                  onChange={(e) => setFrameCfg((p) => ({ ...p, campaignBanner: e.target.value }))}
                  placeholder="Thông điệp dưới cùng..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={frameCfg.salePrice}
                    onChange={(e) => setFrameCfg((p) => ({ ...p, salePrice: e.target.value }))}
                    placeholder="Giá sale"
                    className="px-2 min-h-[34px] text-xs font-mono bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                  />
                  <input
                    type="text"
                    value={frameCfg.originalPrice}
                    onChange={(e) => setFrameCfg((p) => ({ ...p, originalPrice: e.target.value }))}
                    placeholder="Giá gốc"
                    className="px-2 min-h-[34px] text-xs font-mono bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                  />
                  <input
                    type="text"
                    value={frameCfg.discountTag}
                    onChange={(e) => setFrameCfg((p) => ({ ...p, discountTag: e.target.value }))}
                    placeholder="-30%"
                    className="px-2 min-h-[34px] text-xs font-mono bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#2C332C] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={frameCfg.showLogo}
                    onChange={(e) => setFrameCfg((p) => ({ ...p, showLogo: e.target.checked }))}
                    className="w-4 h-4 accent-[#0D4F09]"
                  />
                  Gắn dấu Logo thương hiệu lên ảnh sản phẩm
                </label>
              </div>
            </>
          )}

          {tab === "foodie" && (
            <>
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                  Bộ lọc chuyên dụng cho Quán & Shop
                </div>
                <div className="space-y-1">
                  {FOODIE_PRESETS.map((pr) => (
                    <button
                      key={pr.id}
                      type="button"
                      onClick={() =>
                        setFoodieCfg((p) => ({ ...p, preset: pr.id as FoodiePresetId }))
                      }
                      className={`w-full text-left px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                        foodieCfg.preset === pr.id
                          ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09]"
                          : "bg-white border-[#DCE1DA] text-[#2C332C]"
                      }`}
                    >
                      <div className="text-xs font-semibold">{pr.label}</div>
                      <div className="text-[11px] opacity-75">{pr.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Cường độ bộ lọc</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {foodieCfg.intensity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={foodieCfg.intensity}
                    onChange={(e) =>
                      setFoodieCfg((p) => ({ ...p, intensity: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Khử sương mờ (Dehaze)</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {foodieCfg.dehaze}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={foodieCfg.dehaze}
                    onChange={(e) =>
                      setFoodieCfg((p) => ({ ...p, dehaze: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Sắc ấm ngon mắt</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {foodieCfg.appetiteWarmth > 0 ? `+${foodieCfg.appetiteWarmth}` : foodieCfg.appetiteWarmth}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-30}
                    max={50}
                    value={foodieCfg.appetiteWarmth}
                    onChange={(e) =>
                      setFoodieCfg((p) => ({ ...p, appetiteWarmth: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Độ giòn / Nét bề mặt</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {foodieCfg.crispness}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={foodieCfg.crispness}
                    onChange={(e) =>
                      setFoodieCfg((p) => ({ ...p, crispness: Number(e.target.value) }))
                    }
                    className="w-full studio-slider"
                  />
                </div>
              </div>
            </>
          )}

          {tab === "fb-album" && (
            <>
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                  1. Chọn bố cục vàng Facebook
                </div>
                <div className="space-y-1">
                  {FB_ALBUM_LAYOUTS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() =>
                        setFbCfg((p) => ({ ...p, layout: l.id as FbAlbumLayoutId }))
                      }
                      className={`w-full text-left px-3 min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer ${
                        fbCfg.layout === l.id
                          ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                          : "bg-white border-[#DCE1DA] text-[#2C332C]"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                  2. Tiêu đề ảnh chính (#1) & Giá từng ô
                </div>
                <input
                  type="text"
                  value={fbCfg.heroTitle}
                  onChange={(e) => setFbCfg((p) => ({ ...p, heroTitle: e.target.value }))}
                  placeholder="Tiêu đề lớn trên ảnh #1..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={fbCfg.heroSubtitle}
                  onChange={(e) => setFbCfg((p) => ({ ...p, heroSubtitle: e.target.value }))}
                  placeholder="Dòng mô tả ngắn..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#3A423A]">Màu viền & nhãn đồng bộ</span>
                  <input
                    type="color"
                    value={fbCfg.accentColor}
                    onChange={(e) => setFbCfg((p) => ({ ...p, accentColor: e.target.value }))}
                    className="w-10 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                  />
                </div>
                {Array.from({ length: currentFbLayout.count - 1 }).map((_, i) => {
                  const slotIdx = i + 1;
                  return (
                    <input
                      key={slotIdx}
                      type="text"
                      value={fbCfg.tileCaptions[slotIdx] || ""}
                      onChange={(e) => {
                        const next = [...fbCfg.tileCaptions] as [
                          string,
                          string,
                          string,
                          string,
                          string,
                        ];
                        next[slotIdx] = e.target.value;
                        setFbCfg((p) => ({ ...p, tileCaptions: next }));
                      }}
                      placeholder={`Nhãn giá ảnh #${slotIdx + 1}...`}
                      className="w-full px-2.5 min-h-[32px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                    />
                  );
                })}
              </div>
            </>
          )}

          {/* Primary Export Actions */}
          <div className="space-y-2 pt-2 mt-auto">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportBatchZip()}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
            >
              {tab === "fb-album" ? (
                <Sparkles className="w-4 h-4" />
              ) : (
                <Archive className="w-4 h-4" />
              )}
              {busy
                ? "Đang xử lý hàng loạt..."
                : tab === "fb-album"
                  ? `Xuất Album ${currentFbLayout.count} ảnh Facebook (.ZIP)`
                  : `Xử lý & Tải trọn bộ ${photos.length} ảnh (.ZIP)`}
            </button>
            {tab !== "fb-album" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportCurrentPng()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[36px] text-xs font-semibold text-[#141714] bg-[#F4F5F2] hover:bg-[#E7ECE6] border border-[#DCE1DA] rounded-xl cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#0D4F09]" />
                Tải riêng ảnh đang xem (PNG)
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
