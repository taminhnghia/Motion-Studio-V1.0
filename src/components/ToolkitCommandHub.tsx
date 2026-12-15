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
 * 2. CLEAN STUDIO DIRECTORY HUB (ALL 21 TOOLS GROUPED BY 4 CATEGORIES)
 * ============================================================================ */

interface ToolkitHubDirectoryProps {
  activeTab: ToolkitTabId;
  lang: AppLang;
  onSelectTool: (id: ToolkitTabId) => void;
}

export function ToolkitHubDirectory({
  activeTab,
  lang,
  onSelectTool,
}: ToolkitHubDirectoryProps) {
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
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => onSelectTool(tool.id)}
                        className={`w-full text-left py-2.5 px-2.5 rounded-lg flex items-center justify-between gap-3 transition-colors cursor-pointer group ${
                          isCurrent
                            ? "bg-[#ECF5EB]"
                            : "hover:bg-[#F7F8F5]"
                        }`}
                      >
                        <div className="min-w-0">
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
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#98A298] group-hover:text-[#0D4F09] shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </button>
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
 * 3. GLOBAL ⌘K / CTRL+K QUICK COMMAND PALETTE (JUMP TO ANY OF 25 STUDIOS)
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
                ? "Search tools: VietQR, Tone Curve, ID Photo, LUT, Reel, PDF..."
                : "Tìm nhanh công cụ: VietQR, Ảnh thẻ, Tone Curve, LUT, Video Reel, PDF..."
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
