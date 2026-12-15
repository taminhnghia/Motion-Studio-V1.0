import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  Eye,
  Flame,
  ShieldCheck,
  Sparkles,
  Upload,
  AlertTriangle,
} from "lucide-react";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  analyzeMarketplacePhoto,
  applyAutoDoctorFix,
  createSampleAuditDishCanvas,
  embedInvisibleWatermark,
  renderSaliencyHeatmapCanvas,
  scanInvisibleWatermark,
  type DecodedWatermarkInfo,
  type PhotoAuditReport,
} from "../lib/auditHeatmapGuardEngine";

type SubMode = "audit-doctor" | "shelf-heatmap" | "invisible-guard";
type ShelfKind = "shopee" | "grabfood" | "facebook";

interface AuditHeatmapGuardStudioProps {
  activeBrandName?: string;
}

export function AuditHeatmapGuardStudio({ activeBrandName }: AuditHeatmapGuardStudioProps) {
  const [subMode, setSubMode] = useState<SubMode>("audit-doctor");
  const [sourceImg, setSourceImg] = useState<HTMLImageElement | HTMLCanvasElement>(() =>
    createSampleAuditDishCanvas()
  );
  const [sourceUrl, setSourceUrl] = useState<string>(() =>
    createSampleAuditDishCanvas().toDataURL("image/png")
  );
  const photoInputRef = useRef<HTMLInputElement>(null);

  /* -------------------- TAB 1: AUDIT & AUTO-DOCTOR -------------------- */
  const [report, setReport] = useState<PhotoAuditReport>(() =>
    analyzeMarketplacePhoto(createSampleAuditDishCanvas())
  );
  const [doctorApplied, setDoctorApplied] = useState(false);
  const [doctorStrength, setDoctorStrength] = useState(85);
  const [fixedPreviewUrl, setFixedPreviewUrl] = useState("");
  const [showOriginalHold, setShowOriginalHold] = useState(false);

  useEffect(() => {
    const r = analyzeMarketplacePhoto(sourceImg);
    setReport(r);
    if (doctorApplied) {
      const fixed = applyAutoDoctorFix(sourceImg, r, doctorStrength / 100, false);
      setFixedPreviewUrl(fixed.toDataURL("image/png"));
    }
  }, [sourceImg, doctorApplied, doctorStrength]);

  const handleUploadPhoto = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        setSourceImg(img);
        setSourceUrl(url);
        setDoctorApplied(false);
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadDoctor = () => {
    const out = applyAutoDoctorFix(sourceImg, report, doctorStrength / 100, true);
    out.toBlob(
      (b) => {
        if (b) downloadBlobFile(b, `anh-chuan-san-doctor-${Date.now()}.jpg`);
      },
      "image/jpeg",
      0.95
    );
  };

  /* -------------------- TAB 2: SHELF SIMULATOR & SALIENCY HEATMAP -------------------- */
  const [shelfKind, setShelfKind] = useState<ShelfKind>("shopee");
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [heatOpacity, setHeatOpacity] = useState(62);
  const [heatmapUrl, setHeatmapUrl] = useState("");
  const [simTitle, setSimTitle] = useState("Cà Phê Muối Kem Phô Mai Signature");
  const [simPrice, setSimPrice] = useState("39.000đ");

  useEffect(() => {
    if (subMode !== "shelf-heatmap") return;
    const target = doctorApplied && fixedPreviewUrl ? applyAutoDoctorFix(sourceImg, report, doctorStrength / 100, false) : sourceImg;
    const hCanvas = renderSaliencyHeatmapCanvas(target, heatOpacity / 100);
    setHeatmapUrl(hCanvas.toDataURL("image/png"));
  }, [subMode, sourceImg, doctorApplied, fixedPreviewUrl, report, doctorStrength, heatOpacity]);

  /* -------------------- TAB 3: INVISIBLE FORENSIC WATERMARK -------------------- */
  const [ownerName, setOwnerName] = useState(activeBrandName || "ROAR COFFEE SHOP");
  const [ownerHotline, setOwnerHotline] = useState("0909 888 666");
  const [embeddedDone, setEmbeddedDone] = useState(false);
  const [scanResult, setScanResult] = useState<DecodedWatermarkInfo | null>(null);
  const [scannedPreview, setScannedPreview] = useState("");
  const scanInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeBrandName) {
      setOwnerName(activeBrandName);
    }
  }, [activeBrandName]);

  const handleDownloadHeatmap = () => {
    const target =
      doctorApplied && fixedPreviewUrl
        ? applyAutoDoctorFix(sourceImg, report, doctorStrength / 100, false)
        : sourceImg;
    const hCanvas = renderSaliencyHeatmapCanvas(target, heatOpacity / 100);
    hCanvas.toBlob((b) => {
      if (b) downloadBlobFile(b, `ban-do-nhiet-chu-y-${Date.now()}.png`);
    }, "image/png");
  };

  const handleEmbedAndDownload = () => {
    const guarded = embedInvisibleWatermark(sourceImg, ownerName, ownerHotline);
    // Immediately verify it works by scanning it too
    setScanResult(scanInvisibleWatermark(guarded));
    setScannedPreview(guarded.toDataURL("image/png"));
    setEmbeddedDone(true);
    guarded.toBlob((b) => {
      if (b) downloadBlobFile(b, `anh-bao-ve-ban-quyen-tang-hinh.png`);
    }, "image/png");
  };

  const handleScanSuspectFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        setScannedPreview(url);
        setScanResult(scanInvisibleWatermark(img));
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  const activePhotoDisplay =
    doctorApplied && !showOriginalHold && fixedPreviewUrl ? fixedPreviewUrl : sourceUrl;

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight">
            Khám Ảnh Sàn, Bản Đồ Nhiệt Chú Ý & Thủy Vân Tàng Hình
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Chẩn đoán 5 tiêu chí ảnh bán hàng + Tự chữa 1 chạm · Giả lập gian hàng Shopee/GrabFood · Bảo vệ bản quyền tàng hình
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
          {(
            [
              ["audit-doctor", "Bác Sĩ Khám Ảnh", Activity],
              ["shelf-heatmap", "Giả Lập Sàn & Nhiệt", Flame],
              ["invisible-guard", "Chống Trộm Tàng Hình", ShieldCheck],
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

      {/* Hidden shared photo uploader */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleUploadPhoto(e.target.files?.[0])}
      />

      {/* TAB 1: AUDIT & AUTO-DOCTOR */}
      {subMode === "audit-doctor" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[380px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#141714]">Ảnh sản phẩm / Món ăn</span>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141714] text-white text-[11.5px] font-semibold hover:bg-[#2a2f2a]"
              >
                <Upload className="w-3.5 h-3.5" />
                Tải ảnh kiểm tra
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[#F5F7F4] border border-[#DCE1DA] text-[12px] text-[#1E251E] font-medium">
              {report.overallSummary}
            </div>

            {/* Real 5-Point Diagnostic List */}
            <div className="divide-y divide-[#ECEFE9] border-t border-b border-[#ECEFE9]">
              {report.metrics.map((m) => (
                <div key={m.id} className="py-2.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-[#141714] inline-flex items-center gap-1.5">
                      {m.status === "good" ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0D4F09] shrink-0" />
                      ) : (
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 ${
                            m.status === "fix" ? "text-[#C92A2A]" : "text-[#D97706]"
                          }`}
                        />
                      )}
                      {m.label}
                    </span>
                    <span className="text-[11.5px] font-mono tabular-nums font-bold text-[#3A423A]">
                      {m.valueText}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5F675F] pl-5 leading-snug">{m.advice}</p>
                </div>
              ))}
            </div>

            {/* 1-Click Auto-Doctor Action */}
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setDoctorApplied(true)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
              >
                <Sparkles className="w-4 h-4" />
                {doctorApplied ? "Đang bật Chế độ Tự Chữa Chuẩn Sàn" : "Tự Chữa Ảnh Bán Hàng 1 Chạm"}
              </button>

              {doctorApplied && (
                <>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11.5px]">
                      <span className="font-semibold text-[#3C443C]">Cường độ tối ưu</span>
                      <span className="font-mono tabular-nums font-bold">{doctorStrength}%</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={100}
                      value={doctorStrength}
                      onChange={(e) => setDoctorStrength(Number(e.target.value))}
                      className="studio-slider w-full"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onMouseDown={() => setShowOriginalHold(true)}
                      onMouseUp={() => setShowOriginalHold(false)}
                      onMouseLeave={() => setShowOriginalHold(false)}
                      onTouchStart={() => setShowOriginalHold(true)}
                      onTouchEnd={() => setShowOriginalHold(false)}
                      onTouchCancel={() => setShowOriginalHold(false)}
                      className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-[#D4D9D2] text-[12px] font-semibold text-[#141714]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Giữ xem Ảnh gốc
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadDoctor}
                      className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#141714] text-white text-[12px] font-bold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Tải ảnh đã chữa
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-3 overflow-auto">
            <div className="text-[12px] font-semibold text-[#586058]">
              {doctorApplied
                ? showOriginalHold
                  ? "Đang hiển thị: ẢNH GỐC CHƯA XỬ LÝ"
                  : "Đang hiển thị: ĐÃ TỰ CHỮA (Khử ám màu · Cân sáng · Tăng nét cạnh)"
                : "Ảnh gốc đang được phân tích 5 tiêu chí thực chiến"}
            </div>
            <img
              src={activePhotoDisplay}
              alt="Xem trước ảnh kiểm tra"
              className="max-w-[490px] w-full h-auto rounded-xl border border-[#DCE1DA] shadow-sm bg-white"
            />
          </div>
        </div>
      )}

      {/* TAB 2: MARKETPLACE SHELF SIMULATOR & ATTENTION HEATMAP */}
      {subMode === "shelf-heatmap" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[330px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#141714]">Ảnh cần thử nghiệm</span>
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141714] text-white text-[11.5px] font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                Đổi ảnh
              </button>
            </div>

            <div>
              <span className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
                Môi trường hiển thị thực tế
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ["shopee", "Shopee Grid"],
                    ["grabfood", "GrabFood"],
                    ["facebook", "FB Feed"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setShelfKind(id)}
                    className={`py-1.5 rounded-lg border text-[11.5px] font-semibold ${
                      shelfKind === id
                        ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                        : "border-[#E3E6E1] text-[#4C544C]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={simTitle}
                onChange={(e) => setSimTitle(e.target.value)}
                placeholder="Tên sản phẩm hiển thị thử"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
              />
              <input
                type="text"
                value={simPrice}
                onChange={(e) => setSimPrice(e.target.value)}
                placeholder="Giá bán hiển thị thử"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono font-bold"
              />
            </div>

            <div className="pt-3 border-t border-[#ECEFE9] space-y-2.5">
              <label className="flex items-center justify-between text-[12px] text-[#141714] cursor-pointer">
                <span className="font-bold">Bật Bản đồ nhiệt Chú ý (0.5s đầu)</span>
                <input
                  type="checkbox"
                  checked={showHeatmap}
                  onChange={(e) => setShowHeatmap(e.target.checked)}
                  className="accent-[#0D4F09] w-4 h-4"
                />
              </label>

              {showHeatmap && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11.5px]">
                    <span className="text-[#4C544C]">Độ đậm bản đồ nhiệt</span>
                    <span className="font-mono tabular-nums">{heatOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={90}
                    value={heatOpacity}
                    onChange={(e) => setHeatOpacity(Number(e.target.value))}
                    className="studio-slider w-full"
                  />
                  <p className="text-[11px] text-[#5F675F] leading-relaxed pt-1">
                    Vùng <strong>Đỏ / Vàng</strong> là nơi mắt khách dừng lại đầu tiên. Nếu vùng đỏ tập trung đúng vào món ăn/sản phẩm và giá thì tỉ lệ click sẽ cao nhất.
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={handleDownloadHeatmap}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#0D4F09] text-white text-[12px] font-bold hover:bg-[#0a3f07] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải ảnh Bản đồ nhiệt (PNG)
              </button>
            </div>
          </div>

          <div className="p-5 bg-[#F4F6F3] overflow-y-auto studio-scroll space-y-5">
            {/* Side-by-side: Heatmap Spotlight + Live Marketplace Shelf */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
              <div className="bg-white border border-[#DCE1DA] rounded-2xl p-4 space-y-2">
                <div className="text-[12px] font-bold text-[#141714]">
                  {showHeatmap ? "Bản đồ nhiệt Chú ý (Attention Map)" : "Xem trước ảnh gốc"}
                </div>
                <img
                  src={showHeatmap && heatmapUrl ? heatmapUrl : activePhotoDisplay}
                  alt="Bản đồ nhiệt chú ý sản phẩm"
                  className="w-full max-w-[360px] mx-auto rounded-xl border border-[#ECEFE9]"
                />
              </div>

              {/* Realistic Mobile Marketplace Shelf Simulator */}
              <div className="bg-white border border-[#DCE1DA] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-[12px] font-bold text-[#141714]">
                    Giả lập màn hình khách lướt ({shelfKind === "shopee" ? "Shopee 2 cột" : shelfKind === "grabfood" ? "GrabFood Menu" : "Facebook Mobile"})
                  </div>
                  <span className="text-[11px] text-[#0D4F09] font-semibold">Khung xanh = Ảnh của bạn</span>
                </div>

                {shelfKind === "shopee" && (
                  <div className="grid grid-cols-2 gap-2.5 max-w-[360px] mx-auto bg-[#F5F5F5] p-2.5 rounded-xl">
                    {[
                      { mine: false, title: "Trà Đào Cam Sả Size L", price: "45.000đ", sold: "Đã bán 1.2k", bg: "#E3DCD3" },
                      { mine: true, title: simTitle, price: simPrice, sold: "Đã bán 860", bg: "#FFFFFF" },
                      { mine: false, title: "Bạc Xỉu Hạnh Nhân Đá", price: "38.000đ", sold: "Đã bán 540", bg: "#DCE1DC" },
                      { mine: false, title: "Matcha Latte Nhật Bản", price: "49.000đ", sold: "Đã bán 2.1k", bg: "#E8E3DC" },
                    ].map((card, i) => (
                      <div
                        key={i}
                        className={`bg-white rounded-lg overflow-hidden border ${
                          card.mine ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/25" : "border-[#E5E5E5]"
                        }`}
                      >
                        {card.mine ? (
                          <img src={activePhotoDisplay} alt={card.title} className="w-full aspect-square object-cover" />
                        ) : (
                          <div
                            className="w-full aspect-square flex items-center justify-center text-[11px] font-semibold text-[#7A827A]"
                            style={{ background: card.bg }}
                          >
                            Đối thủ #{i + 1}
                          </div>
                        )}
                        <div className="p-2 space-y-1">
                          <div className="text-[11px] text-[#222] line-clamp-2 leading-tight">{card.title}</div>
                          <div className="flex items-center justify-between">
                            <span className="text-[12px] font-bold text-[#EE4D2D] font-mono">{card.price}</span>
                            <span className="text-[9.5px] text-[#777]">{card.sold}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {shelfKind === "grabfood" && (
                  <div className="space-y-2 max-w-[380px] mx-auto bg-[#F7F8F7] p-2.5 rounded-xl">
                    {[
                      { mine: false, title: "Cà Phê Sữa Đá Sài Gòn", price: "32.000đ", desc: "Đậm vị phin truyền thống" },
                      { mine: true, title: simTitle, price: simPrice, desc: "Bán chạy nhất tuần · Giao nhanh 15 phút" },
                      { mine: false, title: "Trà Vải Hoa Hồng", price: "42.000đ", desc: "Thơm dịu thanh mát giải nhiệt" },
                    ].map((row, i) => (
                      <div
                        key={i}
                        className={`p-2.5 rounded-xl bg-white border flex items-center justify-between gap-3 ${
                          row.mine ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/20" : "border-[#ECEFE9]"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold text-[#141714] truncate">{row.title}</div>
                          <div className="text-[10.5px] text-[#6B746B] truncate">{row.desc}</div>
                          <div className="text-[12px] font-bold text-[#00B14F] font-mono mt-1">{row.price}</div>
                        </div>
                        {row.mine ? (
                          <img src={activePhotoDisplay} alt={row.title} className="w-20 h-20 rounded-lg object-cover shrink-0" />
                        ) : (
                          <div className="w-20 h-20 rounded-lg bg-[#E4E7E3] flex items-center justify-center text-[10px] text-[#7A837A] shrink-0">
                            Món khác
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {shelfKind === "facebook" && (
                  <div className="max-w-[360px] mx-auto bg-white border border-[#DCE1DA] rounded-xl overflow-hidden">
                    <div className="p-2.5 flex items-center gap-2 border-b border-[#F1F2EE]">
                      <div className="w-8 h-8 rounded-full bg-[#0D4F09] text-white flex items-center justify-center text-xs font-bold">
                        S
                      </div>
                      <div>
                        <div className="text-[12px] font-bold text-[#141714]">
                          {activeBrandName || "ROAR COFFEE"}
                        </div>
                        <div className="text-[10px] text-[#6E766E]">Được tài trợ · Vừa xong</div>
                      </div>
                    </div>
                    <div className="px-2.5 py-2 text-[11.5px] text-[#222]">
                      {simTitle} ưu đãi chỉ {simPrice} hôm nay! Nhắn tin ngay để giữ suất nhé!
                    </div>
                    <img src={activePhotoDisplay} alt={simTitle} className="w-full aspect-square object-cover" />
                    <div className="p-2.5 bg-[#F5F7F4] flex items-center justify-between">
                      <span className="text-[11.5px] font-bold text-[#141714] truncate">{simTitle}</span>
                      <span className="px-2.5 py-1 rounded bg-[#141714] text-white text-[11px] font-semibold shrink-0">
                        Đặt ngay
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INVISIBLE FORENSIC WATERMARK */}
      {subMode === "invisible-guard" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 lg:min-h-0">
          {/* Left: Embed Hidden Signature */}
          <div className="p-5 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
            <div>
              <h3 className="text-[14px] font-bold text-[#141714]">
                1. Nhúng Chữ Ký Bản Quyền Tàng Hình (Ảnh sạch 100%)
              </h3>
              <p className="text-[12px] text-[#5F675F] mt-0.5">
                Giấu Tên Shop + SĐT + Ngày xuất vào từng điểm ảnh mà mắt thường hoàn toàn không thấy dấu vết. Lưu định dạng PNG gốc để bảo toàn chữ ký.
              </p>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Tên Shop / Chủ sở hữu bản quyền
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Số điện thoại / Mã xác minh
                </label>
                <input
                  type="text"
                  value={ownerHotline}
                  onChange={(e) => setOwnerHotline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px] font-mono"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4D9D2] text-[12px] font-semibold text-[#141714]"
              >
                <Upload className="w-3.5 h-3.5" />
                Chọn ảnh gốc
              </button>
              <button
                type="button"
                onClick={handleEmbedAndDownload}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
              >
                <ShieldCheck className="w-4 h-4" />
                Nhúng Dấu Tàng Hình & Tải PNG
              </button>
            </div>

            {embeddedDone && (
              <div className="p-3 rounded-xl bg-[#ECF5EB] border border-[#0D4F09]/25 text-[12px] text-[#0D4F09] font-medium">
                Đã nhúng thành công chữ ký số tàng hình vào ảnh PNG! Bạn có thể thử tải lại file PNG đó sang khung Kiểm tra bên phải để xác minh.
              </div>
            )}

            <img
              src={sourceUrl}
              alt="Ảnh gốc để nhúng thủy vân tàng hình"
              className="max-h-[260px] w-auto mx-auto rounded-xl border border-[#DCE1DA]"
            />
          </div>

          {/* Right: Scan / Verify Stolen Image */}
          <div className="p-5 bg-[#FAFBF9] overflow-y-auto studio-scroll space-y-4">
            <div>
              <h3 className="text-[14px] font-bold text-[#141714]">
                2. Máy Quét Xác Minh Bản Quyền Ảnh (Phát hiện lấy cắp)
              </h3>
              <p className="text-[12px] text-[#5F675F] mt-0.5">
                Nghi ngờ shop khác lấy ảnh của bạn? Thả ảnh PNG đó vào đây để giải mã dấu vân tay ẩn bên trong.
              </p>
            </div>

            <button
              type="button"
              onClick={() => scanInputRef.current?.click()}
              className="w-full py-6 px-4 rounded-2xl border-2 border-dashed border-[#CBD2CA] bg-white hover:border-[#0D4F09] text-center space-y-1 cursor-pointer transition-colors"
            >
              <div className="text-[13px] font-bold text-[#141714]">
                Chọn ảnh cần quét chữ ký ẩn (PNG)
              </div>
              <div className="text-[11.5px] text-[#6A736A]">
                Giải mã trực tiếp trên trình duyệt — không gửi ảnh lên máy chủ
              </div>
            </button>
            <input
              ref={scanInputRef}
              type="file"
              accept="image/png,image/*"
              className="hidden"
              onChange={(e) => handleScanSuspectFile(e.target.files?.[0])}
            />

            {scanResult && (
              <div
                className={`p-4 rounded-2xl border space-y-2 ${
                  scanResult.found
                    ? "bg-[#ECF5EB] border-[#0D4F09]/30"
                    : "bg-[#FFF7ED] border-[#FDBA74]"
                }`}
              >
                <div
                  className={`text-[13px] font-bold ${
                    scanResult.found ? "text-[#0D4F09]" : "text-[#9A3412]"
                  }`}
                >
                  {scanResult.found
                    ? "PHÁT HIỆN CHỮ KÝ BẢN QUYỀN HỢP LỆ"
                    : "Không tìm thấy chữ ký tàng hình ROARWM1 (hoặc ảnh đã bị nén JPG)"}
                </div>
                {scanResult.found && (
                  <div className="space-y-1 text-[12px] text-[#1D261D]">
                    <div>
                      Chủ sở hữu: <strong>{scanResult.ownerName}</strong>
                    </div>
                    <div>
                      SĐT / Liên hệ: <strong className="font-mono">{scanResult.hotline}</strong>
                    </div>
                    <div>
                      Ngày đóng dấu: <strong className="font-mono">{scanResult.timestamp}</strong>
                    </div>
                  </div>
                )}
              </div>
            )}

            {scannedPreview && (
              <img
                src={scannedPreview}
                alt="Ảnh vừa quét bản quyền"
                className="max-h-[240px] w-auto mx-auto rounded-xl border border-[#DCE1DA]"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
