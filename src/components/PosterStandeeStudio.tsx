import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Printer } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { ensureQrReady, getOrCreateQrCanvas } from "../lib/qrCanvas";
import {
  POSTER_DIMENSIONS,
  buildPosterQrPayload,
  exportPosterStandeePng,
  renderPosterStandee,
  type PosterFormatId,
  type PosterStandeeConfig,
  type PosterTemplateId,
  type PosterThemeId,
} from "../lib/posterStandeeEngine";

interface PosterStandeeStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
}

const TEMPLATES: Array<{ id: PosterTemplateId; label: string }> = [
  { id: "wifi-tent", label: "Bảng Wi-Fi QR" },
  { id: "promo-poster", label: "Standee Khuyến mãi" },
  { id: "signature-menu", label: "Menu Nổi Bật" },
  { id: "qr-counter", label: "Quét QR Đặt món" },
];

const THEMES: Array<{ id: PosterThemeId; label: string }> = [
  { id: "cream-editorial", label: "Kem mỹ thuật" },
  { id: "brand-deep", label: "Xanh thương hiệu" },
  { id: "espresso-gold", label: "Đen ánh kim" },
  { id: "minimal-white", label: "Trắng tiết kiệm mực" },
];

export function PosterStandeeStudio({ logo, config }: PosterStandeeStudioProps) {
  const [poster, setPoster] = useState<PosterStandeeConfig>({
    template: "wifi-tent",
    format: "a4-print",
    theme: "cream-editorial",
    headline: "WI-FI MIỄN PHÍ",
    subline: "Quét mã QR bằng Camera để tự động kết nối",
    highlightBadge: "CHÀO MỪNG QUÝ KHÁCH",
    footerLine: config.locationBadge || "Mở cửa 07:00 – 22:00 · Cảm ơn bạn đã ghé thăm",
    wifiSsid: "ROAR_COFFEE_5G",
    wifiPassword: "roar2026",
    wifiSecurity: "WPA",
    qrUrl: config.qrUrl || "https://roarcoffee.vn",
    qrPrompt: "Quét mã để đặt món & nhận ưu đãi",
    menuItems: [
      { name: "Cà phê Muối Đặc Biệt", price: "45K" },
      { name: "Cold Brew Cam Sả", price: "55K" },
      { name: "Bạc Xỉu Kem Trứng", price: "48K" },
      { name: "Matcha Latte Uji", price: "52K" },
    ],
  });

  const [qrTick, setQrTick] = useState(0);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 420, h: 520 });

  const dims = POSTER_DIMENSIONS[poster.format];
  const qrPayload = useMemo(() => buildPosterQrPayload(poster), [poster]);

  useEffect(() => {
    const el = stageBoxRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) setBoxSize({ w: rect.width, h: rect.height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitted = useMemo(() => {
    const scale = Math.min(
      Math.max(100, boxSize.w) / dims.width,
      Math.max(120, boxSize.h) / dims.height
    );
    return {
      width: Math.max(100, Math.floor(dims.width * scale)),
      height: Math.max(120, Math.floor(dims.height * scale)),
    };
  }, [boxSize, dims]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !logo) return;
    const qrCanvas = qrPayload
      ? getOrCreateQrCanvas(qrPayload, "#141714", "#FFFFFF", () => setQrTick((n) => n + 1))
      : null;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(fitted.width * dpr);
    const th = Math.round(fitted.height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderPosterStandee(ctx, tw, th, logo, poster, qrCanvas);
  }, [logo, poster, qrPayload, fitted, qrTick]);

  const handleSelectTemplate = (tpl: PosterTemplateId) => {
    setExportMsg(null);
    if (tpl === "wifi-tent") {
      setPoster((p) => ({
        ...p,
        template: tpl,
        highlightBadge: "CHÀO MỪNG QUÝ KHÁCH",
        headline: "WI-FI MIỄN PHÍ",
        subline: "Quét mã QR bằng Camera để tự động kết nối",
      }));
    } else if (tpl === "promo-poster") {
      setPoster((p) => ({
        ...p,
        template: tpl,
        highlightBadge: "ƯU ĐÃI ĐẶC BIỆT",
        headline: "GIẢM 30% TOÀN MENU",
        subline: "Áp dụng cho khách hàng check-in tại quán",
        qrPrompt: "Quét mã nhận Voucher ưu đãi ngay",
      }));
    } else if (tpl === "signature-menu") {
      setPoster((p) => ({
        ...p,
        template: tpl,
        highlightBadge: "BEST SELLER",
        headline: "MÓN NGON NỔI BẬT",
        subline: "Pha chế tươi mới từ nguyên liệu tuyển chọn",
        qrPrompt: "Quét mã xem đầy đủ Menu",
      }));
    } else {
      setPoster((p) => ({
        ...p,
        template: tpl,
        highlightBadge: "TIỆN LỢI · NHANH CHÓNG",
        headline: "QUÉT MÃ ĐẶT MÓN",
        subline: "Xem thực đơn, đặt tại bàn hoặc đánh giá Google Maps",
        qrPrompt: "Mở Camera hướng vào mã QR bên trên",
      }));
    }
  };

  const handleExportPng = async () => {
    if (!logo) return;
    const qrCanvas = qrPayload ? await ensureQrReady(qrPayload, "#141714", "#FFFFFF") : null;
    await exportPosterStandeePng(logo, poster, qrCanvas);
    setExportMsg(`Đã tải tệp in sắc nét ${dims.label} (.PNG).`);
  };

  const handlePrint = async () => {
    if (!logo) return;
    const qrCanvas = qrPayload ? await ensureQrReady(qrPayload, "#141714", "#FFFFFF") : null;
    const off = document.createElement("canvas");
    off.width = dims.width;
    off.height = dims.height;
    const ctx = off.getContext("2d");
    if (!ctx) return;
    renderPosterStandee(ctx, dims.width, dims.height, logo, poster, qrCanvas);
    const dataUrl = off.toDataURL("image/png");

    // Print via hidden iframe (avoids window.open popup blocking in iframe environments!)
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument;
    if (doc) {
      doc.open();
      doc.write(
        `<!doctype html><html><body style="margin:0;display:flex;justify-content:center;align-items:center;"><img src="${dataUrl}" style="max-width:100%;max-height:100vh;object-fit:contain;" onload="window.print();"/></body></html>`
      );
      doc.close();
      setTimeout(() => document.body.removeChild(iframe), 5000);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_350px]">
      {/* PREVIEW STAGE */}
      <section className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col lg:h-full lg:min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg overflow-x-auto no-scrollbar">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTemplate(t.id)}
                className={`px-2.5 min-h-[30px] text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  poster.template === t.id ? "bg-white text-[#0D4F09] shadow-xs" : "text-[#5A625A]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg">
            {(["a4-print", "story-916"] as PosterFormatId[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setPoster((p) => ({ ...p, format: fmt }))}
                className={`px-2 min-h-[28px] text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  poster.format === fmt ? "bg-white text-[#141714] shadow-xs" : "text-[#5A625A]"
                }`}
              >
                {fmt === "a4-print" ? "In A4/A5" : "Story 9:16"}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={stageBoxRef}
          className="w-full h-[38dvh] min-h-[240px] max-h-[340px] lg:h-auto lg:max-h-none lg:flex-1 lg:min-h-0 my-2.5 flex items-center justify-center"
        >
          <div
            className="rounded-xl overflow-hidden border border-[#E3E6E1] shadow-sm"
            style={{ width: `${fitted.width}px`, height: `${fitted.height}px` }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block"
              aria-label="Xem trước Poster và Standee để bàn"
            />
          </div>
        </div>
      </section>

      {/* RIGHT INSPECTOR */}
      <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Phối màu ấn phẩm</span>
            <div className="grid grid-cols-2 gap-1">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPoster((p) => ({ ...p, theme: t.id }))}
                  className={`px-2 min-h-[30px] text-[11px] font-medium rounded-lg border cursor-pointer ${
                    poster.theme === t.id
                      ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#3F473F]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Nội dung chính</span>
            <input
              type="text"
              value={poster.highlightBadge}
              onChange={(e) => setPoster((p) => ({ ...p, highlightBadge: e.target.value }))}
              placeholder="Dòng nhấn nhỏ phía trên"
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <input
              type="text"
              value={poster.headline}
              onChange={(e) => setPoster((p) => ({ ...p, headline: e.target.value }))}
              placeholder="Tiêu đề lớn..."
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <input
              type="text"
              value={poster.subline}
              onChange={(e) => setPoster((p) => ({ ...p, subline: e.target.value }))}
              placeholder="Dòng mô tả phụ..."
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
          </div>

          {poster.template === "wifi-tent" ? (
            <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">
                Thông tin Wi-Fi (Tự tạo QR kết nối)
              </span>
              <input
                type="text"
                value={poster.wifiSsid}
                onChange={(e) => setPoster((p) => ({ ...p, wifiSsid: e.target.value }))}
                placeholder="Tên mạng Wi-Fi (SSID)"
                className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
              <input
                type="text"
                disabled={poster.wifiSecurity === "nopass"}
                value={poster.wifiPassword}
                onChange={(e) => setPoster((p) => ({ ...p, wifiPassword: e.target.value }))}
                placeholder="Mật khẩu Wi-Fi"
                className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09] disabled:opacity-50"
              />
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: "WPA", label: "Có mật khẩu (WPA)" },
                    { id: "nopass", label: "Wi-Fi mở (Không pass)" },
                  ] as const
                ).map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setPoster((p) => ({ ...p, wifiSecurity: sec.id }))}
                    className={`px-2 min-h-[28px] text-[10px] font-medium rounded-lg border cursor-pointer ${
                      poster.wifiSecurity === sec.id
                        ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                        : "border-[#E3E6E1] text-[#3F473F]"
                    }`}
                  >
                    {sec.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">Mã QR trên Standee</span>
              <input
                type="url"
                value={poster.qrUrl}
                onChange={(e) => setPoster((p) => ({ ...p, qrUrl: e.target.value }))}
                placeholder="https://... (Menu, Fanpage, Maps)"
                className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
              <input
                type="text"
                value={poster.qrPrompt}
                onChange={(e) => setPoster((p) => ({ ...p, qrPrompt: e.target.value }))}
                placeholder="Lời mời quét mã QR"
                className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
            </div>
          )}

          {poster.template === "signature-menu" && (
            <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">Danh sách món nổi bật</span>
              {poster.menuItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-[minmax(0,1fr)_76px] gap-1.5">
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) =>
                      setPoster((p) => ({
                        ...p,
                        menuItems: p.menuItems.map((m, i) =>
                          i === idx ? { ...m, name: e.target.value } : m
                        ),
                      }))
                    }
                    placeholder={`Món ${idx + 1}`}
                    className="px-2 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                  <input
                    type="text"
                    value={item.price}
                    onChange={(e) =>
                      setPoster((p) => ({
                        ...p,
                        menuItems: p.menuItems.map((m, i) =>
                          i === idx ? { ...m, price: e.target.value } : m
                        ),
                      }))
                    }
                    placeholder="45K"
                    className="px-2 py-1.5 text-base sm:text-xs font-mono-nums bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1">
            <label className="text-[11px] font-medium text-[#141714]">Chân trang (Địa chỉ / Giờ mở cửa)</label>
            <input
              type="text"
              value={poster.footerLine}
              onChange={(e) => setPoster((p) => ({ ...p, footerLine: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!logo}
            onClick={() => void handleExportPng()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Tải tệp in HD (.PNG)</span>
          </button>
          <button
            type="button"
            disabled={!logo}
            onClick={() => void handlePrint()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[34px] text-xs font-medium text-[#141714] bg-[#F2F4F1] hover:bg-[#E7EBE6] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>In trực tiếp ra giấy A4/A5</span>
          </button>
          {exportMsg && <p className="text-[11px] text-[#0D4F09]">{exportMsg}</p>}
        </div>
      </aside>
    </div>
  );
}
