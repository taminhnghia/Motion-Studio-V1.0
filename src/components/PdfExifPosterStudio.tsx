import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookmarkPlus,
  Download,
  FileText,
  ImagePlus,
  MessageSquare,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Type,
  Upload,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  BUILTIN_POSTER_TEMPLATES,
  POSTER_RATIOS,
  SALES_BADGE_PRESETS,
  STARTER_SCENES,
  buildMultiPagePdfBlob,
  createStarterSceneCanvas,
  deleteSavedPosterTemplate,
  exportExifFreeZip,
  loadSavedPosterTemplates,
  renderQuickPosterCanvas,
  savePosterTemplate,
  type CleanImageFormat,
  type LayerBounds,
  type PdfPageMode,
  type PdfPhotoItem,
  type PosterLayer,
  type PosterRatioId,
  type PosterTemplateEntry,
  type StarterSceneId,
} from "../lib/pdfExifPosterEngine";

interface PdfExifPosterStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

function formatKb(bytes: number): string {
  if (bytes <= 0) return "Mẫu";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function PdfExifPosterStudio({ logo, activeBrandName }: PdfExifPosterStudioProps) {
  const brandTitle = activeBrandName || "ROAR COFFEE";
  const [mode, setMode] = useState<"pdf-exif" | "poster">("pdf-exif");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /* ---------------- MODE 1: MULTI-IMAGE TO PDF & EXIF STRIPPER ---------------- */
  const [pdfItems, setPdfItems] = useState<PdfPhotoItem[]>(() => {
    const c1 = createStarterSceneCanvas("espresso-warm", 1080, 1440, brandTitle, "MENU ĐỒ UỐNG · TRANG 1");
    const c2 = createStarterSceneCanvas("cream-editorial", 1080, 1440, brandTitle, "BẢNG GIÁ COMBO · TRANG 2");
    return [
      {
        id: "demo-1",
        name: "trang-1-menu.jpg",
        source: c1,
        previewUrl: c1.toDataURL("image/jpeg", 0.72),
        rotationDeg: 0,
        originalBytes: 0,
      },
      {
        id: "demo-2",
        name: "trang-2-bao-gia.jpg",
        source: c2,
        previewUrl: c2.toDataURL("image/jpeg", 0.72),
        rotationDeg: 0,
        originalBytes: 0,
      },
    ];
  });
  const [pageMode, setPageMode] = useState<PdfPageMode>("a4-portrait");
  const [marginPx, setMarginPx] = useState<number>(48);
  const [showPageNumbers, setShowPageNumbers] = useState<boolean>(true);
  const [brandFooter, setBrandFooter] = useState<string>(brandTitle);
  const [jpegQuality, setJpegQuality] = useState<number>(88);
  const [cleanFormat, setCleanFormat] = useState<CleanImageFormat>("image/jpeg");

  const pdfFileInputRef = useRef<HTMLInputElement | null>(null);
  const pdfUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    setBrandFooter(brandTitle);
  }, [brandTitle]);

  useEffect(() => {
    const urls = pdfUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const handleUploadPdfPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setNotice(null);
    const nextItems: PdfPhotoItem[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      const url = URL.createObjectURL(file);
      pdfUrlsRef.current.push(url);
      try {
        const img = await loadImageElement(url);
        nextItems.push({
          id: `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          source: img,
          previewUrl: url,
          rotationDeg: 0,
          originalBytes: file.size,
        });
      } catch {
        // Ignore broken files
      }
    }
    if (nextItems.length > 0) {
      setPdfItems((prev) => {
        const onlyDemos = prev.every((item) => item.id.startsWith("demo-"));
        return onlyDemos ? nextItems : [...prev, ...nextItems];
      });
      setNotice(`Đã thêm ${nextItems.length} ảnh. Kéo thứ tự, xoay hoặc xuất PDF ngay.`);
    }
  };

  const handleMovePdfItem = (idx: number, dir: -1 | 1) => {
    setPdfItems((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [picked] = copy.splice(idx, 1);
      copy.splice(target, 0, picked);
      return copy;
    });
  };

  const handleRotatePdfItem = (id: string) => {
    setPdfItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, rotationDeg: (((item.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270) }
          : item
      )
    );
  };

  const handleDeletePdfItem = (id: string) => {
    setPdfItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleExportPdf = async () => {
    if (pdfItems.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const blob = await buildMultiPagePdfBlob(pdfItems, {
        pageMode,
        marginPx,
        showPageNumbers,
        brandFooter,
        jpegQuality: jpegQuality / 100,
      });
      const slug = brandTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "catalog";
      downloadBlobFile(blob, `${slug}-${pdfItems.length}-trang.pdf`);
      setNotice(
        `Đã xuất file PDF ${pdfItems.length} trang (${formatKb(blob.size)}) chuẩn gửi Zalo & in ấn.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Không thể ghép file PDF.");
    } finally {
      setBusy(false);
    }
  };

  const handleExportCleanExif = async () => {
    if (pdfItems.length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const { count, totalOutBytes } = await exportExifFreeZip(
        pdfItems,
        cleanFormat,
        jpegQuality / 100
      );
      setNotice(
        `Đã xóa sạch 100% vị trí GPS, thông số máy ảnh & EXIF cho ${count} ảnh (${formatKb(totalOutBytes)}).`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Không thể xóa EXIF.");
    } finally {
      setBusy(false);
    }
  };

  /* ---------------- MODE 2: QUICK POSTER & TYPOGRAPHY LAYER STUDIO ---------------- */
  const [posterRatio, setPosterRatio] = useState<PosterRatioId>("4:5");
  const [posterScene, setPosterScene] = useState<StarterSceneId>("espresso-warm");
  const [posterBgPhoto, setPosterBgPhoto] = useState<HTMLImageElement | null>(null);
  const [posterOverlay, setPosterOverlay] = useState<number>(35);
  const [layers, setLayers] = useState<PosterLayer[]>(() => BUILTIN_POSTER_TEMPLATES[0].layers);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    BUILTIN_POSTER_TEMPLATES[0].layers[2]?.id ?? null
  );
  const [savedTemplates, setSavedTemplates] = useState<PosterTemplateEntry[]>(() =>
    loadSavedPosterTemplates()
  );
  const [templateNameInput, setTemplateNameInput] = useState("");

  const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const posterBgInputRef = useRef<HTMLInputElement | null>(null);
  const posterBgUrlRef = useRef<string | null>(null);
  const boundsRef = useRef<LayerBounds[]>([]);
  const dragStateRef = useRef<{
    layerId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (posterBgUrlRef.current) URL.revokeObjectURL(posterBgUrlRef.current);
    };
  }, []);

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? null,
    [layers, selectedLayerId]
  );

  // Live canvas render for Quick Poster
  useEffect(() => {
    if (mode !== "poster") return;
    const { canvas, bounds } = renderQuickPosterCanvas({
      ratio: posterRatio,
      bgPhoto: posterBgPhoto,
      scene: posterScene,
      overlayOpacity: posterOverlay,
      layers,
      logo,
      selectedLayerId,
      brandName: brandTitle,
    });
    boundsRef.current = bounds;
    const target = posterCanvasRef.current;
    if (!target) return;
    target.width = canvas.width;
    target.height = canvas.height;
    const ctx = target.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(canvas, 0, 0);
    }
  }, [mode, posterRatio, posterBgPhoto, posterScene, posterOverlay, layers, logo, selectedLayerId, brandTitle]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = posterCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
    const py = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
    return { px, py, w: canvas.width, h: canvas.height };
  };

  const handlePosterPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    // Hit test top-most layer first
    const hitList = [...boundsRef.current].reverse();
    const hit = hitList.find(
      (b) => Math.abs(pt.px - b.cx) <= b.halfW && Math.abs(pt.py - b.cy) <= b.halfH
    );
    if (hit) {
      setSelectedLayerId(hit.id);
      dragStateRef.current = {
        layerId: hit.id,
        offsetX: pt.px - hit.cx,
        offsetY: pt.py - hit.cy,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      setSelectedLayerId(null);
    }
  };

  const handlePosterPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const pt = getCanvasPoint(e);
    if (!pt) return;
    const nx = Math.max(0.05, Math.min(0.95, (pt.px - drag.offsetX) / pt.w));
    const ny = Math.max(0.05, Math.min(0.95, (pt.py - drag.offsetY) / pt.h));
    setLayers((prev) =>
      prev.map((l) => (l.id === drag.layerId ? { ...l, x: nx, y: ny } : l))
    );
  };

  const handlePosterPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  const addPosterLayer = (kind: PosterLayer["kind"], preset?: { label: string; color: string; bgColor: string }) => {
    const id = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const nextLayer: PosterLayer =
      kind === "badge"
        ? {
            id,
            kind: "badge",
            text: preset?.label || "GIẢM 50%",
            x: 0.72,
            y: 0.28,
            scale: 1,
            rotationDeg: 8,
            color: preset?.color || "#FFFFFF",
            bgColor: preset?.bgColor || "#D92D20",
            fontSize: 44,
          }
        : kind === "bubble"
          ? {
              id,
              kind: "bubble",
              text: "Inbox ngay để nhận ưu đãi!",
              x: 0.5,
              y: 0.72,
              scale: 1,
              rotationDeg: 0,
              color: "#141714",
              bgColor: "#FFFFFF",
              fontSize: 34,
            }
          : kind === "arrow"
            ? {
                id,
                kind: "arrow",
                text: "",
                x: 0.5,
                y: 0.58,
                scale: 1,
                rotationDeg: 0,
                color: "#FDE047",
                bgColor: "transparent",
                fontSize: 40,
              }
            : kind === "logo"
              ? {
                  id,
                  kind: "logo",
                  text: "LOGO",
                  x: 0.5,
                  y: 0.16,
                  scale: 0.9,
                  rotationDeg: 0,
                  color: "#FFFFFF",
                  bgColor: "transparent",
                  fontSize: 48,
                }
              : {
                  id,
                  kind: "text",
                  text: "TIÊU ĐỀ NỔI BẬT",
                  x: 0.5,
                  y: 0.5,
                  scale: 1,
                  rotationDeg: 0,
                  color: "#FFFFFF",
                  bgColor: "transparent",
                  fontSize: 68,
                };
    setLayers((prev) => [...prev, nextLayer]);
    setSelectedLayerId(id);
  };

  const updateSelectedLayer = (patch: Partial<PosterLayer>) => {
    if (!selectedLayerId) return;
    setLayers((prev) =>
      prev.map((l) => (l.id === selectedLayerId ? { ...l, ...patch } : l))
    );
  };

  const deleteSelectedLayer = () => {
    if (!selectedLayerId) return;
    setLayers((prev) => prev.filter((l) => l.id !== selectedLayerId));
    setSelectedLayerId(null);
  };

  const applyTemplate = (tpl: PosterTemplateEntry) => {
    setPosterRatio(tpl.ratio);
    setPosterScene(tpl.scene);
    setPosterOverlay(tpl.overlayOpacity);
    setLayers(tpl.layers.map((l) => ({ ...l })));
    setSelectedLayerId(tpl.layers[0]?.id ?? null);
    setNotice(`Đã áp dụng mẫu "${tpl.name}". Kéo trực tiếp các chữ & nhãn trên ảnh để chỉnh.`);
  };

  const handleSaveUserTemplate = () => {
    const cleanName = templateNameInput.trim() || `Mẫu Poster ${savedTemplates.length + 1}`;
    const entry: PosterTemplateEntry = {
      id: `utpl_${Date.now().toString(36)}`,
      name: cleanName,
      ratio: posterRatio,
      scene: posterScene,
      overlayOpacity: posterOverlay,
      layers: layers.map((l) => ({ ...l })),
    };
    setSavedTemplates(savePosterTemplate(entry));
    setTemplateNameInput("");
    setNotice(`Đã lưu mẫu "${cleanName}" vào máy để tái sử dụng lần sau.`);
  };

  const handleUploadPosterBg = async (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    if (posterBgUrlRef.current) URL.revokeObjectURL(posterBgUrlRef.current);
    const url = URL.createObjectURL(file);
    posterBgUrlRef.current = url;
    try {
      const img = await loadImageElement(url);
      setPosterBgPhoto(img);
      setNotice(`Đã thay ảnh nền "${file.name}".`);
    } catch {
      setNotice("Không thể đọc ảnh nền đã chọn.");
    }
  };

  const handleExportPosterPng = () => {
    const { canvas } = renderQuickPosterCanvas({
      ratio: posterRatio,
      bgPhoto: posterBgPhoto,
      scene: posterScene,
      overlayOpacity: posterOverlay,
      layers,
      logo,
      selectedLayerId: null, // hide selection frame on export
      brandName: brandTitle,
    });
    canvas.toBlob((blob) => {
      if (!blob) return;
      const slug = brandTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "poster";
      downloadBlobFile(blob, `${slug}-poster-${posterRatio.replace(":", "x")}.png`);
      setNotice(`Đã tải ảnh Poster PNG sắc nét (${canvas.width}×${canvas.height}px).`);
    }, "image/png");
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E3E6E1] rounded-xl px-3 py-2 shrink-0">
        <div className="inline-flex items-center gap-1 p-0.5 bg-[#F4F5F2] border border-[#E3E6E1] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode("pdf-exif");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              mode === "pdf-exif"
                ? "bg-[#0D4F09] text-white"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Ghép PDF & Xóa EXIF/GPS
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("poster");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              mode === "poster"
                ? "bg-[#0D4F09] text-white"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Thiết kế Poster Canva Mini
          </button>
        </div>

        <span className="text-xs text-[#5E665E]">
          {mode === "pdf-exif"
            ? "Ghép nhiều ảnh thành 1 file PDF & xóa sạch tọa độ GPS bảo mật 100% offline"
            : "Kéo thả chữ, nhãn FREESHIP / GIẢM 50%, bong bóng & logo trực tiếp trên ảnh"}
        </span>
      </div>

      {notice && (
        <div className="px-3 py-2 text-xs font-medium text-[#0D4F09] bg-[#ECF5EB] border border-[#C6DFC4] rounded-lg shrink-0">
          {notice}
        </div>
      )}

      {/* ==================== MODE 1: MULTI-IMAGE TO PDF & EXIF STRIPPER ==================== */}
      {mode === "pdf-exif" ? (
        <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-3">
          {/* Left: Ordered Image Strip */}
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#141714]">
                  Danh sách trang ảnh ({pdfItems.length})
                </h2>
                <p className="text-xs text-[#5E665E]">
                  Sắp xếp thứ tự lên/xuống hoặc xoay 90° trước khi xuất PDF hoặc xóa EXIF/GPS.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={pdfFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadPdfPhotos(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => pdfFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Tải nhiều ảnh lên
                </button>
                {pdfItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPdfItems([])}
                    className="px-2.5 min-h-[34px] text-xs font-medium text-[#5E665E] hover:text-[#B42318] border border-[#DCE1DA] rounded-lg cursor-pointer transition-colors"
                  >
                    Xóa hết
                  </button>
                )}
              </div>
            </div>

            {pdfItems.length === 0 ? (
              <button
                type="button"
                onClick={() => pdfFileInputRef.current?.click()}
                className="flex-1 min-h-[260px] flex flex-col items-center justify-center gap-2 border-2 border-dashed border-[#D3D9D1] hover:border-[#0D4F09] rounded-xl bg-[#FAFBF9] text-[#5E665E] cursor-pointer transition-colors"
              >
                <Upload className="w-7 h-7 text-[#0D4F09]" />
                <span className="text-sm font-semibold text-[#141714]">
                  Chọn ảnh Menu, Báo giá, CMND/Hồ sơ hoặc Ảnh sản phẩm
                </span>
                <span className="text-xs">Hỗ trợ chọn nhiều ảnh cùng lúc (JPG, PNG, WebP)</span>
              </button>
            ) : (
              <div className="flex-1 overflow-y-auto studio-scroll pr-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 content-start">
                {pdfItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="border border-[#E3E6E1] rounded-xl bg-[#FAFBF9] p-2.5 flex flex-col gap-2"
                  >
                    <div className="relative aspect-[3/4] bg-[#EFF2EE] rounded-lg overflow-hidden flex items-center justify-center">
                      <img
                        src={item.previewUrl}
                        alt={item.name}
                        style={{ transform: `rotate(${item.rotationDeg}deg)` }}
                        className="max-w-full max-h-full object-contain transition-transform duration-150"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 text-[11px] font-bold bg-[#141714]/80 text-white rounded-md tabular-nums">
                        Trang {idx + 1}
                      </span>
                      {item.rotationDeg !== 0 && (
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 text-[10px] font-semibold bg-[#0D4F09] text-white rounded-md tabular-nums">
                          {item.rotationDeg}°
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-1 text-xs">
                      <span className="truncate font-medium text-[#141714]" title={item.name}>
                        {item.name}
                      </span>
                      <span className="text-[11px] text-[#5E665E] shrink-0 tabular-nums">
                        {formatKb(item.originalBytes)}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMovePdfItem(idx, -1)}
                        className="min-h-[30px] flex items-center justify-center bg-white border border-[#DCE1DA] rounded-md text-[#2C332C] hover:bg-[#EFF2EE] disabled:opacity-40 cursor-pointer"
                        title="Đưa lên trang trước"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pdfItems.length - 1}
                        onClick={() => handleMovePdfItem(idx, 1)}
                        className="min-h-[30px] flex items-center justify-center bg-white border border-[#DCE1DA] rounded-md text-[#2C332C] hover:bg-[#EFF2EE] disabled:opacity-40 cursor-pointer"
                        title="Đưa xuống trang sau"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRotatePdfItem(item.id)}
                        className="min-h-[30px] flex items-center justify-center bg-white border border-[#DCE1DA] rounded-md text-[#2C332C] hover:bg-[#EFF2EE] cursor-pointer"
                        title="Xoay 90°"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePdfItem(item.id)}
                        className="min-h-[30px] flex items-center justify-center bg-white border border-[#DCE1DA] rounded-md text-[#B42318] hover:bg-[#FEF3F2] cursor-pointer"
                        title="Xóa trang"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Export Settings for PDF & EXIF Stripper */}
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-4 lg:min-h-0 overflow-y-auto studio-scroll">
            {/* Section A: PDF Export */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0D4F09]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#141714]">
                  1. Xuất file PDF nhiều trang
                </h3>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#3A423A]">Khổ giấy PDF</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "a4-portrait", label: "A4 Dọc" },
                      { id: "a4-landscape", label: "A4 Ngang" },
                      { id: "fit-image", label: "Vừa ảnh" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPageMode(opt.id)}
                      className={`min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                        pageMode === opt.id
                          ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                          : "bg-white text-[#2C332C] border-[#DCE1DA] hover:bg-[#F4F5F2]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#3A423A]">Lề trắng quanh ảnh</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">{marginPx}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={8}
                  value={marginPx}
                  onChange={(e) => setMarginPx(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#3A423A]">Chất lượng nén</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">{jpegQuality}%</span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={96}
                  step={1}
                  value={jpegQuality}
                  onChange={(e) => setJpegQuality(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>

              <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#2C332C] cursor-pointer">
                <span>Đánh số trang & chân trang</span>
                <input
                  type="checkbox"
                  checked={showPageNumbers}
                  onChange={(e) => setShowPageNumbers(e.target.checked)}
                  className="w-4 h-4 accent-[#0D4F09]"
                />
              </label>

              {showPageNumbers && (
                <input
                  type="text"
                  value={brandFooter}
                  onChange={(e) => setBrandFooter(e.target.value)}
                  placeholder="Tên thương hiệu chân trang..."
                  className="w-full px-3 min-h-[36px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              )}

              <button
                type="button"
                disabled={busy || pdfItems.length === 0}
                onClick={() => void handleExportPdf()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                {busy ? "Đang ghép PDF..." : `Xuất file PDF (${pdfItems.length} trang)`}
              </button>
            </div>

            <hr className="border-[#E3E6E1]" />

            {/* Section B: Privacy EXIF / GPS Stripper */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0D4F09]" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#141714]">
                  2. Xóa sạch vị trí GPS & EXIF bảo mật
                </h3>
              </div>
              <p className="text-xs text-[#5E665E] leading-relaxed">
                Loại bỏ hoàn toàn tọa độ nhà riêng/kho hàng (GPS), tên điện thoại, ngày giờ chụp
                nhúng trong ảnh trước khi đăng Facebook, Shopee hay gửi khách.
              </p>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "image/jpeg", label: "JPG sạch" },
                    { id: "image/webp", label: "WebP nhẹ" },
                    { id: "image/png", label: "PNG gốc" },
                  ] as const
                ).map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setCleanFormat(fmt.id)}
                    className={`min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                      cleanFormat === fmt.id
                        ? "bg-[#141714] text-white border-[#141714]"
                        : "bg-white text-[#2C332C] border-[#DCE1DA] hover:bg-[#F4F5F2]"
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={busy || pdfItems.length === 0}
                onClick={() => void handleExportCleanExif()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] text-xs font-semibold text-[#141714] bg-[#F4F5F2] hover:bg-[#E7ECE6] border border-[#D4DBD2] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
              >
                <ShieldCheck className="w-4 h-4 text-[#0D4F09]" />
                {pdfItems.length <= 1
                  ? "Xóa EXIF/GPS & Tải ảnh sạch"
                  : `Xóa EXIF/GPS tất cả (${pdfItems.length} ảnh .ZIP)`}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ==================== MODE 2: QUICK POSTER CANVA MINI ==================== */
        <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)_320px] gap-3">
          {/* Left Rail: Templates, Background & Quick Add Elements */}
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-4 lg:min-h-0 overflow-y-auto studio-scroll">
            {/* Add Elements */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                Thêm lớp thiết kế
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => addPosterLayer("text")}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold bg-[#FAFBF9] hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg text-[#141714] cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5 text-[#0D4F09]" />
                  Thêm chữ
                </button>
                <button
                  type="button"
                  onClick={() => addPosterLayer("logo")}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold bg-[#FAFBF9] hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg text-[#141714] cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#0D4F09]" />
                  Thêm Logo
                </button>
                <button
                  type="button"
                  onClick={() => addPosterLayer("bubble")}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold bg-[#FAFBF9] hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg text-[#141714] cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#0D4F09]" />
                  Bong bóng
                </button>
                <button
                  type="button"
                  onClick={() => addPosterLayer("arrow")}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold bg-[#FAFBF9] hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg text-[#141714] cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5 text-[#0D4F09]" />
                  Mũi tên
                </button>
              </div>
            </div>

            {/* Sales Stickers */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                <Tag className="w-3.5 h-3.5" />
                Nhãn dán bán hàng
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {SALES_BADGE_PRESETS.map((badge) => (
                  <button
                    key={badge.label}
                    type="button"
                    onClick={() => addPosterLayer("badge", badge)}
                    style={{ backgroundColor: badge.bgColor, color: badge.color }}
                    className="px-2 min-h-[30px] text-[11px] font-bold rounded-md cursor-pointer hover:opacity-90 transition-opacity truncate"
                  >
                    + {badge.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Background Photo / Scene */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                Ảnh nền Poster
              </div>
              <input
                ref={posterBgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handleUploadPosterBg(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => posterBgInputRef.current?.click()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold bg-white hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg text-[#141714] cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#0D4F09]" />
                  Tải ảnh nền
                </button>
                {posterBgPhoto && (
                  <button
                    type="button"
                    onClick={() => setPosterBgPhoto(null)}
                    className="px-2.5 min-h-[34px] text-xs text-[#B42318] border border-[#DCE1DA] rounded-lg cursor-pointer"
                  >
                    Bỏ ảnh
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {STARTER_SCENES.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setPosterBgPhoto(null);
                      setPosterScene(sc.id);
                    }}
                    className={`flex items-center gap-1.5 px-2 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                      !posterBgPhoto && posterScene === sc.id
                        ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09]"
                        : "border-[#DCE1DA] bg-white text-[#2C332C]"
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-sm border border-black/10 shrink-0"
                      style={{ backgroundColor: sc.swatch }}
                    />
                    <span className="truncate">{sc.label}</span>
                  </button>
                ))}
              </div>

              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#4F574F]">Lớp phủ tối giúp chữ rõ</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">{posterOverlay}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={75}
                  value={posterOverlay}
                  onChange={(e) => setPosterOverlay(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            {/* Templates (Built-in + Saved) */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                Mẫu có sẵn & Đã lưu
              </div>
              <div className="space-y-1.5">
                {BUILTIN_POSTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="w-full text-left px-2.5 py-2 text-xs font-medium bg-[#FAFBF9] hover:bg-[#ECF5EB] border border-[#E3E6E1] rounded-lg text-[#141714] cursor-pointer transition-colors flex items-center justify-between"
                  >
                    <span className="truncate">{tpl.name}</span>
                    <span className="text-[10px] font-semibold text-[#5E665E]">{tpl.ratio}</span>
                  </button>
                ))}
                {savedTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="flex items-center gap-1 bg-white border border-[#DCE1DA] rounded-lg pr-1"
                  >
                    <button
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="flex-1 text-left px-2.5 py-2 text-xs font-medium text-[#0D4F09] truncate cursor-pointer"
                    >
                      {tpl.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedTemplates(deleteSavedPosterTemplate(tpl.id))}
                      className="p-1 text-[#7A837A] hover:text-[#B42318] cursor-pointer"
                      title="Xóa mẫu"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Center Stage: Interactive Drag-and-Drop Poster Canvas */}
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3 flex flex-col gap-2.5 lg:min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-0.5 bg-[#F4F5F2] border border-[#E3E6E1] rounded-lg">
                {POSTER_RATIOS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setPosterRatio(r.id)}
                    className={`px-2.5 min-h-[28px] text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                      posterRatio === r.id
                        ? "bg-[#0D4F09] text-white"
                        : "text-[#4F574F] hover:text-[#141714]"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#5E665E]">
                Chạm & kéo trực tiếp lớp chữ/nhãn trên ảnh
              </span>
            </div>

            <div className="flex-1 min-h-[340px] bg-[#F2F4F0] rounded-xl border border-[#E3E6E1] flex items-center justify-center p-3 overflow-hidden">
              <canvas
                ref={posterCanvasRef}
                onPointerDown={handlePosterPointerDown}
                onPointerMove={handlePosterPointerMove}
                onPointerUp={handlePosterPointerUp}
                onPointerCancel={handlePosterPointerUp}
                className="max-w-full max-h-full object-contain rounded-lg shadow-sm touch-none cursor-grab active:cursor-grabbing"
              />
            </div>
          </div>

          {/* Right Rail: Layer Inspector + Save Template + Export PNG */}
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-4 lg:min-h-0 overflow-y-auto studio-scroll">
            {selectedLayer ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D4F09]">
                    Chỉnh lớp đang chọn
                  </span>
                  <button
                    type="button"
                    onClick={deleteSelectedLayer}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#B42318] bg-[#FEF3F2] hover:bg-[#FEE4E2] rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Xóa lớp
                  </button>
                </div>

                {selectedLayer.kind !== "logo" && selectedLayer.kind !== "arrow" && (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[#3A423A]">
                      Nội dung chữ (nhấn Enter để xuống dòng)
                    </label>
                    <textarea
                      rows={3}
                      value={selectedLayer.text}
                      onChange={(e) => updateSelectedLayer({ text: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09] resize-none"
                    />
                  </div>
                )}

                {selectedLayer.kind !== "logo" && selectedLayer.kind !== "arrow" && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#3A423A]">Cỡ chữ</span>
                      <span className="font-semibold text-[#0D4F09] tabular-nums">
                        {selectedLayer.fontSize}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={140}
                      value={selectedLayer.fontSize}
                      onChange={(e) => updateSelectedLayer({ fontSize: Number(e.target.value) })}
                      className="w-full studio-slider"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Tỷ lệ phóng to / thu nhỏ</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {Math.round(selectedLayer.scale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={220}
                    value={Math.round(selectedLayer.scale * 100)}
                    onChange={(e) =>
                      updateSelectedLayer({ scale: Number(e.target.value) / 100 })
                    }
                    className="w-full studio-slider"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Góc xoay</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {selectedLayer.rotationDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedLayer.rotationDeg}
                    onChange={(e) =>
                      updateSelectedLayer({ rotationDeg: Number(e.target.value) })
                    }
                    className="w-full studio-slider"
                  />
                </div>

                {selectedLayer.kind !== "logo" && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <label className="space-y-1 text-xs">
                      <span className="block text-[#3A423A]">Màu chữ / icon</span>
                      <input
                        type="color"
                        value={
                          /^#[0-9a-fA-F]{6}$/.test(selectedLayer.color)
                            ? selectedLayer.color
                            : "#FFFFFF"
                        }
                        onChange={(e) => updateSelectedLayer({ color: e.target.value })}
                        className="w-full h-8 rounded border border-[#DCE1DA] cursor-pointer"
                      />
                    </label>
                    {selectedLayer.kind !== "arrow" && (
                      <div className="space-y-1 text-xs">
                        <span className="block text-[#3A423A]">Màu nền hộp</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="color"
                            value={
                              /^#[0-9a-fA-F]{6}$/.test(selectedLayer.bgColor)
                                ? selectedLayer.bgColor
                                : "#0D4F09"
                            }
                            onChange={(e) => updateSelectedLayer({ bgColor: e.target.value })}
                            className="flex-1 h-8 rounded border border-[#DCE1DA] cursor-pointer"
                          />
                          {selectedLayer.kind === "text" && (
                            <button
                              type="button"
                              onClick={() => updateSelectedLayer({ bgColor: "transparent" })}
                              className="px-2 h-8 text-[10px] font-medium border border-[#DCE1DA] rounded text-[#4F574F] hover:bg-[#F4F5F2] cursor-pointer"
                            >
                              Tắt
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 bg-[#FAFBF9] border border-[#E3E6E1] rounded-xl text-xs text-[#5E665E]">
                Bấm vào bất kỳ dòng chữ, nhãn dán, mũi tên hoặc logo nào trên khung ảnh để chỉnh sửa
                nội dung, màu sắc và kích thước.
              </div>
            )}

            <hr className="border-[#E3E6E1]" />

            {/* Layer Order Stack */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                Các lớp hiện có ({layers.length})
              </div>
              <div className="max-h-[130px] overflow-y-auto studio-scroll space-y-1 pr-0.5">
                {layers.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedLayerId(l.id)}
                    className={`w-full text-left px-2.5 py-1.5 text-xs rounded-lg border flex items-center justify-between cursor-pointer ${
                      l.id === selectedLayerId
                        ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                        : "bg-white border-[#E3E6E1] text-[#2C332C] hover:bg-[#FAFBF9]"
                    }`}
                  >
                    <span className="truncate">
                      {l.kind === "logo"
                        ? "Logo thương hiệu"
                        : l.kind === "arrow"
                          ? "Mũi tên chỉ hướng"
                          : l.text.replace(/\n/g, " ") || l.kind}
                    </span>
                    <span className="text-[10px] uppercase opacity-70 ml-2 shrink-0">
                      {l.kind}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Save Reusable Template */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                Lưu bố cục để tái sử dụng
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={templateNameInput}
                  onChange={(e) => setTemplateNameInput(e.target.value)}
                  placeholder="Tên mẫu (VD: Khuyến mãi T6)..."
                  className="flex-1 min-w-0 px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
                <button
                  type="button"
                  onClick={handleSaveUserTemplate}
                  className="inline-flex items-center gap-1 px-2.5 min-h-[34px] text-xs font-semibold text-[#0D4F09] bg-[#ECF5EB] hover:bg-[#DCEFD9] border border-[#C6DFC4] rounded-lg shrink-0 cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Lưu
                </button>
              </div>
            </div>

            {/* Primary Export PNG */}
            <button
              type="button"
              onClick={handleExportPosterPng}
              className="mt-auto w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" />
              Xuất ảnh Poster PNG sắc nét
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
