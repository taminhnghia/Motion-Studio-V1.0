import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Download,
  Eraser,
  LayoutTemplate,
  Layers,
  Move,
  Paintbrush,
  RefreshCw,
  Scissors,
  Sparkles,
  Tag,
  Trash2,
  Undo2,
  Upload,
  Wand2,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import {
  DEFAULT_PRODUCT_PHOTO_CONFIG,
  MARKETPLACE_TEMPLATES,
  PRODUCT_RATIOS,
  PRODUCT_SCENES,
  applyMagicRetouchInpaint,
  buildProductCutoutCanvas,
  createDemoCoffeeProductCanvas,
  exportAllMarketplaceZip,
  exportPhotoroomBatchZip,
  exportProductPhotoPng,
  normalizeProductSource,
  renderProductPhotoCanvas,
  type ProductPhotoConfig,
  type ProductRatioId,
} from "../lib/productPhotoEngine";

interface ProductPhotoStudioProps {
  logo: SegmentedLogo | null;
}

interface BatchProductItem {
  id: string;
  name: string;
  baseCanvas: HTMLCanvasElement;
  retouchedCanvas: HTMLCanvasElement;
  retouchHistory: HTMLCanvasElement[];
  refineMaskCanvas: HTMLCanvasElement;
  thumbUrl: string;
}

type StageTool = "move" | "retouch" | "keep" | "erase";

function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext("2d");
  if (ctx) ctx.drawImage(src, 0, 0);
  return c;
}

function makeEmptyMask(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function ProductPhotoStudio({ logo }: ProductPhotoStudioProps) {
  const [cfg, setCfg] = useState<ProductPhotoConfig>(DEFAULT_PRODUCT_PHOTO_CONFIG);
  const [batchItems, setBatchItems] = useState<BatchProductItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [inspectorTab, setInspectorTab] = useState<"scene" | "cutout" | "template" | "overlay">(
    "scene"
  );
  const [stageTool, setStageTool] = useState<StageTool>("move");
  const [brushSize, setBrushSize] = useState(32);
  const [maskTick, setMaskTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const stageCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const brushCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const retouchStrokeMaskRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const paintingRef = useRef(false);
  const lastBrushPtRef = useRef<{ x: number; y: number } | null>(null);

  const demoProductCanvas = useMemo(() => createDemoCoffeeProductCanvas(logo), [logo]);
  const activeItem = batchItems[activeIdx] ?? null;
  const activeSourceCanvas = activeItem ? activeItem.retouchedCanvas : demoProductCanvas;

  // Compute cutouts for ALL batch items (for Collage / Compare / Batch ZIP)
  const batchCutouts = useMemo(() => {
    if (batchItems.length === 0) return [demoProductCanvas];
    return batchItems.map((it) =>
      buildProductCutoutCanvas(
        it.retouchedCanvas,
        cfg.removeBg,
        cfg.bgTolerance,
        cfg.removeInteriorHoles,
        cfg.edgeFeather,
        it.refineMaskCanvas
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    batchItems,
    demoProductCanvas,
    cfg.removeBg,
    cfg.bgTolerance,
    cfg.removeInteriorHoles,
    cfg.edgeFeather,
    maskTick,
  ]);

  const activeCutout = batchCutouts[activeIdx] ?? demoProductCanvas;

  // Render live studio canvas when in Move mode
  useEffect(() => {
    if (stageTool !== "move") return;
    const canvas = stageCanvasRef.current;
    if (!canvas) return;
    const dim = PRODUCT_RATIOS[cfg.ratio];
    const previewScale = Math.min(1, 900 / Math.max(dim.w, dim.h));
    const pw = Math.round(dim.w * previewScale);
    const ph = Math.round(dim.h * previewScale);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderProductPhotoCanvas(ctx, activeCutout, logo, cfg, pw, ph, {
      originalPhoto: activeItem ? activeItem.retouchedCanvas : null,
      batchCutouts,
    });
  }, [activeCutout, activeItem, batchCutouts, logo, cfg, stageTool]);

  // Render Brush Editor Canvas (for Magic Retouch & Keep/Erase Cutout Refine)
  const redrawBrushEditor = () => {
    const canvas = brushCanvasRef.current;
    if (!canvas) return;
    const src = activeSourceCanvas;
    if (canvas.width !== src.width || canvas.height !== src.height) {
      canvas.width = src.width;
      canvas.height = src.height;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (stageTool === "retouch") {
      ctx.drawImage(src, 0, 0);
      if (retouchStrokeMaskRef.current) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.drawImage(retouchStrokeMaskRef.current, 0, 0);
        ctx.restore();
      }
    } else {
      // Keep / Erase cutout refine view: draw dim original photo + bright cutout + mask strokes
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.drawImage(src, 0, 0);
      ctx.restore();

      // Overlay current cutout result directly at full source alignment
      const fullPreviewCutout = buildProductCutoutCanvas(
        src,
        cfg.removeBg,
        cfg.bgTolerance,
        cfg.removeInteriorHoles,
        cfg.edgeFeather,
        activeItem?.refineMaskCanvas
      );
      // Draw full source with current refine mask overlay for crisp painting feedback
      ctx.save();
      ctx.globalAlpha = 0.92;
      ctx.drawImage(src, 0, 0);
      ctx.restore();
      void fullPreviewCutout;

      if (activeItem?.refineMaskCanvas) {
        ctx.save();
        ctx.globalAlpha = 0.48;
        ctx.drawImage(activeItem.refineMaskCanvas, 0, 0);
        ctx.restore();
      }
    }
  };

  useEffect(() => {
    if (stageTool === "move") return;
    if (stageTool === "retouch") {
      retouchStrokeMaskRef.current = makeEmptyMask(
        activeSourceCanvas.width,
        activeSourceCanvas.height
      );
    }
    redrawBrushEditor();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageTool, activeIdx, activeSourceCanvas, maskTick]);

  const update = (patch: Partial<ProductPhotoConfig>) => {
    setCfg((prev) => ({ ...prev, ...patch }));
  };

  const handleUploadFiles = async (fileList: FileList) => {
    setNotice(null);
    const added: BatchProductItem[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (!f.type.startsWith("image/")) continue;
      const url = URL.createObjectURL(f);
      try {
        const img = await loadImageElement(url);
        const norm = normalizeProductSource(img, 1100);
        const thumb = norm.toDataURL("image/jpeg", 0.65);
        added.push({
          id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          name: f.name,
          baseCanvas: norm,
          retouchedCanvas: cloneCanvas(norm),
          retouchHistory: [],
          refineMaskCanvas: makeEmptyMask(norm.width, norm.height),
          thumbUrl: thumb,
        });
      } catch {
        // Ignore corrupt file
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    if (added.length > 0) {
      setBatchItems((prev) => [...prev, ...added]);
      setActiveIdx(batchItems.length);
      setStageTool("move");
      update({ removeBg: true, offsetX: 0, offsetY: 0.02, subjectScale: 0.72 });
      setNotice(
        added.length === 1
          ? `Đã tách nền ảnh "${added[0].name}". Kéo trực tiếp sản phẩm hoặc dùng cọ tinh chỉnh.`
          : `Đã tải ${added.length} ảnh vào hàng đợi Batch Mode sẵn sàng xuất đồng loạt (.ZIP).`
      );
    }
  };

  const ensureEditableActiveItem = (): BatchProductItem | null => {
    if (activeItem) return activeItem;
    // Materialize demo coffee cup into editable item if user uses brush on demo
    const norm = cloneCanvas(demoProductCanvas);
    const created: BatchProductItem = {
      id: `demo-${Date.now()}`,
      name: "roar-coldbrew-demo.png",
      baseCanvas: cloneCanvas(norm),
      retouchedCanvas: norm,
      retouchHistory: [],
      refineMaskCanvas: makeEmptyMask(norm.width, norm.height),
      thumbUrl: norm.toDataURL("image/png"),
    };
    setBatchItems([created]);
    setActiveIdx(0);
    return created;
  };

  // Stage Drag Handlers (Move Mode)
  const handleMovePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: cfg.offsetX,
      oy: cfg.offsetY,
    };
  };

  const handleMovePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging || !dragStartRef.current || !stageCanvasRef.current) return;
    const rect = stageCanvasRef.current.getBoundingClientRect();
    const dx = (e.clientX - dragStartRef.current.x) / Math.max(1, rect.width);
    const dy = (e.clientY - dragStartRef.current.y) / Math.max(1, rect.height);
    let nx = Math.max(-0.35, Math.min(0.35, dragStartRef.current.ox + dx));
    let ny = Math.max(-0.35, Math.min(0.35, dragStartRef.current.oy + dy));
    if (Math.abs(nx) < 0.015) nx = 0;
    update({ offsetX: Number(nx.toFixed(3)), offsetY: Number(ny.toFixed(3)) });
  };

  const handleMovePointerUp = () => {
    setDragging(false);
    dragStartRef.current = null;
  };

  // Brush Paint Handlers (Magic Retouch / Keep / Erase)
  const getBrushCoord = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = brushCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / Math.max(1, rect.width);
    const sy = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * sx,
      y: (e.clientY - rect.top) * sy,
    };
  };

  const strokeOnTarget = (
    target: HTMLCanvasElement,
    from: { x: number; y: number },
    to: { x: number; y: number },
    color: string
  ) => {
    const ctx = target.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = brushSize;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(to.x, to.y, brushSize * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handleBrushPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getBrushCoord(e);
    if (!pt) return;
    paintingRef.current = true;
    lastBrushPtRef.current = pt;

    if (stageTool === "retouch") {
      if (!retouchStrokeMaskRef.current) {
        retouchStrokeMaskRef.current = makeEmptyMask(
          activeSourceCanvas.width,
          activeSourceCanvas.height
        );
      }
      strokeOnTarget(retouchStrokeMaskRef.current, pt, pt, "#EF4444");
      redrawBrushEditor();
    } else {
      const item = ensureEditableActiveItem();
      if (!item) return;
      const col = stageTool === "keep" ? "#16A34A" : "#DC2626";
      strokeOnTarget(item.refineMaskCanvas, pt, pt, col);
      redrawBrushEditor();
    }
  };

  const handleBrushPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!paintingRef.current || !lastBrushPtRef.current) return;
    const pt = getBrushCoord(e);
    if (!pt) return;

    if (stageTool === "retouch" && retouchStrokeMaskRef.current) {
      strokeOnTarget(retouchStrokeMaskRef.current, lastBrushPtRef.current, pt, "#EF4444");
      redrawBrushEditor();
    } else if (activeItem) {
      const col = stageTool === "keep" ? "#16A34A" : "#DC2626";
      strokeOnTarget(activeItem.refineMaskCanvas, lastBrushPtRef.current, pt, col);
      redrawBrushEditor();
    }
    lastBrushPtRef.current = pt;
  };

  const handleBrushPointerUp = () => {
    if (!paintingRef.current) return;
    paintingRef.current = false;
    lastBrushPtRef.current = null;

    if (stageTool === "retouch" && retouchStrokeMaskRef.current) {
      const item = ensureEditableActiveItem();
      if (!item) return;
      const prevSnap = cloneCanvas(item.retouchedCanvas);
      const cleaned = applyMagicRetouchInpaint(
        item.retouchedCanvas,
        retouchStrokeMaskRef.current
      );
      item.retouchHistory.push(prevSnap);
      if (item.retouchHistory.length > 8) item.retouchHistory.shift();
      item.retouchedCanvas = cleaned;
      item.thumbUrl = cleaned.toDataURL("image/jpeg", 0.65);
      retouchStrokeMaskRef.current = makeEmptyMask(cleaned.width, cleaned.height);
      setBatchItems((prev) => [...prev]);
      setMaskTick((n) => n + 1);
      setNotice("Đã xóa mượt vật thể thừa khỏi ảnh.");
    } else {
      setMaskTick((n) => n + 1);
    }
  };

  const handleUndoRetouch = () => {
    if (!activeItem) return;
    if (stageTool === "retouch" && activeItem.retouchHistory.length > 0) {
      const prev = activeItem.retouchHistory.pop()!;
      activeItem.retouchedCanvas = prev;
      activeItem.thumbUrl = prev.toDataURL("image/jpeg", 0.65);
      setBatchItems((list) => [...list]);
      setMaskTick((n) => n + 1);
      setNotice("Đã hoàn tác nét tẩy gần nhất.");
    } else if (stageTool === "keep" || stageTool === "erase") {
      activeItem.refineMaskCanvas = makeEmptyMask(
        activeItem.retouchedCanvas.width,
        activeItem.retouchedCanvas.height
      );
      setMaskTick((n) => n + 1);
      setNotice("Đã đặt lại toàn bộ nét cọ giữ/xóa biên.");
    }
  };

  const handleResetOriginalPhoto = () => {
    if (!activeItem) return;
    activeItem.retouchedCanvas = cloneCanvas(activeItem.baseCanvas);
    activeItem.retouchHistory = [];
    activeItem.refineMaskCanvas = makeEmptyMask(
      activeItem.baseCanvas.width,
      activeItem.baseCanvas.height
    );
    activeItem.thumbUrl = activeItem.baseCanvas.toDataURL("image/jpeg", 0.65);
    setBatchItems((list) => [...list]);
    setMaskTick((n) => n + 1);
    setNotice("Đã khôi phục ảnh gốc ban đầu.");
  };

  const handleExportCurrent = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await exportProductPhotoPng(activeCutout, logo, cfg, {
        originalPhoto: activeItem ? activeItem.retouchedCanvas : null,
        batchCutouts,
      });
      setNotice(`Đã tải ảnh sản phẩm chuẩn ${PRODUCT_RATIOS[cfg.ratio].label} (.png).`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportAllRatiosZip = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await exportAllMarketplaceZip(activeCutout, logo, cfg, {
        originalPhoto: activeItem ? activeItem.retouchedCanvas : null,
        batchCutouts,
      });
      setNotice("Đã xuất đủ 4 kích thước Shopee · Instagram · TikTok · Banner (.zip).");
    } finally {
      setBusy(false);
    }
  };

  const handleExportBatchZip = async () => {
    if (busy || batchItems.length === 0) return;
    setBusy(true);
    setBatchProgress(`0/${batchItems.length}`);
    try {
      const payload = batchItems.map((it, idx) => ({
        name: it.name,
        original: it.retouchedCanvas,
        cutout: batchCutouts[idx] ?? it.retouchedCanvas,
      }));
      await exportPhotoroomBatchZip(payload, logo, cfg, (done, total) => {
        setBatchProgress(`${done}/${total}`);
      });
      setNotice(`Đã xử lý & xuất đồng loạt ${batchItems.length} ảnh sản phẩm (.zip).`);
    } finally {
      setBusy(false);
      setBatchProgress(null);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] gap-3">
      {/* LEFT CONTROL RAIL */}
      <aside className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#141714]">
              Phòng chụp sản phẩm
            </h2>
            <p className="text-xs text-[#5E665E] mt-0.5">
              Batch Mode · Magic Retouch · Xóa phông DSLR · Mẫu TMĐT
            </p>
          </div>
          {batchItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setBatchItems([]);
                setActiveIdx(0);
                setStageTool("move");
                setNotice("Đã quay lại ly cà phê mẫu.");
              }}
              className="text-xs text-[#0D4F09] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dùng mẫu
            </button>
          )}
        </div>

        {/* Multi-file Batch Upload */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void handleUploadFiles(e.target.files);
              }
              e.currentTarget.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-3 text-xs font-semibold text-[#0D4F09] bg-[#EFF6EE] hover:bg-[#E1F0DF] border border-[#C6DFC2] rounded-lg transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {batchItems.length > 0
                ? `Thêm ảnh sản phẩm (đang có ${batchItems.length} ảnh)`
                : "Tải 1 hoặc nhiều ảnh sản phẩm (Batch)"}
            </span>
          </button>
        </div>

        {/* Batch Thumbnail Strip */}
        {batchItems.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {batchItems.map((it, idx) => (
              <div
                key={it.id}
                className={`relative shrink-0 rounded-lg border overflow-hidden ${
                  idx === activeIdx ? "border-[#0D4F09] ring-1 ring-[#0D4F09]" : "border-[#DCE1DA]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className="block w-12 h-12 bg-[#F5F6F2] cursor-pointer"
                  title={it.name}
                >
                  <img
                    src={it.thumbUrl}
                    alt={it.name}
                    className="w-full h-full object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBatchItems((prev) => prev.filter((_, i) => i !== idx));
                    setActiveIdx((prev) => Math.max(0, Math.min(prev, batchItems.length - 2)));
                  }}
                  className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                  title="Xóa khỏi hàng đợi"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 4-Tab Inspector Switch */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#F2F4F0] rounded-lg">
          {(
            [
              { id: "scene", label: "Bối cảnh", Icon: Sparkles },
              { id: "cutout", label: "Tách/Bóng", Icon: Scissors },
              { id: "template", label: "Mẫu TMĐT", Icon: LayoutTemplate },
              { id: "overlay", label: "Tem/Giá", Icon: Tag },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = inspectorTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setInspectorTab(id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? "bg-white text-[#0D4F09] shadow-xs"
                    : "text-[#4F574F] hover:text-[#141714]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: STUDIO SCENES, DSLR BLUR & RATIO */}
        {inspectorTab === "scene" && (
          <div className="flex flex-col gap-3">
            <div>
              <span className="block text-xs font-medium text-[#2C332C] mb-1.5">
                Phông nền Studio & Xóa phông DSLR (9 cảnh)
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {PRODUCT_SCENES.map((s) => {
                  const active = cfg.scene === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => update({ scene: s.id })}
                      className={`flex items-center gap-2 px-2.5 min-h-[32px] text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#0D4F09] bg-[#F1F7F0] text-[#0D4F09]"
                          : "border-[#DCE1DA] bg-white text-[#2C332C] hover:bg-[#F7F8F5]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                        style={
                          s.swatch === "transparent"
                            ? {
                                backgroundImage:
                                  "repeating-conic-gradient(#d8ddd6 0% 25%,#ffffff 0% 50%)",
                                backgroundSize: "8px 8px",
                              }
                            : { backgroundColor: s.swatch }
                        }
                      />
                      <span className="truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {cfg.scene === "dslr-blur" && (
              <div className="p-2.5 bg-[#F7F8F5] border border-[#E6EAE3] rounded-lg flex flex-col gap-2">
                <div>
                  <div className="flex items-center justify-between text-xs mb-0.5">
                    <span className="font-medium text-[#2C332C]">Khẩu độ xóa phông (Blur)</span>
                    <span className="font-mono tabular-nums text-[#5E665E]">
                      {cfg.dslrBlurPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={36}
                    value={cfg.dslrBlurPx}
                    onChange={(e) => update({ dslrBlurPx: Number(e.target.value) })}
                    className="w-full accent-[#0D4F09]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-0.5">
                    <span className="font-medium text-[#2C332C]">Làm dịu nền nổi chủ thể</span>
                    <span className="font-mono tabular-nums text-[#5E665E]">
                      {cfg.dslrDim}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={45}
                    value={cfg.dslrDim}
                    onChange={(e) => update({ dslrDim: Number(e.target.value) })}
                    className="w-full accent-[#0D4F09]"
                  />
                </div>
              </div>
            )}

            <div>
              <span className="block text-xs font-medium text-[#2C332C] mb-1.5">
                Khổ ảnh sàn thương mại
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(PRODUCT_RATIOS) as ProductRatioId[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => update({ ratio: r })}
                    className={`min-h-[32px] px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      cfg.ratio === r
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#2C332C] border-[#DCE1DA] hover:bg-[#F5F7F3]"
                    }`}
                  >
                    {PRODUCT_RATIOS[r].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-0.5">
                <span className="font-medium text-[#2C332C]">Tỷ lệ phóng sản phẩm</span>
                <span className="font-mono tabular-nums text-[#5E665E]">
                  {Math.round(cfg.subjectScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={35}
                max={110}
                value={Math.round(cfg.subjectScale * 100)}
                onChange={(e) => update({ subjectScale: Number(e.target.value) / 100 })}
                className="w-full accent-[#0D4F09]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-0.5">
                <span className="font-medium text-[#2C332C]">Mở rộng không gian khung (Expand)</span>
                <span className="font-mono tabular-nums text-[#5E665E]">
                  +{cfg.frameExpandPct}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={30}
                value={cfg.frameExpandPct}
                onChange={(e) => update({ frameExpandPct: Number(e.target.value) })}
                className="w-full accent-[#0D4F09]"
              />
            </div>
          </div>
        )}

        {/* TAB 2: CUTOUT, MAGIC SHADOWS & STICKER OUTLINE */}
        {inspectorTab === "cutout" && (
          <div className="flex flex-col gap-3">
            <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#2C332C] cursor-pointer">
              <span>Tự động tách nền ảnh tải lên</span>
              <input
                type="checkbox"
                checked={cfg.removeBg}
                onChange={(e) => update({ removeBg: e.target.checked })}
                className="w-4 h-4 accent-[#0D4F09]"
              />
            </label>

            {cfg.removeBg && (
              <>
                <div>
                  <div className="flex items-center justify-between text-xs mb-0.5">
                    <span className="text-[#2C332C]">Ngưỡng tách nền</span>
                    <span className="font-mono tabular-nums text-[#5E665E]">
                      {cfg.bgTolerance}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={85}
                    value={cfg.bgTolerance}
                    onChange={(e) => update({ bgTolerance: Number(e.target.value) })}
                    className="w-full accent-[#0D4F09]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs mb-0.5">
                    <span className="text-[#2C332C]">Làm mềm viền cắt</span>
                    <span className="font-mono tabular-nums text-[#5E665E]">
                      {cfg.edgeFeather}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={cfg.edgeFeather}
                    onChange={(e) => update({ edgeFeather: Number(e.target.value) })}
                    className="w-full accent-[#0D4F09]"
                  />
                </div>
                <label className="flex items-center justify-between gap-2 text-xs text-[#2C332C] cursor-pointer">
                  <span>Xóa lỗ nền kẹt bên trong</span>
                  <input
                    type="checkbox"
                    checked={cfg.removeInteriorHoles}
                    onChange={(e) => update({ removeInteriorHoles: e.target.checked })}
                    className="w-4 h-4 accent-[#0D4F09]"
                  />
                </label>
              </>
            )}

            <div className="pt-2 border-t border-[#ECEFE9] flex flex-col gap-2.5">
              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="font-medium text-[#2C332C]">Bóng tiếp xúc dưới đáy</span>
                  <span className="font-mono tabular-nums text-[#5E665E]">
                    {cfg.contactShadow}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cfg.contactShadow}
                  onChange={(e) => update({ contactShadow: Number(e.target.value) })}
                  className="w-full accent-[#0D4F09]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="font-medium text-[#2C332C]">Bóng đổ ánh sáng Studio</span>
                  <span className="font-mono tabular-nums text-[#5E665E]">
                    {cfg.castShadow}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cfg.castShadow}
                  onChange={(e) => update({ castShadow: Number(e.target.value) })}
                  className="w-full accent-[#0D4F09]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="font-medium text-[#2C332C]">Phản chiếu mặt bàn</span>
                  <span className="font-mono tabular-nums text-[#5E665E]">
                    {cfg.tableReflection}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={60}
                  value={cfg.tableReflection}
                  onChange={(e) => update({ tableReflection: Number(e.target.value) })}
                  className="w-full accent-[#0D4F09]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="font-medium text-[#2C332C]">Viền Sticker nổi</span>
                  <span className="font-mono tabular-nums text-[#5E665E]">
                    {cfg.outlineWidth}px
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={22}
                    value={cfg.outlineWidth}
                    onChange={(e) => update({ outlineWidth: Number(e.target.value) })}
                    className="flex-1 accent-[#0D4F09]"
                  />
                  <input
                    type="color"
                    value={cfg.outlineColor}
                    onChange={(e) => update({ outlineColor: e.target.value })}
                    className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                    title="Màu viền Sticker"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MARKETPLACE TEMPLATES (Shopee Mall, Flash Sale, GrabFood, Compare, Collage) */}
        {inspectorTab === "template" && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-[#2C332C]">
              Thư viện mẫu sàn TMĐT & Ghép ảnh
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {MARKETPLACE_TEMPLATES.map((tpl) => {
                const active = cfg.template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => update({ template: tpl.id })}
                    className={`flex flex-col items-start px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[#0D4F09] bg-[#F1F7F0]"
                        : "border-[#DCE1DA] bg-white hover:bg-[#F7F8F5]"
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        active ? "text-[#0D4F09]" : "text-[#141714]"
                      }`}
                    >
                      {tpl.label}
                    </span>
                    <span className="text-[11px] text-[#5E665E]">{tpl.desc}</span>
                  </button>
                );
              })}
            </div>
            {(cfg.template === "compare-split" || cfg.template === "collage-grid") &&
              batchItems.length < 2 && (
                <p className="text-[11px] text-[#5E665E] bg-[#F7F8F5] border border-[#E6EAE3] rounded-lg px-2.5 py-2">
                  Mẹo: Tải từ 2–4 ảnh ở nút phía trên để tự động ghép nhiều món khác nhau vào khung{" "}
                  {cfg.template === "compare-split" ? "so sánh" : "lưới combo"}.
                </p>
              )}
          </div>
        )}

        {/* TAB 4: PRICE TAG, PROMO & BRAND LOGO */}
        {inspectorTab === "overlay" && (
          <div className="flex flex-col gap-2.5">
            <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#2C332C] cursor-pointer">
              <span>Hiển thị Logo thương hiệu</span>
              <input
                type="checkbox"
                checked={cfg.showBrandLogo}
                onChange={(e) => update({ showBrandLogo: e.target.checked })}
                className="w-4 h-4 accent-[#0D4F09]"
              />
            </label>

            {cfg.showBrandLogo && (
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "top-left", label: "Trên trái" },
                    { id: "top-right", label: "Trên phải" },
                    { id: "bottom-right", label: "Dưới phải" },
                  ] as const
                ).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => update({ logoCorner: pos.id })}
                    className={`min-h-[30px] text-xs font-medium rounded-lg border cursor-pointer ${
                      cfg.logoCorner === pos.id
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#2C332C] border-[#DCE1DA]"
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            )}

            <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#2C332C] pt-2 border-t border-[#ECEFE9] cursor-pointer">
              <span>Hiển thị thẻ giá (Mẫu Studio chuẩn)</span>
              <input
                type="checkbox"
                checked={cfg.showPriceTag}
                onChange={(e) => update({ showPriceTag: e.target.checked })}
                className="w-4 h-4 accent-[#0D4F09]"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                <span>Giá bán ưu đãi</span>
                <input
                  type="text"
                  value={cfg.priceText}
                  onChange={(e) => update({ priceText: e.target.value })}
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                <span>Giá gốc gạch ngang</span>
                <input
                  type="text"
                  value={cfg.originalPriceText}
                  onChange={(e) => update({ originalPriceText: e.target.value })}
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
              <span>Nhãn nổi bật / Khuyến mãi</span>
              <input
                type="text"
                value={cfg.promoTag}
                onChange={(e) => update({ promoTag: e.target.value })}
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
              <span>Tên sản phẩm / Combo</span>
              <input
                type="text"
                value={cfg.productTitle}
                onChange={(e) => update({ productTitle: e.target.value })}
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
              <span>Mô tả ngắn (Mẫu GrabFood)</span>
              <input
                type="text"
                value={cfg.subtitleText}
                onChange={(e) => update({ subtitleText: e.target.value })}
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </label>

            <div className="flex items-center justify-between gap-2 text-xs text-[#2C332C]">
              <span>Màu nhấn thương hiệu</span>
              <input
                type="color"
                value={cfg.accentColor}
                onChange={(e) => update({ accentColor: e.target.value })}
                className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* EXPORT CTA */}
        <div className="mt-auto pt-3 border-t border-[#ECEFE9] flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportCurrent()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải ảnh hiện tại ({PRODUCT_RATIOS[cfg.ratio].label})</span>
          </button>

          {batchItems.length >= 2 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportBatchZip()}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[36px] px-4 text-xs font-semibold text-[#0D4F09] bg-[#EFF6EE] hover:bg-[#E1F0DF] border border-[#C6DFC2] rounded-lg transition-colors cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {batchProgress
                  ? `Đang xuất Batch (${batchProgress})...`
                  : `Xuất hàng loạt ${batchItems.length} sản phẩm (.ZIP)`}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportAllRatiosZip()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[34px] px-4 text-xs font-medium text-[#2C332C] bg-[#F5F7F3] hover:bg-[#EAEFE7] border border-[#DCE1DA] rounded-lg transition-colors cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Xuất đủ 4 khổ sàn TMĐT (.ZIP)</span>
          </button>
        </div>

        {notice && (
          <p className="text-xs text-[#0D4F09] bg-[#EFF6EE] border border-[#CBE2C8] rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
      </aside>

      {/* RIGHT INTERACTIVE STAGE */}
      <section className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-y-auto">
        {/* Stage Interactive Tool Switcher (Move | Magic Retouch | Keep Brush | Erase Brush) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECEFE9]">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F2F4F0] rounded-lg overflow-x-auto no-scrollbar">
            {(
              [
                { id: "move", label: "Kéo bố cục", Icon: Move },
                { id: "retouch", label: "Tẩy vật thể", Icon: Wand2 },
                { id: "keep", label: "Cọ giữ vùng", Icon: Paintbrush },
                { id: "erase", label: "Cọ xóa nền", Icon: Eraser },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = stageTool === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStageTool(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 min-h-[32px] text-xs font-medium rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? "bg-white text-[#0D4F09] shadow-xs"
                      : "text-[#4F574F] hover:text-[#141714]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {stageTool !== "move" ? (
            <div className="flex items-center gap-2.5 text-xs">
              <span className="text-[#4F574F] whitespace-nowrap">Cỡ cọ</span>
              <input
                type="range"
                min={12}
                max={72}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-24 accent-[#0D4F09]"
              />
              <button
                type="button"
                onClick={handleUndoRetouch}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#2C332C] bg-[#F5F7F3] hover:bg-[#EAEFE7] border border-[#DCE1DA] rounded-md cursor-pointer"
                title="Hoàn tác"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Hoàn tác</span>
              </button>
              <button
                type="button"
                onClick={handleResetOriginalPhoto}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-[#2C332C] bg-[#F5F7F3] hover:bg-[#EAEFE7] border border-[#DCE1DA] rounded-md cursor-pointer"
                title="Khôi phục ảnh gốc"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Ảnh gốc</span>
              </button>
            </div>
          ) : (
            <div className="text-xs text-[#5E665E] tabular-nums">
              <span>
                {PRODUCT_RATIOS[cfg.ratio].w}×{PRODUCT_RATIOS[cfg.ratio].h}px
              </span>
              <span className="mx-1.5">·</span>
              <span>Kéo trực tiếp sản phẩm để căn vị trí</span>
            </div>
          )}
        </div>

        {/* Contextual Hint Bar when Brush Tool is Active */}
        {stageTool !== "move" && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F7F9F6] border border-[#DFE6DC] rounded-lg text-xs text-[#2C332C]">
            <span>
              {stageTool === "retouch"
                ? "Tô đỏ lên dây điện, vết bẩn hoặc chữ thừa rồi nhả chuột để tự động lấp nền liền mạch."
                : stageTool === "keep"
                ? "Tô xanh lá lên phần sản phẩm bị mất nét để khôi phục, sau đó chuyển lại tab Kéo bố cục để xem kết quả."
                : "Tô đỏ lên vùng nền còn sót lại để xóa sạch, sau đó chuyển lại tab Kéo bố cục để xem kết quả."}
            </span>
            <button
              type="button"
              onClick={() => setStageTool("move")}
              className="px-2.5 py-1 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-md whitespace-nowrap cursor-pointer"
            >
              Xem kết quả Studio
            </button>
          </div>
        )}

        {/* Main Stage Surface */}
        <div className="flex-1 min-h-[380px] rounded-xl border border-[#E3E6E1] bg-[repeating-conic-gradient(#ecefe9_0%_25%,#ffffff_0%_50%)] bg-[length:20px_20px] flex items-center justify-center p-4 overflow-hidden">
          {stageTool === "move" ? (
            <canvas
              ref={stageCanvasRef}
              onPointerDown={handleMovePointerDown}
              onPointerMove={handleMovePointerMove}
              onPointerUp={handleMovePointerUp}
              onPointerCancel={handleMovePointerUp}
              className={`max-h-[540px] max-w-full w-auto h-auto rounded-lg shadow-sm touch-none ${
                dragging ? "cursor-grabbing" : "cursor-grab"
              }`}
            />
          ) : (
            <canvas
              ref={brushCanvasRef}
              onPointerDown={handleBrushPointerDown}
              onPointerMove={handleBrushPointerMove}
              onPointerUp={handleBrushPointerUp}
              onPointerCancel={handleBrushPointerUp}
              className="max-h-[540px] max-w-full w-auto h-auto rounded-lg shadow-sm touch-none cursor-crosshair"
            />
          )}
        </div>
      </section>
    </div>
  );
}
