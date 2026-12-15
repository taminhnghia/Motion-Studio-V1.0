import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BadgePercent,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Lock,
  QrCode,
  Square,
  Trash2,
  Type,
  Undo2,
  Unlock,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  COMPOSER_RATIOS,
  createStarterTemplate,
  renderComposerDocument,
  type ComposerDocument,
  type ComposerLayer,
  type ComposerRatioId,
} from "../lib/proCanvasComposerEngine";

interface ProCanvasComposerStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

type DragMode = "move" | "resize" | "rotate";

export function ProCanvasComposerStudio({
  logo,
  activeBrandName,
}: ProCanvasComposerStudioProps) {
  const [doc, setDoc] = useState<ComposerDocument>(() =>
    createStarterTemplate("coffee-open", activeBrandName || "ROAR COFFEE")
  );
  const [history, setHistory] = useState<ComposerDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>("tx-head");
  const [snapGuides, setSnapGuides] = useState({ x: false, y: false });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const dragRef = useRef<{
    mode: DragMode;
    layerId: string;
    startX: number;
    startY: number;
    origLayer: ComposerLayer;
  } | null>(null);

  const spec = COMPOSER_RATIOS.find((r) => r.id === doc.ratio) ?? COMPOSER_RATIOS[0];
  const selectedLayer = doc.layers.find((l) => l.id === selectedId) ?? null;

  const commitDoc = useCallback((updater: (prev: ComposerDocument) => ComposerDocument) => {
    setDoc((prev) => {
      setHistory((h) => [...h.slice(-18), prev]);
      return updater(prev);
    });
  }, []);

  const updateLayerLive = useCallback(
    (id: string, patch: Partial<ComposerLayer>) => {
      setDoc((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      }));
    },
    []
  );

  // Preload uploaded images in cache & render canvas
  useEffect(() => {
    let alive = true;
    const renderNow = async () => {
      const out = await renderComposerDocument(
        doc,
        logo,
        imageCacheRef.current,
        selectedId,
        snapGuides,
        false
      );
      if (!alive || !canvasRef.current) return;
      canvasRef.current.width = out.width;
      canvasRef.current.height = out.height;
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) ctx.drawImage(out, 0, 0);
    };
    void renderNow();
    return () => {
      alive = false;
    };
  }, [doc, logo, selectedId, snapGuides]);

  // Keyboard shortcuts: Delete, Arrow nudge, Undo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setHistory((prev) => {
          if (prev.length === 0) return prev;
          const last = prev[prev.length - 1];
          setDoc(last);
          return prev.slice(0, -1);
        });
        return;
      }
      if (!selectedId) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        commitDoc((prev) => ({
          ...prev,
          layers: prev.layers.filter((l) => l.id !== selectedId || l.locked),
        }));
      } else if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const step = e.shiftKey ? 16 : 4;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        setDoc((prev) => ({
          ...prev,
          layers: prev.layers.map((l) =>
            l.id === selectedId && !l.locked ? { ...l, x: l.x + dx, y: l.y + dy } : l
          ),
        }));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedId, commitDoc]);

  const toDocCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * spec.w,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * spec.h,
    };
  };

  const toLocalCoords = (pt: { x: number; y: number }, layer: ComposerLayer) => {
    const rad = (-layer.rotation * Math.PI) / 180;
    const dx = pt.x - layer.x;
    const dy = pt.y - layer.y;
    return {
      lx: dx * Math.cos(rad) - dy * Math.sin(rad),
      ly: dx * Math.sin(rad) + dy * Math.cos(rad),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toDocCoords(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    // 1. Check handles of currently selected layer first
    if (selectedLayer && selectedLayer.visible && !selectedLayer.locked) {
      const { lx, ly } = toLocalCoords(pt, selectedLayer);
      const hw = selectedLayer.w / 2;
      const hh = selectedLayer.h / 2;

      // Top rotation handle
      if (Math.hypot(lx, ly - (-hh - 48)) < 36) {
        setHistory((h) => [...h.slice(-18), doc]);
        dragRef.current = {
          mode: "rotate",
          layerId: selectedLayer.id,
          startX: pt.x,
          startY: pt.y,
          origLayer: { ...selectedLayer },
        };
        return;
      }

      // Corner resize handles
      const corners: Array<[number, number]> = [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
      ];
      if (corners.some(([cx, cy]) => Math.hypot(lx - cx, ly - cy) < 34)) {
        setHistory((h) => [...h.slice(-18), doc]);
        dragRef.current = {
          mode: "resize",
          layerId: selectedLayer.id,
          startX: pt.x,
          startY: pt.y,
          origLayer: { ...selectedLayer },
        };
        return;
      }
    }

    // 2. Hit-test top-most visible layer
    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const layer = doc.layers[i];
      if (!layer.visible) continue;
      const { lx, ly } = toLocalCoords(pt, layer);
      if (Math.abs(lx) <= layer.w / 2 + 8 && Math.abs(ly) <= layer.h / 2 + 8) {
        setSelectedId(layer.id);
        if (!layer.locked) {
          setHistory((h) => [...h.slice(-18), doc]);
          dragRef.current = {
            mode: "move",
            layerId: layer.id,
            startX: pt.x,
            startY: pt.y,
            origLayer: { ...layer },
          };
        }
        return;
      }
    }

    setSelectedId(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const pt = toDocCoords(e);
    const orig = drag.origLayer;

    if (drag.mode === "move") {
      let nx = orig.x + (pt.x - drag.startX);
      let ny = orig.y + (pt.y - drag.startY);
      let snapX = false;
      let snapY = false;

      if (Math.abs(nx - spec.w / 2) < 18) {
        nx = spec.w / 2;
        snapX = true;
      }
      if (Math.abs(ny - spec.h / 2) < 18) {
        ny = spec.h / 2;
        snapY = true;
      }
      setSnapGuides({ x: snapX, y: snapY });
      updateLayerLive(drag.layerId, { x: Math.round(nx), y: Math.round(ny) });
    } else if (drag.mode === "resize") {
      const startDist = Math.max(20, Math.hypot(drag.startX - orig.x, drag.startY - orig.y));
      const curDist = Math.max(20, Math.hypot(pt.x - orig.x, pt.y - orig.y));
      const factor = Math.max(0.25, Math.min(3.5, curDist / startDist));
      updateLayerLive(drag.layerId, {
        w: Math.max(60, Math.round(orig.w * factor)),
        h: Math.max(40, Math.round(orig.h * factor)),
      });
    } else if (drag.mode === "rotate") {
      const ang = (Math.atan2(pt.y - orig.y, pt.x - orig.x) * 180) / Math.PI + 90;
      const snapped = Math.abs(ang % 15) < 3 ? Math.round(ang / 15) * 15 : Math.round(ang);
      updateLayerLive(drag.layerId, { rotation: snapped });
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setSnapGuides({ x: false, y: false });
  };

  const addLayer = (kind: "text" | "badge" | "shape" | "qr" | "logo") => {
    const id = `ly-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    let layer: ComposerLayer;
    if (kind === "text") {
      layer = {
        id,
        name: "Chữ mới",
        kind: "text",
        x: spec.w / 2,
        y: spec.h / 2,
        w: 620,
        h: 120,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        text: "NHẬP TIÊU ĐỀ NỔI BẬT",
        fontSize: 56,
        fontFamily: "Outfit",
        fontWeight: 800,
        color: "#141714",
        textAlign: "center",
      };
    } else if (kind === "badge") {
      layer = {
        id,
        name: "Tem Sale",
        kind: "badge",
        badgeStyle: "starburst",
        x: spec.w * 0.78,
        y: spec.h * 0.25,
        w: 220,
        h: 220,
        rotation: 6,
        opacity: 1,
        visible: true,
        locked: false,
        text: "HOT",
        subText: "GIẢM 25%",
        bgColor: "#C92A2A",
        color: "#FFFFFF",
      };
    } else if (kind === "shape") {
      layer = {
        id,
        name: "Khối trang trí",
        kind: "shape",
        shapeStyle: "rect",
        x: spec.w / 2,
        y: spec.h / 2,
        w: 360,
        h: 160,
        rotation: 0,
        opacity: 0.9,
        visible: true,
        locked: false,
        bgColor: "#0D4F09",
        borderRadius: 24,
      };
    } else if (kind === "qr") {
      layer = {
        id,
        name: "Mã QR động",
        kind: "qr",
        x: spec.w * 0.8,
        y: spec.h * 0.8,
        w: 180,
        h: 180,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        qrPayload: "https://roarcoffee.vn",
      };
    } else {
      layer = {
        id,
        name: "Logo thương hiệu",
        kind: "image",
        isBrandLogo: true,
        x: spec.w / 2,
        y: spec.h * 0.2,
        w: 210,
        h: 150,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
      };
    }

    commitDoc((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedId(id);
  };

  const handleUploadImageLayer = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        imageCacheRef.current.set(dataUrl, img);
        const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
        const w = 440;
        const h = Math.round(w / Math.max(0.4, Math.min(2.5, ratio)));
        const id = `img-${Date.now()}`;
        commitDoc((prev) => ({
          ...prev,
          layers: [
            ...prev.layers,
            {
              id,
              name: file.name.slice(0, 18),
              kind: "image",
              x: spec.w / 2,
              y: spec.h / 2,
              w,
              h,
              rotation: 0,
              opacity: 1,
              visible: true,
              locked: false,
              borderRadius: 20,
              imageDataUrl: dataUrl,
            },
          ],
        }));
        setSelectedId(id);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const reorderLayer = (id: string, dir: 1 | -1) => {
    commitDoc((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === id);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.layers.length) return prev;
      const copy = [...prev.layers];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return { ...prev, layers: copy };
    });
  };

  const duplicateSelected = () => {
    if (!selectedLayer) return;
    const id = `dup-${Date.now()}`;
    commitDoc((prev) => ({
      ...prev,
      layers: [
        ...prev.layers,
        {
          ...selectedLayer,
          id,
          name: `${selectedLayer.name} (bản sao)`,
          x: selectedLayer.x + 28,
          y: selectedLayer.y + 28,
          locked: false,
        },
      ],
    }));
    setSelectedId(id);
  };

  const handleExportPng = async () => {
    const out = await renderComposerDocument(
      doc,
      logo,
      imageCacheRef.current,
      null,
      { x: false, y: false },
      true
    );
    out.toBlob((b) => {
      if (b) downloadBlobFile(b, `thiet-ke-pro-${doc.ratio.replace(":", "x")}-${Date.now()}.png`);
    }, "image/png");
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Top Toolbar */}
      <div className="px-4 py-2.5 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => addLayer("text")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-white hover:border-[#0D4F09] text-[12px] font-semibold text-[#141714]"
          >
            <Type className="w-3.5 h-3.5 text-[#0D4F09]" />
            + Chữ
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-white hover:border-[#0D4F09] text-[12px] font-semibold text-[#141714]"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#0D4F09]" />
            + Ảnh SP
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleUploadImageLayer(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => addLayer("badge")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-white hover:border-[#0D4F09] text-[12px] font-semibold text-[#141714]"
          >
            <BadgePercent className="w-3.5 h-3.5 text-[#0D4F09]" />
            + Tem Sale
          </button>
          <button
            type="button"
            onClick={() => addLayer("shape")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-white hover:border-[#0D4F09] text-[12px] font-semibold text-[#141714]"
          >
            <Square className="w-3.5 h-3.5 text-[#0D4F09]" />
            + Khối
          </button>
          <button
            type="button"
            onClick={() => addLayer("qr")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-white hover:border-[#0D4F09] text-[12px] font-semibold text-[#141714]"
          >
            <QrCode className="w-3.5 h-3.5 text-[#0D4F09]" />
            + Mã QR
          </button>
          <button
            type="button"
            onClick={() => addLayer("logo")}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-white hover:border-[#0D4F09] text-[12px] font-semibold text-[#141714]"
          >
            <Layers className="w-3.5 h-3.5 text-[#0D4F09]" />
            + Logo
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={() => {
              setHistory((prev) => {
                if (prev.length === 0) return prev;
                setDoc(prev[prev.length - 1]);
                return prev.slice(0, -1);
              });
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-white text-[12px] font-semibold text-[#3C443C] disabled:opacity-40"
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Hoàn tác
          </button>

          <button
            type="button"
            onClick={() => void handleExportPng()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0D4F09] text-white text-[12px] font-bold hover:bg-[#0a3f07] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất ảnh HD ({spec.w}×{spec.h})
          </button>
        </div>
      </div>

      {/* 3-Column Pro Editor: Left Templates & Layers | Center Interactive Canvas | Right Inspector */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[248px_1fr_270px] lg:min-h-0">
        {/* Left: Starter Templates + Layer Stack */}
        <div className="p-3 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-[#5E665E]">Mẫu khởi tạo nhanh</div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ["coffee-open", "Khai Trương"],
                  ["shopee-sale", "Flash Sale"],
                  ["hiring", "Tuyển Dụng"],
                  ["spa-luxury", "Spa / VIP"],
                ] as const
              ).map(([tpl, label]) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => {
                    const next = createStarterTemplate(tpl, activeBrandName || "ROAR COFFEE");
                    commitDoc(() => next);
                    setSelectedId(next.layers[next.layers.length - 1]?.id ?? null);
                  }}
                  className="px-2 py-1.5 rounded-lg border border-[#DCE1DA] bg-[#FAFBF9] hover:border-[#0D4F09] text-[11.5px] font-semibold text-[#232A23] truncate"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#ECEFE9]">
            <div className="text-[11px] font-bold text-[#5E665E]">Khổ ảnh & Nền</div>
            <div className="grid grid-cols-2 gap-1">
              {COMPOSER_RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => commitDoc((p) => ({ ...p, ratio: r.id as ComposerRatioId }))}
                  className={`py-1 rounded-md border text-[11px] font-semibold ${
                    doc.ratio === r.id
                      ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                      : "border-[#E3E6E1] text-[#4C544C]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="color"
                value={doc.bgColor}
                onChange={(e) => setDoc((p) => ({ ...p, bgColor: e.target.value }))}
                className="w-8 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                title="Màu nền 1"
              />
              {doc.useGradient && (
                <input
                  type="color"
                  value={doc.bgGradientTo}
                  onChange={(e) => setDoc((p) => ({ ...p, bgGradientTo: e.target.value }))}
                  className="w-8 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                  title="Màu nền 2"
                />
              )}
              <label className="text-[11.5px] text-[#3C443C] flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={doc.useGradient}
                  onChange={(e) => setDoc((p) => ({ ...p, useGradient: e.target.checked }))}
                  className="accent-[#0D4F09]"
                />
                Chuyển sắc
              </label>
            </div>
          </div>

          {/* Layers Stack (Top-to-Bottom) */}
          <div className="space-y-1.5 pt-2 border-t border-[#ECEFE9]">
            <div className="text-[11px] font-bold text-[#5E665E]">
              Danh sách lớp ({doc.layers.length})
            </div>
            <div className="space-y-1">
              {[...doc.layers].reverse().map((layer) => {
                const active = layer.id === selectedId;
                return (
                  <div
                    key={layer.id}
                    onClick={() => setSelectedId(layer.id)}
                    className={`px-2 py-1.5 rounded-lg border flex items-center justify-between gap-1 cursor-pointer ${
                      active
                        ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09]"
                        : "border-[#ECEFE9] bg-[#FAFBF9] text-[#283028] hover:border-[#CBD2CA]"
                    }`}
                  >
                    <span className="text-[11.5px] font-semibold truncate">{layer.name}</span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          updateLayerLive(layer.id, { visible: !layer.visible });
                        }}
                        className="p-1 rounded hover:bg-white/70"
                        title="Ẩn/Hiện"
                      >
                        {layer.visible ? (
                          <Eye className="w-3 h-3" />
                        ) : (
                          <EyeOff className="w-3 h-3 opacity-50" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          updateLayerLive(layer.id, { locked: !layer.locked });
                        }}
                        className="p-1 rounded hover:bg-white/70"
                        title="Khóa lớp"
                      >
                        {layer.locked ? (
                          <Lock className="w-3 h-3" />
                        ) : (
                          <Unlock className="w-3 h-3 opacity-45" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Center Interactive Direct-Manipulation Canvas */}
        <div className="p-4 bg-[#EEF1EC] flex flex-col items-center justify-center gap-2 overflow-auto">
          <div className="text-[11.5px] text-[#586058]">
            Kéo trực tiếp để di chuyển (tự hút giữa) · Kéo 4 góc để phóng to/thu nhỏ · Kéo chấm tròn trên để xoay
          </div>
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="max-h-[560px] max-w-full w-auto h-auto rounded-xl border border-[#D4D9D2] shadow-md bg-white touch-none cursor-move"
          />
        </div>

        {/* Right Layer Properties Inspector */}
        <div className="p-3.5 border-t lg:border-t-0 lg:border-l border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
          {selectedLayer ? (
            <>
              <div className="flex items-center justify-between pb-2 border-b border-[#ECEFE9]">
                <span className="text-[12px] font-bold text-[#141714] truncate">
                  {selectedLayer.name}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => reorderLayer(selectedLayer.id, 1)}
                    className="p-1 rounded border border-[#DCE1DA] hover:border-[#0D4F09]"
                    title="Đưa lên trên"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reorderLayer(selectedLayer.id, -1)}
                    className="p-1 rounded border border-[#DCE1DA] hover:border-[#0D4F09]"
                    title="Đưa xuống dưới"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    className="p-1 rounded border border-[#DCE1DA] hover:border-[#0D4F09]"
                    title="Nhân đôi lớp"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitDoc((p) => ({
                        ...p,
                        layers: p.layers.filter((l) => l.id !== selectedLayer.id),
                      }));
                      setSelectedId(null);
                    }}
                    className="p-1 rounded border border-[#DCE1DA] text-red-600 hover:bg-red-50"
                    title="Xóa lớp"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {(selectedLayer.kind === "text" || selectedLayer.kind === "badge") && (
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#4C544C] mb-1">
                      Nội dung chữ
                    </label>
                    <textarea
                      rows={selectedLayer.kind === "text" ? 3 : 1}
                      value={selectedLayer.text || ""}
                      onChange={(e) => updateLayerLive(selectedLayer.id, { text: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
                    />
                  </div>

                  {selectedLayer.kind === "badge" && (
                    <>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4C544C] mb-1">
                          Dòng phụ trên tem
                        </label>
                        <input
                          type="text"
                          value={selectedLayer.subText || ""}
                          onChange={(e) =>
                            updateLayerLive(selectedLayer.id, { subText: e.target.value })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(
                          [
                            ["starburst", "Ngôi sao"],
                            ["circle", "Tròn"],
                            ["ribbon", "Dải băng"],
                          ] as const
                        ).map(([st, label]) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => updateLayerLive(selectedLayer.id, { badgeStyle: st })}
                            className={`py-1 rounded border text-[11px] font-semibold ${
                              selectedLayer.badgeStyle === st
                                ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09]"
                                : "border-[#DCE1DA] text-[#586058]"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  {selectedLayer.kind === "text" && (
                    <>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-semibold text-[#4C544C]">Cỡ chữ</span>
                          <span className="font-mono">{selectedLayer.fontSize ?? 48}px</span>
                        </div>
                        <input
                          type="range"
                          min={18}
                          max={120}
                          value={selectedLayer.fontSize ?? 48}
                          onChange={(e) =>
                            updateLayerLive(selectedLayer.id, { fontSize: Number(e.target.value) })
                          }
                          className="studio-slider w-full"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-1">
                        {(["left", "center", "right"] as const).map((al) => (
                          <button
                            key={al}
                            type="button"
                            onClick={() => updateLayerLive(selectedLayer.id, { textAlign: al })}
                            className={`py-1 rounded border text-[11px] font-semibold ${
                              (selectedLayer.textAlign ?? "center") === al
                                ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09]"
                                : "border-[#DCE1DA] text-[#586058]"
                            }`}
                          >
                            {al === "left" ? "Trái" : al === "center" ? "Giữa" : "Phải"}
                          </button>
                        ))}
                      </div>

                      <label className="flex items-center justify-between text-[11.5px] cursor-pointer">
                        <span>Hộp nền sau chữ</span>
                        <input
                          type="checkbox"
                          checked={Boolean(selectedLayer.bgEnabled)}
                          onChange={(e) =>
                            updateLayerLive(selectedLayer.id, {
                              bgEnabled: e.target.checked,
                              bgColor: selectedLayer.bgColor || "#0D4F09",
                            })
                          }
                          className="accent-[#0D4F09]"
                        />
                      </label>
                    </>
                  )}

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4C544C]">
                      Chữ
                      <input
                        type="color"
                        value={selectedLayer.color || "#141714"}
                        onChange={(e) => updateLayerLive(selectedLayer.id, { color: e.target.value })}
                        className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                      />
                    </label>
                    {(selectedLayer.kind === "badge" || selectedLayer.bgEnabled) && (
                      <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4C544C]">
                        Nền
                        <input
                          type="color"
                          value={selectedLayer.bgColor || "#0D4F09"}
                          onChange={(e) =>
                            updateLayerLive(selectedLayer.id, { bgColor: e.target.value })
                          }
                          className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}

              {selectedLayer.kind === "shape" && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ["rect", "Khối đặc"],
                        ["outline", "Khung viền"],
                        ["circle", "Hình tròn"],
                      ] as const
                    ).map(([st, label]) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateLayerLive(selectedLayer.id, { shapeStyle: st })}
                        className={`py-1 rounded border text-[11px] font-semibold ${
                          selectedLayer.shapeStyle === st
                            ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09]"
                            : "border-[#DCE1DA] text-[#586058]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#4C544C]">
                      Màu
                      <input
                        type="color"
                        value={
                          selectedLayer.shapeStyle === "outline"
                            ? selectedLayer.strokeColor || "#0D4F09"
                            : selectedLayer.bgColor || "#0D4F09"
                        }
                        onChange={(e) =>
                          updateLayerLive(
                            selectedLayer.id,
                            selectedLayer.shapeStyle === "outline"
                              ? { strokeColor: e.target.value }
                              : { bgColor: e.target.value }
                          )
                        }
                        className="w-8 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              )}

              {selectedLayer.kind === "qr" && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#4C544C] mb-1">
                    Link / Nội dung mã QR
                  </label>
                  <input
                    type="text"
                    value={selectedLayer.qrPayload || ""}
                    onChange={(e) =>
                      updateLayerLive(selectedLayer.id, { qrPayload: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[11.5px] font-mono"
                  />
                </div>
              )}

              {/* Common Transform & Opacity Controls */}
              <div className="space-y-2.5 pt-2 border-t border-[#ECEFE9]">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-semibold text-[#4C544C]">Góc xoay</span>
                    <span className="font-mono tabular-nums">{selectedLayer.rotation}°</span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedLayer.rotation}
                    onChange={(e) =>
                      updateLayerLive(selectedLayer.id, { rotation: Number(e.target.value) })
                    }
                    className="studio-slider w-full"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-semibold text-[#4C544C]">Độ mờ (Opacity)</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(selectedLayer.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(selectedLayer.opacity * 100)}
                    onChange={(e) =>
                      updateLayerLive(selectedLayer.id, {
                        opacity: Number(e.target.value) / 100,
                      })
                    }
                    className="studio-slider w-full"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateLayerLive(selectedLayer.id, { x: spec.w / 2, y: spec.h / 2 })
                  }
                  className="w-full py-1.5 rounded-lg border border-[#DCE1DA] text-[11.5px] font-semibold text-[#283028] hover:bg-[#F5F7F4]"
                >
                  Căn giữa khung ảnh
                </button>
              </div>
            </>
          ) : (
            <div className="text-[12px] text-[#6A736A] py-8 text-center">
              Bấm chọn một lớp trên khung thiết kế hoặc ở cột bên trái để chỉnh sửa chi tiết.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
