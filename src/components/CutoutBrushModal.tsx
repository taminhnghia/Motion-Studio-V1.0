import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Eraser, Eye, Paintbrush, RotateCcw, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { segmentLogoImage } from "../lib/logoSegmenter";

interface CutoutBrushModalProps {
  open: boolean;
  loadedImage: HTMLImageElement | null;
  segmentedLogo: SegmentedLogo | null;
  config: MotionConfig;
  existingMaskCanvas: HTMLCanvasElement | null;
  onApplyMask: (maskCanvas: HTMLCanvasElement | null) => void;
  onClose: () => void;
}

type BrushTool = "erase" | "restore";

export function CutoutBrushModal({
  open,
  loadedImage,
  segmentedLogo,
  config,
  existingMaskCanvas,
  onApplyMask,
  onClose,
}: CutoutBrushModalProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const [tool, setTool] = useState<BrushTool>("erase");
  const [brushSize, setBrushSize] = useState(22);
  const [zoom, setZoom] = useState<1 | 1.5 | 2>(1);
  const [testDarkBg, setTestDarkBg] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const [maskVersion, setMaskVersion] = useState(0);
  const [undoCount, setUndoCount] = useState(0);

  const imgW = segmentedLogo?.sourceWidth ?? loadedImage?.naturalWidth ?? 512;
  const imgH = segmentedLogo?.sourceHeight ?? loadedImage?.naturalHeight ?? 512;

  // Initialize working mask canvas whenever modal opens
  useEffect(() => {
    if (!open || !loadedImage) return;
    const mc = document.createElement("canvas");
    mc.width = imgW;
    mc.height = imgH;
    const mctx = mc.getContext("2d", { willReadFrequently: true });
    if (mctx && existingMaskCanvas) {
      mctx.drawImage(existingMaskCanvas, 0, 0, imgW, imgH);
    }
    maskCanvasRef.current = mc;
    undoStackRef.current = [];
    setUndoCount(0);
    setCompareMode(false);
    setSplitPct(50);
    setMaskVersion((v) => v + 1);
  }, [open, loadedImage, existingMaskCanvas, imgW, imgH]);

  // Re-render live preview canvas (cutout result + optional Before/After split)
  const renderPreview = useCallback(() => {
    if (!open || !loadedImage || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    if (canvas.width !== imgW || canvas.height !== imgH) {
      canvas.width = imgW;
      canvas.height = imgH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const refined = segmentLogoImage(loadedImage, {
      bgRemoval: config.bgRemoval,
      bgTolerance: config.bgTolerance,
      bgRemoveHoles: config.bgRemoveHoles,
      bgDefringe: config.bgDefringe,
      logoSharpen: config.logoSharpen,
      logoContrast: config.logoContrast,
      logoVibrance: config.logoVibrance,
      splitMode: "whole",
      manualMaskCanvas: maskCanvasRef.current,
    });

    ctx.clearRect(0, 0, imgW, imgH);

    if (compareMode) {
      const splitX = Math.round((splitPct / 100) * imgW);
      // Left side: original untouched image
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, imgH);
      ctx.clip();
      ctx.drawImage(loadedImage, 0, 0, imgW, imgH);
      ctx.restore();

      // Right side: refined cutout image
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, imgW - splitX, imgH);
      ctx.clip();
      ctx.drawImage(refined.fullCanvas, 0, 0, imgW, imgH);
      ctx.restore();

      // Crisp divider rule
      ctx.save();
      ctx.strokeStyle = "#0D4F09";
      ctx.lineWidth = Math.max(2, imgW / 240);
      ctx.beginPath();
      ctx.moveTo(splitX, 0);
      ctx.lineTo(splitX, imgH);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.drawImage(refined.fullCanvas, 0, 0, imgW, imgH);
    }
  }, [
    open,
    loadedImage,
    imgW,
    imgH,
    config.bgRemoval,
    config.bgTolerance,
    config.bgRemoveHoles,
    config.bgDefringe,
    config.logoSharpen,
    config.logoContrast,
    config.logoVibrance,
    compareMode,
    splitPct,
    maskVersion,
  ]);

  useEffect(() => {
    renderPreview();
  }, [renderPreview]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !loadedImage) return null;

  const getCanvasPoint = (e: PointerEvent<HTMLCanvasElement>) => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * imgW,
      y: ((e.clientY - rect.top) / rect.height) * imgH,
    };
  };

  const paintStroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const mc = maskCanvasRef.current;
    if (!mc) return;
    const mctx = mc.getContext("2d");
    if (!mctx) return;

    mctx.save();
    mctx.lineCap = "round";
    mctx.lineJoin = "round";
    mctx.lineWidth = brushSize * (imgW / 460);
    // Red = erase foreground, Green = restore original pixels
    mctx.strokeStyle = tool === "erase" ? "#FF0000" : "#00FF00";
    mctx.beginPath();
    mctx.moveTo(from.x, from.y);
    mctx.lineTo(to.x, to.y);
    mctx.stroke();
    mctx.restore();
  };

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (compareMode) return;
    const pt = getCanvasPoint(e);
    if (!pt || !maskCanvasRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    // Save undo snapshot
    const mctx = maskCanvasRef.current.getContext("2d", { willReadFrequently: true });
    if (mctx) {
      const snap = mctx.getImageData(0, 0, imgW, imgH);
      undoStackRef.current.push(snap);
      if (undoStackRef.current.length > 20) undoStackRef.current.shift();
      setUndoCount(undoStackRef.current.length);
    }

    drawingRef.current = true;
    lastPtRef.current = pt;
    paintStroke(pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
    renderPreview();
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || compareMode) return;
    const pt = getCanvasPoint(e);
    if (!pt || !lastPtRef.current) return;
    paintStroke(lastPtRef.current, pt);
    lastPtRef.current = pt;
    renderPreview();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPtRef.current = null;
    setMaskVersion((v) => v + 1);
  };

  const handleUndo = () => {
    const snap = undoStackRef.current.pop();
    if (!snap || !maskCanvasRef.current) return;
    const mctx = maskCanvasRef.current.getContext("2d");
    if (mctx) {
      mctx.putImageData(snap, 0, 0);
    }
    setUndoCount(undoStackRef.current.length);
    setMaskVersion((v) => v + 1);
  };

  const handleClearMask = () => {
    if (!maskCanvasRef.current) return;
    const mctx = maskCanvasRef.current.getContext("2d");
    if (mctx) {
      mctx.clearRect(0, 0, imgW, imgH);
    }
    undoStackRef.current = [];
    setUndoCount(0);
    setMaskVersion((v) => v + 1);
  };

  const handleApply = () => {
    if (!maskCanvasRef.current) {
      onApplyMask(null);
      onClose();
      return;
    }
    // Check whether user painted anything on the mask
    const mctx = maskCanvasRef.current.getContext("2d", { willReadFrequently: true });
    let hasPaint = false;
    if (mctx) {
      const px = mctx.getImageData(0, 0, imgW, imgH).data;
      for (let i = 3; i < px.length; i += 16) {
        if (px[i] > 20) {
          hasPaint = true;
          break;
        }
      }
    }
    if (!hasPaint) {
      onApplyMask(null);
    } else {
      const clone = document.createElement("canvas");
      clone.width = imgW;
      clone.height = imgH;
      const cctx = clone.getContext("2d");
      cctx?.drawImage(maskCanvasRef.current, 0, 0);
      onApplyMask(clone);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0C0A]/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Cọ tinh chỉnh cắt nền và so sánh Trước/Sau"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92dvh] bg-white border border-[#E3E6E1] rounded-2xl shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#ECEEEB] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h3 className="text-sm font-semibold text-[#141714]">
              Cọ tinh chỉnh cắt nền & So sánh Trước / Sau
            </h3>
            <p className="text-[11px] text-[#5E665E]">
              Quét trực tiếp lên logo để xóa vùng nền sót hoặc khôi phục chi tiết mảnh
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg hover:bg-[#F2F4F1] text-[#2C332C] cursor-pointer"
            aria-label="Đóng trình chỉnh cắt nền"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-4 py-2.5 bg-[#F8F9F7] border-b border-[#ECEEEB] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCompareMode(false);
                setTool("erase");
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                !compareMode && tool === "erase"
                  ? "bg-[#991B1B] border-[#991B1B] text-white"
                  : "bg-white border-[#DFE3DE] text-[#2C332C] hover:border-[#BCC4BA]"
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Tẩy nền thừa</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCompareMode(false);
                setTool("restore");
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                !compareMode && tool === "restore"
                  ? "bg-[#0D4F09] border-[#0D4F09] text-white"
                  : "bg-white border-[#DFE3DE] text-[#2C332C] hover:border-[#BCC4BA]"
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Khôi phục nét</span>
            </button>

            <button
              type="button"
              onClick={() => setCompareMode((c) => !c)}
              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                compareMode
                  ? "bg-[#141714] border-[#141714] text-white"
                  : "bg-white border-[#DFE3DE] text-[#2C332C] hover:border-[#BCC4BA]"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Trước / Sau</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {!compareMode && (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-[#4F574F]">Cỡ cọ</span>
                <input
                  type="range"
                  min={6}
                  max={64}
                  step={2}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="studio-slider w-20"
                  aria-label="Kích thước cọ"
                />
                <span className="font-mono-nums text-[11px] text-[#4F574F] w-6">{brushSize}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setTestDarkBg((d) => !d)}
              className={`px-2 min-h-[32px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                testDarkBg
                  ? "bg-[#141714] text-white border-[#141714]"
                  : "bg-white text-[#2C332C] border-[#DFE3DE]"
              }`}
              title="Đổi nền soi viền trắng"
            >
              {testDarkBg ? "Nền soi tối" : "Nền ô vuông"}
            </button>

            <button
              type="button"
              onClick={() => setZoom((z) => (z === 1 ? 1.5 : z === 1.5 ? 2 : 1))}
              className="inline-flex items-center gap-1 px-2 min-h-[32px] text-[11px] font-medium bg-white border border-[#DFE3DE] rounded-lg text-[#2C332C] cursor-pointer"
              title="Phóng to soi chi tiết"
            >
              {zoom > 1 ? <ZoomOut className="w-3.5 h-3.5" /> : <ZoomIn className="w-3.5 h-3.5" />}
              <span className="font-mono-nums">{Math.round(zoom * 100)}%</span>
            </button>

            <button
              type="button"
              disabled={undoCount === 0}
              onClick={handleUndo}
              className="inline-flex items-center justify-center w-8 h-8 bg-white border border-[#DFE3DE] disabled:opacity-40 rounded-lg text-[#2C332C] cursor-pointer"
              title="Hoàn tác 1 nét"
              aria-label="Hoàn tác 1 nét"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={handleClearMask}
              className="inline-flex items-center justify-center w-8 h-8 bg-white border border-[#DFE3DE] rounded-lg text-[#2C332C] cursor-pointer"
              title="Xóa hết nét vẽ thủ công"
              aria-label="Xóa hết nét vẽ thủ công"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Canvas Area */}
        <div
          className={`flex-1 min-h-[260px] overflow-auto flex items-center justify-center p-4 ${
            testDarkBg ? "bg-[#141714]" : "checkerboard-stage"
          }`}
        >
          <div
            className="relative inline-flex items-center justify-center transition-transform"
            style={{
              width: `${Math.round(Math.min(540, imgW) * zoom)}px`,
            }}
          >
            <canvas
              ref={previewCanvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`w-full h-auto block rounded-lg shadow-sm touch-none ${
                compareMode ? "cursor-ew-resize" : "cursor-crosshair"
              }`}
            />
          </div>
        </div>

        {/* Split Comparison Slider when compareMode active */}
        {compareMode && (
          <div className="px-4 py-2.5 bg-[#F8F9F7] border-t border-[#ECEEEB] flex items-center gap-3 shrink-0">
            <span className="text-[11px] font-medium text-[#4F574F] whitespace-nowrap">
              Ảnh gốc
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              className="studio-slider flex-1"
              aria-label="Thanh so sánh Trước và Sau khi cắt nền"
            />
            <span className="text-[11px] font-medium text-[#0D4F09] whitespace-nowrap">
              Đã cắt nền
            </span>
          </div>
        )}

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-[#ECEEEB] flex items-center justify-between gap-3 shrink-0 bg-white">
          <span className="text-[11px] text-[#5E665E]">
            {compareMode
              ? "Kéo thanh trượt để kiểm tra viền ảnh gốc so với ảnh đã cắt."
              : tool === "erase"
              ? "Đang chọn: Tẩy nền thừa (quét để xóa)."
              : "Đang chọn: Khôi phục nét (quét để giữ lại vùng ảnh gốc)."}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 min-h-[36px] text-xs font-medium text-[#2C332C] border border-[#DFE3DE] hover:bg-[#F4F6F3] rounded-lg cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 min-h-[36px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
            >
              Áp dụng vào hoạt ảnh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
