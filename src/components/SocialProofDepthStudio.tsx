import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Eraser,
  Layers,
  MessageSquareHeart,
  Plus,
  Ruler,
  Table2,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { exportCanvasPng } from "../lib/logoImageLabEngine";
import { createDemoProductCanvas } from "../lib/shopBatchFbEngine";
import {
  SIZE_CHART_PRESETS,
  applyPrivacyStrokesToScreenshot,
  createDemoFeedbackScreenshot,
  createDemoTransparentProduct,
  extractForegroundSubject,
  renderDepthTextPosterCanvas,
  renderSizeChartCanvas,
  renderSocialProofCardCanvas,
  renderSpecAnnotatedCanvas,
  type DepthTextConfig,
  type PrivacyBrushMode,
  type PrivacyStroke,
  type ProofRatioId,
  type SizeChartConfig,
  type SocialProofConfig,
  type SpecAnnotation,
} from "../lib/socialProofDepthEngine";

interface SocialProofDepthStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

type StudioTab = "feedback" | "spec-size" | "depth-text";

async function loadImageFile(file: File | undefined): Promise<HTMLImageElement | null> {
  if (!file) return null;
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Load error"));
      img.src = url;
    });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function SocialProofDepthStudio({ logo, activeBrandName }: SocialProofDepthStudioProps) {
  const [tab, setTab] = useState<StudioTab>("feedback");
  const [notice, setNotice] = useState<string | null>(null);

  /* ---- TAB 1: SOCIAL PROOF FEEDBACK + PRIVACY BRUSH ---- */
  const demoShot = useMemo(() => createDemoFeedbackScreenshot(), []);
  const [shotImg, setShotImg] = useState<HTMLImageElement | HTMLCanvasElement>(demoShot);
  const [brushMode, setBrushMode] = useState<PrivacyBrushMode>("mosaic");
  const [brushRadius, setBrushRadius] = useState(4.5); // % of width
  const [strokes, setStrokes] = useState<PrivacyStroke[]>([]);
  const [proofCfg, setProofCfg] = useState<SocialProofConfig>(() => ({
    ratio: "4:5",
    brandName: activeBrandName || "ROAR COFFEE",
    accentColor: "#0D4F09",
    bgTone: "cream",
    headline: "KHÁCH HÀNG NÓI GÌ VỀ QUÁN?",
    quote: "Cả văn phòng ai uống cũng khen béo thơm vừa miệng!",
    customerTag: "Feedback thực tế · Đã che thông tin cá nhân",
    stars: 5,
  }));
  const proofCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const shotRectRef = useRef({ x: 0, y: 0, w: 1, h: 1 });
  const drawingRef = useRef(false);
  const shotUploadRef = useRef<HTMLInputElement | null>(null);

  /* ---- TAB 2: SPEC CALLOUT + SIZE CHART ---- */
  const [specSubTab, setSpecSubTab] = useState<"callout" | "size-chart">("callout");
  const demoSpecPhoto = useMemo(() => createDemoProductCanvas("tote"), []);
  const [specPhoto, setSpecPhoto] = useState<HTMLImageElement | HTMLCanvasElement>(demoSpecPhoto);
  const [annotations, setAnnotations] = useState<SpecAnnotation[]>([
    {
      id: "ann-1",
      kind: "dimension",
      x1: 0.25,
      y1: 0.34,
      x2: 0.25,
      y2: 0.75,
      label: "Cao 38 cm",
      color: "#0D4F09",
    },
    {
      id: "ann-2",
      kind: "dimension",
      x1: 0.32,
      y1: 0.81,
      x2: 0.68,
      y2: 0.81,
      label: "Rộng 34 cm",
      color: "#0D4F09",
    },
    {
      id: "ann-3",
      kind: "callout",
      x1: 0.56,
      y1: 0.45,
      x2: 0.8,
      y2: 0.3,
      label: "Vải Canvas 100% dày dặn",
      color: "#141714",
    },
  ]);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>("ann-1");
  const dragAnnRef = useRef<{ id: string; handle: "p1" | "p2" } | null>(null);
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specUploadRef = useRef<HTMLInputElement | null>(null);

  const [sizeCfg, setSizeCfg] = useState<SizeChartConfig>(() => ({
    brandName: activeBrandName || "ROAR COFFEE",
    title: SIZE_CHART_PRESETS[0].title,
    subtitle: SIZE_CHART_PRESETS[0].subtitle,
    accentColor: "#0D4F09",
    headers: SIZE_CHART_PRESETS[0].headers,
    rawRows: SIZE_CHART_PRESETS[0].rawRows,
    fitNote: SIZE_CHART_PRESETS[0].fitNote,
  }));
  const sizeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  /* ---- TAB 3: DEPTH TEXT BEHIND SUBJECT + GLASS REFLECTION ---- */
  const demoDepthProduct = useMemo(() => createDemoTransparentProduct(), []);
  const [depthRawPhoto, setDepthRawPhoto] =
    useState<HTMLImageElement | HTMLCanvasElement>(demoDepthProduct);
  const [depthCfg, setDepthCfg] = useState<DepthTextConfig>({
    ratio: "4:5",
    headline: "SIGNATURE\nROAST",
    subline: "ROAR COFFEE · LIMITED EDITION",
    textColor: "#F5F0E1",
    bgColor1: "#163015",
    bgColor2: "#091009",
    fontSizePct: 22,
    textOffsetY: -6,
    outlineOnly: false,
    cutoutTolerance: 36,
    reflectionStrength: 38,
    shadowStrength: 55,
    subjectScale: 0.96,
  });
  const depthCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const depthUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!activeBrandName) return;
    setProofCfg((p) => ({ ...p, brandName: activeBrandName }));
    setSizeCfg((p) => ({ ...p, brandName: activeBrandName }));
    setDepthCfg((p) => ({ ...p, subline: `${activeBrandName.toUpperCase()} · SIGNATURE EDITION` }));
  }, [activeBrandName]);

  // Render Tab 1: Feedback Card + Privacy Strokes
  useEffect(() => {
    if (tab !== "feedback" || !proofCanvasRef.current) return;
    const cleanShot = applyPrivacyStrokesToScreenshot(shotImg, strokes);
    const { canvas, shotRect } = renderSocialProofCardCanvas(cleanShot, proofCfg, logo);
    shotRectRef.current = shotRect;
    const dst = proofCanvasRef.current;
    dst.width = canvas.width;
    dst.height = canvas.height;
    const ctx = dst.getContext("2d");
    if (ctx) ctx.drawImage(canvas, 0, 0);
  }, [tab, shotImg, strokes, proofCfg, logo]);

  // Render Tab 2A: Spec Annotated Photo
  useEffect(() => {
    if (tab !== "spec-size" || specSubTab !== "callout" || !specCanvasRef.current) return;
    const rendered = renderSpecAnnotatedCanvas(
      specPhoto,
      annotations,
      selectedAnnId,
      activeBrandName || "ROAR COFFEE",
      true
    );
    const dst = specCanvasRef.current;
    dst.width = rendered.width;
    dst.height = rendered.height;
    const ctx = dst.getContext("2d");
    if (ctx) ctx.drawImage(rendered, 0, 0);
  }, [tab, specSubTab, specPhoto, annotations, selectedAnnId, activeBrandName]);

  // Render Tab 2B: Size Chart
  useEffect(() => {
    if (tab !== "spec-size" || specSubTab !== "size-chart" || !sizeCanvasRef.current) return;
    const rendered = renderSizeChartCanvas(sizeCfg, logo);
    const dst = sizeCanvasRef.current;
    dst.width = rendered.width;
    dst.height = rendered.height;
    const ctx = dst.getContext("2d");
    if (ctx) ctx.drawImage(rendered, 0, 0);
  }, [tab, specSubTab, sizeCfg, logo]);

  // Memoize foreground subject cutout for Tab 3
  const extractedSubject = useMemo(() => {
    if (tab !== "depth-text") return null;
    return extractForegroundSubject(depthRawPhoto, depthCfg.cutoutTolerance);
  }, [tab, depthRawPhoto, depthCfg.cutoutTolerance]);

  // Render Tab 3: Depth Text Behind Subject
  useEffect(() => {
    if (tab !== "depth-text" || !extractedSubject || !depthCanvasRef.current) return;
    const rendered = renderDepthTextPosterCanvas(extractedSubject, depthCfg, logo);
    const dst = depthCanvasRef.current;
    dst.width = rendered.width;
    dst.height = rendered.height;
    const ctx = dst.getContext("2d");
    if (ctx) ctx.drawImage(rendered, 0, 0);
  }, [tab, extractedSubject, depthCfg, logo]);

  /* ---- Pointer handlers for Tab 1 Privacy Brush ---- */
  const mapProofPointerToShot = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = proofCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const sr = shotRectRef.current;
    if (cx < sr.x || cx > sr.x + sr.w || cy < sr.y || cy > sr.y + sr.h) return null;
    return {
      x: (cx - sr.x) / Math.max(1, sr.w),
      y: (cy - sr.y) / Math.max(1, sr.h),
    };
  };

  const handleProofPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = mapProofPointerToShot(e);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    setStrokes((prev) => [
      ...prev,
      { mode: brushMode, radiusNorm: brushRadius / 100, points: [pt] },
    ]);
  };

  const handleProofPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const pt = mapProofPointerToShot(e);
    if (!pt) return;
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const last = copy[copy.length - 1];
      copy[copy.length - 1] = { ...last, points: [...last.points, pt] };
      return copy;
    });
  };

  const handleProofPointerUp = () => {
    drawingRef.current = false;
  };

  /* ---- Pointer handlers for Tab 2A Spec Annotations ---- */
  const mapSpecPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = specCanvasRef.current;
    if (!canvas) return { x: 0.5, y: 0.5 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0.03, Math.min(0.97, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleSpecPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = mapSpecPointer(e);
    let best: { id: string; handle: "p1" | "p2"; dist: number } | null = null;
    for (const ann of annotations) {
      const d1 = Math.hypot(pt.x - ann.x1, pt.y - ann.y1);
      const d2 = Math.hypot(pt.x - ann.x2, pt.y - ann.y2);
      if (d1 < 0.08 && (!best || d1 < best.dist)) best = { id: ann.id, handle: "p1", dist: d1 };
      if (d2 < 0.08 && (!best || d2 < best.dist)) best = { id: ann.id, handle: "p2", dist: d2 };
    }
    if (best) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setSelectedAnnId(best.id);
      dragAnnRef.current = { id: best.id, handle: best.handle };
    }
  };

  const handleSpecPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragAnnRef.current;
    if (!drag) return;
    const pt = mapSpecPointer(e);
    setAnnotations((prev) =>
      prev.map((a) =>
        a.id === drag.id
          ? drag.handle === "p1"
            ? { ...a, x1: pt.x, y1: pt.y }
            : { ...a, x2: pt.x, y2: pt.y }
          : a
      )
    );
  };

  const handleSpecPointerUp = () => {
    dragAnnRef.current = null;
  };

  const selectedAnn = annotations.find((a) => a.id === selectedAnnId) ?? null;

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
      {/* Top Studio Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E3E6E1] rounded-xl overflow-x-auto no-scrollbar">
          {(
            [
              { id: "feedback", label: "Feedback 5★ & Che mờ SĐT", Icon: MessageSquareHeart },
              { id: "spec-size", label: "Đo Kích thước & Bảng Size", Icon: Ruler },
              { id: "depth-text", label: "Chữ Ẩn Sau SP & Phản chiếu", Icon: Layers },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === id ? "bg-[#0D4F09] text-white" : "text-[#4F574F] hover:text-[#141714]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
        {notice && (
          <span className="text-xs font-medium text-[#0D4F09] bg-[#ECF5EB] border border-[#CBE2C8] px-3 py-1 rounded-lg">
            {notice}
          </span>
        )}
      </div>

      {/* TAB 1: SOCIAL PROOF FEEDBACK + PRIVACY BRUSH */}
      {tab === "feedback" && (
        <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-3">
          <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-2.5 lg:min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#141714]">
                Quẹt chuột trực tiếp lên khung tin nhắn để che mờ SĐT / địa chỉ khách hàng
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={shotUploadRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const img = await loadImageFile(e.target.files?.[0]);
                    if (img) {
                      setShotImg(img);
                      setStrokes([]);
                    }
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => shotUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Tải ảnh chụp tin nhắn
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[340px] bg-[#ECEFE9] rounded-xl border border-[#E3E6E1] p-4 flex items-center justify-center overflow-hidden">
              <canvas
                ref={proofCanvasRef}
                onPointerDown={handleProofPointerDown}
                onPointerMove={handleProofPointerMove}
                onPointerUp={handleProofPointerUp}
                onPointerCancel={handleProofPointerUp}
                className="max-w-full max-h-[450px] object-contain rounded-lg shadow-md touch-none cursor-crosshair"
              />
            </div>
          </section>

          <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3.5 lg:min-h-0 overflow-y-auto studio-scroll">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                  1. Bút che thông tin nhạy cảm
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={strokes.length === 0}
                    onClick={() => setStrokes((p) => p.slice(0, -1))}
                    className="p-1.5 text-[#3A423A] hover:bg-[#F4F5F2] disabled:opacity-40 rounded-md cursor-pointer"
                    title="Hoàn tác nét che"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={strokes.length === 0}
                    onClick={() => setStrokes([])}
                    className="p-1.5 text-[#B42318] hover:bg-[#FEF3F2] disabled:opacity-40 rounded-md cursor-pointer"
                    title="Xóa hết nét che"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "mosaic", label: "Khảm ô" },
                    { id: "blur", label: "Làm mờ" },
                    { id: "solid", label: "Băng đen" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setBrushMode(m.id)}
                    className={`min-h-[32px] text-xs font-semibold rounded-lg border cursor-pointer ${
                      brushMode === m.id
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#3A423A] border-[#DCE1DA]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[#3A423A]">Cỡ đầu bút che</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">{brushRadius}%</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={10}
                  step={0.5}
                  value={brushRadius}
                  onChange={(e) => setBrushRadius(Number(e.target.value))}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <hr className="border-[#E3E6E1]" />

            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                2. Khung Feedback 5★ chốt đơn
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(["1:1", "4:5", "9:16"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setProofCfg((p) => ({ ...p, ratio: r as ProofRatioId }))}
                    className={`min-h-[30px] text-xs font-semibold rounded-lg border cursor-pointer ${
                      proofCfg.ratio === r
                        ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09]"
                        : "bg-white border-[#DCE1DA] text-[#3A423A]"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "cream", label: "Nền Kem" },
                    { id: "sage", label: "Xanh Nhạt" },
                    { id: "charcoal", label: "Tối Sang" },
                  ] as const
                ).map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => setProofCfg((p) => ({ ...p, bgTone: tone.id }))}
                    className={`min-h-[30px] text-xs font-medium rounded-lg border cursor-pointer ${
                      proofCfg.bgTone === tone.id
                        ? "bg-[#141714] text-white border-[#141714]"
                        : "bg-white text-[#3A423A] border-[#DCE1DA]"
                    }`}
                  >
                    {tone.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={proofCfg.headline}
                onChange={(e) => setProofCfg((p) => ({ ...p, headline: e.target.value }))}
                placeholder="Tiêu đề nổi bật..."
                className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
              />
              <textarea
                rows={2}
                value={proofCfg.quote}
                onChange={(e) => setProofCfg((p) => ({ ...p, quote: e.target.value }))}
                placeholder="Câu khen hay nhất trích dẫn..."
                className="w-full px-2.5 py-2 text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg resize-none"
              />
              <input
                type="text"
                value={proofCfg.customerTag}
                onChange={(e) => setProofCfg((p) => ({ ...p, customerTag: e.target.value }))}
                placeholder="Ghi chú xác thực..."
                className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
              />
            </div>

            <button
              type="button"
              onClick={async () => {
                if (!proofCanvasRef.current) return;
                await exportCanvasPng(proofCanvasRef.current, `feedback-5sao-${proofCfg.ratio}.png`);
                setNotice("Đã tải ảnh Feedback 5★ sắc nét — đăng Facebook/Story chốt đơn ngay!");
              }}
              className="mt-auto w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Xuất ảnh Feedback 5★ (PNG)
            </button>
          </aside>
        </div>
      )}

      {/* TAB 2: SPEC CALLOUT + SIZE CHART */}
      {tab === "spec-size" && (
        <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
          <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E3E6E1] rounded-xl self-start shrink-0">
            <button
              type="button"
              onClick={() => setSpecSubTab("callout")}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold rounded-lg cursor-pointer ${
                specSubTab === "callout" ? "bg-[#141714] text-white" : "text-[#4F574F]"
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              Mũi tên đo & Ghim chú thích lên ảnh
            </button>
            <button
              type="button"
              onClick={() => setSpecSubTab("size-chart")}
              className={`inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold rounded-lg cursor-pointer ${
                specSubTab === "size-chart" ? "bg-[#141714] text-white" : "text-[#4F574F]"
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Tạo Bảng Size S/M/L/XL (Shopee/FB)
            </button>
          </div>

          {specSubTab === "callout" ? (
            <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-3">
              <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-2.5 lg:min-h-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#141714]">
                    Kéo 2 đầu chấm tròn của mũi tên đo / ghim chú thích ngay trên ảnh
                  </span>
                  <div>
                    <input
                      ref={specUploadRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const img = await loadImageFile(e.target.files?.[0]);
                        if (img) setSpecPhoto(img);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => specUploadRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold text-white bg-[#0D4F09] rounded-lg cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Tải ảnh sản phẩm
                    </button>
                  </div>
                </div>
                <div className="flex-1 min-h-[320px] bg-[#ECEFE9] rounded-xl border border-[#E3E6E1] p-4 flex items-center justify-center overflow-hidden">
                  <canvas
                    ref={specCanvasRef}
                    onPointerDown={handleSpecPointerDown}
                    onPointerMove={handleSpecPointerMove}
                    onPointerUp={handleSpecPointerUp}
                    onPointerCancel={handleSpecPointerUp}
                    className="max-w-full max-h-[430px] object-contain rounded-lg shadow-md touch-none cursor-grab active:cursor-grabbing"
                  />
                </div>
              </section>

              <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3.5 lg:min-h-0 overflow-y-auto studio-scroll">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const id = `ann-${Date.now()}`;
                      setAnnotations((p) => [
                        ...p,
                        {
                          id,
                          kind: "dimension",
                          x1: 0.25,
                          y1: 0.5,
                          x2: 0.75,
                          y2: 0.5,
                          label: "25 cm",
                          color: "#0D4F09",
                        },
                      ]);
                      setSelectedAnnId(id);
                    }}
                    className="inline-flex items-center justify-center gap-1 min-h-[34px] text-xs font-semibold bg-[#ECF5EB] text-[#0D4F09] border border-[#CBE2C8] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm mũi tên đo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = `ann-${Date.now()}`;
                      setAnnotations((p) => [
                        ...p,
                        {
                          id,
                          kind: "callout",
                          x1: 0.45,
                          y1: 0.55,
                          x2: 0.78,
                          y2: 0.65,
                          label: "Chất liệu cao cấp",
                          color: "#141714",
                        },
                      ]);
                      setSelectedAnnId(id);
                    }}
                    className="inline-flex items-center justify-center gap-1 min-h-[34px] text-xs font-semibold bg-[#FAFBF9] text-[#141714] border border-[#DCE1DA] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm ghim chú thích
                  </button>
                </div>

                {selectedAnn && (
                  <div className="p-3 bg-[#FAFBF9] border border-[#E3E6E1] rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase text-[#0D4F09]">
                        Chỉnh mục đang chọn
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAnnotations((p) => p.filter((a) => a.id !== selectedAnn.id));
                          setSelectedAnnId(null);
                        }}
                        className="text-xs text-[#B42318] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Xóa
                      </button>
                    </div>
                    <input
                      type="text"
                      value={selectedAnn.label}
                      onChange={(e) =>
                        setAnnotations((p) =>
                          p.map((a) => (a.id === selectedAnn.id ? { ...a, label: e.target.value } : a))
                        )
                      }
                      className="w-full px-2.5 min-h-[34px] text-xs bg-white border border-[#DCE1DA] rounded-lg"
                    />
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[#3A423A]">Màu đường kẻ & nhãn</span>
                      <input
                        type="color"
                        value={selectedAnn.color}
                        onChange={(e) =>
                          setAnnotations((p) =>
                            p.map((a) =>
                              a.id === selectedAnn.id ? { ...a, color: e.target.value } : a
                            )
                          )
                        }
                        className="w-9 h-7 rounded border border-[#DCE1DA] cursor-pointer"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                    Danh sách ghim ({annotations.length})
                  </div>
                  {annotations.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelectedAnnId(a.id)}
                      className={`w-full text-left px-2.5 py-2 text-xs rounded-lg border flex items-center justify-between cursor-pointer ${
                        a.id === selectedAnnId
                          ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                          : "bg-white border-[#E3E6E1] text-[#2C332C]"
                      }`}
                    >
                      <span className="truncate">{a.label}</span>
                      <span className="text-[10px] opacity-70">
                        {a.kind === "dimension" ? "Đo kích thước" : "Chú thích"}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const clean = renderSpecAnnotatedCanvas(
                      specPhoto,
                      annotations,
                      null,
                      activeBrandName || "ROAR COFFEE",
                      false
                    );
                    await exportCanvasPng(clean, "anh-thong-so-san-pham.png");
                    setNotice("Đã xuất ảnh thông số đo đạc sắc nét!");
                  }}
                  className="mt-auto w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Xuất ảnh Thông số sản phẩm (PNG)
                </button>
              </aside>
            </div>
          ) : (
            /* SUB-TAB 2B: SIZE CHART GENERATOR */
            <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-3">
              <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-2.5 lg:min-h-0">
                <div className="text-xs font-semibold text-[#141714]">
                  Xem trước Bảng Size chuẩn 1200×1200px (Đăng ảnh #2 Shopee / Facebook)
                </div>
                <div className="flex-1 min-h-[320px] bg-[#ECEFE9] rounded-xl border border-[#E3E6E1] p-4 flex items-center justify-center overflow-hidden">
                  <canvas
                    ref={sizeCanvasRef}
                    className="max-w-full max-h-[430px] object-contain rounded-lg shadow-md"
                  />
                </div>
              </section>

              <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-y-auto studio-scroll">
                <div className="flex flex-wrap gap-1.5">
                  {SIZE_CHART_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setSizeCfg((prev) => ({
                          ...prev,
                          title: p.title,
                          subtitle: p.subtitle,
                          headers: p.headers,
                          rawRows: p.rawRows,
                          fitNote: p.fitNote,
                        }))
                      }
                      className="px-2.5 min-h-[30px] text-xs font-medium bg-[#FAFBF9] hover:bg-[#ECF5EB] hover:text-[#0D4F09] border border-[#DCE1DA] rounded-lg cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={sizeCfg.title}
                  onChange={(e) => setSizeCfg((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <textarea
                  rows={7}
                  value={sizeCfg.rawRows}
                  onChange={(e) => setSizeCfg((p) => ({ ...p, rawRows: e.target.value }))}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg studio-scroll"
                />
                <input
                  type="text"
                  value={sizeCfg.fitNote}
                  onChange={(e) => setSizeCfg((p) => ({ ...p, fitNote: e.target.value }))}
                  placeholder="Mẹo chọn size..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />

                <button
                  type="button"
                  onClick={async () => {
                    if (!sizeCanvasRef.current) return;
                    await exportCanvasPng(sizeCanvasRef.current, "bang-size-chuan-shop.png");
                    setNotice("Đã tải ảnh Bảng Size 1200×1200px sắc nét!");
                  }}
                  className="mt-auto w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Tải ảnh Bảng Size (PNG)
                </button>
              </aside>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DEPTH TEXT BEHIND SUBJECT + GLASS REFLECTION */}
      {tab === "depth-text" && (
        <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_350px] gap-3">
          <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-2.5 lg:min-h-0">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#141714]">
                Chữ tạp chí chạy ẩn phía sau chủ thể + Phản chiếu mặt kính thật
              </span>
              <div>
                <input
                  ref={depthUploadRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const img = await loadImageFile(e.target.files?.[0]);
                    if (img) setDepthRawPhoto(img);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => depthUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[30px] text-xs font-semibold text-white bg-[#0D4F09] rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Tải ảnh sản phẩm (PNG/Nền trơn)
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-[340px] bg-[#161A17] rounded-xl border border-[#2B332D] p-4 flex items-center justify-center overflow-hidden">
              <canvas
                ref={depthCanvasRef}
                className="max-w-full max-h-[450px] object-contain rounded-lg shadow-xl"
              />
            </div>
          </section>

          <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-y-auto studio-scroll">
            <div className="grid grid-cols-3 gap-1.5">
              {(["1:1", "4:5", "9:16"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setDepthCfg((p) => ({ ...p, ratio: r }))}
                  className={`min-h-[30px] text-xs font-semibold rounded-lg border cursor-pointer ${
                    depthCfg.ratio === r
                      ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                      : "bg-white text-[#3A423A] border-[#DCE1DA]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#4F574F]">
                Chữ lớn phía sau sản phẩm (Enter để xuống dòng)
              </label>
              <textarea
                rows={2}
                value={depthCfg.headline}
                onChange={(e) => setDepthCfg((p) => ({ ...p, headline: e.target.value }))}
                className="w-full px-2.5 py-2 text-xs font-bold uppercase bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg resize-none"
              />
            </div>

            <input
              type="text"
              value={depthCfg.subline}
              onChange={(e) => setDepthCfg((p) => ({ ...p, subline: e.target.value }))}
              placeholder="Dòng mô tả phía dưới..."
              className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
            />

            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-[#4F574F] space-y-1">
                <span>Màu chữ</span>
                <input
                  type="color"
                  value={depthCfg.textColor}
                  onChange={(e) => setDepthCfg((p) => ({ ...p, textColor: e.target.value }))}
                  className="w-full h-7 rounded border border-[#DCE1DA] cursor-pointer"
                />
              </label>
              <label className="text-[11px] text-[#4F574F] space-y-1">
                <span>Nền trên</span>
                <input
                  type="color"
                  value={depthCfg.bgColor1}
                  onChange={(e) => setDepthCfg((p) => ({ ...p, bgColor1: e.target.value }))}
                  className="w-full h-7 rounded border border-[#DCE1DA] cursor-pointer"
                />
              </label>
              <label className="text-[11px] text-[#4F574F] space-y-1">
                <span>Nền dưới</span>
                <input
                  type="color"
                  value={depthCfg.bgColor2}
                  onChange={(e) => setDepthCfg((p) => ({ ...p, bgColor2: e.target.value }))}
                  className="w-full h-7 rounded border border-[#DCE1DA] cursor-pointer"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#2C332C] cursor-pointer">
              <input
                type="checkbox"
                checked={depthCfg.outlineOnly}
                onChange={(e) => setDepthCfg((p) => ({ ...p, outlineOnly: e.target.checked }))}
                className="w-4 h-4 accent-[#0D4F09]"
              />
              Chế độ chữ viền rỗng (Editorial Stroke)
            </label>

            <div className="space-y-2">
              <div className="space-y-0.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#3A423A]">Cỡ chữ phía sau</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">{depthCfg.fontSizePct}%</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={32}
                  value={depthCfg.fontSizePct}
                  onChange={(e) => setDepthCfg((p) => ({ ...p, fontSizePct: Number(e.target.value) }))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-0.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#3A423A]">Vị trí chữ (Lên / Xuống)</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">{depthCfg.textOffsetY}%</span>
                </div>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  value={depthCfg.textOffsetY}
                  onChange={(e) => setDepthCfg((p) => ({ ...p, textOffsetY: Number(e.target.value) }))}
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-0.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#3A423A]">Phản chiếu mặt kính</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">
                    {depthCfg.reflectionStrength}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={70}
                  value={depthCfg.reflectionStrength}
                  onChange={(e) =>
                    setDepthCfg((p) => ({ ...p, reflectionStrength: Number(e.target.value) }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-0.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#3A423A]">Bóng đổ chạm sàn</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">
                    {depthCfg.shadowStrength}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  value={depthCfg.shadowStrength}
                  onChange={(e) =>
                    setDepthCfg((p) => ({ ...p, shadowStrength: Number(e.target.value) }))
                  }
                  className="w-full studio-slider"
                />
              </div>

              <div className="space-y-0.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#3A423A]">Ngưỡng tách nền tự động</span>
                  <span className="font-semibold text-[#0D4F09] tabular-nums">
                    {depthCfg.cutoutTolerance}
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={85}
                  value={depthCfg.cutoutTolerance}
                  onChange={(e) =>
                    setDepthCfg((p) => ({ ...p, cutoutTolerance: Number(e.target.value) }))
                  }
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                if (!depthCanvasRef.current) return;
                await exportCanvasPng(depthCanvasRef.current, `chu-an-sau-sp-${depthCfg.ratio}.png`);
                setNotice("Đã tải ảnh Chữ Ẩn Sau Sản Phẩm chuẩn tạp chí sắc nét!");
              }}
              className="mt-auto w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Xuất ảnh Chữ Ẩn Sau Sản Phẩm (PNG)
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
