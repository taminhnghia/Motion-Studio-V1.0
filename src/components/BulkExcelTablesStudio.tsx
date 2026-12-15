import { useEffect, useMemo, useState } from "react";
import { Archive, ChevronLeft, ChevronRight, Download, FileText, QrCode, Table2 } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  BULK_STARTER_DATA,
  exportBulkCardsA4Pdf,
  exportBulkCardsZip,
  exportTableQrsA4Pdf,
  exportTableQrsZip,
  parseBulkTableRows,
  renderBulkSingleCard,
  renderSingleTableQrCard,
  type BulkFactoryConfig,
  type BulkTemplateId,
  type TableQrFactoryConfig,
  type TableQrThemeId,
} from "../lib/bulkExcelTablesEngine";

type SubMode = "excel-bulk" | "table-qr";

interface BulkExcelTablesStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
}

export function BulkExcelTablesStudio({
  logo,
  activeBrandName,
}: BulkExcelTablesStudioProps) {
  const defaultBrand = activeBrandName || "ROAR COFFEE";
  const [subMode, setSubMode] = useState<SubMode>("excel-bulk");

  /* -------------------- TAB 1: BULK EXCEL / CSV FACTORY -------------------- */
  const [bulkCfg, setBulkCfg] = useState<BulkFactoryConfig>({
    template: "shelf-price-tag",
    brandName: defaultBrand,
    accentColor: "#0D4F09",
    hotline: "0909 888 666",
    rawTableText: BULK_STARTER_DATA["shelf-price-tag"],
  });
  const [activeRowIdx, setActiveRowIdx] = useState(0);
  const [bulkPreviewUrl, setBulkPreviewUrl] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkStatus, setBulkStatus] = useState("");

  const parsedRows = useMemo(
    () => parseBulkTableRows(bulkCfg.rawTableText),
    [bulkCfg.rawTableText]
  );

  useEffect(() => {
    setActiveRowIdx((cur) => Math.min(cur, Math.max(0, parsedRows.length - 1)));
  }, [parsedRows.length]);

  useEffect(() => {
    if (subMode !== "excel-bulk" || parsedRows.length === 0) return;
    const row = parsedRows[activeRowIdx] ?? parsedRows[0];
    const c = renderBulkSingleCard(row, bulkCfg, logo);
    setBulkPreviewUrl(c.toDataURL("image/png"));
  }, [subMode, parsedRows, activeRowIdx, bulkCfg, logo]);

  const switchBulkTemplate = (tpl: BulkTemplateId) => {
    setBulkCfg((p) => ({
      ...p,
      template: tpl,
      rawTableText: BULK_STARTER_DATA[tpl],
    }));
    setActiveRowIdx(0);
  };

  const handleBulkZip = async () => {
    if (bulkBusy || parsedRows.length === 0) return;
    setBulkBusy(true);
    setBulkStatus(`0 / ${parsedRows.length}`);
    try {
      await exportBulkCardsZip(parsedRows, bulkCfg, logo, (done, total) => {
        setBulkStatus(`${done} / ${total}`);
      });
    } finally {
      setBulkBusy(false);
      setBulkStatus("");
    }
  };

  const handleBulkPdf = async () => {
    if (bulkBusy || parsedRows.length === 0) return;
    setBulkBusy(true);
    setBulkStatus("Đang xếp tờ A4 PDF...");
    try {
      await exportBulkCardsA4Pdf(parsedRows, bulkCfg, logo);
    } finally {
      setBulkBusy(false);
      setBulkStatus("");
    }
  };

  /* -------------------- TAB 2: TABLE QR 01 -> 50 FACTORY -------------------- */
  const [tblCfg, setTblCfg] = useState<TableQrFactoryConfig>({
    theme: "craft",
    brandName: defaultBrand,
    accentColor: "#0D4F09",
    prefix: "BÀN",
    startNum: 1,
    endNum: 12,
    baseUrlPattern: "https://roarcoffee.vn/order?ban={num}",
    headline: "QUÉT QR XEM MENU & GỌI MÓN",
    wifiLine: "Wi-Fi: ROAR_GUEST · Pass: 88886666",
  });
  const [previewTableNum, setPreviewTableNum] = useState(1);
  const [tblPreviewUrl, setTblPreviewUrl] = useState("");
  const [tblBusy, setTblBusy] = useState(false);
  const [tblStatus, setTblStatus] = useState("");

  useEffect(() => {
    if (!activeBrandName) return;
    setBulkCfg((p) => ({ ...p, brandName: activeBrandName }));
    setTblCfg((p) => ({ ...p, brandName: activeBrandName }));
  }, [activeBrandName]);

  const handleDownloadSingleBulkCard = () => {
    const row = parsedRows[activeRowIdx] ?? parsedRows[0];
    if (!row) return;
    const c = renderBulkSingleCard(row, bulkCfg, logo);
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, `mau-hang-loat-${String(activeRowIdx + 1).padStart(2, "0")}.png`);
    }, "image/png");
  };

  const handleDownloadCsvSample = () => {
    const csvLines = bulkCfg.rawTableText
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .map((line) =>
        line
          .split(/\t|\|/)
          .map((cell) => `"${cell.trim().replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + csvLines], { type: "text/csv;charset=utf-8;" });
    downloadBlobFile(blob, `du-lieu-mau-${bulkCfg.template}.csv`);
  };

  const handleDownloadSingleTableCard = async () => {
    const c = await renderSingleTableQrCard(previewTableNum, tblCfg, logo);
    c.toBlob((b) => {
      if (b) {
        downloadBlobFile(b, `standee-qr-ban-${String(previewTableNum).padStart(2, "0")}.png`);
      }
    }, "image/png");
  };

  const clampedStart = Math.max(1, Math.min(99, tblCfg.startNum || 1));
  const clampedEnd = Math.max(clampedStart, Math.min(clampedStart + 59, tblCfg.endNum || clampedStart));
  const tableCount = clampedEnd - clampedStart + 1;

  useEffect(() => {
    setPreviewTableNum((cur) => Math.max(clampedStart, Math.min(clampedEnd, cur)));
  }, [clampedStart, clampedEnd]);

  useEffect(() => {
    if (subMode !== "table-qr") return;
    let alive = true;
    renderSingleTableQrCard(previewTableNum, tblCfg, logo).then((c) => {
      if (alive) setTblPreviewUrl(c.toDataURL("image/png"));
    });
    return () => {
      alive = false;
    };
  }, [subMode, previewTableNum, tblCfg, logo]);

  const handleTableZip = async () => {
    if (tblBusy) return;
    setTblBusy(true);
    setTblStatus(`0 / ${tableCount}`);
    try {
      await exportTableQrsZip(tblCfg, logo, (done, total) => setTblStatus(`${done} / ${total}`));
    } finally {
      setTblBusy(false);
      setTblStatus("");
    }
  };

  const handleTablePdf = async () => {
    if (tblBusy) return;
    setTblBusy(true);
    setTblStatus(`0 / ${tableCount}`);
    try {
      await exportTableQrsA4Pdf(tblCfg, logo, (done, total) => setTblStatus(`${done} / ${total}`));
    } finally {
      setTblBusy(false);
      setTblStatus("");
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight">
            Nhà Máy Hàng Loạt Từ Excel & Standee QR Số Bàn 01→50
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Dán bảng Excel 1 lần xuất hàng chục Tem giá / Thiệp VIP (.ZIP & PDF A4) · Tự sinh 1→60 Standee QR gọi món theo từng số bàn
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
          {(
            [
              ["excel-bulk", "Hàng loạt từ Excel", Table2],
              ["table-qr", "Standee QR Bàn 01→50", QrCode],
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

      {/* TAB 1: EXCEL BULK FACTORY */}
      {subMode === "excel-bulk" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[400px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
            <div>
              <span className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
                Chọn mẫu thiết kế hàng loạt
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ["shelf-price-tag", "Tem Giá Kệ"],
                    ["promo-card", "Thẻ SP 1:1"],
                    ["vip-invite", "Thiệp VIP Tên riêng"],
                  ] as Array<[BulkTemplateId, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => switchBulkTemplate(id)}
                    className={`py-2 px-1.5 rounded-lg border text-[11.5px] font-semibold ${
                      bulkCfg.template === id
                        ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                        : "border-[#E3E6E1] text-[#4C544C]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Tên Shop</label>
                <input
                  type="text"
                  value={bulkCfg.brandName}
                  onChange={(e) => setBulkCfg((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Hotline</label>
                <input
                  type="text"
                  value={bulkCfg.hotline}
                  onChange={(e) => setBulkCfg((p) => ({ ...p, hotline: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono"
                />
              </div>
              <input
                type="color"
                value={bulkCfg.accentColor}
                onChange={(e) => setBulkCfg((p) => ({ ...p, accentColor: e.target.value }))}
                className="w-9 h-9 rounded border border-[#DCE1DA] cursor-pointer"
                title="Màu thương hiệu"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11.5px] font-semibold text-[#3C443C]">
                  Dán dữ liệu từ Excel / Google Sheets (tối đa 100 dòng)
                </label>
                <span className="text-[11px] font-mono font-bold text-[#0D4F09]">
                  {parsedRows.length} mẫu
                </span>
              </div>
              <textarea
                rows={9}
                value={bulkCfg.rawTableText}
                onChange={(e) => setBulkCfg((p) => ({ ...p, rawTableText: e.target.value }))}
                placeholder="Cột 1 | Cột 2 | Cột 3 | Cột 4 | Nhãn (hoặc copy thẳng từ Excel)"
                className="w-full px-2.5 py-2 rounded-lg border border-[#DCE1DA] text-[11.5px] font-mono leading-relaxed focus:outline-none focus:border-[#0D4F09]"
              />
              <p className="text-[10.5px] text-[#6A736A] mt-1">
                Hỗ trợ copy-paste trực tiếp các cột từ Excel (dấu Tab) hoặc ngăn cách bằng dấu <code>|</code>.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handleBulkZip}
                disabled={bulkBusy || parsedRows.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07] disabled:opacity-50"
              >
                <Archive className="w-4 h-4" />
                {bulkBusy ? `Đang xuất ${bulkStatus}...` : `Xuất trọn bộ ${parsedRows.length} ảnh (.ZIP)`}
              </button>
              <button
                type="button"
                onClick={handleBulkPdf}
                disabled={bulkBusy || parsedRows.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl border border-[#141714] text-[#141714] text-[12px] font-bold hover:bg-[#F5F7F4] disabled:opacity-50"
              >
                <FileText className="w-4 h-4" />
                Tự dàn trang in A4 PDF (nhiều trang, có đường cắt)
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadSingleBulkCard}
                  disabled={parsedRows.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-[#DCE1DA] text-[#283028] text-[11.5px] font-semibold hover:bg-[#F5F7F4] disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải lẻ mẫu này
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsvSample}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-[#DCE1DA] text-[#283028] text-[11.5px] font-semibold hover:bg-[#F5F7F4]"
                >
                  <Table2 className="w-3.5 h-3.5" />
                  Xuất file .CSV
                </button>
              </div>
            </div>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-3 overflow-auto">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={activeRowIdx <= 0}
                onClick={() => setActiveRowIdx((i) => Math.max(0, i - 1))}
                className="p-1.5 rounded-lg bg-white border border-[#DCE1DA] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[12px] font-semibold text-[#283028] font-mono tabular-nums">
                Đang xem mẫu {activeRowIdx + 1} / {Math.max(1, parsedRows.length)}
              </span>
              <button
                type="button"
                disabled={activeRowIdx >= parsedRows.length - 1}
                onClick={() => setActiveRowIdx((i) => Math.min(parsedRows.length - 1, i + 1))}
                className="p-1.5 rounded-lg bg-white border border-[#DCE1DA] disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {bulkPreviewUrl && (
              <img
                src={bulkPreviewUrl}
                alt="Xem trước mẫu dữ liệu hàng loạt"
                className="max-w-[520px] max-h-[520px] w-auto h-auto rounded-xl border border-[#DCE1DA] shadow-sm bg-white"
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TABLE QR 01 -> 50 FACTORY */}
      {subMode === "table-qr" && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[360px_1fr] lg:min-h-0">
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-3.5">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["craft", "Quán Mộc"],
                  ["clean", "Trắng Sạch"],
                  ["dark-gold", "Đen Vàng"],
                ] as Array<[TableQrThemeId, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTblCfg((p) => ({ ...p, theme: id }))}
                  className={`py-2 rounded-lg border text-[12px] font-semibold ${
                    tblCfg.theme === id
                      ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                      : "border-[#E3E6E1] text-[#4C544C]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                  Tên Quán / Nhà hàng
                </label>
                <input
                  type="text"
                  value={tblCfg.brandName}
                  onChange={(e) => setTblCfg((p) => ({ ...p, brandName: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12.5px]"
                />
              </div>
              <input
                type="color"
                value={tblCfg.accentColor}
                onChange={(e) => setTblCfg((p) => ({ ...p, accentColor: e.target.value }))}
                className="w-9 h-9 rounded border border-[#DCE1DA] cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Nhãn gọi</label>
                <input
                  type="text"
                  value={tblCfg.prefix}
                  onChange={(e) => setTblCfg((p) => ({ ...p, prefix: e.target.value }))}
                  placeholder="BÀN"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Từ số</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={tblCfg.startNum}
                  onChange={(e) =>
                    setTblCfg((p) => ({ ...p, startNum: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">Đến số</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={tblCfg.endNum}
                  onChange={(e) =>
                    setTblCfg((p) => ({ ...p, endNum: Math.max(1, Number(e.target.value) || 1) }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                Link Menu/Đặt món (tự thay <code>{"{num}"}</code> theo từng bàn)
              </label>
              <input
                type="text"
                value={tblCfg.baseUrlPattern}
                onChange={(e) => setTblCfg((p) => ({ ...p, baseUrlPattern: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[11.5px] font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                Hướng dẫn trên thẻ bàn
              </label>
              <input
                type="text"
                value={tblCfg.headline}
                onChange={(e) => setTblCfg((p) => ({ ...p, headline: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#3C443C] mb-1">
                Thông tin Wi-Fi chân thẻ (tùy chọn)
              </label>
              <input
                type="text"
                value={tblCfg.wifiLine}
                onChange={(e) => setTblCfg((p) => ({ ...p, wifiLine: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px] font-mono"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-[#ECEFE9]">
              <button
                type="button"
                onClick={handleTablePdf}
                disabled={tblBusy}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0D4F09] text-white text-[12.5px] font-bold hover:bg-[#0a3f07] disabled:opacity-50"
              >
                <FileText className="w-4 h-4" />
                {tblBusy
                  ? `Đang dựng ${tblStatus}...`
                  : `Xuất PDF In A4 (${tableCount} bàn · 4 bàn/tờ)`}
              </button>
              <button
                type="button"
                onClick={handleTableZip}
                disabled={tblBusy}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-xl border border-[#141714] text-[#141714] text-[12px] font-bold hover:bg-[#F5F7F4] disabled:opacity-50"
              >
                <Archive className="w-4 h-4" />
                Tải lẻ {tableCount} ảnh PNG từng bàn (.ZIP)
              </button>
              <button
                type="button"
                onClick={handleDownloadSingleTableCard}
                disabled={tblBusy}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg border border-[#DCE1DA] text-[#283028] text-[11.5px] font-semibold hover:bg-[#F5F7F4] disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                Tải riêng {tblCfg.prefix} {String(previewTableNum).padStart(2, "0")} (PNG)
              </button>
            </div>
          </div>

          <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-3 overflow-auto">
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={previewTableNum <= clampedStart}
                onClick={() => setPreviewTableNum((n) => Math.max(clampedStart, n - 1))}
                className="p-1.5 rounded-lg bg-white border border-[#DCE1DA] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[12px] font-bold text-[#141714] font-mono">
                {tblCfg.prefix} {String(previewTableNum).padStart(2, "0")} (trong {tableCount} bàn)
              </span>
              <button
                type="button"
                disabled={previewTableNum >= clampedEnd}
                onClick={() => setPreviewTableNum((n) => Math.min(clampedEnd, n + 1))}
                className="p-1.5 rounded-lg bg-white border border-[#DCE1DA] disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {tblPreviewUrl && (
              <img
                src={tblPreviewUrl}
                alt="Xem trước Standee QR số bàn"
                className="max-w-[380px] w-full h-auto rounded-xl border border-[#DCE1DA] shadow-sm bg-white"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
