import { useEffect, useRef, useState } from "react";
import { Archive, Printer, Ticket } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  DEFAULT_VOUCHER_CONFIG,
  VOUCHER_THEMES,
  exportIndividualVouchersZip,
  exportVoucherA4Sheets,
  formatSerialCode,
  renderVoucherCanvas,
  type VoucherConfig,
} from "../lib/voucherFactoryEngine";

interface VoucherFactoryStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
  activeBrandName?: string;
}

export function VoucherFactoryStudio({
  logo,
  config,
  activeBrandName,
}: VoucherFactoryStudioProps) {
  const [cfg, setCfg] = useState<VoucherConfig>(() => ({
    ...DEFAULT_VOUCHER_CONFIG,
    brandName: activeBrandName || DEFAULT_VOUCHER_CONFIG.brandName,
    hotline: config.ctaText ? `Hotline: ${config.ctaText}` : DEFAULT_VOUCHER_CONFIG.hotline,
  }));
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const previewRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (activeBrandName) {
      setCfg((p) => ({ ...p, brandName: activeBrandName }));
    }
  }, [activeBrandName]);

  const firstSerial = formatSerialCode(cfg.prefix, cfg.startNumber);
  const lastSerial = formatSerialCode(cfg.prefix, cfg.startNumber + cfg.quantity - 1);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const rendered = await renderVoucherCanvas(cfg, logo, firstSerial, 0.72);
      if (cancelled || !previewRef.current) return;
      const target = previewRef.current;
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    };
    void draw();
    return () => {
      cancelled = true;
    };
  }, [cfg, logo, firstSerial]);

  const handleExportSingle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const full = await renderVoucherCanvas(cfg, logo, firstSerial, 1);
      const blob = await new Promise<Blob | null>((resolve) => full.toBlob(resolve, "image/png"));
      if (blob) {
        downloadBlobFile(blob, `voucher-${firstSerial}.png`);
        setNotice(`Đã tải mẫu phiếu ${firstSerial} (.png).`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportA4 = async () => {
    if (busy) return;
    setBusy(true);
    setProgressText("Đang xếp lưới A4...");
    try {
      await exportVoucherA4Sheets(cfg, logo, (done, total) => {
        setProgressText(`Đang tạo trang A4 (${done}/${total})...`);
      });
      setNotice(
        `Đã xuất trang in A4 300 DPI cho ${cfg.quantity} mã (${firstSerial} → ${lastSerial}) kèm file CSV kiểm soát.`
      );
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handleExportIndividualZip = async () => {
    if (busy) return;
    setBusy(true);
    setProgressText(`0/${cfg.quantity}`);
    try {
      await exportIndividualVouchersZip(cfg, logo, (done, total) => {
        setProgressText(`Đang sinh mã (${done}/${total})...`);
      });
      setNotice(
        `Đã xuất ${cfg.quantity} ảnh Voucher riêng lẻ (${firstSerial} → ${lastSerial}) + file Excel CSV vào (.zip).`
      );
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] gap-3">
      {/* LEFT CONFIG RAIL */}
      <aside className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:overflow-y-auto">
        <div>
          <h2 className="text-sm font-semibold text-[#141714]">
            Xưởng Voucher & Mã Giảm Giá
          </h2>
          <p className="text-xs text-[#5E665E] mt-0.5">
            Sinh hàng loạt 6–50 mã QR không trùng · Xếp sẵn trang in A4 + file CSV
          </p>
        </div>

        {/* Themes */}
        <div>
          <span className="block text-xs font-medium text-[#2C332C] mb-1.5">
            Mẫu thiết kế phiếu
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {VOUCHER_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCfg((p) => ({ ...p, theme: t.id }))}
                className={`flex items-center gap-2 px-2.5 min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                  cfg.theme === t.id
                    ? "border-[#0D4F09] bg-[#F1F7F0] text-[#0D4F09]"
                    : "border-[#DCE1DA] bg-white text-[#2C332C]"
                }`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                  style={{ backgroundColor: t.bgA }}
                />
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Voucher Copy */}
        <div className="flex flex-col gap-2">
          <input
            type="text"
            value={cfg.headline}
            onChange={(e) => setCfg((p) => ({ ...p, headline: e.target.value }))}
            placeholder="Mức ưu đãi (VD: GIẢM 20%, TẶNG 1 LY)"
            className="px-2.5 py-1.5 text-xs font-semibold text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
          />
          <input
            type="text"
            value={cfg.subline}
            onChange={(e) => setCfg((p) => ({ ...p, subline: e.target.value }))}
            placeholder="Mô tả áp dụng"
            className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
          />
          <input
            type="text"
            value={cfg.condition}
            onChange={(e) => setCfg((p) => ({ ...p, condition: e.target.value }))}
            placeholder="Điều kiện sử dụng"
            className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={cfg.expiryText}
              onChange={(e) => setCfg((p) => ({ ...p, expiryText: e.target.value }))}
              placeholder="HSD: 31/12/2026"
              className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
            <input
              type="text"
              value={cfg.hotline}
              onChange={(e) => setCfg((p) => ({ ...p, hotline: e.target.value }))}
              placeholder="Hotline quán"
              className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
          </div>
        </div>

        {/* Serial Batch Settings */}
        <div className="pt-2 border-t border-[#ECEFE9] flex flex-col gap-2">
          <span className="text-xs font-semibold text-[#141714]">
            Sinh hàng loạt mã Serial kiểm soát
          </span>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
              <span>Tiền tố mã</span>
              <input
                type="text"
                value={cfg.prefix}
                onChange={(e) => setCfg((p) => ({ ...p, prefix: e.target.value }))}
                className="px-2.5 py-1.5 text-xs font-mono text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
              <span>Số bắt đầu</span>
              <input
                type="number"
                min={1}
                max={9999}
                value={cfg.startNumber}
                onChange={(e) =>
                  setCfg((p) => ({ ...p, startNumber: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="px-2.5 py-1.5 text-xs font-mono text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </label>
          </div>

          <div>
            <span className="block text-xs text-[#4F574F] mb-1">Số lượng phiếu cần tạo</span>
            <div className="grid grid-cols-4 gap-1.5">
              {([6, 12, 24, 50] as const).map((qty) => (
                <button
                  key={qty}
                  type="button"
                  onClick={() => setCfg((p) => ({ ...p, quantity: qty }))}
                  className={`min-h-[32px] text-xs font-semibold rounded-lg border tabular-nums cursor-pointer ${
                    cfg.quantity === qty
                      ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                      : "bg-white text-[#2C332C] border-[#DCE1DA]"
                  }`}
                >
                  {qty} mã
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs text-[#4F574F] bg-[#F7F8F5] border border-[#E6EAE3] rounded-lg px-2.5 py-2 font-mono tabular-nums">
            Dải mã: <strong className="text-[#0D4F09]">{firstSerial}</strong> →{" "}
            <strong className="text-[#0D4F09]">{lastSerial}</strong> (
            {Math.ceil(cfg.quantity / 6)} trang A4)
          </div>
        </div>

        {/* EXPORT BUTTONS */}
        <div className="mt-auto pt-3 border-t border-[#ECEFE9] flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportA4()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>
              {progressText || `Xuất trang in A4 (${cfg.quantity} phiếu + CSV)`}
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportIndividualZip()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[36px] px-4 text-xs font-semibold text-[#0D4F09] bg-[#EFF6EE] hover:bg-[#E1F0DF] border border-[#C6DFC2] rounded-lg cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            <span>Xuất {cfg.quantity} ảnh rời gửi Zalo (.ZIP + CSV)</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportSingle()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[32px] px-4 text-xs font-medium text-[#2C332C] bg-[#F5F7F3] hover:bg-[#EAEFE7] border border-[#DCE1DA] rounded-lg cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5" />
            <span>Tải 1 phiếu mẫu ({firstSerial}.png)</span>
          </button>
        </div>

        {notice && (
          <p className="text-xs text-[#0D4F09] bg-[#EFF6EE] border border-[#CBE2C8] rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
      </aside>

      {/* RIGHT TICKET PREVIEW */}
      <section className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#ECEFE9] text-xs text-[#4F574F]">
          <span className="font-semibold text-[#141714]">
            Xem trước Voucher (kèm mã QR kiểm soát & đường cắt răng cưa)
          </span>
          <span className="font-mono tabular-nums text-[#5E665E]">1200×520px · 6 phiếu / A4</span>
        </div>

        <div className="flex-1 min-h-[340px] rounded-xl border border-[#E3E6E1] bg-[#F5F6F2] p-6 flex flex-col items-center justify-center gap-5">
          <canvas
            ref={previewRef}
            className="max-w-full w-auto h-auto max-h-[360px] drop-shadow-md"
          />
          <p className="text-xs text-[#5E665E] text-center max-w-lg">
            Mỗi phiếu khi xuất hàng loạt đều có mã QR & số serial riêng biệt (kèm sẵn bảng theo dõi <strong>danh-sach-ma-voucher.csv</strong> mở bằng Excel/Google Sheets để nhân viên gạch mã đã sử dụng).
          </p>
        </div>
      </section>
    </div>
  );
}
