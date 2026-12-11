import { useEffect, useRef, useState } from "react";
import { Download, Landmark, QrCode, Star, Wifi, Contact, MessageCircle } from "lucide-react";
import type { MotionConfig, SegmentedLogo } from "../types/motion";
import { downloadBlobFile } from "../lib/logoImageLabEngine";
import {
  QR_STANDEE_THEMES,
  VIETNAM_BANKS,
  buildSmartQrPayload,
  buildVietQrPayload,
  exportRawQrPng,
  renderSmartQrStandeeCanvas,
  renderVietQrStandeeCanvas,
  type SmartQrConfig,
  type SmartQrKind,
  type VietQrConfig,
} from "../lib/vietQrHubEngine";

interface VietQrHubStudioProps {
  logo: SegmentedLogo | null;
  config: MotionConfig;
  activeBrandName?: string;
}

export function VietQrHubStudio({ logo, config, activeBrandName }: VietQrHubStudioProps) {
  const [tab, setTab] = useState<"vietqr" | "smartqr">("vietqr");
  const [vietCfg, setVietCfg] = useState<VietQrConfig>(() => ({
    bankBin: "970436",
    accountNo: "1028889999",
    accountName: (activeBrandName || "ROAR COFFEE").toUpperCase(),
    amount: "",
    memo: "Thanh toan don hang",
    brandName: activeBrandName || "ROAR COFFEE",
    theme: "roar-forest",
    embedLogoInQr: true,
    qrColor: "#141714",
  }));

  const [smartCfg, setSmartCfg] = useState<SmartQrConfig>(() => ({
    kind: "google-review",
    brandName: activeBrandName || "ROAR COFFEE",
    theme: "roar-forest",
    embedLogoInQr: true,
    qrColor: "#141714",
    reviewUrl: config.qrUrl || "https://maps.google.com",
    reviewReward: "TẶNG NGAY 1 TOPPING / GIẢM 10%",
    zaloPhoneOrUrl: "0909123456",
    zaloCta: "Đặt món nhanh · Tích điểm thành viên",
    wifiSsid: "ROAR_COFFEE_5G",
    wifiPassword: "roarcoffee",
    wifiSecurity: "WPA",
    vcardName: activeBrandName || "ROAR COFFEE",
    vcardRole: "Hotline Đặt Bàn & Nhượng Quyền",
    vcardPhone: config.ctaText || "0909 123 456",
    vcardEmail: "hello@roarcoffee.vn",
    vcardWebsite: config.qrUrl || "https://roarcoffee.vn",
  }));

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!activeBrandName) return;
    setVietCfg((p) => ({ ...p, brandName: activeBrandName }));
    setSmartCfg((p) => ({ ...p, brandName: activeBrandName }));
  }, [activeBrandName]);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      const rendered =
        tab === "vietqr"
          ? await renderVietQrStandeeCanvas(vietCfg, logo, 0.5)
          : await renderSmartQrStandeeCanvas(smartCfg, logo, 0.5);
      if (cancelled || !previewCanvasRef.current) return;
      const target = previewCanvasRef.current;
      target.width = rendered.width;
      target.height = rendered.height;
      const ctx = target.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, target.width, target.height);
        ctx.drawImage(rendered, 0, 0);
      }
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [tab, vietCfg, smartCfg, logo]);

  const handleDownloadStandee = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const full =
        tab === "vietqr"
          ? await renderVietQrStandeeCanvas(vietCfg, logo, 1)
          : await renderSmartQrStandeeCanvas(smartCfg, logo, 1);
      const blob = await new Promise<Blob | null>((resolve) => full.toBlob(resolve, "image/png"));
      if (blob) {
        downloadBlobFile(
          blob,
          tab === "vietqr"
            ? `standee-vietqr-${vietCfg.accountNo || "bank"}.png`
            : `standee-qr-${smartCfg.kind}.png`
        );
        setNotice("Đã tải Standee A5 chuẩn in sắc nét (1240×1748px).");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadRawQr = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const payload =
        tab === "vietqr" ? buildVietQrPayload(vietCfg) : buildSmartQrPayload(smartCfg);
      const color = tab === "vietqr" ? vietCfg.qrColor : smartCfg.qrColor;
      const embed = tab === "vietqr" ? vietCfg.embedLogoInQr : smartCfg.embedLogoInQr;
      await exportRawQrPng(
        payload,
        color,
        logo,
        embed,
        tab === "vietqr" ? "ma-vietqr-logo.png" : `ma-qr-${smartCfg.kind}.png`
      );
      setNotice("Đã tải riêng mã QR độ phân giải 1000×1000px (.png).");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] gap-3">
      {/* LEFT INSPECTOR */}
      <aside className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3.5 lg:overflow-y-auto">
        <div>
          <h2 className="text-sm font-semibold text-[#141714]">
            VietQR Thu Ngân & Bảng QR 5★
          </h2>
          <p className="text-xs text-[#5E665E] mt-0.5">
            Chuẩn EMVCo mọi ngân hàng · Xin đánh giá Google Maps · Zalo · Wi-Fi
          </p>
        </div>

        {/* 2-Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2F4F0] rounded-lg">
          <button
            type="button"
            onClick={() => setTab("vietqr")}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-medium rounded-md cursor-pointer ${
              tab === "vietqr"
                ? "bg-white text-[#0D4F09] shadow-xs"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>VietQR Chuyển khoản</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("smartqr")}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[34px] text-xs font-medium rounded-md cursor-pointer ${
              tab === "smartqr"
                ? "bg-white text-[#0D4F09] shadow-xs"
                : "text-[#4F574F] hover:text-[#141714]"
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>QR 5★ & Đa năng</span>
          </button>
        </div>

        {tab === "vietqr" ? (
          <div className="flex flex-col gap-2.5">
            <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
              <span className="font-medium text-[#2C332C]">Ngân hàng thụ hưởng</span>
              <select
                value={vietCfg.bankBin}
                onChange={(e) => setVietCfg((p) => ({ ...p, bankBin: e.target.value }))}
                className="px-2.5 py-2 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              >
                {VIETNAM_BANKS.map((b) => (
                  <option key={b.bin} value={b.bin}>
                    {b.shortName} — {b.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
              <span className="font-medium text-[#2C332C]">Số tài khoản</span>
              <input
                type="text"
                value={vietCfg.accountNo}
                onChange={(e) => setVietCfg((p) => ({ ...p, accountNo: e.target.value }))}
                placeholder="Nhập số tài khoản..."
                className="px-2.5 py-1.5 text-xs font-mono text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
              <span className="font-medium text-[#2C332C]">Tên chủ tài khoản</span>
              <input
                type="text"
                value={vietCfg.accountName}
                onChange={(e) => setVietCfg((p) => ({ ...p, accountName: e.target.value }))}
                placeholder="NGUYEN VAN A / ROAR COFFEE"
                className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                <span>Số tiền cố định (tuỳ chọn)</span>
                <input
                  type="text"
                  value={vietCfg.amount}
                  onChange={(e) => setVietCfg((p) => ({ ...p, amount: e.target.value }))}
                  placeholder="Để trống nếu khách tự nhập"
                  className="px-2.5 py-1.5 text-xs font-mono text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                <span>Nội dung mặc định</span>
                <input
                  type="text"
                  value={vietCfg.memo}
                  onChange={(e) => setVietCfg((p) => ({ ...p, memo: e.target.value }))}
                  placeholder="Thanh toan don hang"
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "google-review", label: "Đánh giá 5★ Maps", Icon: Star },
                  { id: "zalo", label: "Zalo OA / Đặt món", Icon: MessageCircle },
                  { id: "wifi", label: "Wi-Fi Tự kết nối", Icon: Wifi },
                  { id: "vcard", label: "Danh bạ vCard", Icon: Contact },
                ] as Array<{ id: SmartQrKind; label: string; Icon: typeof Star }>
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSmartCfg((p) => ({ ...p, kind: id }))}
                  className={`flex items-center gap-1.5 px-2.5 min-h-[34px] text-xs font-medium rounded-lg border cursor-pointer ${
                    smartCfg.kind === id
                      ? "bg-[#0D4F09] text-white border-[#0D4F09]"
                      : "bg-white text-[#2C332C] border-[#DCE1DA]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>

            {smartCfg.kind === "google-review" && (
              <>
                <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                  <span className="font-medium text-[#2C332C]">Link Google Maps hoặc Place ID quán</span>
                  <input
                    type="text"
                    value={smartCfg.reviewUrl}
                    onChange={(e) => setSmartCfg((p) => ({ ...p, reviewUrl: e.target.value }))}
                    placeholder="Dán link Google Maps hoặc Place ID (ChIJ...)"
                    className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                  <span className="font-medium text-[#2C332C]">Quà tặng khích lệ đánh giá 5★</span>
                  <input
                    type="text"
                    value={smartCfg.reviewReward}
                    onChange={(e) => setSmartCfg((p) => ({ ...p, reviewReward: e.target.value }))}
                    className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                  />
                </label>
              </>
            )}

            {smartCfg.kind === "zalo" && (
              <>
                <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                  <span className="font-medium text-[#2C332C]">Số điện thoại Zalo hoặc link Zalo OA</span>
                  <input
                    type="text"
                    value={smartCfg.zaloPhoneOrUrl}
                    onChange={(e) => setSmartCfg((p) => ({ ...p, zaloPhoneOrUrl: e.target.value }))}
                    className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                  <span>Lời mời hành động</span>
                  <input
                    type="text"
                    value={smartCfg.zaloCta}
                    onChange={(e) => setSmartCfg((p) => ({ ...p, zaloCta: e.target.value }))}
                    className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                  />
                </label>
              </>
            )}

            {smartCfg.kind === "wifi" && (
              <>
                <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                  <span className="font-medium text-[#2C332C]">Tên mạng Wi-Fi (SSID)</span>
                  <input
                    type="text"
                    value={smartCfg.wifiSsid}
                    onChange={(e) => setSmartCfg((p) => ({ ...p, wifiSsid: e.target.value }))}
                    className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-[#4F574F]">
                  <span>Mật khẩu Wi-Fi</span>
                  <input
                    type="text"
                    value={smartCfg.wifiPassword}
                    onChange={(e) => setSmartCfg((p) => ({ ...p, wifiPassword: e.target.value }))}
                    className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                  />
                </label>
              </>
            )}

            {smartCfg.kind === "vcard" && (
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={smartCfg.vcardName}
                  onChange={(e) => setSmartCfg((p) => ({ ...p, vcardName: e.target.value }))}
                  placeholder="Họ tên / Tên cửa hàng"
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={smartCfg.vcardRole}
                  onChange={(e) => setSmartCfg((p) => ({ ...p, vcardRole: e.target.value }))}
                  placeholder="Chức danh / Bộ phận"
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={smartCfg.vcardPhone}
                  onChange={(e) => setSmartCfg((p) => ({ ...p, vcardPhone: e.target.value }))}
                  placeholder="Số điện thoại"
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
                <input
                  type="text"
                  value={smartCfg.vcardEmail}
                  onChange={(e) => setSmartCfg((p) => ({ ...p, vcardEmail: e.target.value }))}
                  placeholder="Email liên hệ"
                  className="px-2.5 py-1.5 text-xs text-[#141714] bg-white border border-[#DCE1DA] rounded-lg"
                />
              </div>
            )}
          </div>
        )}

        {/* Shared Standee Style Controls */}
        <div className="pt-2 border-t border-[#ECEFE9] flex flex-col gap-2.5">
          <span className="text-xs font-medium text-[#2C332C]">Giao diện bảng Standee A5</span>
          <div className="grid grid-cols-2 gap-1.5">
            {QR_STANDEE_THEMES.map((t) => {
              const active = (tab === "vietqr" ? vietCfg.theme : smartCfg.theme) === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (tab === "vietqr") setVietCfg((p) => ({ ...p, theme: t.id }));
                    else setSmartCfg((p) => ({ ...p, theme: t.id }));
                  }}
                  className={`flex items-center gap-2 px-2.5 min-h-[32px] text-xs font-medium rounded-lg border cursor-pointer ${
                    active
                      ? "border-[#0D4F09] bg-[#F1F7F0] text-[#0D4F09]"
                      : "border-[#DCE1DA] bg-white text-[#2C332C]"
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0"
                    style={{ backgroundColor: t.bgA }}
                  />
                  <span className="truncate">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-[#2C332C]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={tab === "vietqr" ? vietCfg.embedLogoInQr : smartCfg.embedLogoInQr}
                onChange={(e) => {
                  if (tab === "vietqr") setVietCfg((p) => ({ ...p, embedLogoInQr: e.target.checked }));
                  else setSmartCfg((p) => ({ ...p, embedLogoInQr: e.target.checked }));
                }}
                className="accent-[#0D4F09]"
              />
              <span>Lồng logo giữa mã QR</span>
            </label>
            <input
              type="color"
              value={tab === "vietqr" ? vietCfg.qrColor : smartCfg.qrColor}
              onChange={(e) => {
                if (tab === "vietqr") setVietCfg((p) => ({ ...p, qrColor: e.target.value }));
                else setSmartCfg((p) => ({ ...p, qrColor: e.target.value }));
              }}
              className="w-7 h-7 rounded border border-[#DCE1DA] cursor-pointer"
              title="Màu chấm QR"
            />
          </div>
        </div>

        {/* EXPORT CTA */}
        <div className="mt-auto pt-3 border-t border-[#ECEFE9] flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownloadStandee()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[38px] px-4 text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải bảng Standee A5 in ngay (.PNG)</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownloadRawQr()}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[34px] px-4 text-xs font-medium text-[#2C332C] bg-[#F5F7F3] hover:bg-[#EAEFE7] border border-[#DCE1DA] rounded-lg cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Tải riêng mã QR có logo (1000px)</span>
          </button>
        </div>

        {notice && (
          <p className="text-xs text-[#0D4F09] bg-[#EFF6EE] border border-[#CBE2C8] rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
      </aside>

      {/* RIGHT PREVIEW */}
      <section className="bg-white border border-[#E3E6E1] rounded-xl p-4 flex flex-col gap-3 lg:min-h-0 overflow-y-auto">
        <div className="flex items-center justify-between pb-2 border-b border-[#ECEFE9] text-xs text-[#4F574F]">
          <span className="font-semibold text-[#141714]">
            {tab === "vietqr"
              ? "Xem trước Standee Quầy Thu Ngân (VietQR chuẩn EMVCo)"
              : "Xem trước Bảng QR Thương Hiệu Để Bàn"}
          </span>
          <span className="font-mono tabular-nums text-[#5E665E]">A5 · 1240×1748px</span>
        </div>

        <div className="flex-1 min-h-[380px] rounded-xl border border-[#E3E6E1] bg-[#F5F6F2] p-5 flex items-center justify-center">
          <canvas
            ref={previewCanvasRef}
            className="max-h-[540px] max-w-full w-auto h-auto rounded-xl shadow-md"
          />
        </div>
      </section>
    </div>
  );
}
