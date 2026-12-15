import type { AppLang } from "./i18n";

export type ToolkitCategoryId = "photo-pro" | "video-social" | "commerce-print" | "brand-web";

export type ToolkitTabId =
  | "pro-photo-lab"
  | "color-relight"
  | "product-photo"
  | "photo-grading"
  | "logo-lab"
  | "batch-watermark"
  | "reel-maker"
  | "art-collage-id"
  | "carousel"
  | "banner"
  | "sticker"
  | "vietqr"
  | "voucher"
  | "print-card"
  | "poster"
  | "pdf-poster"
  | "identity-campaign"
  | "bio-link"
  | "brand-sheet"
  | "favicon"
  | "embed"
  | "menu-label-print"
  | "shop-batch-fb"
  | "social-proof-depth";

export interface ToolkitCategoryMeta {
  id: ToolkitCategoryId;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
}

export interface ToolkitItemMeta {
  id: ToolkitTabId;
  category: ToolkitCategoryId;
  labelVi: string;
  labelEn: string;
  shortDescVi: string;
  shortDescEn: string;
  keywords: string;
}

export const TOOLKIT_CATEGORIES: ToolkitCategoryMeta[] = [
  {
    id: "photo-pro",
    labelVi: "Xử lý ảnh Pro",
    labelEn: "Pro Photo",
    descVi: "Phòng tối RAW, học màu LUT, đèn 3D, chụp sản phẩm & vector",
    descEn: "Darkroom, Color Match, 3D Light, Product Photo & SVG",
  },
  {
    id: "video-social",
    labelVi: "Video & MXH",
    labelEn: "Video & Social",
    descVi: "Khung sàn Shopee, Foodie, Album FB, Video Reel & Ảnh thẻ",
    descEn: "Shopee Frames, Foodie, FB Albums, 9:16 Reels & ID Photos",
  },
  {
    id: "commerce-print",
    labelVi: "Bán hàng & In ấn",
    labelEn: "Sales & Print",
    descVi: "Menu 300 DPI, Tem ly/Mã vạch, VietQR 5★, Voucher & PDF",
    descEn: "300 DPI Menus, Cup/Barcode Labels, VietQR, Vouchers & PDF",
  },
  {
    id: "brand-web",
    labelVi: "Thương hiệu & Web",
    labelEn: "Brand & Web",
    descVi: "Feedback 5★, Bảng Size, Chữ Ẩn, Chữ ký Gmail & Bio-Link",
    descEn: "Social Proof, Size Charts, Depth Text, Bio-Link & Brand Book",
  },
];

export const TOOLKIT_CATALOG: ToolkitItemMeta[] = [
  // 1. Xử lý ảnh Pro (6)
  {
    id: "pro-photo-lab",
    category: "photo-pro",
    labelVi: "Phòng tối Pro",
    labelEn: "Pro Photo Lab",
    shortDescVi: "Histogram, Tone Curve, HSL 8 màu, Clone Stamp, Nắn 4 góc, Blend Modes",
    shortDescEn: "Histogram, Tone Curves, 8-Ch HSL, Clone Stamp, Warp & Blend Modes",
    keywords: "photoshop lightroom histogram tone curve hsl clone stamp warp blend denoise b&w",
  },
  {
    id: "color-relight",
    category: "photo-pro",
    labelVi: "Học màu LUT & Đèn 3D",
    labelEn: "Color LUT & 3D Light",
    shortDescVi: "Học màu từ ảnh mẫu, xuất .CUBE 3D LUT, đổi màu 6 Colorway & chiếu đèn 3D",
    shortDescEn: "CIE Lab Color Transfer, .CUBE 3D LUT, 6 Colorways & 3D Relighting",
    keywords: "lut cube color transfer colorway doi mau ao den 3d relight studio lamp",
  },
  {
    id: "product-photo",
    category: "photo-pro",
    labelVi: "Chụp sản phẩm",
    labelEn: "Product Photo",
    shortDescVi: "Tách nền Photoroom, xóa vật thể Magic Retouch, nền sàn Shopee/GrabFood",
    shortDescEn: "Cutout, Magic Retouch eraser, DSLR blur & marketplace studio templates",
    keywords: "photoroom san pham tach nen shopee grabfood flash sale xoa vat the",
  },
  {
    id: "photo-grading",
    category: "photo-pro",
    labelVi: "LUT, Cắt 5 tỷ lệ & WebP",
    labelEn: "LUT, Multi-Crop & WebP",
    shortDescVi: "Chỉnh màu loạt ảnh, nén nhẹ WebP/JPG & cắt 1 chạm ra 5 tỷ lệ MXH",
    shortDescEn: "Batch color LUT grading, WebP compression & 5-ratio smart crop",
    keywords: "webp nen anh cat 5 ty le lut batch zip",
  },
  {
    id: "logo-lab",
    category: "photo-pro",
    labelVi: "Vector SVG & Nâng nét",
    labelEn: "Vector SVG & Upscale",
    shortDescVi: "Chuyển logo ảnh mờ sang SVG vector, phóng nét 4x & đổi bảng màu thương hiệu",
    shortDescEn: "Bitmap-to-SVG vectorizer, 4x smart upscale & palette recolor",
    keywords: "svg vector upscale 4x nang net logo recolor",
  },
  {
    id: "batch-watermark",
    category: "photo-pro",
    labelVi: "Đóng dấu loạt (.ZIP)",
    labelEn: "Batch Watermark",
    shortDescVi: "Đóng dấu bản quyền logo lên hàng loạt ảnh sản phẩm và tải gọn gói ZIP",
    shortDescEn: "Apply brand logo watermark across multiple product photos in one ZIP",
    keywords: "watermark dong dau ban quyen zip",
  },

  // 2. Video & MXH (6)
  {
    id: "shop-batch-fb",
    category: "video-social",
    labelVi: "Khung Sàn, Foodie & Album FB",
    labelEn: "Shop Frames, Foodie & FB",
    shortDescVi: "Đóng khung Shopee/TikTok hàng loạt ZIP, lọc màu đồ ăn Foodie & bố cục Album FB 4–5 ảnh",
    shortDescEn: "Batch Shopee/TikTok sale frames, Foodie Glow filter & 4–5 photo FB album ZIP",
    keywords: "shopee tiktok shop grabfood khung sale hang loat foodie do an album facebook 4 anh 5 anh zip",
  },
  {
    id: "reel-maker",
    category: "video-social",
    labelVi: "Video Reel 9:16",
    labelEn: "9:16 Reel Maker",
    shortDescVi: "Biến 3–12 ảnh thành Video TikTok/Reels có Ken Burns, chuyển cảnh & nhạc nền",
    shortDescEn: "Turn 3–12 photos into 9:16 Ken Burns video reels with captions & music",
    keywords: "video reel tiktok shorts capcut slideshow ken burns nhac mp3",
  },
  {
    id: "art-collage-id",
    category: "video-social",
    labelVi: "In Nghệ thuật, Collage & Ảnh thẻ",
    labelEn: "Art Print, Collage & ID",
    shortDescVi: "Khử ám màu, Duotone/Risograph, Collage 4K, Ảnh thẻ 3×4/4×6 & Lưới 9 ô IG",
    shortDescEn: "AWB, Duotone/Halftone/Riso, 4K Collage, 300 DPI ID Photos & IG 3x3 Grid",
    keywords: "anh the 3x4 4x6 visa 300 dpi instagram 9 o collage lookbook before after risograph halftone duotone",
  },
  {
    id: "carousel",
    category: "video-social",
    labelVi: "Carousel trượt liền",
    labelEn: "Social Carousel",
    shortDescVi: "Thiết kế chuỗi 3–5 slide nối liền nhau cho Facebook/Instagram và cắt sẵn ZIP",
    shortDescEn: "Design seamless 3–5 slide panoramic carousels sliced into ZIP",
    keywords: "carousel slide luot instagram facebook",
  },
  {
    id: "banner",
    category: "video-social",
    labelVi: "Ảnh bìa FB / YouTube",
    labelEn: "Social Covers",
    shortDescVi: "Tạo ảnh bìa Fanpage, YouTube Channel Art & Zalo OA chuẩn khung an toàn",
    shortDescEn: "Facebook, YouTube & Zalo cover banners with safe-zone layout",
    keywords: "anh bia cover facebook youtube zalo banner",
  },
  {
    id: "sticker",
    category: "video-social",
    labelVi: "Sticker 512 Zalo/Tele",
    labelEn: "Sticker 512",
    shortDescVi: "Xuất bộ sticker viền trắng 512×512 trong suốt cho Zalo, Telegram & iMessage",
    shortDescEn: "Transparent 512px die-cut stickers for Zalo & Telegram",
    keywords: "sticker 512 zalo telegram vien trang",
  },

  // 3. Bán hàng & In ấn (6)
  {
    id: "menu-label-print",
    category: "commerce-print",
    labelVi: "Menu Quán & Tem Nhãn In",
    labelEn: "Menu & Label Print",
    shortDescVi: "Thiết kế Menu A4/TV 300 DPI + PDF, Tem dán ly tròn, Tem mã vạch Barcode & Thẻ Cảm Ơn A4",
    shortDescEn: "300 DPI A4/TV Menu + PDF, cup stickers, barcode price tags & thank-you A4 sheets",
    keywords: "menu quan bang gia a4 tv pdf tem dan ly tra sua ma vach barcode the cam on thank you card decal",
  },
  {
    id: "vietqr",
    category: "commerce-print",
    labelVi: "VietQR & Đánh giá 5★",
    labelEn: "VietQR & 5★ QR",
    shortDescVi: "Standee chuyển khoản VietQR chuẩn NAPAS, QR đánh giá Google Maps 5★, Zalo & Wi-Fi",
    shortDescEn: "NAPAS VietQR checkout standee, Google 5-star review, Zalo, Wi-Fi & vCard QR",
    keywords: "vietqr ngan hang chuyen khoan standee danh gia 5 sao google maps wifi vcard",
  },
  {
    id: "voucher",
    category: "commerce-print",
    labelVi: "Voucher hàng loạt",
    labelEn: "Batch Vouchers",
    shortDescVi: "Tạo 6–50 mã phiếu giảm giá QR riêng biệt, xếp tờ in A4 300 DPI + file Excel CSV",
    shortDescEn: "Generate 6–50 serialized QR coupons on 300 DPI A4 sheets + CSV tracker",
    keywords: "voucher coupon ma giam gia a4 in an csv excel",
  },
  {
    id: "pdf-poster",
    category: "commerce-print",
    labelVi: "Ghép PDF, EXIF & Poster",
    labelEn: "PDF, EXIF & Poster",
    shortDescVi: "Ghép nhiều ảnh thành 1 file PDF, xóa sạch tọa độ GPS/EXIF & kéo thả Poster Canva mini",
    shortDescEn: "Multi-image PDF 1.4 merger, GPS/EXIF stripper & interactive mini-Canva poster",
    keywords: "pdf ghep anh menu bao gia exif gps xoa metadata canva poster",
  },
  {
    id: "print-card",
    category: "commerce-print",
    labelVi: "Danh thiếp & Tích điểm",
    labelEn: "Business & Loyalty Card",
    shortDescVi: "Thiết kế Namecard 2 mặt & Thẻ tích điểm 10 ly chuẩn in 300 DPI có đường xén",
    shortDescEn: "Double-sided business cards & 10-stamp loyalty cards at 300 DPI",
    keywords: "danh thiep namecard the tich diem in an",
  },
  {
    id: "poster",
    category: "commerce-print",
    labelVi: "Poster & Wi-Fi QR",
    labelEn: "Poster & Wi-Fi QR",
    shortDescVi: "Standee để bàn Wi-Fi tự kết nối, bảng khai trương & thông báo khuyến mãi tại quán",
    shortDescEn: "Tabletop Wi-Fi QR standee & in-store promo posters",
    keywords: "poster standee wifi qr khai truong",
  },

  // 4. Thương hiệu & Web (6)
  {
    id: "social-proof-depth",
    category: "brand-web",
    labelVi: "Feedback, Bảng Size & Chữ Ẩn",
    labelEn: "Feedback, Size & Depth",
    shortDescVi: "Ảnh Feedback 5★ kèm bút che mờ SĐT, đo kích thước/Bảng Size & chữ ẩn sau sản phẩm + phản chiếu",
    shortDescEn: "5-star feedback cards with privacy blur brush, spec/size chart & text behind subject",
    keywords: "feedback khach hang che mo sdt mosaic bang size do kich thuoc chu an sau san pham phan chieu",
  },
  {
    id: "identity-campaign",
    category: "brand-web",
    labelVi: "Chữ ký, Thẻ NV & Khung",
    labelEn: "Email, Badge & Frame",
    shortDescVi: "Chữ ký Email dán thẳng Gmail, Thẻ đeo nhân viên 300 DPI, Khung Avatar & Thiệp lễ",
    shortDescEn: "Gmail HTML email signature, 300 DPI staff ID badges, avatar frames & holiday cards",
    keywords: "chu ky email gmail outlook the nhan vien bang ten khung avatar thiep nghi le",
  },
  {
    id: "bio-link",
    category: "brand-web",
    labelVi: "Bio-Link & Menu Web",
    labelEn: "Bio-Link & Menu",
    shortDescVi: "Tạo trang Bio-Link đặt món & giới thiệu quán 1 file HTML sạch gắn mã QR",
    shortDescEn: "Single-file HTML Bio-Link & digital menu page with QR",
    keywords: "bio link menu dien tu landing page html",
  },
  {
    id: "brand-sheet",
    category: "brand-web",
    labelVi: "Brand Book (Word)",
    labelEn: "Brand Book (Word)",
    shortDescVi: "Xuất hồ sơ nhận diện thương hiệu (màu sắc, logo, font, quy chuẩn) ra file Word .DOC",
    shortDescEn: "Export complete brand guidelines document to Word .DOC",
    keywords: "brand book guidline ho so thuong hieu word doc",
  },
  {
    id: "favicon",
    category: "brand-web",
    labelVi: "Avatar, Favicon & Thumb",
    labelEn: "Avatar, Favicon & Thumb",
    shortDescVi: "Đóng gói đủ bộ ảnh đại diện, icon web Favicon & ảnh thu nhỏ chia sẻ link OG",
    shortDescEn: "Complete avatar, website favicon & OpenGraph social thumbnail kit",
    keywords: "avatar favicon icon web og thumbnail",
  },
  {
    id: "embed",
    category: "brand-web",
    labelVi: "Mã nhúng Web",
    labelEn: "Web Embed",
    shortDescVi: "Lấy mã HTML/SVG nhúng trực tiếp logo động vào website, Ladipage hoặc Haravan",
    shortDescEn: "Embed animated logo widget directly into any website",
    keywords: "embed ma nhung web html iframe ladipage",
  },
];

export function getToolkitMeta(id: ToolkitTabId): ToolkitItemMeta {
  return TOOLKIT_CATALOG.find((item) => item.id === id) ?? TOOLKIT_CATALOG[0];
}

export function getCategoryLabel(cat: ToolkitCategoryMeta, lang: AppLang): string {
  return lang === "en" ? cat.labelEn : cat.labelVi;
}

export function getToolLabel(item: ToolkitItemMeta, lang: AppLang): string {
  return lang === "en" ? item.labelEn : item.labelVi;
}

export function getToolDesc(item: ToolkitItemMeta, lang: AppLang): string {
  return lang === "en" ? item.shortDescEn : item.shortDescVi;
}
