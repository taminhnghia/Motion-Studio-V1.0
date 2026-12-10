import { CheckCircle2, Download, Share } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";
import type { AppLang } from "../lib/i18n";

interface PWAInstallButtonProps {
  lang?: AppLang;
}

export function PWAInstallButton({ lang = "vi" }: PWAInstallButtonProps) {
  const { canPrompt, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const isEn = lang === "en";

  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#0D4F09] bg-[#F0F7EF] border border-[#CFE4CD] rounded-lg">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>
          {isEn
            ? "Installed as standalone app"
            : "Đã cài đặt dưới dạng ứng dụng độc lập trên thiết bị này"}
        </span>
      </div>
    );
  }

  if (canPrompt) {
    return (
      <button
        type="button"
        onClick={() => void promptInstall()}
        className="self-start inline-flex items-center gap-2 px-4 min-h-[38px] text-xs font-semibold text-white bg-[#0D4F09] hover:bg-[#083805] rounded-lg cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>{isEn ? "Install App Now" : "Cài đặt ứng dụng ngay"}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <div className="flex items-start gap-2 px-3 py-2 text-[11px] text-[#3F473F] bg-white border border-[#DFE3DE] rounded-lg">
        <Share className="w-4 h-4 text-[#0D4F09] shrink-0 mt-0.5" />
        <span>
          {isEn
            ? 'On iPhone/iPad Safari, tap the Share button and select "Add to Home Screen".'
            : 'Trên Safari (iPhone/iPad), bấm nút Chia sẻ rồi chọn "Thêm vào Màn hình chính" (Add to Home Screen).'}
        </span>
      </div>
    );
  }

  return (
    <p className="text-[11px] text-[#5A625A] bg-white border border-[#DFE3DE] rounded-lg px-3 py-2">
      {isEn
        ? 'Open this app in Chrome/Edge and click the "Install" icon in the address bar to install offline.'
        : 'Mở ứng dụng trên Chrome/Edge và bấm biểu tượng Cài đặt (Install) trên thanh địa chỉ trình duyệt để cài lên máy.'}
    </p>
  );
}
