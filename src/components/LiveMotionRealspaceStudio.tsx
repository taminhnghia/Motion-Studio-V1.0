import { useEffect, useRef, useState } from "react";
import { Download, Film, Flame, Frame, Pause, Play, Upload } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  createDefaultSignArtworkCanvas,
  createSampleCafeWallCanvas,
  createSampleHotCoffeePhoto,
  recordLiveMotionWebM,
  renderLiveMotionFrame,
  renderRealSpacePerspectiveCanvas,
  type LiveMotionConfig,
  type MotionAtmosphereId,
  type RealSpaceBlendMode,
  type RealSpaceConfig,
} from "../lib/liveMotionRealspaceEngine";

type SubMode = "live-motion" | "real-space";

interface LiveMotionRealspaceStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

export function LiveMotionRealspaceStudio({
  logo,
  activeBrandName,
}: LiveMotionRealspaceStudioProps) {
  const [subMode, setSubMode] = useState<SubMode>("live-motion");

  /* -------------------- TAB 1: STATIC TO LIVE MOTION VIDEO ADS -------------------- */
  const [motionSource, setMotionSource] = useState<HTMLImageElement | HTMLCanvasElement>(() =>
    createSampleHotCoffeePhoto()
  );
  const [motionCfg, setMotionCfg] = useState<LiveMotionConfig>({
    atmosphere: "steam-sparkle",
    ratio: "1:1",
    emitterX: 0.5,
    emitterY: 0.56,
    parallaxStrength: 55,
    effectIntensity: 80,
    showPromoBadge: true,
    promoTitle: "CÀ PHÊ NÓNG RANG MỘC",
    promoPrice: "39.000đ",
    accentColor: "#0D4F09",
  });
  const [playing, setPlaying] = useState(true);
  const [recording, setRecording] = useState(false);
  const [exportNotice, setExportNotice] = useState("");
  const motionCanvasRef = useRef<HTMLCanvasElement>(null);
  const motionInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (subMode !== "live-motion") return;
    const c = motionCanvasRef.current;
    if (!c) return;
    c.width = motionCfg.ratio === "9:16" ? 450 : 600;
    c.height = motionCfg.ratio === "9:16" ? 800 : 600;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const renderLoop = (now: number) => {
      const elapsed = playing ? (now - start) / 1000 : 1.8;
      renderLiveMotionFrame(ctx, c.width, c.height, motionSource, motionCfg, elapsed);
      if (playing) raf = requestAnimationFrame(renderLoop);
    };
    raf = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(raf);
  }, [subMode, motionSource, motionCfg, playing]);

  const handleMotionUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setMotionSource(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleCanvasClickSteam = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = motionCanvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const nx = Math.max(0.1, Math.min(0.9, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0.15, Math.min(0.85, (e.clientY - rect.top) / Math.max(1, rect.height)));
    setMotionCfg((p) => ({ ...p, emitterX: nx, emitterY: ny }));
  };

  const handleExportVideo = async () => {
    if (recording) return;
    setExportNotice("");
    setRecording(true);
    try {
      const blob = await recordLiveMotionWebM(motionSource, motionCfg, 5);
      if (blob) {
        downloadBlobFile(blob, `anh-dong-quang-cao-${motionCfg.ratio.replace(":", "x")}.webm`);
      } else {
        setExportNotice("Trình duyệt này chưa hỗ trợ ghi WebM trực tiếp. Bạn có thể bấm Tải khung ảnh HD (PNG) bên dưới.");
      }
    } finally {
      setRecording(false);
    }
  };

  const handleExportStillFrame = () => {
    const out = document.createElement("canvas");
    out.width = motionCfg.ratio === "9:16" ? 1080 : 1200;
    out.height = motionCfg.ratio === "9:16" ? 1920 : 1200;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    renderLiveMotionFrame(ctx, out.width, out.height, motionSource, motionCfg, 1.8);
    out.toBlob((b) => {
      if (b) downloadBlobFile(b, `anh-hieu-ung-khoi-${motionCfg.ratio.replace(":", "x")}.png`);
    }, "image/png");
  };

  /* -------------------- TAB 2: 4-CORNER REAL-SPACE WALL PREVIEW -------------------- */
  const [wallImg, setWallImg] = useState<HTMLImageElement | HTMLCanvasElement>(() =>
    createSampleCafeWallCanvas()
  );
  const [customArtworkUploaded, setCustomArtworkUploaded] = useState(false);
  const [artworkImg, setArtworkImg] = useState<HTMLImageElement | HTMLCanvasElement>(() =>
    createDefaultSignArtworkCanvas(logo, activeBrandName || "ROAR COFFEE")
  );

  useEffect(() => {
    if (!customArtworkUploaded) {
      setArtworkImg(createDefaultSignArtworkCanvas(logo, activeBrandName || "ROAR COFFEE"));
    }
  }, [logo, activeBrandName, customArtworkUploaded]);
  const [realCfg, setRealCfg] = useState<RealSpaceConfig>({
    corners: [
      { x: 0.27, y: 0.19 },
      { x: 0.72, y: 0.24 },
      { x: 0.71, y: 0.65 },
      { x: 0.26, y: 0.69 },
    ],
    blendMode: "source-over",
    opacity: 0.96,
    addWallShadow: true,
  });
  const realCanvasRef = useRef<HTMLCanvasElement>(null);
  const draggingCornerRef = useRef<number | null>(null);
  const wallInputRef = useRef<HTMLInputElement>(null);
  const artInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (subMode !== "real-space") return;
    const out = renderRealSpacePerspectiveCanvas(wallImg, artworkImg, realCfg, true, false);
    const target = realCanvasRef.current;
    if (target) {
      target.width = out.width;
      target.height = out.height;
      const ctx = target.getContext("2d");
      if (ctx) ctx.drawImage(out, 0, 0);
    }
  }, [subMode, wallImg, artworkImg, realCfg]);

  const handleWallUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setWallImg(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleArtworkUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setCustomArtworkUploaded(true);
        setArtworkImg(img);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const getNormPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = realCanvasRef.current;
    if (!c) return { x: 0.5, y: 0.5 };
    const rect = c.getBoundingClientRect();
    return {
      x: Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handleRealPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getNormPt(e);
    let nearest = -1;
    let bestDist = 0.08;
    realCfg.corners.forEach((corner, idx) => {
      const d = Math.hypot(corner.x - pt.x, corner.y - pt.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = idx;
      }
    });
    if (nearest >= 0) {
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingCornerRef.current = nearest;
    }
  };

  const handleRealPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const idx = draggingCornerRef.current;
    if (idx === null) return;
    const pt = getNormPt(e);
    setRealCfg((prev) => {
      const nextCorners = [...prev.corners] as RealSpaceConfig["corners"];
      nextCorners[idx] = pt;
      return { ...prev, corners: nextCorners };
    });
  };

  const handleRealPointerUp = () => {
    draggingCornerRef.current = null;
  };

  const handleExportRealSpace = () => {
    const out = renderRealSpacePerspectiveCanvas(wallImg, artworkImg, realCfg, false, true);
    out.toBlob((b) => {
      if (b) downloadBlobFile(b, `uom-khong-gian-quan-that-${Date.now()}.png`);
    }, "image/png");
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight">
            Ảnh Động Khói 3D Parallax & Ướm Không Gian Quán Thật 4 Góc
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Biến 1 ảnh tĩnh thành Video quảng cáo bốc khói / lấp lánh 30fps · Ướm Poster & Biển hiệu lên ảnh tường quán thật trước khi đi in
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
          {(
            [
              ["live-motion", "Ảnh Động Khói & 3D", Flame],
              ["real-space", "Ướm Quán Thật 4 Góc", Frame],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubMode(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap transition-colors ${
                subMode === id
                  ? "bg-white text-[#0D4F09] shadow-xs"
                  : "text-[#586058] hover:text-[#141714]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: LIVE MOTION VIDEO ADS */}
      {subMode === "live-motion" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[350px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#141714]">Ảnh tĩnh gốc (Món / SP)</span>
              <button
                type="button"
                onClick={() => motionInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141714] text-white text-[11.5px] font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                Chọn ảnh
              </button>
              <input
                ref={motionInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleMotionUpload(e.target.files?.[0])}
              />
            </div>

            <div>
              <span className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
                Hiệu ứng sống động trên ảnh
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["hot-steam", "Khói Nóng Bốc Lên"],
                    ["luxury-sparkle", "Tia Lấp Lánh Sang"],
                    ["gold-bokeh", "Hạt Vàng Lung Linh"],
                    ["steam-sparkle", "Khói + Lấp Lánh"],
                  ] as Array<[MotionAtmosphereId, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMotionCfg((p) => ({ ...p, atmosphere: id }))}
                    className={`py-2 px-2 rounded-lg border text-[11.5px] font-semibold ${
                      motionCfg.atmosphere === id
                        ? "border-[#0D4F09] bg-[#F2F7F1] text-[#0D4F09]"
                        : "border-[#E3E6E1] text-[#4C544C]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(["1:1", "9:16"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setMotionCfg((p) => ({ ...p, ratio: r }))}
                  className={`py-1.5 rounded-lg border text-[12px] font-semibold ${
                    motionCfg.ratio === r
                      ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                      : "border-[#E3E6E1] text-[#4C544C]"
                  }`}
                >
                  {r === "1:1" ? "Vuông 1:1 (FB Ads)" : "Dọc 9:16 (TikTok/Reels)"}
                </button>
              ))}
            </div>

            <div className="space-y-3 pt-1">
              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span className="font-semibold text-[#3C443C]">Chuyển động 2.5D Parallax</span>
                  <span className="font-mono tabular-nums font-bold">{motionCfg.parallaxStrength}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={motionCfg.parallaxStrength}
                  onChange={(e) =>
                    setMotionCfg((p) => ({ ...p, parallaxStrength: Number(e.target.value) }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span className="font-semibold text-[#3C443C]">Mật độ khói / hạt ánh sáng</span>
                  <span className="font-mono tabular-nums font-bold">{motionCfg.effectIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={motionCfg.effectIntensity}
                  onChange={(e) =>
                    setMotionCfg((p) => ({ ...p, effectIntensity: Number(e.target.value) }))
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#ECEFE9] space-y-2">
              <label className="flex items-center justify-between text-[12px] font-semibold text-[#141714] cursor-pointer">
                <span>Hiện thẻ giá nổi 2.5D chạy theo góc</span>
                <input
                  type="checkbox"
                  checked={motionCfg.showPromoBadge}
                  onChange={(e) =>
                    setMotionCfg((p) => ({ ...p, showPromoBadge: e.target.checked }))
                  }
                  className="accent-[#0D4F09] w-4 h-4"
                />
              </label>
              {motionCfg.showPromoBadge && (
                <div className="grid grid-cols-[1fr_110px] gap-2">
                  <input
                    type="text"
                    value={motionCfg.promoTitle}
                    onChange={(e) => setMotionCfg((p) => ({ ...p, promoTitle: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
                  />
                  <input
                    type="text"
                    value={motionCfg.promoPrice}
                    onChange={(e) => setMotionCfg((p) => ({ ...p, promoPrice: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono font-bold text-[#0D4F09]"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-[auto_1fr] gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="px-3.5 py-2.5 rounded-xl border border-[#DCE1DA] text-[#141714] hover:bg-[#F5F7F4]"
                  title={playing ? "Tạm dừng" : "Chạy thử"}
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleExportVideo}
                  disabled={recording}
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07] disabled:opacity-50"
                >
                  <Film className="w-4 h-4" />
                  {recording ? "Đang quay Video 5 giây..." : "Xuất Video Quảng Cáo 5s (.WebM)"}
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportStillFrame}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[#DCE1DA] text-[#283028] text-[12px] font-semibold hover:bg-[#F5F7F4]"
              >
                <Download className="w-3.5 h-3.5" />
                Tải 1 khung ảnh HD có khói & thẻ giá (PNG)
              </button>
              {exportNotice && (
                <p className="text-[11.5px] text-[#9A3412] bg-[#FFF7ED] border border-[#FDBA74] rounded-lg px-2.5 py-1.5">
                  {exportNotice}
                </p>
              )}
            </div>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-2.5 overflow-auto">
            <p className="text-[12px] text-[#586058]">
              Bấm trực tiếp vào miệng ly / tô thức ăn trên ảnh để đặt đúng điểm khói nóng bốc lên
            </p>
            <canvas
              ref={motionCanvasRef}
              onClick={handleCanvasClickSteam}
              className="max-h-[540px] max-w-full w-auto h-auto rounded-2xl border border-[#DCE1DA] shadow-md cursor-crosshair bg-black"
            />
          </div>
        </div>
      )}

      {/* TAB 2: 4-CORNER REAL-SPACE WALL PERSPECTIVE PREVIEW */}
      {subMode === "real-space" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[340px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => wallInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#141714] text-white text-[12px] font-semibold hover:bg-[#2a2f2a]"
              >
                <Upload className="w-3.5 h-3.5" />
                1. Tải ảnh tường / mặt tiền quán thật
              </button>
              <input
                ref={wallInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleWallUpload(e.target.files?.[0])}
              />

              <button
                type="button"
                onClick={() => artInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-[#0D4F09] text-[#0D4F09] bg-[#F2F7F1] text-[12px] font-bold hover:bg-[#e5f1e4]"
              >
                <Upload className="w-3.5 h-3.5" />
                2. Tải ảnh Biển hiệu / Poster / Menu cần ướm
              </button>
              <input
                ref={artInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleArtworkUpload(e.target.files?.[0])}
              />
            </div>

            <div className="pt-3 border-t border-[#ECEFE9] space-y-3">
              <div>
                <span className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
                  Hòa trộn ánh sáng với tường thật
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ["source-over", "Tự nhiên"],
                      ["multiply", "Hòa vân tường"],
                      ["hard-light", "Ánh đèn LED"],
                    ] as Array<[RealSpaceBlendMode, string]>
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setRealCfg((p) => ({ ...p, blendMode: mode }))}
                      className={`py-1.5 rounded-lg border text-[11.5px] font-semibold ${
                        realCfg.blendMode === mode
                          ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                          : "border-[#E3E6E1] text-[#4C544C]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span className="font-semibold text-[#3C443C]">Độ đậm ấn phẩm trên tường</span>
                  <span className="font-mono tabular-nums font-bold">
                    {Math.round(realCfg.opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  value={Math.round(realCfg.opacity * 100)}
                  onChange={(e) =>
                    setRealCfg((p) => ({ ...p, opacity: Number(e.target.value) / 100 }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <label className="flex items-center justify-between text-[12px] text-[#283028] cursor-pointer">
                <span>Đổ bóng khung bảng lên tường thật</span>
                <input
                  type="checkbox"
                  checked={realCfg.addWallShadow}
                  onChange={(e) => setRealCfg((p) => ({ ...p, addWallShadow: e.target.checked }))}
                  className="accent-[#0D4F09] w-4 h-4"
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  setRealCfg((p) => ({
                    ...p,
                    corners: [
                      { x: 0.27, y: 0.19 },
                      { x: 0.72, y: 0.24 },
                      { x: 0.71, y: 0.65 },
                      { x: 0.26, y: 0.69 },
                    ],
                  }))
                }
                className="w-full py-1.5 rounded-lg border border-[#DCE1DA] text-[11.5px] font-semibold text-[#4C544C] hover:bg-[#F5F7F4]"
              >
                Đặt lại 4 góc mặc định
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportRealSpace}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
            >
              <Download className="w-4 h-4" />
              Xuất ảnh Ướm Không Gian Thật (HD PNG)
            </button>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-2.5 overflow-auto">
            <p className="text-[12px] text-[#586058]">
              Kéo 4 chấm tròn xanh (1 → 4) khớp vào 4 góc khung tường / mặt tiền quán thật — App tự bẻ phối cảnh 3D chuẩn góc nhìn
            </p>
            <canvas
              ref={realCanvasRef}
              onPointerDown={handleRealPointerDown}
              onPointerMove={handleRealPointerMove}
              onPointerUp={handleRealPointerUp}
              onPointerCancel={handleRealPointerUp}
              className="max-h-[540px] max-w-full w-auto h-auto rounded-2xl border border-[#DCE1DA] shadow-md touch-none cursor-grab"
            />
          </div>
        </div>
      )}
    </div>
  );
}
