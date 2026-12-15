import { useEffect, useRef, useState } from "react";
import { BookOpen, Download, FileText, Printer, Receipt, ShieldCheck, Trash2, Upload } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  createStarterCatalogItems,
  exportCatalogPdf,
  exportSealWarrantyA4Png,
  renderCatalogPages,
  renderSealOrWarrantyCanvas,
  renderZaloBillCanvas,
  type CatalogConfig,
  type CatalogGridId,
  type CatalogItem,
  type CatalogThemeId,
  type SealWarrantyConfig,
  type ZaloBillConfig,
} from "../lib/catalogBillSealEngine";

type SubMode = "catalog-pdf" | "zalo-bill" | "seal-warranty";

interface CatalogBillSealStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

export function CatalogBillSealStudio({
  logo,
  activeBrandName,
}: CatalogBillSealStudioProps) {
  const defaultBrand = activeBrandName || "ROAR COFFEE SHOP";
  const [subMode, setSubMode] = useState<SubMode>("catalog-pdf");

  /* -------------------- TAB 1: CATALOG PDF -------------------- */
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>(() => createStarterCatalogItems());
  const [catCfg, setCatCfg] = useState<CatalogConfig>({
    theme: "clean-white",
    grid: "2x2",
    brandName: defaultBrand,
    title: "CATALOG BÁO GIÁ 2026",
    subtitle: "Bảng giá bán lẻ & sỉ ưu đãi mới nhất · Giao toàn quốc",
    hotline: "Zalo đặt hàng: 0909 888 666 · Freeship đơn từ 299K",
    includeCover: true,
    accentColor: "#0D4F09",
  });
  const [pagePreviews, setPagePreviews] = useState<string[]>([]);
  const [activePageIdx, setActivePageIdx] = useState(0);
  const [exportingPdf, setExportingPdf] = useState(false);
  const catInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (subMode !== "catalog-pdf") return;
    const timer = window.setTimeout(() => {
      const canvases = renderCatalogPages(catalogItems, catCfg, logo, false);
      setPagePreviews(canvases.map((c) => c.toDataURL("image/jpeg", 0.88)));
      setActivePageIdx((cur) => Math.min(cur, Math.max(0, canvases.length - 1)));
    }, 45);
    return () => window.clearTimeout(timer);
  }, [subMode, catalogItems, catCfg, logo]);

  const handleCatalogUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files)
      .slice(0, 24)
      .forEach((file, idx) => {
        const reader = new FileReader();
        reader.onload = () => {
          const url = String(reader.result || "");
          const img = new Image();
          img.onload = () => {
            const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
            setCatalogItems((prev) => {
              const base = prev.filter((it) => !it.id.startsWith("starter-"));
              return [
                ...base,
                {
                  id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                  name: cleanName || `Sản phẩm ${base.length + 1}`,
                  price: "199.000đ",
                  sku: `SP-${String(base.length + 1).padStart(2, "0")}`,
                  img,
                  previewUrl: url,
                },
              ];
            });
          };
          img.src = url;
        };
        reader.readAsDataURL(file);
      });
  };

  const handleExportCatalogPdf = async () => {
    if (exportingPdf || catalogItems.length === 0) return;
    setExportingPdf(true);
    try {
      await exportCatalogPdf(catalogItems, catCfg, logo);
    } finally {
      setExportingPdf(false);
    }
  };

  /* -------------------- TAB 2: ZALO MINI-BILL -------------------- */
  const [billCfg, setBillCfg] = useState<ZaloBillConfig>({
    brandName: defaultBrand,
    accentColor: "#0D4F09",
    hotline: "0909 888 666",
    orderCode: "#DH2026-089",
    customerName: "Chị Minh Anh",
    customerPhone: "0912 345 678",
    customerAddress: "128 Nguyễn Huệ, Quận 1, TP.HCM",
    rawItems: `Cà Phê Hạt Arabica 500g | 2 | 185000
Ly Giữ Nhiệt Inox 500ml | 1 | 229000
Túi Tote Canvas Quà Tặng | 1 | 0`,
    shippingFee: 0,
    discount: 30000,
    bankInfo: "Vietcombank · 0123 456 789\nChủ TK: NGUYEN MINH ANH\nNội dung: DH2026-089",
    qrPayload: "https://roarcoffee.vn/thanh-toan/DH2026-089",
    paidStatus: "pending",
  });
  const [billPreview, setBillPreview] = useState("");

  useEffect(() => {
    if (subMode !== "zalo-bill") return;
    let alive = true;
    renderZaloBillCanvas(billCfg, logo).then((c) => {
      if (alive) setBillPreview(c.toDataURL("image/png"));
    });
    return () => {
      alive = false;
    };
  }, [subMode, billCfg, logo]);

  const handleExportBill = async () => {
    const c = await renderZaloBillCanvas(billCfg, logo);
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, `bill-don-hang-${billCfg.orderCode.replace(/[^a-zA-Z0-9]/g, "") || "zalo"}.png`);
    }, "image/png");
  };

  /* -------------------- TAB 3: TAMPER SEAL & WARRANTY CARD -------------------- */
  const [sealCfg, setSealCfg] = useState<SealWarrantyConfig>({
    mode: "tamper-seal",
    brandName: defaultBrand,
    accentColor: "#0D4F09",
    hotline: "0909 888 666",
    sealHeadline: "VUI LÒNG QUAY VIDEO KHI MỞ HÀNG",
    sealSubline: "Không nhận hàng nếu tem rách · Đổi trả miễn phí 7 ngày",
    warrantyTitle: "PHIẾU BẢO HÀNH CHÍNH HÃNG",
    warrantyPeriod: "12 THÁNG",
    warrantyConditions:
      "• Bảo hành 1 đổi 1 trong 7 ngày đầu nếu có lỗi nhà sản xuất.\n• Sản phẩm còn nguyên tem niêm phong và không hư hại do rơi vỡ.\n• Hỗ trợ kiểm tra & tiếp nhận bảo hành nhanh qua Zalo Shop.",
    qrUrl: "https://roarcoffee.vn/bao-hanh",
  });
  const [sealPreview, setSealPreview] = useState("");

  useEffect(() => {
    if (subMode !== "seal-warranty") return;
    let alive = true;
    renderSealOrWarrantyCanvas(sealCfg, logo).then((c) => {
      if (alive) setSealPreview(c.toDataURL("image/png"));
    });
    return () => {
      alive = false;
    };
  }, [subMode, sealCfg, logo]);

  const handleExportSingleSeal = async () => {
    const c = await renderSealOrWarrantyCanvas(sealCfg, logo);
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, `${sealCfg.mode}-${Date.now()}.png`);
    }, "image/png");
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight">
            Catalog PDF Báo Giá, Ảnh Bill Zalo & Tem Niêm Phong
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Dàn trang Lookbook PDF gửi khách sỉ/lẻ · Ảnh Bill xác nhận đơn có QR · Tem chống khui & Phiếu bảo hành A4
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
          {(
            [
              ["catalog-pdf", "Catalog PDF Báo giá", BookOpen],
              ["zalo-bill", "Ảnh Bill Gửi Zalo", Receipt],
              ["seal-warranty", "Tem Niêm Phong & BH", ShieldCheck],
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

      {/* TAB 1: CATALOG PDF */}
      {subMode === "catalog-pdf" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[370px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Tiêu đề Catalog
                </label>
                <input
                  type="text"
                  value={catCfg.title}
                  onChange={(e) => setCatCfg((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#DCE1DA] text-[12.5px]"
                />
              </div>
              <input
                type="color"
                value={catCfg.accentColor}
                onChange={(e) => setCatCfg((p) => ({ ...p, accentColor: e.target.value }))}
                className="w-9 h-9 rounded border border-[#DCE1DA] cursor-pointer"
                title="Màu thương hiệu"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["clean-white", "Trắng Sạch"],
                  ["boutique-cream", "Kem Ấm"],
                  ["luxury-dark", "Đen Vàng"],
                ] as Array<[CatalogThemeId, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCatCfg((p) => ({ ...p, theme: id }))}
                  className={`py-1.5 rounded-lg border text-[11.5px] font-semibold ${
                    catCfg.theme === id
                      ? "border-[#0D4F09] bg-[#F2F7F1] text-[#0D4F09]"
                      : "border-[#E3E6E1] text-[#586058]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["2x2", "2×2 (4 SP/trang)"],
                  ["2x3", "2×3 (6 SP/trang)"],
                  ["3x3", "3×3 (9 SP/trang)"],
                ] as Array<[CatalogGridId, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCatCfg((p) => ({ ...p, grid: id }))}
                  className={`py-1.5 rounded-lg border text-[11px] font-semibold ${
                    catCfg.grid === id
                      ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                      : "border-[#E3E6E1] text-[#586058]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="flex items-center justify-between text-[12px] text-[#283028] cursor-pointer">
              <span>Thêm trang bìa thương hiệu đầu file PDF</span>
              <input
                type="checkbox"
                checked={catCfg.includeCover}
                onChange={(e) => setCatCfg((p) => ({ ...p, includeCover: e.target.checked }))}
                className="accent-[#0D4F09] w-4 h-4"
              />
            </label>

            <div className="pt-2 border-t border-[#ECEFE9] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-bold text-[#141714]">
                  Danh sách sản phẩm ({catalogItems.length})
                </span>
                <button
                  type="button"
                  onClick={() => catInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141714] text-white text-[11.5px] font-semibold hover:bg-[#2a2f2a]"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Thêm ảnh SP
                </button>
                <input
                  ref={catInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handleCatalogUpload(e.target.files)}
                />
              </div>

              <div className="space-y-2 max-h-[250px] overflow-y-auto studio-scroll pr-1">
                {catalogItems.map((it, idx) => (
                  <div
                    key={it.id}
                    className="p-2 rounded-xl border border-[#E3E6E1] bg-[#FAFBF9] flex items-center gap-2"
                  >
                    <img
                      src={it.previewUrl}
                      alt={it.name}
                      className="w-12 h-12 rounded-lg object-cover border border-[#DCE1DA] shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <input
                        type="text"
                        value={it.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCatalogItems((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, name: val } : x))
                          );
                        }}
                        className="w-full px-2 py-1 rounded border border-[#DCE1DA] bg-white text-[11.5px] font-semibold"
                        placeholder="Tên sản phẩm"
                      />
                      <div className="grid grid-cols-2 gap-1">
                        <input
                          type="text"
                          value={it.price}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCatalogItems((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, price: val } : x))
                            );
                          }}
                          className="w-full px-2 py-0.5 rounded border border-[#DCE1DA] bg-white text-[11px] font-mono text-[#0D4F09] font-bold"
                          placeholder="Giá bán"
                        />
                        <input
                          type="text"
                          value={it.sku}
                          onChange={(e) => {
                            const val = e.target.value;
                            setCatalogItems((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, sku: val } : x))
                            );
                          }}
                          className="w-full px-2 py-0.5 rounded border border-[#DCE1DA] bg-white text-[11px] font-mono text-[#586058]"
                          placeholder="Mã SKU"
                        />
                      </div>
                    </div>
                    {catalogItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCatalogItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-[#7A837A] hover:text-red-600"
                        title="Xóa sản phẩm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportCatalogPdf}
              disabled={exportingPdf || catalogItems.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07] disabled:opacity-50"
            >
              <FileText className="w-4 h-4" />
              {exportingPdf
                ? "Đang xuất PDF..."
                : `Xuất Catalog PDF (${pagePreviews.length} trang gửi Zalo)`}
            </button>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-3 overflow-auto">
            {pagePreviews.length > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                {pagePreviews.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePageIdx(idx)}
                    className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold border ${
                      idx === activePageIdx
                        ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                        : "border-[#D4D9D2] bg-white text-[#4C544C]"
                    }`}
                  >
                    {catCfg.includeCover && idx === 0 ? "Trang Bìa" : `Trang ${idx + 1}`}
                  </button>
                ))}
              </div>
            )}
            {pagePreviews[activePageIdx] && (
              <img
                src={pagePreviews[activePageIdx]}
                alt="Xem trước trang Catalog"
                className="max-w-[440px] w-full h-auto rounded-xl border border-[#DCE1DA] shadow-sm bg-white"
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ZALO ORDER BILL */}
      {subMode === "zalo-bill" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[360px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Mã đơn hàng</label>
                <input
                  type="text"
                  value={billCfg.orderCode}
                  onChange={(e) => setBillCfg((p) => ({ ...p, orderCode: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Trạng thái</label>
                <select
                  value={billCfg.paidStatus}
                  onChange={(e) =>
                    setBillCfg((p) => ({
                      ...p,
                      paidStatus: e.target.value as "pending" | "paid",
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] bg-white"
                >
                  <option value="pending">Chờ chuyển khoản</option>
                  <option value="paid">Đã thanh toán</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={billCfg.customerName}
                onChange={(e) => setBillCfg((p) => ({ ...p, customerName: e.target.value }))}
                placeholder="Tên khách hàng"
                className="px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
              />
              <input
                type="text"
                value={billCfg.customerPhone}
                onChange={(e) => setBillCfg((p) => ({ ...p, customerPhone: e.target.value }))}
                placeholder="SĐT khách"
                className="px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
              />
            </div>

            <input
              type="text"
              value={billCfg.customerAddress}
              onChange={(e) => setBillCfg((p) => ({ ...p, customerAddress: e.target.value }))}
              placeholder="Địa chỉ giao hàng"
              className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
            />

            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                Danh sách món (Tên SP | Số lượng | Đơn giá)
              </label>
              <textarea
                rows={4}
                value={billCfg.rawItems}
                onChange={(e) => setBillCfg((p) => ({ ...p, rawItems: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Phí ship (đ)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={billCfg.shippingFee}
                  onChange={(e) => setBillCfg((p) => ({ ...p, shippingFee: Number(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Giảm giá (đ)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={billCfg.discount}
                  onChange={(e) => setBillCfg((p) => ({ ...p, discount: Number(e.target.value) || 0 }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                Thông tin chuyển khoản & nội dung QR
              </label>
              <textarea
                rows={3}
                value={billCfg.bankInfo}
                onChange={(e) => setBillCfg((p) => ({ ...p, bankInfo: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] mb-1.5"
              />
              <input
                type="text"
                value={billCfg.qrPayload}
                onChange={(e) => setBillCfg((p) => ({ ...p, qrPayload: e.target.value }))}
                placeholder="Link hoặc chuỗi QR chuyển khoản"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[11.5px] font-mono"
              />
            </div>

            <button
              type="button"
              onClick={handleExportBill}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
            >
              <Download className="w-4 h-4" />
              Tải ảnh Bill gửi khách Zalo (PNG)
            </button>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex items-center justify-center overflow-auto">
            {billPreview && (
              <img
                src={billPreview}
                alt="Xem trước ảnh Bill xác nhận đơn hàng"
                className="max-w-[420px] w-full h-auto rounded-xl border border-[#DCE1DA] shadow-sm"
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 3: TAMPER SEAL & WARRANTY CARD */}
      {subMode === "seal-warranty" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[350px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setSealCfg((p) => ({ ...p, mode: "tamper-seal" }))}
                className={`py-2 rounded-lg border text-[12px] font-semibold ${
                  sealCfg.mode === "tamper-seal"
                    ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                    : "border-[#E3E6E1] text-[#4C544C]"
                }`}
              >
                Tem Niêm Phong Hộp
              </button>
              <button
                type="button"
                onClick={() => setSealCfg((p) => ({ ...p, mode: "warranty-card" }))}
                className={`py-2 rounded-lg border text-[12px] font-semibold ${
                  sealCfg.mode === "warranty-card"
                    ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                    : "border-[#E3E6E1] text-[#4C544C]"
                }`}
              >
                Phiếu Bảo Hành
              </button>
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Tên Shop / Thương hiệu
                </label>
                <input
                  type="text"
                  value={sealCfg.brandName}
                  onChange={(e) => setSealCfg((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#DCE1DA] text-[12.5px]"
                />
              </div>
              <input
                type="color"
                value={sealCfg.accentColor}
                onChange={(e) => setSealCfg((p) => ({ ...p, accentColor: e.target.value }))}
                className="w-9 h-9 rounded border border-[#DCE1DA] cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                Hotline hỗ trợ
              </label>
              <input
                type="text"
                value={sealCfg.hotline}
                onChange={(e) => setSealCfg((p) => ({ ...p, hotline: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[#DCE1DA] text-[12.5px] font-mono"
              />
            </div>

            {sealCfg.mode === "tamper-seal" ? (
              <>
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                    Cảnh báo chính trên tem
                  </label>
                  <input
                    type="text"
                    value={sealCfg.sealHeadline}
                    onChange={(e) => setSealCfg((p) => ({ ...p, sealHeadline: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#DCE1DA] text-[12.5px] font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                    Chính sách đổi trả
                  </label>
                  <input
                    type="text"
                    value={sealCfg.sealSubline}
                    onChange={(e) => setSealCfg((p) => ({ ...p, sealSubline: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#DCE1DA] text-[12.5px]"
                  />
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                      Tiêu đề phiếu
                    </label>
                    <input
                      type="text"
                      value={sealCfg.warrantyTitle}
                      onChange={(e) => setSealCfg((p) => ({ ...p, warrantyTitle: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                      Thời hạn BH
                    </label>
                    <input
                      type="text"
                      value={sealCfg.warrantyPeriod}
                      onChange={(e) => setSealCfg((p) => ({ ...p, warrantyPeriod: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                    Điều kiện bảo hành
                  </label>
                  <textarea
                    rows={4}
                    value={sealCfg.warrantyConditions}
                    onChange={(e) =>
                      setSealCfg((p) => ({ ...p, warrantyConditions: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                    Link QR kích hoạt bảo hành / Zalo
                  </label>
                  <input
                    type="text"
                    value={sealCfg.qrUrl}
                    onChange={(e) => setSealCfg((p) => ({ ...p, qrUrl: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[11.5px] font-mono"
                  />
                </div>
              </>
            )}

            <div className="pt-2 border-t border-[#ECEFE9] space-y-2">
              <button
                type="button"
                onClick={() => exportSealWarrantyA4Png(sealCfg, logo)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07]"
              >
                <Printer className="w-4 h-4" />
                Xuất tờ in A4 300 DPI ({sealCfg.mode === "tamper-seal" ? "16 tem" : "8 phiếu"})
              </button>
              <button
                type="button"
                onClick={handleExportSingleSeal}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl border border-[#D4D9D2] text-[#141714] text-[12px] font-semibold hover:bg-[#F5F7F4]"
              >
                <Download className="w-3.5 h-3.5" />
                Tải lẻ 1 mẫu (PNG nét)
              </button>
            </div>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex items-center justify-center overflow-auto">
            {sealPreview && (
              <img
                src={sealPreview}
                alt="Xem trước tem niêm phong hoặc phiếu bảo hành"
                className="max-w-[540px] w-full h-auto rounded-xl border border-[#DCE1DA] shadow-sm bg-white"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
