import { useEffect, useRef, useState } from "react";
import { Archive, Check, Copy, Download, Rocket, Upload } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  CAMPAIGN_ASSETS,
  CAMPAIGN_STARTER_PRESETS,
  CAMPAIGN_THEMES,
  createSampleCampaignHeroCanvas,
  exportCompleteCampaignZip,
  generateCampaignCopyText,
  renderCampaignAsset,
  type CampaignAssetId,
  type CampaignAutopilotConfig,
} from "../lib/campaignAutopilotEngine";

interface CampaignAutopilotStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

export function CampaignAutopilotStudio({
  logo,
  activeBrandName,
}: CampaignAutopilotStudioProps) {
  const [heroPhoto, setHeroPhoto] = useState<HTMLImageElement | HTMLCanvasElement>(() =>
    createSampleCampaignHeroCanvas()
  );
  const [cfg, setCfg] = useState<CampaignAutopilotConfig>({
    theme: "grand-opening",
    brandName: activeBrandName || "ROAR COFFEE",
    kicker: "TUẦN LỄ KHAI TRƯƠNG · ƯU ĐÃI ĐẶC BIỆT",
    headline: "MUA 1 TẶNG 1 TOÀN MENU",
    offerBadge: "GIẢM 30%",
    priceNow: "CHỈ 29.000đ",
    priceOld: "42.000đ",
    promoCode: "KHAITRUONG30",
    dateRange: "Áp dụng 15/12 – 22/12 · Tại quán & Giao hàng",
    hotline: "0909 888 666",
    address: "128 Nguyễn Huệ, Quận 1, TP.HCM",
    qrUrl: "https://roarcoffee.vn/uu-dai",
  });

  const [previews, setPreviews] = useState<Partial<Record<CampaignAssetId, string>>>({});
  const [focusedAsset, setFocusedAsset] = useState<CampaignAssetId | "all">("all");
  const [exportingZip, setExportingZip] = useState(false);
  const [zipStatus, setZipStatus] = useState("");
  const [copiedText, setCopiedText] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(async () => {
      const next: Partial<Record<CampaignAssetId, string>> = {};
      for (const asset of CAMPAIGN_ASSETS) {
        if (!alive) return;
        const c = await renderCampaignAsset(asset.id, cfg, heroPhoto, logo, false);
        next[asset.id] = c.toDataURL("image/png");
      }
      if (alive) setPreviews(next);
    }, 65);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [cfg, heroPhoto, logo]);

  const handlePhotoUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => setHeroPhoto(img);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const handleExportAllZip = async () => {
    if (exportingZip) return;
    setExportingZip(true);
    setZipStatus("0 / 8");
    try {
      await exportCompleteCampaignZip(cfg, heroPhoto, logo, (done, total) => {
        setZipStatus(`${done} / ${total}`);
      });
    } finally {
      setExportingZip(false);
      setZipStatus("");
    }
  };

  const handleDownloadOne = async (id: CampaignAssetId, fileName: string) => {
    const c = await renderCampaignAsset(id, cfg, heroPhoto, logo, true);
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, fileName);
    }, "image/png");
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(generateCampaignCopyText(cfg));
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // Clipboard blocked in iframe fallback ignored cleanly
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight inline-flex items-center gap-2">
            <Rocket className="w-4 h-4 text-[#0D4F09]" />
            Nhà Máy Chiến Dịch 1 Chạm (8 Ấn Phẩm Đồng Bộ)
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Nhập ưu đãi 1 lần → Tự xuất đồng thời 7 định dạng ảnh (1:1, Story 9:16, Bìa 16:9, Voucher QR, Standee A4, Khung Live, Tem Ly) + Kịch bản Caption
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyCaption}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4D9D2] bg-white text-[#141714] text-[12px] font-semibold hover:bg-[#F5F7F4] whitespace-nowrap"
          >
            {copiedText ? <Check className="w-3.5 h-3.5 text-[#0D4F09]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedText ? "Đã chép Caption" : "Chép Caption Bán hàng"}
          </button>
          <button
            type="button"
            onClick={handleExportAllZip}
            disabled={exportingZip}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D4F09] text-white text-[12px] font-bold hover:bg-[#0a3f07] disabled:opacity-50 whitespace-nowrap"
          >
            <Archive className="w-3.5 h-3.5" />
            {exportingZip ? `Đang xuất ${zipStatus}...` : "Tải trọn bộ 8 Ấn phẩm (.ZIP)"}
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[350px_1fr] lg:min-h-0">
        {/* Left Control Form */}
        <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
          {/* Quick Campaign Presets */}
          <div>
            <span className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
              Kịch bản chiến dịch có sẵn
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {CAMPAIGN_STARTER_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setCfg((prev) => ({ ...prev, ...pr.patch }))}
                  className="px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-[#FAFBF9] hover:border-[#0D4F09] hover:text-[#0D4F09] text-[11.5px] font-semibold text-[#232A23] text-left truncate"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          {/* Product Hero Photo Upload */}
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F5F7F4] border border-[#E3E6E1]">
            <div>
              <div className="text-[12px] font-bold text-[#141714]">Ảnh sản phẩm / Món chính</div>
              <div className="text-[11px] text-[#5F675F]">Tự chèn vào toàn bộ 7 ấn phẩm</div>
            </div>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141714] text-white text-[11.5px] font-semibold hover:bg-[#2a2f2a] shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Đổi ảnh
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
            />
          </div>

          {/* Theme Palette */}
          <div>
            <span className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
              Bảng màu chiến dịch
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {CAMPAIGN_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setCfg((p) => ({ ...p, theme: t.id }))}
                  className={`px-2 py-1.5 rounded-lg border text-[11.5px] font-semibold flex items-center gap-1.5 ${
                    cfg.theme === t.id
                      ? "border-[#0D4F09] bg-[#F2F7F1] text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#4C544C]"
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ background: t.accent }}
                  />
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Inputs */}
          <div className="space-y-2.5 pt-2 border-t border-[#ECEFE9]">
            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                Tên Quán / Shop
              </label>
              <input
                type="text"
                value={cfg.brandName}
                onChange={(e) => setCfg((p) => ({ ...p, brandName: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                Tiêu đề chương trình chính
              </label>
              <input
                type="text"
                value={cfg.headline}
                onChange={(e) => setCfg((p) => ({ ...p, headline: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12.5px] font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                  Nhãn giảm giá
                </label>
                <input
                  type="text"
                  value={cfg.offerBadge}
                  onChange={(e) => setCfg((p) => ({ ...p, offerBadge: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                  Mã Voucher
                </label>
                <input
                  type="text"
                  value={cfg.promoCode}
                  onChange={(e) => setCfg((p) => ({ ...p, promoCode: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                  Giá ưu đãi
                </label>
                <input
                  type="text"
                  value={cfg.priceNow}
                  onChange={(e) => setCfg((p) => ({ ...p, priceNow: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono font-bold text-[#0D4F09]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                  Giá gốc (gạch ngang)
                </label>
                <input
                  type="text"
                  value={cfg.priceOld}
                  onChange={(e) => setCfg((p) => ({ ...p, priceOld: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                Thời gian / Điều kiện áp dụng
              </label>
              <input
                type="text"
                value={cfg.dateRange}
                onChange={(e) => setCfg((p) => ({ ...p, dateRange: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Hotline / Zalo</label>
                <input
                  type="text"
                  value={cfg.hotline}
                  onChange={(e) => setCfg((p) => ({ ...p, hotline: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Link QR Đặt món</label>
                <input
                  type="text"
                  value={cfg.qrUrl}
                  onChange={(e) => setCfg((p) => ({ ...p, qrUrl: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[11.5px] font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Địa chỉ quán</label>
              <input
                type="text"
                value={cfg.address}
                onChange={(e) => setCfg((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
              />
            </div>
          </div>
        </div>

        {/* Right Live Multi-Format Campaign Wall */}
        <div className="p-4 bg-[#F4F6F3] overflow-y-auto studio-scroll space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-[12px] font-semibold text-[#4C544C]">
              Tường xem trước đồng bộ 7 ấn phẩm · Bấm vào từng ấn phẩm để phóng to hoặc tải lẻ
            </div>
            {focusedAsset !== "all" && (
              <button
                type="button"
                onClick={() => setFocusedAsset("all")}
                className="px-2.5 py-1 rounded-lg bg-[#141714] text-white text-[11.5px] font-semibold"
              >
                Xem toàn bộ 7 ấn phẩm
              </button>
            )}
          </div>

          {focusedAsset === "all" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {CAMPAIGN_ASSETS.map((asset) => (
                <div
                  key={asset.id}
                  className="bg-white border border-[#DCE1DA] rounded-xl overflow-hidden flex flex-col"
                >
                  <div
                    onClick={() => setFocusedAsset(asset.id)}
                    className="p-3 bg-[#EFF2ED] flex items-center justify-center min-h-[210px] cursor-pointer hover:bg-[#E7ECE5] transition-colors"
                    style={
                      asset.id === "live-overlay"
                        ? {
                            background:
                              "repeating-conic-gradient(#e4e7e3 0% 25%, #ffffff 0% 50%) 50% / 12px 12px",
                          }
                        : undefined
                    }
                  >
                    {previews[asset.id] ? (
                      <img
                        src={previews[asset.id]}
                        alt={asset.label}
                        className="max-h-[210px] w-auto object-contain rounded shadow-xs"
                      />
                    ) : (
                      <div className="text-[11px] text-[#7A837A]">Đang dựng...</div>
                    )}
                  </div>
                  <div className="px-3 py-2 flex items-center justify-between gap-2 border-t border-[#ECEFE9]">
                    <div className="min-w-0">
                      <div className="text-[12px] font-bold text-[#141714] truncate">{asset.label}</div>
                      <div className="text-[10.5px] font-mono text-[#6A736A]">{asset.sizeLabel}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadOne(asset.id, asset.fileName)}
                      className="p-1.5 rounded-lg border border-[#DCE1DA] text-[#141714] hover:border-[#0D4F09] hover:text-[#0D4F09] shrink-0"
                      title="Tải lẻ ấn phẩm này"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            (() => {
              const asset = CAMPAIGN_ASSETS.find((a) => a.id === focusedAsset)!;
              return (
                <div className="bg-white border border-[#DCE1DA] rounded-2xl p-4 flex flex-col items-center gap-3">
                  <div className="w-full flex items-center justify-between">
                    <div>
                      <div className="text-[14px] font-bold text-[#141714]">{asset.label}</div>
                      <div className="text-[11.5px] font-mono text-[#626A62]">{asset.sizeLabel} px</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadOne(asset.id, asset.fileName)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D4F09] text-white text-[12px] font-bold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Tải ảnh HD ({asset.sizeLabel})
                    </button>
                  </div>
                  {previews[asset.id] && (
                    <img
                      src={previews[asset.id]}
                      alt={asset.label}
                      className="max-h-[540px] w-auto object-contain rounded-xl border border-[#E3E6E1]"
                    />
                  )}
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}
