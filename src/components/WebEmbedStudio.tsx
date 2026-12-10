import { useMemo, useState } from "react";
import { Check, Code2, Copy, Download } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import {
  buildOptimizedLogoDataUri,
  generateEmbedHtmlSnippet,
  type EmbedGeneratorOptions,
  type EmbedTemplateId,
} from "../lib/embedCodeGen";

interface WebEmbedStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
}

const TEMPLATES: Array<{ id: EmbedTemplateId; label: string; desc: string }> = [
  { id: "hero-float-sheen", label: "Logo nổi & Ánh kim", desc: "Dán vào Header / Hero Website" },
  { id: "spin-3d-card", label: "Logo xoay 3D CSS", desc: "Chuyển động không gian 3D siêu nhẹ" },
  { id: "preloader-splash", label: "Màn hình chờ (Preloader)", desc: "Hiệu ứng mở đầu khi tải trang web" },
  { id: "floating-badge", label: "Huy hiệu nổi góc trang", desc: "Nút thương hiệu ghim góc dưới phải" },
  { id: "email-signature", label: "Chữ ký Email HTML", desc: "Dán trực tiếp vào Gmail / Outlook" },
];

export function WebEmbedStudio({ logo, config }: WebEmbedStudioProps) {
  const domHex = useMemo(() => {
    if (!logo) return "#0D4F09";
    const [r, g, b] = logo.dominantRgb;
    return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  }, [logo]);

  const [opts, setOpts] = useState<EmbedGeneratorOptions>({
    template: "hero-float-sheen",
    brandName: "ROAR COFFEE",
    tagline: config.locationBadge || "Cà phê rang xay thủ công · TP.HCM",
    contactLine: config.ctaText || "Hotline: 1900 6868 · Mở cửa 07:00 – 22:00",
    websiteUrl: config.qrUrl || "https://roarcoffee.vn",
    accentHex: domHex,
    bgHex: "#FFFFFF",
    logoWidthPx: 140,
    speedSec: 3.0,
  });

  const [copied, setCopied] = useState(false);

  const logoDataUri = useMemo(() => {
    if (!logo) return "";
    return buildOptimizedLogoDataUri(logo, 260);
  }, [logo]);

  const snippet = useMemo(() => {
    if (!logoDataUri) return "";
    return generateEmbedHtmlSnippet(logoDataUri, opts);
  }, [logoDataUri, opts]);

  const previewDoc = useMemo(() => {
    // Keep preloader looping cleanly inside the live preview sandbox
    const previewHtml =
      opts.template === "preloader-splash"
        ? snippet.replace(/animation:\s*brandSplashOut[^;]+;/, "")
        : snippet;
    return `<!doctype html><html><head><meta charset="utf-8"><style>
      html,body{margin:0;padding:16px;height:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:center;background:#F2F4F1;font-family:system-ui,sans-serif;}
    </style></head><body>${previewHtml}</body></html>`;
  }, [snippet, opts.template]);

  const handleCopy = async () => {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement("textarea");
      ta.value = snippet;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadHtml = () => {
    if (!snippet) return;
    const fullHtml = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${opts.brandName} — Mã nhúng Website</title>
</head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F7F7F4;">
${snippet}
</body>
</html>`;
    const blob = new Blob([fullHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `roar-nhung-${opts.template}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div className="flex-1 lg:min-h-0 flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* LIVE SANDBOX PREVIEW + GENERATED CODE */}
      <section className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-2.5 lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ECEEEB] shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#4F574F]">
            <span className="font-semibold text-[#141714]">Xem trước mã nhúng trực tiếp</span>
            <span aria-hidden="true">·</span>
            <span>Thuần HTML/CSS · Không cần máy chủ ảnh</span>
          </div>
          <span className="font-mono-nums text-[11px] text-[#5E665E]">
            {(snippet.length / 1024).toFixed(1)} KB
          </span>
        </div>

        {/* Live Isolated Preview Frame */}
        <div className="h-[220px] lg:flex-1 lg:min-h-[190px] rounded-xl overflow-hidden border border-[#E3E6E1] bg-[#F2F4F1]">
          <iframe
            title="Xem trước mã nhúng HTML/CSS"
            srcDoc={previewDoc}
            sandbox="allow-same-origin"
            className="w-full h-full border-0 block"
          />
        </div>

        {/* Clean Copyable Code Preview */}
        <div className="h-[150px] lg:h-[175px] rounded-xl border border-[#E3E6E1] bg-[#141714] text-[#E6EAE6] p-3 flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between text-[11px] text-[#9BA39B] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-[#4ADE80]" />
              <span>Mã nguồn HTML/CSS sẵn sàng dán</span>
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-white/18 text-white cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3 text-[#4ADE80]" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? "Đã chép" : "Chép nhanh"}</span>
            </button>
          </div>
          <pre className="flex-1 min-h-0 overflow-auto text-[11px] font-mono leading-relaxed text-[#D7E0D7] whitespace-pre-wrap break-all">
            {snippet}
          </pre>
        </div>
      </section>

      {/* RIGHT INSPECTOR */}
      <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[#141714]">Chọn mẫu mã nhúng</span>
            <div className="flex flex-col gap-1">
              {TEMPLATES.map((t) => {
                const active = opts.template === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOpts((o) => ({ ...o, template: t.id }))}
                    className={`px-2.5 py-2 text-left rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? "border-[#0D4F09] bg-[#F3F8F2]"
                        : "border-[#E3E6E1] hover:border-[#BCC4BA]"
                    }`}
                  >
                    <div className="text-[11px] font-semibold text-[#141714]">{t.label}</div>
                    <div className="text-[10px] text-[#5E665E]">{t.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="font-medium text-[#141714]">Chiều rộng Logo</span>
                <span className="font-mono-nums text-[#4F574F]">{opts.logoWidthPx}px</span>
              </div>
              <input
                type="range"
                min={64}
                max={240}
                step={4}
                value={opts.logoWidthPx}
                onChange={(e) =>
                  setOpts((o) => ({ ...o, logoWidthPx: Number(e.target.value) }))
                }
                className="studio-slider w-full"
              />
            </div>

            {opts.template !== "email-signature" && (
              <div className="flex flex-col gap-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-[#141714]">Nhịp chuyển động CSS</span>
                  <span className="font-mono-nums text-[#4F574F]">{opts.speedSec.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min={1.4}
                  max={6.0}
                  step={0.2}
                  value={opts.speedSec}
                  onChange={(e) => setOpts((o) => ({ ...o, speedSec: Number(e.target.value) }))}
                  className="studio-slider w-full"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between px-2 py-1.5 rounded-lg border border-[#E3E6E1] text-[11px]">
                <span>Màu nền</span>
                <input
                  type="color"
                  value={opts.bgHex}
                  onChange={(e) => setOpts((o) => ({ ...o, bgHex: e.target.value }))}
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                />
              </label>
              <label className="flex items-center justify-between px-2 py-1.5 rounded-lg border border-[#E3E6E1] text-[11px]">
                <span>Màu nhấn</span>
                <input
                  type="color"
                  value={opts.accentHex}
                  onChange={(e) => setOpts((o) => ({ ...o, accentHex: e.target.value }))}
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                />
              </label>
            </div>
          </div>

          {(opts.template === "email-signature" || opts.template === "floating-badge") && (
            <div className="pt-2 border-t border-[#ECEEEB] flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#141714]">Thông tin hiển thị</span>
              <input
                type="text"
                value={opts.brandName}
                onChange={(e) => setOpts((o) => ({ ...o, brandName: e.target.value }))}
                placeholder="Tên thương hiệu"
                className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
              {opts.template === "email-signature" && (
                <>
                  <input
                    type="text"
                    value={opts.tagline}
                    onChange={(e) => setOpts((o) => ({ ...o, tagline: e.target.value }))}
                    placeholder="Chức danh / Khẩu hiệu"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                  <input
                    type="text"
                    value={opts.contactLine}
                    onChange={(e) => setOpts((o) => ({ ...o, contactLine: e.target.value }))}
                    placeholder="Hotline · Địa chỉ"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </>
              )}
              <input
                type="url"
                value={opts.websiteUrl}
                onChange={(e) => setOpts((o) => ({ ...o, websiteUrl: e.target.value }))}
                placeholder="https://..."
                className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
              />
            </div>
          )}
        </div>

        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!snippet}
            onClick={() => void handleCopy()}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "Đã sao chép mã HTML/CSS!" : "Sao chép mã HTML/CSS"}</span>
          </button>
          <button
            type="button"
            disabled={!snippet}
            onClick={handleDownloadHtml}
            className="w-full inline-flex items-center justify-center gap-2 px-3 min-h-[34px] text-xs font-medium text-[#141714] bg-[#F2F4F1] hover:bg-[#E7EBE6] disabled:opacity-60 rounded-xl cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải tệp xem thử (.html)</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
