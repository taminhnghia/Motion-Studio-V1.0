export type AppLang = "vi" | "en";

const LANG_KEY = "roar_studio_lang_v1";

export function loadSavedLang(): AppLang {
  try {
    const val = window.localStorage.getItem(LANG_KEY);
    return val === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

export function saveLang(lang: AppLang): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore
  }
}

export const UI_COPY = {
  vi: {
    navStudio: "Xưởng hoạt ảnh",
    navStoryboard: "Storyboard",
    navMockup: "Mockup",
    navToolkit: "Kho công cụ",
    navMaps: "Địa điểm quán",
    exportGif: "Tải ảnh GIF",
    exporting: "Đang xuất",
    reviewBtn: "Duyệt mẫu",
    workspaceBtn: "Thương hiệu",
    mobilePresets: "Kịch bản",
    mobileCustomize: "Hiệu ứng",
    mobileExport: "Xuất tệp",
    mobileSuite: "Mở rộng",
    mobileMaps: "Địa điểm",
    tkPrintCard: "Danh thiếp & Tích điểm",
    tkBioLink: "Bio-Link & Menu",
    tkBrandSheet: "Brand Book (Word)",
    tkWatermark: "Đóng dấu loạt (.ZIP)",
    tkPoster: "Poster & Wi-Fi QR",
    tkFavicon: "Avatar, Favicon & Thumb",
    tkSticker: "Sticker 512",
    tkBanner: "Ảnh bìa FB/YT",
    tkEmbed: "Mã nhúng Web",
    tkFreeNote: "100% miễn phí · Đồng bộ logo hiện tại",
  },
  en: {
    navStudio: "Motion Studio",
    navStoryboard: "Storyboard",
    navMockup: "Mockup",
    navToolkit: "Toolkit",
    navMaps: "Store Maps",
    exportGif: "Export GIF",
    exporting: "Exporting",
    reviewBtn: "Live Review",
    workspaceBtn: "Brands",
    mobilePresets: "Presets",
    mobileCustomize: "Effects",
    mobileExport: "Export",
    mobileSuite: "Suite",
    mobileMaps: "Maps",
    tkPrintCard: "Business & Loyalty Card",
    tkBioLink: "Bio-Link & Menu",
    tkBrandSheet: "Brand Book (Word)",
    tkWatermark: "Batch Watermark (.ZIP)",
    tkPoster: "Poster & Wi-Fi QR",
    tkFavicon: "Avatar, Favicon & Thumb",
    tkSticker: "Sticker 512",
    tkBanner: "Social Covers",
    tkEmbed: "Web Embed",
    tkFreeNote: "100% Free · Synced with active logo",
  },
} as const;
