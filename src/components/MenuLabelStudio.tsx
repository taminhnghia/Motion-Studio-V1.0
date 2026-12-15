import { useEffect, useRef, useState } from "react";
import {
  Barcode,
  BookOpenText,
  Download,
  FileText,
  HeartHandshake,
  Printer,
  Sticker,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { exportCanvasPng } from "../lib/logoImageLabEngine";
import {
  MENU_FORMATS,
  MENU_STARTER_PRESETS,
  MENU_THEMES,
  exportLabelSheetA4Png,
  exportMenuAsPdf,
  renderMenuCanvas,
  renderSingleLabelCanvas,
  type LabelModeId,
  type MenuConfig,
  type MenuFormatId,
  type MenuThemeId,
  type ShopLabelConfig,
} from "../lib/menuLabelEngine";

interface MenuLabelStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
  activeHotline?: string;
  activeAddress?: string;
  activeQrUrl?: string;
}

type StudioTab = "menu" | "label";

export function MenuLabelStudio({
  logo,
  activeBrandName,
  activeHotline,
  activeAddress,
  activeQrUrl,
}: MenuLabelStudioProps) {
  const [tab, setTab] = useState<StudioTab>("menu");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [menuCfg, setMenuCfg] = useState<MenuConfig>(() => ({
    format: "a4",
    theme: MENU_STARTER_PRESETS[0].theme,
    brandName: activeBrandName || "ROAR COFFEE",
    title: MENU_STARTER_PRESETS[0].title,
    subtitle: MENU_STARTER_PRESETS[0].subtitle,
    promoBanner: MENU_STARTER_PRESETS[0].promoBanner,
    hotline: activeHotline ? `Hotline đặt hàng: ${activeHotline}` : "Hotline đặt hàng: 1900 6868",
    address: activeAddress || "128 Nguyễn Huệ, Quận 1, TP.HCM · Mở cửa 7:00 – 22:00",
    qrUrl: activeQrUrl || "https://roarcoffee.vn/menu",
    qrLabel: "Quét QR xem Menu & Đặt giao nhanh",
    showQr: true,
    rawItems: MENU_STARTER_PRESETS[0].rawItems,
  }));

  const [labelCfg, setLabelCfg] = useState<ShopLabelConfig>(() => ({
    mode: "cup-sticker",
    shape: "circle",
    brandName: activeBrandName || "ROAR COFFEE",
    accentColor: "#0D4F09",
    bgColor: "#FFFFFF",
    cupHeadline: "CHUẨN VỊ RANG MỘC",
    cupSubline: "Quét đặt món · Freeship 2km",
    hotline: activeHotline || "1900 6868",
    qrUrl: activeQrUrl || "https://roarcoffee.vn",
    productName: "Cà Phê Hạt Arabica 500g",
    skuCode: "8936012345678",
    priceText: "185.000đ",
    mfgExpText: "NSX: 15/12/2026 · HSD: 12 tháng",
    thankTitle: "CẢM ƠN BẠN ĐÃ ĐẶT HÀNG!",
    thankMessage:
      "Mỗi đơn hàng của bạn đều là niềm vui lớn của quán. Nếu hài lòng, hãy tặng shop 1 đánh giá 5 sao để nhận ngay ưu đãi giảm 10% cho lần mua tiếp theo nhé!",
    voucherCode: "CAMON10",
    reviewQrLabel: "QUÉT ĐÁNH GIÁ 5★",
  }));

  const menuCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync brand name when switching brand profile
  useEffect(() => {
    if (!activeBrandName) return;
    setMenuCfg((p) => ({ ...p, brandName: activeBrandName }));
    setLabelCfg((p) => ({ ...p, brandName: activeBrandName }));
  }, [activeBrandName]);

  // Live preview render for Menu
  useEffect(() => {
    if (tab !== "menu") return;
    let cancelled = false;
    void renderMenuCanvas(menuCfg, logo, false).then((rendered) => {
      if (cancelled || !menuCanvasRef.current) return;
      const dst = menuCanvasRef.current;
      dst.width = rendered.width;
      dst.height = rendered.height;
      const ctx = dst.getContext("2d");
      if (ctx) ctx.drawImage(rendered, 0, 0);
    });
    return () => {
      cancelled = true;
    };
  }, [tab, menuCfg, logo]);

  // Live preview render for Label
  useEffect(() => {
    if (tab !== "label") return;
    let cancelled = false;
    void renderSingleLabelCanvas(labelCfg, logo).then((rendered) => {
      if (cancelled || !labelCanvasRef.current) return;
      const dst = labelCanvasRef.current;
      dst.width = rendered.width;
      dst.height = rendered.height;
      const ctx = dst.getContext("2d");
      if (ctx) ctx.drawImage(rendered, 0, 0);
    });
    return () => {
      cancelled = true;
    };
  }, [tab, labelCfg, logo]);

  const handleExportMenuPng = async () => {
    setBusy(true);
    try {
      const highRes = await renderMenuCanvas(menuCfg, logo, true);
      await exportCanvasPng(highRes, `menu-${menuCfg.format}-300dpi.png`);
      setNotice("Đã tải ảnh Menu 300 DPI sắc nét sẵn sàng mang đi in!");
    } finally {
      setBusy(false);
    }
  };

  const handleExportMenuPdf = async () => {
    setBusy(true);
    try {
      await exportMenuAsPdf(menuCfg, logo);
      setNotice("Đã xuất file PDF chuẩn in ấn — gửi trực tiếp nhà in không bị vỡ chữ!");
    } finally {
      setBusy(false);
    }
  };

  const handleExportSingleLabel = async () => {
    setBusy(true);
    try {
      const single = await renderSingleLabelCanvas(labelCfg, logo);
      await exportCanvasPng(single, `tem-${labelCfg.mode}-300dpi.png`);
      setNotice("Đã tải 1 mẫu tem đơn 300 DPI (phù hợp máy in nhiệt 50×30 / 80×50mm).");
    } finally {
      setBusy(false);
    }
  };

  const handleExportA4Sheet = async () => {
    setBusy(true);
    try {
      await exportLabelSheetA4Png(labelCfg, logo);
      const count = labelCfg.mode === "cup-sticker" ? 24 : labelCfg.mode === "barcode-tag" ? 21 : 10;
      setNotice(`Đã trải kín ${count} tem lên tờ Decal A4 300 DPI kèm đường cắt bế!`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-2.5">
      {/* Compact Header Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E3E6E1] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setTab("menu");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === "menu" ? "bg-[#0D4F09] text-white" : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <BookOpenText className="w-3.5 h-3.5" />
            Menu Quán & Bảng Giá 300 DPI
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("label");
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              tab === "label" ? "bg-[#0D4F09] text-white" : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Sticker className="w-3.5 h-3.5" />
            Tem Dán Ly, Mã Vạch & Thẻ Cảm Ơn
          </button>
        </div>
        {notice && (
          <span className="text-xs font-medium text-[#0D4F09] bg-[#ECF5EB] border border-[#CBE2C8] px-3 py-1 rounded-lg">
            {notice}
          </span>
        )}
      </div>

      {/* TAB 1: MENU QUÁN & BẢNG GIÁ */}
      {tab === "menu" ? (
        <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-3">
          {/* Controls Rail */}
          <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3.5 lg:min-h-0 overflow-y-auto studio-scroll">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                Mẫu ngành hàng có sẵn (1 chạm)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MENU_STARTER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setMenuCfg((prev) => ({
                        ...prev,
                        theme: p.theme,
                        title: p.title,
                        subtitle: p.subtitle,
                        promoBanner: p.promoBanner,
                        rawItems: p.rawItems,
                      }))
                    }
                    className="px-2.5 min-h-[30px] text-xs font-medium bg-[#FAFBF9] hover:bg-[#ECF5EB] hover:text-[#0D4F09] border border-[#DCE1DA] rounded-lg text-[#2C332C] cursor-pointer transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#141714]">Khổ giấy / Màn hình</label>
                <select
                  value={menuCfg.format}
                  onChange={(e) =>
                    setMenuCfg((p) => ({ ...p, format: e.target.value as MenuFormatId }))
                  }
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                >
                  {MENU_FORMATS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#141714]">Phong cách màu</label>
                <select
                  value={menuCfg.theme}
                  onChange={(e) =>
                    setMenuCfg((p) => ({ ...p, theme: e.target.value as MenuThemeId }))
                  }
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                >
                  {MENU_THEMES.map((th) => (
                    <option key={th.id} value={th.id}>
                      {th.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#4F574F]">Tên quán / Shop</label>
                <input
                  type="text"
                  value={menuCfg.brandName}
                  onChange={(e) => setMenuCfg((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#4F574F]">Tiêu đề Menu</label>
                <input
                  type="text"
                  value={menuCfg.title}
                  onChange={(e) => setMenuCfg((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-[#4F574F]">Dải khuyến mãi nổi bật</label>
              <input
                type="text"
                value={menuCfg.promoBanner}
                onChange={(e) => setMenuCfg((p) => ({ ...p, promoBanner: e.target.value }))}
                placeholder="VD: COMBO SÁNG 59K..."
                className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#141714]">
                  Danh sách món & Giá (Sửa trực tiếp)
                </label>
                <span className="text-[10px] text-[#6E766E]">Tên | Giá | Mô tả | Nhãn</span>
              </div>
              <textarea
                rows={9}
                value={menuCfg.rawItems}
                onChange={(e) => setMenuCfg((p) => ({ ...p, rawItems: e.target.value }))}
                className="w-full px-2.5 py-2 text-xs font-mono leading-relaxed bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09] studio-scroll"
              />
            </div>

            <div className="grid grid-cols-1 gap-2">
              <input
                type="text"
                value={menuCfg.hotline}
                onChange={(e) => setMenuCfg((p) => ({ ...p, hotline: e.target.value }))}
                placeholder="Hotline đặt hàng..."
                className="w-full px-2.5 min-h-[32px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
              <input
                type="text"
                value={menuCfg.address}
                onChange={(e) => setMenuCfg((p) => ({ ...p, address: e.target.value }))}
                placeholder="Địa chỉ & giờ mở cửa..."
                className="w-full px-2.5 min-h-[32px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
              <label className="flex items-center gap-2 text-xs font-medium text-[#2C332C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={menuCfg.showQr}
                  onChange={(e) => setMenuCfg((p) => ({ ...p, showQr: e.target.checked }))}
                  className="w-4 h-4 accent-[#0D4F09]"
                />
                Gắn mã QR đặt món / thanh toán ở góc Menu
              </label>
              {menuCfg.showQr && (
                <input
                  type="text"
                  value={menuCfg.qrUrl}
                  onChange={(e) => setMenuCfg((p) => ({ ...p, qrUrl: e.target.value }))}
                  placeholder="Link Menu / Zalo / GrabFood..."
                  className="w-full px-2.5 min-h-[32px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 mt-auto">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportMenuPng()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4" />
                Ảnh 300 DPI
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportMenuPdf()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] text-xs font-semibold text-[#141714] bg-[#F4F5F2] hover:bg-[#E7ECE6] border border-[#DCE1DA] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
              >
                <FileText className="w-4 h-4 text-[#0D4F09]" />
                Xuất PDF In
              </button>
            </div>
          </aside>

          {/* Live Stage */}
          <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-2.5 lg:min-h-0">
            <div className="flex items-center justify-between text-xs text-[#5E665E]">
              <span className="font-semibold text-[#141714]">
                Xem trước Menu trực tiếp · Tự động đồng bộ Logo thương hiệu
              </span>
              <span className="font-mono text-[11px] tabular-nums">
                {MENU_FORMATS.find((f) => f.id === menuCfg.format)?.printW}×
                {MENU_FORMATS.find((f) => f.id === menuCfg.format)?.printH}px (300 DPI)
              </span>
            </div>
            <div className="flex-1 min-h-[360px] bg-[#ECEFE9] rounded-xl border border-[#E3E6E1] p-4 flex items-center justify-center overflow-hidden">
              <canvas
                ref={menuCanvasRef}
                className="max-w-full max-h-full object-contain rounded-lg shadow-lg"
              />
            </div>
          </section>
        </div>
      ) : (
        /* TAB 2: TEM DÁN LY, TEM MÃ VẠCH & THẺ CẢM ƠN */
        <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-3">
          <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3.5 lg:min-h-0 overflow-y-auto studio-scroll">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E665E]">
                Chọn loại tem / thẻ shop
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {(
                  [
                    {
                      id: "cup-sticker",
                      label: "Tem dán ly & Niêm phong hộp (24 tem/A4)",
                      Icon: Sticker,
                    },
                    {
                      id: "barcode-tag",
                      label: "Tem Mã vạch, Giá & NSX/HSD (In nhiệt / 21 tem A4)",
                      Icon: Barcode,
                    },
                    {
                      id: "thank-you",
                      label: "Thẻ Cảm Ơn 5★ + Mã giảm giá (10 thẻ/A4)",
                      Icon: HeartHandshake,
                    },
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLabelCfg((p) => ({ ...p, mode: id as LabelModeId }))}
                    className={`w-full text-left px-3 min-h-[36px] text-xs font-medium rounded-lg border flex items-center gap-2 cursor-pointer transition-colors ${
                      labelCfg.mode === id
                        ? "bg-[#ECF5EB] border-[#0D4F09] text-[#0D4F09] font-semibold"
                        : "bg-white border-[#DCE1DA] text-[#2C332C] hover:bg-[#FAFBF9]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 items-end">
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] font-medium text-[#4F574F]">Tên quán / Shop</label>
                <input
                  type="text"
                  value={labelCfg.brandName}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[#4F574F]">Màu chủ đạo</label>
                <input
                  type="color"
                  value={labelCfg.accentColor}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, accentColor: e.target.value }))}
                  className="w-full h-[34px] rounded-lg border border-[#DCE1DA] cursor-pointer"
                />
              </div>
            </div>

            {labelCfg.mode === "cup-sticker" && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLabelCfg((p) => ({ ...p, shape: "circle" }))}
                    className={`min-h-[32px] text-xs font-semibold rounded-lg border cursor-pointer ${
                      labelCfg.shape === "circle"
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#3A423A] border-[#DCE1DA]"
                    }`}
                  >
                    Tem Tròn (Dán ly)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLabelCfg((p) => ({ ...p, shape: "rounded-rect" }))}
                    className={`min-h-[32px] text-xs font-semibold rounded-lg border cursor-pointer ${
                      labelCfg.shape === "rounded-rect"
                        ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                        : "bg-white text-[#3A423A] border-[#DCE1DA]"
                    }`}
                  >
                    Tem Vuông bo góc
                  </button>
                </div>
                <input
                  type="text"
                  value={labelCfg.cupHeadline}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, cupHeadline: e.target.value }))}
                  placeholder="Khẩu hiệu ngắn..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={labelCfg.cupSubline}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, cupSubline: e.target.value }))}
                  placeholder="Dòng gọi hành động..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={labelCfg.hotline}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, hotline: e.target.value }))}
                  placeholder="Hotline / Zalo..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={labelCfg.qrUrl}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, qrUrl: e.target.value }))}
                  placeholder="Link QR đặt món / Fanpage..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
              </div>
            )}

            {labelCfg.mode === "barcode-tag" && (
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#4F574F]">Tên sản phẩm</label>
                  <input
                    type="text"
                    value={labelCfg.productName}
                    onChange={(e) => setLabelCfg((p) => ({ ...p, productName: e.target.value }))}
                    className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#4F574F]">Giá bán</label>
                    <input
                      type="text"
                      value={labelCfg.priceText}
                      onChange={(e) => setLabelCfg((p) => ({ ...p, priceText: e.target.value }))}
                      className="w-full px-2.5 min-h-[34px] text-xs font-mono bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#4F574F]">Mã SKU / Barcode</label>
                    <input
                      type="text"
                      value={labelCfg.skuCode}
                      onChange={(e) => setLabelCfg((p) => ({ ...p, skuCode: e.target.value }))}
                      className="w-full px-2.5 min-h-[34px] text-xs font-mono bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-[#4F574F]">NSX / HSD / Khối lượng</label>
                  <input
                    type="text"
                    value={labelCfg.mfgExpText}
                    onChange={(e) => setLabelCfg((p) => ({ ...p, mfgExpText: e.target.value }))}
                    className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                  />
                </div>
              </div>
            )}

            {labelCfg.mode === "thank-you" && (
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={labelCfg.thankTitle}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, thankTitle: e.target.value }))}
                  placeholder="Tiêu đề cảm ơn..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
                <textarea
                  rows={3}
                  value={labelCfg.thankMessage}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, thankMessage: e.target.value }))}
                  className="w-full px-2.5 py-2 text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg resize-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#4F574F]">Mã Voucher tặng</label>
                    <input
                      type="text"
                      value={labelCfg.voucherCode}
                      onChange={(e) => setLabelCfg((p) => ({ ...p, voucherCode: e.target.value }))}
                      className="w-full px-2.5 min-h-[34px] text-xs font-mono bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-[#4F574F]">Nhãn QR</label>
                    <input
                      type="text"
                      value={labelCfg.reviewQrLabel}
                      onChange={(e) => setLabelCfg((p) => ({ ...p, reviewQrLabel: e.target.value }))}
                      className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={labelCfg.qrUrl}
                  onChange={(e) => setLabelCfg((p) => ({ ...p, qrUrl: e.target.value }))}
                  placeholder="Link đánh giá Google Maps / Shopee / Zalo..."
                  className="w-full px-2.5 min-h-[34px] text-xs bg-[#FAFBF9] border border-[#DCE1DA] rounded-lg"
                />
              </div>
            )}

            <div className="space-y-2 pt-1 mt-auto">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportA4Sheet()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
              >
                <Printer className="w-4 h-4" />
                Trải kín tờ Decal A4 (300 DPI · Có vạch cắt)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportSingleLabel()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[36px] text-xs font-semibold text-[#141714] bg-[#F4F5F2] hover:bg-[#E7ECE6] border border-[#DCE1DA] disabled:opacity-50 rounded-xl cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4 text-[#0D4F09]" />
                Tải 1 tem đơn (In nhiệt 50×30 / 80×50mm)
              </button>
            </div>
          </aside>

          <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-2.5 lg:min-h-0">
            <div className="flex items-center justify-between text-xs text-[#5E665E]">
              <span className="font-semibold text-[#141714]">
                Xem trước Tem / Thẻ Cảm Ơn sắc nét 300 DPI
              </span>
              <span className="text-[11px]">Xuất 1 tem đơn hoặc nhân bản kín tờ Decal A4</span>
            </div>
            <div className="flex-1 min-h-[340px] bg-[#ECEFE9] rounded-xl border border-[#E3E6E1] p-6 flex items-center justify-center overflow-hidden">
              <canvas
                ref={labelCanvasRef}
                className="max-w-full max-h-[440px] object-contain drop-shadow-md"
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
