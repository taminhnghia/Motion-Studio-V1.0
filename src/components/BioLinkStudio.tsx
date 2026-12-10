import { useEffect, useMemo, useState } from "react";
import { Archive, Code2, ExternalLink, Plus, QrCode, Trash2 } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import {
  BIO_THEMES,
  DEFAULT_BIO_CONFIG,
  exportBioHtmlFile,
  exportBioPackZip,
  renderBioQrCardBlob,
  renderLogoToDataUrl,
  type BioLinkConfig,
} from "../lib/bioLinkEngine";
import { getOrCreateQrCanvas } from "../lib/qrCanvas";

interface BioLinkStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
  activeBrandName?: string;
  activeTagline?: string;
}

export function BioLinkStudio({
  logo,
  config,
  activeBrandName,
  activeTagline,
}: BioLinkStudioProps) {
  const [bioCfg, setBioCfg] = useState<BioLinkConfig>(() => ({
    ...DEFAULT_BIO_CONFIG,
    brandName: activeBrandName || DEFAULT_BIO_CONFIG.brandName,
    bio: activeTagline || DEFAULT_BIO_CONFIG.bio,
    address: config.locationBadge || DEFAULT_BIO_CONFIG.address,
    hotline: config.ctaText || DEFAULT_BIO_CONFIG.hotline,
    pageUrl: config.qrUrl || DEFAULT_BIO_CONFIG.pageUrl,
  }));
  const [editorTab, setEditorTab] = useState<"info" | "links" | "menu">("info");
  const [phoneTab, setPhoneTab] = useState<"links" | "menu">("links");
  const [qrTick, setQrTick] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!activeBrandName) return;
    setBioCfg((prev) => ({
      ...prev,
      brandName: activeBrandName,
      ...(activeTagline ? { bio: activeTagline } : {}),
    }));
  }, [activeBrandName, activeTagline]);

  const activeTheme = useMemo(
    () => BIO_THEMES.find((t) => t.id === bioCfg.theme) ?? BIO_THEMES[0],
    [bioCfg.theme]
  );

  const logoPreviewUrl = useMemo(
    () => renderLogoToDataUrl(logo, activeTheme.isDark),
    [logo, activeTheme.isDark]
  );

  const qrDataUrl = useMemo(() => {
    const url = bioCfg.pageUrl.trim() || "https://roarcoffee.vn";
    const c = getOrCreateQrCanvas(url, "#141714", "#FFFFFF", () => setQrTick((n) => n + 1));
    return c && c.width > 0 ? c.toDataURL("image/png") : "";
  }, [bioCfg.pageUrl, qrTick]);

  const update = (patch: Partial<BioLinkConfig>) =>
    setBioCfg((prev) => ({ ...prev, ...patch }));

  const handleAddLink = () => {
    update({
      links: [
        ...bioCfg.links,
        {
          id: `l_${Date.now().toString(36)}`,
          label: "Liên kết mới",
          subtitle: "Mô tả ngắn",
          url: "https://roarcoffee.vn",
        },
      ],
    });
  };

  const handleAddMenu = () => {
    update({
      menuItems: [
        ...bioCfg.menuItems,
        {
          id: `m_${Date.now().toString(36)}`,
          name: "Món đặc biệt mới",
          price: "55.000đ",
          tag: "Mới",
        },
      ],
    });
  };

  const handleDownloadQrPng = async () => {
    const blob = await renderBioQrCardBlob(bioCfg, logo);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "roar-qr-menu-dat-ban.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setNotice("Đã tải ảnh bảng mã QR đặt bàn (1000×1000 PNG).");
  };

  return (
    <section className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[356px_minmax(0,1fr)] gap-3">
      {/* Left Editor Panel */}
      <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-3.5 sm:p-4 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="pb-2 border-b border-[#ECEEEB] shrink-0">
          <h2 className="text-sm font-semibold text-[#141714]">
            Trang Bio-Link & QR Menu 1 chạm
          </h2>
          <p className="text-[11px] text-[#5E665E]">
            Tạo mini-website di động kèm thực đơn nổi bật & bảng QR đặt bàn miễn phí
          </p>
        </div>

        {/* Sub-tabs */}
        <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#F2F4F1] rounded-lg shrink-0">
          {(
            [
              { id: "info", label: "Thông tin" },
              { id: "links", label: `Nút (${bioCfg.links.length})` },
              { id: "menu", label: `Menu (${bioCfg.menuItems.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setEditorTab(t.id)}
              className={`min-h-[30px] text-[11px] font-semibold rounded-md cursor-pointer ${
                editorTab === t.id
                  ? "bg-white text-[#0D4F09] shadow-xs"
                  : "text-[#5A625A] hover:text-[#141714]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 flex flex-col gap-3">
          {editorTab === "info" && (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#141714]">Giao diện trang</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {BIO_THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => update({ theme: th.id })}
                      className={`flex items-center gap-2 px-2.5 min-h-[32px] rounded-lg border text-[11px] font-medium cursor-pointer ${
                        bioCfg.theme === th.id
                          ? "border-[#0D4F09] bg-[#0D4F09]/8 text-[#0D4F09]"
                          : "border-[#E3E6E1] text-[#3F473F]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: th.swatch }}
                      />
                      <span className="truncate">{th.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-[#ECEEEB]">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">Tên thương hiệu</label>
                  <input
                    type="text"
                    value={bioCfg.brandName}
                    onChange={(e) => update({ brandName: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">Giới thiệu ngắn (Bio)</label>
                  <textarea
                    rows={2}
                    value={bioCfg.bio}
                    onChange={(e) => update({ bio: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09] resize-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-medium text-[#141714]">Giờ mở cửa</label>
                    <input
                      type="text"
                      value={bioCfg.hours}
                      onChange={(e) => update({ hours: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-medium text-[#141714]">Hotline</label>
                    <input
                      type="text"
                      value={bioCfg.hotline}
                      onChange={(e) => update({ hotline: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">Địa chỉ quán</label>
                  <input
                    type="text"
                    value={bioCfg.address}
                    onChange={(e) => update({ address: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    Đường dẫn trang (tạo mã QR đặt bàn)
                  </label>
                  <input
                    type="url"
                    value={bioCfg.pageUrl}
                    onChange={(e) => update({ pageUrl: e.target.value })}
                    placeholder="https://roarcoffee.vn"
                    className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
              </div>
            </>
          )}

          {editorTab === "links" && (
            <div className="flex flex-col gap-2">
              {bioCfg.links.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-[#F8F9F7] border border-[#E7EAE5] flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-nums font-semibold text-[#5E665E]">
                      NÚT #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        update({ links: bioCfg.links.filter((l) => l.id !== item.id) })
                      }
                      className="text-[#5E665E] hover:text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      update({
                        links: bioCfg.links.map((l) =>
                          l.id === item.id ? { ...l, label: e.target.value } : l
                        ),
                      })
                    }
                    placeholder="Tên nút (VD: Đặt qua Zalo)"
                    className="w-full px-2 py-1 text-xs bg-white border border-[#DFE3DE] rounded-md"
                  />
                  <input
                    type="text"
                    value={item.subtitle}
                    onChange={(e) =>
                      update({
                        links: bioCfg.links.map((l) =>
                          l.id === item.id ? { ...l, subtitle: e.target.value } : l
                        ),
                      })
                    }
                    placeholder="Mô tả phụ"
                    className="w-full px-2 py-1 text-xs bg-white border border-[#DFE3DE] rounded-md"
                  />
                  <input
                    type="url"
                    value={item.url}
                    onChange={(e) =>
                      update({
                        links: bioCfg.links.map((l) =>
                          l.id === item.id ? { ...l, url: e.target.value } : l
                        ),
                      })
                    }
                    placeholder="https://..."
                    className="w-full px-2 py-1 text-xs font-mono bg-white border border-[#DFE3DE] rounded-md"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddLink}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-dashed border-[#0D4F09]/40 text-xs font-semibold text-[#0D4F09] hover:bg-[#F1F7F0] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm nút liên kết mới</span>
              </button>
            </div>
          )}

          {editorTab === "menu" && (
            <div className="flex flex-col gap-2">
              {bioCfg.menuItems.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 rounded-xl bg-[#F8F9F7] border border-[#E7EAE5] flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) =>
                        update({
                          menuItems: bioCfg.menuItems.map((x) =>
                            x.id === m.id ? { ...x, name: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Tên món"
                      className="flex-1 px-2 py-1 text-xs bg-white border border-[#DFE3DE] rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        update({
                          menuItems: bioCfg.menuItems.filter((x) => x.id !== m.id),
                        })
                      }
                      className="text-[#5E665E] hover:text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={m.price}
                      onChange={(e) =>
                        update({
                          menuItems: bioCfg.menuItems.map((x) =>
                            x.id === m.id ? { ...x, price: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Giá (VD: 55.000đ)"
                      className="w-full px-2 py-1 text-xs bg-white border border-[#DFE3DE] rounded-md"
                    />
                    <input
                      type="text"
                      value={m.tag}
                      onChange={(e) =>
                        update({
                          menuItems: bioCfg.menuItems.map((x) =>
                            x.id === m.id ? { ...x, tag: e.target.value } : x
                          ),
                        })
                      }
                      placeholder="Nhãn (Best Seller)"
                      className="w-full px-2 py-1 text-xs bg-white border border-[#DFE3DE] rounded-md"
                    />
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={handleAddMenu}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-dashed border-[#0D4F09]/40 text-xs font-semibold text-[#0D4F09] hover:bg-[#F1F7F0] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm món vào thực đơn</span>
              </button>
            </div>
          )}
        </div>

        {/* Export Actions */}
        <div className="pt-2.5 border-t border-[#ECEEEB] flex flex-col gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              void exportBioPackZip(bioCfg, logo);
              setNotice("Đã tải trọn bộ Web Bio-Link (index.html) + Ảnh QR đặt bàn (.ZIP).");
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-xl cursor-pointer"
          >
            <Archive className="w-4 h-4" />
            <span>Tải trọn bộ Web Bio + QR bàn (.ZIP)</span>
          </button>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                exportBioHtmlFile(bioCfg, logo);
                setNotice("Đã tải trang Web độc lập bio-link-menu.html.");
              }}
              className="inline-flex items-center justify-center gap-1 px-2 min-h-[32px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] rounded-lg cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-[#0D4F09]" />
              <span>Tải file HTML</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadQrPng()}
              className="inline-flex items-center justify-center gap-1 px-2 min-h-[32px] text-[11px] font-medium text-[#141714] bg-[#F5F7F4] hover:bg-[#EAF0E8] border border-[#E3E6E1] rounded-lg cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0D4F09]" />
              <span>Tải QR bàn PNG</span>
            </button>
          </div>
          {notice && <p className="text-[11px] text-[#0D4F09]">{notice}</p>}
        </div>
      </aside>

      {/* Right Stage: Interactive Mobile Bio-Link Preview + QR Table Card */}
      <div className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3 lg:h-full lg:min-h-0">
        <div className="flex items-center justify-between pb-2 border-b border-[#ECEEEB] shrink-0">
          <span className="text-xs font-semibold text-[#141714]">
            Xem trước trực tiếp trên điện thoại & Mã QR đặt bàn
          </span>
          <span className="text-[11px] text-[#5E665E]">100% tương thích Mobile · Không cần hosting trả phí</span>
        </div>

        <div className="flex-1 lg:min-h-0 overflow-y-auto bg-[#F4F5F2] border border-[#E7EAE5] rounded-xl p-4">
          <div className="min-h-full flex flex-col xl:flex-row items-center xl:items-start justify-center gap-6">
            {/* Interactive Mobile Phone Frame */}
            <div className="w-[320px] shrink-0 rounded-[34px] p-2.5 bg-[#141714] shadow-xl border border-black/20">
              <div className="w-16 h-1.5 rounded-full bg-white/15 mx-auto mb-2" />
              <div
                className="rounded-[24px] p-4 max-h-[520px] overflow-y-auto flex flex-col gap-3.5"
                style={{
                  backgroundColor: activeTheme.bg,
                  color: activeTheme.ink,
                }}
              >
                {/* Brand Hero */}
                <div className="flex flex-col items-center text-center gap-2">
                  {logoPreviewUrl && (
                    <div
                      className="w-16 h-16 rounded-2xl p-2 flex items-center justify-center shadow-sm"
                      style={{
                        backgroundColor: activeTheme.surface,
                        border: `1px solid ${activeTheme.border}`,
                      }}
                    >
                      <img
                        src={logoPreviewUrl}
                        alt={bioCfg.brandName}
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                  )}
                  <div className="font-display font-bold text-base leading-tight">
                    {bioCfg.brandName}
                  </div>
                  {bioCfg.bio && (
                    <p className="text-[11px] leading-relaxed" style={{ color: activeTheme.muted }}>
                      {bioCfg.bio}
                    </p>
                  )}
                  <div className="flex flex-wrap justify-center gap-1.5 text-[10px]">
                    {bioCfg.hours && (
                      <span
                        className="px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: activeTheme.surface,
                          border: `1px solid ${activeTheme.border}`,
                          color: activeTheme.muted,
                        }}
                      >
                        {bioCfg.hours}
                      </span>
                    )}
                    {bioCfg.hotline && (
                      <span
                        className="px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor: activeTheme.surface,
                          border: `1px solid ${activeTheme.border}`,
                          color: activeTheme.muted,
                        }}
                      >
                        {bioCfg.hotline}
                      </span>
                    )}
                  </div>
                </div>

                {/* Interactive Switch inside phone */}
                <div
                  className="grid grid-cols-2 gap-1 p-1 rounded-xl"
                  style={{
                    backgroundColor: activeTheme.surface,
                    border: `1px solid ${activeTheme.border}`,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setPhoneTab("links")}
                    className="py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                    style={
                      phoneTab === "links"
                        ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
                        : { color: activeTheme.muted }
                    }
                  >
                    Liên kết nhanh
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhoneTab("menu")}
                    className="py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
                    style={
                      phoneTab === "menu"
                        ? { backgroundColor: activeTheme.accent, color: activeTheme.accentText }
                        : { color: activeTheme.muted }
                    }
                  >
                    Thực đơn nổi bật
                  </button>
                </div>

                {phoneTab === "links" ? (
                  <div className="flex flex-col gap-2">
                    {bioCfg.links.map((l) => (
                      <a
                        key={l.id}
                        href={l.url.startsWith("http") ? l.url : `https://${l.url}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl transition-transform hover:-translate-y-0.5"
                        style={
                          l.highlight
                            ? {
                                backgroundColor: activeTheme.accent,
                                color: activeTheme.accentText,
                              }
                            : {
                                backgroundColor: activeTheme.surface,
                                border: `1px solid ${activeTheme.border}`,
                                color: activeTheme.ink,
                              }
                        }
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{l.label}</div>
                          {l.subtitle && (
                            <div className="text-[10px] opacity-80 truncate">{l.subtitle}</div>
                          )}
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <div
                    className="rounded-xl p-3 flex flex-col gap-2.5"
                    style={{
                      backgroundColor: activeTheme.surface,
                      border: `1px solid ${activeTheme.border}`,
                    }}
                  >
                    {bioCfg.menuItems.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 pb-2 last:pb-0 last:border-b-0"
                        style={{ borderBottom: `1px solid ${activeTheme.border}` }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{m.name}</div>
                          {m.tag && (
                            <span
                              className="inline-block mt-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-bold"
                              style={{
                                backgroundColor: activeTheme.accent,
                                color: activeTheme.accentText,
                              }}
                            >
                              {m.tag}
                            </span>
                          )}
                        </div>
                        <span
                          className="text-xs font-bold whitespace-nowrap"
                          style={{ color: activeTheme.accent }}
                        >
                          {m.price}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {bioCfg.address && (
                  <div className="text-center text-[10px] pt-1" style={{ color: activeTheme.muted }}>
                    {bioCfg.address}
                  </div>
                )}
              </div>
            </div>

            {/* Companion QR Table Standee Preview */}
            <div className="w-[240px] shrink-0 rounded-2xl border border-[#DFE3DE] bg-white p-4 flex flex-col items-center gap-3 shadow-xs">
              <span className="text-[11px] font-semibold text-[#141714]">
                Mã QR đặt bàn / quầy thu ngân
              </span>
              {qrDataUrl && (
                <div className="w-44 h-44 rounded-xl border border-[#ECEEEB] p-2 bg-white">
                  <img src={qrDataUrl} alt="QR Bio-Link Menu" className="w-full h-full block" />
                </div>
              )}
              <div className="text-center">
                <div className="text-xs font-bold text-[#0D4F09]">QUÉT XEM MENU & ĐẶT MÓN</div>
                <div className="text-[10px] text-[#5E665E] mt-0.5 break-all font-mono">
                  {bioCfg.pageUrl || "https://roarcoffee.vn"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
