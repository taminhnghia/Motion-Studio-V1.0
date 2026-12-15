import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  Download,
  Eye,
  Focus,
  Layers,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Upload,
  Wand2,
} from "lucide-react";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  MALL_BG_PRESETS,
  applyLiquifyStroke,
  createSampleLiquifyCanvas,
  createSampleProductCanvas,
  exportMallBatchZip,
  renderAdsPopCanvas,
  renderMallNormalizedCanvas,
  rgbToHue,
  type AdsPopOptions,
  type LiquifyToolId,
  type MallBatchOptions,
  type MallPhotoItem,
} from "../lib/mallLiquifyAdsEngine";

type SubMode = "mall-batch" | "liquify-spa" | "ads-pop";

export function MallLiquifyAdsStudio() {
  const [subMode, setSubMode] = useState<SubMode>("mall-batch");

  /* -------------------- TAB 1: MALL BATCH NORMALIZER -------------------- */
  const [mallItems, setMallItems] = useState<MallPhotoItem[]>(() => [0, 1, 2].map((i) => {
    const c = createSampleProductCanvas(i);
    return {
      id: `demo-${i}`,
      name: i === 0 ? "matcha-latte.png" : i === 1 ? "ca-phe-arabica.png" : "serum-duong-da.png",
      img: c,
      previewUrl: c.toDataURL("image/png"),
    };
  }));
  const [activeMallIdx, setActiveMallIdx] = useState(0);
  const [mallOpts, setMallOpts] = useState<MallBatchOptions>({
    bgPreset: "pure-white",
    ratio: "1:1",
    fillPercent: 78,
    autoCutout: true,
    cutoutTolerance: 28,
    addShadow: true,
    alignBottom: true,
    brightnessBoost: 4,
  });
  const [mallPreviewUrl, setMallPreviewUrl] = useState("");
  const [exportingZip, setExportingZip] = useState(false);
  const [zipProgress, setZipProgress] = useState("");
  const mallInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const current = mallItems[activeMallIdx] ?? mallItems[0];
    if (!current) {
      setMallPreviewUrl("");
      return;
    }
    const timer = window.setTimeout(() => {
      const rendered = renderMallNormalizedCanvas(current.img, mallOpts, false);
      setMallPreviewUrl(rendered.toDataURL("image/png"));
    }, 35);
    return () => window.clearTimeout(timer);
  }, [mallItems, activeMallIdx, mallOpts]);

  const handleMallUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files)
      .slice(0, 30)
      .forEach((file) => {
        const reader = new FileReader();
        reader.onload = () => {
          const url = String(reader.result || "");
          const img = new Image();
          img.onload = () => {
            setMallItems((prev) => {
              const cleaned = prev.filter((it) => !it.id.startsWith("demo-"));
              const next = [
                ...cleaned,
                {
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  name: file.name,
                  img,
                  previewUrl: url,
                },
              ];
              return next;
            });
            setActiveMallIdx(0);
          };
          img.src = url;
        };
        reader.readAsDataURL(file);
      });
  };

  const handleExportSingleMall = () => {
    const current = mallItems[activeMallIdx] ?? mallItems[0];
    if (!current) return;
    const c = renderMallNormalizedCanvas(current.img, mallOpts, true);
    const isPng = mallOpts.bgPreset === "transparent";
    c.toBlob(
      (b) => {
        if (b) downloadBlobFile(b, `chuan-mall-${Date.now()}.${isPng ? "png" : "jpg"}`);
      },
      isPng ? "image/png" : "image/jpeg",
      0.95
    );
  };

  const handleExportAllMallZip = async () => {
    if (mallItems.length === 0 || exportingZip) return;
    setExportingZip(true);
    setZipProgress(`0 / ${mallItems.length}`);
    try {
      await exportMallBatchZip(mallItems, mallOpts, (done, total) => {
        setZipProgress(`${done} / ${total}`);
      });
    } finally {
      setExportingZip(false);
      setZipProgress("");
    }
  };

  /* -------------------- TAB 2: LIQUIFY & SKIN SMOOTH -------------------- */
  const liquifyCanvasRef = useRef<HTMLCanvasElement>(null);
  const liquifyOrigRef = useRef<HTMLCanvasElement | null>(null);
  const liquifyHistoryRef = useRef<ImageData[]>([]);
  const liquifyDraggingRef = useRef(false);
  const liquifyLastPtRef = useRef<{ x: number; y: number } | null>(null);

  const [liquifyTool, setLiquifyTool] = useState<LiquifyToolId>("push");
  const [brushRadius, setBrushRadius] = useState(52);
  const [brushStrength, setBrushStrength] = useState(65);
  const [liquifyHistoryCount, setLiquifyHistoryCount] = useState(0);
  const [compareBefore, setCompareBefore] = useState(false);
  const liquifyInputRef = useRef<HTMLInputElement>(null);

  const initLiquifySource = useCallback((src: HTMLCanvasElement | HTMLImageElement) => {
    const sw = src instanceof HTMLImageElement ? src.naturalWidth || src.width : src.width;
    const sh = src instanceof HTMLImageElement ? src.naturalHeight || src.height : src.height;
    const maxDim = 920;
    const scale = Math.min(1, maxDim / Math.max(1, sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));

    const orig = document.createElement("canvas");
    orig.width = w;
    orig.height = h;
    const octx = orig.getContext("2d");
    if (octx) octx.drawImage(src, 0, 0, w, h);
    liquifyOrigRef.current = orig;

    const target = liquifyCanvasRef.current;
    if (target) {
      target.width = w;
      target.height = h;
      const ctx = target.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(orig, 0, 0);
        liquifyHistoryRef.current = [ctx.getImageData(0, 0, w, h)];
        setLiquifyHistoryCount(0);
      }
    }
  }, []);

  useEffect(() => {
    if (subMode !== "liquify-spa") return;
    if (!liquifyOrigRef.current) {
      initLiquifySource(createSampleLiquifyCanvas());
    } else if (liquifyCanvasRef.current && liquifyHistoryRef.current.length > 0) {
      const target = liquifyCanvasRef.current;
      const latest = liquifyHistoryRef.current[liquifyHistoryRef.current.length - 1];
      target.width = latest.width;
      target.height = latest.height;
      const ctx = target.getContext("2d");
      if (ctx) ctx.putImageData(latest, 0, 0);
    }
  }, [subMode, initLiquifySource]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = liquifyCanvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const rect = c.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * c.width,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * c.height,
    };
  };

  const handleLiquifyPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (compareBefore) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    liquifyDraggingRef.current = true;
    liquifyLastPtRef.current = pt;
    if (liquifyTool !== "push" && liquifyCanvasRef.current) {
      applyLiquifyStroke(
        liquifyCanvasRef.current,
        liquifyTool,
        pt.x,
        pt.y,
        pt.x,
        pt.y,
        brushRadius,
        brushStrength / 100
      );
    }
  };

  const handleLiquifyPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!liquifyDraggingRef.current || !liquifyCanvasRef.current || !liquifyLastPtRef.current) return;
    const pt = getCanvasPoint(e);
    const prev = liquifyLastPtRef.current;
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    if (dist < 2.5) return;

    applyLiquifyStroke(
      liquifyCanvasRef.current,
      liquifyTool,
      prev.x,
      prev.y,
      pt.x,
      pt.y,
      brushRadius,
      brushStrength / 100
    );
    liquifyLastPtRef.current = pt;
  };

  const handleLiquifyPointerUp = () => {
    if (!liquifyDraggingRef.current) return;
    liquifyDraggingRef.current = false;
    liquifyLastPtRef.current = null;
    const c = liquifyCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, c.width, c.height);
    const stack = [...liquifyHistoryRef.current, snap].slice(-14);
    liquifyHistoryRef.current = stack;
    setLiquifyHistoryCount(Math.max(0, stack.length - 1));
  };

  const handleLiquifyUndo = () => {
    const stack = liquifyHistoryRef.current;
    if (stack.length <= 1 || !liquifyCanvasRef.current) return;
    stack.pop();
    const prev = stack[stack.length - 1];
    const ctx = liquifyCanvasRef.current.getContext("2d");
    if (ctx && prev) ctx.putImageData(prev, 0, 0);
    setLiquifyHistoryCount(Math.max(0, stack.length - 1));
  };

  const handleLiquifyReset = () => {
    if (!liquifyOrigRef.current || !liquifyCanvasRef.current) return;
    const ctx = liquifyCanvasRef.current.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.drawImage(liquifyOrigRef.current, 0, 0);
    liquifyHistoryRef.current = [
      ctx.getImageData(0, 0, liquifyCanvasRef.current.width, liquifyCanvasRef.current.height),
    ];
    setLiquifyHistoryCount(0);
  };

  const handleLiquifyUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => initLiquifySource(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleExportLiquify = () => {
    const c = liquifyCanvasRef.current;
    if (!c) return;
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, `liquify-spa-${Date.now()}.png`);
    }, "image/png");
  };

  /* -------------------- TAB 3: ADS POP (HDR + COLOR SPLASH + ZOOM BURST) -------------------- */
  const [adsSource, setAdsSource] = useState<HTMLImageElement | HTMLCanvasElement>(() =>
    createSampleProductCanvas(0)
  );
  const [adsOpts, setAdsOpts] = useState<AdsPopOptions>({
    hdrRescue: 45,
    colorSplashEnabled: true,
    targetHue: 120,
    hueTolerance: 36,
    keepBoost: 24,
    zoomBurst: 42,
    focusX: 0.44,
    focusY: 0.45,
    vignette: 26,
  });
  const [adsPickMode, setAdsPickMode] = useState<"focus" | "color">("color");
  const adsPreviewCanvasRef = useRef<HTMLCanvasElement>(null);
  const adsInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (subMode !== "ads-pop") return;
    const timer = window.setTimeout(() => {
      const out = renderAdsPopCanvas(adsSource, adsOpts, false);
      const target = adsPreviewCanvasRef.current;
      if (target) {
        target.width = out.width;
        target.height = out.height;
        const ctx = target.getContext("2d");
        if (ctx) ctx.drawImage(out, 0, 0);
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [subMode, adsSource, adsOpts]);

  const handleAdsCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = adsPreviewCanvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / Math.max(1, rect.height)));

    if (adsPickMode === "focus") {
      setAdsOpts((p) => ({ ...p, focusX: nx, focusY: ny }));
      return;
    }

    // Sample pixel hue from clean original source at clicked ratio
    const sample = document.createElement("canvas");
    sample.width = 240;
    sample.height = 240;
    const sctx = sample.getContext("2d", { willReadFrequently: true });
    if (!sctx) return;
    sctx.drawImage(adsSource, 0, 0, 240, 240);
    const px = Math.min(239, Math.max(0, Math.round(nx * 240)));
    const py = Math.min(239, Math.max(0, Math.round(ny * 240)));
    const d = sctx.getImageData(px, py, 1, 1).data;
    const { h } = rgbToHue(d[0], d[1], d[2]);
    setAdsOpts((p) => ({ ...p, targetHue: Math.round(h), colorSplashEnabled: true }));
  };

  const handleAdsUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setAdsSource(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleExportAds = () => {
    const out = renderAdsPopCanvas(adsSource, adsOpts, true);
    out.toBlob(
      (b) => {
        if (b) downloadBlobFile(b, `anh-chay-ads-${Date.now()}.jpg`);
      },
      "image/jpeg",
      0.95
    );
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Studio Header & Mode Switcher */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight">
            Chuẩn hóa Mall, Liquify & Điểm nhấn Ads
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Căn đều loạt ảnh shop 1:1 · Bút nắn form & mịn da Spa · Cứu ngược sáng HDR & Color Splash
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
          {(
            [
              ["mall-batch", "Chuẩn Mall Hàng loạt", Layers],
              ["liquify-spa", "Nắn Form & Mịn Da", Wand2],
              ["ads-pop", "HDR & Color Splash", Sparkles],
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

      {/* TAB 1: MALL BATCH NORMALIZER */}
      {subMode === "mall-batch" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[340px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#141714]">
                  Ảnh sản phẩm ({mallItems.length})
                </span>
                <button
                  type="button"
                  onClick={() => mallInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0D4F09] text-white text-[11.5px] font-semibold hover:bg-[#0a3f07] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Chọn nhiều ảnh
                </button>
                <input
                  ref={mallInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleMallUpload(e.target.files)}
                />
              </div>

              <div className="grid grid-cols-4 gap-1.5 max-h-[140px] overflow-y-auto studio-scroll">
                {mallItems.map((it, idx) => (
                  <div
                    key={it.id}
                    onClick={() => setActiveMallIdx(idx)}
                    className={`relative aspect-square rounded-lg border overflow-hidden cursor-pointer ${
                      idx === activeMallIdx ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/20" : "border-[#E3E6E1]"
                    }`}
                  >
                    <img
                      src={it.previewUrl}
                      alt={it.name}
                      className="w-full h-full object-cover"
                    />
                    {mallItems.length > 1 && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setMallItems((prev) => prev.filter((_, i) => i !== idx));
                          setActiveMallIdx((cur) => Math.max(0, Math.min(cur, mallItems.length - 2)));
                        }}
                        className="absolute top-1 right-1 w-5 h-5 rounded bg-black/65 text-white flex items-center justify-center hover:bg-red-600"
                        title="Xóa ảnh"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#ECEFE9] space-y-3">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
                  Nền đồng bộ Gian hàng
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {MALL_BG_PRESETS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setMallOpts((p) => ({ ...p, bgPreset: bg.id }))}
                      className={`px-2 py-1.5 rounded-lg border text-[11.5px] font-medium text-left flex items-center gap-1.5 ${
                        mallOpts.bgPreset === bg.id
                          ? "border-[#0D4F09] bg-[#F2F7F1] text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#4C544C] hover:border-[#C5CCC3]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded border border-[#D4D9D2] shrink-0"
                        style={{
                          background:
                            bg.id === "transparent"
                              ? "repeating-conic-gradient(#d8dcd7 0% 25%, #fff 0% 50%) 50% / 8px 8px"
                              : bg.hex,
                        }}
                      />
                      <span className="truncate">{bg.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(["1:1", "4:5"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setMallOpts((p) => ({ ...p, ratio: r }))}
                    className={`py-1.5 rounded-lg border text-[12px] font-semibold ${
                      mallOpts.ratio === r
                        ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                        : "border-[#E3E6E1] text-[#4C544C]"
                    }`}
                  >
                    {r === "1:1" ? "Vuông 1:1 (Shopee)" : "Đứng 4:5 (Lookbook)"}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px] text-[#3C443C]">
                  <span className="font-semibold">Tỉ lệ sản phẩm trong khung</span>
                  <span className="font-mono tabular-nums font-bold">{mallOpts.fillPercent}%</span>
                </div>
                <input
                  type="range"
                  min={58}
                  max={90}
                  value={mallOpts.fillPercent}
                  onChange={(e) =>
                    setMallOpts((p) => ({ ...p, fillPercent: Number(e.target.value) }))
                  }
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between text-[12px] text-[#283028] cursor-pointer">
                  <span className="font-medium">Tự động tách nền & cắt viền thừa</span>
                  <input
                    type="checkbox"
                    checked={mallOpts.autoCutout}
                    onChange={(e) => setMallOpts((p) => ({ ...p, autoCutout: e.target.checked }))}
                    className="accent-[#0D4F09] w-4 h-4"
                  />
                </label>

                {mallOpts.autoCutout && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#5F675F]">
                      <span>Độ nhạy tách nền</span>
                      <span className="font-mono tabular-nums">{mallOpts.cutoutTolerance}</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={65}
                      value={mallOpts.cutoutTolerance}
                      onChange={(e) =>
                        setMallOpts((p) => ({ ...p, cutoutTolerance: Number(e.target.value) }))
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                )}

                <label className="flex items-center justify-between text-[12px] text-[#283028] cursor-pointer">
                  <span className="font-medium">Tạo bóng đáy chân thật</span>
                  <input
                    type="checkbox"
                    checked={mallOpts.addShadow}
                    onChange={(e) => setMallOpts((p) => ({ ...p, addShadow: e.target.checked }))}
                    className="accent-[#0D4F09] w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between text-[12px] text-[#283028] cursor-pointer">
                  <span className="font-medium">Căn chân đáy thẳng hàng</span>
                  <input
                    type="checkbox"
                    checked={mallOpts.alignBottom}
                    onChange={(e) => setMallOpts((p) => ({ ...p, alignBottom: e.target.checked }))}
                    className="accent-[#0D4F09] w-4 h-4"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px] text-[#3C443C]">
                  <span className="font-semibold">Tăng sáng đồng đều</span>
                  <span className="font-mono tabular-nums">
                    {mallOpts.brightnessBoost >= 0 ? `+${mallOpts.brightnessBoost}%` : `${mallOpts.brightnessBoost}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-15}
                  max={25}
                  value={mallOpts.brightnessBoost}
                  onChange={(e) =>
                    setMallOpts((p) => ({ ...p, brightnessBoost: Number(e.target.value) }))
                  }
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#ECEFE9] space-y-2">
              <button
                type="button"
                onClick={handleExportAllMallZip}
                disabled={exportingZip || mallItems.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07] disabled:opacity-50 transition-colors"
              >
                <Archive className="w-4 h-4" />
                {exportingZip
                  ? `Đang đóng gói ${zipProgress}...`
                  : `Xuất trọn bộ ${mallItems.length} ảnh (.ZIP)`}
              </button>
              <button
                type="button"
                onClick={handleExportSingleMall}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl border border-[#D4D9D2] text-[#141714] text-[12px] font-semibold hover:bg-[#F5F7F4]"
              >
                <Download className="w-3.5 h-3.5" />
                Tải riêng ảnh đang xem (1200px)
              </button>
            </div>
          </div>

          {/* Preview Stage */}
          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-3 overflow-auto">
            <div className="text-[12px] text-[#586058]">
              Xem trước sản phẩm {activeMallIdx + 1} / {mallItems.length} · Tự động căn giữa chiếm {mallOpts.fillPercent}% khung
            </div>
            {mallPreviewUrl ? (
              <div
                className="max-w-[460px] w-full rounded-xl overflow-hidden border border-[#DCE1DA] shadow-sm"
                style={{
                  background:
                    mallOpts.bgPreset === "transparent"
                      ? "repeating-conic-gradient(#e4e7e3 0% 25%, #ffffff 0% 50%) 50% / 16px 16px"
                      : "#FFFFFF",
                }}
              >
                <img
                  src={mallPreviewUrl}
                  alt="Xem trước ảnh sản phẩm chuẩn Mall"
                  className="w-full h-auto block"
                />
              </div>
            ) : (
              <div className="text-[13px] text-[#6A736A]">Chưa có ảnh sản phẩm.</div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LIQUIFY & SKIN SMOOTH */}
      {subMode === "liquify-spa" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[320px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#141714]">Ảnh cần chỉnh sửa</span>
              <button
                type="button"
                onClick={() => liquifyInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141714] text-white text-[11.5px] font-semibold hover:bg-[#2a2f2a]"
              >
                <Upload className="w-3.5 h-3.5" />
                Tải ảnh lên
              </button>
              <input
                ref={liquifyInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleLiquifyUpload(e.target.files?.[0])}
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-[11.5px] font-semibold text-[#3C443C]">Chọn đầu bút thao tác</span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["push", "Đẩy Nắn Form", "Vuốt thẳng áo, chỉnh dáng"],
                    ["pinch", "Thu Gọn", "Bóp thon eo, góc sản phẩm"],
                    ["bloat", "Làm Phồng", "Tạo độ phồng tóc, dáng váy"],
                    ["smooth", "Mịn Da & Xóa Mụn", "Giữ nét mắt & viền vải"],
                  ] as const
                ).map(([id, title, desc]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLiquifyTool(id)}
                    className={`p-2.5 rounded-xl border text-left transition-colors ${
                      liquifyTool === id
                        ? "border-[#0D4F09] bg-[#F2F7F1]"
                        : "border-[#E3E6E1] hover:border-[#C5CCC3]"
                    }`}
                  >
                    <div
                      className={`text-[12px] font-bold ${
                        liquifyTool === id ? "text-[#0D4F09]" : "text-[#141714]"
                      }`}
                    >
                      {title}
                    </div>
                    <div className="text-[10.5px] text-[#626A62] mt-0.5 leading-snug">{desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#ECEFE9]">
              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span className="font-semibold text-[#3C443C]">Cỡ đầu bút</span>
                  <span className="font-mono tabular-nums font-bold">{brushRadius}px</span>
                </div>
                <input
                  type="range"
                  min={18}
                  max={140}
                  value={brushRadius}
                  onChange={(e) => setBrushRadius(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span className="font-semibold text-[#3C443C]">Lực tác động</span>
                  <span className="font-mono tabular-nums font-bold">{brushStrength}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={brushStrength}
                  onChange={(e) => setBrushStrength(Number(e.target.value))}
                  className="studio-slider w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#ECEFE9]">
              <button
                type="button"
                onClick={handleLiquifyUndo}
                disabled={liquifyHistoryCount === 0}
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#D4D9D2] text-[12px] font-semibold text-[#141714] disabled:opacity-40 hover:bg-[#F5F7F4]"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Hoàn tác ({liquifyHistoryCount})
              </button>
              <button
                type="button"
                onClick={handleLiquifyReset}
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#D4D9D2] text-[12px] font-semibold text-[#141714] hover:bg-[#F5F7F4]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Ảnh gốc
              </button>
            </div>

            <button
              type="button"
              onMouseDown={() => setCompareBefore(true)}
              onMouseUp={() => setCompareBefore(false)}
              onMouseLeave={() => setCompareBefore(false)}
              onTouchStart={() => setCompareBefore(true)}
              onTouchEnd={() => setCompareBefore(false)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F4F6F3] border border-[#DCE1DA] text-[12px] font-semibold text-[#2A332A]"
            >
              <Eye className="w-3.5 h-3.5" />
              Nhấn giữ để so sánh Ảnh gốc
            </button>

            <button
              type="button"
              onClick={handleExportLiquify}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
            >
              <Download className="w-4 h-4" />
              Tải ảnh đã chỉnh (PNG)
            </button>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-2.5 overflow-auto">
            <p className="text-[12px] text-[#586058]">
              Kéo giữ chuột hoặc ngón tay trực tiếp trên ảnh để{" "}
              {liquifyTool === "smooth" ? "làm mịn vùng da / xóa vết nhẹ" : "nắn chỉnh form ảnh"}
            </p>
            <div className="relative max-w-[460px] w-full rounded-xl overflow-hidden border border-[#DCE1DA] bg-white shadow-sm">
              <canvas
                ref={liquifyCanvasRef}
                onPointerDown={handleLiquifyPointerDown}
                onPointerMove={handleLiquifyPointerMove}
                onPointerUp={handleLiquifyPointerUp}
                onPointerCancel={handleLiquifyPointerUp}
                className={`w-full h-auto block touch-none cursor-crosshair ${
                  compareBefore ? "opacity-0" : "opacity-100"
                }`}
              />
              {compareBefore && liquifyOrigRef.current && (
                <img
                  src={liquifyOrigRef.current.toDataURL("image/png")}
                  alt="Ảnh gốc trước khi chỉnh"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HDR RESCUE + COLOR SPLASH + ZOOM BURST */}
      {subMode === "ads-pop" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[330px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#141714]">Ảnh sản phẩm / Món ăn</span>
              <button
                type="button"
                onClick={() => adsInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141714] text-white text-[11.5px] font-semibold hover:bg-[#2a2f2a]"
              >
                <Upload className="w-3.5 h-3.5" />
                Chọn ảnh
              </button>
              <input
                ref={adsInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleAdsUpload(e.target.files?.[0])}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-semibold text-[#3C443C] inline-flex items-center gap-1">
                  <Sun className="w-3.5 h-3.5 text-[#0D4F09]" />
                  Cứu ảnh ngược sáng HDR
                </span>
                <span className="font-mono tabular-nums font-bold">{adsOpts.hdrRescue}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={adsOpts.hdrRescue}
                onChange={(e) => setAdsOpts((p) => ({ ...p, hdrRescue: Number(e.target.value) }))}
                className="studio-slider w-full"
              />
            </div>

            <div className="pt-3 border-t border-[#ECEFE9] space-y-3">
              <label className="flex items-center justify-between text-[12px] text-[#141714] cursor-pointer">
                <span className="font-bold">Color Splash (Giữ 1 màu, nền đen trắng)</span>
                <input
                  type="checkbox"
                  checked={adsOpts.colorSplashEnabled}
                  onChange={(e) =>
                    setAdsOpts((p) => ({ ...p, colorSplashEnabled: e.target.checked }))
                  }
                  className="accent-[#0D4F09] w-4 h-4"
                />
              </label>

              {adsOpts.colorSplashEnabled && (
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11.5px]">
                      <span className="text-[#4C544C]">Tông màu giữ lại (Hue)</span>
                      <span
                        className="inline-flex items-center gap-1.5 font-mono tabular-nums font-bold"
                      >
                        <span
                          className="w-3 h-3 rounded-full border border-black/15"
                          style={{ background: `hsl(${adsOpts.targetHue}, 80%, 48%)` }}
                        />
                        {adsOpts.targetHue}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={adsOpts.targetHue}
                      onChange={(e) =>
                        setAdsOpts((p) => ({ ...p, targetHue: Number(e.target.value) }))
                      }
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11.5px]">
                      <span className="text-[#4C544C]">Độ rộng dải màu</span>
                      <span className="font-mono tabular-nums">{adsOpts.hueTolerance}°</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={90}
                      value={adsOpts.hueTolerance}
                      onChange={(e) =>
                        setAdsOpts((p) => ({ ...p, hueTolerance: Number(e.target.value) }))
                      }
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11.5px]">
                      <span className="text-[#4C544C]">Tăng rực màu sản phẩm</span>
                      <span className="font-mono tabular-nums">+{adsOpts.keepBoost}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={65}
                      value={adsOpts.keepBoost}
                      onChange={(e) =>
                        setAdsOpts((p) => ({ ...p, keepBoost: Number(e.target.value) }))
                      }
                      className="studio-slider w-full"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#ECEFE9] space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span className="font-semibold text-[#3C443C]">Tia tốc độ hút mắt (Zoom Burst)</span>
                  <span className="font-mono tabular-nums font-bold">{adsOpts.zoomBurst}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={adsOpts.zoomBurst}
                  onChange={(e) => setAdsOpts((p) => ({ ...p, zoomBurst: Number(e.target.value) }))}
                  className="studio-slider w-full"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11.5px]">
                  <span className="font-semibold text-[#3C443C]">Đèn tiêu điểm (Vignette)</span>
                  <span className="font-mono tabular-nums font-bold">{adsOpts.vignette}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={80}
                  value={adsOpts.vignette}
                  onChange={(e) => setAdsOpts((p) => ({ ...p, vignette: Number(e.target.value) }))}
                  className="studio-slider w-full"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAdsPickMode("color")}
                  className={`py-1.5 px-2 rounded-lg border text-[11.5px] font-semibold ${
                    adsPickMode === "color"
                      ? "border-[#0D4F09] bg-[#F2F7F1] text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#586058]"
                  }`}
                >
                  Chấm hút màu
                </button>
                <button
                  type="button"
                  onClick={() => setAdsPickMode("focus")}
                  className={`py-1.5 px-2 rounded-lg border text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 ${
                    adsPickMode === "focus"
                      ? "border-[#0D4F09] bg-[#F2F7F1] text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#586058]"
                  }`}
                >
                  <Focus className="w-3.5 h-3.5" />
                  Đặt tâm tiêu điểm
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportAds}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
            >
              <Download className="w-4 h-4" />
              Xuất ảnh chạy Ads (HD JPG)
            </button>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-2.5 overflow-auto">
            <p className="text-[12px] text-[#586058]">
              {adsPickMode === "color"
                ? "Bấm trực tiếp vào màu sản phẩm trên ảnh để tự động chọn tông giữ màu"
                : "Bấm vào vị trí sản phẩm trên ảnh để đặt tâm tia Zoom Burst & đèn chiếu"}
            </p>
            <div className="max-w-[500px] w-full rounded-xl overflow-hidden border border-[#DCE1DA] bg-white shadow-sm">
              <canvas
                ref={adsPreviewCanvasRef}
                onClick={handleAdsCanvasClick}
                className="w-full h-auto block cursor-crosshair"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
