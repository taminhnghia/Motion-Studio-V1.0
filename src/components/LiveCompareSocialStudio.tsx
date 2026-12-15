import { useEffect, useState } from "react";
import { Download, LayoutGrid, MessageSquareHeart, Radio } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  COMPARE_PRESETS,
  LIVE_THEMES,
  SOCIAL_POST_DEFAULTS,
  renderCompareCardCanvas,
  renderLiveOverlayCanvas,
  renderSocialPostCanvas,
  type CompareCardConfig,
  type LiveOverlayConfig,
  type SocialPackTemplateId,
  type SocialPostConfig,
} from "../lib/liveCompareSocialEngine";

type SubMode = "livestream" | "compare" | "social-pack";

interface LiveCompareSocialStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

export function LiveCompareSocialStudio({
  logo,
  activeBrandName,
}: LiveCompareSocialStudioProps) {
  const defaultBrand = activeBrandName || "ROAR COFFEE SHOP";
  const [subMode, setSubMode] = useState<SubMode>("livestream");

  /* -------------------- TAB 1: LIVESTREAM 9:16 OVERLAY -------------------- */
  const [liveCfg, setLiveCfg] = useState<LiveOverlayConfig>({
    theme: "clean-mall",
    shopName: defaultBrand,
    dealCode: "MÃ A01",
    dealPrice: "149.000đ",
    hotlineZalo: "0909 888 666",
    promoStrip: "FLASH SALE · CHỈ ÁP DỤNG TRÊN LIVE",
    bottomTicker: "FREESHIP ĐƠN TỪ 299K · KIỂM HÀNG TRƯỚC KHI THANH TOÁN",
    showSafeZoneGuide: true,
  });
  const [livePreview, setLivePreview] = useState("");

  useEffect(() => {
    if (subMode !== "livestream") return;
    const c = renderLiveOverlayCanvas(liveCfg, logo, false);
    setLivePreview(c.toDataURL("image/png"));
  }, [subMode, liveCfg, logo]);

  const handleExportLivePng = () => {
    const c = renderLiveOverlayCanvas(liveCfg, logo, true);
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, `khung-livestream-9x16-trong-suot.png`);
    }, "image/png");
  };

  /* -------------------- TAB 2: PRICE / COMBO COMPARE CARD -------------------- */
  const [compareCfg, setCompareCfg] = useState<CompareCardConfig>({
    brandName: defaultBrand,
    accentColor: "#0D4F09",
    headline: COMPARE_PRESETS[0].cfg.headline || "",
    subtitle: COMPARE_PRESETS[0].cfg.subtitle || "",
    leftTitle: COMPARE_PRESETS[0].cfg.leftTitle || "",
    leftPrice: COMPARE_PRESETS[0].cfg.leftPrice || "",
    rightTitle: COMPARE_PRESETS[0].cfg.rightTitle || "",
    rightPrice: COMPARE_PRESETS[0].cfg.rightPrice || "",
    rightBadge: COMPARE_PRESETS[0].cfg.rightBadge || "",
    rawRows: COMPARE_PRESETS[0].cfg.rawRows || "",
    footerCta: COMPARE_PRESETS[0].cfg.footerCta || "",
  });
  const [comparePreview, setComparePreview] = useState("");

  useEffect(() => {
    if (subMode !== "compare") return;
    const c = renderCompareCardCanvas(compareCfg, logo);
    setComparePreview(c.toDataURL("image/png"));
  }, [subMode, compareCfg, logo]);

  const handleExportCompare = () => {
    const c = renderCompareCardCanvas(compareCfg, logo);
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, `the-so-sanh-gia-${Date.now()}.png`);
    }, "image/png");
  };

  /* -------------------- TAB 3: DAILY MERCHANT SOCIAL PACK -------------------- */
  const [socialCfg, setSocialCfg] = useState<SocialPostConfig>({
    brandName: defaultBrand,
    accentColor: "#0D4F09",
    ...SOCIAL_POST_DEFAULTS["open-hours"],
  });
  const [socialPreview, setSocialPreview] = useState("");

  useEffect(() => {
    if (subMode !== "social-pack") return;
    const c = renderSocialPostCanvas(socialCfg, logo);
    setSocialPreview(c.toDataURL("image/png"));
  }, [subMode, socialCfg, logo]);

  const selectSocialTemplate = (tpl: SocialPackTemplateId) => {
    setSocialCfg((prev) => ({
      ...prev,
      ...SOCIAL_POST_DEFAULTS[tpl],
    }));
  };

  const handleExportSocial = () => {
    const c = renderSocialPostCanvas(socialCfg, logo);
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, `bai-dang-${socialCfg.template}-${Date.now()}.png`);
    }, "image/png");
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight">
            Khung Livestream, Thẻ So Sánh & Bài Đăng Tương Tác
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Khung PNG trong suốt 9:16 chuẩn TikTok/FB Live · Bảng so sánh chốt Combo · Mẫu đăng bài quán mỗi ngày
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
          {(
            [
              ["livestream", "Khung Livestream 9:16", Radio],
              ["compare", "Thẻ So Sánh Giá", LayoutGrid],
              ["social-pack", "Bài Đăng Tương Tác", MessageSquareHeart],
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

      {/* TAB 1: LIVESTREAM OVERLAY */}
      {subMode === "livestream" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[350px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
                Phong cách khung Live
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {LIVE_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLiveCfg((p) => ({ ...p, theme: t.id }))}
                    className={`px-2.5 py-2 rounded-lg border text-[12px] font-semibold flex items-center gap-2 ${
                      liveCfg.theme === t.id
                        ? "border-[#0D4F09] bg-[#F2F7F1] text-[#0D4F09]"
                        : "border-[#E3E6E1] text-[#4C544C]"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ background: t.primary }}
                    />
                    <span className="truncate">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Tên Shop / Quán trên Live
                </label>
                <input
                  type="text"
                  value={liveCfg.shopName}
                  onChange={(e) => setLiveCfg((p) => ({ ...p, shopName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px] focus:outline-none focus:border-[#0D4F09]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                    Mã chốt đơn
                  </label>
                  <input
                    type="text"
                    value={liveCfg.dealCode}
                    onChange={(e) => setLiveCfg((p) => ({ ...p, dealCode: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px] font-mono font-bold focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                    Giá trên Live
                  </label>
                  <input
                    type="text"
                    value={liveCfg.dealPrice}
                    onChange={(e) => setLiveCfg((p) => ({ ...p, dealPrice: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px] font-mono font-bold focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Hotline / Zalo chốt đơn
                </label>
                <input
                  type="text"
                  value={liveCfg.hotlineZalo}
                  onChange={(e) => setLiveCfg((p) => ({ ...p, hotlineZalo: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px] focus:outline-none focus:border-[#0D4F09]"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Dải ưu đãi nổi bật
                </label>
                <input
                  type="text"
                  value={liveCfg.promoStrip}
                  onChange={(e) => setLiveCfg((p) => ({ ...p, promoStrip: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px] focus:outline-none focus:border-[#0D4F09]"
                />
              </div>

              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Dòng chạy chân màn hình
                </label>
                <input
                  type="text"
                  value={liveCfg.bottomTicker}
                  onChange={(e) => setLiveCfg((p) => ({ ...p, bottomTicker: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px] focus:outline-none focus:border-[#0D4F09]"
                />
              </div>

              <label className="flex items-center justify-between pt-1 text-[12px] text-[#283028] cursor-pointer">
                <span>Hiện khung mô phỏng bình luận TikTok/FB</span>
                <input
                  type="checkbox"
                  checked={liveCfg.showSafeZoneGuide}
                  onChange={(e) =>
                    setLiveCfg((p) => ({ ...p, showSafeZoneGuide: e.target.checked }))
                  }
                  className="accent-[#0D4F09] w-4 h-4"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={handleExportLivePng}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
            >
              <Download className="w-4 h-4" />
              Tải khung PNG trong suốt (1080×1920)
            </button>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-2 overflow-auto">
            <div className="text-[12px] text-[#586058]">
              Khi tải về, vùng giữa hoàn toàn trong suốt để chèn thẳng vào OBS, Prism Live, CapCut hoặc TikTok Live Studio
            </div>
            {livePreview && (
              <div
                className="w-[290px] sm:w-[320px] rounded-2xl overflow-hidden border border-[#D4D9D2] shadow-md"
                style={{
                  background:
                    "repeating-conic-gradient(#e4e7e3 0% 25%, #ffffff 0% 50%) 50% / 14px 14px",
                }}
              >
                <img
                  src={livePreview}
                  alt="Xem trước khung Livestream 9:16"
                  className="w-full h-auto block"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: COMPARE CARD */}
      {subMode === "compare" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[360px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
            <div className="flex flex-wrap gap-1.5">
              {COMPARE_PRESETS.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setCompareCfg((prev) => ({ ...prev, ...pr.cfg }))}
                  className="px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] bg-[#FAFBF9] hover:border-[#0D4F09] text-[11.5px] font-semibold text-[#232A23]"
                >
                  {pr.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Tiêu đề so sánh
                </label>
                <input
                  type="text"
                  value={compareCfg.headline}
                  onChange={(e) => setCompareCfg((p) => ({ ...p, headline: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Màu chủ đạo</label>
                <input
                  type="color"
                  value={compareCfg.accentColor}
                  onChange={(e) => setCompareCfg((p) => ({ ...p, accentColor: e.target.value }))}
                  className="w-10 h-9 rounded border border-[#DCE1DA] cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#586058] mb-1">Cột trái</label>
                <input
                  type="text"
                  value={compareCfg.leftTitle}
                  onChange={(e) => setCompareCfg((p) => ({ ...p, leftTitle: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] mb-1.5"
                />
                <input
                  type="text"
                  value={compareCfg.leftPrice}
                  onChange={(e) => setCompareCfg((p) => ({ ...p, leftPrice: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#0D4F09] mb-1">
                  Cột phải (Nổi bật)
                </label>
                <input
                  type="text"
                  value={compareCfg.rightTitle}
                  onChange={(e) => setCompareCfg((p) => ({ ...p, rightTitle: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#0D4F09]/50 text-[12px] mb-1.5"
                />
                <input
                  type="text"
                  value={compareCfg.rightPrice}
                  onChange={(e) => setCompareCfg((p) => ({ ...p, rightPrice: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#0D4F09]/50 text-[12px] font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                Các dòng tiêu chí (mỗi dòng: Tiêu chí | Cột trái | Cột phải)
              </label>
              <textarea
                rows={6}
                value={compareCfg.rawRows}
                onChange={(e) => setCompareCfg((p) => ({ ...p, rawRows: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12px] font-mono leading-relaxed focus:outline-none focus:border-[#0D4F09]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                Kêu gọi hành động cuối ảnh
              </label>
              <input
                type="text"
                value={compareCfg.footerCta}
                onChange={(e) => setCompareCfg((p) => ({ ...p, footerCta: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px]"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCompare}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
            >
              <Download className="w-4 h-4" />
              Tải thẻ So sánh (1080×1080 PNG)
            </button>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex items-center justify-center overflow-auto">
            {comparePreview && (
              <img
                src={comparePreview}
                alt="Xem trước thẻ so sánh giá"
                className="max-w-[500px] w-full h-auto rounded-xl border border-[#DCE1DA] shadow-sm"
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DAILY MERCHANT SOCIAL PACK */}
      {subMode === "social-pack" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[350px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
                Chọn mẫu bài đăng nhanh
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["open-hours", "Giờ Mở Cửa"],
                    ["sold-out", "Hết Món / Cháy Hàng"],
                    ["fast-ship", "Lịch Ship Hỏa Tốc"],
                    ["minigame", "Mini-Game Tặng Quà"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectSocialTemplate(id)}
                    className={`px-2.5 py-2 rounded-lg border text-[12px] font-semibold ${
                      socialCfg.template === id
                        ? "border-[#0D4F09] bg-[#F2F7F1] text-[#0D4F09]"
                        : "border-[#E3E6E1] text-[#4C544C]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Tên Quán / Shop
                </label>
                <input
                  type="text"
                  value={socialCfg.brandName}
                  onChange={(e) => setSocialCfg((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Màu quán</label>
                <input
                  type="color"
                  value={socialCfg.accentColor}
                  onChange={(e) => setSocialCfg((p) => ({ ...p, accentColor: e.target.value }))}
                  className="w-10 h-9 rounded border border-[#DCE1DA] cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                Dòng tiêu đề nhỏ
              </label>
              <input
                type="text"
                value={socialCfg.headline}
                onChange={(e) => setSocialCfg((p) => ({ ...p, headline: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px]"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                Chữ nổi bật trung tâm
              </label>
              <input
                type="text"
                value={socialCfg.bigHighlight}
                onChange={(e) => setSocialCfg((p) => ({ ...p, bigHighlight: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[13px] font-bold"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                Nội dung chính (mỗi dòng 1 ý)
              </label>
              <textarea
                rows={4}
                value={socialCfg.bodyLines}
                onChange={(e) => setSocialCfg((p) => ({ ...p, bodyLines: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12px] leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                Liên hệ cuối bài
              </label>
              <input
                type="text"
                value={socialCfg.footerContact}
                onChange={(e) => setSocialCfg((p) => ({ ...p, footerContact: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-[#DCE1DA] text-[12.5px]"
              />
            </div>

            <button
              type="button"
              onClick={handleExportSocial}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
            >
              <Download className="w-4 h-4" />
              Tải ảnh đăng Fanpage / Zalo (1080px)
            </button>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex items-center justify-center overflow-auto">
            {socialPreview && (
              <img
                src={socialPreview}
                alt="Xem trước mẫu bài đăng tương tác"
                className="max-w-[500px] w-full h-auto rounded-xl border border-[#DCE1DA] shadow-sm"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
