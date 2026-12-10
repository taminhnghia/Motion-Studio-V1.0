import { useState } from "react";
import type { User } from "firebase/auth";
import {
  Briefcase,
  Check,
  Cloud,
  FolderKanban,
  Globe,
  LogIn,
  LogOut,
  Plus,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import type { AgencyProfileSettings, BrandWorkspaceProfile } from "../lib/brandCloudStore";
import type { AppLang } from "../lib/i18n";
import { PWAInstallButton } from "./PWAInstallButton";

interface WorkspaceModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  authBusy: boolean;
  authError: string | null;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  brands: BrandWorkspaceProfile[];
  activeBrandId: string | null;
  onSaveCurrentAsBrand: (draft: {
    id?: string;
    brandName: string;
    tagline: string;
    address: string;
    hotline: string;
    qrUrl: string;
  }) => Promise<void>;
  onSelectBrand: (brand: BrandWorkspaceProfile) => void;
  onDeleteBrand: (id: string) => Promise<void>;
  agency: AgencyProfileSettings;
  onSaveAgency: (next: AgencyProfileSettings) => Promise<void>;
  onExportDeliveryKit: () => void;
  lang: AppLang;
  onChangeLang: (lang: AppLang) => void;
  currentLocation: string;
  currentHotline: string;
  currentQrUrl: string;
}

export function WorkspaceModal({
  open,
  onClose,
  user,
  authBusy,
  authError,
  onSignInGoogle,
  onSignOut,
  brands,
  activeBrandId,
  onSaveCurrentAsBrand,
  onSelectBrand,
  onDeleteBrand,
  agency,
  onSaveAgency,
  onExportDeliveryKit,
  lang,
  onChangeLang,
  currentLocation,
  currentHotline,
  currentQrUrl,
}: WorkspaceModalProps) {
  const [tab, setTab] = useState<"brands" | "agency" | "settings">("brands");
  const [brandName, setBrandName] = useState("");
  const [tagline, setTagline] = useState("");
  const [agencyDraft, setAgencyDraft] = useState<AgencyProfileSettings>(agency);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  if (!open) return null;

  const isEn = lang === "en";

  const handleCreateBrand = async () => {
    if (!brandName.trim() || saving) return;
    setSaving(true);
    setSavedToast(null);
    try {
      await onSaveCurrentAsBrand({
        brandName: brandName.trim(),
        tagline: tagline.trim(),
        address: currentLocation,
        hotline: currentHotline,
        qrUrl: currentQrUrl,
      });
      setBrandName("");
      setTagline("");
      setSavedToast(
        user
          ? isEn
            ? "Saved brand to Firebase Cloud!"
            : "Đã lưu thương hiệu lên đám mây Firebase!"
          : isEn
          ? "Saved brand locally!"
          : "Đã lưu hồ sơ thương hiệu trên máy!"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAgencySubmit = async () => {
    if (saving) return;
    setSaving(true);
    setSavedToast(null);
    try {
      await onSaveAgency(agencyDraft);
      setSavedToast(
        isEn ? "White-Label Agency settings updated!" : "Đã lưu cấu hình White-Label Agency!"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Multi-Brand Workspace & Agency Settings" : "Không gian Đa thương hiệu & Agency"}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] bg-white border border-[#E3E6E1] rounded-2xl shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-[#ECEEEB] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Briefcase className="w-4 h-4 text-[#0D4F09] shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-bold text-[#141714] truncate">
              {isEn ? "Agency Workspace & Cloud Sync" : "Quản lý Đa thương hiệu & Agency"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-[#5A625A] hover:bg-[#F2F4F1] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Cloud Account Strip */}
        <div className="px-4 py-2.5 bg-[#F6F9F5] border-b border-[#E3E6E1] flex flex-wrap items-center justify-between gap-2 shrink-0">
          {user ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || "User"}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full border border-[#CFE4CD]"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#0D4F09] text-white text-xs font-bold flex items-center justify-center">
                    {(user.displayName || user.email || "U")[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#141714] truncate">
                    {user.displayName || user.email}
                  </div>
                  <div className="text-[10px] text-[#0D4F09] inline-flex items-center gap-1">
                    <Cloud className="w-3 h-3" />
                    <span>
                      {isEn ? "Cloud sync active (Firebase)" : "Đang đồng bộ đám mây Firebase"}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-2.5 min-h-[30px] text-[11px] font-medium text-[#4F574F] bg-white border border-[#DCE2DA] hover:text-[#991B1B] rounded-lg cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isEn ? "Sign out" : "Đăng xuất"}</span>
              </button>
            </>
          ) : (
            <>
              <div className="text-xs text-[#3F473F]">
                <strong className="text-[#141714]">
                  {isEn ? "Sync brands across devices:" : "Đồng bộ đa thương hiệu trên đám mây:"}
                </strong>{" "}
                {isEn
                  ? "Sign in with Google (Free)."
                  : "Đăng nhập Google để lưu khách hàng & cấu hình Agency mọi nơi."}
              </div>
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignInGoogle}
                className="inline-flex items-center gap-1.5 px-3 min-h-[32px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>
                  {authBusy
                    ? isEn
                      ? "Signing in..."
                      : "Đang đăng nhập..."
                    : isEn
                    ? "Sign in with Google"
                    : "Đăng nhập Google"}
                </span>
              </button>
            </>
          )}
          {authError && <p className="w-full text-[11px] text-[#991B1B]">{authError}</p>}
        </div>

        {/* 3 Modal Tabs */}
        <div className="px-4 pt-3 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-0.5 bg-[#F2F4F1] rounded-lg">
            {(
              [
                {
                  id: "brands",
                  label: isEn ? `Brands (${brands.length})` : `Khách hàng (${brands.length})`,
                  Icon: FolderKanban,
                },
                {
                  id: "agency",
                  label: isEn ? "White-Label & Kit" : "White-Label & Bàn giao",
                  Icon: Briefcase,
                },
                {
                  id: "settings",
                  label: isEn ? "Language & App" : "Ngôn ngữ & Cài App",
                  Icon: Settings,
                },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  if (id === "agency") setAgencyDraft(agency);
                  setSavedToast(null);
                }}
                className={`inline-flex items-center justify-center gap-1.5 min-h-[32px] text-xs font-medium rounded-md cursor-pointer ${
                  tab === id
                    ? "bg-white text-[#0D4F09] shadow-xs font-semibold"
                    : "text-[#5A625A] hover:text-[#141714]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {savedToast && (
            <div className="px-3 py-2 text-xs font-medium text-[#0D4F09] bg-[#F0F7EF] border border-[#CFE4CD] rounded-xl flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{savedToast}</span>
            </div>
          )}

          {/* TAB 1: MULTI-BRAND WORKSPACE */}
          {tab === "brands" && (
            <>
              <div className="bg-[#F8F9F7] border border-[#E7EAE5] rounded-xl p-3 flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#141714]">
                  {isEn
                    ? "Save current studio setup as a Client Brand"
                    : "Lưu cấu hình xưởng hiện tại thành Hồ sơ Khách hàng mới"}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder={isEn ? "Client Brand Name (e.g. ROAR COFFEE)" : "Tên thương hiệu (VD: ROAR COFFEE)"}
                    className="px-2.5 py-2 text-base sm:text-xs bg-white border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder={isEn ? "Tagline / Slogan" : "Khẩu hiệu / Ngành hàng"}
                    className="px-2.5 py-2 text-base sm:text-xs bg-white border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <button
                  type="button"
                  disabled={!brandName.trim() || saving}
                  onClick={() => void handleCreateBrand()}
                  className="self-start inline-flex items-center gap-1.5 px-3.5 min-h-[34px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {saving
                      ? isEn
                        ? "Saving..."
                        : "Đang lưu..."
                      : isEn
                      ? "Save Brand Profile"
                      : "Lưu hồ sơ thương hiệu"}
                  </span>
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-[#141714]">
                  {isEn ? "Saved Client Brands (1-Click Switch)" : "Danh sách Thương hiệu đã lưu (Chuyển 1 chạm)"}
                </span>
                {brands.length === 0 ? (
                  <p className="text-xs text-[#6B736B] bg-[#FAFBF9] border border-dashed border-[#DCE1DA] rounded-xl p-4 text-center">
                    {isEn
                      ? "No client brands saved yet. Create your first brand profile above!"
                      : "Chưa có hồ sơ khách hàng nào. Nhập tên thương hiệu phía trên để lưu cấu hình đầu tiên!"}
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {brands.map((b) => {
                      const active = activeBrandId === b.id;
                      return (
                        <div
                          key={b.id}
                          className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                            active
                              ? "border-[#0D4F09] bg-[#F2F8F1]"
                              : "border-[#E3E6E1] bg-white hover:border-[#BCC4BA]"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectBrand(b);
                              onClose();
                            }}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#141714] truncate">
                                {b.brandName}
                              </span>
                              {active && (
                                <span className="text-[10px] font-semibold text-[#0D4F09]">
                                  {isEn ? "Active" : "Đang mở"}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#5E665E] truncate">
                              {[b.tagline, b.address, b.config.preset].filter(Boolean).join(" · ")}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteBrand(b.id)}
                            className="w-8 h-8 inline-flex items-center justify-center text-[#6B736B] hover:text-[#991B1B] rounded-lg cursor-pointer shrink-0"
                            aria-label="Xóa thương hiệu"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 2: WHITE-LABEL AGENCY & CLIENT DELIVERY KIT */}
          {tab === "agency" && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    {isEn ? "Studio Display Name (Top Bar)" : "Tên Studio hiển thị (White-Label)"}
                  </label>
                  <input
                    type="text"
                    value={agencyDraft.studioName}
                    onChange={(e) =>
                      setAgencyDraft((a) => ({ ...a, studioName: e.target.value }))
                    }
                    className="px-2.5 py-2 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    {isEn ? "Agency Hotline" : "Hotline Agency"}
                  </label>
                  <input
                    type="text"
                    value={agencyDraft.agencyHotline}
                    onChange={(e) =>
                      setAgencyDraft((a) => ({ ...a, agencyHotline: e.target.value }))
                    }
                    className="px-2.5 py-2 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    {isEn ? "Agency Website" : "Website Agency"}
                  </label>
                  <input
                    type="text"
                    value={agencyDraft.agencyWebsite}
                    onChange={(e) =>
                      setAgencyDraft((a) => ({ ...a, agencyWebsite: e.target.value }))
                    }
                    className="px-2.5 py-2 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-medium text-[#141714]">
                    {isEn ? "Agency Support Email" : "Email hỗ trợ khách hàng"}
                  </label>
                  <input
                    type="email"
                    value={agencyDraft.agencyEmail}
                    onChange={(e) =>
                      setAgencyDraft((a) => ({ ...a, agencyEmail: e.target.value }))
                    }
                    className="px-2.5 py-2 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-medium text-[#141714]">
                  {isEn ? "Default Proof Watermark Text" : "Nội dung đóng dấu Duyệt mẫu mặc định"}
                </label>
                <input
                  type="text"
                  value={agencyDraft.defaultProofText}
                  onChange={(e) =>
                    setAgencyDraft((a) => ({ ...a, defaultProofText: e.target.value }))
                  }
                  className="px-2.5 py-2 text-base sm:text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveAgencySubmit()}
                  className="px-4 min-h-[36px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
                >
                  {isEn ? "Save Agency Profile" : "Lưu cấu hình Agency"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onExportDeliveryKit();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[36px] text-xs font-semibold text-[#0D4F09] bg-[#F0F7EF] hover:bg-[#E1F0DF] border border-[#C6DEC3] rounded-lg cursor-pointer"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>
                    {isEn
                      ? "Export White-Label Delivery Kit (.ZIP)"
                      : "Xuất Gói Bàn Giao Khách Hàng (.ZIP)"}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: LANGUAGE VI/EN & PWA INSTALL */}
          {tab === "settings" && (
            <div className="flex flex-col gap-3">
              <div className="bg-[#F8F9F7] border border-[#E7EAE5] rounded-xl p-3 flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#141714]">
                  <Globe className="w-4 h-4 text-[#0D4F09]" />
                  <span>{isEn ? "Interface Language" : "Ngôn ngữ giao diện (Song ngữ VI / EN)"}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeLang("vi")}
                    className={`min-h-[38px] text-xs font-semibold rounded-lg border cursor-pointer ${
                      lang === "vi"
                        ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                        : "border-[#DFE3DE] bg-white text-[#2C332C]"
                    }`}
                  >
                    Tiếng Việt (VI)
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLang("en")}
                    className={`min-h-[38px] text-xs font-semibold rounded-lg border cursor-pointer ${
                      lang === "en"
                        ? "border-[#0D4F09] bg-[#0D4F09] text-white"
                        : "border-[#DFE3DE] bg-white text-[#2C332C]"
                    }`}
                  >
                    English (EN)
                  </button>
                </div>
              </div>

              <div className="bg-[#F8F9F7] border border-[#E7EAE5] rounded-xl p-3 flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#141714]">
                  {isEn
                    ? "Install Standalone App (PWA Offline)"
                    : "Cài đặt ứng dụng độc lập lên máy (PWA Offline)"}
                </span>
                <p className="text-[11px] text-[#5A625A]">
                  {isEn
                    ? "Install ROAR Motion Studio on your desktop or phone for instant full-screen launch and offline access."
                    : "Cài đặt ngay lên màn hình chính điện thoại hoặc máy tính để mở nhanh toàn màn hình và dùng ngay cả khi mất mạng."}
                </p>
                <PWAInstallButton lang={lang} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
