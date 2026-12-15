import type {
  BackdropId,
  HeadlineFontId,
  HeadlineStyleId,
  LogoColorId,
  LogoMaterialId,
  MotionConfig,
  ParticleStyle,
  PresetId,
} from "../types/motion";
import type { ToolkitTabId } from "./toolkitCatalog";
import { downloadBlobFile } from "./logoImageLabEngine";

export type IndustryKitId =
  | "coffee"
  | "milktea"
  | "restaurant"
  | "spa-nail"
  | "fashion"
  | "cosmetics";

export type CalendarGoalId = "all" | "new-traffic" | "upsell" | "retention" | "flash-sale";

export interface IndustryKitProfile {
  id: IndustryKitId;
  nameVi: string;
  nameEn: string;
  vibeVi: string;
  vibeEn: string;
  primaryHex: string;
  secondaryHex: string;
  surfaceHex: string;
  brandSample: string;
  taglineSample: string;
  headlineSample: string;
  ctaSample: string;
  heroItemSample: string;
  comboSample: string;
  priceSample: string;
  hotlineSample: string;
  motionPatch: Partial<MotionConfig>;
  recommendedTools: ToolkitTabId[];
}

export interface GrowthCalendarDay {
  day: number;
  week: 1 | 2 | 3 | 4;
  dayTag: string;
  postTime: string;
  goal: Exclude<CalendarGoalId, "all">;
  goalLabel: string;
  title: string;
  visualBrief: string;
  toolId: ToolkitTabId;
  toolLabel: string;
  caption: string;
}

export interface ToolUsageEntry {
  id: ToolkitTabId;
  count: number;
  lastUsedAt: number;
}

const ACTIVE_KIT_STORAGE_KEY = "roar_studio_active_industry_kit_v1";
const CALENDAR_DONE_STORAGE_KEY = "roar_studio_calendar_done_v1";
const TOOL_USAGE_STORAGE_KEY = "roar_studio_tool_usage_v1";

export const INDUSTRY_KITS: IndustryKitProfile[] = [
  {
    id: "coffee",
    nameVi: "Quán Cà Phê & Rang Xay",
    nameEn: "Specialty Coffee & Roastery",
    vibeVi: "Mộc mạc · Rừng thông · Ấm áp",
    vibeEn: "Artisan · Forest · Warm",
    primaryHex: "#0D4F09",
    secondaryHex: "#B57B2E",
    surfaceHex: "#F7F5EF",
    brandSample: "ROAR COFFEE",
    taglineSample: "Đậm vị rang mộc mỗi sáng",
    headlineSample: "MUA 2 TẶNG 1 · KHUNG GIỜ VÀNG 7H–10H",
    ctaSample: "QUÉT QR ĐẶT GIAO NHANH 15 PHÚT",
    heroItemSample: "Cà Phê Muối Kem Phô Mai",
    comboSample: "Combo Sáng Cà Phê + Bánh Mì Bơ Tỏi",
    priceSample: "39.000đ",
    hotlineSample: "0909 888 666",
    motionPatch: {
      preset: "roast-loop" as PresetId,
      backdrop: "roar-forest" as BackdropId,
      logoColor: "ivory" as LogoColorId,
      logoMaterial: "flat" as LogoMaterialId,
      particleStyle: "steam" as ParticleStyle,
      headlineFont: "display" as HeadlineFontId,
      headlineStyle: "slide-up" as HeadlineStyleId,
      headlineText: "MUA 2 TẶNG 1 · KHUNG GIỜ VÀNG 7H–10H",
      ctaText: "QUÉT QR ĐẶT GIAO NHANH 15 PHÚT",
    },
    recommendedTools: [
      "live-motion-realspace",
      "bulk-excel-tables",
      "menu-label-print",
      "campaign-autopilot",
      "packaging-mockup-3d",
      "vietqr",
    ],
  },
  {
    id: "milktea",
    nameVi: "Trà Sữa & Đồ Uống Trẻ",
    nameEn: "Milk Tea & Fruit Tea",
    vibeVi: "Tươi trẻ · Nổi bật · Bắt mắt",
    vibeEn: "Vibrant · Fresh · Playful",
    primaryHex: "#C2410C",
    secondaryHex: "#F59E0B",
    surfaceHex: "#FFF8F1",
    brandSample: "TRÀ SỮA MÂY",
    taglineSample: "Full topping nhà làm chuẩn vị",
    headlineSample: "ĐỒNG GIÁ 29K · FULL TOPPING TRÂN CHÂU",
    ctaSample: "ĐẶT NGAY QUA ZALO / GRABFOOD",
    heroItemSample: "Trà Sữa Ô Long Nướng Trân Châu Đường Đen",
    comboSample: "Combo Đôi 2 Ly Size L + Bánh Tráng",
    priceSample: "29.000đ",
    hotlineSample: "0938 222 555",
    motionPatch: {
      preset: "kinetic-assembly" as PresetId,
      backdrop: "brand-soft" as BackdropId,
      logoColor: "original" as LogoColorId,
      logoMaterial: "flat" as LogoMaterialId,
      particleStyle: "confetti" as ParticleStyle,
      headlineFont: "display" as HeadlineFontId,
      headlineStyle: "fade-scale" as HeadlineStyleId,
      headlineText: "ĐỒNG GIÁ 29K · FULL TOPPING TRÂN CHÂU",
      ctaText: "ĐẶT NGAY QUA ZALO / GRABFOOD",
    },
    recommendedTools: [
      "campaign-autopilot",
      "menu-label-print",
      "shop-batch-fb",
      "bulk-excel-tables",
      "audit-heatmap-guard",
      "packaging-mockup-3d",
    ],
  },
  {
    id: "restaurant",
    nameVi: "Quán Ăn · Bếp Nhà · Đồ Nướng",
    nameEn: "Restaurant & Hot Kitchen",
    vibeVi: "Nóng hổi · Kích vị · Đỏ hổ phách",
    vibeEn: "Savory · Appetizing · Ember",
    primaryHex: "#991B1B",
    secondaryHex: "#D97706",
    surfaceHex: "#FDF8F4",
    brandSample: "BẾP LỬA HỒNG",
    taglineSample: "Nướng than hoa · Nóng hổi từng đĩa",
    headlineSample: "COMBO 4 NGƯỜI CHỈ 299K · TẶNG NƯỚC NGỌT",
    ctaSample: "ĐẶT BÀN TRƯỚC GIỮ CHỖ ĐẸP",
    heroItemSample: "Sườn Nướng Tảng Sốt Tiêu Đen",
    comboSample: "Set Gia Đình 4 Món + Lẩu Thái",
    priceSample: "149.000đ",
    hotlineSample: "0912 777 888",
    motionPatch: {
      preset: "brand-stamp" as PresetId,
      backdrop: "espresso-noir" as BackdropId,
      logoColor: "burnished-gold" as LogoColorId,
      logoMaterial: "gold-foil" as LogoMaterialId,
      particleStyle: "steam" as ParticleStyle,
      headlineFont: "display" as HeadlineFontId,
      headlineStyle: "slide-up" as HeadlineStyleId,
      headlineText: "COMBO 4 NGƯỜI CHỈ 299K · TẶNG NƯỚC NGỌT",
      ctaText: "ĐẶT BÀN TRƯỚC GIỮ CHỖ ĐẸP",
    },
    recommendedTools: [
      "live-motion-realspace",
      "audit-heatmap-guard",
      "bulk-excel-tables",
      "menu-label-print",
      "shop-batch-fb",
      "vietqr",
    ],
  },
  {
    id: "spa-nail",
    nameVi: "Spa · Nail · Salon Làm Đẹp",
    nameEn: "Spa, Nail & Beauty Salon",
    vibeVi: "Thanh lịch · Dịu nhẹ · Sang trọng",
    vibeEn: "Serene · Luxury · Soft Gold",
    primaryHex: "#7C4A3A",
    secondaryHex: "#C69C6D",
    surfaceHex: "#FAF6F2",
    brandSample: "LUNA SPA & NAIL",
    taglineSample: "Thư giãn chuẩn liệu trình chuyên sâu",
    headlineSample: "ƯU ĐÃI TRẢI NGHIỆM ĐẦU TIÊN GIẢM 35%",
    ctaSample: "NHẮN TIN ĐẶT LỊCH GIỮ KHUNG GIỜ ĐẸP",
    heroItemSample: "Gội Đầu Dưỡng Sinh & Massage Cổ Vai Gáy 60p",
    comboSample: "Combo Nail Design + Chăm Sóc Da Chuyên Sâu",
    priceSample: "199.000đ",
    hotlineSample: "0988 333 999",
    motionPatch: {
      preset: "luxury-sheen" as PresetId,
      backdrop: "editorial-paper" as BackdropId,
      logoColor: "burnished-gold" as LogoColorId,
      logoMaterial: "gold-foil" as LogoMaterialId,
      particleStyle: "sparkle" as ParticleStyle,
      headlineFont: "serif" as HeadlineFontId,
      headlineStyle: "glow-reveal" as HeadlineStyleId,
      headlineText: "ƯU ĐÃI TRẢI NGHIỆM ĐẦU TIÊN GIẢM 35%",
      ctaText: "NHẮN TIN ĐẶT LỊCH GIỮ KHUNG GIỜ ĐẸP",
    },
    recommendedTools: [
      "mall-liquify-ads",
      "social-proof-depth",
      "menu-label-print",
      "pro-canvas-composer",
      "live-motion-realspace",
      "voucher",
    ],
  },
  {
    id: "fashion",
    nameVi: "Shop Thời Trang · Phụ Kiện",
    nameEn: "Fashion & Apparel Boutique",
    vibeVi: "Tối giản · Tạp chí · Sắc nét",
    vibeEn: "Editorial · Minimal · Crisp",
    primaryHex: "#18181B",
    secondaryHex: "#A16207",
    surfaceHex: "#F8F8F7",
    brandSample: "ATELIER MINH",
    taglineSample: "Thiết kế phom chuẩn · Chất liệu tuyển chọn",
    headlineSample: "NEW ARRIVAL · FREESHIP TỪ 2 SẢN PHẨM",
    ctaSample: "XEM BẢNG SIZE & CHỐT ĐƠN TRÊN LIVE",
    heroItemSample: "Áo Sơ Mi Linen Phom Rộng",
    comboSample: "Set Công Sở Áo Blazer + Quần Ống Suông",
    priceSample: "349.000đ",
    hotlineSample: "0903 456 789",
    motionPatch: {
      preset: "cinema-zoom" as PresetId,
      backdrop: "pure-white" as BackdropId,
      logoColor: "original" as LogoColorId,
      logoMaterial: "flat" as LogoMaterialId,
      particleStyle: "none" as ParticleStyle,
      headlineFont: "serif" as HeadlineFontId,
      headlineStyle: "fade-scale" as HeadlineStyleId,
      headlineText: "NEW ARRIVAL · FREESHIP TỪ 2 SẢN PHẨM",
      ctaText: "XEM BẢNG SIZE & CHỐT ĐƠN TRÊN LIVE",
    },
    recommendedTools: [
      "audit-heatmap-guard",
      "mall-liquify-ads",
      "live-compare-social",
      "social-proof-depth",
      "catalog-bill-seal",
      "bulk-excel-tables",
    ],
  },
  {
    id: "cosmetics",
    nameVi: "Mỹ Phẩm · Skincare · Shopee Mall",
    nameEn: "Cosmetics & Skincare Mall",
    vibeVi: "Chuẩn Mall · Sạch sáng · Tin cậy",
    vibeEn: "Clean Lab · Clinical · Trust",
    primaryHex: "#0F5257",
    secondaryHex: "#D97706",
    surfaceHex: "#F3F8F8",
    brandSample: "DERMA PURE VN",
    taglineSample: "Chính hãng 100% · Tem chống giả đầy đủ",
    headlineSample: "FLASH SALE NGÀY ĐÔI · QUÀ TẶNG KÈM ĐƠN",
    ctaSample: "CHỐT ĐƠN NGAY TRONG GIỎ HÀNG",
    heroItemSample: "Serum Phục Hồi Cấp Ẩm B5 30ml",
    comboSample: "Routine Sáng Da 3 Bước Sữa Rửa Mặt + Serum + Kem Chống Nắng",
    priceSample: "269.000đ",
    hotlineSample: "0966 111 444",
    motionPatch: {
      preset: "liquid-ripple" as PresetId,
      backdrop: "pure-white" as BackdropId,
      logoColor: "original" as LogoColorId,
      logoMaterial: "chrome-silver" as LogoMaterialId,
      particleStyle: "sparkle" as ParticleStyle,
      headlineFont: "sans" as HeadlineFontId,
      headlineStyle: "slide-up" as HeadlineStyleId,
      headlineText: "FLASH SALE NGÀY ĐÔI · QUÀ TẶNG KÈM ĐƠN",
      ctaText: "CHỐT ĐƠN NGAY TRONG GIỎ HÀNG",
    },
    recommendedTools: [
      "audit-heatmap-guard",
      "mall-liquify-ads",
      "catalog-bill-seal",
      "campaign-autopilot",
      "product-photo",
      "live-compare-social",
    ],
  },
];

export function getIndustryKitById(id: IndustryKitId): IndustryKitProfile {
  return INDUSTRY_KITS.find((k) => k.id === id) ?? INDUSTRY_KITS[0];
}

export function loadActiveIndustryKitId(): IndustryKitId {
  try {
    const raw = window.localStorage.getItem(ACTIVE_KIT_STORAGE_KEY) as IndustryKitId | null;
    if (raw && INDUSTRY_KITS.some((k) => k.id === raw)) return raw;
    return "coffee";
  } catch {
    return "coffee";
  }
}

export function saveActiveIndustryKitId(id: IndustryKitId): void {
  try {
    window.localStorage.setItem(ACTIVE_KIT_STORAGE_KEY, id);
  } catch {
    // Ignore storage quota errors
  }
}

/* ============================================================================
 * 30-DAY CONTENT & PROMO CALENDAR ENGINE (CUSTOMIZED PER INDUSTRY & BRAND)
 * ============================================================================ */

interface DayBlueprint {
  day: number;
  dayTag: string;
  postTime: string;
  goal: Exclude<CalendarGoalId, "all">;
  title: (k: IndustryKitProfile) => string;
  visualBrief: (k: IndustryKitProfile) => string;
  toolId: ToolkitTabId;
  toolLabel: string;
  caption: (k: IndustryKitProfile, brand: string, hotline: string) => string;
}

const GOAL_LABELS: Record<Exclude<CalendarGoalId, "all">, string> = {
  "new-traffic": "Kéo khách mới",
  upsell: "Tăng giá trị đơn",
  retention: "Giữ khách quay lại",
  "flash-sale": "Ngày đôi / Flash Sale",
};

const CALENDAR_BLUEPRINTS: DayBlueprint[] = [
  {
    day: 1,
    dayTag: "Thứ 2 · Mở tuần",
    postTime: "08:00",
    goal: "new-traffic",
    title: (k) => `Khởi động tuần mới cùng ${k.heroItemSample}`,
    visualBrief: () => "Tạo 1 ảnh vuông + Story đồng bộ mở đầu tuần mới siêu hút mắt",
    toolId: "campaign-autopilot",
    toolLabel: "Chiến Dịch 1 Chạm",
    caption: (k, b, h) =>
      `Đầu tuần tràn năng lượng cùng ${b}!\nHôm nay ${k.heroItemSample} sẵn sàng phục vụ chỉ ${k.priceSample}.\nInbox hoặc gọi ngay ${h} để đặt nhanh nhé!`,
  },
  {
    day: 2,
    dayTag: "Thứ 3 · Chẩn ảnh sàn",
    postTime: "10:30",
    goal: "new-traffic",
    title: () => "Kiểm tra & nâng sáng ảnh đại diện sản phẩm trên sàn",
    visualBrief: () => "Chạy Bác sĩ khám ảnh 5 tiêu chí + tự chữa 1 chạm & kiểm tra Bản đồ nhiệt",
    toolId: "audit-heatmap-guard",
    toolLabel: "Khám Ảnh Sàn & Nhiệt",
    caption: (k, b, h) =>
      `Ảnh thật 100% tại ${b} — nhìn là muốn chốt ngay ${k.heroItemSample} (${k.priceSample})!\nĐặt hàng ngay hôm nay: ${h}.`,
  },
  {
    day: 3,
    dayTag: "Thứ 4 · Giờ vàng",
    postTime: "11:15",
    goal: "upsell",
    title: (k) => `Chốt kèo trưa: ${k.comboSample}`,
    visualBrief: () => "Làm thẻ So sánh giá mua lẻ vs mua Combo tiết kiệm rõ ràng",
    toolId: "live-compare-social",
    toolLabel: "So Sánh Giá & Bài Đăng",
    caption: (k, b, h) =>
      `Rủ đồng nghiệp chốt ngay ${k.comboSample} tại ${b} — tiết kiệm hơn hẳn mua lẻ!\nGọi/Zalo ${h} giao hỏa tốc trong tích tắc.`,
  },
  {
    day: 4,
    dayTag: "Thứ 5 · Video ngắn",
    postTime: "19:30",
    goal: "new-traffic",
    title: (k) => `Ảnh động bốc khói / lấp lánh cho ${k.heroItemSample}`,
    visualBrief: () => "Thổi khói nóng / ánh sáng lấp lánh 2.5D xuất Video 5s đăng Reels & TikTok",
    toolId: "live-motion-realspace",
    toolLabel: "Ảnh Động Khói 3D",
    caption: (k, b, h) =>
      `Cận cảnh ${k.heroItemSample} khiến khách nhà ${b} mê mẩn suốt tuần qua!\nChỉ ${k.priceSample} — Nhắn tin ${b} hoặc gọi ${h} nhé.`,
  },
  {
    day: 5,
    dayTag: "Thứ 6 · Feedback 5★",
    postTime: "15:30",
    goal: "retention",
    title: () => "Đăng Feedback khen thật từ khách (đã che mờ SĐT)",
    visualBrief: () => "Đóng khung Feedback 5★ + dùng bút làm mờ thông tin riêng tư khách hàng",
    toolId: "social-proof-depth",
    toolLabel: "Feedback 5★ & Chữ Ẩn",
    caption: (k, b, h) =>
      `Cảm ơn khách yêu đã tin tưởng ${b}!\nMỗi lời khen cho ${k.heroItemSample} là động lực để quán phục vụ tốt hơn mỗi ngày. Đặt ngay: ${h}.`,
  },
  {
    day: 6,
    dayTag: "Thứ 7 · Cuối tuần",
    postTime: "09:00",
    goal: "upsell",
    title: (k) => `Cuối tuần thả ga với ${k.comboSample}`,
    visualBrief: () => "Tạo Album Facebook 4–5 ảnh đồng bộ khung sale nổi bật",
    toolId: "shop-batch-fb",
    toolLabel: "Khung Sàn & Album FB",
    caption: (k, b, h) =>
      `Cuối tuần này hẹn nhau ở ${b} nhé!\n${k.headlineSample} — đặc biệt có ${k.comboSample} cực hời. Liên hệ: ${h}.`,
  },
  {
    day: 7,
    dayTag: "Chủ Nhật · Quà VIP",
    postTime: "19:00",
    goal: "retention",
    title: () => "Tặng mã Voucher giảm giá cho khách đặt lại tuần sau",
    visualBrief: () => "Xuất lô 20 Voucher QR riêng biệt in A4 hoặc gửi ảnh trực tiếp qua Zalo",
    toolId: "voucher",
    toolLabel: "Voucher Hàng Loạt",
    caption: (k, b, h) =>
      `Quà Chủ Nhật từ ${b}: Nhắn tin nhận ngay Voucher ưu đãi cho tuần mới!\nSố lượng có hạn — Inbox ngay hoặc gọi ${h}.`,
  },
  {
    day: 8,
    dayTag: "Thứ 2 · Menu / Bảng giá",
    postTime: "08:30",
    goal: "upsell",
    title: () => "Cập nhật Menu / Bảng giá gọn đẹp dễ chốt đơn",
    visualBrief: () => "Dàn trang Menu A4 / ảnh bảng giá 300 DPI kèm QR đặt hàng nhanh",
    toolId: "menu-label-print",
    toolLabel: "Menu & Tem Nhãn In",
    caption: (k, b, h) =>
      `Gửi cả nhà bảng giá mới nhất tại ${b} để chọn nhanh trong 3 giây!\nMón bán chạy nhất: ${k.heroItemSample} (${k.priceSample}). Hotline: ${h}.`,
  },
  {
    day: 9,
    dayTag: "Thứ 3 · Chống trộm ảnh",
    postTime: "11:00",
    goal: "new-traffic",
    title: () => "Đóng thủy vân tàng hình & dấu logo cho bộ ảnh mới",
    visualBrief: () => "Nhúng chữ ký bản quyền tàng hình PNG để chống đối thủ lấy cắp ảnh shop",
    toolId: "audit-heatmap-guard",
    toolLabel: "Chống Trộm Tàng Hình",
    caption: (k, b, h) =>
      `Hàng chuẩn xịn từ ${b} — cam kết hình ảnh thật 100%, nhận hàng kiểm tra thoải mái!\nChốt đơn ngay: ${h}.`,
  },
  {
    day: 10,
    dayTag: "Thứ 4 · Chuẩn sàn Mall",
    postTime: "14:00",
    goal: "new-traffic",
    title: () => "Chuẩn hóa loạt ảnh sản phẩm nền sạch chuẩn Mall",
    visualBrief: () => "Căn giữa tự động hàng loạt ảnh sản phẩm 1:1 tải 1 gói ZIP up Shopee/TikTok",
    toolId: "mall-liquify-ads",
    toolLabel: "Chuẩn Mall & Ads",
    caption: (k, b, h) =>
      `Lên kệ loạt sản phẩm mới cực xịn tại ${b}!\nGhé gian hàng săn ngay ${k.heroItemSample} chỉ ${k.priceSample}. Hotline: ${h}.`,
  },
  {
    day: 11,
    dayTag: "Thứ 5 · Livestream",
    postTime: "19:45",
    goal: "flash-sale",
    title: () => "Lên sóng Livestream săn deal giờ vàng",
    visualBrief: () => "Xuất khung Livestream 9:16 trong suốt PNG gắn sẵn giá sốc & mã freeship",
    toolId: "live-compare-social",
    toolLabel: "Khung Livestream 9:16",
    caption: (k, b, h) =>
      `20H TỐI NAY ${b} LÊN LIVE SĂN DEAL SỐC!\n${k.headlineSample} — đặt lịch nhắc ngay kẻo lỡ suất quà tặng. Hotline: ${h}.`,
  },
  {
    day: 12,
    dayTag: "Thứ 6 · Video Reel",
    postTime: "18:00",
    goal: "new-traffic",
    title: () => "Dựng Video Reel 9:16 từ 5 ảnh bán chạy nhất tuần",
    visualBrief: () => "Ghép 5 ảnh đẹp thành Video TikTok/Reels có chuyển cảnh mượt & chữ giá nổi",
    toolId: "reel-maker",
    toolLabel: "Video Reel 9:16",
    caption: (k, b, h) =>
      `Top 5 lựa chọn khách đặt nhiều nhất tuần này tại ${b}!\nBạn đã thử ${k.heroItemSample} chưa? Nhắn tin ${h} đặt ngay nhé.`,
  },
  {
    day: 13,
    dayTag: "Thứ 7 · Bao bì 3D",
    postTime: "10:00",
    goal: "retention",
    title: () => "Khoe diện mạo bao bì đồng bộ thương hiệu xịn sò",
    visualBrief: () => "Ghép logo 3D lên ly / túi giấy / hộp giao hàng tải trọn bộ ảnh trưng bày",
    toolId: "packaging-mockup-3d",
    toolLabel: "Mockup Bao Bì 3D",
    caption: (k, b, h) =>
      `Chỉn chu từ chất lượng bên trong tới từng chiếc túi, chiếc hộp mang tên ${b}!\nĐặt làm quà tặng hay dùng mỗi ngày đều sang. Gọi ${h}.`,
  },
  {
    day: 14,
    dayTag: "Chủ Nhật · Giữa tháng",
    postTime: "19:30",
    goal: "flash-sale",
    title: () => "Nhá hàng Deal Giữa Tháng ngày 15",
    visualBrief: () => "Thiết kế Poster đếm ngược ngày 15 với tem Sale ngôi sao nổi bật",
    toolId: "pro-canvas-composer",
    toolLabel: "Thiết Kế Tự Do Pro",
    caption: (k, b, h) =>
      `ĐẾM NGƯỢC DEAL GIỮA THÁNG 15 TẠI ${b}!\n${k.headlineSample} — Lưu bài ngay và nhắn ${h} giữ suất sớm nhất!`,
  },
  {
    day: 15,
    dayTag: "NGÀY 15 · SALE GIỮA THÁNG",
    postTime: "08:00",
    goal: "flash-sale",
    title: (k) => `Bùng nổ Ngày 15: ${k.headlineSample}`,
    visualBrief: () => "Xuất trọn bộ 8 ấn phẩm đồng bộ (1:1, Story, Bìa, Live, Voucher, Tem) trong 1 chạm",
    toolId: "campaign-autopilot",
    toolLabel: "Chiến Dịch 1 Chạm",
    caption: (k, b, h) =>
      `BÙNG NỔ SALE GIỮA THÁNG 15 DUY NHẤT HÔM NAY TẠI ${b}!\n${k.headlineSample}\nÁp dụng cho cả ${k.heroItemSample} (${k.priceSample}) và ${k.comboSample}.\nChốt đơn ngay: ${h}!`,
  },
  {
    day: 16,
    dayTag: "Thứ 3 · Chăm đơn Zalo",
    postTime: "11:30",
    goal: "retention",
    title: () => "Gửi ảnh Bill xác nhận đơn có QR chuyển khoản chuyên nghiệp",
    visualBrief: () => "Tạo ảnh hóa đơn mini kèm mã VietQR chuyển khoản nhanh gửi khách qua Zalo",
    toolId: "catalog-bill-seal",
    toolLabel: "Catalog PDF & Bill Zalo",
    caption: (k, b, h) =>
      `Đặt hàng tại ${b} cực nhanh — xác nhận rõ ràng, giao chuẩn giờ, thanh toán QR 1 chạm!\nCần đặt ngay gọi ${h}.`,
  },
  {
    day: 17,
    dayTag: "Thứ 4 · Tem giá hàng loạt",
    postTime: "09:30",
    goal: "upsell",
    title: () => "Dán Excel in loạt Tem giá kệ / Thẻ sản phẩm đồng bộ",
    visualBrief: () => "Copy bảng giá từ Excel xuất ngay hàng chục tem kệ & thẻ 1:1 ra PDF A4 / ZIP",
    toolId: "bulk-excel-tables",
    toolLabel: "Hàng Loạt Excel & QR Bàn",
    caption: (k, b, h) =>
      `Giá niêm yết minh bạch, ưu đãi rõ ràng trên từng sản phẩm tại ${b}!\nGhé cửa hàng hoặc nhắn ${h} để nhận tư vấn nhanh.`,
  },
  {
    day: 18,
    dayTag: "Thứ 5 · Câu chuyện quán",
    postTime: "20:00",
    goal: "retention",
    title: () => "Đăng chuỗi Carousel 4 slide kể câu chuyện / bí quyết làm nghề",
    visualBrief: () => "Thiết kế Carousel 4 ảnh trượt liền mạch tăng thời gian giữ chân người đọc",
    toolId: "carousel",
    toolLabel: "Carousel Trượt Liền",
    caption: (k, b, h) =>
      `Lướt sang trái để xem bí quyết làm nên ${k.heroItemSample} chuẩn vị tại ${b}!\n${k.taglineSample}. Đặt thử ngay: ${h}.`,
  },
  {
    day: 19,
    dayTag: "Thứ 6 · Standee QR bàn",
    postTime: "14:30",
    goal: "upsell",
    title: () => "Làm mới Standee QR gọi món tại bàn & đánh giá 5★ Google Maps",
    visualBrief: () => "Xuất loạt Standee QR Bàn 01→20 hoặc Standee VietQR + Đánh giá 5★",
    toolId: "bulk-excel-tables",
    toolLabel: "QR Bàn 01→50",
    caption: (k, b, h) =>
      `Ghé ${b} cuối tuần này: Quét QR ngay tại bàn — gọi món nhanh, xem ưu đãi liền tay!\nĐặt bàn / đặt hàng: ${h}.`,
  },
  {
    day: 20,
    dayTag: "Thứ 7 · Ướm không gian thật",
    postTime: "10:30",
    goal: "new-traffic",
    title: () => "Ướm Poster khuyến mãi / Biển mới lên góc quán thật",
    visualBrief: () => "Dùng phối cảnh 4 góc ướm poster lên tường quán thật để duyệt trước khi in",
    toolId: "live-motion-realspace",
    toolLabel: "Ướm Quán Thật 4 Góc",
    caption: (k, b, h) =>
      `Góc check-in mới tinh tại ${b} đã lên sóng cho cuối tuần này!\nGhé chơi và thưởng thức ${k.heroItemSample} nhé. Hotline: ${h}.`,
  },
  {
    day: 21,
    dayTag: "Chủ Nhật · Mini-Game",
    postTime: "19:30",
    goal: "new-traffic",
    title: () => "Tổ chức Mini-Game bình luận nhận quà cuối tuần",
    visualBrief: () => "Chọn mẫu bài đăng Mini-Game kéo tương tác tự nhiên cho Fanpage",
    toolId: "live-compare-social",
    toolLabel: "Mẫu Bài Đăng Hằng Ngày",
    caption: (k, b, h) =>
      `MINI-GAME CUỐI TUẦN TẠI ${b}!\nBình luận 2 số may mắn + tag 1 người bạn để nhận ngay ${k.heroItemSample} miễn phí!\nCông bố kết quả 20h ngày mai. Hotline: ${h}.`,
  },
  {
    day: 22,
    dayTag: "Thứ 2 · Tri ân VIP",
    postTime: "09:00",
    goal: "retention",
    title: () => "Gửi Thiệp Mời / Ưu đãi mang tên riêng từng khách quen",
    visualBrief: () => "Dán danh sách tên khách VIP từ Excel xuất hàng loạt Thiệp mời tên riêng .ZIP",
    toolId: "bulk-excel-tables",
    toolLabel: "Thiệp VIP Tên Riêng",
    caption: (k, b, h) =>
      `${b} gửi tặng đặc quyền dành riêng cho khách hàng thân thiết tuần cuối tháng!\nNhắn tin để nhận ưu đãi riêng của bạn: ${h}.`,
  },
  {
    day: 23,
    dayTag: "Thứ 3 · Gửi Catalog sỉ/nhóm",
    postTime: "13:30",
    goal: "upsell",
    title: () => "Xuất file Catalog PDF báo giá gửi khách đặt nhóm / công ty",
    visualBrief: () => "Gom 6–12 ảnh sản phẩm thành 1 file Catalog PDF chuyên nghiệp gửi Zalo 1 chạm",
    toolId: "catalog-bill-seal",
    toolLabel: "Catalog PDF Báo Giá",
    caption: (k, b, h) =>
      `Nhận đặt số lượng lớn cho văn phòng / sự kiện với chiết khấu siêu tốt tại ${b}!\nNhắn ${h} để nhận ngay Catalog báo giá PDF chi tiết.`,
  },
  {
    day: 24,
    dayTag: "Thứ 4 · Thẻ tích điểm",
    postTime: "16:00",
    goal: "retention",
    title: () => "Kích hoạt chương trình Thẻ tích điểm 10 lần tặng 1",
    visualBrief: () => "Thiết kế Thẻ tích điểm 2 mặt chuẩn in 300 DPI có đường xén gọn đẹp",
    toolId: "print-card",
    toolLabel: "Danh Thiếp & Tích Điểm",
    caption: (k, b, h) =>
      `Khách quen ${b} đừng quên mang thẻ tích điểm nhé — tích đủ nhận ngay quà miễn phí!\nMở thẻ hoàn toàn miễn phí ngay hôm nay: ${h}.`,
  },
  {
    day: 25,
    dayTag: "NGÀY LƯƠNG VỀ · 25",
    postTime: "11:00",
    goal: "flash-sale",
    title: (k) => `Lương về tự thưởng: ${k.comboSample}`,
    visualBrief: () => "Làm ảnh Banner quảng cáo 1:1 & Story 9:16 bùng nổ ngày 25 lương về",
    toolId: "campaign-autopilot",
    toolLabel: "Chiến Dịch 1 Chạm",
    caption: (k, b, h) =>
      `TING TING LƯƠNG VỀ — TỰ THƯỞNG NGAY ${k.comboSample} TẠI ${b}!\n${k.headlineSample} áp dụng từ hôm nay đến hết tuần. Chốt ngay: ${h}!`,
  },
  {
    day: 26,
    dayTag: "Thứ 6 · Làm đẹp màu ảnh",
    postTime: "15:00",
    goal: "new-traffic",
    title: () => "Chỉnh đồng bộ màu sắc bộ ảnh sản phẩm đăng Instagram / FB",
    visualBrief: () => "Học màu từ ảnh mẫu (LUT) + cắt 1 chạm ra 5 tỷ lệ MXH chuẩn nét",
    toolId: "photo-grading",
    toolLabel: "LUT & Cắt 5 Tỷ Lệ",
    caption: (k, b, h) =>
      `Góc nhìn tinh tế tại ${b} — từng chi tiết nhỏ đều được chăm chút kỹ lưỡng.\nĐặt ngay ${k.heroItemSample} (${k.priceSample}): ${h}.`,
  },
  {
    day: 27,
    dayTag: "Thứ 7 · Đánh giá 5★",
    postTime: "10:00",
    goal: "retention",
    title: () => "Kêu gọi khách quét QR đánh giá 5★ Google Maps nhận quà",
    visualBrief: () => "Tạo Standee QR đánh giá Google Maps 5★ đặt ngay quầy thu ngân",
    toolId: "vietqr",
    toolLabel: "VietQR & Đánh Giá 5★",
    caption: (k, b, h) =>
      `Chỉ 10 giây đánh giá 5★ cho ${b} trên Google Maps — nhận ngay quà tặng nhỏ xinh tại quầy!\nCảm ơn cả nhà luôn đồng hành. Hotline: ${h}.`,
  },
  {
    day: 28,
    dayTag: "Chủ Nhật · Bio-Link Menu",
    postTime: "17:30",
    goal: "upsell",
    title: () => "Cập nhật trang Bio-Link đặt món gắn lên TikTok & Fanpage",
    visualBrief: () => "Xuất trang Bio-Link 1 file HTML sạch có nút Zalo, GrabFood, Shopee & Maps",
    toolId: "bio-link",
    toolLabel: "Bio-Link & Menu Web",
    caption: (k, b, h) =>
      `Bấm 1 link duy nhất để xem trọn bộ menu & ưu đãi mới nhất của ${b}!\nHỗ trợ giao tận nơi siêu tốc qua hotline ${h}.`,
  },
  {
    day: 29,
    dayTag: "Ngày 29 · Xả kho / Hẹn Deal",
    postTime: "19:30",
    goal: "flash-sale",
    title: () => "Mở đặt trước Deal Cuối Tháng số lượng giới hạn",
    visualBrief: () => "Dựng Video động khói/lấp lánh 9:16 đếm ngược 24h cuối tháng",
    toolId: "live-motion-realspace",
    toolLabel: "Ảnh Động Khói 3D",
    caption: (k, b, h) =>
      `CHỈ CÒN 24 GIỜ CUỐI THÁNG TẠI ${b}!\nĐặt trước ${k.comboSample} hôm nay để giữ trọn ưu đãi cuối tháng. Nhắn ngay: ${h}.`,
  },
  {
    day: 30,
    dayTag: "NGÀY 30 · CHỐT DOANH SỐ",
    postTime: "08:30",
    goal: "flash-sale",
    title: (k) => `Chốt sổ cuối tháng: ${k.headlineSample}`,
    visualBrief: () => "Xuất trọn gói 8 ấn phẩm Chốt Sale Cuối Tháng + thay ảnh bìa Fanpage đồng bộ",
    toolId: "campaign-autopilot",
    toolLabel: "Chiến Dịch 1 Chạm",
    caption: (k, b, h) =>
      `NGÀY CUỐI THÁNG CHỐT DEAL LỚN NHẤT TẠI ${b}!\n${k.headlineSample} — Cảm ơn khách hàng đã đồng hành suốt 30 ngày qua.\nĐặt ngay trước 22h hôm nay: ${h}!`,
  },
];

export function get30DayCalendarForIndustry(
  kitId: IndustryKitId,
  brandName?: string,
  hotline?: string
): GrowthCalendarDay[] {
  const kit = getIndustryKitById(kitId);
  const safeBrand = (brandName || "").trim() || kit.brandSample;
  const safeHotline = (hotline || "").trim() || kit.hotlineSample;

  return CALENDAR_BLUEPRINTS.map((bp) => ({
    day: bp.day,
    week: (bp.day <= 7 ? 1 : bp.day <= 14 ? 2 : bp.day <= 21 ? 3 : 4) as 1 | 2 | 3 | 4,
    dayTag: bp.dayTag,
    postTime: bp.postTime,
    goal: bp.goal,
    goalLabel: GOAL_LABELS[bp.goal],
    title: bp.title(kit),
    visualBrief: bp.visualBrief(kit),
    toolId: bp.toolId,
    toolLabel: bp.toolLabel,
    caption: bp.caption(kit, safeBrand, safeHotline),
  }));
}

export function loadCalendarDoneDays(kitId: IndustryKitId): number[] {
  try {
    const raw = window.localStorage.getItem(CALENDAR_DONE_STORAGE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, number[]>;
    return Array.isArray(map[kitId]) ? map[kitId] : [];
  } catch {
    return [];
  }
}

export function toggleCalendarDoneDay(kitId: IndustryKitId, day: number): number[] {
  try {
    const raw = window.localStorage.getItem(CALENDAR_DONE_STORAGE_KEY);
    const map: Record<string, number[]> = raw ? (JSON.parse(raw) as Record<string, number[]>) : {};
    const cur = Array.isArray(map[kitId]) ? map[kitId] : [];
    const next = cur.includes(day)
      ? cur.filter((d) => d !== day)
      : [...cur, day].sort((a, b) => a - b);
    map[kitId] = next;
    window.localStorage.setItem(CALENDAR_DONE_STORAGE_KEY, JSON.stringify(map));
    return next;
  } catch {
    return [];
  }
}

export function export30DayCalendarCsv(
  days: GrowthCalendarDay[],
  brandName: string,
  kitName: string
): void {
  const headers = [
    "Ngày",
    "Nhịp đăng",
    "Giờ vàng",
    "Mục tiêu",
    "Chủ đề bài đăng",
    "Xưởng gợi ý",
    "Hướng dẫn làm hình",
    "Caption mẫu sẵn sàng đăng",
  ];
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const rows = [
    headers.map(escapeCsv).join(","),
    ...days.map((d) =>
      [
        `Ngày ${d.day}`,
        d.dayTag,
        d.postTime,
        d.goalLabel,
        d.title,
        d.toolLabel,
        d.visualBrief,
        d.caption,
      ]
        .map(escapeCsv)
        .join(",")
    ),
  ];
  const blob = new Blob(["\uFEFF" + rows.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const slug = (brandName || kitName || "shop")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  downloadBlobFile(blob, `lich-dang-bai-30-ngay-${slug || "shop"}.csv`);
}

/* ============================================================================
 * LOCAL TOOL USAGE TRACKER (SURFACES REAL TOP 5 MOST-USED STUDIOS AT SHOP)
 * ============================================================================ */

export function recordToolUsage(toolId: ToolkitTabId): ToolUsageEntry[] {
  try {
    const raw = window.localStorage.getItem(TOOL_USAGE_STORAGE_KEY);
    const map: Record<string, ToolUsageEntry> = raw
      ? (JSON.parse(raw) as Record<string, ToolUsageEntry>)
      : {};
    const prev = map[toolId];
    map[toolId] = {
      id: toolId,
      count: (prev?.count ?? 0) + 1,
      lastUsedAt: Date.now(),
    };
    window.localStorage.setItem(TOOL_USAGE_STORAGE_KEY, JSON.stringify(map));
    return Object.values(map).sort((a, b) => b.count - a.count || b.lastUsedAt - a.lastUsedAt);
  } catch {
    return [];
  }
}

export function loadTopUsedTools(limitCount = 5): ToolUsageEntry[] {
  try {
    const raw = window.localStorage.getItem(TOOL_USAGE_STORAGE_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, ToolUsageEntry>;
    return Object.values(map)
      .filter((e) => e && typeof e.count === "number" && e.count > 0)
      .sort((a, b) => b.count - a.count || b.lastUsedAt - a.lastUsedAt)
      .slice(0, limitCount);
  } catch {
    return [];
  }
}

export function clearToolUsageStats(): void {
  try {
    window.localStorage.removeItem(TOOL_USAGE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
