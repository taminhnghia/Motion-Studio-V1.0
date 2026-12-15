import { useEffect, useRef, useState } from "react";
import type {
  CloneStampStroke,
  CornerPoint,
  LocalMaskStroke,
  PerspectiveQuad,
  ProPhotoRecipe,
} from "../lib/proPhotoLabEngine";

export type StageToolMode = "view" | "warp" | "clone" | "local";
export type GuideGridMode = "none" | "thirds" | "golden";

interface ProPhotoStageProps {
  sourceImage: HTMLImageElement | HTMLCanvasElement;
  renderedCanvas: HTMLCanvasElement | null;
  recipe: ProPhotoRecipe;
  toolMode: StageToolMode;
  splitCompare: boolean;
  peekOriginal: boolean;
  gridMode: GuideGridMode;
  cloneRadiusPct: number; // 2..14 (% of min side)
  cloneOpacity: number; // 0.3..1
  clonePickingSource: boolean;
  cloneSourcePt: { x: number; y: number };
  localBrushRadiusPct: number;
  onSetCloneSourcePt: (pt: { x: number; y: number }) => void;
  onFinishClonePicking: () => void;
  onAddCloneStroke: (stroke: CloneStampStroke) => void;
  onAddLocalStroke: (stroke: LocalMaskStroke) => void;
  onUpdateLocalCenter: (cx: number, cy: number, commit?: boolean) => void;
  onUpdateWarpQuad: (quad: PerspectiveQuad, commit?: boolean) => void;
}

export function ProPhotoStage({
  sourceImage,
  renderedCanvas,
  recipe,
  toolMode,
  splitCompare,
  peekOriginal,
  gridMode,
  cloneRadiusPct,
  cloneOpacity,
  clonePickingSource,
  cloneSourcePt,
  localBrushRadiusPct,
  onSetCloneSourcePt,
  onFinishClonePicking,
  onAddCloneStroke,
  onAddLocalStroke,
  onUpdateLocalCenter,
  onUpdateWarpQuad,
}: ProPhotoStageProps) {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [splitPos, setSplitPos] = useState(0.5);
  const draggingSplitRef = useRef(false);
  const draggingCornerRef = useRef<keyof PerspectiveQuad | null>(null);
  const draggingLocalCenterRef = useRef(false);
  const activeStrokePtsRef = useRef<Array<{ x: number; y: number }>>([]);
  const [liveStrokePreview, setLiveStrokePreview] = useState<Array<{ x: number; y: number }>>([]);

  // Composite interactive stage canvas
  useEffect(() => {
    const target = displayCanvasRef.current;
    if (!target) return;

    const showRawForWarp = toolMode === "warp";
    const baseW = renderedCanvas
      ? renderedCanvas.width
      : sourceImage instanceof HTMLImageElement
        ? sourceImage.naturalWidth || 960
        : sourceImage.width;
    const baseH = renderedCanvas
      ? renderedCanvas.height
      : sourceImage instanceof HTMLImageElement
        ? sourceImage.naturalHeight || 720
        : sourceImage.height;

    target.width = baseW;
    target.height = baseH;
    const ctx = target.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, baseW, baseH);

    // 1. Draw Main Image (or Original when peeking / warping)
    if (showRawForWarp || peekOriginal || !renderedCanvas) {
      ctx.drawImage(sourceImage, 0, 0, baseW, baseH);
    } else if (splitCompare && toolMode === "view") {
      // Right side = Edited, Left side = Original
      ctx.drawImage(renderedCanvas, 0, 0, baseW, baseH);
      const cutX = Math.round(splitPos * baseW);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, cutX, baseH);
      ctx.clip();
      ctx.drawImage(sourceImage, 0, 0, baseW, baseH);
      ctx.restore();

      // Split divider line & crisp handle
      ctx.save();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = Math.max(2, baseW * 0.0025);
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(cutX, 0);
      ctx.lineTo(cutX, baseH);
      ctx.stroke();

      // Center drag circle
      const cy = baseH * 0.5;
      const r = Math.max(16, baseW * 0.019);
      ctx.fillStyle = "#0D4F09";
      ctx.beginPath();
      ctx.arc(cutX, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Left / Right arrows inside handle
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.moveTo(cutX - r * 0.45, cy);
      ctx.lineTo(cutX - r * 0.14, cy - r * 0.28);
      ctx.lineTo(cutX - r * 0.14, cy + r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cutX + r * 0.45, cy);
      ctx.lineTo(cutX + r * 0.14, cy - r * 0.28);
      ctx.lineTo(cutX + r * 0.14, cy + r * 0.28);
      ctx.closePath();
      ctx.fill();

      // Crisp corner labels
      const fontPx = Math.max(12, Math.round(baseW * 0.015));
      ctx.font = `700 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(20,23,20,0.72)";
      ctx.fillRect(14, 14, fontPx * 4.6, fontPx * 1.9);
      ctx.fillRect(baseW - 14 - fontPx * 4.2, 14, fontPx * 4.2, fontPx * 1.9);
      ctx.fillStyle = "#FFFFFF";
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText("TRƯỚC", 24, 14 + fontPx * 0.95);
      ctx.textAlign = "right";
      ctx.fillText("SAU", baseW - 24, 14 + fontPx * 0.95);
      ctx.restore();
    } else {
      ctx.drawImage(renderedCanvas, 0, 0, baseW, baseH);
    }

    // 2. Composition Guides (Rule of Thirds / Golden Ratio)
    if (gridMode !== "none") {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.42)";
      ctx.lineWidth = Math.max(1, baseW * 0.0012);
      const ratios = gridMode === "golden" ? [0.382, 0.618] : [1 / 3, 2 / 3];
      for (const rr of ratios) {
        ctx.beginPath();
        ctx.moveTo(baseW * rr, 0);
        ctx.lineTo(baseW * rr, baseH);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, baseH * rr);
        ctx.lineTo(baseW, baseH * rr);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Perspective 4-Corner Warp Overlay Handles
    if (toolMode === "warp") {
      const q = recipe.warpQuad;
      const pts: Array<{ key: keyof PerspectiveQuad; p: CornerPoint; label: string }> = [
        { key: "tl", p: q.tl, label: "1" },
        { key: "tr", p: q.tr, label: "2" },
        { key: "br", p: q.br, label: "3" },
        { key: "bl", p: q.bl, label: "4" },
      ];
      ctx.save();
      // Dim outside quad subtly
      ctx.fillStyle = "rgba(10,16,12,0.38)";
      ctx.fillRect(0, 0, baseW, baseH);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(q.tl.x * baseW, q.tl.y * baseH);
      ctx.lineTo(q.tr.x * baseW, q.tr.y * baseH);
      ctx.lineTo(q.br.x * baseW, q.br.y * baseH);
      ctx.lineTo(q.bl.x * baseW, q.bl.y * baseH);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(sourceImage, 0, 0, baseW, baseH);
      ctx.restore();

      // Quad perimeter + interior perspective guide grid
      ctx.strokeStyle = "#10B981";
      ctx.lineWidth = Math.max(2.5, baseW * 0.0028);
      ctx.beginPath();
      ctx.moveTo(q.tl.x * baseW, q.tl.y * baseH);
      ctx.lineTo(q.tr.x * baseW, q.tr.y * baseH);
      ctx.lineTo(q.br.x * baseW, q.br.y * baseH);
      ctx.lineTo(q.bl.x * baseW, q.bl.y * baseH);
      ctx.closePath();
      ctx.stroke();

      // 3x3 internal warp grid
      ctx.strokeStyle = "rgba(16,185,129,0.55)";
      ctx.lineWidth = Math.max(1, baseW * 0.0014);
      for (const f of [1 / 3, 2 / 3]) {
        const topX = (q.tl.x + (q.tr.x - q.tl.x) * f) * baseW;
        const topY = (q.tl.y + (q.tr.y - q.tl.y) * f) * baseH;
        const botX = (q.bl.x + (q.br.x - q.bl.x) * f) * baseW;
        const botY = (q.bl.y + (q.br.y - q.bl.y) * f) * baseH;
        ctx.beginPath();
        ctx.moveTo(topX, topY);
        ctx.lineTo(botX, botY);
        ctx.stroke();

        const leftX = (q.tl.x + (q.bl.x - q.tl.x) * f) * baseW;
        const leftY = (q.tl.y + (q.bl.y - q.tl.y) * f) * baseH;
        const rightX = (q.tr.x + (q.br.x - q.tr.x) * f) * baseW;
        const rightY = (q.tr.y + (q.br.y - q.tr.y) * f) * baseH;
        ctx.beginPath();
        ctx.moveTo(leftX, leftY);
        ctx.lineTo(rightX, rightY);
        ctx.stroke();
      }

      // Corner draggable handles
      const hr = Math.max(14, baseW * 0.017);
      for (const item of pts) {
        const cx = item.p.x * baseW;
        const cy = item.p.y * baseH;
        ctx.fillStyle = "#0D4F09";
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, hr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = `700 ${Math.round(hr * 0.95)}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(item.label, cx, cy + 1);
      }
      ctx.restore();
    }

    // 4. Clone Stamp Source Crosshair + Live Stroke Preview
    if (toolMode === "clone") {
      const sx = cloneSourcePt.x * baseW;
      const sy = cloneSourcePt.y * baseH;
      const r = Math.max(10, (cloneRadiusPct / 100) * Math.min(baseW, baseH));
      ctx.save();
      ctx.strokeStyle = "#10B981";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy);
      ctx.lineTo(sx + 12, sy);
      ctx.moveTo(sx, sy - 12);
      ctx.lineTo(sx, sy + 12);
      ctx.stroke();

      if (liveStrokePreview.length > 0) {
        ctx.strokeStyle = "rgba(16,185,129,0.55)";
        ctx.lineWidth = r * 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(liveStrokePreview[0].x * baseW, liveStrokePreview[0].y * baseH);
        for (let i = 1; i < liveStrokePreview.length; i++) {
          ctx.lineTo(liveStrokePreview[i].x * baseW, liveStrokePreview[i].y * baseH);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Local Adjustment Mask Overlay (Radial Circle OR Brush Preview)
    if (toolMode === "local") {
      ctx.save();
      if (recipe.localMask.mode === "radial") {
        const cx = recipe.localMask.centerX * baseW;
        const cy = recipe.localMask.centerY * baseH;
        const rad = recipe.localMask.radius * Math.min(baseW, baseH);
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#0D4F09";
        ctx.strokeStyle = "#FFFFFF";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(10, baseW * 0.012), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (liveStrokePreview.length > 0) {
        const r = Math.max(10, (localBrushRadiusPct / 100) * Math.min(baseW, baseH));
        ctx.strokeStyle = "rgba(251,146,60,0.45)";
        ctx.lineWidth = r * 1.5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(liveStrokePreview[0].x * baseW, liveStrokePreview[0].y * baseH);
        for (let i = 1; i < liveStrokePreview.length; i++) {
          ctx.lineTo(liveStrokePreview[i].x * baseW, liveStrokePreview[i].y * baseH);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [
    sourceImage,
    renderedCanvas,
    recipe,
    toolMode,
    splitCompare,
    splitPos,
    peekOriginal,
    gridMode,
    cloneRadiusPct,
    cloneSourcePt,
    localBrushRadiusPct,
    liveStrokePreview,
  ]);

  const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = displayCanvasRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormPoint(e);
    if (!pt) return;

    if (toolMode === "view" && splitCompare) {
      draggingSplitRef.current = true;
      setSplitPos(pt.x);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (toolMode === "warp") {
      const q = recipe.warpQuad;
      const entries: Array<[keyof PerspectiveQuad, CornerPoint]> = [
        ["tl", q.tl],
        ["tr", q.tr],
        ["br", q.br],
        ["bl", q.bl],
      ];
      let nearestKey: keyof PerspectiveQuad | null = null;
      let nearestDist = 0.085;
      for (const [k, cp] of entries) {
        const d = Math.hypot(cp.x - pt.x, cp.y - pt.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestKey = k;
        }
      }
      if (nearestKey) {
        draggingCornerRef.current = nearestKey;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }

    if (toolMode === "clone") {
      if (clonePickingSource || e.altKey) {
        onSetCloneSourcePt(pt);
        onFinishClonePicking();
        return;
      }
      activeStrokePtsRef.current = [pt];
      setLiveStrokePreview([pt]);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (toolMode === "local") {
      if (recipe.localMask.mode === "radial") {
        draggingLocalCenterRef.current = true;
        onUpdateLocalCenter(pt.x, pt.y, false);
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        activeStrokePtsRef.current = [pt];
        setLiveStrokePreview([pt]);
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormPoint(e);
    if (!pt) return;

    if (draggingSplitRef.current) {
      setSplitPos(Math.max(0.03, Math.min(0.97, pt.x)));
      return;
    }

    if (draggingCornerRef.current) {
      const key = draggingCornerRef.current;
      onUpdateWarpQuad(
        {
          ...recipe.warpQuad,
          [key]: { x: Math.max(0.01, Math.min(0.99, pt.x)), y: Math.max(0.01, Math.min(0.99, pt.y)) },
        },
        false
      );
      return;
    }

    if (draggingLocalCenterRef.current) {
      onUpdateLocalCenter(pt.x, pt.y, false);
      return;
    }

    if (activeStrokePtsRef.current.length > 0) {
      activeStrokePtsRef.current = [...activeStrokePtsRef.current, pt];
      setLiveStrokePreview(activeStrokePtsRef.current);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingSplitRef.current) {
      draggingSplitRef.current = false;
    }
    if (draggingCornerRef.current) {
      draggingCornerRef.current = null;
      onUpdateWarpQuad(recipe.warpQuad, true);
    }
    if (draggingLocalCenterRef.current) {
      draggingLocalCenterRef.current = false;
      onUpdateLocalCenter(recipe.localMask.centerX, recipe.localMask.centerY, true);
    }
    if (activeStrokePtsRef.current.length > 0) {
      const pts = activeStrokePtsRef.current;
      activeStrokePtsRef.current = [];
      setLiveStrokePreview([]);
      if (toolMode === "clone") {
        onAddCloneStroke({
          id: `cs_${Date.now().toString(36)}`,
          srcX: cloneSourcePt.x,
          srcY: cloneSourcePt.y,
          radiusNorm: cloneRadiusPct / 100,
          opacity: cloneOpacity,
          points: pts,
        });
      } else if (toolMode === "local") {
        onAddLocalStroke({
          id: `lm_${Date.now().toString(36)}`,
          radiusNorm: localBrushRadiusPct / 100,
          points: pts,
        });
      }
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const cursorClass =
    toolMode === "view" && splitCompare
      ? "cursor-ew-resize"
      : toolMode === "warp"
        ? "cursor-move"
        : toolMode === "clone" || toolMode === "local"
          ? "cursor-crosshair"
          : "cursor-default";

  return (
    <div className="flex-1 min-h-[340px] bg-[#161A17] rounded-xl border border-[#2B332D] flex items-center justify-center p-3 overflow-hidden relative select-none">
      <canvas
        ref={displayCanvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`max-w-full max-h-full object-contain rounded-md shadow-lg touch-none ${cursorClass}`}
      />
    </div>
  );
}
