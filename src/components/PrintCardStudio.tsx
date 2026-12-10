import { useEffect, useRef, useState } from "react";
import { Archive, CreditCard, Download, Gift, Scissors } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import {
  DEFAULT_PRINT_CARD_CONFIG,
  PRINT_CARD_THEMES,
  buildVCardPayload,
  exportPrintCardPackZip,
  exportPrintCardPng,
  getPrintCardDimensions,
  renderPrintCard,
  type LoyaltyStampCount,
  type LoyaltyStampIcon,
  type PrintCardConfig,
} from "../lib/printCardEngine";
import { getOrCreateQrCanvas } from "../lib/qrCanvas";

interface PrintCardStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
  activeBrandName?: string;
}

const STAMP_ICONS: Array<{ id: LoyaltyStampIcon; label: string }> = [
  { id: "coffee", label: "Hạt cà phê" },
  { id: "star", label: "Ngôi sao" },
  { id: "crown", label: "Vương miện" },
  { id: "heart", label: "Trái tim" },
  { id: "check", label: "Dấu tích" },
];

export function PrintCardStudio({ logo, config, activeBrandName }: PrintCardStudioProps) {
  const [cardCfg, setCardCfg] = useState<PrintCardConfig>(() => ({
    ...DEFAULT_PRINT_CARD_CONFIG,
    brandName: activeBrandName || DEFAULT_PRINT_CARD_CONFIG.brandName,
    address: config.locationBadge || DEFAULT_PRINT_CARD_CONFIG.address,
    hotline: config.ctaText || DEFAULT_PRINT_CARD_CONFIG.hotline,
    loyaltyQrUrl: config.qrUrl || DEFAULT_PRINT_CARD_CONFIG.loyaltyQrUrl,
  }));
  const [viewMode, setViewMode] = useState<"both" | "front" | "back">("both");
  const [qrTick, setQrTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const backCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync brand name when switching active client workspace
  useEffect(() => {
    if (activeBrandName) {
      setCardCfg((prev) => ({ ...prev, brandName: activeBrandName }));
    }
  }, [activeBrandName]);

  useEffect(() => {
    if (!logo) return;
    const dim = getPrintCardDimensions(cardCfg.showBleedAndMarks);

    const qrText =
      cardCfg.cardType === "namecard"
        ? cardCfg.includeVCardQr
          ? buildVCardPayload(cardCfg)
          : ""
        : cardCfg.loyaltyQrUrl.trim();

    const qrCanvas = qrText
      ? getOrCreateQrCanvas(qrText, "#141714", "#FFFFFF", () => setQrTick((n) => n + 1))
      : null;

    const drawSide = (canvas: HTMLCanvasElement | null, side: "front" | "back") => {
      if (!canvas) return;
      if (canvas.width !== dim.width || canvas.height !== dim.height) {
        canvas.width = dim.width;
        canvas.height = dim.height;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      renderPrintCard(ctx, logo, cardCfg, side, side === "back" ? qrCanvas : null);
    };

    if (viewMode === "both" || viewMode === "front") {
      drawSide(frontCanvasRef.current, "front");
    }
    if (viewMode === "both" || viewMode === "back") {
      drawSide(backCanvasRef.current, "back");
    }
  }, [logo, cardCfg, viewMode, qrTick]);

  const update = (patch: Partial<PrintCardConfig>) => {
    setCardCfg((prev) => ({ ...prev, ...patch }));
  };

  const handleExportSingle = async (side: "front" | "back") => {
    if (!logo || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await exportPrintCardPng(logo, cardCfg, side);
      setNotice(
        side === "front"
          ? "Đã tải mặt trước chuẩn 300 DPI (.png)."
          : "Đã tải mặt sau chuẩn 300 DPI (.png)."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportZip = async () => {
    if (!logo || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await exportPrintCardPackZip(logo, cardCfg);
      setNotice("Đã tải trọn bộ in 2 mặt (.ZIP) kèm thông số nhà in (ô dấu trống sẵn để in).");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[336px_minmax(0,1fr)] gap-3">
      {/* Left Controls */}
      <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="pb-2 border-b border-[#ECEEEB] shrink-0">
          <h2 className="text-sm font-semibold text-[#141714]">
            Danh thiếp & Thẻ Tích Điểm (90×54mm)
          </h2>
          <p className="text-[11px] text-[#5E665E]">
            Thiết kế 2 mặt chuẩn nhà in 300 DPI · Bù xén 3mm & dấu cắt góc
          </p>
        </div>

        {/* Mode Switcher: Loyalty Card vs Name Card */}
        <div className="grid grid-cols-2 gap-1 p-0.5 bg-[#F2F4F1] rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => update({ cardType: "loyalty" })}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              cardCfg.cardType === "loyalty"
                ? "bg-white text-[#0D4F09] shadow-xs"
                : "text-[#5A625A] hover:text-[#141714]"
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Thẻ Tích Điểm</span>
          </button>
          <button
            type="button"
            onClick={() => update({ cardType: "namecard" })}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              cardCfg.cardType === "namecard"
                ? "bg-white text-[#0D4F09] shadow-xs"
                : "text-[#5A625A] hover:text-[#141714]"
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Danh thiếp QR</span>
          </button>
        </div>

        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          {/* Print Theme & Bleed Toggle */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Chất liệu & Phối màu giấy</span>
            <div className="grid grid-cols-2 gap-1.5">
              {PRINT_CARD_THEMES.map((t) => {
                const active = cardCfg.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => update({ theme: t.id })}
                    className={`flex items-center gap-2 px-2.5 min-h-[34px] rounded-lg border text-[11px] font-medium cursor-pointer ${
                      active
                        ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                        : "border-[#E3E6E1] text-[#3F473F] hover:border-[#BCC4BA]"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded border border-black/20 shrink-0"
                      style={{ backgroundColor: t.swatch }}
                    />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-pressed={cardCfg.showBleedAndMarks}
              onClick={() => update({ showBleedAndMarks: !cardCfg.showBleedAndMarks })}
              className={`mt-0.5 inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[34px] text-[11px] font-medium rounded-lg border transition-colors cursor-pointer ${
                cardCfg.showBleedAndMarks
                  ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                  : "border-[#E3E6E1] text-[#4F574F]"
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>
                Bù xén 3mm & Dấu cắt góc nhà in: {cardCfg.showBleedAndMarks ? "Bật" : "Tắt"}
              </span>
            </button>
          </div>

          {/* Shared Brand Fields */}
          <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-2">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-[#141714]">Tên thương hiệu</label>
              <input
                type="text"
                value={cardCfg.brandName}
                onChange={(e) => update({ brandName: e.target.value })}
                className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
            </div>

            {cardCfg.cardType === "loyalty" ? (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    Tiêu đề thẻ tích điểm
                  </label>
                  <input
                    type="text"
                    value={cardCfg.loyaltyTitle}
                    onChange={(e) => update({ loyaltyTitle: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    Ưu đãi đổi quà nổi bật
                  </label>
                  <input
                    type="text"
                    value={cardCfg.rewardHeadline}
                    onChange={(e) => update({ rewardHeadline: e.target.value })}
                    placeholder="VD: Tích đủ 8 ly · Tặng 1 ly miễn phí"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>

                {/* Stamp Count: 6 / 8 / 10 */}
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#141714]">Số ô đóng dấu</span>
                  <div className="grid grid-cols-3 gap-1">
                    {([6, 8, 10] as LoyaltyStampCount[]).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() =>
                          update({
                            stampCount: cnt,
                            previewStamped: Math.min(cardCfg.previewStamped, cnt - 1),
                          })
                        }
                        className={`min-h-[32px] text-xs font-semibold rounded-lg border cursor-pointer ${
                          cardCfg.stampCount === cnt
                            ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                            : "border-[#E3E6E1] text-[#3F473F]"
                        }`}
                      >
                        {cnt} ô
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stamp Icon */}
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#141714]">Biểu tượng ô dấu</span>
                  <div className="grid grid-cols-3 gap-1">
                    {STAMP_ICONS.map((ic) => (
                      <button
                        key={ic.id}
                        type="button"
                        onClick={() => update({ stampIcon: ic.id })}
                        className={`px-1.5 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                          cardCfg.stampIcon === ic.id
                            ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                            : "border-[#E3E6E1] text-[#4F574F]"
                        }`}
                      >
                        {ic.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stamp Preview Slider */}
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#141714]">
                      Xem thử đóng dấu ({cardCfg.previewStamped === 0 ? "Thẻ trắng để in" : `${cardCfg.previewStamped}/${cardCfg.stampCount}`})
                    </span>
                    <span className="font-mono-nums text-[#5A625A]">{cardCfg.previewStamped}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={cardCfg.stampCount - 1}
                    step={1}
                    value={cardCfg.previewStamped}
                    onChange={(e) => update({ previewStamped: Number(e.target.value) })}
                    className="studio-slider w-full"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    Điều kiện áp dụng (Chân thẻ)
                  </label>
                  <input
                    type="text"
                    value={cardCfg.rewardNote}
                    onChange={(e) => update({ rewardNote: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    QR Menu / Fanpage (Để trống nếu tắt)
                  </label>
                  <input
                    type="url"
                    value={cardCfg.loyaltyQrUrl}
                    onChange={(e) => update({ loyaltyQrUrl: e.target.value })}
                    placeholder="https://roarcoffee.vn"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">Khẩu hiệu (Mặt trước)</label>
                  <input
                    type="text"
                    value={cardCfg.tagline}
                    onChange={(e) => update({ tagline: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-medium text-[#141714]">Họ & Tên</label>
                    <input
                      type="text"
                      value={cardCfg.personName}
                      onChange={(e) => update({ personName: e.target.value })}
                      className="w-full px-2 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-medium text-[#141714]">Chức danh</label>
                    <input
                      type="text"
                      value={cardCfg.personTitle}
                      onChange={(e) => update({ personTitle: e.target.value })}
                      className="w-full px-2 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-medium text-[#141714]">Email</label>
                    <input
                      type="email"
                      value={cardCfg.email}
                      onChange={(e) => update({ email: e.target.value })}
                      className="w-full px-2 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-medium text-[#141714]">Website</label>
                    <input
                      type="text"
                      value={cardCfg.website}
                      onChange={(e) => update({ website: e.target.value })}
                      className="w-full px-2 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  aria-pressed={cardCfg.includeVCardQr}
                  onClick={() => update({ includeVCardQr: !cardCfg.includeVCardQr })}
                  className={`px-2.5 min-h-[32px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                    cardCfg.includeVCardQr
                      ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#4F574F]"
                  }`}
                >
                  QR vCard (Quét lưu thẳng danh bạ điện thoại): {cardCfg.includeVCardQr ? "Bật" : "Tắt"}
                </button>
              </>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#141714]">Hotline / SĐT</label>
                <input
                  type="text"
                  value={cardCfg.hotline}
                  onChange={(e) => update({ hotline: e.target.value })}
                  className="w-full px-2 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#141714]">Địa chỉ quán</label>
                <input
                  type="text"
                  value={cardCfg.address}
                  onChange={(e) => update({ address: e.target.value })}
                  className="w-full px-2 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Export Actions */}
        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!logo || busy}
            onClick={() => void handleExportZip()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Archive className="w-4 h-4" />
            <span>Tải trọn bộ gửi nhà in 2 mặt (.ZIP)</span>
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!logo || busy}
              onClick={() => void handleExportSingle("front")}
              className="inline-flex items-center justify-center gap-1 px-2 min-h-[32px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0D4F09]" />
              <span>Mặt trước PNG</span>
            </button>
            <button
              type="button"
              disabled={!logo || busy}
              onClick={() => void handleExportSingle("back")}
              className="inline-flex items-center justify-center gap-1 px-2 min-h-[32px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#0D4F09]" />
              <span>Mặt sau PNG</span>
            </button>
          </div>
          {notice && (
            <p className="text-[11px] text-[#0D4F09] bg-[#F0F7EF] border border-[#CFE4CD] rounded-lg px-2.5 py-1.5">
              {notice}
            </p>
          )}
        </div>
      </aside>

      {/* Right Stage: Live 2-Sided Print Preview */}
      <div className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ECEEEB] shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#141714]">
              Xem trước bản in 300 DPI · 90 × 54 mm
            </span>
          </div>
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
            {(
              [
                { id: "both", label: "Cả 2 mặt" },
                { id: "front", label: "Mặt trước" },
                { id: "back", label: "Mặt sau" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`px-2.5 min-h-[28px] text-[11px] font-medium rounded-md cursor-pointer ${
                  viewMode === m.id
                    ? "bg-white text-[#0D4F09] shadow-xs"
                    : "text-[#5A625A] hover:text-[#141714]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-h-[320px] lg:min-h-0 overflow-y-auto bg-[#F4F5F2] border border-[#E7EAE5] rounded-xl p-4 sm:p-5">
          <div
            className={`min-h-full w-full flex flex-col items-center ${
              viewMode === "both"
                ? "justify-start xl:justify-center"
                : "justify-center"
            }`}
          >
            <div
              className={`w-full ${
                viewMode === "both"
                  ? "grid grid-cols-1 xl:grid-cols-2 gap-5 items-start max-w-[1160px]"
                  : "flex flex-col items-center max-w-[660px]"
              }`}
            >
              {(viewMode === "both" || viewMode === "front") && (
                <div className="w-full flex flex-col items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A625A]">
                    Mặt trước (Front)
                  </span>
                  <canvas
                    ref={frontCanvasRef}
                    className="w-full h-auto rounded-lg shadow-md border border-black/10 bg-white block"
                  />
                </div>
              )}
              {(viewMode === "both" || viewMode === "back") && (
                <div className="w-full flex flex-col items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5A625A]">
                    Mặt sau (Back)
                    {cardCfg.cardType === "loyalty"
                      ? ` · ${cardCfg.stampCount} ô đóng dấu`
                      : " · QR vCard"}
                  </span>
                  <canvas
                    ref={backCanvasRef}
                    className="w-full h-auto rounded-lg shadow-md border border-black/10 bg-white block"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
