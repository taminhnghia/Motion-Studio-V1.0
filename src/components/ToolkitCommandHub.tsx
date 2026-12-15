import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Camera,
  ChevronRight,
  Film,
  Grid2x2,
  LayoutGrid,
  MapPin,
  Search,
  Sparkles,
  Store,
  Briefcase,
  X,
} from "lucide-react";
import type { AppLang } from "../lib/i18n";
import {
  TOOLKIT_CATALOG,
  TOOLKIT_CATEGORIES,
  getCategoryLabel,
  getToolDesc,
  getToolLabel,
  getToolkitMeta,
  type ToolkitCategoryId,
  type ToolkitTabId,
} from "../lib/toolkitCatalog";
import {
  INDUSTRY_KITS,
  loadActiveIndustryKitId,
  loadTopUsedTools,
  saveActiveIndustryKitId,
  type IndustryKitId,
  type IndustryKitProfile,
} from "../lib/industryGrowthEngine";

const CATEGORY_ICONS: Record<ToolkitCategoryId, typeof Camera> = {
  "photo-pro": Camera,
  "video-social": Film,
  "commerce-print": Store,
  "brand-web": Briefcase,
};

/* ============================================================================
 * 1. COMPACT 2-TIER GROUPED TOOLKIT BAR (ZERO HORIZONTAL CLUTTER)
 * ============================================================================ */

interface ToolkitCategoryBarProps {
  activeTab: ToolkitTabId;
  showHubGrid: boolean;
  lang: AppLang;
  onSelectTool: (id: ToolkitTabId) => void;
  onToggleHubGrid: () => void;
  onOpenCommandPalette: () => void;
}

export function ToolkitCategoryBar({
  activeTab,
  showHubGrid,
  lang,
  onSelectTool,
  onToggleHubGrid,
  onOpenCommandPalette,
}: ToolkitCategoryBarProps) {
  const activeMeta = getToolkitMeta(activeTab);
  const [selectedCategory, setSelectedCategory] = useState<ToolkitCategoryId>(activeMeta.category);

  useEffect(() => {
    setSelectedCategory(activeMeta.category);
  }, [activeMeta.category]);

  const categoryTools = useMemo(
    () => TOOLKIT_CATALOG.filter((item) => item.category === selectedCategory),
    [selectedCategory]
  );

  return (
    <div className="bg-white border border-[#E3E6E1] rounded-xl px-2.5 py-2 flex flex-col gap-2 shrink-0">
      {/* Row 1: 4 Clean Categories + Hub Grid Toggle + Search Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onToggleHubGrid}
            className={`inline-flex items-center gap-1.5 px-2.5 min-h-[30px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showHubGrid
                ? "bg-[#141714] text-white"
                : "text-[#3A423A] bg-[#F4F5F2] hover:bg-[#E8ECE7]"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            {lang === "en"
              ? `All ${TOOLKIT_CATALOG.length} Tools`
              : `Tất cả (${TOOLKIT_CATALOG.length})`}
          </button>

          <span className="h-4 w-px bg-[#E3E6E1] mx-0.5 shrink-0" aria-hidden="true" />

          {TOOLKIT_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const active = !showHubGrid && selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  if (showHubGrid) onToggleHubGrid();
                  const firstInCat = TOOLKIT_CATALOG.find((t) => t.category === cat.id);
                  if (firstInCat && activeMeta.category !== cat.id) {
                    onSelectTool(firstInCat.id);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 min-h-[30px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#ECF5EB] text-[#0D4F09] ring-1 ring-[#0D4F09]/25"
                    : "text-[#4F574F] hover:text-[#141714] hover:bg-[#F7F8F5]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {getCategoryLabel(cat, lang)}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="inline-flex items-center gap-2 px-2.5 min-h-[30px] text-xs text-[#5E665E] hover:text-[#141714] bg-[#F7F8F5] hover:bg-[#EFF2EE] border border-[#DCE1DA] rounded-lg transition-colors shrink-0 cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 text-[#0D4F09]" />
          <span className="hidden sm:inline">
            {lang === "en" ? "Quick find..." : "Tìm nhanh công cụ..."}
          </span>
          <kbd className="hidden md:inline text-[10px] font-mono text-[#6E766E] px-1 py-0.5 bg-white border border-[#DCE1DA] rounded">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Row 2: Only the 5–6 Tools inside Active Category (Clean, Scannable, Zero Clutter) */}
      {!showHubGrid && (
        <div className="flex items-center gap-1 pt-1.5 border-t border-[#EFEFED] overflow-x-auto no-scrollbar">
          {categoryTools.map((tool) => {
            const active = activeTab === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className={`px-3 min-h-[30px] text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0D4F09] text-white font-semibold"
                    : "text-[#4F574F] hover:text-[#141714] hover:bg-[#F4F5F2]"
                }`}
              >
                {getToolLabel(tool, lang)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. CLEAN STUDIO DIRECTORY HUB (ALL 34 TOOLS GROUPED BY 4 CATEGORIES)
 * ============================================================================ */

interface ToolkitHubDirectoryProps {
  activeTab: ToolkitTabId;
  lang: AppLang;
  onSelectTool: (id: ToolkitTabId) => void;
  onApplyIndustryKit?: (kit: IndustryKitProfile) => void;
}

type IndustryWorkflowId = "all" | "fnb" | "ecom" | "spa-fashion";

const FAVORITES_STORAGE_KEY = "roar_studio_pinned_tools_v1";

const INDUSTRY_WORKFLOWS: Array<{
  id: IndustryWorkflowId;
  labelVi: string;
  labelEn: string;
  tools: ToolkitTabId[];
}> = [
  { id: "all", labelVi: "Tất cả ngành", labelEn: "All Industries", tools: [] },
  {
    id: "fnb",
    labelVi: "Quán Cà Phê · Trà Sữa · F&B",
    labelEn: "Café · Milk Tea · F&B",
    tools: [
      "bulk-excel-tables",
      "live-motion-realspace",
      "audit-heatmap-guard",
      "campaign-autopilot",
      "menu-label-print",
      "packaging-mockup-3d",
      "vietqr",
      "pro-canvas-composer",
    ],
  },
  {
    id: "ecom",
    labelVi: "Shop Shopee · TikTok · Bán sỉ",
    labelEn: "Shopee · TikTok · Wholesale",
    tools: [
      "audit-heatmap-guard",
      "bulk-excel-tables",
      "live-motion-realspace",
      "campaign-autopilot",
      "mall-liquify-ads",
      "live-compare-social",
      "catalog-bill-seal",
      "product-photo",
    ],
  },
  {
    id: "spa-fashion",
    labelVi: "Spa · Nail · Salon · Thời trang",
    labelEn: "Spa · Nail · Fashion",
    tools: [
      "live-motion-realspace",
      "audit-heatmap-guard",
      "bulk-excel-tables",
      "pro-canvas-composer",
      "mall-liquify-ads",
      "social-proof-depth",
      "menu-label-print",
      "reel-maker",
    ],
  },
];

function loadPinnedTools(): ToolkitTabId[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) {
      return [
        "audit-heatmap-guard",
        "bulk-excel-tables",
        "live-motion-realspace",
        "campaign-autopilot",
        "pro-canvas-composer",
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ToolkitTabId[]) : [];
  } catch {
    return ["audit-heatmap-guard", "bulk-excel-tables", "live-motion-realspace"];
  }
}

export function ToolkitHubDirectory({
  activeTab,
  lang,
  onSelectTool,
  onApplyIndustryKit,
}: ToolkitHubDirectoryProps) {
  const [industry, setIndustry] = useState<IndustryWorkflowId>("all");
  const [activeKitId, setActiveKitId] = useState<IndustryKitId>(() => loadActiveIndustryKitId());
  const [kitAppliedNotice, setKitAppliedNotice] = useState("");
  const [pinnedIds, setPinnedIds] = useState<ToolkitTabId[]>(() => loadPinnedTools());
  const topUsed = useMemo(() => loadTopUsedTools(5), []);

  const handleQuickApplyKit = (kit: IndustryKitProfile) => {
    setActiveKitId(kit.id);
    saveActiveIndustryKitId(kit.id);
    onApplyIndustryKit?.(kit);
    setKitAppliedNotice(
      lang === "en" ? `Applied "${kit.nameEn}" kit` : `Đã áp dụng gu "${kit.nameVi}"`
    );
    window.setTimeout(() => setKitAppliedNotice(""), 2400);
  };

  const togglePin = (id: ToolkitTabId) => {
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id].slice(0, 8);
      try {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const activeWorkflow = INDUSTRY_WORKFLOWS.find((w) => w.id === industry) ?? INDUSTRY_WORKFLOWS[0];
  const pinnedTools = useMemo(
    () => pinnedIds.map((id) => TOOLKIT_CATALOG.find((t) => t.id === id)).filter(Boolean),
    [pinnedIds]
  );

  return (
    <div className="flex-1 lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl p-4 sm:p-6 overflow-y-auto studio-scroll">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2 pb-3 border-b border-[#EFEFED]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#141714]">
              {lang === "en"
                ? "Creative & Commercial Toolkit"
                : `Danh mục ${TOOLKIT_CATALOG.length} Công cụ Sáng tạo & Kinh doanh`}
            </h2>
            <p className="text-xs text-[#5E665E] mt-0.5">
              {lang === "en"
                ? "100% browser-native, zero paid API keys, synced automatically with your active brand logo."
                : "Chạy 100% miễn phí trực tiếp trên trình duyệt, không dùng Paid API Key, tự đồng bộ logo hiện tại."}
            </p>
          </div>
          <span className="text-xs text-[#5E665E]">
            {lang === "en"
              ? `4 Suites · ${TOOLKIT_CATALOG.length} Pro Tools`
              : `4 Phân khu · ${TOOLKIT_CATALOG.length} Xưởng chuyên sâu`}
          </span>
        </div>

        {/* Flagship Spotlight: 2 Breakthrough Engines */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => onSelectTool("campaign-autopilot")}
            className="text-left p-4 rounded-2xl bg-[#0D4F09] text-white hover:bg-[#0b4308] transition-colors cursor-pointer flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-white/75">
                {lang === "en" ? "Flagship Autopilot · 1 Form → 8 Assets" : "Vượt trội · Nhập 1 lần ra 8 ấn phẩm"}
              </div>
              <div className="text-[15px] font-bold mt-0.5">
                {lang === "en" ? "1-Click Campaign Autopilot" : "Nhà Máy Chiến Dịch 1 Chạm"}
              </div>
              <div className="text-xs text-white/85 mt-1 leading-relaxed">
                {lang === "en"
                  ? "Generate 1:1, 9:16 Story, 16:9 Cover, QR Voucher, A4 Standee, Live Frame, Cup Sticker & Sales Copy ZIP."
                  : "Tự động xuất đồng bộ 1:1, Story 9:16, Bìa 16:9, Voucher QR, Standee A4, Khung Live, Tem Ly + Caption bán hàng."}
              </div>
            </div>
            <ArrowRight className="w-5 h-5 shrink-0 text-white/90" />
          </button>

          <button
            type="button"
            onClick={() => onSelectTool("pro-canvas-composer")}
            className="text-left p-4 rounded-2xl bg-[#141714] text-white hover:bg-[#222822] transition-colors cursor-pointer flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-white/75">
                {lang === "en" ? "Flagship Studio · Multi-Layer Editor" : "Vượt trội · Thiết kế tự do kiểu Canva"}
              </div>
              <div className="text-[15px] font-bold mt-0.5">
                {lang === "en" ? "Pro Multi-Layer Canvas Editor" : "Thiết Kế Tự Do Pro (Nhiều Lớp)"}
              </div>
              <div className="text-xs text-white/85 mt-1 leading-relaxed">
                {lang === "en"
                  ? "Drag, resize, rotate layers with magnetic center snap, starburst badges, live QR, logo & HD export."
                  : "Kéo thả trực tiếp, phóng to, xoay góc, hút giữa nam châm, tem Sale ngôi sao, mã QR động & xuất ảnh HD."}
              </div>
            </div>
            <ArrowRight className="w-5 h-5 shrink-0 text-white/90" />
          </button>
        </div>

        {/* 3 Breakthrough Exclusive Super Studios */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              {
                id: "audit-heatmap-guard" as ToolkitTabId,
                kickerVi: "Độc quyền · Kiểm định ảnh bán hàng",
                kickerEn: "Exclusive · Commerce QA",
                titleVi: "Khám Ảnh Sàn, Nhiệt & Chống Trộm",
                titleEn: "Photo Doctor, Heatmap & Guard",
                descVi: "Tự chữa ảnh 1 chạm, bản đồ nhiệt Shopee/GrabFood & thủy vân tàng hình.",
                descEn: "1-click photo fix, attention heatmap & invisible copyright watermark.",
              },
              {
                id: "bulk-excel-tables" as ToolkitTabId,
                kickerVi: "Độc quyền · Sản xuất hàng loạt",
                kickerEn: "Exclusive · Bulk Factory",
                titleVi: "Hàng Loạt Excel & QR Bàn 01→50",
                titleEn: "Bulk Excel & Table QR 01→50",
                descVi: "Dán bảng Excel xuất 100 tem/thiệp VIP & tự sinh 60 Standee QR số bàn.",
                descEn: "Paste Excel for 100 tags/invites & serialized Table 01→60 QR standees.",
              },
              {
                id: "live-motion-realspace" as ToolkitTabId,
                kickerVi: "Độc quyền · Không gian & Video 2.5D",
                kickerEn: "Exclusive · Motion & Real-Space",
                titleVi: "Ảnh Động Khói 3D & Ướm Quán 4 Góc",
                titleEn: "Live Steam 3D & 4-Corner Space",
                descVi: "Thổi khói nóng / lấp lánh xuất Video WebM & ướm biển hiệu lên tường quán thật.",
                descEn: "2.5D steam/sparkle WebM video & 4-corner perspective shop sign preview.",
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTool(item.id)}
              className="text-left p-3.5 rounded-2xl bg-[#FAFBF9] border border-[#DCE1DA] hover:border-[#0D4F09] hover:bg-[#ECF5EB]/45 transition-colors cursor-pointer flex items-start justify-between gap-2.5 group"
            >
              <div className="min-w-0">
                <div className="text-[10.5px] font-semibold text-[#0D4F09]">
                  {lang === "en" ? item.kickerEn : item.kickerVi}
                </div>
                <div className="text-[13px] font-bold text-[#141714] group-hover:text-[#0D4F09] mt-0.5">
                  {lang === "en" ? item.titleEn : item.titleVi}
                </div>
                <div className="text-[11.5px] text-[#5E665E] mt-1 leading-relaxed">
                  {lang === "en" ? item.descEn : item.descVi}
                </div>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0 text-[#8A948A] group-hover:text-[#0D4F09] mt-1" />
            </button>
          ))}
        </div>

        {/* Industry Workflow Switcher + Pinned Daily Favorites */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#F2F4F0] rounded-xl overflow-x-auto no-scrollbar">
              {INDUSTRY_WORKFLOWS.map((wf) => (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => setIndustry(wf.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    industry === wf.id
                      ? "bg-white text-[#0D4F09] shadow-xs"
                      : "text-[#586058] hover:text-[#141714]"
                  }`}
                >
                  {lang === "en" ? wf.labelEn : wf.labelVi}
                </button>
              ))}
            </div>
            <span className="text-[11.5px] text-[#6A736A]">
              {lang === "en"
                ? "Click ★ on any tool to pin for quick access"
                : "Bấm ★ để ghim công cụ quán dùng hằng ngày"}
            </span>
          </div>

          {/* 1-Click 6-Industry Brand Kit Switcher + 30-Day Calendar Shortcut */}
          <div className="p-3.5 rounded-2xl bg-[#FAFBF9] border border-[#DCE1DA] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[12px] font-bold text-[#141714]">
                  {lang === "en"
                    ? "6 Hot-Industry Kits (1-Click Style) & 30-Day Content Calendar"
                    : "Bộ Mẫu 6 Ngành Hot (1 Chạm Đổi Gu) & Lịch Đăng Bài 30 Ngày"}
                </div>
                <div className="text-[11px] text-[#5E665E]">
                  {kitAppliedNotice ||
                    (lang === "en"
                      ? "Pick your shop category to switch colors, offers & open your 30-day promo schedule."
                      : "Chọn ngành nghề để đổi nhanh tông màu/mẫu ưu đãi hoặc mở ngay Lịch đăng bài 30 ngày chống bí ý tưởng.")}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectTool("industry-growth-hub")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D4F09] text-white text-[11.5px] font-bold hover:bg-[#0a3f07] cursor-pointer shrink-0"
              >
                {lang === "en" ? "Open 30-Day Plan" : "Mở Lịch 30 Ngày"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {INDUSTRY_KITS.map((kit) => {
                const isSelected = kit.id === activeKitId;
                return (
                  <button
                    key={kit.id}
                    type="button"
                    onClick={() => handleQuickApplyKit(kit)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09]"
                        : "border-[#DCE1DA] bg-white text-[#283028] hover:border-[#0D4F09]"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: kit.primaryHex }}
                    />
                    {lang === "en" ? kit.nameEn : kit.nameVi}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Real Top 5 Most-Used Tools on This Device */}
          {topUsed.length > 0 && (
            <div className="p-3 rounded-xl bg-white border border-[#DCE1DA] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11.5px] font-bold text-[#141714]">
                  {lang === "en"
                    ? "Top Most-Used Tools at Your Shop"
                    : "Top xưởng quán dùng nhiều nhất (Đo thực tế)"}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTool("industry-growth-hub")}
                  className="text-[11px] font-semibold text-[#0D4F09] hover:underline cursor-pointer"
                >
                  {lang === "en" ? "View stats →" : "Xem chi tiết →"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {topUsed.map((entry, idx) => {
                  const meta = getToolkitMeta(entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => onSelectTool(entry.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FAFBF9] border border-[#DCE1DA] hover:border-[#0D4F09] text-xs font-semibold text-[#141714] hover:text-[#0D4F09] transition-colors cursor-pointer"
                    >
                      <span className="font-mono text-[10.5px] text-[#0D4F09] font-bold">
                        #{idx + 1}
                      </span>
                      {getToolLabel(meta, lang)}
                      <span className="text-[10.5px] font-mono text-[#6A736A]">
                        ({entry.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {industry === "all" && pinnedTools.length > 0 && (
            <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E8ECE6] space-y-2">
              <div className="text-[11.5px] font-bold text-[#3A423A]">
                {lang === "en" ? "Pinned Quick-Access Tools" : "Công cụ đã ghim dùng nhanh"}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {pinnedTools.map((tool) =>
                  tool ? (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onSelectTool(tool.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-[#DCE1DA] hover:border-[#0D4F09] text-xs font-semibold text-[#141714] hover:text-[#0D4F09] transition-colors cursor-pointer"
                    >
                      ★ {getToolLabel(tool, lang)}
                    </button>
                  ) : null
                )}
              </div>
            </div>
          )}

          {industry !== "all" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {activeWorkflow.tools.map((tid) => {
                const tool = getToolkitMeta(tid);
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onSelectTool(tid)}
                    className="text-left p-3 rounded-xl border border-[#DCE1DA] bg-[#FAFBF9] hover:border-[#0D4F09] hover:bg-[#ECF5EB]/40 transition-colors cursor-pointer group"
                  >
                    <div className="text-xs font-bold text-[#141714] group-hover:text-[#0D4F09]">
                      {getToolLabel(tool, lang)}
                    </div>
                    <div className="text-[11px] text-[#5E665E] line-clamp-2 mt-1">
                      {getToolDesc(tool, lang)}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Full 4-Category Directory */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TOOLKIT_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.id];
            const items = TOOLKIT_CATALOG.filter((t) => t.category === cat.id);
            return (
              <section key={cat.id} className="space-y-2.5">
                <div className="flex items-center gap-2 pb-1.5 border-b border-[#EFEFED]">
                  <div className="w-7 h-7 rounded-lg bg-[#ECF5EB] text-[#0D4F09] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#141714]">
                      {getCategoryLabel(cat, lang)}
                    </h3>
                    <p className="text-[11px] text-[#5E665E] truncate">
                      {lang === "en" ? cat.descEn : cat.descVi}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[#F1F2EE]">
                  {items.map((tool) => {
                    const isCurrent = activeTab === tool.id;
                    const isPinned = pinnedIds.includes(tool.id);
                    return (
                      <div
                        key={tool.id}
                        className={`py-2 px-2 rounded-lg flex items-center justify-between gap-2 transition-colors group ${
                          isCurrent ? "bg-[#ECF5EB]" : "hover:bg-[#F7F8F5]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTool(tool.id)}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div
                            className={`text-xs font-semibold truncate ${
                              isCurrent ? "text-[#0D4F09]" : "text-[#141714] group-hover:text-[#0D4F09]"
                            }`}
                          >
                            {getToolLabel(tool, lang)}
                          </div>
                          <div className="text-[11px] text-[#5E665E] truncate mt-0.5">
                            {getToolDesc(tool, lang)}
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => togglePin(tool.id)}
                            className={`w-7 h-7 rounded-md flex items-center justify-center text-xs transition-colors cursor-pointer ${
                              isPinned
                                ? "text-[#D98A16] hover:bg-white"
                                : "text-[#B5BEB5] hover:text-[#5E665E] hover:bg-white"
                            }`}
                            title={isPinned ? "Bỏ ghim" : "Ghim công cụ này"}
                          >
                            {isPinned ? "★" : "☆"}
                          </button>
                          <ChevronRight className="w-4 h-4 text-[#98A298] group-hover:text-[#0D4F09] shrink-0" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. GLOBAL ⌘K / CTRL+K QUICK COMMAND PALETTE (JUMP TO ANY OF 33 STUDIOS)
 * ============================================================================ */

export type CommandJumpTarget =
  | { kind: "view"; view: "studio" | "storyboard" | "mockup" | "maps" }
  | { kind: "toolkit"; tab: ToolkitTabId };

interface CommandPaletteModalProps {
  open: boolean;
  lang: AppLang;
  onClose: () => void;
  onSelect: (target: CommandJumpTarget) => void;
}

export function CommandPaletteModal({
  open,
  lang,
  onClose,
  onSelect,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const coreWorkspaces = useMemo(
    () => [
      {
        id: "studio" as const,
        label: lang === "en" ? "Animated Logo Studio" : "Xưởng hoạt ảnh Logo",
        desc:
          lang === "en"
            ? "14 motion presets, beat sync, GIF/WebM/PNG & Brand Pack export"
            : "14 hiệu ứng động, khớp nhịp nhạc, xuất GIF / Video / PNG",
        keywords: "logo dong hoat anh gif video intro motion studio",
        Icon: Sparkles,
      },
      {
        id: "storyboard" as const,
        label: "Storyboard",
        desc:
          lang === "en"
            ? "Sequence multi-scene brand intro storyboards"
            : "Dựng kịch bản nhiều cảnh chuyển tiếp nối liền",
        keywords: "storyboard kich ban video intro",
        Icon: Film,
      },
      {
        id: "mockup" as const,
        label: "Mockup 2D & 3D",
        desc:
          lang === "en"
            ? "Preview logo on cups, bags, t-shirts, signage & 3D interactive models"
            : "Ướm logo lên ly cà phê, túi, áo thun, biển hiệu & mô hình 3D xoay",
        keywords: "mockup 3d ly ca phe tui ao bien hieu",
        Icon: Grid2x2,
      },
      {
        id: "maps" as const,
        label: lang === "en" ? "Store Maps Finder" : "Địa điểm quán (Maps)",
        desc:
          lang === "en"
            ? "Search store locations and sync Maps QR badge"
            : "Tìm địa chỉ quán và đồng bộ huy hiệu bản đồ / QR chỉ đường",
        keywords: "maps ban do dia diem quan google maps",
        Icon: MapPin,
      },
    ],
    [lang]
  );

  const normalized = query.trim().toLowerCase();

  const filteredCore = useMemo(() => {
    if (!normalized) return coreWorkspaces;
    return coreWorkspaces.filter((c) =>
      `${c.label} ${c.desc} ${c.keywords}`.toLowerCase().includes(normalized)
    );
  }, [coreWorkspaces, normalized]);

  const filteredToolkit = useMemo(() => {
    if (!normalized) return TOOLKIT_CATALOG;
    return TOOLKIT_CATALOG.filter((item) => {
      const cat = TOOLKIT_CATEGORIES.find((c) => c.id === item.category);
      const hay = `${item.labelVi} ${item.labelEn} ${item.shortDescVi} ${item.shortDescEn} ${item.keywords} ${cat?.labelVi ?? ""} ${cat?.labelEn ?? ""}`.toLowerCase();
      return hay.includes(normalized);
    });
  }, [normalized]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141714]/45 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] px-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white border border-[#DCE1DA] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[76vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 h-12 border-b border-[#E3E6E1] shrink-0">
          <Search className="w-4 h-4 text-[#0D4F09] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === "en"
                ? "Search 34 tools: 30-Day Plan, 6 Industry Kits, Heatmap, Bulk Excel, Table QR, Steam 3D..."
                : "Tìm nhanh 34 xưởng: Lịch 30 ngày, 6 Ngành, Khám ảnh, Excel, QR Bàn, Khói 3D, VietQR..."
            }
            className="flex-1 text-sm text-[#141714] placeholder:text-[#8A948A] bg-transparent focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#6E766E] hover:text-[#141714] rounded-md cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto studio-scroll p-2 space-y-3">
          {filteredCore.length > 0 && (
            <div className="space-y-0.5">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6E766E]">
                {lang === "en" ? "Main Workspaces" : "Không gian chính"}
              </div>
              {filteredCore.map(({ id, label, desc, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelect({ kind: "view", view: id });
                    onClose();
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#ECF5EB] flex items-center justify-between gap-3 cursor-pointer group transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-[#F4F5F2] group-hover:bg-white text-[#0D4F09] flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#141714] group-hover:text-[#0D4F09] truncate">
                        {label}
                      </div>
                      <div className="text-[11px] text-[#5E665E] truncate">{desc}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#98A298] group-hover:text-[#0D4F09] shrink-0" />
                </button>
              ))}
            </div>
          )}

          {filteredToolkit.length > 0 && (
            <div className="space-y-0.5">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#6E766E]">
                {lang === "en"
                  ? `Toolkit Studios (${TOOLKIT_CATALOG.length})`
                  : `Kho công cụ (${TOOLKIT_CATALOG.length} Xưởng)`}
              </div>
              {filteredToolkit.map((item) => {
                const cat = TOOLKIT_CATEGORIES.find((c) => c.id === item.category);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelect({ kind: "toolkit", tab: item.id });
                      onClose();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#ECF5EB] flex items-center justify-between gap-3 cursor-pointer group transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="font-semibold text-[#141714] group-hover:text-[#0D4F09] truncate">
                          {getToolLabel(item, lang)}
                        </span>
                        {cat && (
                          <span className="text-[11px] text-[#7A837A] shrink-0">
                            · {getCategoryLabel(cat, lang)}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#5E665E] truncate mt-0.5">
                        {getToolDesc(item, lang)}
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[#98A298] group-hover:text-[#0D4F09] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {filteredCore.length === 0 && filteredToolkit.length === 0 && (
            <div className="py-10 text-center text-xs text-[#6E766E]">
              {lang === "en"
                ? `No matching tools for "${query}".`
                : `Không tìm thấy công cụ phù hợp với "${query}".`}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
