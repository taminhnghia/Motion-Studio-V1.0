import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, Check, Copy, Download, FileText } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import {
  BRAND_BOOK_PAGES,
  DEFAULT_WORD_HEADER_FOOTER,
  exportBrandSheetPng,
  exportMultiPageBrandBookZip,
  extractBrandPalette,
  renderBrandSheet,
  type BrandSheetConfig,
  type WordHeaderFooterConfig,
  type WordPageNumFormat,
  type WordPageNumPosition,
} from "../lib/brandSheetEngine";

interface BrandSheetStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
  activeBrandName?: string;
}

const PAGE_NUM_POSITIONS: Array<{ id: WordPageNumPosition; label: string }> = [
  { id: "header-left", label: "Header · Trái" },
  { id: "header-center", label: "Header · Giữa" },
  { id: "header-right", label: "Header · Phải" },
  { id: "footer-left", label: "Footer · Trái" },
  { id: "footer-center", label: "Footer · Giữa" },
  { id: "footer-right", label: "Footer · Phải" },
];

const PAGE_NUM_FORMATS: Array<{ id: WordPageNumFormat; label: string }> = [
  { id: "page-of-total", label: "Trang 1 / 4" },
  { id: "slash-total", label: "1 / 4" },
  { id: "page-only", label: "Trang 1" },
  { id: "dash", label: "— 1 —" },
  { id: "padded", label: "01" },
];

export function BrandSheetStudio({ logo, config, activeBrandName }: BrandSheetStudioProps) {
  const [sheet, setSheet] = useState<BrandSheetConfig>(() => ({
    brandName: activeBrandName || "ROAR COFFEE",
    tagline: config.locationBadge || "Hệ thống quy chuẩn nhận diện thương hiệu",
    contactInfo: config.ctaText || "roarcoffee.vn · Hotline 1900 6868",
    editionLabel: "BRAND IDENTITY GUIDELINE · 2026",
    pageIndex: 1,
    wordLayout: { ...DEFAULT_WORD_HEADER_FOOTER },
  }));
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 680, h: 460 });

  useEffect(() => {
    if (activeBrandName) {
      setSheet((s) => ({
        ...s,
        brandName: activeBrandName,
        wordLayout: {
          ...s.wordLayout,
          headerText: `BỘ QUY CHUẨN THƯƠNG HIỆU · ${activeBrandName.toUpperCase()}`,
        },
      }));
    }
  }, [activeBrandName]);

  const swatches = useMemo(() => (logo ? extractBrandPalette(logo) : []), [logo]);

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
    const scale = Math.min(Math.max(120, boxSize.w) / 1920, Math.max(100, boxSize.h) / 1360);
    return {
      width: Math.max(120, Math.floor(1920 * scale)),
      height: Math.max(90, Math.floor(1360 * scale)),
    };
  }, [boxSize]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !logo) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(fitted.width * dpr);
    const th = Math.round(fitted.height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderBrandSheet(ctx, tw, th, logo, sheet);
  }, [logo, sheet, fitted]);

  const updateWord = (patch: Partial<WordHeaderFooterConfig>) => {
    setSheet((s) => ({
      ...s,
      wordLayout: { ...s.wordLayout, ...patch },
    }));
  };

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
    } catch {
      // ignore clipboard restriction
    }
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex((curr) => (curr === hex ? null : curr)), 1600);
  };

  const handleExportCurrent = async () => {
    if (!logo || busy) return;
    setBusy(true);
    try {
      await exportBrandSheetPng(logo, sheet);
      setExportMsg(`Đã tải Trang ${sheet.pageIndex} HD (1920×1360 PNG) kèm Header/Footer chuẩn Word.`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportBookZip = async () => {
    if (!logo || busy) return;
    setBusy(true);
    try {
      await exportMultiPageBrandBookZip(logo, sheet);
      setExportMsg(
        `Đã tải bộ Brand Book ${sheet.wordLayout.totalPages} trang (.ZIP) + tệp In PDF A4 đánh số trang tự động.`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_356px]">
      {/* LIVE MULTI-PAGE BRAND BOOK STAGE */}
      <section className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col lg:h-full lg:min-h-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#ECEEEB] shrink-0">
          <div className="flex items-center gap-1 p-0.5 bg-[#F2F4F1] rounded-lg overflow-x-auto no-scrollbar">
            {BRAND_BOOK_PAGES.slice(0, sheet.wordLayout.totalPages).map((pg) => {
              const active = sheet.pageIndex === pg.index;
              return (
                <button
                  key={pg.index}
                  type="button"
                  onClick={() => setSheet((s) => ({ ...s, pageIndex: pg.index }))}
                  className={`px-2.5 min-h-[28px] text-[11px] font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-white text-[#0D4F09] shadow-xs font-semibold"
                      : "text-[#5A625A] hover:text-[#141714]"
                  }`}
                >
                  {pg.title}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-mono-nums text-[#5E665E]">1920 × 1360 · A4 Ngang</span>
        </div>

        <div
          ref={stageBoxRef}
          className="w-full h-[35dvh] min-h-[210px] max-h-[320px] lg:h-auto lg:max-h-none lg:flex-1 lg:min-h-0 my-2.5 flex items-center justify-center"
        >
          <div
            className="rounded-xl overflow-hidden border border-[#E3E6E1] shadow-sm bg-white"
            style={{ width: `${fitted.width}px`, height: `${fitted.height}px` }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full block"
              aria-label="Xem trước Bảng Nhận Diện Thương Hiệu có Header/Footer và đánh số trang chuẩn Word"
            />
          </div>
        </div>
      </section>

      {/* RIGHT INSPECTOR: Word Header/Footer & Page Numbering + Palette + Brand Info */}
      <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          {/* WORD-STYLE HEADER / FOOTER & PAGE NUMBERING */}
          <div className="bg-[#F6F9F5] border border-[#D4E5D2] rounded-xl p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D4F09]">
                <FileText className="w-3.5 h-3.5" />
                <span>Header, Footer & Đánh số trang (Chuẩn Word)</span>
              </span>
              <button
                type="button"
                aria-pressed={sheet.wordLayout.showPageNumber}
                onClick={() =>
                  updateWord({ showPageNumber: !sheet.wordLayout.showPageNumber })
                }
                className={`px-2 min-h-[24px] text-[10px] font-semibold rounded-md cursor-pointer ${
                  sheet.wordLayout.showPageNumber
                    ? "bg-[#0D4F09] text-white"
                    : "bg-white border border-[#D7DDD6] text-[#4F574F]"
                }`}
              >
                Số trang: {sheet.wordLayout.showPageNumber ? "Bật" : "Tắt"}
              </button>
            </div>

            {/* 6-slot Visual Word Position Matrix (Header L/C/R & Footer L/C/R) */}
            {sheet.wordLayout.showPageNumber && (
              <>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#141714]">
                    Vị trí đánh số trang (Header / Footer)
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {PAGE_NUM_POSITIONS.map((pos) => {
                      const active = sheet.wordLayout.pageNumberPosition === pos.id;
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() => updateWord({ pageNumberPosition: pos.id })}
                          className={`px-1.5 min-h-[28px] text-[10px] font-medium rounded-md border cursor-pointer ${
                            active
                              ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                              : "border-[#DCE2DA] bg-white text-[#3F473F] hover:border-[#0D4F09]/50"
                          }`}
                        >
                          {pos.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Word Page Number Format */}
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#141714]">Kiểu hiển thị số trang</span>
                  <div className="grid grid-cols-3 gap-1">
                    {PAGE_NUM_FORMATS.map((fmt) => {
                      const active = sheet.wordLayout.pageNumberFormat === fmt.id;
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => updateWord({ pageNumberFormat: fmt.id })}
                          className={`px-1.5 min-h-[26px] text-[10px] font-mono-nums font-medium rounded-md border cursor-pointer ${
                            active
                              ? "border-[#0D4F09] bg-white text-[#0D4F09]"
                              : "border-transparent bg-white/75 text-[#4F574F]"
                          }`}
                        >
                          {fmt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Start At + Total Pages + Different First Page */}
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-medium text-[#4F574F]">Bắt đầu từ trang</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={sheet.wordLayout.startPageNumber}
                      onChange={(e) =>
                        updateWord({
                          startPageNumber: Math.max(1, Math.min(99, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-full px-2 py-1 text-xs font-mono-nums bg-white border border-[#DCE2DA] rounded-md"
                    />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <label className="text-[10px] font-medium text-[#4F574F]">Số trang bộ tài liệu</label>
                    <select
                      value={sheet.wordLayout.totalPages}
                      onChange={(e) => {
                        const nextTotal = Number(e.target.value);
                        setSheet((s) => ({
                          ...s,
                          pageIndex: Math.min(s.pageIndex, nextTotal),
                          wordLayout: { ...s.wordLayout, totalPages: nextTotal },
                        }));
                      }}
                      className="w-full px-2 py-1 text-xs font-mono-nums bg-white border border-[#DCE2DA] rounded-md"
                    >
                      <option value={1}>1 trang</option>
                      <option value={2}>2 trang</option>
                      <option value={3}>3 trang</option>
                      <option value={4}>4 trang (Đầy đủ)</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {/* Header & Footer Text Inputs */}
            <div className="flex flex-col gap-1.5 pt-1 border-t border-[#DCE7DB]">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-semibold text-[#141714]">
                  Nội dung đầu trang (Header)
                </label>
                <button
                  type="button"
                  onClick={() => updateWord({ showHeader: !sheet.wordLayout.showHeader })}
                  className="text-[10px] font-medium text-[#0D4F09] cursor-pointer"
                >
                  {sheet.wordLayout.showHeader ? "Đang hiện" : "Đang ẩn"}
                </button>
              </div>
              {sheet.wordLayout.showHeader && (
                <input
                  type="text"
                  value={sheet.wordLayout.headerText}
                  onChange={(e) => updateWord({ headerText: e.target.value })}
                  placeholder="Tiêu đề Header..."
                  className="w-full px-2 py-1 text-base sm:text-[11px] bg-white border border-[#DCE2DA] rounded-md"
                />
              )}

              <div className="flex items-center justify-between">
                <label className="text-[10px] font-semibold text-[#141714]">
                  Nội dung chân trang (Footer)
                </label>
                <button
                  type="button"
                  onClick={() => updateWord({ showFooter: !sheet.wordLayout.showFooter })}
                  className="text-[10px] font-medium text-[#0D4F09] cursor-pointer"
                >
                  {sheet.wordLayout.showFooter ? "Đang hiện" : "Đang ẩn"}
                </button>
              </div>
              {sheet.wordLayout.showFooter && (
                <input
                  type="text"
                  value={sheet.wordLayout.footerText}
                  onChange={(e) => updateWord({ footerText: e.target.value })}
                  placeholder="Chân trang Footer..."
                  className="w-full px-2 py-1 text-base sm:text-[11px] bg-white border border-[#DCE2DA] rounded-md"
                />
              )}

              <div className="grid grid-cols-2 gap-1 pt-0.5">
                <button
                  type="button"
                  aria-pressed={sheet.wordLayout.differentFirstPage}
                  onClick={() =>
                    updateWord({ differentFirstPage: !sheet.wordLayout.differentFirstPage })
                  }
                  className={`px-2 min-h-[26px] text-[10px] font-medium rounded-md border cursor-pointer ${
                    sheet.wordLayout.differentFirstPage
                      ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                      : "border-[#DCE2DA] bg-white text-[#4F574F]"
                  }`}
                >
                  Ẩn ở Trang 1 (Khác trang đầu)
                </button>
                <button
                  type="button"
                  aria-pressed={sheet.wordLayout.showDividerRule}
                  onClick={() =>
                    updateWord({ showDividerRule: !sheet.wordLayout.showDividerRule })
                  }
                  className={`px-2 min-h-[26px] text-[10px] font-medium rounded-md border cursor-pointer ${
                    sheet.wordLayout.showDividerRule
                      ? "border-[#0D4F09] bg-[#0D4F09]/10 text-[#0D4F09]"
                      : "border-[#DCE2DA] bg-white text-[#4F574F]"
                  }`}
                >
                  Đường kẻ ngăn cách
                </button>
              </div>
            </div>
          </div>

          {/* Extracted Swatches */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">
              Bảng màu trích xuất từ Logo (Bấm chép HEX)
            </span>
            <div className="flex flex-col gap-1">
              {swatches.map((sw) => {
                const isCopied = copiedHex === sw.hex;
                return (
                  <button
                    key={sw.role}
                    type="button"
                    onClick={() => void handleCopyHex(sw.hex)}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[#E6E9E4] hover:border-[#0D4F09] transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-5 h-5 rounded-md border border-black/15 shrink-0"
                        style={{ backgroundColor: sw.hex }}
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#141714] truncate">
                          {sw.role}
                        </div>
                        <div className="text-[10px] font-mono-nums text-[#5E665E]">
                          {sw.hex} · {sw.rgbLabel}
                        </div>
                      </div>
                    </div>
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-[#0D4F09] shrink-0" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#7A837A] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brand Info */}
          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Thông tin thương hiệu</span>
            <input
              type="text"
              value={sheet.brandName}
              onChange={(e) => setSheet((s) => ({ ...s, brandName: e.target.value }))}
              placeholder="Tên thương hiệu"
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <input
              type="text"
              value={sheet.editionLabel}
              onChange={(e) => setSheet((s) => ({ ...s, editionLabel: e.target.value }))}
              placeholder="Nhãn phiên bản"
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <input
              type="text"
              value={sheet.tagline}
              onChange={(e) => setSheet((s) => ({ ...s, tagline: e.target.value }))}
              placeholder="Mô tả ngắn thương hiệu"
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <input
              type="text"
              value={sheet.contactInfo}
              onChange={(e) => setSheet((s) => ({ ...s, contactInfo: e.target.value }))}
              placeholder="Website · Hotline"
              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!logo || busy}
            onClick={() => void handleExportBookZip()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Archive className="w-4 h-4" />
            <span>Tải bộ {sheet.wordLayout.totalPages} trang + Bản in PDF (.ZIP)</span>
          </button>
          <button
            type="button"
            disabled={!logo || busy}
            onClick={() => void handleExportCurrent()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[32px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] disabled:opacity-60 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#0D4F09]" />
            <span>Tải riêng Trang {sheet.pageIndex} (.PNG)</span>
          </button>
          {exportMsg && <p className="text-[11px] text-[#0D4F09]">{exportMsg}</p>}
        </div>
      </aside>
    </div>
  );
}
