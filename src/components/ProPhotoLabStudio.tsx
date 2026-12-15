import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  BookmarkPlus,
  Columns2,
  Crosshair,
  Download,
  Eye,
  Grid3x3,
  History,
  Layers,
  Paintbrush,
  Redo2,
  RotateCcw,
  Scan,
  SlidersHorizontal,
  Stamp,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  BUILTIN_PRO_LOOKS,
  cloneRecipe,
  createDefaultProRecipe,
  createDefaultQuad,
  createProDemoPhotoCanvas,
  deleteSavedProRecipe,
  exportBatchProRecipeZip,
  exportRecipeJsonFile,
  loadSavedProRecipes,
  renderProPhotoCanvas,
  saveProRecipeEntry,
  type CloneStampStroke,
  type HistogramData,
  type LocalMaskStroke,
  type PerspectiveQuad,
  type ProPhotoRecipe,
  type SavedProRecipeEntry,
} from "../lib/proPhotoLabEngine";
import {
  BlendOverlayPanel,
  DetailBwPanel,
  HslGradingPanel,
  LiveHistogramCard,
  ProSliderRow,
  ToneCurveEditor,
} from "./ProPhotoColorPanels";
import {
  ProPhotoStage,
  type GuideGridMode,
  type StageToolMode,
} from "./ProPhotoStage";

interface ProPhotoLabStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

interface HistorySnapshot {
  label: string;
  recipe: ProPhotoRecipe;
}

type InspectorPanelTab = "tone" | "hsl" | "detail" | "blend";

const MAX_HISTORY = 30;

export function ProPhotoLabStudio({ logo, activeBrandName }: ProPhotoLabStudioProps) {
  const brandTitle = activeBrandName || "ROAR COFFEE";

  // Source image (default rich studio demo photo, replaceable via upload)
  const demoCanvas = useMemo(
    () => createProDemoPhotoCanvas(logo, brandTitle),
    [logo, brandTitle]
  );
  const [uploadedPhoto, setUploadedPhoto] = useState<HTMLImageElement | null>(null);
  const [photoName, setPhotoName] = useState<string>("studio-demo-photo.jpg");
  const [customOverlayImg, setCustomOverlayImg] = useState<HTMLImageElement | null>(null);

  const sourceImage: HTMLImageElement | HTMLCanvasElement = uploadedPhoto ?? demoCanvas;

  // Recipe + 30-step Undo/Redo History
  const [recipe, setRecipe] = useState<ProPhotoRecipe>(() => createDefaultProRecipe());
  const [history, setHistory] = useState<HistorySnapshot[]>(() => [
    { label: "Ảnh gốc ban đầu", recipe: createDefaultProRecipe() },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // Stage & Inspector UI state
  const [toolMode, setToolMode] = useState<StageToolMode>("view");
  const [inspectorTab, setInspectorTab] = useState<InspectorPanelTab>("tone");
  const [splitCompare, setSplitCompare] = useState(false);
  const [peekOriginal, setPeekOriginal] = useState(false);
  const [gridMode, setGridMode] = useState<GuideGridMode>("none");
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  // Clone Stamp & Local Brush Controls
  const [cloneRadiusPct, setCloneRadiusPct] = useState(4.5);
  const [cloneOpacity, setCloneOpacity] = useState(0.92);
  const [clonePickingSource, setClonePickingSource] = useState(false);
  const [cloneSourcePt, setCloneSourcePt] = useState({ x: 0.35, y: 0.35 });
  const [localBrushRadiusPct, setLocalBrushRadiusPct] = useState(8);

  // Export, Saved Recipes & Batch Apply state
  const [exportFormat, setExportFormat] = useState<"image/jpeg" | "image/webp" | "image/png">(
    "image/jpeg"
  );
  const [savedRecipes, setSavedRecipes] = useState<SavedProRecipeEntry[]>(() =>
    loadSavedProRecipes()
  );
  const [recipeNameInput, setRecipeNameInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busyText, setBusyText] = useState<string | null>(null);

  // Rendered preview canvas + live histogram
  const [renderedCanvas, setRenderedCanvas] = useState<HTMLCanvasElement | null>(null);
  const [histogram, setHistogram] = useState<HistogramData | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);
  const recipeImportRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const pushHistory = useCallback(
    (nextRecipe: ProPhotoRecipe, label: string) => {
      setHistory((prev) => {
        const truncated = prev.slice(0, historyIndex + 1);
        const appended = [...truncated, { label, recipe: cloneRecipe(nextRecipe) }];
        const sliced = appended.slice(-MAX_HISTORY);
        setHistoryIndex(sliced.length - 1);
        return sliced;
      });
    },
    [historyIndex]
  );

  const applyRecipeChange = useCallback(
    (patch: Partial<ProPhotoRecipe>, commit = false, label = "Chỉnh sửa ảnh") => {
      setRecipe((prev) => {
        const next = { ...prev, ...patch };
        if (commit) {
          pushHistory(next, label);
        }
        return next;
      });
    },
    [pushHistory]
  );

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setRecipe(cloneRecipe(history[nextIdx].recipe));
  }, [canUndo, historyIndex, history]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setRecipe(cloneRecipe(history[nextIdx].recipe));
  }, [canRedo, historyIndex, history]);

  const handleJumpHistory = (idx: number) => {
    if (idx < 0 || idx >= history.length) return;
    setHistoryIndex(idx);
    setRecipe(cloneRecipe(history[idx].recipe));
  };

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Shift+Z / Hold '\' for Original
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key === "\\") {
        setPeekOriginal(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "\\") setPeekOriginal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [handleUndo, handleRedo]);

  // Fast preview render pipeline (960px max dim for smooth real-time slider dragging)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const { canvas, histogram: hist } = renderProPhotoCanvas(sourceImage, recipe, {
        maxDimension: 960,
        customOverlayImg,
        skipGeometry: toolMode === "warp",
      });
      setRenderedCanvas(canvas);
      setHistogram(hist);
    }, 32);
    return () => window.clearTimeout(timer);
  }, [sourceImage, recipe, customOverlayImg, toolMode]);

  const handleUploadMainPhoto = async (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    try {
      const img = await loadImageElement(url);
      setUploadedPhoto(img);
      setPhotoName(file.name);
      setNotice(`Đã mở ảnh "${file.name}" (${img.naturalWidth}×${img.naturalHeight}px).`);
    } catch {
      setNotice("Không thể đọc tệp ảnh này.");
    }
  };

  const handleUploadOverlayImage = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    try {
      const img = await loadImageElement(url);
      setCustomOverlayImg(img);
      applyRecipeChange(
        { overlayPreset: "custom-image", overlayBlend: "overlay", overlayOpacity: 50 },
        true,
        "Thêm ảnh lớp phủ thứ 2"
      );
      setNotice(`Đã tải ảnh lớp phủ "${file.name}". Chọn chế độ Blend Mode để hòa trộn.`);
    } catch {
      setNotice("Không thể đọc ảnh lớp phủ.");
    }
  };

  const handleExportFullRes = async () => {
    setBusyText("Đang xuất ảnh Full HD...");
    setNotice(null);
    await new Promise((r) => setTimeout(r, 20));
    try {
      const { canvas } = renderProPhotoCanvas(sourceImage, recipe, {
        maxDimension: 2400,
        customOverlayImg,
      });
      const ext =
        exportFormat === "image/webp" ? "webp" : exportFormat === "image/png" ? "png" : "jpg";
      const q = exportFormat === "image/png" ? undefined : 0.94;
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, exportFormat, q)
      );
      if (!blob) throw new Error("Không thể mã hóa ảnh xuất.");
      const base =
        photoName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") || "pro-photo";
      downloadBlobFile(blob, `${base}-pro-lab.${ext}`);
      setNotice(`Đã xuất ảnh chất lượng cao (${canvas.width}×${canvas.height}px, .${ext.toUpperCase()}).`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Lỗi khi xuất ảnh.");
    } finally {
      setBusyText(null);
    }
  };

  const handleBatchApplyFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const validFiles = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, 30);
    if (validFiles.length === 0) return;

    setBusyText(`Đang đọc ${validFiles.length} ảnh...`);
    setNotice(null);
    try {
      const loaded: Array<{ name: string; image: HTMLImageElement }> = [];
      for (const f of validFiles) {
        const u = URL.createObjectURL(f);
        objectUrlsRef.current.push(u);
        try {
          const img = await loadImageElement(u);
          loaded.push({ name: f.name, image: img });
        } catch {
          // Skip unreadable image
        }
      }
      if (loaded.length === 0) throw new Error("Không đọc được ảnh hợp lệ.");
      await exportBatchProRecipeZip(
        loaded,
        recipe,
        customOverlayImg,
        exportFormat,
        0.92,
        (cur, tot) => setBusyText(`Đang xử lý ảnh ${cur}/${tot}...`)
      );
      setNotice(
        `Đã áp dụng đồng bộ công thức màu hiện tại cho ${loaded.length} ảnh và tải gói ZIP.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Lỗi xử lý hàng loạt.");
    } finally {
      setBusyText(null);
    }
  };

  const handleImportRecipeJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported = parsed?.recipe ?? parsed;
      if (!imported || typeof imported !== "object" || !imported.curves) {
        throw new Error("Tệp công thức không hợp lệ.");
      }
      const merged: ProPhotoRecipe = {
        ...createDefaultProRecipe(),
        ...imported,
        cloneStrokes: [],
      };
      setRecipe(merged);
      pushHistory(merged, `Nhập công thức ${parsed?.name || file.name}`);
      setNotice(`Đã áp dụng công thức màu từ "${file.name}".`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Không thể mở tệp công thức JSON.");
    }
  };

  const handleApplyBuiltinLook = (look: (typeof BUILTIN_PRO_LOOKS)[number]) => {
    const base = createDefaultProRecipe();
    const next: ProPhotoRecipe = {
      ...base,
      ...look.patch,
      // Preserve geometry and retouch strokes when switching color looks
      rotateDeg: recipe.rotateDeg,
      keystoneV: recipe.keystoneV,
      keystoneH: recipe.keystoneH,
      warpEnabled: recipe.warpEnabled,
      warpQuad: recipe.warpQuad,
      cloneStrokes: recipe.cloneStrokes,
    };
    setRecipe(next);
    pushHistory(next, `Preset: ${look.name}`);
  };

  const handleSaveRecipe = () => {
    const name = recipeNameInput.trim() || `Công thức #${savedRecipes.length + 1}`;
    setSavedRecipes(saveProRecipeEntry(name, recipe));
    setRecipeNameInput("");
    setNotice(`Đã lưu công thức "${name}" để áp dụng lại chỉ với 1 chạm.`);
  };

  const handleAddCloneStroke = (stroke: CloneStampStroke) => {
    const next: ProPhotoRecipe = {
      ...recipe,
      cloneStrokes: [...recipe.cloneStrokes, stroke],
    };
    setRecipe(next);
    pushHistory(next, `Clone Stamp nét #${next.cloneStrokes.length}`);
  };

  const handleAddLocalStroke = (stroke: LocalMaskStroke) => {
    const next: ProPhotoRecipe = {
      ...recipe,
      localMask: {
        ...recipe.localMask,
        enabled: true,
        strokes: [...recipe.localMask.strokes, stroke],
      },
    };
    setRecipe(next);
    pushHistory(next, "Tô vùng điều chỉnh cục bộ");
  };

  const handleUpdateWarpQuad = (quad: PerspectiveQuad, commit = false) => {
    applyRecipeChange({ warpQuad: quad }, commit, "Kéo 4 góc phối cảnh");
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
      {/* TOP PRO TOOLBAR */}
      <div className="bg-white border border-[#E3E6E1] rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        {/* Left: Upload + Undo/Redo + History */}
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleUploadMainPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Mở ảnh
          </button>

          <div className="inline-flex items-center border border-[#DCE1DA] rounded-lg overflow-hidden bg-[#FAFBF9]">
            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              title="Hoàn tác (Ctrl+Z)"
              className="px-2.5 min-h-[34px] text-[#2C332C] hover:bg-[#EFF2EE] disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={handleRedo}
              title="Làm lại (Ctrl+Shift+Z)"
              className="px-2.5 min-h-[34px] border-l border-[#DCE1DA] text-[#2C332C] hover:bg-[#EFF2EE] disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowHistoryDrawer((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
              showHistoryDrawer
                ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09]"
                : "bg-white border-[#DCE1DA] text-[#2C332C] hover:bg-[#F4F5F2]"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Lịch sử ({historyIndex + 1}/{history.length})
          </button>
        </div>

        {/* Center: Compare Before/After + Hold Original + Guides */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setToolMode("view");
              setSplitCompare((s) => !s);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
              splitCompare && toolMode === "view"
                ? "bg-[#141714] border-[#141714] text-white"
                : "bg-white border-[#DCE1DA] text-[#2C332C] hover:bg-[#F4F5F2]"
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            So sánh Trước/Sau
          </button>

          <button
            type="button"
            onPointerDown={() => setPeekOriginal(true)}
            onPointerUp={() => setPeekOriginal(false)}
            onPointerLeave={() => setPeekOriginal(false)}
            title="Nhấn giữ (hoặc giữ phím \) để xem ảnh gốc"
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium bg-white border border-[#DCE1DA] hover:bg-[#F4F5F2] text-[#2C332C] rounded-lg cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Giữ xem gốc
          </button>

          <button
            type="button"
            onClick={() =>
              setGridMode((m) => (m === "none" ? "thirds" : m === "thirds" ? "golden" : "none"))
            }
            className={`inline-flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
              gridMode !== "none"
                ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09]"
                : "bg-white border-[#DCE1DA] text-[#2C332C] hover:bg-[#F4F5F2]"
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
            {gridMode === "none"
              ? "Lưới"
              : gridMode === "thirds"
                ? "Lưới 1/3"
                : "Tỷ lệ vàng"}
          </button>
        </div>

        {/* Right: Format + Export Full HD + Batch Apply ZIP */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={exportFormat}
            onChange={(e) =>
              setExportFormat(e.target.value as "image/jpeg" | "image/webp" | "image/png")
            }
            aria-label="Định dạng xuất ảnh"
            className="px-2 min-h-[34px] text-xs font-medium bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg text-[#2C332C]"
          >
            <option value="image/jpeg">JPG 94%</option>
            <option value="image/webp">WebP nhẹ</option>
            <option value="image/png">PNG gốc</option>
          </select>

          <button
            type="button"
            disabled={Boolean(busyText)}
            onClick={() => void handleExportFullRes()}
            className="inline-flex items-center gap-1.5 px-3 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            {busyText || "Xuất ảnh Pro"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-3 py-1.5 text-xs font-medium text-[#0D4F09] bg-[#ECF5EB] border border-[#C6DFC4] rounded-lg shrink-0">
          {notice}
        </div>
      )}

      {/* MAIN 3-COLUMN PRO PHOTO WORKSPACE */}
      <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[252px_minmax(0,1fr)_328px] gap-2.5">
        {/* LEFT RAIL: Interactive Tools, Context Options, History & Batch Recipes */}
        <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3 flex flex-col gap-3 lg:min-h-0 overflow-y-auto studio-scroll">
          {/* Interactive Canvas Tool Switcher */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
              Công cụ trên khung ảnh
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "view", label: "Xem & Chỉnh", Icon: SlidersHorizontal },
                  { id: "warp", label: "Nắn 4 góc", Icon: Scan },
                  { id: "clone", label: "Clone Stamp", Icon: Stamp },
                  { id: "local", label: "Cọ cục bộ", Icon: Paintbrush },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = toolMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setToolMode(id);
                      if (id === "local" && !recipe.localMask.enabled) {
                        applyRecipeChange(
                          { localMask: { ...recipe.localMask, enabled: true } },
                          true,
                          "Bật vùng điều chỉnh cục bộ"
                        );
                      }
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] px-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      active
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-[#FAFBF9] text-[#2C332C] border-[#DCE1DA] hover:bg-[#EFF2EE]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TOOL-SPECIFIC CONTROLS */}
          {toolMode === "warp" && (
            <div className="p-3 bg-[#FAFBF9] border border-[#E3E6E1] rounded-xl space-y-2.5">
              <div className="text-xs font-bold text-[#141714]">
                Nắn Phối Cảnh 4 Góc & Biển Quán
              </div>
              <p className="text-[11px] text-[#5E665E] leading-relaxed">
                Kéo 4 chấm tròn <strong>1–2–3–4</strong> ôm sát 4 góc biển hiệu, menu hoặc tờ giấy
                nghiêng, sau đó bấm <strong>Áp dụng nắn phẳng</strong>.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    applyRecipeChange({ warpEnabled: true }, true, "Áp dụng nắn phối cảnh 4 góc");
                    setToolMode("view");
                    setNotice("Đã nắn phẳng phối cảnh 4 góc thành công.");
                  }}
                  className="min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
                >
                  Áp dụng nắn phẳng
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyRecipeChange(
                      {
                        warpEnabled: false,
                        warpQuad: createDefaultQuad(),
                        rotateDeg: 0,
                        keystoneV: 0,
                        keystoneH: 0,
                      },
                      true,
                      "Đặt lại hình học"
                    )
                  }
                  className="min-h-[34px] text-xs font-medium text-[#2C332C] bg-white border border-[#DCE1DA] hover:bg-[#EFF2EE] rounded-lg cursor-pointer"
                >
                  Đặt lại góc
                </button>
              </div>
              <ProSliderRow
                label="Xoay tinh chỉnh (0.1°)"
                value={recipe.rotateDeg}
                min={-15}
                max={15}
                step={0.1}
                suffix="°"
                onChange={(v) => applyRecipeChange({ rotateDeg: v }, false)}
                onCommit={() => applyRecipeChange({ rotateDeg: recipe.rotateDeg }, true, "Xoay ảnh")}
              />
              <ProSliderRow
                label="Chỉnh nghiêng dọc (Keystone V)"
                value={recipe.keystoneV}
                min={-35}
                max={35}
                onChange={(v) => applyRecipeChange({ keystoneV: v }, false)}
                onCommit={() =>
                  applyRecipeChange({ keystoneV: recipe.keystoneV }, true, "Keystone dọc")
                }
              />
              <ProSliderRow
                label="Chỉnh nghiêng ngang (Keystone H)"
                value={recipe.keystoneH}
                min={-35}
                max={35}
                onChange={(v) => applyRecipeChange({ keystoneH: v }, false)}
                onCommit={() =>
                  applyRecipeChange({ keystoneH: recipe.keystoneH }, true, "Keystone ngang")
                }
              />
            </div>
          )}

          {toolMode === "clone" && (
            <div className="p-3 bg-[#FAFBF9] border border-[#E3E6E1] rounded-xl space-y-2.5">
              <div className="text-xs font-bold text-[#141714]">Cọ Clone Stamp (Vá chi tiết)</div>
              <p className="text-[11px] text-[#5E665E] leading-relaxed">
                Bấm <strong>Chọn điểm mẫu sạch</strong> (hoặc giữ <strong>Alt + Click</strong>),
                sau đó quét trực tiếp lên dây điện, vết bẩn hoặc vật thể thừa để vá mịn.
              </p>
              <button
                type="button"
                onClick={() => setClonePickingSource((v) => !v)}
                className={`w-full inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                  clonePickingSource
                    ? "bg-[#141714] text-white border-[#141714]"
                    : "bg-white text-[#0D4F09] border-[#0D4F09]"
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                {clonePickingSource ? "Hãy chấm 1 điểm sạch trên ảnh..." : "Chọn điểm mẫu sạch"}
              </button>

              <ProSliderRow
                label="Cỡ đầu cọ vá"
                value={cloneRadiusPct}
                min={2}
                max={14}
                step={0.5}
                suffix="%"
                onChange={setCloneRadiusPct}
              />
              <ProSliderRow
                label="Độ phủ nét vá"
                value={Math.round(cloneOpacity * 100)}
                min={30}
                max={100}
                suffix="%"
                onChange={(v) => setCloneOpacity(v / 100)}
              />

              {recipe.cloneStrokes.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      applyRecipeChange(
                        { cloneStrokes: recipe.cloneStrokes.slice(0, -1) },
                        true,
                        "Xóa nét Clone cuối"
                      )
                    }
                    className="min-h-[30px] text-[11px] font-medium bg-white border border-[#DCE1DA] rounded-lg text-[#2C332C] cursor-pointer"
                  >
                    Bỏ nét cuối ({recipe.cloneStrokes.length})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyRecipeChange({ cloneStrokes: [] }, true, "Xóa sạch nét Clone")
                    }
                    className="min-h-[30px] text-[11px] font-medium bg-[#FEF3F2] border border-[#FECDCA] rounded-lg text-[#B42318] cursor-pointer"
                  >
                    Xóa hết nét
                  </button>
                </div>
              )}
            </div>
          )}

          {toolMode === "local" && (
            <div className="p-3 bg-[#FAFBF9] border border-[#E3E6E1] rounded-xl space-y-2.5">
              <label className="flex items-center justify-between text-xs font-bold text-[#141714] cursor-pointer">
                <span>Điều chỉnh cục bộ (Local Mask)</span>
                <input
                  type="checkbox"
                  checked={recipe.localMask.enabled}
                  onChange={(e) =>
                    applyRecipeChange(
                      { localMask: { ...recipe.localMask, enabled: e.target.checked } },
                      true,
                      e.target.checked ? "Bật cọ cục bộ" : "Tắt cọ cục bộ"
                    )
                  }
                  className="w-4 h-4 accent-[#0D4F09]"
                />
              </label>

              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    applyRecipeChange(
                      { localMask: { ...recipe.localMask, mode: "radial", enabled: true } },
                      true,
                      "Chế độ Tâm điểm Radial"
                    )
                  }
                  className={`min-h-[30px] text-[11px] font-semibold rounded-md border cursor-pointer ${
                    recipe.localMask.mode === "radial"
                      ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                      : "bg-white text-[#2C332C] border-[#DCE1DA]"
                  }`}
                >
                  Vùng tròn tâm điểm
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyRecipeChange(
                      { localMask: { ...recipe.localMask, mode: "brush", enabled: true } },
                      true,
                      "Chế độ Cọ tô vùng"
                    )
                  }
                  className={`min-h-[30px] text-[11px] font-semibold rounded-md border cursor-pointer ${
                    recipe.localMask.mode === "brush"
                      ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                      : "bg-white text-[#2C332C] border-[#DCE1DA]"
                  }`}
                >
                  Cọ tô tự do
                </button>
              </div>

              {recipe.localMask.mode === "radial" ? (
                <ProSliderRow
                  label="Bán kính vùng sáng"
                  value={Math.round(recipe.localMask.radius * 100)}
                  min={12}
                  max={70}
                  suffix="%"
                  onChange={(v) =>
                    applyRecipeChange(
                      { localMask: { ...recipe.localMask, radius: v / 100 } },
                      false
                    )
                  }
                  onCommit={() =>
                    applyRecipeChange({ localMask: recipe.localMask }, true, "Bán kính vùng cục bộ")
                  }
                />
              ) : (
                <div className="space-y-1.5">
                  <ProSliderRow
                    label="Cỡ cọ tô vùng"
                    value={localBrushRadiusPct}
                    min={3}
                    max={18}
                    suffix="%"
                    onChange={setLocalBrushRadiusPct}
                  />
                  {recipe.localMask.strokes.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        applyRecipeChange(
                          { localMask: { ...recipe.localMask, strokes: [] } },
                          true,
                          "Xóa vùng cọ tô"
                        )
                      }
                      className="w-full min-h-[28px] text-[11px] font-medium text-[#B42318] bg-[#FEF3F2] rounded-md cursor-pointer"
                    >
                      Xóa nét cọ ({recipe.localMask.strokes.length})
                    </button>
                  )}
                </div>
              )}

              <ProSliderRow
                label="Sáng chủ thể bên trong"
                value={recipe.localMask.exposure}
                min={-50}
                max={50}
                onChange={(v) =>
                  applyRecipeChange({ localMask: { ...recipe.localMask, exposure: v } }, false)
                }
                onCommit={() =>
                  applyRecipeChange({ localMask: recipe.localMask }, true, "Độ sáng vùng cục bộ")
                }
              />
              <ProSliderRow
                label="Tương phản bên trong"
                value={recipe.localMask.contrast}
                min={-40}
                max={50}
                onChange={(v) =>
                  applyRecipeChange({ localMask: { ...recipe.localMask, contrast: v } }, false)
                }
                onCommit={() =>
                  applyRecipeChange({ localMask: recipe.localMask }, true, "Tương phản vùng cục bộ")
                }
              />
              <ProSliderRow
                label="Làm dịu hậu cảnh xung quanh"
                value={recipe.localMask.outerDarken}
                min={0}
                max={65}
                suffix="%"
                onChange={(v) =>
                  applyRecipeChange(
                    { localMask: { ...recipe.localMask, outerDarken: v } },
                    false
                  )
                }
                onCommit={() =>
                  applyRecipeChange({ localMask: recipe.localMask }, true, "Dịu hậu cảnh")
                }
              />
            </div>
          )}

          {/* Optional History 30 Steps Drawer */}
          {showHistoryDrawer && (
            <div className="p-2.5 bg-[#FAFBF9] border border-[#E3E6E1] rounded-xl space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#141714]">
                <span>Lịch sử chỉnh sửa (tối đa 30 bước)</span>
                <button
                  type="button"
                  onClick={() => {
                    const fresh = createDefaultProRecipe();
                    setRecipe(fresh);
                    pushHistory(fresh, "Đặt lại toàn bộ ảnh gốc");
                  }}
                  className="inline-flex items-center gap-1 text-[#B42318] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>
              <div className="max-h-[150px] overflow-y-auto space-y-1 pr-0.5">
                {history.map((snap, idx) => (
                  <button
                    key={`${idx}-${snap.label}`}
                    type="button"
                    onClick={() => handleJumpHistory(idx)}
                    className={`w-full text-left px-2 py-1 text-[11px] rounded-md flex items-center justify-between cursor-pointer ${
                      idx === historyIndex
                        ? "bg-[#0D4F09] text-white font-semibold"
                        : idx < historyIndex
                          ? "bg-white text-[#2C332C] hover:bg-[#EFF2EE]"
                          : "bg-white/60 text-[#8A948A] hover:bg-white"
                    }`}
                  >
                    <span className="truncate">{snap.label}</span>
                    <span className="text-[10px] opacity-75 ml-1 tabular-nums">#{idx + 1}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Built-in Pro Color Looks */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
              Bộ màu mẫu chuyên nghiệp
            </div>
            <div className="grid grid-cols-1 gap-1">
              {BUILTIN_PRO_LOOKS.map((look) => (
                <button
                  key={look.id}
                  type="button"
                  onClick={() => handleApplyBuiltinLook(look)}
                  className="w-full text-left px-2.5 min-h-[32px] text-xs font-medium bg-[#FAFBF9] hover:bg-[#ECF5EB] hover:text-[#0D4F09] border border-[#E3E6E1] rounded-lg text-[#141714] cursor-pointer transition-colors"
                >
                  {look.name}
                </button>
              ))}
            </div>
          </div>

          <hr className="border-[#E3E6E1]" />

          {/* Save Recipe + Export/Import JSON + Batch Apply to 30 Photos */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
              Công thức màu & Áp dụng hàng loạt
            </div>

            <div className="flex items-center gap-1">
              <input
                type="text"
                value={recipeNameInput}
                onChange={(e) => setRecipeNameInput(e.target.value)}
                placeholder="Tên công thức mới..."
                className="flex-1 min-w-0 px-2.5 min-h-[32px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
              <button
                type="button"
                onClick={handleSaveRecipe}
                className="inline-flex items-center gap-1 px-2.5 min-h-[32px] text-xs font-semibold text-[#0D4F09] bg-[#ECF5EB] hover:bg-[#DCEFD9] border border-[#C6DFC4] rounded-lg shrink-0 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Lưu
              </button>
            </div>

            {savedRecipes.length > 0 && (
              <div className="space-y-1 max-h-[110px] overflow-y-auto pr-0.5">
                {savedRecipes.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center gap-1 bg-white border border-[#DCE1DA] rounded-lg pr-1"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const merged = {
                          ...cloneRecipe(entry.recipe),
                          cloneStrokes: recipe.cloneStrokes,
                        };
                        setRecipe(merged);
                        pushHistory(merged, `Áp dụng: ${entry.name}`);
                        setNotice(`Đã áp dụng công thức "${entry.name}".`);
                      }}
                      className="flex-1 text-left px-2.5 py-1.5 text-xs font-medium text-[#0D4F09] truncate cursor-pointer"
                    >
                      {entry.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedRecipes(deleteSavedProRecipe(entry.id))}
                      className="p-1 text-[#7A837A] hover:text-[#B42318] cursor-pointer"
                      title="Xóa công thức"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  exportRecipeJsonFile(recipe, recipeNameInput.trim() || brandTitle)
                }
                className="min-h-[32px] text-[11px] font-medium text-[#2C332C] bg-white hover:bg-[#F4F5F2] border border-[#DCE1DA] rounded-lg cursor-pointer"
              >
                Xuất .JSON
              </button>
              <button
                type="button"
                onClick={() => recipeImportRef.current?.click()}
                className="min-h-[32px] text-[11px] font-medium text-[#2C332C] bg-white hover:bg-[#F4F5F2] border border-[#DCE1DA] rounded-lg cursor-pointer"
              >
                Nhập .JSON
              </button>
              <input
                ref={recipeImportRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  void handleImportRecipeJson(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>

            <input
              ref={batchInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleBatchApplyFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={Boolean(busyText)}
              onClick={() => batchInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold text-[#141714] bg-[#F4F5F2] hover:bg-[#E7ECE6] border border-[#D4DBD2] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
            >
              <Archive className="w-3.5 h-3.5 text-[#0D4F09]" />
              Áp công thức cho nhiều ảnh (.ZIP)
            </button>
          </div>
        </div>

        {/* CENTER STAGE: Interactive Canvas */}
        <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3 flex flex-col gap-2 lg:min-h-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E665E]">
            <span className="font-medium text-[#141714] truncate max-w-[260px]" title={photoName}>
              {photoName}
            </span>
            <span>
              {toolMode === "warp"
                ? "Kéo 4 góc xanh ôm theo khung ảnh cần nắn phẳng"
                : toolMode === "clone"
                  ? clonePickingSource
                    ? "Chạm vào vùng sạch để lấy mẫu vá"
                    : "Kéo chuột lên vùng khuyết điểm để vá · Giữ Alt+Click đổi điểm mẫu"
                  : toolMode === "local"
                    ? recipe.localMask.mode === "radial"
                      ? "Kéo điểm tâm tròn trên ảnh để chiếu sáng chủ thể"
                      : "Tô trực tiếp lên chủ thể muốn tăng sáng / tương phản"
                    : splitCompare
                      ? "Kéo thanh dọc giữa ảnh để so sánh Trước / Sau"
                      : "Phòng tối xử lý 100% cục bộ · Giữ phím \\ để xem ảnh gốc"}
            </span>
          </div>

          <ProPhotoStage
            sourceImage={sourceImage}
            renderedCanvas={renderedCanvas}
            recipe={recipe}
            toolMode={toolMode}
            splitCompare={splitCompare}
            peekOriginal={peekOriginal}
            gridMode={gridMode}
            cloneRadiusPct={cloneRadiusPct}
            cloneOpacity={cloneOpacity}
            clonePickingSource={clonePickingSource}
            cloneSourcePt={cloneSourcePt}
            localBrushRadiusPct={localBrushRadiusPct}
            onSetCloneSourcePt={setCloneSourcePt}
            onFinishClonePicking={() => setClonePickingSource(false)}
            onAddCloneStroke={handleAddCloneStroke}
            onAddLocalStroke={handleAddLocalStroke}
            onUpdateLocalCenter={(cx, cy, commit) =>
              applyRecipeChange(
                { localMask: { ...recipe.localMask, centerX: cx, centerY: cy, enabled: true } },
                commit,
                "Di chuyển tâm sáng cục bộ"
              )
            }
            onUpdateWarpQuad={handleUpdateWarpQuad}
          />
        </div>

        {/* RIGHT RAIL: Always-Visible Live Histogram + 4-Tab Pro Inspector */}
        <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:min-h-0 overflow-hidden">
          <div className="shrink-0">
            <LiveHistogramCard histogram={histogram} />
          </div>

          {/* 4-Tab Pro Inspector Switcher */}
          <div className="grid grid-cols-4 gap-1 p-1 bg-[#F4F5F2] border border-[#E3E6E1] rounded-lg shrink-0">
            {(
              [
                { id: "tone", label: "Ánh sáng" },
                { id: "hsl", label: "HSL 8 màu" },
                { id: "detail", label: "Nét & B&W" },
                { id: "blend", label: "Chồng lớp" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setInspectorTab(tab.id)}
                className={`min-h-[30px] text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                  inspectorTab === tab.id
                    ? "bg-[#0D4F09] text-white"
                    : "text-[#4F574F] hover:text-[#141714]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab Body */}
          <div className="flex-1 overflow-y-auto studio-scroll pr-1 space-y-4">
            {inspectorTab === "tone" && (
              <>
                <ToneCurveEditor
                  curves={recipe.curves}
                  onChangeCurves={(nextCurves, commit) =>
                    applyRecipeChange({ curves: nextCurves }, commit, "Chỉnh đường cong Tone Curve")
                  }
                />

                <hr className="border-[#E3E6E1]" />

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#141714]">Ánh sáng & Cân bằng trắng</span>
                    <button
                      type="button"
                      onClick={() =>
                        applyRecipeChange(
                          {
                            exposure: 0,
                            contrast: 0,
                            highlights: 0,
                            shadows: 0,
                            temperature: 0,
                            tint: 0,
                            vibrance: 0,
                            saturation: 0,
                          },
                          true,
                          "Đặt lại ánh sáng"
                        )
                      }
                      className="text-[11px] text-[#5E665E] hover:text-[#0D4F09] cursor-pointer"
                    >
                      Đặt lại
                    </button>
                  </div>
                  <ProSliderRow
                    label="Phơi sáng (Exposure)"
                    value={recipe.exposure}
                    min={-100}
                    max={100}
                    onChange={(v) => applyRecipeChange({ exposure: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ exposure: recipe.exposure }, true, "Chỉnh Phơi sáng")
                    }
                  />
                  <ProSliderRow
                    label="Tương phản (Contrast)"
                    value={recipe.contrast}
                    min={-100}
                    max={100}
                    onChange={(v) => applyRecipeChange({ contrast: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ contrast: recipe.contrast }, true, "Chỉnh Tương phản")
                    }
                  />
                  <ProSliderRow
                    label="Vùng sáng (Highlights)"
                    value={recipe.highlights}
                    min={-100}
                    max={100}
                    onChange={(v) => applyRecipeChange({ highlights: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ highlights: recipe.highlights }, true, "Chỉnh Highlights")
                    }
                  />
                  <ProSliderRow
                    label="Vùng tối (Shadows)"
                    value={recipe.shadows}
                    min={-100}
                    max={100}
                    onChange={(v) => applyRecipeChange({ shadows: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ shadows: recipe.shadows }, true, "Chỉnh Shadows")
                    }
                  />
                  <ProSliderRow
                    label="Nhiệt độ màu (Warm / Cool)"
                    value={recipe.temperature}
                    min={-100}
                    max={100}
                    onChange={(v) => applyRecipeChange({ temperature: v }, false)}
                    onCommit={() =>
                      applyRecipeChange(
                        { temperature: recipe.temperature },
                        true,
                        "Chỉnh Nhiệt độ màu"
                      )
                    }
                  />
                  <ProSliderRow
                    label="Sắc độ (Tint Lục / Hồng)"
                    value={recipe.tint}
                    min={-100}
                    max={100}
                    onChange={(v) => applyRecipeChange({ tint: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ tint: recipe.tint }, true, "Chỉnh Tint")
                    }
                  />
                  <ProSliderRow
                    label="Độ tươi thông minh (Vibrance)"
                    value={recipe.vibrance}
                    min={-100}
                    max={100}
                    onChange={(v) => applyRecipeChange({ vibrance: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ vibrance: recipe.vibrance }, true, "Chỉnh Vibrance")
                    }
                  />
                  <ProSliderRow
                    label="Bão hòa tổng (Saturation)"
                    value={recipe.saturation}
                    min={-100}
                    max={100}
                    onChange={(v) => applyRecipeChange({ saturation: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ saturation: recipe.saturation }, true, "Chỉnh Saturation")
                    }
                  />
                </div>

                <hr className="border-[#E3E6E1]" />

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#141714]">Xoay & Nắn nghiêng nhanh</span>
                    <button
                      type="button"
                      onClick={() => setToolMode("warp")}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D4F09] hover:underline cursor-pointer"
                    >
                      <Layers className="w-3 h-3" />
                      Mở kéo 4 góc
                    </button>
                  </div>
                  <ProSliderRow
                    label="Xoay tinh chỉnh (0.1°)"
                    value={recipe.rotateDeg}
                    min={-15}
                    max={15}
                    step={0.1}
                    suffix="°"
                    onChange={(v) => applyRecipeChange({ rotateDeg: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ rotateDeg: recipe.rotateDeg }, true, "Xoay ảnh")
                    }
                  />
                  <ProSliderRow
                    label="Nghiêng dọc (Keystone V)"
                    value={recipe.keystoneV}
                    min={-35}
                    max={35}
                    onChange={(v) => applyRecipeChange({ keystoneV: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ keystoneV: recipe.keystoneV }, true, "Keystone dọc")
                    }
                  />
                  <ProSliderRow
                    label="Nghiêng ngang (Keystone H)"
                    value={recipe.keystoneH}
                    min={-35}
                    max={35}
                    onChange={(v) => applyRecipeChange({ keystoneH: v }, false)}
                    onCommit={() =>
                      applyRecipeChange({ keystoneH: recipe.keystoneH }, true, "Keystone ngang")
                    }
                  />
                </div>
              </>
            )}

            {inspectorTab === "hsl" && (
              <HslGradingPanel
                recipe={recipe}
                onPatch={(patch, commit) => applyRecipeChange(patch, commit, "Chỉnh HSL / Grading")}
              />
            )}

            {inspectorTab === "detail" && (
              <DetailBwPanel
                recipe={recipe}
                onPatch={(patch, commit) =>
                  applyRecipeChange(patch, commit, "Chỉnh Chi tiết / B&W")
                }
              />
            )}

            {inspectorTab === "blend" && (
              <BlendOverlayPanel
                recipe={recipe}
                hasCustomOverlay={Boolean(customOverlayImg)}
                onUploadOverlay={(file) => void handleUploadOverlayImage(file)}
                onPatch={(patch, commit) =>
                  applyRecipeChange(patch, commit, "Chỉnh Lớp chồng Blend Mode")
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
