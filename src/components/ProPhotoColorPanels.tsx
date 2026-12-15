import { useMemo, useRef, useState } from "react";
import { RotateCcw, Upload } from "lucide-react";
import {
  BLEND_MODES,
  CURVE_PRESETS,
  HSL_CHANNELS,
  OVERLAY_PRESETS,
  buildCurveLut,
  type CurveChannelId,
  type CurvePoint,
  type HistogramData,
  type HslChannelId,
  type PhotoshopBlendMode,
  type ProPhotoRecipe,
  type StudioOverlayPresetId,
} from "../lib/proPhotoLabEngine";

/* ============================================================================
 * SHARED SLIDER CONTROL
 * ============================================================================ */

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (val: number) => void;
  onCommit?: () => void;
}

export function ProSliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  onChange,
  onCommit,
}: SliderRowProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-[#3A423A]">{label}</span>
        <button
          type="button"
          onClick={() => {
            onChange(0);
            onCommit?.();
          }}
          title="Nhấp để đưa về 0"
          className="font-semibold text-[#0D4F09] tabular-nums hover:underline cursor-pointer"
        >
          {value > 0 && min < 0 ? `+${value}` : value}
          {suffix}
        </button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={() => onCommit?.()}
        onKeyUp={() => onCommit?.()}
        className="w-full h-1.5 accent-[#0D4F09] cursor-pointer"
      />
    </div>
  );
}

/* ============================================================================
 * 1. LIVE RGB + LUMINANCE HISTOGRAM
 * ============================================================================ */

export function LiveHistogramCard({ histogram }: { histogram: HistogramData | null }) {
  const paths = useMemo(() => {
    if (!histogram || histogram.maxBin <= 0) {
      return { r: "", g: "", b: "", l: "" };
    }
    const w = 256;
    const h = 76;
    const maxV = Math.max(1, histogram.maxBin);
    const makePath = (arr: Uint32Array) => {
      let d = `M 0 ${h}`;
      for (let i = 0; i < 256; i += 2) {
        const avg = (arr[i] + (arr[i + 1] ?? arr[i])) * 0.5;
        const y = h - Math.min(1, avg / maxV) * (h - 4);
        d += ` L ${i} ${y.toFixed(1)}`;
      }
      d += ` L ${w} ${h} Z`;
      return d;
    };
    return {
      r: makePath(histogram.r),
      g: makePath(histogram.g),
      b: makePath(histogram.b),
      l: makePath(histogram.luma),
    };
  }, [histogram]);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-[#5E665E]">
        <span className="font-semibold text-[#141714]">Biểu đồ Histogram RGB</span>
        {histogram && (
          <span className="tabular-nums">
            Tối {histogram.shadowClipPct}% · Cháy sáng {histogram.highlightClipPct}%
          </span>
        )}
      </div>
      <div className="bg-[#141815] rounded-lg border border-[#2B332D] p-1.5 overflow-hidden">
        <svg viewBox="0 0 256 76" className="w-full h-[68px] block" preserveAspectRatio="none">
          {/* Subtle vertical exposure guide lines */}
          <line x1="64" y1="0" x2="64" y2="76" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <line x1="128" y1="0" x2="128" y2="76" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <line x1="192" y1="0" x2="192" y2="76" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
          <path d={paths.r} fill="rgba(239, 68, 68, 0.38)" />
          <path d={paths.g} fill="rgba(34, 197, 94, 0.36)" />
          <path d={paths.b} fill="rgba(59, 130, 246, 0.38)" />
          <path d={paths.l} fill="rgba(255, 255, 255, 0.24)" stroke="rgba(255,255,255,0.55)" strokeWidth="0.8" />
        </svg>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. INTERACTIVE MONOTONE SPLINE TONE CURVE EDITOR
 * ============================================================================ */

interface ToneCurveEditorProps {
  curves: ProPhotoRecipe["curves"];
  onChangeCurves: (next: ProPhotoRecipe["curves"], commit?: boolean) => void;
}

const CHANNEL_META: Array<{ id: CurveChannelId; label: string; stroke: string }> = [
  { id: "rgb", label: "RGB", stroke: "#F5F7F5" },
  { id: "r", label: "Đỏ", stroke: "#F87171" },
  { id: "g", label: "Lục", stroke: "#4ADE80" },
  { id: "b", label: "Lam", stroke: "#60A5FA" },
];

export function ToneCurveEditor({ curves, onChangeCurves }: ToneCurveEditorProps) {
  const [channel, setChannel] = useState<CurveChannelId>("rgb");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const pts = curves[channel];
  const activeStroke = CHANNEL_META.find((c) => c.id === channel)?.stroke ?? "#FFFFFF";

  const curvePath = useMemo(() => {
    const lut = buildCurveLut(pts);
    let d = `M 0 ${255 - lut[0]}`;
    for (let x = 2; x < 256; x += 2) {
      d += ` L ${x} ${255 - lut[x]}`;
    }
    d += ` L 255 ${255 - lut[255]}`;
    return d;
  }, [pts]);

  const toCurveCoords = (e: React.PointerEvent<SVGSVGElement>): CurvePoint | null => {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = Math.round(Math.max(0, Math.min(255, ((e.clientX - rect.left) / rect.width) * 255)));
    const y = Math.round(
      Math.max(0, Math.min(255, (1 - (e.clientY - rect.top) / rect.height) * 255))
    );
    return { x, y };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const coord = toCurveCoords(e);
    if (!coord) return;

    // Check if near an existing point
    const nearIdx = pts.findIndex((p) => Math.hypot(p.x - coord.x, p.y - coord.y) <= 18);
    if (nearIdx >= 0) {
      setDragIdx(nearIdx);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Add new control point (max 7 points per channel)
    if (pts.length < 7) {
      const nextPts = [...pts, coord].sort((a, b) => a.x - b.x);
      const insertedIdx = nextPts.findIndex((p) => p.x === coord.x && p.y === coord.y);
      onChangeCurves({ ...curves, [channel]: nextPts }, false);
      setDragIdx(insertedIdx >= 0 ? insertedIdx : null);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null) return;
    const coord = toCurveCoords(e);
    if (!coord) return;
    const nextPts = [...pts];
    const isFirst = dragIdx === 0;
    const isLast = dragIdx === nextPts.length - 1;
    const minX = isFirst ? 0 : nextPts[dragIdx - 1].x + 6;
    const maxX = isLast ? 255 : nextPts[dragIdx + 1].x - 6;
    nextPts[dragIdx] = {
      x: isFirst ? 0 : isLast ? 255 : Math.max(minX, Math.min(maxX, coord.x)),
      y: coord.y,
    };
    onChangeCurves({ ...curves, [channel]: nextPts }, false);
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx !== null) {
      setDragIdx(null);
      onChangeCurves(curves, true);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  const handleRemovePoint = (idx: number) => {
    if (idx === 0 || idx === pts.length - 1) return;
    const nextPts = pts.filter((_, i) => i !== idx);
    onChangeCurves({ ...curves, [channel]: nextPts }, true);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#141714]">Đường cong Tone Curve</span>
        <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F0] rounded-md border border-[#E3E6E1]">
          {CHANNEL_META.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setChannel(ch.id)}
              className={`px-2 py-0.5 text-[10px] font-semibold rounded cursor-pointer transition-colors ${
                channel === ch.id
                  ? "bg-[#141714] text-white"
                  : "text-[#4F574F] hover:text-[#141714]"
              }`}
            >
              {ch.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-[#141815] rounded-lg border border-[#2B332D] p-2">
        <svg
          ref={svgRef}
          viewBox="0 0 255 255"
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
          className="w-full aspect-square max-h-[175px] mx-auto block touch-none cursor-crosshair select-none"
        >
          {/* 4x4 Tone Curve Grid */}
          {[64, 128, 192].map((v) => (
            <g key={v}>
              <line x1={v} y1={0} x2={v} y2={255} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
              <line x1={0} y1={v} x2={255} y2={v} stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
            </g>
          ))}
          {/* Reference identity diagonal */}
          <line
            x1="0"
            y1="255"
            x2="255"
            y2="0"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          {/* Spline curve */}
          <path d={curvePath} fill="none" stroke={activeStroke} strokeWidth="2.5" />
          {/* Draggable control points */}
          {pts.map((pt, idx) => (
            <circle
              key={`${idx}-${pt.x}`}
              cx={pt.x}
              cy={255 - pt.y}
              r={dragIdx === idx ? 7 : 5.5}
              fill={activeStroke}
              stroke="#141815"
              strokeWidth="2"
              onDoubleClick={(ev) => {
                ev.stopPropagation();
                handleRemovePoint(idx);
              }}
            />
          ))}
        </svg>
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#9CA69C]">
          <span>Chạm để thêm điểm · Nhấp đúp điểm để xóa</span>
          <button
            type="button"
            onClick={() =>
              onChangeCurves(
                {
                  ...curves,
                  [channel]: [
                    { x: 0, y: 0 },
                    { x: 255, y: 255 },
                  ],
                },
                true
              )
            }
            className="inline-flex items-center gap-1 text-[#DCE1DA] hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Đặt lại
          </button>
        </div>
      </div>

      {/* Quick Curve Presets */}
      <div className="flex flex-wrap gap-1">
        {CURVE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() =>
              onChangeCurves(
                { ...curves, [channel]: preset.points.map((p) => ({ ...p })) },
                true
              )
            }
            className="px-2 py-1 text-[10px] font-medium bg-[#F4F5F2] hover:bg-[#ECF5EB] hover:text-[#0D4F09] border border-[#E3E6E1] rounded-md text-[#3A423A] cursor-pointer transition-colors"
          >
            {preset.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. 8-CHANNEL SELECTIVE HSL & 3-ZONE SPLIT TONING PANEL
 * ============================================================================ */

interface HslGradingPanelProps {
  recipe: ProPhotoRecipe;
  onPatch: (patch: Partial<ProPhotoRecipe>, commit?: boolean) => void;
}

export function HslGradingPanel({ recipe, onPatch }: HslGradingPanelProps) {
  const [selectedHsl, setSelectedHsl] = useState<HslChannelId>("orange");
  const curHsl = recipe.hsl[selectedHsl];
  const curMeta = HSL_CHANNELS.find((c) => c.id === selectedHsl) ?? HSL_CHANNELS[0];

  const updateHsl = (field: "h" | "s" | "l", value: number, commit = false) => {
    onPatch(
      {
        hsl: {
          ...recipe.hsl,
          [selectedHsl]: { ...curHsl, [field]: value },
        },
      },
      commit
    );
  };

  const updateZone = (
    zone: "shadows" | "midtones" | "highlights",
    field: "hue" | "amount",
    value: number,
    commit = false
  ) => {
    onPatch(
      {
        grading: {
          ...recipe.grading,
          [zone]: { ...recipe.grading[zone], [field]: value },
        },
      },
      commit
    );
  };

  return (
    <div className="space-y-4">
      {/* 8-Channel Selective HSL */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#141714]">HSL Chọn lọc 8 Kênh Màu</span>
          <button
            type="button"
            onClick={() =>
              onPatch(
                {
                  hsl: {
                    ...recipe.hsl,
                    [selectedHsl]: { h: 0, s: 0, l: 0 },
                  },
                },
                true
              )
            }
            className="text-[11px] text-[#5E665E] hover:text-[#0D4F09] cursor-pointer"
          >
            Đặt lại kênh {curMeta.label}
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {HSL_CHANNELS.map((ch) => {
            const adj = recipe.hsl[ch.id];
            const edited = adj.h !== 0 || adj.s !== 0 || adj.l !== 0;
            const active = selectedHsl === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedHsl(ch.id)}
                className={`flex items-center gap-1.5 px-2 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
                  active
                    ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09] font-semibold"
                    : "border-[#DCE1DA] bg-white text-[#2C332C] hover:bg-[#FAFBF9]"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/15"
                  style={{ backgroundColor: ch.swatch }}
                />
                <span className="truncate">{ch.label}</span>
                {edited && <span className="ml-auto text-[9px] text-[#0D4F09]">•</span>}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5 pt-1">
          <ProSliderRow
            label={`Đổi sắc màu ${curMeta.label} (Hue)`}
            value={curHsl.h}
            min={-45}
            max={45}
            suffix="°"
            onChange={(v) => updateHsl("h", v, false)}
            onCommit={() => updateHsl("h", curHsl.h, true)}
          />
          <ProSliderRow
            label={`Độ bão hòa ${curMeta.label} (Saturation)`}
            value={curHsl.s}
            min={-100}
            max={100}
            onChange={(v) => updateHsl("s", v, false)}
            onCommit={() => updateHsl("s", curHsl.s, true)}
          />
          <ProSliderRow
            label={`Độ sáng ${curMeta.label} (Luminance)`}
            value={curHsl.l}
            min={-100}
            max={100}
            onChange={(v) => updateHsl("l", v, false)}
            onCommit={() => updateHsl("l", curHsl.l, true)}
          />
        </div>
      </div>

      <hr className="border-[#E3E6E1]" />

      {/* 3-Zone Color Grading (Split Toning) */}
      <div className="space-y-3">
        <div className="text-xs font-bold text-[#141714]">Phủ màu 3 Vùng (Color Grading)</div>

        {(
          [
            { id: "shadows", label: "Vùng tối (Shadows)" },
            { id: "midtones", label: "Trung tính (Midtones)" },
            { id: "highlights", label: "Vùng sáng (Highlights)" },
          ] as const
        ).map((z) => {
          const zoneVal = recipe.grading[z.id];
          return (
            <div key={z.id} className="space-y-1.5 pb-2 border-b border-[#EFEFED] last:border-b-0">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#2C332C] flex items-center gap-1.5">
                  <span
                    className="w-3 h-3 rounded-full border border-black/15"
                    style={{ backgroundColor: `hsl(${zoneVal.hue}, 82%, 52%)` }}
                  />
                  {z.label}
                </span>
                <span className="text-[#5E665E] tabular-nums">
                  {zoneVal.hue}° · {zoneVal.amount}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={zoneVal.hue}
                onChange={(e) => updateZone(z.id, "hue", Number(e.target.value), false)}
                onPointerUp={() => updateZone(z.id, "hue", zoneVal.hue, true)}
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background:
                    "linear-gradient(90deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)",
                }}
              />
              <ProSliderRow
                label="Cường độ phủ màu"
                value={zoneVal.amount}
                min={0}
                max={100}
                suffix="%"
                onChange={(v) => updateZone(z.id, "amount", v, false)}
                onCommit={() => updateZone(z.id, "amount", zoneVal.amount, true)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. DETAIL, CLARITY, DEHAZE, DENOISE, UNSHARP MASK & B&W CHANNEL MIXER
 * ============================================================================ */

interface DetailBwPanelProps {
  recipe: ProPhotoRecipe;
  onPatch: (patch: Partial<ProPhotoRecipe>, commit?: boolean) => void;
}

export function DetailBwPanel({ recipe, onPatch }: DetailBwPanelProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="text-xs font-bold text-[#141714]">Chi tiết & Độ trong trẻo</div>
        <ProSliderRow
          label="Clarity (Tăng khối trung tính)"
          value={recipe.clarity}
          min={-50}
          max={100}
          onChange={(v) => onPatch({ clarity: v }, false)}
          onCommit={() => onPatch({ clarity: recipe.clarity }, true)}
        />
        <ProSliderRow
          label="Dehaze (Khử sương mù / đục)"
          value={recipe.dehaze}
          min={-50}
          max={100}
          onChange={(v) => onPatch({ dehaze: v }, false)}
          onCommit={() => onPatch({ dehaze: recipe.dehaze }, true)}
        />
        <ProSliderRow
          label="Khử nhiễu ảnh tối (Bilateral Denoise)"
          value={recipe.denoise}
          min={0}
          max={100}
          onChange={(v) => onPatch({ denoise: v }, false)}
          onCommit={() => onPatch({ denoise: recipe.denoise }, true)}
        />
      </div>

      <hr className="border-[#E3E6E1]" />

      <div className="space-y-2.5">
        <div className="text-xs font-bold text-[#141714]">Tăng nét Unsharp Mask</div>
        <ProSliderRow
          label="Cường độ nét (Amount)"
          value={recipe.sharpenAmount}
          min={0}
          max={150}
          onChange={(v) => onPatch({ sharpenAmount: v }, false)}
          onCommit={() => onPatch({ sharpenAmount: recipe.sharpenAmount }, true)}
        />
        <ProSliderRow
          label="Bán kính viền (Radius)"
          value={recipe.sharpenRadius}
          min={1}
          max={4}
          step={0.5}
          suffix="px"
          onChange={(v) => onPatch({ sharpenRadius: v }, false)}
          onCommit={() => onPatch({ sharpenRadius: recipe.sharpenRadius }, true)}
        />
        <ProSliderRow
          label="Ngưỡng bảo vệ vùng mịn (Threshold)"
          value={recipe.sharpenThreshold}
          min={0}
          max={40}
          onChange={(v) => onPatch({ sharpenThreshold: v }, false)}
          onCommit={() => onPatch({ sharpenThreshold: recipe.sharpenThreshold }, true)}
        />
      </div>

      <hr className="border-[#E3E6E1]" />

      <div className="space-y-2.5">
        <div className="text-xs font-bold text-[#141714]">Hiệu ứng Ống kính & Hạt phim</div>
        <ProSliderRow
          label="Tối góc ống kính (Vignette)"
          value={recipe.vignette}
          min={0}
          max={80}
          onChange={(v) => onPatch({ vignette: v }, false)}
          onCommit={() => onPatch({ vignette: recipe.vignette }, true)}
        />
        <ProSliderRow
          label="Hạt phim Analog (Grain)"
          value={recipe.grain}
          min={0}
          max={80}
          onChange={(v) => onPatch({ grain: v }, false)}
          onCommit={() => onPatch({ grain: recipe.grain }, true)}
        />
      </div>

      <hr className="border-[#E3E6E1]" />

      <div className="space-y-2.5">
        <label className="flex items-center justify-between text-xs font-bold text-[#141714] cursor-pointer">
          <span>Đen trắng Nghệ thuật (Channel Mixer)</span>
          <input
            type="checkbox"
            checked={recipe.bwEnabled}
            onChange={(e) => onPatch({ bwEnabled: e.target.checked }, true)}
            className="w-4 h-4 accent-[#0D4F09]"
          />
        </label>
        {recipe.bwEnabled && (
          <div className="space-y-2 pt-1">
            <ProSliderRow
              label="Kênh Đỏ (Sáng da / gỗ)"
              value={recipe.bwMix.r}
              min={-50}
              max={150}
              suffix="%"
              onChange={(v) => onPatch({ bwMix: { ...recipe.bwMix, r: v } }, false)}
              onCommit={() => onPatch({ bwMix: recipe.bwMix }, true)}
            />
            <ProSliderRow
              label="Kênh Xanh lá (Lá cây / nền)"
              value={recipe.bwMix.g}
              min={-50}
              max={150}
              suffix="%"
              onChange={(v) => onPatch({ bwMix: { ...recipe.bwMix, g: v } }, false)}
              onCommit={() => onPatch({ bwMix: recipe.bwMix }, true)}
            />
            <ProSliderRow
              label="Kênh Xanh dương (Bầu trời / kịch tính)"
              value={recipe.bwMix.b}
              min={-50}
              max={150}
              suffix="%"
              onChange={(v) => onPatch({ bwMix: { ...recipe.bwMix, b: v } }, false)}
              onCommit={() => onPatch({ bwMix: recipe.bwMix }, true)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. PHOTOSHOP BLEND MODES & OVERLAY LAYER PANEL
 * ============================================================================ */

interface BlendOverlayPanelProps {
  recipe: ProPhotoRecipe;
  hasCustomOverlay: boolean;
  onUploadOverlay: (file: File) => void;
  onPatch: (patch: Partial<ProPhotoRecipe>, commit?: boolean) => void;
}

export function BlendOverlayPanel({
  recipe,
  hasCustomOverlay,
  onUploadOverlay,
  onPatch,
}: BlendOverlayPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="text-xs font-bold text-[#141714]">Lớp Chồng Ánh Sáng & Texture</div>
        <div className="grid grid-cols-1 gap-1.5">
          {OVERLAY_PRESETS.map((ov) => {
            const active = recipe.overlayPreset === ov.id;
            return (
              <button
                key={ov.id}
                type="button"
                onClick={() => {
                  if (ov.id === "custom-image" && !hasCustomOverlay) {
                    inputRef.current?.click();
                  } else {
                    onPatch(
                      {
                        overlayPreset: ov.id as StudioOverlayPresetId,
                        overlayBlend: ov.defaultBlend,
                      },
                      true
                    );
                  }
                }}
                className={`text-left px-3 min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer transition-colors flex items-center justify-between ${
                  active
                    ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                    : "bg-white border-[#DCE1DA] text-[#2C332C] hover:bg-[#FAFBF9]"
                }`}
              >
                <span>{ov.label}</span>
                {ov.id === "custom-image" && (
                  <Upload className="w-3.5 h-3.5 shrink-0 opacity-75" />
                )}
              </button>
            );
          })}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadOverlay(f);
            e.target.value = "";
          }}
        />
        {recipe.overlayPreset === "custom-image" && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold text-[#0D4F09] bg-[#ECF5EB] border border-[#C6DFC4] rounded-lg cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Đổi ảnh lớp phủ thứ 2
          </button>
        )}
      </div>

      {recipe.overlayPreset !== "none" && (
        <>
          <hr className="border-[#E3E6E1]" />
          <div className="space-y-2.5">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#141714]">
                Chế độ hòa trộn (Photoshop Blend Mode)
              </span>
              <select
                value={recipe.overlayBlend}
                onChange={(e) =>
                  onPatch({ overlayBlend: e.target.value as PhotoshopBlendMode }, true)
                }
                className="w-full px-2.5 min-h-[36px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              >
                {BLEND_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>

            <ProSliderRow
              label="Độ mờ lớp chồng (Opacity)"
              value={recipe.overlayOpacity}
              min={0}
              max={100}
              suffix="%"
              onChange={(v) => onPatch({ overlayOpacity: v }, false)}
              onCommit={() => onPatch({ overlayOpacity: recipe.overlayOpacity }, true)}
            />
          </div>
        </>
      )}
    </div>
  );
}
