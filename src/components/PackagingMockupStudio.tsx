import { useEffect, useState } from "react";
import { Archive, Box, Download } from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  PACKAGING_SCENES,
  exportAllPackagingMockupsZip,
  renderPackagingMockupCanvas,
  type PackagingMockupConfig,
} from "../lib/packagingMockupEngine";

interface PackagingMockupStudioProps {
  logo: SegmentedLogo | null;
  activeBrandName?: string;
  activeTagline?: string;
}

export function PackagingMockupStudio({
  logo,
  activeBrandName,
  activeTagline,
}: PackagingMockupStudioProps) {
  const [cfg, setCfg] = useState<PackagingMockupConfig>({
    scene: "iced-cup",
    brandName: activeBrandName || "ROAR COFFEE",
    tagline: activeTagline || "SPECIALTY ROASTERY",
    brandColor: "#0D4F09",
    materialTone: "natural",
    logoScale: 1,
    logoOffsetY: 0,
    invertLogoWhite: false,
  });
  const [previewUrl, setPreviewUrl] = useState("");
  const [zipping, setZipping] = useState(false);
  const [zipStatus, setZipStatus] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const c = renderPackagingMockupCanvas(cfg, logo, false);
      setPreviewUrl(c.toDataURL("image/png"));
    }, 30);
    return () => window.clearTimeout(timer);
  }, [cfg, logo]);

  const handleDownloadSingle = () => {
    const c = renderPackagingMockupCanvas(cfg, logo, true);
    c.toBlob((b) => {
      if (b) downloadBlobFile(b, `mockup-${cfg.scene}-1600px.png`);
    }, "image/png");
  };

  const handleDownloadAllZip = async () => {
    if (zipping) return;
    setZipping(true);
    setZipStatus("0 / 6");
    try {
      await exportAllPackagingMockupsZip(cfg, logo, (done, total) => {
        setZipStatus(`${done} / ${total}`);
      });
    } finally {
      setZipping(false);
      setZipStatus("");
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:min-h-0 bg-white border border-[#E3E6E1] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#E3E6E1] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-[#141714] tracking-tight inline-flex items-center gap-2">
            <Box className="w-4 h-4 text-[#0D4F09]" />
            Mockup Bao Bì, Ly Quán & Biển Hiệu 3D
          </h2>
          <p className="text-[12px] text-[#5F675F]">
            Tự động ghép logo lên 6 bối cảnh thật (Ly đá, Túi Kraft, Hộp carton, Tạp dề, Biển LED, Ly sứ) — Xuất trọn bộ 6 ảnh .ZIP
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadAllZip}
          disabled={zipping}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D4F09] text-white text-[12px] font-bold hover:bg-[#0a3f07] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Archive className="w-3.5 h-3.5" />
          {zipping ? `Đang xuất ${zipStatus}...` : "Tải trọn bộ 6 Mockup (.ZIP)"}
        </button>
      </div>

      {/* Main Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[340px_1fr] lg:min-h-0">
        <div className="p-4 border-b lg:border-b-0 lg:border-r border-[#E3E6E1] overflow-y-auto studio-scroll space-y-4">
          <div className="space-y-1.5">
            <span className="text-[11.5px] font-semibold text-[#3C443C]">Chọn bối cảnh Mockup</span>
            <div className="grid grid-cols-1 gap-1.5">
              {PACKAGING_SCENES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setCfg((p) => ({ ...p, scene: sc.id }))}
                  className={`px-3 py-2 rounded-xl border text-left transition-colors ${
                    cfg.scene === sc.id
                      ? "border-[#0D4F09] bg-[#F2F7F1]"
                      : "border-[#E3E6E1] hover:border-[#C5CCC3]"
                  }`}
                >
                  <div
                    className={`text-[12.5px] font-bold ${
                      cfg.scene === sc.id ? "text-[#0D4F09]" : "text-[#141714]"
                    }`}
                  >
                    {sc.label}
                  </div>
                  <div className="text-[11px] text-[#616A61]">{sc.subtitle}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#ECEFE9] space-y-3">
            <div>
              <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1.5">
                Chất liệu / Tông màu bao bì
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ["natural", "Kraft / Mộc"],
                    ["white", "Trắng Sạch"],
                    ["brand", "Màu Quán"],
                    ["dark", "Đen Sang"],
                  ] as const
                ).map(([tone, label]) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => setCfg((p) => ({ ...p, materialTone: tone }))}
                    className={`py-1.5 px-1 rounded-lg border text-[11px] font-semibold ${
                      cfg.materialTone === tone
                        ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                        : "border-[#E3E6E1] text-[#4C544C]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2 items-end">
              <div>
                <label className="block text-[11.5px] font-semibold text-[#3C443C] mb-1">
                  Slogan in kèm dưới logo
                </label>
                <input
                  type="text"
                  value={cfg.tagline}
                  onChange={(e) => setCfg((p) => ({ ...p, tagline: e.target.value }))}
                  placeholder="Để trống nếu chỉ in logo"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#DCE1DA] text-[12px]"
                />
              </div>
              <input
                type="color"
                value={cfg.brandColor}
                onChange={(e) => setCfg((p) => ({ ...p, brandColor: e.target.value }))}
                className="w-9 h-9 rounded border border-[#DCE1DA] cursor-pointer"
                title="Màu thương hiệu"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11.5px]">
                <span className="font-semibold text-[#3C443C]">Kích cỡ logo trên bao bì</span>
                <span className="font-mono tabular-nums font-bold">
                  {Math.round(cfg.logoScale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={140}
                value={Math.round(cfg.logoScale * 100)}
                onChange={(e) => setCfg((p) => ({ ...p, logoScale: Number(e.target.value) / 100 }))}
                className="studio-slider w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11.5px]">
                <span className="font-semibold text-[#3C443C]">Dịch vị trí lên / xuống</span>
                <span className="font-mono tabular-nums">{cfg.logoOffsetY}px</span>
              </div>
              <input
                type="range"
                min={-40}
                max={40}
                value={cfg.logoOffsetY}
                onChange={(e) => setCfg((p) => ({ ...p, logoOffsetY: Number(e.target.value) }))}
                className="studio-slider w-full"
              />
            </div>

            <label className="flex items-center justify-between text-[12px] text-[#283028] cursor-pointer">
              <span>Chuyển logo sang màu trắng (in nền tối)</span>
              <input
                type="checkbox"
                checked={cfg.invertLogoWhite}
                onChange={(e) => setCfg((p) => ({ ...p, invertLogoWhite: e.target.checked }))}
                className="accent-[#0D4F09] w-4 h-4"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={handleDownloadSingle}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#0D4F09] text-[#0D4F09] bg-[#F2F7F1] text-[12.5px] font-bold hover:bg-[#e5f1e4]"
          >
            <Download className="w-4 h-4" />
            Tải riêng ảnh Mockup này (1600×1200)
          </button>
        </div>

        {/* Preview Stage */}
        <div className="p-5 bg-[#F4F6F3] flex flex-col items-center justify-center gap-3 overflow-auto">
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Xem trước Mockup bao bì 3D"
              className="max-w-[740px] w-full h-auto rounded-2xl border border-[#DCE1DA] shadow-sm bg-white"
            />
          )}
          <p className="text-[12px] text-[#586058]">
            Mẹo: Thay logo mới ở thanh công cụ phía trên, toàn bộ 6 bối cảnh Mockup sẽ tự động cập nhật đồng bộ.
          </p>
        </div>
      </div>
    </div>
  );
}
