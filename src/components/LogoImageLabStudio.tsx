import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Check,
  Copy,
  Download,
  Palette,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  VectorSquare,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import {
  downloadBlobFile,
  exportBrandVariantsZip,
  exportCanvasPng,
  extractDominantPalette,
  renderBrandVariantCanvas,
  renderRecoloredLogo,
  renderUpscaledDefringedLogo,
  vectorizeLogoToSvg,
  type BrandVariantKind,
  type VectorizeOptions,
} from "../lib/logoImageLabEngine";

interface LogoImageLabStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

type LabTab = "vector" | "upscale" | "recolor";

const VARIANT_META: Array<{ kind: BrandVariantKind; label: string; darkBg: boolean }> = [
  { kind: "original", label: "Bản màu chính", darkBg: false },
  { kind: "white", label: "Âm bản trắng", darkBg: true },
  { kind: "black", label: "Đen đơn sắc", darkBg: false },
  { kind: "gold", label: "Ép kim vàng", darkBg: true },
];

export function LogoImageLabStudio({ logo, activeBrandName }: LogoImageLabStudioProps) {
  const [labTab, setLabTab] = useState<LabTab>("vector");
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedSvg, setCopiedSvg] = useState(false);

  // 1. Vectorizer state
  const [vecOpts, setVecOpts] = useState<VectorizeOptions>({
    colorCount: 4,
    monoColor: "#0D4F09",
    smoothness: 38,
    detailLevel: "medium",
    smoothCurves: true,
  });
  const [vecPreviewBg, setVecPreviewBg] = useState<"checker" | "light" | "dark">("checker");

  // 2. Upscale + Defringe state
  const [upscaleScale, setUpscaleScale] = useState<2 | 3 | 4>(2);
  const [defringeStrength, setDefringeStrength] = useState(72);
  const [sharpenAmount, setSharpenAmount] = useState(48);
  const [alphaTighten, setAlphaTighten] = useState(25);
  const [splitPos, setSplitPos] = useState(50);

  // 3. Smart Palette Recolor state
  const [remap, setRemap] = useState<Record<string, string>>({});

  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const afterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const variantRefs = useRef<Record<BrandVariantKind, HTMLCanvasElement | null>>({
    original: null,
    white: null,
    black: null,
    gold: null,
  });

  const slug = useMemo(() => {
    const raw = (activeBrandName || "roar-logo")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    return raw || "roar-logo";
  }, [activeBrandName]);

  // Extract palette automatically whenever active logo changes
  const palette = useMemo(() => {
    if (!logo) return [];
    return extractDominantPalette(logo, 5);
  }, [logo]);

  useEffect(() => {
    setRemap({});
  }, [logo]);

  // Vectorizer output
  const vectorResult = useMemo(() => {
    if (!logo || labTab !== "vector") return null;
    return vectorizeLogoToSvg(logo, vecOpts);
  }, [logo, labTab, vecOpts]);

  // Upscale & Defringe output
  const upscaleResult = useMemo(() => {
    if (!logo || labTab !== "upscale") return null;
    return renderUpscaledDefringedLogo(logo, {
      scale: upscaleScale,
      defringeStrength,
      sharpenAmount,
      alphaTighten,
    });
  }, [logo, labTab, upscaleScale, defringeStrength, sharpenAmount, alphaTighten]);

  useEffect(() => {
    if (!upscaleResult || labTab !== "upscale") return;
    const drawTo = (target: HTMLCanvasElement | null, src: HTMLCanvasElement) => {
      if (!target) return;
      target.width = src.width;
      target.height = src.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(src, 0, 0);
      }
    };
    drawTo(beforeCanvasRef.current, upscaleResult.beforeCanvas);
    drawTo(afterCanvasRef.current, upscaleResult.afterCanvas);
  }, [upscaleResult, labTab]);

  // Recolored logo + 4 Brand Lockup Variants
  const recoloredCanvas = useMemo(() => {
    if (!logo || labTab !== "recolor") return null;
    return renderRecoloredLogo(logo, palette, remap, 1000);
  }, [logo, labTab, palette, remap]);

  useEffect(() => {
    if (!recoloredCanvas || labTab !== "recolor") return;
    VARIANT_META.forEach(({ kind }) => {
      const target = variantRefs.current[kind];
      if (!target) return;
      const rendered = renderBrandVariantCanvas(recoloredCanvas, kind);
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    });
  }, [recoloredCanvas, labTab]);

  const handleDownloadSvg = () => {
    if (!vectorResult?.svgString) return;
    downloadBlobFile(
      new Blob([vectorResult.svgString], { type: "image/svg+xml;charset=utf-8" }),
      `${slug}-vector.svg`
    );
    setNotice("Đã tải file vector chuẩn in khổ lớn (.svg).");
  };

  const handleCopySvg = async () => {
    if (!vectorResult?.svgString) return;
    try {
      await navigator.clipboard.writeText(vectorResult.svgString);
      setCopiedSvg(true);
      setNotice("Đã sao chép mã nguồn SVG vào bộ nhớ tạm.");
      window.setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      setNotice("Không thể sao chép tự động, vui lòng tải file .svg.");
    }
  };

  const handleDownloadUpscaled = async () => {
    if (!upscaleResult) return;
    await exportCanvasPng(upscaleResult.afterCanvas, `${slug}-${upscaleScale}x-clean.png`);
    setNotice(
      `Đã tải ảnh khử răng cưa ${upscaleResult.afterCanvas.width}×${upscaleResult.afterCanvas.height}px (.png).`
    );
  };

  const handleDownloadSingleVariant = async (kind: BrandVariantKind) => {
    if (!recoloredCanvas) return;
    const canvas = renderBrandVariantCanvas(recoloredCanvas, kind);
    await exportCanvasPng(canvas, `${slug}-${kind}.png`);
    setNotice(`Đã tải biến thể "${VARIANT_META.find((m) => m.kind === kind)?.label}" (.png).`);
  };

  const handleDownloadAllVariantsZip = async () => {
    if (!recoloredCanvas) return;
    await exportBrandVariantsZip(recoloredCanvas, slug);
    setNotice("Đã tải trọn bộ 4 biến thể logo thương hiệu (.zip).");
  };

  return (
    <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[332px_minmax(0,1fr)] gap-3">
      {/* LEFT INSPECTOR PANEL */}
      <aside className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-4 lg:overflow-y-auto">
        <div>
          <h2 className="text-sm font-semibold text-[#141714]">
            Phòng xử lý ảnh Logo
          </h2>
          <p className="text-xs text-[#5E665E] mt-0.5">
            Vector hóa SVG · Khử viền & Nâng nét 4x · Đổi màu theo vùng
          </p>
        </div>

        {/* 3-Mode Segmented Control */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F0] rounded-lg">
          {(
            [
              { id: "vector", label: "Vector SVG", Icon: VectorSquare },
              { id: "upscale", label: "Nâng nét 4x", Icon: Sparkles },
              { id: "recolor", label: "Đổi màu", Icon: Palette },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = labTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setLabTab(id);
                  setNotice(null);
                }}
                className={`flex items-center justify-center gap-1 min-h-[34px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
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

        {/* MODE 1: VECTORIZER CONTROLS */}
        {labTab === "vector" && (
          <div className="flex flex-col gap-4">
            <div>
              <span className="block text-xs font-medium text-[#2C332C] mb-1.5">
                Số lớp màu Vector
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {([1, 2, 4, 6] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setVecOpts((p) => ({ ...p, colorCount: cnt }))}
                    className={`min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      vecOpts.colorCount === cnt
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#2C332C] border-[#DCE1DA] hover:bg-[#F4F6F3]"
                    }`}
                  >
                    {cnt === 1 ? "Đơn sắc" : `${cnt} màu`}
                  </button>
                ))}
              </div>
            </div>

            {vecOpts.colorCount === 1 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#2C332C]">Màu nét đơn sắc</span>
                <label className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-[#4F574F] cursor-pointer">
                  <input
                    type="color"
                    value={vecOpts.monoColor || "#0D4F09"}
                    onChange={(e) =>
                      setVecOpts((p) => ({ ...p, monoColor: e.target.value }))
                    }
                    className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                  />
                  <span>{(vecOpts.monoColor || "#0D4F09").toUpperCase()}</span>
                </label>
              </div>
            )}

            <div>
              <span className="block text-xs font-medium text-[#2C332C] mb-1.5">
                Độ chi tiết đường nét
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "low", label: "Gọn nhẹ" },
                    { id: "medium", label: "Cân bằng" },
                    { id: "high", label: "Sắc nét" },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setVecOpts((p) => ({ ...p, detailLevel: d.id }))}
                    className={`min-h-[34px] text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      vecOpts.detailLevel === d.id
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#2C332C] border-[#DCE1DA] hover:bg-[#F4F6F3]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-[#2C332C]">Làm mượt góc cạnh</span>
                <span className="font-mono tabular-nums text-[#5E665E]">
                  {vecOpts.smoothness}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={vecOpts.smoothness}
                onChange={(e) =>
                  setVecOpts((p) => ({ ...p, smoothness: Number(e.target.value) }))
                }
                className="w-full accent-[#0D4F09]"
              />
            </div>

            <label className="flex items-center justify-between gap-2 text-xs text-[#2C332C] cursor-pointer">
              <span>Bo cong đường Bézier mềm mại</span>
              <input
                type="checkbox"
                checked={vecOpts.smoothCurves}
                onChange={(e) =>
                  setVecOpts((p) => ({ ...p, smoothCurves: e.target.checked }))
                }
                className="w-4 h-4 accent-[#0D4F09]"
              />
            </label>

            <div className="pt-2 border-t border-[#ECEFE9] flex flex-col gap-2">
              <button
                type="button"
                disabled={!vectorResult}
                onClick={handleDownloadSvg}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải file Vector (.SVG)</span>
              </button>
              <button
                type="button"
                disabled={!vectorResult}
                onClick={() => void handleCopySvg()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[36px] px-4 text-xs font-medium text-[#2C332C] bg-[#F5F7F3] hover:bg-[#EAEFE7] border border-[#DCE1DA] rounded-lg transition-colors cursor-pointer"
              >
                {copiedSvg ? (
                  <Check className="w-3.5 h-3.5 text-[#0D4F09]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedSvg ? "Đã sao chép mã SVG" : "Sao chép mã SVG"}</span>
              </button>
            </div>
          </div>
        )}

        {/* MODE 2: SMART UPSCALE & DEFRINGE CONTROLS */}
        {labTab === "upscale" && (
          <div className="flex flex-col gap-4">
            <div>
              <span className="block text-xs font-medium text-[#2C332C] mb-1.5">
                Hệ số phóng đại độ phân giải
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {([2, 3, 4] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setUpscaleScale(sc)}
                    className={`min-h-[34px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      upscaleScale === sc
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#2C332C] border-[#DCE1DA] hover:bg-[#F4F6F3]"
                    }`}
                  >
                    {sc}× HD
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-[#2C332C]">Khử viền trắng/xám thừa (Defringe)</span>
                <span className="font-mono tabular-nums text-[#5E665E]">{defringeStrength}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={defringeStrength}
                onChange={(e) => setDefringeStrength(Number(e.target.value))}
                className="w-full accent-[#0D4F09]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-[#2C332C]">Phục hồi độ sắc nét (Unsharp)</span>
                <span className="font-mono tabular-nums text-[#5E665E]">{sharpenAmount}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={sharpenAmount}
                onChange={(e) => setSharpenAmount(Number(e.target.value))}
                className="w-full accent-[#0D4F09]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-[#2C332C]">Siết biên chống răng cưa</span>
                <span className="font-mono tabular-nums text-[#5E665E]">{alphaTighten}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={alphaTighten}
                onChange={(e) => setAlphaTighten(Number(e.target.value))}
                className="w-full accent-[#0D4F09]"
              />
            </div>

            <div className="pt-2 border-t border-[#ECEFE9]">
              <button
                type="button"
                disabled={!upscaleResult}
                onClick={() => void handleDownloadUpscaled()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải ảnh siêu nét (.PNG)</span>
              </button>
            </div>
          </div>
        )}

        {/* MODE 3: SMART PALETTE RECOLOR & 4 VARIANTS */}
        {labTab === "recolor" && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#2C332C]">
                Bảng màu tự trích xuất ({palette.length} màu)
              </span>
              {Object.keys(remap).length > 0 && (
                <button
                  type="button"
                  onClick={() => setRemap({})}
                  className="inline-flex items-center gap-1 text-xs text-[#0D4F09] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Khôi phục</span>
                </button>
              )}
            </div>

            {palette.length === 0 ? (
              <p className="text-xs text-[#5E665E]">Chưa phát hiện màu sắc từ logo hiện tại.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {palette.map((col) => {
                  const activeHex = remap[col.hex] || col.hex;
                  return (
                    <div
                      key={col.hex}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 bg-[#F7F8F5] border border-[#E6EAE3] rounded-lg"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-6 h-6 rounded-md border border-black/10 shrink-0"
                          style={{ backgroundColor: col.hex }}
                          title={`Màu gốc ${col.hex}`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-mono tabular-nums text-[#141714]">
                            {activeHex}
                          </div>
                          <div className="text-[11px] text-[#5E665E] tabular-nums">
                            Chiếm {Math.round(col.ratio * 100)}% diện tích
                          </div>
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#0D4F09] font-medium cursor-pointer shrink-0">
                        <span>Đổi màu</span>
                        <input
                          type="color"
                          value={activeHex}
                          onChange={(e) =>
                            setRemap((prev) => ({
                              ...prev,
                              [col.hex]: e.target.value.toUpperCase(),
                            }))
                          }
                          className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 border-t border-[#ECEFE9]">
              <button
                type="button"
                disabled={!recoloredCanvas}
                onClick={() => void handleDownloadAllVariantsZip()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Tải trọn bộ 4 biến thể (.ZIP)</span>
              </button>
            </div>
          </div>
        )}

        {notice && (
          <p className="text-xs text-[#0D4F09] bg-[#EFF6EE] border border-[#CBE2C8] rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
      </aside>

      {/* RIGHT PREVIEW STAGE */}
      <section className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-y-auto">
        {!logo ? (
          <div className="flex-1 flex items-center justify-center text-sm text-[#5E665E] min-h-[320px]">
            Đang tải logo thương hiệu...
          </div>
        ) : labTab === "vector" && vectorResult ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECEFE9]">
              <div className="text-xs text-[#4F574F] tabular-nums">
                <span className="font-semibold text-[#141714]">Kết quả Vector SVG</span>
                <span className="mx-1.5">·</span>
                <span>{vectorResult.pathCount} đường nét</span>
                <span className="mx-1.5">·</span>
                <span>{vectorResult.layerColors.length} lớp màu</span>
                <span className="mx-1.5">·</span>
                <span>{(vectorResult.byteSize / 1024).toFixed(1)} KB</span>
              </div>
              <div className="inline-flex items-center gap-1 p-1 bg-[#F2F4F0] rounded-lg">
                {(
                  [
                    { id: "checker", label: "Trong suốt" },
                    { id: "light", label: "Nền sáng" },
                    { id: "dark", label: "Nền tối" },
                  ] as const
                ).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setVecPreviewBg(bg.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                      vecPreviewBg === bg.id
                        ? "bg-white text-[#141714] shadow-xs"
                        : "text-[#5E665E] hover:text-[#141714]"
                    }`}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`flex-1 min-h-[360px] rounded-xl border border-[#E3E6E1] flex items-center justify-center p-8 overflow-hidden ${
                vecPreviewBg === "dark"
                  ? "bg-[#161916]"
                  : vecPreviewBg === "light"
                  ? "bg-[#FBFBF9]"
                  : "bg-[repeating-conic-gradient(#ecefe9_0%_25%,#ffffff_0%_50%)] bg-[length:20px_20px]"
              }`}
            >
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(vectorResult.svgString)}`}
                alt="Bản xem trước logo Vector SVG"
                className="max-h-[380px] max-w-full w-auto h-auto object-contain"
              />
            </div>
          </>
        ) : labTab === "upscale" && upscaleResult ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECEFE9]">
              <div className="text-xs text-[#4F574F] tabular-nums">
                <span className="font-semibold text-[#141714]">So sánh Trước / Sau khử răng cưa</span>
                <span className="mx-1.5">·</span>
                <span>
                  Gốc {logo.bounds.w}×{logo.bounds.h}px → Đầu ra{" "}
                  {upscaleResult.afterCanvas.width}×{upscaleResult.afterCanvas.height}px
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#4F574F]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0D4F09]" />
                <span>Thanh kéo so sánh</span>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={splitPos}
                  onChange={(e) => setSplitPos(Number(e.target.value))}
                  className="w-28 accent-[#0D4F09]"
                />
              </div>
            </div>

            <div className="relative flex-1 min-h-[360px] rounded-xl border border-[#E3E6E1] bg-[repeating-conic-gradient(#ecefe9_0%_25%,#ffffff_0%_50%)] bg-[length:20px_20px] flex items-center justify-center p-6 overflow-hidden select-none">
              <div className="relative max-w-full max-h-[400px] flex items-center justify-center">
                {/* AFTER layer (full) */}
                <canvas
                  ref={afterCanvasRef}
                  className="max-h-[380px] max-w-full w-auto h-auto object-contain block"
                />
                {/* BEFORE layer (clipped to left side of splitPos) */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPos}% 0 0)` }}
                >
                  <canvas
                    ref={beforeCanvasRef}
                    className="max-h-[380px] max-w-full w-auto h-auto object-contain block"
                  />
                </div>
                {/* Vertical Split Divider */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#0D4F09] pointer-events-none"
                  style={{ left: `${splitPos}%` }}
                />
              </div>
              <span className="absolute top-3 left-3 text-xs font-medium text-[#141714] bg-white/90 px-2.5 py-1 rounded-md border border-[#DCE1DA]">
                Ảnh gốc
              </span>
              <span className="absolute top-3 right-3 text-xs font-semibold text-white bg-[#0D4F09] px-2.5 py-1 rounded-md">
                Sau khi nâng nét {upscaleScale}× & khử viền
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between pb-2 border-b border-[#ECEFE9]">
              <div className="text-xs text-[#4F574F]">
                <span className="font-semibold text-[#141714]">
                  4 Biến thể nhận diện chuẩn thương hiệu
                </span>
                <span className="mx-1.5">·</span>
                <span>Tự đồng bộ theo màu đã chỉnh</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
              {VARIANT_META.map(({ kind, label, darkBg }) => (
                <div
                  key={kind}
                  className="border border-[#E3E6E1] rounded-xl overflow-hidden flex flex-col"
                >
                  <div
                    className={`flex-1 min-h-[170px] flex items-center justify-center p-5 ${
                      darkBg ? "bg-[#151815]" : "bg-[#F8F9F6]"
                    }`}
                  >
                    <canvas
                      ref={(el) => {
                        variantRefs.current[kind] = el;
                      }}
                      className="max-h-[150px] max-w-full w-auto h-auto object-contain"
                    />
                  </div>
                  <div className="px-3 py-2 bg-white border-t border-[#ECEFE9] flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#141714]">{label}</span>
                    <button
                      type="button"
                      onClick={() => void handleDownloadSingleVariant(kind)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0D4F09] hover:bg-[#EFF6EE] rounded-md transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Tải PNG</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
