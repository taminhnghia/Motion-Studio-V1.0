import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Download,
  Grid2x2,
  Grid3x3,
  ImagePlus,
  LayoutGrid,
  Printer,
  Sparkles,
  Upload,
  UserSquare2,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import { createProDemoPhotoCanvas } from "../lib/proPhotoLabEngine";
import { createStarterSceneCanvas } from "../lib/pdfExifPosterEngine";
import {
  COLLAGE_LAYOUTS,
  COLLAGE_RATIOS,
  DUOTONE_PALETTES,
  ID_BG_COLORS,
  ID_PHOTO_SIZES,
  createDemoPortraitCanvas,
  exportIdPhotoPrintSheet,
  exportInstagramGridZip,
  getIgGridDims,
  renderArtPrintCanvas,
  renderCollageCanvas,
  renderIdPhotoCanvas,
  type ArtPrintConfig,
  type ArtPrintMode,
  type CollageConfig,
  type CollageLayoutId,
  type CollageRatioId,
  type IdBgColorId,
  type IdPhotoConfig,
  type IdPhotoSizeId,
  type IgGridPresetId,
} from "../lib/artPrintCollageIdEngine";

interface ArtPrintCollageIdStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

type StudioTab = "art-print" | "collage" | "id-ig";

export function ArtPrintCollageIdStudio({
  logo,
  activeBrandName,
}: ArtPrintCollageIdStudioProps) {
  const brandTitle = activeBrandName || "ROAR COFFEE";
  const demoPhoto = useMemo(
    () => createProDemoPhotoCanvas(logo, brandTitle),
    [logo, brandTitle]
  );
  const demoPortrait = useMemo(() => createDemoPortraitCanvas(), []);

  const [tab, setTab] = useState<StudioTab>("art-print");
  const [subTabIdIg, setSubTabIdIg] = useState<"id-photo" | "ig-grid">("id-photo");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // --- TAB 1: AUTO WHITE BALANCE & ARTISTIC PRINT ---
  const [artPhoto, setArtPhoto] = useState<HTMLImageElement | null>(null);
  const [artCfg, setArtCfg] = useState<ArtPrintConfig>({
    mode: "risograph",
    awbStrength: 45,
    darkColor: "#0D4F09",
    lightColor: "#F2994A",
    dotSize: 8,
    risoOffset: 6,
    contrastBoost: 14,
  });
  const artCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const artFileRef = useRef<HTMLInputElement | null>(null);

  // --- TAB 2: SMART 4K MAGAZINE COLLAGE ---
  const [collagePhotos, setCollagePhotos] = useState<
    Array<{ id: string; source: HTMLImageElement | HTMLCanvasElement; previewUrl: string }>
  >(() => {
    const c1 = createStarterSceneCanvas("espresso-warm", 800, 1000, brandTitle);
    const c2 = createStarterSceneCanvas("cream-editorial", 800, 1000, brandTitle);
    const c3 = createStarterSceneCanvas("forest-luxury", 800, 1000, brandTitle);
    const c4 = createStarterSceneCanvas("night-roast", 800, 1000, brandTitle);
    return [c1, c2, c3, c4].map((c, idx) => ({
      id: `cdemo-${idx}`,
      source: c,
      previewUrl: c.toDataURL("image/jpeg", 0.65),
    }));
  });
  const [collageCfg, setCollageCfg] = useState<CollageConfig>({
    layout: "mag-left-hero",
    ratio: "4:5",
    gapPx: 18,
    radiusPx: 14,
    bgColor: "#FAF9F5",
    title: `${brandTitle.toUpperCase()} LOOKBOOK`,
    subtitle: "Bộ sưu tập mới nhất · 2026",
    showBeforeAfterLabels: true,
    showBrandLogo: true,
  });
  const collageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const collageFileRef = useRef<HTMLInputElement | null>(null);

  // --- TAB 3: ID PHOTO 300 DPI & INSTAGRAM GRID ---
  const [portraitPhoto, setPortraitPhoto] = useState<HTMLImageElement | null>(null);
  const [idCfg, setIdCfg] = useState<IdPhotoConfig>({
    size: "3x4",
    bgMode: "blue-std",
    bgTolerance: 36,
    zoom: 1.0,
    offsetX: 0,
    offsetY: 0,
    brightenFace: 6,
  });
  const [igPhoto, setIgPhoto] = useState<HTMLImageElement | null>(null);
  const [igPreset, setIgPreset] = useState<IgGridPresetId>("3x3");

  const idCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const igCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitFileRef = useRef<HTMLInputElement | null>(null);
  const igFileRef = useRef<HTMLInputElement | null>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  // Render Tab 1: Art Print Preview
  useEffect(() => {
    if (tab !== "art-print") return;
    const timer = window.setTimeout(() => {
      const target = artCanvasRef.current;
      if (!target) return;
      const out = renderArtPrintCanvas(artPhoto ?? demoPhoto, artCfg, 860);
      target.width = out.width;
      target.height = out.height;
      target.getContext("2d")?.drawImage(out, 0, 0);
    }, 30);
    return () => window.clearTimeout(timer);
  }, [tab, artPhoto, demoPhoto, artCfg]);

  // Render Tab 2: Collage Preview
  useEffect(() => {
    if (tab !== "collage") return;
    const target = collageCanvasRef.current;
    if (!target) return;
    const out = renderCollageCanvas(
      collagePhotos.map((p) => p.source),
      collageCfg,
      logo,
      0.38
    );
    target.width = out.width;
    target.height = out.height;
    target.getContext("2d")?.drawImage(out, 0, 0);
  }, [tab, collagePhotos, collageCfg, logo]);

  // Render Tab 3A: ID Photo Preview
  useEffect(() => {
    if (tab !== "id-ig" || subTabIdIg !== "id-photo") return;
    const target = idCanvasRef.current;
    if (!target) return;
    const out = renderIdPhotoCanvas(portraitPhoto ?? demoPortrait, idCfg, true);
    target.width = out.width;
    target.height = out.height;
    target.getContext("2d")?.drawImage(out, 0, 0);
  }, [tab, subTabIdIg, portraitPhoto, demoPortrait, idCfg]);

  // Render Tab 3B: Instagram Grid Preview with Reverse Post Numbers
  useEffect(() => {
    if (tab !== "id-ig" || subTabIdIg !== "ig-grid") return;
    const target = igCanvasRef.current;
    if (!target) return;
    const { cols, rows } = getIgGridDims(igPreset);
    const cell = 240;
    const W = cols * cell;
    const H = rows * cell;
    target.width = W;
    target.height = H;
    const ctx = target.getContext("2d");
    if (!ctx) return;

    const src = igPhoto ?? demoPhoto;
    const iw = src instanceof HTMLImageElement ? src.naturalWidth || src.width : src.width;
    const ih = src instanceof HTMLImageElement ? src.naturalHeight || src.height : src.height;
    const sc = Math.max(W / Math.max(1, iw), H / Math.max(1, ih));
    const dw = iw * sc;
    const dh = ih * sc;
    ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);

    // Draw grid lines + upload order badges (bottom-right = Đăng 1 -> top-left = Đăng N)
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 4;
    for (let c = 1; c < cols; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cell, 0);
      ctx.lineTo(c * cell, H);
      ctx.stroke();
    }
    for (let r = 1; r < rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * cell);
      ctx.lineTo(W, r * cell);
      ctx.stroke();
    }

    let order = 1;
    for (let r = rows - 1; r >= 0; r--) {
      for (let c = cols - 1; c >= 0; c--) {
        const bx = c * cell + 14;
        const by = r * cell + 14;
        ctx.fillStyle = "rgba(13,79,9,0.88)";
        ctx.fillRect(bx, by, 86, 30);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = '700 14px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`Đăng #${order}`, bx + 43, by + 16);
        order++;
      }
    }
  }, [tab, subTabIdIg, igPhoto, demoPhoto, igPreset]);

  const loadUploadedImage = async (file: File | undefined): Promise<HTMLImageElement | null> => {
    if (!file || !file.type.startsWith("image/")) return null;
    const u = URL.createObjectURL(file);
    urlsRef.current.push(u);
    try {
      return await loadImageElement(u);
    } catch {
      return null;
    }
  };

  const handleUploadCollageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: Array<{ id: string; source: HTMLImageElement; previewUrl: string }> = [];
    for (const f of Array.from(files).slice(0, 9)) {
      if (!f.type.startsWith("image/")) continue;
      const u = URL.createObjectURL(f);
      urlsRef.current.push(u);
      try {
        const img = await loadImageElement(u);
        added.push({
          id: `cp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          source: img,
          previewUrl: u,
        });
      } catch {
        // Ignore
      }
    }
    if (added.length > 0) {
      setCollagePhotos((prev) => {
        const onlyDemo = prev.every((p) => p.id.startsWith("cdemo-"));
        return onlyDemo ? added : [...prev, ...added].slice(0, 9);
      });
      setNotice(`Đã thêm ${added.length} ảnh vào bố cục Collage 4K.`);
    }
  };

  const handleExportArtPrint = () => {
    const full = renderArtPrintCanvas(artPhoto ?? demoPhoto, artCfg, 2000);
    full.toBlob((blob) => {
      if (!blob) return;
      downloadBlobFile(blob, `art-print-${artCfg.mode}.png`);
      setNotice(`Đã tải tranh in sắc nét (${full.width}×${full.height}px) chuẩn in áo/túi/poster.`);
    }, "image/png");
  };

  const handleExportCollage4K = () => {
    const full = renderCollageCanvas(
      collagePhotos.map((p) => p.source),
      collageCfg,
      logo,
      1.0
    );
    full.toBlob(
      (blob) => {
        if (!blob) return;
        downloadBlobFile(blob, `collage-${collageCfg.layout}-${collageCfg.ratio}.jpg`);
        setNotice(`Đã xuất bảng Collage 4K sắc nét (${full.width}×${full.height}px).`);
      },
      "image/jpeg",
      0.95
    );
  };

  const handleExportSingleId = () => {
    const clean = renderIdPhotoCanvas(portraitPhoto ?? demoPortrait, idCfg, false);
    clean.toBlob(
      (blob) => {
        if (!blob) return;
        downloadBlobFile(blob, `anh-the-${idCfg.size}-300dpi.jpg`);
        setNotice(`Đã tải 1 ảnh thẻ chuẩn ${idCfg.size} cm (300 DPI).`);
      },
      "image/jpeg",
      0.96
    );
  };

  const handleExportIgGridZip = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const count = await exportInstagramGridZip(igPhoto ?? demoPhoto, igPreset, brandTitle);
      setNotice(
        `Đã cắt thành ${count} ô vuông 1080×1080 đánh số sẵn thứ tự đăng Instagram (buoc-01 → buoc-0${count}).`
      );
    } catch {
      setNotice("Không thể cắt lưới Instagram.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
      {/* Top Studio Tabs */}
      <div className="bg-white border border-[#E3E6E1] rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-1 p-0.5 bg-[#F4F5F2] border border-[#E3E6E1] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setTab("art-print");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              tab === "art-print"
                ? "bg-[#0D4F09] text-white"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Khử ám & In Nghệ thuật
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("collage");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              tab === "collage"
                ? "bg-[#0D4F09] text-white"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Collage Tạp chí 4K
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("id-ig");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              tab === "id-ig"
                ? "bg-[#0D4F09] text-white"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <UserSquare2 className="w-3.5 h-3.5" />
            Ảnh thẻ 300 DPI & Lưới IG
          </button>
        </div>

        <span className="text-xs text-[#5E665E]">
          {tab === "art-print"
            ? "Cứu ảnh ám vàng đèn quán & tạo tranh Duotone, Halftone CMYK, Risograph"
            : tab === "collage"
              ? "Ghép 2–9 ảnh Lookbook / Before-After xuất 4K siêu nét"
              : "Đổi nền ảnh thẻ 3×4 / 4×6 trải tờ in 4R-A4 & cắt lưới 9 ô Instagram"}
        </span>
      </div>

      {notice && (
        <div className="px-3 py-1.5 text-xs font-medium text-[#0D4F09] bg-[#ECF5EB] border border-[#C6DFC4] rounded-lg shrink-0">
          {notice}
        </div>
      )}

      {/* ==================== TAB 1: ARTISTIC PRINT & AUTO WHITE BALANCE ==================== */}
      {tab === "art-print" && (
        <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-3">
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3 flex flex-col gap-2 lg:min-h-0">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#141714]">Xem trước bản in nghệ thuật</span>
              <div>
                <input
                  ref={artFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const img = await loadUploadedImage(e.target.files?.[0]);
                    if (img) setArtPhoto(img);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => artFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold text-[#141714] bg-[#FAFBF9] hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#0D4F09]" />
                  Tải ảnh của bạn
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-[340px] bg-[#161A17] rounded-xl border border-[#2B332D] flex items-center justify-center p-3 overflow-hidden">
              <canvas
                ref={artCanvasRef}
                className="max-w-full max-h-full object-contain rounded-md shadow-lg"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-4 lg:min-h-0 overflow-y-auto studio-scroll">
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#141714]">Phong cách xử lý & In nghệ thuật</div>
              <div className="grid grid-cols-1 gap-1.5">
                {(
                  [
                    { id: "clean-awb", label: "Cứu ảnh & Khử ám màu (Auto White Balance)" },
                    { id: "duotone", label: "Tranh Duotone Spotify (2 Tông màu)" },
                    { id: "risograph", label: "In lụa Risograph 2 Màu lệch bản" },
                    { id: "halftone-cmyk", label: "Lưới chấm Báo in 4 Màu CMYK" },
                    { id: "halftone-mono", label: "Lưới chấm Halftone Đơn sắc" },
                    { id: "sketch", label: "Tranh phác thảo nét chì / Khắc gỗ" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setArtCfg((p) => ({ ...p, mode: m.id as ArtPrintMode }))}
                    className={`text-left px-3 min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                      artCfg.mode === m.id
                        ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                        : "bg-white border-[#DCE1DA] text-[#2C332C] hover:bg-[#FAFBF9]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <hr className="border-[#E3E6E1]" />

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#3A423A]">Khử ám vàng / xanh tự động (AWB)</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">{artCfg.awbStrength}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={artCfg.awbStrength}
                  onChange={(e) => setArtCfg((p) => ({ ...p, awbStrength: Number(e.target.value) }))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#3A423A]">Độ tương phản bản in</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">
                    {artCfg.contrastBoost > 0 ? `+${artCfg.contrastBoost}` : artCfg.contrastBoost}
                  </span>
                </div>
                <input
                  type="range"
                  min={-20}
                  max={50}
                  value={artCfg.contrastBoost}
                  onChange={(e) => setArtCfg((p) => ({ ...p, contrastBoost: Number(e.target.value) }))}
                  className="w-full studio-slider"
                />
              </div>

              {(artCfg.mode === "halftone-mono" || artCfg.mode === "halftone-cmyk") && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Cỡ hạt lưới chấm (Dot Size)</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">{artCfg.dotSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={14}
                    value={artCfg.dotSize}
                    onChange={(e) => setArtCfg((p) => ({ ...p, dotSize: Number(e.target.value) }))}
                    className="w-full studio-slider"
                  />
                </div>
              )}

              {artCfg.mode === "risograph" && (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Độ lệch bản in lụa (Offset)</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">{artCfg.risoOffset}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={14}
                    value={artCfg.risoOffset}
                    onChange={(e) => setArtCfg((p) => ({ ...p, risoOffset: Number(e.target.value) }))}
                    className="w-full studio-slider"
                  />
                </div>
              )}

              {artCfg.mode !== "clean-awb" && artCfg.mode !== "halftone-cmyk" && (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1 text-xs">
                      <span className="block text-[#3A423A]">Mực màu tối / Chính</span>
                      <input
                        type="color"
                        value={artCfg.darkColor}
                        onChange={(e) => setArtCfg((p) => ({ ...p, darkColor: e.target.value }))}
                        className="w-full h-8 rounded border border-[#DCE1DA] cursor-pointer"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="block text-[#3A423A]">Mực màu sáng / Giấy</span>
                      <input
                        type="color"
                        value={artCfg.lightColor}
                        onChange={(e) => setArtCfg((p) => ({ ...p, lightColor: e.target.value }))}
                        className="w-full h-8 rounded border border-[#DCE1DA] cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {DUOTONE_PALETTES.map((pal) => (
                      <button
                        key={pal.label}
                        type="button"
                        onClick={() =>
                          setArtCfg((p) => ({ ...p, darkColor: pal.dark, lightColor: pal.light }))
                        }
                        className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium bg-[#FAFBF9] border border-[#DCE1DA] rounded-md text-[#141714] cursor-pointer"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: pal.dark }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: pal.light }}
                        />
                        {pal.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportArtPrint}
              className="mt-auto w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Xuất bản in nghệ thuật PNG sắc nét
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: 4K MAGAZINE COLLAGE & BEFORE/AFTER ==================== */}
      {tab === "collage" && (
        <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-3">
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3 flex flex-col gap-2.5 lg:min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {collagePhotos.map((p, idx) => (
                  <img
                    key={p.id}
                    src={p.previewUrl}
                    alt={`Ảnh ${idx + 1}`}
                    className="w-10 h-10 rounded-md object-cover border border-[#DCE1DA] shrink-0"
                  />
                ))}
              </div>
              <div>
                <input
                  ref={collageFileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadCollageFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => collageFileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Chọn 2–9 ảnh ghép
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[340px] bg-[#EFF2EE] rounded-xl border border-[#E3E6E1] flex items-center justify-center p-3 overflow-hidden">
              <canvas
                ref={collageCanvasRef}
                className="max-w-full max-h-full object-contain rounded-lg shadow-md"
              />
            </div>
          </div>

          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3.5 lg:min-h-0 overflow-y-auto studio-scroll">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#141714]">Chọn bố cục Tạp chí / Trước–Sau</div>
              <div className="grid grid-cols-1 gap-1 max-h-[200px] overflow-y-auto studio-scroll pr-0.5">
                {COLLAGE_LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setCollageCfg((p) => ({ ...p, layout: l.id as CollageLayoutId }))}
                    className={`text-left px-3 min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                      collageCfg.layout === l.id
                        ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                        : "bg-white border-[#DCE1DA] text-[#2C332C]"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {COLLAGE_RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setCollageCfg((p) => ({ ...p, ratio: r.id as CollageRatioId }))}
                  className={`min-h-[30px] text-[11px] font-semibold rounded-lg border cursor-pointer ${
                    collageCfg.ratio === r.id
                      ? "bg-[#141714] text-white border-[#141714]"
                      : "bg-white text-[#2C332C] border-[#DCE1DA]"
                  }`}
                >
                  {r.label.split(" ")[0]}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={collageCfg.title}
                onChange={(e) => setCollageCfg((p) => ({ ...p, title: e.target.value }))}
                placeholder="Tiêu đề Tạp chí / Lookbook..."
                className="w-full px-2.5 min-h-[34px] text-xs font-semibold bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
              />
              <input
                type="text"
                value={collageCfg.subtitle}
                onChange={(e) => setCollageCfg((p) => ({ ...p, subtitle: e.target.value }))}
                placeholder="Mô tả phụ / Hotline / Giá..."
                className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#3A423A]">Khoảng cách</span>
                  <span className="font-semibold text-[#0D4F09]">{collageCfg.gapPx}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={44}
                  value={collageCfg.gapPx}
                  onChange={(e) => setCollageCfg((p) => ({ ...p, gapPx: Number(e.target.value) }))}
                  className="w-full studio-slider"
                />
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[#3A423A]">Bo góc ảnh</span>
                  <span className="font-semibold text-[#0D4F09]">{collageCfg.radiusPx}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={36}
                  value={collageCfg.radiusPx}
                  onChange={(e) => setCollageCfg((p) => ({ ...p, radiusPx: Number(e.target.value) }))}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#3A423A]">Màu nền trang</span>
              <div className="flex items-center gap-1.5">
                {["#FAF9F5", "#FFFFFF", "#141714", "#0D4F09", "#F2E8DC"].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCollageCfg((p) => ({ ...p, bgColor: hex }))}
                    className={`w-6 h-6 rounded-full border cursor-pointer ${
                      collageCfg.bgColor === hex ? "ring-2 ring-[#0D4F09] ring-offset-1" : "border-black/20"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between text-xs font-medium text-[#2C332C] cursor-pointer">
              <span>Hiện nhãn TRƯỚC / SAU (bố cục 2 ảnh)</span>
              <input
                type="checkbox"
                checked={collageCfg.showBeforeAfterLabels}
                onChange={(e) =>
                  setCollageCfg((p) => ({ ...p, showBeforeAfterLabels: e.target.checked }))
                }
                className="w-4 h-4 accent-[#0D4F09]"
              />
            </label>

            <label className="flex items-center justify-between text-xs font-medium text-[#2C332C] cursor-pointer">
              <span>Gắn Logo thương hiệu góc phải</span>
              <input
                type="checkbox"
                checked={collageCfg.showBrandLogo}
                onChange={(e) => setCollageCfg((p) => ({ ...p, showBrandLogo: e.target.checked }))}
                className="w-4 h-4 accent-[#0D4F09]"
              />
            </label>

            <button
              type="button"
              onClick={handleExportCollage4K}
              className="mt-auto w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Xuất bảng Collage 4K siêu nét
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: ID PHOTO 300 DPI & INSTAGRAM 9-TILE GRID ==================== */}
      {tab === "id-ig" && (
        <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E3E6E1] rounded-xl self-start shrink-0">
            <button
              type="button"
              onClick={() => setSubTabIdIg("id-photo")}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold rounded-lg cursor-pointer ${
                subTabIdIg === "id-photo"
                  ? "bg-[#141714] text-white"
                  : "text-[#4F574F] hover:text-[#141714]"
              }`}
            >
              <UserSquare2 className="w-3.5 h-3.5" />
              Ảnh thẻ 3×4 / 4×6 (In 300 DPI)
            </button>
            <button
              type="button"
              onClick={() => setSubTabIdIg("ig-grid")}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold rounded-lg cursor-pointer ${
                subTabIdIg === "ig-grid"
                  ? "bg-[#141714] text-white"
                  : "text-[#4F574F] hover:text-[#141714]"
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
              Cắt lưới 9 Ô Instagram (.ZIP)
            </button>
          </div>

          {subTabIdIg === "id-photo" ? (
            <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-3">
              <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-2.5 lg:min-h-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#141714]">
                    Canh khuôn mặt vào khung oval nét đứt (ẩn khi xuất in)
                  </span>
                  <div>
                    <input
                      ref={portraitFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const img = await loadUploadedImage(e.target.files?.[0]);
                        if (img) setPortraitPhoto(img);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => portraitFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Tải ảnh chân dung
                    </button>
                  </div>
                </div>
                <div className="flex-1 min-h-[320px] bg-[#EFF2EE] rounded-xl border border-[#E3E6E1] flex items-center justify-center p-4">
                  <canvas
                    ref={idCanvasRef}
                    className="max-h-[420px] max-w-full object-contain rounded-md shadow-md border-4 border-white"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3.5 lg:min-h-0 overflow-y-auto studio-scroll">
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#141714]">1. Kích thước chuẩn quốc tế</div>
                  <div className="space-y-1">
                    {ID_PHOTO_SIZES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setIdCfg((p) => ({ ...p, size: s.id as IdPhotoSizeId }))}
                        className={`w-full text-left px-3 min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer flex items-center justify-between ${
                          idCfg.size === s.id
                            ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                            : "bg-white border-[#DCE1DA] text-[#2C332C]"
                        }`}
                      >
                        <span>{s.label}</span>
                        <span className="text-[10px] opacity-75 tabular-nums">
                          {s.pxW}×{s.pxH}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#141714]">2. Tự động đổi màu nền ảnh thẻ</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ID_BG_COLORS.map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setIdCfg((p) => ({ ...p, bgMode: bg.id as IdBgColorId }))}
                        className={`flex items-center gap-1.5 px-2.5 min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                          idCfg.bgMode === bg.id
                            ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                            : "bg-white border-[#DCE1DA] text-[#2C332C]"
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                          style={{
                            backgroundColor: bg.hex === "transparent" ? "#E5E7EB" : bg.hex,
                          }}
                        />
                        <span className="truncate">{bg.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {idCfg.bgMode !== "original" && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#3A423A]">Ngưỡng tách nền (Tolerance)</span>
                        <span className="font-semibold text-[#0D4F09]">{idCfg.bgTolerance}</span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={85}
                        value={idCfg.bgTolerance}
                        onChange={(e) =>
                          setIdCfg((p) => ({ ...p, bgTolerance: Number(e.target.value) }))
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#3A423A]">Thu phóng khuôn mặt</span>
                      <span className="font-semibold text-[#0D4F09]">{Math.round(idCfg.zoom * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={220}
                      value={Math.round(idCfg.zoom * 100)}
                      onChange={(e) =>
                        setIdCfg((p) => ({ ...p, zoom: Number(e.target.value) / 100 }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <span className="text-[11px] text-[#3A423A]">Dịch trái / phải</span>
                      <input
                        type="range"
                        min={-35}
                        max={35}
                        value={idCfg.offsetX}
                        onChange={(e) =>
                          setIdCfg((p) => ({ ...p, offsetX: Number(e.target.value) }))
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] text-[#3A423A]">Dịch lên / xuống</span>
                      <input
                        type="range"
                        min={-35}
                        max={35}
                        value={idCfg.offsetY}
                        onChange={(e) =>
                          setIdCfg((p) => ({ ...p, offsetY: Number(e.target.value) }))
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#3A423A]">Làm sáng da mặt tự nhiên</span>
                      <span className="font-semibold text-[#0D4F09]">+{idCfg.brightenFace}</span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={30}
                      value={idCfg.brightenFace}
                      onChange={(e) =>
                        setIdCfg((p) => ({ ...p, brightenFace: Number(e.target.value) }))
                      }
                      className="w-full studio-slider"
                    />
                  </div>
                </div>

                <div className="mt-auto space-y-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      exportIdPhotoPrintSheet(portraitPhoto ?? demoPortrait, idCfg, "4r");
                      setNotice("Đã tải tờ in 4R (10×15cm 300 DPI) — mang ra tiệm rửa ảnh siêu rẻ!");
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    Trải tờ in 10×15cm (4R · 300 DPI)
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        exportIdPhotoPrintSheet(portraitPhoto ?? demoPortrait, idCfg, "a4");
                        setNotice("Đã tải tờ in A4 (300 DPI) xếp kín ảnh thẻ có vạch cắt.");
                      }}
                      className="min-h-[34px] text-xs font-semibold text-[#141714] bg-[#F4F5F2] hover:bg-[#E7ECE6] border border-[#DCE1DA] rounded-lg cursor-pointer"
                    >
                      Trải tờ A4
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSingleId}
                      className="min-h-[34px] text-xs font-semibold text-[#141714] bg-white hover:bg-[#F4F5F2] border border-[#DCE1DA] rounded-lg cursor-pointer"
                    >
                      Tải 1 ảnh đơn
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* SUB-TAB B: INSTAGRAM 9-TILE GRID SLICER */
            <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-3">
              <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-2.5 lg:min-h-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#141714]">
                    Thứ tự đăng ngược chuẩn Instagram (Đăng #1 trước → Đăng cuối cùng góc trên trái)
                  </span>
                  <div>
                    <input
                      ref={igFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const img = await loadUploadedImage(e.target.files?.[0]);
                        if (img) setIgPhoto(img);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => igFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Chọn ảnh cắt lưới
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-[320px] bg-[#161A17] rounded-xl border border-[#2B332D] flex items-center justify-center p-4">
                  <canvas
                    ref={igCanvasRef}
                    className="max-h-[430px] max-w-full object-contain rounded-md shadow-lg"
                  />
                </div>
              </div>

              <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-4 lg:min-h-0">
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#141714]">Chọn kiểu lưới Instagram</div>
                  {(
                    [
                      { id: "3x3", label: "3×3 Lưới Vuông Khổng Lồ (9 ảnh)" },
                      { id: "3x2", label: "3×2 Lưới Ngang Toàn Cảnh (6 ảnh)" },
                      { id: "3x1", label: "3×1 Dải Banner Ngang (3 ảnh)" },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setIgPreset(g.id as IgGridPresetId)}
                      className={`w-full text-left px-3 min-h-[38px] text-xs font-medium rounded-xl border flex items-center gap-2 cursor-pointer ${
                        igPreset === g.id
                          ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                          : "bg-white border-[#DCE1DA] text-[#2C332C]"
                      }`}
                    >
                      <Grid2x2 className="w-4 h-4 shrink-0" />
                      {g.label}
                    </button>
                  ))}
                </div>

                <p className="text-xs text-[#5E665E] leading-relaxed">
                  Mỗi ô được xuất chuẩn <strong>1080×1080px</strong> và đánh số sẵn{" "}
                  <code>buoc-01</code> đến <code>buoc-09</code>. Bạn chỉ cần đăng đúng theo số thứ
                  tự từ 1 lên để trang Instagram tự ráp thành một bức tranh khổng lồ liền mạch.
                </p>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleExportIgGridZip()}
                  className="mt-auto w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  <Archive className="w-4 h-4" />
                  {busy ? "Đang cắt lưới..." : "Cắt & Tải gói lưới Instagram (.ZIP)"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
