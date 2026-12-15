import { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Palette,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  clearToolUsageStats,
  export30DayCalendarCsv,
  get30DayCalendarForIndustry,
  getIndustryKitById,
  INDUSTRY_KITS,
  loadActiveIndustryKitId,
  loadCalendarDoneDays,
  loadTopUsedTools,
  saveActiveIndustryKitId,
  toggleCalendarDoneDay,
  type CalendarGoalId,
  type IndustryKitId,
  type IndustryKitProfile,
  type ToolUsageEntry,
} from "../lib/industryGrowthEngine";
import { getToolkitMeta, type ToolkitTabId } from "../lib/toolkitCatalog";

type SubMode = "calendar-30" | "industry-kits" | "top-usage";

interface IndustryGrowthStudioProps {
  activeBrandName?: string;
  activeHotline?: string;
  onApplyIndustryKit: (kit: IndustryKitProfile) => void;
  onJumpToTool: (toolId: ToolkitTabId) => void;
}

export function IndustryGrowthStudio({
  activeBrandName,
  activeHotline,
  onApplyIndustryKit,
  onJumpToTool,
}: IndustryGrowthStudioProps) {
  const [subMode, setSubMode] = useState<SubMode>("calendar-30");
  const [kitId, setKitId] = useState<IndustryKitId>(() => loadActiveIndustryKitId());
  const [weekFilter, setWeekFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [goalFilter, setGoalFilter] = useState<CalendarGoalId>("all");
  const [doneDays, setDoneDays] = useState<number[]>(() =>
    loadCalendarDoneDays(loadActiveIndustryKitId())
  );
  const [copiedDay, setCopiedDay] = useState<number | null>(null);
  const [appliedKitToast, setAppliedKitToast] = useState<string>("");
  const [usageList, setUsageList] = useState<ToolUsageEntry[]>(() => loadTopUsedTools(10));

  const activeKit = getIndustryKitById(kitId);

  const calendarDays = useMemo(
    () => get30DayCalendarForIndustry(kitId, activeBrandName, activeHotline),
    [kitId, activeBrandName, activeHotline]
  );

  const visibleDays = useMemo(
    () =>
      calendarDays.filter((d) => {
        if (weekFilter !== 0 && d.week !== weekFilter) return false;
        if (goalFilter !== "all" && d.goal !== goalFilter) return false;
        return true;
      }),
    [calendarDays, weekFilter, goalFilter]
  );

  const handleSelectIndustry = (nextId: IndustryKitId) => {
    setKitId(nextId);
    saveActiveIndustryKitId(nextId);
    setDoneDays(loadCalendarDoneDays(nextId));
  };

  const handleApplyKitNow = (kit: IndustryKitProfile) => {
    handleSelectIndustry(kit.id);
    onApplyIndustryKit(kit);
    setAppliedKitToast(`Đã áp dụng gu "${kit.nameVi}" cho toàn bộ xưởng làm việc!`);
    window.setTimeout(() => setAppliedKitToast(""), 3500);
  };

  const handleToggleDay = (day: number) => {
    setDoneDays(toggleCalendarDoneDay(kitId, day));
  };

  const handleCopyCaption = async (day: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDay(day);
      window.setTimeout(() => setCopiedDay(null), 1800);
    } catch {
      // Fallback copy
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopiedDay(day);
      window.setTimeout(() => setCopiedDay(null), 1800);
    }
  };

  const donePercent = Math.round((doneDays.length / 30) * 100);

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight">
            Bộ Mẫu 6 Ngành & Lịch Đăng Bài 30 Ngày (Chống Bí Ý Tưởng)
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Đổi gu thương hiệu theo 6 ngành hot 1 chạm · Lịch bán hàng 30 ngày kèm Caption & nút mở đúng xưởng · Top xưởng dùng nhiều nhất
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFF2ED] rounded-xl">
          {(
            [
              ["calendar-30", "Lịch 30 Ngày", CalendarDays],
              ["industry-kits", "Bộ Mẫu 6 Ngành", Palette],
              ["top-usage", "Top Xưởng Dùng Nhiều", BarChart3],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSubMode(id);
                if (id === "top-usage") setUsageList(loadTopUsedTools(10));
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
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

      {/* Shared 6-Industry Selector Strip */}
      <div className="px-4 py-2.5 border-b border-[#ECEFE9] bg-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {INDUSTRY_KITS.map((k) => {
            const active = k.id === kitId;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => handleSelectIndustry(k.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[12px] font-semibold whitespace-nowrap border transition-colors cursor-pointer ${
                  active
                    ? "border-[#0D4F09] bg-[#ECF5EB] text-[#0D4F09]"
                    : "border-[#E3E6E1] text-[#4F574F] hover:bg-[#F7F8F5]"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: k.primaryHex }}
                />
                {k.nameVi}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleApplyKitNow(activeKit)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D4F09] text-white text-[12px] font-bold hover:bg-[#0a3f07] cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Áp dụng màu & gu ngành này
        </button>
      </div>

      {appliedKitToast && (
        <div className="px-4 py-2 bg-[#ECF5EB] border-b border-[#0D4F09]/20 text-[12px] font-semibold text-[#0D4F09] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {appliedKitToast}
        </div>
      )}

      {/* TAB 1: 30-DAY SALES & SOCIAL CONTENT CALENDAR */}
      {subMode === "calendar-30" && (
        <div className="flex-1 flex flex-col lg:min-h-0">
          {/* Filters & Progress */}
          <div className="px-4 py-3 border-b border-[#ECEFE9] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  [0, "Cả 30 ngày"],
                  [1, "Tuần 1"],
                  [2, "Tuần 2"],
                  [3, "Tuần 3"],
                  [4, "Tuần 4"],
                ] as const
              ).map(([w, label]) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWeekFilter(w)}
                  className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold cursor-pointer ${
                    weekFilter === w
                      ? "bg-[#141714] text-white"
                      : "bg-white border border-[#DCE1DA] text-[#4C544C] hover:bg-[#F2F4F0]"
                  }`}
                >
                  {label}
                </button>
              ))}

              <span className="h-4 w-px bg-[#DCE1DA] mx-1" aria-hidden="true" />

              {(
                [
                  ["all", "Mọi mục tiêu"],
                  ["new-traffic", "Kéo khách mới"],
                  ["upsell", "Tăng đơn"],
                  ["retention", "Giữ khách cũ"],
                  ["flash-sale", "Ngày đôi / Sale"],
                ] as Array<[CalendarGoalId, string]>
              ).map(([g, label]) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGoalFilter(g)}
                  className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold cursor-pointer ${
                    goalFilter === g
                      ? "bg-[#0D4F09] text-white"
                      : "bg-white border border-[#DCE1DA] text-[#4C544C] hover:bg-[#F2F4F0]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-24 h-2 bg-[#E3E6E1] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0D4F09] transition-all"
                    style={{ width: `${donePercent}%` }}
                  />
                </div>
                <span className="text-[11.5px] font-mono font-bold text-[#141714] tabular-nums">
                  {doneDays.length}/30 ngày
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  export30DayCalendarCsv(
                    calendarDays,
                    activeBrandName || activeKit.brandSample,
                    activeKit.nameVi
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#141714] text-[#141714] text-[11.5px] font-bold hover:bg-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Xuất Excel (.CSV)
              </button>
            </div>
          </div>

          {/* 30-Day Grid */}
          <div className="flex-1 p-4 overflow-y-auto studio-scroll bg-[#F4F6F3]">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {visibleDays.map((item) => {
                const isDone = doneDays.includes(item.day);
                const isCopied = copiedDay === item.day;
                return (
                  <article
                    key={item.day}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors ${
                      isDone
                        ? "bg-[#F5FAF4] border-[#0D4F09]/35"
                        : "bg-white border-[#DCE1DA]"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-2 py-0.5 rounded-md bg-[#141714] text-white text-[11px] font-mono font-bold shrink-0">
                            Ngày {String(item.day).padStart(2, "0")}
                          </span>
                          <span className="text-[11px] font-semibold text-[#586058] truncate">
                            {item.dayTag} · {item.postTime}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleDay(item.day)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer shrink-0 ${
                            isDone
                              ? "bg-[#0D4F09] text-white"
                              : "bg-[#F2F4F0] text-[#586058] hover:text-[#141714]"
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          {isDone ? "Đã đăng" : "Đánh dấu"}
                        </button>
                      </div>

                      <div>
                        <div className="text-[11px] font-bold text-[#0D4F09]">
                          {item.goalLabel}
                        </div>
                        <h3 className="text-[13.5px] font-bold text-[#141714] leading-snug mt-0.5">
                          {item.title}
                        </h3>
                        <p className="text-[11.5px] text-[#5E665E] mt-1 leading-relaxed">
                          {item.visualBrief}
                        </p>
                      </div>

                      <div className="p-2.5 rounded-xl bg-[#FAFBF9] border border-[#ECEFE9] text-[11.5px] text-[#283028] whitespace-pre-line leading-relaxed">
                        {item.caption}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyCaption(item.day, item.caption)}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-[#DCE1DA] text-[11.5px] font-semibold text-[#141714] hover:bg-[#F5F7F4] cursor-pointer"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#0D4F09]" />
                            Đã chép
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Chép Caption
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onJumpToTool(item.toolId)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0D4F09] text-white text-[11.5px] font-bold hover:bg-[#0a3f07] cursor-pointer"
                      >
                        Mở {item.toolLabel}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 6 HOT-INDUSTRY BRAND KITS */}
      {subMode === "industry-kits" && (
        <div className="flex-1 p-5 overflow-y-auto studio-scroll bg-[#F4F6F3]">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {INDUSTRY_KITS.map((kit) => {
              const isSelected = kit.id === kitId;
              return (
                <div
                  key={kit.id}
                  className={`rounded-2xl border overflow-hidden flex flex-col justify-between bg-white ${
                    isSelected
                      ? "border-[#0D4F09] ring-2 ring-[#0D4F09]/20"
                      : "border-[#DCE1DA]"
                  }`}
                >
                  {/* Visual Swatch Preview */}
                  <div
                    className="p-4 border-b border-[#ECEFE9]"
                    style={{ backgroundColor: kit.surfaceHex }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-2 py-0.5 rounded text-[10.5px] font-bold text-white"
                        style={{ backgroundColor: kit.primaryHex }}
                      >
                        {kit.vibeVi}
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ backgroundColor: kit.primaryHex }}
                          title="Màu chủ đạo"
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-black/10"
                          style={{ backgroundColor: kit.secondaryHex }}
                          title="Màu nhấn"
                        />
                      </div>
                    </div>

                    <div
                      className="text-[16px] font-extrabold tracking-tight mt-2.5"
                      style={{ color: kit.primaryHex }}
                    >
                      {kit.nameVi}
                    </div>
                    <p className="text-[11.5px] text-[#4C544C] mt-0.5">{kit.taglineSample}</p>
                    <div className="mt-2.5 p-2 rounded-lg bg-white/85 border border-black/5 text-[11px] font-semibold text-[#1E251E]">
                      Ưu đãi mẫu: {kit.headlineSample}
                    </div>
                  </div>

                  {/* Recommended 6 Tools */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-[#586058]">
                        6 xưởng chủ lực cho ngành này:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {kit.recommendedTools.map((tid) => {
                          const meta = getToolkitMeta(tid);
                          return (
                            <button
                              key={tid}
                              type="button"
                              onClick={() => onJumpToTool(tid)}
                              className="px-2 py-1 rounded-md bg-[#F4F6F3] hover:bg-[#ECF5EB] hover:text-[#0D4F09] text-[11px] font-semibold text-[#283028] transition-colors cursor-pointer"
                            >
                              {meta.labelVi}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleApplyKitNow(kit)}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-[12px] font-bold text-white transition-opacity hover:opacity-95 cursor-pointer"
                      style={{ backgroundColor: kit.primaryHex }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {isSelected
                        ? "Đang chọn · Áp dụng lại gu ngành này"
                        : "Áp dụng 1 chạm bộ màu & mẫu này"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: REAL SHOP TOOL USAGE INSIGHTS (TOP MOST-USED STUDIOS) */}
      {subMode === "top-usage" && (
        <div className="flex-1 p-5 overflow-y-auto studio-scroll bg-[#F4F6F3]">
          <div className="max-w-3xl mx-auto bg-white border border-[#DCE1DA] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ECEFE9]">
              <div>
                <h3 className="text-[15px] font-bold text-[#141714]">
                  Top Xưởng Quán Bạn Dùng Nhiều Nhất (Đo thực tế trên thiết bị)
                </h3>
                <p className="text-[12px] text-[#5F675F] mt-0.5">
                  Tự động ghi nhận các xưởng bạn và nhân viên hay mở nhất để truy cập nhanh trong 1 chạm và tối ưu quy trình bán hàng.
                </p>
              </div>
              {usageList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearToolUsageStats();
                    setUsageList([]);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE1DA] text-[11.5px] font-semibold text-[#586058] hover:text-[#141714] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Đặt lại thống kê
                </button>
              )}
            </div>

            {usageList.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-[13px] font-semibold text-[#3C443C]">
                  Chưa có lịch sử sử dụng xưởng trên thiết bị này.
                </p>
                <p className="text-[12px] text-[#6A736A]">
                  Mỗi khi bạn mở một xưởng bất kỳ trong 34 công cụ, hệ thống sẽ tự xếp hạng Top xưởng dùng nhiều nhất ngay tại đây.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {activeKit.recommendedTools.slice(0, 4).map((tid) => {
                    const meta = getToolkitMeta(tid);
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => onJumpToTool(tid)}
                        className="px-3 py-2 rounded-xl bg-[#0D4F09] text-white text-[12px] font-bold hover:bg-[#0a3f07] cursor-pointer"
                      >
                        Thử mở: {meta.labelVi}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#ECEFE9]">
                {usageList.map((entry, index) => {
                  const meta = getToolkitMeta(entry.id);
                  const maxCount = Math.max(1, usageList[0]?.count ?? 1);
                  const pct = Math.max(12, Math.round((entry.count / maxCount) * 100));
                  return (
                    <div
                      key={entry.id}
                      className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="w-7 h-7 rounded-lg bg-[#ECF5EB] text-[#0D4F09] font-mono font-bold text-[12px] flex items-center justify-center shrink-0">
                          #{index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-bold text-[#141714] truncate">
                            {meta.labelVi}
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            <div className="h-1.5 flex-1 max-w-[200px] bg-[#ECEFE9] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#0D4F09]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-mono font-bold text-[#586058] tabular-nums">
                              {entry.count} lần mở
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJumpToTool(entry.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141714] text-white text-[12px] font-semibold hover:bg-[#2a2f2a] cursor-pointer shrink-0"
                      >
                        Mở ngay
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
