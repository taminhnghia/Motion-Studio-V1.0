import { useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  CalendarHeart,
  Check,
  Code2,
  Copy,
  Download,
  Mail,
  Upload,
} from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { loadImageElement } from "../lib/logoSegmenter";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  AVATAR_FRAMES,
  buildEmailSignatureHtml,
  exportCanvasAsPng,
  renderCampaignAvatarCanvas,
  renderCompactLogoDataUrl,
  renderHolidayCardCanvas,
  renderStaffBadgeCanvas,
  type CampaignFrameConfig,
  type EmailSignatureConfig,
  type HolidayCardConfig,
  type HolidayNoticeKind,
  type StaffBadgeConfig,
} from "../lib/identityCampaignEngine";

interface IdentityCampaignStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
  activeBrandName?: string;
}

export function IdentityCampaignStudio({
  logo,
  config,
  activeBrandName,
}: IdentityCampaignStudioProps) {
  const [tab, setTab] = useState<"email" | "badge" | "campaign">("email");
  const [campaignSub, setCampaignSub] = useState<"avatar" | "holiday">("avatar");
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedRich, setCopiedRich] = useState(false);

  // 1. Email signature state
  const [emailCfg, setEmailCfg] = useState<EmailSignatureConfig>(() => ({
    layout: "classic-split",
    fullName: "Nguyễn Minh Anh",
    role: "Quản lý Thương hiệu",
    company: activeBrandName || "ROAR COFFEE",
    phone: config.ctaText || "0909 123 456",
    email: "hello@roarcoffee.vn",
    website: config.qrUrl || "roarcoffee.vn",
    address: config.locationBadge || "Quận 1, TP. Hồ Chí Minh",
    zaloOrFb: "Zalo: 0909 123 456",
    accentColor: "#0D4F09",
  }));

  // 2. Staff badge state
  const [badgeCfg, setBadgeCfg] = useState<StaffBadgeConfig>(() => ({
    style: "lanyard-vertical",
    brandName: activeBrandName || "ROAR COFFEE",
    staffName: "Nguyễn Minh Anh",
    role: "Trưởng ca Barista",
    department: "Cửa hàng Quận 1",
    staffCode: "NV-001",
    accentColor: "#0D4F09",
    darkHeader: false,
  }));
  const [staffPhoto, setStaffPhoto] = useState<HTMLImageElement | null>(null);

  // 3. Campaign frame & holiday card state
  const [frameCfg, setFrameCfg] = useState<CampaignFrameConfig>(() => ({
    frameId: "grand-opening",
    brandName: activeBrandName || "ROAR COFFEE",
    ribbonText: "GRAND OPENING · KHAI TRƯƠNG",
    photoScale: 1,
    transparentFrameOnly: false,
  }));
  const [portraitPhoto, setPortraitPhoto] = useState<HTMLImageElement | null>(null);

  const [holidayCfg, setHolidayCfg] = useState<HolidayCardConfig>(() => ({
    kind: "holiday-hours",
    brandName: activeBrandName || "ROAR COFFEE",
    headline: "THÔNG BÁO LỊCH NGHỈ LỄ",
    dateRange: "Nghỉ ngày 30/04 · Mở lại 01/05",
    message:
      "Kính chúc Quý khách và gia đình kỳ nghỉ thật nhiều niềm vui và năng lượng. Hẹn sớm gặp lại bạn bên tách cà phê thơm ngon!",
    footerContact: config.ctaText ? `Hotline: ${config.ctaText}` : "Hotline: 0909 123 456",
  }));

  const badgeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const campaignCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const staffPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const portraitInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!activeBrandName) return;
    setEmailCfg((p) => ({ ...p, company: activeBrandName }));
    setBadgeCfg((p) => ({ ...p, brandName: activeBrandName }));
    setFrameCfg((p) => ({ ...p, brandName: activeBrandName }));
    setHolidayCfg((p) => ({ ...p, brandName: activeBrandName }));
  }, [activeBrandName]);

  const logoDataUrl = useMemo(() => renderCompactLogoDataUrl(logo, 160), [logo]);
  const emailHtml = useMemo(
    () => buildEmailSignatureHtml(emailCfg, logoDataUrl),
    [emailCfg, logoDataUrl]
  );

  // Render Staff Badge
  useEffect(() => {
    if (tab !== "badge") return;
    let cancelled = false;
    const draw = async () => {
      const rendered = await renderStaffBadgeCanvas(badgeCfg, logo, staffPhoto);
      if (cancelled || !badgeCanvasRef.current) return;
      const target = badgeCanvasRef.current;
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    };
    void draw();
    return () => {
      cancelled = true;
    };
  }, [tab, badgeCfg, logo, staffPhoto]);

  // Render Campaign Frame or Holiday Card
  useEffect(() => {
    if (tab !== "campaign") return;
    const target = campaignCanvasRef.current;
    if (!target) return;
    const rendered =
      campaignSub === "avatar"
        ? renderCampaignAvatarCanvas(frameCfg, logo, portraitPhoto)
        : renderHolidayCardCanvas(holidayCfg, logo);
    target.width = rendered.width;
    target.height = rendered.height;
    const ctx = target.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, target.width, target.height);
      ctx.drawImage(rendered, 0, 0);
    }
  }, [tab, campaignSub, frameCfg, holidayCfg, logo, portraitPhoto]);

  const handleCopyRichSignature = async () => {
    try {
      const htmlBlob = new Blob([emailHtml], { type: "text/html" });
      const textBlob = new Blob(
        [
          `${emailCfg.fullName} — ${emailCfg.role}, ${emailCfg.company}\n${emailCfg.phone} | ${emailCfg.email} | ${emailCfg.website}`,
        ],
        { type: "text/plain" }
      );
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/html": htmlBlob, "text/plain": textBlob }),
        ]);
      } else {
        await navigator.clipboard.writeText(emailHtml);
      }
      setCopiedRich(true);
      setNotice("Đã sao chép chữ ký! Mở Cài đặt Gmail / Outlook → Chữ ký và bấm Ctrl+V dán thẳng.");
      window.setTimeout(() => setCopiedRich(false), 2000);
    } catch {
      setNotice("Không thể sao chép tự động, vui lòng bấm Tải file .HTML.");
    }
  };

  const handleCopyRawHtml = async () => {
    try {
      await navigator.clipboard.writeText(emailHtml);
      setNotice("Đã sao chép mã nguồn HTML chữ ký.");
    } catch {
      setNotice("Vui lòng bấm tải file .HTML.");
    }
  };

  const handleDownloadEmailHtml = () => {
    const doc = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Chữ ký Email</title></head><body style="padding:24px;background:#fff;">${emailHtml}</body></html>`;
    downloadBlobFile(new Blob([doc], { type: "text/html;charset=utf-8" }), "chu-ky-email.html");
    setNotice("Đã tải file chu-ky-email.html.");
  };

  const handleUploadPhoto = async (
    file: File,
    setter: (img: HTMLImageElement) => void
  ) => {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(url);
      setter(img);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const handleDownloadBadge = async () => {
    const rendered = await renderStaffBadgeCanvas(badgeCfg, logo, staffPhoto);
    await exportCanvasAsPng(rendered, `the-nhan-vien-${badgeCfg.staffCode || "nv"}.png`);
    setNotice("Đã tải Thẻ nhân viên chuẩn in 300 DPI (.png).");
  };

  const handleDownloadCampaign = async () => {
    const rendered =
      campaignSub === "avatar"
        ? renderCampaignAvatarCanvas(frameCfg, logo, portraitPhoto)
        : renderHolidayCardCanvas(holidayCfg, logo);
    await exportCanvasAsPng(
      rendered,
      campaignSub === "avatar"
        ? `khung-avatar-${frameCfg.frameId}.png`
        : `thiep-${holidayCfg.kind}.png`
    );
    setNotice(
      campaignSub === "avatar"
        ? "Đã tải ảnh khung Avatar 1080×1080px (.png)."
        : "Đã tải thiệp thông báo dịp lễ 1080×1350px (.png)."
    );
  };

  return (
    <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] gap-3">
      {/* LEFT PANEL */}
      <aside className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:overflow-y-auto">
        <div>
          <h2 className="text-sm font-semibold text-[#141714]">
            Chữ ký Email, Thẻ NV & Khung Lễ
          </h2>
          <p className="text-xs text-[#5E665E] mt-0.5">
            Dán thẳng Gmail/Outlook · Thẻ đeo 300 DPI · Khung Avatar & Thiệp 30 giây
          </p>
        </div>

        {/* 3-Tab Switch */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F4F0] rounded-lg">
          {(
            [
              { id: "email", label: "Chữ ký Email", Icon: Mail },
              { id: "badge", label: "Thẻ nhân viên", Icon: BadgeCheck },
              { id: "campaign", label: "Khung & Thiệp", Icon: CalendarHeart },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setNotice(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 text-[11px] font-medium rounded-md cursor-pointer ${
                tab === id
                  ? "bg-white text-[#0D4F09] shadow-xs"
                  : "text-[#4F574F] hover:text-[#141714]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: EMAIL SIGNATURE CONTROLS */}
        {tab === "email" && (
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "classic-split", label: "Kẻ dọc" },
                  { id: "accent-card", label: "Khung thẻ" },
                  { id: "compact-bar", label: "Gọn ngang" },
                ] as const
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setEmailCfg((p) => ({ ...p, layout: l.id }))}
                  className={`min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                    emailCfg.layout === l.id
                      ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                      : "bg-white text-[#2C332C] border-[#DCE1DA]"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={emailCfg.fullName}
              onChange={(e) => setEmailCfg((p) => ({ ...p, fullName: e.target.value }))}
              placeholder="Họ và tên"
              className="px-2.5 py-1.5 text-xs font-medium text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={emailCfg.role}
                onChange={(e) => setEmailCfg((p) => ({ ...p, role: e.target.value }))}
                placeholder="Chức vụ"
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
              <input
                type="text"
                value={emailCfg.company}
                onChange={(e) => setEmailCfg((p) => ({ ...p, company: e.target.value }))}
                placeholder="Thương hiệu"
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={emailCfg.phone}
                onChange={(e) => setEmailCfg((p) => ({ ...p, phone: e.target.value }))}
                placeholder="Số điện thoại"
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
              <input
                type="text"
                value={emailCfg.email}
                onChange={(e) => setEmailCfg((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email"
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </div>
            <input
              type="text"
              value={emailCfg.website}
              onChange={(e) => setEmailCfg((p) => ({ ...p, website: e.target.value }))}
              placeholder="Website"
              className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
            <input
              type="text"
              value={emailCfg.address}
              onChange={(e) => setEmailCfg((p) => ({ ...p, address: e.target.value }))}
              placeholder="Địa chỉ cửa hàng / văn phòng"
              className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
            <div className="flex items-center justify-between gap-2 text-xs text-[#2C332C]">
              <span>Màu nhấn chữ ký</span>
              <input
                type="color"
                value={emailCfg.accentColor}
                onChange={(e) => setEmailCfg((p) => ({ ...p, accentColor: e.target.value }))}
                className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
              />
            </div>

            <div className="pt-2 border-t border-[#ECEFE9] flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void handleCopyRichSignature()}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
              >
                {copiedRich ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRich ? "Đã sao chép!" : "Sao chép dán thẳng Gmail / Outlook"}</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyRawHtml()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-medium text-[#2C332C] bg-[#F5F7F3] border border-[#DCE1DA] rounded-lg cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Copy HTML</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadEmailHtml}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-medium text-[#2C332C] bg-[#F5F7F3] border border-[#DCE1DA] rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải .HTML</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: STAFF BADGE CONTROLS */}
        {tab === "badge" && (
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setBadgeCfg((p) => ({ ...p, style: "lanyard-vertical" }))}
                className={`min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer ${
                  badgeCfg.style === "lanyard-vertical"
                    ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                    : "bg-white text-[#2C332C] border-[#DCE1DA]"
                }`}
              >
                Thẻ đeo dọc (QR)
              </button>
              <button
                type="button"
                onClick={() => setBadgeCfg((p) => ({ ...p, style: "pin-horizontal" }))}
                className={`min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer ${
                  badgeCfg.style === "pin-horizontal"
                    ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                    : "bg-white text-[#2C332C] border-[#DCE1DA]"
                }`}
              >
                Bảng tên cài áo
              </button>
            </div>

            {badgeCfg.style === "lanyard-vertical" && (
              <>
                <input
                  ref={staffPhotoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadPhoto(f, setStaffPhoto);
                    e.currentTarget.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => staffPhotoInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[34px] text-xs font-medium text-[#0D4F09] bg-[#EFF6EE] border border-[#C6DFC2] rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{staffPhoto ? "Đổi ảnh thẻ nhân viên" : "Tải ảnh chân dung nhân viên"}</span>
                </button>
              </>
            )}

            <input
              type="text"
              value={badgeCfg.staffName}
              onChange={(e) => setBadgeCfg((p) => ({ ...p, staffName: e.target.value }))}
              placeholder="Tên nhân viên"
              className="px-2.5 py-1.5 text-xs font-medium text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
            <input
              type="text"
              value={badgeCfg.role}
              onChange={(e) => setBadgeCfg((p) => ({ ...p, role: e.target.value }))}
              placeholder="Vị trí (VD: Trưởng ca Barista)"
              className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={badgeCfg.department}
                onChange={(e) => setBadgeCfg((p) => ({ ...p, department: e.target.value }))}
                placeholder="Chi nhánh / Bộ phận"
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
              <input
                type="text"
                value={badgeCfg.staffCode}
                onChange={(e) => setBadgeCfg((p) => ({ ...p, staffCode: e.target.value }))}
                placeholder="Mã NV (VD: NV-001)"
                className="px-2.5 py-1.5 text-xs font-mono text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-[#2C332C]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={badgeCfg.darkHeader}
                  onChange={(e) => setBadgeCfg((p) => ({ ...p, darkHeader: e.target.checked }))}
                  className="accent-[#0D4F09]"
                />
                <span>Đầu thẻ đen sang trọng</span>
              </label>
              <input
                type="color"
                value={badgeCfg.accentColor}
                onChange={(e) => setBadgeCfg((p) => ({ ...p, accentColor: e.target.value }))}
                className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleDownloadBadge()}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải Thẻ nhân viên 300 DPI (.PNG)</span>
            </button>
          </div>
        )}

        {/* TAB 3: CAMPAIGN AVATAR FRAME & HOLIDAY GREETING */}
        {tab === "campaign" && (
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setCampaignSub("avatar")}
                className={`min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                  campaignSub === "avatar"
                    ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                    : "bg-white text-[#2C332C] border-[#DCE1DA]"
                }`}
              >
                Khung Avatar sự kiện
              </button>
              <button
                type="button"
                onClick={() => setCampaignSub("holiday")}
                className={`min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                  campaignSub === "holiday"
                    ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                    : "bg-white text-[#2C332C] border-[#DCE1DA]"
                }`}
              >
                Thiệp / Lịch nghỉ lễ
              </button>
            </div>

            {campaignSub === "avatar" ? (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  {AVATAR_FRAMES.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setFrameCfg((p) => ({
                          ...p,
                          frameId: f.id,
                          ribbonText: f.defaultRibbon,
                        }))
                      }
                      className={`flex items-center gap-2 px-2.5 min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                        frameCfg.frameId === f.id
                          ? "border-[#0D4F09] bg-[#F1F7F0] text-[#0D4F09]"
                          : "border-[#DCE1DA] bg-white text-[#2C332C]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: f.primary }}
                      />
                      <span className="truncate">{f.label}</span>
                    </button>
                  ))}
                </div>

                <input
                  ref={portraitInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadPhoto(f, setPortraitPhoto);
                    e.currentTarget.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => portraitInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[34px] text-xs font-medium text-[#0D4F09] bg-[#EFF6EE] border border-[#C6DFC2] rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{portraitPhoto ? "Đổi ảnh chân dung" : "Tải ảnh chân dung gắn khung"}</span>
                </button>

                <input
                  type="text"
                  value={frameCfg.ribbonText}
                  onChange={(e) => setFrameCfg((p) => ({ ...p, ribbonText: e.target.value }))}
                  placeholder="Dòng chữ chân khung"
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />

                <label className="flex items-center justify-between gap-2 text-xs text-[#2C332C] cursor-pointer">
                  <span>Xuất riêng khung trong suốt (gửi nhân viên)</span>
                  <input
                    type="checkbox"
                    checked={frameCfg.transparentFrameOnly}
                    onChange={(e) =>
                      setFrameCfg((p) => ({ ...p, transparentFrameOnly: e.target.checked }))
                    }
                    className="accent-[#0D4F09]"
                  />
                </label>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: "holiday-hours", label: "Lịch nghỉ Lễ", head: "THÔNG BÁO LỊCH NGHỈ LỄ" },
                      { id: "grand-opening", label: "Khai trương", head: "KHAI TRƯƠNG RỰC RỠ" },
                      { id: "new-year", label: "Chúc Tết", head: "CHÚC MỪNG NĂM MỚI" },
                      { id: "thank-you", label: "Tri ân khách", head: "CẢM ƠN QUÝ KHÁCH" },
                    ] as Array<{ id: HolidayNoticeKind; label: string; head: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setHolidayCfg((p) => ({ ...p, kind: item.id, headline: item.head }))
                      }
                      className={`min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                        holidayCfg.kind === item.id
                          ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                          : "bg-white text-[#2C332C] border-[#DCE1DA]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={holidayCfg.headline}
                  onChange={(e) => setHolidayCfg((p) => ({ ...p, headline: e.target.value }))}
                  placeholder="Tiêu đề thiệp"
                  className="px-2.5 py-1.5 text-xs font-medium text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={holidayCfg.dateRange}
                  onChange={(e) => setHolidayCfg((p) => ({ ...p, dateRange: e.target.value }))}
                  placeholder="Thời gian / Mức ưu đãi nổi bật"
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
                <textarea
                  rows={3}
                  value={holidayCfg.message}
                  onChange={(e) => setHolidayCfg((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Lời chúc / Nội dung thông báo..."
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg resize-none"
                />
                <input
                  type="text"
                  value={holidayCfg.footerContact}
                  onChange={(e) => setHolidayCfg((p) => ({ ...p, footerContact: e.target.value }))}
                  placeholder="Hotline / Địa chỉ chân thiệp"
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
              </>
            )}

            <button
              type="button"
              onClick={() => void handleDownloadCampaign()}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {campaignSub === "avatar" ? "Tải khung Avatar 1080px (.PNG)" : "Tải thiệp thông báo (.PNG)"}
              </span>
            </button>
          </div>
        )}

        {notice && (
          <p className="text-xs text-[#0D4F09] bg-[#EFF6EE] border border-[#CBE2C8] rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
      </aside>

      {/* RIGHT PREVIEW */}
      <section className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-y-auto">
        {tab === "email" ? (
          <>
            <div className="pb-2 border-b border-[#ECEFE9] text-xs font-semibold text-[#141714]">
              Xem trước trực tiếp trong hộp thư Gmail / Outlook
            </div>
            <div className="flex-1 rounded-xl border border-[#E3E6E1] bg-[#F6F7F4] p-6 flex flex-col justify-center items-center">
              <div className="w-full max-w-2xl bg-white border border-[#E3E6E1] rounded-xl shadow-xs overflow-hidden">
                <div className="px-5 py-3 bg-[#FAFBF9] border-b border-[#ECEFE9] text-xs text-[#5E665E]">
                  <div className="font-semibold text-[#141714]">
                    Chủ đề: Báo giá & Bộ nhận diện thương hiệu {emailCfg.company}
                  </div>
                  <div className="mt-0.5">Gửi đến: khachhang@congty.vn</div>
                </div>
                <div className="p-6 text-sm text-[#2C332C] space-y-5">
                  <p>
                    Chào anh/chị, em gửi kèm tài liệu và hình ảnh mới nhất như đã trao đổi ạ. Cần hỗ trợ thêm anh/chị cứ nhắn lại em ngay nhé!
                  </p>
                  <p>Trân trọng,</p>
                  {/* Safe static preview built from escaped fields */}
                  <div
                    className="pt-2 overflow-x-auto"
                    dangerouslySetInnerHTML={{ __html: emailHtml }}
                  />
                </div>
              </div>
            </div>
          </>
        ) : tab === "badge" ? (
          <>
            <div className="flex items-center justify-between pb-2 border-b border-[#ECEFE9] text-xs text-[#4F574F]">
              <span className="font-semibold text-[#141714]">
                Xem trước Thẻ nhân viên / Bảng tên 300 DPI
              </span>
              <span className="font-mono tabular-nums text-[#5E665E]">
                {badgeCfg.style === "lanyard-vertical" ? "640×1012px" : "900×360px"}
              </span>
            </div>
            <div className="flex-1 min-h-[380px] rounded-xl border border-[#E3E6E1] bg-[#F5F6F2] p-6 flex items-center justify-center">
              <canvas
                ref={badgeCanvasRef}
                className="max-h-[520px] max-w-full w-auto h-auto drop-shadow-md"
              />
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between pb-2 border-b border-[#ECEFE9] text-xs text-[#4F574F]">
              <span className="font-semibold text-[#141714]">
                {campaignSub === "avatar"
                  ? "Xem trước Khung Avatar Chiến Dịch"
                  : "Xem trước Thiệp Thông Báo Dịp Lễ"}
              </span>
              <span className="font-mono tabular-nums text-[#5E665E]">
                {campaignSub === "avatar" ? "1080×1080px" : "1080×1350px"}
              </span>
            </div>
            <div className="flex-1 min-h-[380px] rounded-xl border border-[#E3E6E1] bg-[repeating-conic-gradient(#ecefe9_0%_25%,#ffffff_0%_50%)] bg-[length:20px_20px] p-6 flex items-center justify-center">
              <canvas
                ref={campaignCanvasRef}
                className="max-h-[520px] max-w-full w-auto h-auto rounded-xl shadow-md"
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
