import { useState, type FormEvent } from "react";
import { Bookmark, Shuffle, Trash2 } from "lucide-react";
import type { PresetCategory, PresetId, SavedBrandPreset } from "../types/motion";
import { MOTION_PRESETS, PRESET_CATEGORIES } from "../lib/motionPresets";

interface PresetLibraryProps {
  activePreset: PresetId;
  segmentCount: number | null;
  savedPresets: SavedBrandPreset[];
  onSelectPreset: (preset: PresetId) => void;
  onRandomize: () => void;
  onSaveBrandPreset: (name: string) => void;
  onApplyBrandPreset: (preset: SavedBrandPreset) => void;
  onDeleteBrandPreset: (id: string) => void;
}

export function PresetLibrary({
  activePreset,
  segmentCount,
  savedPresets,
  onSelectPreset,
  onRandomize,
  onSaveBrandPreset,
  onApplyBrandPreset,
  onDeleteBrandPreset,
}: PresetLibraryProps) {
  const [railTab, setRailTab] = useState<"presets" | "saved">("presets");
  const [category, setCategory] = useState<PresetCategory>("all");
  const [kitName, setKitName] = useState("");

  const filtered =
    category === "all"
      ? MOTION_PRESETS
      : MOTION_PRESETS.filter((p) => p.category === category);

  const handleSaveSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSaveBrandPreset(kitName);
    setKitName("");
  };

  return (
    <section
      id="hieu-ung"
      aria-label="Thư viện kịch bản chuyển động và mẫu thương hiệu"
      className="bg-white border border-[#E3E6E1] rounded-2xl p-3 sm:p-3.5 flex flex-col gap-2.5 lg:h-full lg:min-h-0"
    >
      {/* Top Switcher: 14 Motion Presets vs Saved Brand Kits */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div
          className="flex-1 grid grid-cols-2 gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg"
          role="tablist"
          aria-label="Chọn thư viện"
        >
          <button
            type="button"
            role="tab"
            aria-selected={railTab === "presets"}
            onClick={() => setRailTab("presets")}
            className={`px-2 min-h-[34px] lg:min-h-[28px] text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              railTab === "presets"
                ? "bg-white text-[#141714] shadow-xs"
                : "text-[#5A625A] hover:text-[#141714]"
            }`}
          >
            Kịch bản ({MOTION_PRESETS.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={railTab === "saved"}
            onClick={() => setRailTab("saved")}
            className={`px-2 min-h-[34px] lg:min-h-[28px] text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              railTab === "saved"
                ? "bg-white text-[#141714] shadow-xs"
                : "text-[#5A625A] hover:text-[#141714]"
            }`}
          >
            Mẫu lưu ({savedPresets.length})
          </button>
        </div>

        <button
          type="button"
          onClick={onRandomize}
          className="inline-flex items-center justify-center w-9 h-9 lg:w-7 lg:h-7 text-[#0D4F09] bg-[#0D4F09]/8 hover:bg-[#0D4F09]/14 rounded-lg transition-colors shrink-0 cursor-pointer"
          title="Phối ngẫu nhiên kịch bản và hiệu ứng"
          aria-label="Phối ngẫu nhiên kịch bản và hiệu ứng"
        >
          <Shuffle className="w-3.5 h-3.5" />
        </button>
      </div>

      {railTab === "presets" ? (
        <>
          {/* Category Filter + Layer count */}
          <div className="flex flex-col gap-1.5 shrink-0">
            <div
              className="grid grid-cols-4 gap-0.5 p-0.5 bg-[#F2F4F1] rounded-lg"
              role="tablist"
              aria-label="Lọc kịch bản"
            >
              {PRESET_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategory(cat.id)}
                    className={`px-1.5 min-h-[34px] lg:min-h-[26px] text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? "bg-white text-[#141714] shadow-xs"
                        : "text-[#5A625A] hover:text-[#141714]"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
            {segmentCount !== null && (
              <div className="flex items-center justify-between text-[11px] text-[#5E665E] px-0.5">
                <span>Tách tự động từ ảnh gốc</span>
                <span className="font-mono-nums">{segmentCount} lớp</span>
              </div>
            )}
          </div>

          {/* Scrollable Preset List */}
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5">
            {filtered.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`text-left rounded-xl p-2.5 border transition-all active:scale-[0.98] cursor-pointer ${
                    active
                      ? "bg-[#F3F8F2] border-[#0D4F09] ring-1 ring-[#0D4F09]"
                      : "bg-white border-[#E7EAE5] hover:border-[#BCC4BA]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-[#141714] truncate">
                      {preset.name}
                    </span>
                    <span className="font-mono-nums text-[10px] text-[#5E665E] shrink-0">
                      {preset.defaultDuration.toFixed(1)}s
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#5A625A] leading-snug line-clamp-2">
                    {preset.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {/* Save Current Setup Form */}
          <form onSubmit={handleSaveSubmit} className="flex flex-col gap-1.5 shrink-0">
            <input
              type="text"
              value={kitName}
              onChange={(e) => setKitName(e.target.value)}
              placeholder="Tên mẫu thương hiệu..."
              className="w-full px-2.5 py-2 text-base sm:text-xs text-[#141714] bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] lg:min-h-[32px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg transition-colors cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>Lưu mẫu hiện tại</span>
            </button>
          </form>

          {/* Saved & Built-in Brand Kits */}
          <div className="flex flex-col gap-2 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5">
            {savedPresets.map((kit) => {
              const presetMeta = MOTION_PRESETS.find((p) => p.id === kit.config.preset);
              return (
                <div
                  key={kit.id}
                  className="rounded-xl border border-[#E7EAE5] hover:border-[#BCC4BA] p-2.5 bg-white flex items-start justify-between gap-2 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onApplyBrandPreset(kit)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-[#141714] truncate">
                      {kit.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#5A625A] truncate">
                      {presetMeta?.name ?? kit.config.preset} · {kit.config.aspectRatio}
                    </div>
                  </button>
                  {!kit.builtIn && (
                    <button
                      type="button"
                      onClick={() => onDeleteBrandPreset(kit.id)}
                      className="inline-flex items-center justify-center w-8 h-8 lg:w-6 lg:h-6 rounded-md text-[#6B736B] hover:text-[#991B1B] hover:bg-[#FEF2F2] transition-colors shrink-0 cursor-pointer"
                      aria-label={`Xóa mẫu ${kit.name}`}
                      title="Xóa mẫu"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
