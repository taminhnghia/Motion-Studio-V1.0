import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Download,
  Droplet,
  FileCode2,
  Lamp,
  Palette,
  Pipette,
  Upload,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import { createProDemoPhotoCanvas } from "../lib/proPhotoLabEngine";
import {
  CINEMA_REF_PRESETS,
  COMMERCIAL_COLORWAYS,
  RELIGHT_PRESETS,
  computeImageLabStats,
  exportCube3dLutFile,
  exportSixColorwaysZip,
  render3dRelightCanvas,
  renderColorTransferCanvas,
  renderObjectRecolorCanvas,
  type LabStats,
  type ObjectRecolorConfig,
  type RelightConfig,
} from "../lib/colorTransferRelightEngine";

interface ColorTransferRelightStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

type LabTab = "transfer" | "recolor" | "relight";

export function ColorTransferRelightStudio({
  logo,
  activeBrandName,
}: ColorTransferRelightStudioProps) {
  const brandTitle = activeBrandName || "ROAR COFFEE";
  const demoCanvas = useMemo(
    () => createProDemoPhotoCanvas(logo, brandTitle),
    [logo, brandTitle]
  );

  const [tab, setTab] = useState<LabTab>("transfer");
  const [sourcePhoto, setSourcePhoto] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState("studio-demo-photo.jpg");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeSource: HTMLImageElement | HTMLCanvasElement = sourcePhoto ?? demoCanvas;

  // --- Tab 1: Color Transfer + .CUBE LUT ---
  const [selectedRefPresetId, setSelectedRefPresetId] = useState<string>(CINEMA_REF_PRESETS[0].id);
  const [customRefImg, setCustomRefImg] = useState<HTMLImageElement | null>(null);
  const [customRefUrl, setCustomRefUrl] = useState<string | null>(null);
  const [customRefStats, setCustomRefStats] = useState<LabStats | null>(null);
  const [transferStrength, setTransferStrength] = useState<number>(80);
  const [preserveLuma, setPreserveLuma] = useState<boolean>(false);

  const srcLabStats = useMemo(() => computeImageLabStats(activeSource), [activeSource]);
  const activeRefStats: LabStats = useMemo(() => {
    if (selectedRefPresetId === "custom" && customRefStats) return customRefStats;
    return (
      CINEMA_REF_PRESETS.find((p) => p.id === selectedRefPresetId)?.stats ??
      CINEMA_REF_PRESETS[0].stats
    );
  }, [selectedRefPresetId, customRefStats]);

  // --- Tab 2: Object Recolor + 6 Colorway ---
  const [recolorCfg, setRecolorCfg] = useState<ObjectRecolorConfig>({
    pickedHex: "#2E7D32",
    toleranceDeg: 34,
    targetHue: 350,
    targetSatBoost: 15,
    targetLightShift: -4,
    strength: 92,
  });
  const [pickingColor, setPickingColor] = useState(false);

  // --- Tab 3: 3D Studio Relighting ---
  const [relightCfg, setRelightCfg] = useState<RelightConfig>(() => RELIGHT_PRESETS[0].config);
  const draggingLampRef = useRef<"keyLight" | "rimLight" | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mainInputRef = useRef<HTMLInputElement | null>(null);
  const refInputRef = useRef<HTMLInputElement | null>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = urlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Render active preview canvas
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const target = canvasRef.current;
      if (!target) return;

      let out: HTMLCanvasElement;
      if (tab === "transfer") {
        out = renderColorTransferCanvas(
          activeSource,
          srcLabStats,
          activeRefStats,
          transferStrength,
          preserveLuma,
          960
        );
      } else if (tab === "recolor") {
        out = renderObjectRecolorCanvas(activeSource, recolorCfg, 960);
      } else {
        out = render3dRelightCanvas(activeSource, relightCfg, 840);
      }

      target.width = out.width;
      target.height = out.height;
      const ctx = target.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(out, 0, 0);

      // Draw draggable 3D Lamp gizmos in Relight tab
      if (tab === "relight") {
        const lamps: Array<{ key: "keyLight" | "rimLight"; label: string }> = [
          { key: "keyLight", label: "Đèn chính" },
          { key: "rimLight", label: "Đèn viền" },
        ];
        for (const item of lamps) {
          const lamp = relightCfg[item.key];
          if (!lamp.enabled) continue;
          const lx = lamp.x * target.width;
          const ly = lamp.y * target.height;
          const r = Math.max(16, target.width * 0.02);
          ctx.save();
          ctx.shadowColor = lamp.color;
          ctx.shadowBlur = 18;
          ctx.fillStyle = lamp.color;
          ctx.beginPath();
          ctx.arc(lx, ly, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 3;
          ctx.stroke();

          ctx.fillStyle = "rgba(18,22,19,0.82)";
          ctx.fillRect(lx - 42, ly + r + 6, 84, 22);
          ctx.fillStyle = "#FFFFFF";
          ctx.font = '700 11px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(item.label, lx, ly + r + 17);
          ctx.restore();
        }
      }
    }, 28);
    return () => window.clearTimeout(timer);
  }, [
    tab,
    activeSource,
    srcLabStats,
    activeRefStats,
    transferStrength,
    preserveLuma,
    recolorCfg,
    relightCfg,
  ]);

  const handleUploadSource = async (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    urlsRef.current.push(url);
    try {
      const img = await loadImageElement(url);
      setSourcePhoto(img);
      setSourceName(file.name);
      setNotice(`Đã nạp ảnh "${file.name}".`);
    } catch {
      setNotice("Không thể đọc ảnh đã chọn.");
    }
  };

  const handleUploadReference = async (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    urlsRef.current.push(url);
    try {
      const img = await loadImageElement(url);
      setCustomRefImg(img);
      setCustomRefUrl(url);
      setCustomRefStats(computeImageLabStats(img));
      setSelectedRefPresetId("custom");
      setNotice(`Đã học chất màu CIE L*a*b* từ ảnh mẫu "${file.name}".`);
    } catch {
      setNotice("Không thể đọc ảnh tham chiếu.");
    }
  };

  const getNormPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = canvasRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormPos(e);
    if (!pt) return;

    // Eyedropper pick on ORIGINAL un-recolored image
    if (tab === "recolor") {
      const tmp = document.createElement("canvas");
      const rawW =
        activeSource instanceof HTMLImageElement
          ? activeSource.naturalWidth || activeSource.width
          : activeSource.width;
      const rawH =
        activeSource instanceof HTMLImageElement
          ? activeSource.naturalHeight || activeSource.height
          : activeSource.height;
      tmp.width = 480;
      tmp.height = Math.max(20, Math.round((rawH / Math.max(1, rawW)) * 480));
      const tCtx = tmp.getContext("2d");
      if (tCtx) {
        tCtx.drawImage(activeSource, 0, 0, tmp.width, tmp.height);
        const px = Math.min(tmp.width - 1, Math.round(pt.x * tmp.width));
        const py = Math.min(tmp.height - 1, Math.round(pt.y * tmp.height));
        const d = tCtx.getImageData(px, py, 1, 1).data;
        const hex = `#${[d[0], d[1], d[2]]
          .map((v) => v.toString(16).padStart(2, "0"))
          .join("")}`.toUpperCase();
        setRecolorCfg((prev) => ({ ...prev, pickedHex: hex }));
        setPickingColor(false);
        setNotice(`Đã chấm mẫu màu vật thể ${hex}. Kéo thanh Màu đích để đổi màu tức thì.`);
      }
      return;
    }

    // Drag 3D lamps directly on canvas
    if (tab === "relight") {
      const dKey = relightCfg.keyLight.enabled
        ? Math.hypot(relightCfg.keyLight.x - pt.x, relightCfg.keyLight.y - pt.y)
        : 9;
      const dRim = relightCfg.rimLight.enabled
        ? Math.hypot(relightCfg.rimLight.x - pt.x, relightCfg.rimLight.y - pt.y)
        : 9;
      if (dKey < 0.12 || dRim < 0.12) {
        draggingLampRef.current = dKey <= dRim ? "keyLight" : "rimLight";
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tab !== "relight" || !draggingLampRef.current) return;
    const pt = getNormPos(e);
    if (!pt) return;
    const lampKey = draggingLampRef.current;
    setRelightCfg((prev) => ({
      ...prev,
      [lampKey]: { ...prev[lampKey], x: pt.x, y: pt.y },
    }));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingLampRef.current) {
      draggingLampRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }
  };

  const handleExportCurrentImage = () => {
    setBusy(true);
    try {
      let full: HTMLCanvasElement;
      let suffix = "transfer";
      if (tab === "transfer") {
        full = renderColorTransferCanvas(
          activeSource,
          srcLabStats,
          activeRefStats,
          transferStrength,
          preserveLuma,
          2000
        );
      } else if (tab === "recolor") {
        full = renderObjectRecolorCanvas(activeSource, recolorCfg, 2000);
        suffix = "recolor";
      } else {
        full = render3dRelightCanvas(activeSource, relightCfg, 1800);
        suffix = "relight-3d";
      }
      full.toBlob(
        (blob) => {
          if (!blob) return;
          const base =
            sourceName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9-_]+/g, "-") || "photo";
          downloadBlobFile(blob, `${base}-${suffix}.png`);
          setNotice(`Đã tải ảnh sắc nét (${full.width}×${full.height}px).`);
        },
        "image/png"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportSixColorways = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await exportSixColorwaysZip(activeSource, recolorCfg, brandTitle);
      setNotice("Đã sinh 6 phối màu thương hiệu + bảng tổng hợp 3×2 trong gói ZIP.");
    } catch {
      setNotice("Không thể xuất bộ 6 phối màu.");
    } finally {
      setBusy(false);
    }
  };

  const handleExportCubeLut = () => {
    const refTitle =
      selectedRefPresetId === "custom"
        ? "Custom_Reference_Match"
        : CINEMA_REF_PRESETS.find((p) => p.id === selectedRefPresetId)?.label ?? "ROAR_LUT";
    exportCube3dLutFile(refTitle, srcLabStats, activeRefStats, transferStrength, preserveLuma);
    setNotice(
      `Đã xuất file 3D LUT (.CUBE 17×17×17) — nạp trực tiếp vào CapCut, Premiere & DaVinci Resolve.`
    );
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
      {/* Top Bar */}
      <div className="bg-white border border-[#E3E6E1] rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-1 p-0.5 bg-[#F4F5F2] border border-[#E3E6E1] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setTab("transfer");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              tab === "transfer"
                ? "bg-[#0D4F09] text-white"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Học màu & .CUBE LUT
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("recolor");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              tab === "recolor"
                ? "bg-[#0D4F09] text-white"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Droplet className="w-3.5 h-3.5" />
            Đổi màu & 6 Colorway
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("relight");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              tab === "relight"
                ? "bg-[#0D4F09] text-white"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Lamp className="w-3.5 h-3.5" />
            Chiếu đèn Studio 3D
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={mainInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              void handleUploadSource(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => mainInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 min-h-[34px] text-xs font-semibold text-[#141714] bg-white hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-[#0D4F09]" />
            Đổi ảnh gốc
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleExportCurrentImage}
            className="inline-flex items-center gap-1.5 px-3 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất ảnh PNG
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-3 py-1.5 text-xs font-medium text-[#0D4F09] bg-[#ECF5EB] border border-[#C6DFC4] rounded-lg shrink-0">
          {notice}
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-3">
        {/* Left: Live Interactive Stage */}
        <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3 flex flex-col gap-2 lg:min-h-0">
          <div className="flex items-center justify-between text-xs text-[#5E665E]">
            <span className="font-semibold text-[#141714] truncate">{sourceName}</span>
            <span>
              {tab === "transfer"
                ? "Chuyển màu không gian CIE L*a*b* giữ nguyên chi tiết"
                : tab === "recolor"
                  ? "Chạm trực tiếp vào vật thể trên ảnh để chấm mẫu màu cần đổi"
                  : "Kéo trực tiếp 2 bóng đèn sáng trên ảnh để đổi góc chiếu 3D"}
            </span>
          </div>

          <div className="flex-1 min-h-[340px] bg-[#161A17] rounded-xl border border-[#2B332D] flex items-center justify-center p-3 overflow-hidden">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`max-w-full max-h-full object-contain rounded-md shadow-lg touch-none ${
                tab === "recolor"
                  ? "cursor-crosshair"
                  : tab === "relight"
                    ? "cursor-grab active:cursor-grabbing"
                    : "cursor-default"
              }`}
            />
          </div>
        </div>

        {/* Right: Mode Controls */}
        <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-4 lg:min-h-0 overflow-y-auto">
          {/* TAB 1: COLOR TRANSFER & .CUBE LUT */}
          {tab === "transfer" && (
            <>
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#141714]">
                  1. Chọn hoặc Tải lên Ảnh Mẫu cần học màu
                </div>
                <input
                  ref={refInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadReference(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => refInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] text-xs font-semibold text-[#0D4F09] bg-[#ECF5EB] hover:bg-[#DCEFD9] border border-[#C6DFC4] rounded-xl cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Tải ảnh mẫu của bạn (Phim / Tạp chí / Studio)
                </button>

                {customRefImg && customRefUrl && (
                  <button
                    type="button"
                    onClick={() => setSelectedRefPresetId("custom")}
                    className={`w-full p-2 rounded-xl border flex items-center gap-2.5 cursor-pointer ${
                      selectedRefPresetId === "custom"
                        ? "border-[#0D4F09] bg-[#ECF5EB]"
                        : "border-[#DCE1DA] bg-[#FAFBF9]"
                    }`}
                  >
                    <img
                      src={customRefUrl}
                      alt="Ảnh mẫu"
                      className="w-12 h-12 rounded-lg object-cover shrink-0"
                    />
                    <div className="text-left min-w-0">
                      <div className="text-xs font-semibold text-[#141714] truncate">
                        Ảnh mẫu đã tải lên
                      </div>
                      <div className="text-[11px] text-[#5E665E]">
                        Đang dùng thống kê màu CIE L*a*b* thật
                      </div>
                    </div>
                  </button>
                )}

                <div className="space-y-1.5 pt-1">
                  {CINEMA_REF_PRESETS.map((preset) => {
                    const active = selectedRefPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setSelectedRefPresetId(preset.id)}
                        className={`w-full px-3 min-h-[38px] rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
                          active
                            ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09] font-semibold"
                            : "border-[#DCE1DA] bg-white text-[#2C332C] hover:bg-[#FAFBF9]"
                        }`}
                      >
                        <span className="text-xs">{preset.label}</span>
                        <span className="inline-flex items-center gap-1">
                          {preset.palette.map((hex) => (
                            <span
                              key={hex}
                              className="w-3.5 h-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-[#E3E6E1]" />

              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-[#3A423A]">Cường độ áp màu</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {transferStrength}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={transferStrength}
                    onChange={(e) => setTransferStrength(Number(e.target.value))}
                    className="w-full accent-[#0D4F09]"
                  />
                </div>

                <label className="flex items-center justify-between text-xs font-medium text-[#2C332C] cursor-pointer">
                  <span>Giữ nguyên độ sáng gốc (Chỉ đổi tông màu)</span>
                  <input
                    type="checkbox"
                    checked={preserveLuma}
                    onChange={(e) => setPreserveLuma(e.target.checked)}
                    className="w-4 h-4 accent-[#0D4F09]"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleExportCubeLut}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#141714] hover:bg-[#272D27] rounded-xl cursor-pointer transition-colors"
                >
                  <FileCode2 className="w-4 h-4" />
                  Xuất file .CUBE 3D LUT (CapCut / Premiere)
                </button>
              </div>
            </>
          )}

          {/* TAB 2: OBJECT RECOLOR + 6 COLORWAYS */}
          {tab === "recolor" && (
            <>
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#141714]">
                  1. Chấm màu vật thể muốn đổi
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className="w-10 h-10 rounded-lg border border-black/15 shrink-0"
                    style={{ backgroundColor: recolorCfg.pickedHex }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-[#141714] tabular-nums">
                      Màu đang chọn: {recolorCfg.pickedHex}
                    </div>
                    <div className="text-[11px] text-[#5E665E]">
                      Bấm trực tiếp lên ảnh bên trái để chấm màu mới
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickingColor((v) => !v)}
                    className={`p-2 rounded-lg border cursor-pointer ${
                      pickingColor
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#0D4F09] border-[#DCE1DA]"
                    }`}
                    title="Chấm màu từ ảnh"
                  >
                    <Pipette className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Độ rộng dải màu cần tách</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      ±{recolorCfg.toleranceDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={65}
                    value={recolorCfg.toleranceDeg}
                    onChange={(e) =>
                      setRecolorCfg((p) => ({ ...p, toleranceDeg: Number(e.target.value) }))
                    }
                    className="w-full accent-[#0D4F09]"
                  />
                </div>
              </div>

              <hr className="border-[#E3E6E1]" />

              <div className="space-y-3">
                <div className="text-xs font-bold text-[#141714]">
                  2. Màu mới (Giữ nguyên bóng đổ & nếp vải)
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Màu đích (Target Hue)</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {recolorCfg.targetHue}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={recolorCfg.targetHue}
                    onChange={(e) =>
                      setRecolorCfg((p) => ({ ...p, targetHue: Number(e.target.value) }))
                    }
                    className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
                    style={{
                      background:
                        "linear-gradient(90deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)",
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Độ tươi màu mới</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {recolorCfg.targetSatBoost > 0 ? `+${recolorCfg.targetSatBoost}` : recolorCfg.targetSatBoost}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-60}
                    max={80}
                    value={recolorCfg.targetSatBoost}
                    onChange={(e) =>
                      setRecolorCfg((p) => ({ ...p, targetSatBoost: Number(e.target.value) }))
                    }
                    className="w-full accent-[#0D4F09]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Sáng / Tối vật thể</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {recolorCfg.targetLightShift > 0 ? `+${recolorCfg.targetLightShift}` : recolorCfg.targetLightShift}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={recolorCfg.targetLightShift}
                    onChange={(e) =>
                      setRecolorCfg((p) => ({ ...p, targetLightShift: Number(e.target.value) }))
                    }
                    className="w-full accent-[#0D4F09]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {COMMERCIAL_COLORWAYS.map((cw) => (
                    <button
                      key={cw.id}
                      type="button"
                      onClick={() =>
                        setRecolorCfg((p) => ({
                          ...p,
                          targetHue: cw.hue,
                          targetSatBoost: cw.satBoost,
                          targetLightShift: cw.lightShift,
                        }))
                      }
                      className="flex items-center gap-1.5 px-2 min-h-[32px] text-[11px] font-medium bg-[#FAFBF9] hover:bg-[#ECF5EB] border border-[#DCE1DA] rounded-lg text-[#141714] cursor-pointer"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                        style={{ backgroundColor: cw.hex }}
                      />
                      <span className="truncate">{cw.label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleExportSixColorways()}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#141714] hover:bg-[#272D27] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
                >
                  <Archive className="w-4 h-4" />
                  Sinh trọn bộ 6 Phối màu + Bảng tổng hợp (.ZIP)
                </button>
              </div>
            </>
          )}

          {/* TAB 3: 3D STUDIO RELIGHTING */}
          {tab === "relight" && (
            <>
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#141714]">Kịch bản ánh sáng 3D có sẵn</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {RELIGHT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setRelightCfg(p.config)}
                      className="px-2.5 min-h-[34px] text-xs font-medium bg-[#FAFBF9] hover:bg-[#ECF5EB] hover:text-[#0D4F09] border border-[#DCE1DA] rounded-lg text-[#141714] cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <hr className="border-[#E3E6E1]" />

              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[#141714]">Môi trường & Độ nổi bề mặt</div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Ánh sáng nền (Ambient)</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {relightCfg.ambient}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={110}
                    value={relightCfg.ambient}
                    onChange={(e) =>
                      setRelightCfg((p) => ({ ...p, ambient: Number(e.target.value) }))
                    }
                    className="w-full accent-[#0D4F09]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Độ nổi khối bề mặt (Relief Depth)</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {relightCfg.reliefDepth}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={relightCfg.reliefDepth}
                    onChange={(e) =>
                      setRelightCfg((p) => ({ ...p, reliefDepth: Number(e.target.value) }))
                    }
                    className="w-full accent-[#0D4F09]"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#3A423A]">Phản chiếu bóng (Specular)</span>
                    <span className="font-semibold text-[#0D4F09] tabular-nums">
                      {relightCfg.specular}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={relightCfg.specular}
                    onChange={(e) =>
                      setRelightCfg((p) => ({ ...p, specular: Number(e.target.value) }))
                    }
                    className="w-full accent-[#0D4F09]"
                  />
                </div>
              </div>

              <hr className="border-[#E3E6E1]" />

              {(
                [
                  { key: "keyLight", title: "Đèn chính (Key Light)" },
                  { key: "rimLight", title: "Đèn viền (Rim Light)" },
                ] as const
              ).map(({ key, title }) => {
                const lamp = relightCfg[key];
                return (
                  <div key={key} className="space-y-2 pb-2 border-b border-[#EFEFED] last:border-b-0">
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs font-bold text-[#141714] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={lamp.enabled}
                          onChange={(e) =>
                            setRelightCfg((p) => ({
                              ...p,
                              [key]: { ...p[key], enabled: e.target.checked },
                            }))
                          }
                          className="w-4 h-4 accent-[#0D4F09]"
                        />
                        {title}
                      </label>
                      <input
                        type="color"
                        value={lamp.color}
                        onChange={(e) =>
                          setRelightCfg((p) => ({
                            ...p,
                            [key]: { ...p[key], color: e.target.value },
                          }))
                        }
                        className="w-7 h-6 rounded border border-[#DCE1DA] cursor-pointer"
                      />
                    </div>
                    {lamp.enabled && (
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#4F574F]">Công suất đèn</span>
                          <span className="font-semibold text-[#0D4F09] tabular-nums">
                            {lamp.intensity}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={200}
                          value={lamp.intensity}
                          onChange={(e) =>
                            setRelightCfg((p) => ({
                              ...p,
                              [key]: { ...p[key], intensity: Number(e.target.value) },
                            }))
                          }
                          className="w-full accent-[#0D4F09]"
                        />
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#4F574F]">Độ tỏa chùm sáng</span>
                          <span className="font-semibold text-[#0D4F09] tabular-nums">
                            {Math.round(lamp.radius * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={25}
                          max={140}
                          value={Math.round(lamp.radius * 100)}
                          onChange={(e) =>
                            setRelightCfg((p) => ({
                              ...p,
                              [key]: { ...p[key], radius: Number(e.target.value) / 100 },
                            }))
                          }
                          className="w-full accent-[#0D4F09]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
