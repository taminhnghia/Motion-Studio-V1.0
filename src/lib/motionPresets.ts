import type {
  AspectRatioMeta,
  AuraStyle,
  BackdropMeta,
  HeadlineFontId,
  HeadlineStyleId,
  LogoColorMeta,
  LogoMaterialId,
  LogoPositionId,
  MockupMode,
  MotionConfig,
  ParticleStyle,
  PresetCategory,
  PresetMeta,
  SoundStingId,
  StudioSceneStyleId,
} from "../types/motion";

export const DEFAULT_LOGO_PATH =
  "/assets/aistudio/ROAR_COFFEE_Logo_Doc_Tagline_VI_d2f652fb.png";

export const PRESET_CATEGORIES: Array<{ id: PresetCategory; label: string }> = [
  { id: "all", label: "Tất cả" },
  { id: "intro", label: "Mở màn" },
  { id: "loop", label: "Lặp vô hạn" },
  { id: "bold", label: "Đột phá" },
];

export const MOTION_PRESETS: PresetMeta[] = [
  {
    id: "kinetic-assembly",
    name: "Lắp ghép năng lượng",
    subtitle: "Vòng cung và khối mosaic hội tụ, chữ bật nảy mượt",
    category: "intro",
    seamlessLoop: false,
    defaultDuration: 4.2,
  },
  {
    id: "roast-loop",
    name: "Vòng xoay bất tận",
    subtitle: "Lặp vô hạn mượt mà, sóng năng lượng chạy quanh biểu tượng",
    category: "loop",
    seamlessLoop: true,
    defaultDuration: 3.4,
  },
  {
    id: "vortex-converge",
    name: "Xoay tụ bản lĩnh",
    subtitle: "Xoáy quỹ đạo hội tụ tâm cùng vòng sóng lan tỏa",
    category: "intro",
    seamlessLoop: false,
    defaultDuration: 4.0,
  },
  {
    id: "flip-3d-reveal",
    name: "Lật thẻ 3D",
    subtitle: "Từng lớp logo lật xoay không gian 3D sắc nét",
    category: "intro",
    seamlessLoop: false,
    defaultDuration: 4.0,
  },
  {
    id: "glitch-pulse",
    name: "Tín hiệu điện tử",
    subtitle: "Tách sắc RGB và giật nhịp kỹ thuật số cực cuốn",
    category: "bold",
    seamlessLoop: true,
    defaultDuration: 3.2,
  },
  {
    id: "luxury-sheen",
    name: "Ánh kim sang trọng",
    subtitle: "Nổi dần êm ái kèm vệt sáng ánh kim quét chéo",
    category: "loop",
    seamlessLoop: true,
    defaultDuration: 4.4,
  },
  {
    id: "acoustic-wave",
    name: "Nhịp sóng thanh âm",
    subtitle: "Sóng đàn hồi lướt qua từng khối màu và con chữ",
    category: "loop",
    seamlessLoop: true,
    defaultDuration: 3.2,
  },
  {
    id: "brand-stamp",
    name: "Khắc dấu thương hiệu",
    subtitle: "Đóng dấu mạnh mẽ kèm vòng cộng hưởng mở rộng",
    category: "intro",
    seamlessLoop: false,
    defaultDuration: 3.8,
  },
  {
    id: "origami-unfold",
    name: "Xếp giấy Origami",
    subtitle: "Mở gập hình học đối xứng từ trục giữa tinh tế",
    category: "intro",
    seamlessLoop: false,
    defaultDuration: 3.9,
  },
  {
    id: "magnetic-scatter",
    name: "Từ trường hút tụ",
    subtitle: "Các mảnh lơ lửng không trọng lực rồi hút chặt về tâm",
    category: "bold",
    seamlessLoop: false,
    defaultDuration: 4.2,
  },
  {
    id: "liquid-ripple",
    name: "Gợn sóng mặt nước",
    subtitle: "Nhấp nhô lan tỏa mượt mà như mặt tách cà phê nóng",
    category: "loop",
    seamlessLoop: true,
    defaultDuration: 3.6,
  },
  {
    id: "neon-flicker",
    name: "Bảng hiệu sáng đèn",
    subtitle: "Nháy khởi động kiểu biển hiệu đèn LED rồi bừng sáng",
    category: "bold",
    seamlessLoop: false,
    defaultDuration: 3.8,
  },
  {
    id: "cinema-zoom",
    name: "Điện ảnh hào quang",
    subtitle: "Thu phóng điện ảnh sâu kèm chữ hội tụ sang trọng",
    category: "intro",
    seamlessLoop: false,
    defaultDuration: 4.4,
  },
  {
    id: "pendulum-swing",
    name: "Con lắc nhịp điệu",
    subtitle: "Đung đưa mềm mại nối tiếp nhau, lặp lại vui mắt",
    category: "loop",
    seamlessLoop: true,
    defaultDuration: 3.4,
  },
];

export const PARTICLE_STYLES: Array<{ id: ParticleStyle; label: string }> = [
  { id: "none", label: "Tắt" },
  { id: "mosaic", label: "Hạt khối" },
  { id: "sparkle", label: "Sao lấp lánh" },
  { id: "steam", label: "Khói thơm" },
  { id: "confetti", label: "Pháo giấy" },
];

export const AURA_STYLES: Array<{ id: AuraStyle; label: string }> = [
  { id: "none", label: "Tắt" },
  { id: "halo", label: "Hào quang" },
  { id: "orbit-ring", label: "Vòng quay" },
  { id: "radar-pulse", label: "Sóng tỏa" },
  { id: "frame-draw", label: "Viền chạy" },
];

export const LOGO_MATERIALS: Array<{ id: LogoMaterialId; label: string }> = [
  { id: "flat", label: "Tiêu chuẩn" },
  { id: "gold-foil", label: "Vàng 24K" },
  { id: "chrome-silver", label: "Bạc Chrome" },
  { id: "neon-glow", label: "Đèn Neon" },
];

export const LOGO_POSITIONS: Array<{ id: LogoPositionId; label: string }> = [
  { id: "center", label: "Giữa khung" },
  { id: "top-left", label: "Góc trên trái" },
  { id: "top-right", label: "Góc trên phải" },
  { id: "bottom-left", label: "Góc dưới trái" },
  { id: "bottom-right", label: "Góc dưới phải" },
];

export const HEADLINE_STYLES: Array<{ id: HeadlineStyleId; label: string }> = [
  { id: "slide-up", label: "Trượt nổi" },
  { id: "typewriter", label: "Gõ từng chữ" },
  { id: "fade-scale", label: "Thu phóng êm" },
  { id: "glow-reveal", label: "Bừng sáng" },
];

export const HEADLINE_FONTS: Array<{ id: HeadlineFontId; label: string }> = [
  { id: "display", label: "Hiện đại" },
  { id: "sans", label: "Thanh thoát" },
  { id: "serif", label: "Cổ điển" },
];

export const STUDIO_SCENE_STYLES: Array<{ id: StudioSceneStyleId; label: string }> = [
  { id: "sunlight", label: "Nắng cửa sổ" },
  { id: "aurora", label: "Cực quang" },
  { id: "bokeh", label: "Bokeh ấm" },
  { id: "silk", label: "Lụa ánh kim" },
  { id: "spotlight", label: "Sân khấu" },
  { id: "waves", label: "Sóng lụa" },
];

export const SOUND_STINGS: Array<{ id: Exclude<SoundStingId, "custom">; label: string }> = [
  { id: "none", label: "Tắt" },
  { id: "whoosh-chime", label: "Gió & Chuông" },
  { id: "bass-impact", label: "Bass đóng dấu" },
  { id: "cafe-warm", label: "Giai điệu ấm" },
  { id: "digital-pulse", label: "Nhịp điện tử" },
];

export const MOCKUP_MODES: Array<{ id: MockupMode; label: string }> = [
  { id: "none", label: "Khung gốc" },
  { id: "avatar", label: "Avatar" },
  { id: "reels", label: "Reels" },
  { id: "tv", label: "TV Quán" },
];

export interface CuratedBgPhoto {
  id: string;
  name: string;
  src: string;
  isDark: boolean;
  defaultOverlay: number;
  fallbackCss: string;
}

export const CURATED_BG_PHOTOS: CuratedBgPhoto[] = [
  {
    id: "bg-cafe",
    name: "Quán cà phê",
    src: "/src/assets/images/bg_cafe_interior_1796884568299.jpg",
    isDark: true,
    defaultOverlay: 0.42,
    fallbackCss: "linear-gradient(135deg, #2B241E 0%, #14110E 100%)",
  },
  {
    id: "bg-roast",
    name: "Hạt rang đá đen",
    src: "/src/assets/images/bg_coffee_roast_1796884565704.jpg",
    isDark: true,
    defaultOverlay: 0.46,
    fallbackCss: "linear-gradient(135deg, #271A12 0%, #0D0907 100%)",
  },
  {
    id: "bg-travertine",
    name: "Đá sáng bóng lá",
    src: "/src/assets/images/bg_travertine_botanical_1796884567983.jpg",
    isDark: false,
    defaultOverlay: 0.08,
    fallbackCss: "linear-gradient(135deg, #F4EFE6 0%, #DDD6C8 100%)",
  },
  {
    id: "bg-basalt",
    name: "Đá tối ánh kim",
    src: "/src/assets/images/bg_dark_basalt_1796884570247.jpg",
    isDark: true,
    defaultOverlay: 0.34,
    fallbackCss: "linear-gradient(135deg, #102514 0%, #090C09 100%)",
  },
  {
    id: "bg-marble-spa",
    name: "Cẩm thạch Spa",
    src: "/src/assets/images/bg_marble_spa_1796887636952.jpg",
    isDark: false,
    defaultOverlay: 0.06,
    fallbackCss: "linear-gradient(135deg, #FAF8F5 0%, #EAE4D9 100%)",
  },
  {
    id: "bg-tech-studio",
    name: "Studio công nghệ",
    src: "/src/assets/images/bg_tech_studio_1796887641472.jpg",
    isDark: true,
    defaultOverlay: 0.3,
    fallbackCss: "linear-gradient(135deg, #0E1F24 0%, #080B0E 100%)",
  },
  {
    id: "bg-warm-wood",
    name: "Bàn gỗ tiệm bánh",
    src: "/src/assets/images/bg_warm_wood_1796887637250.jpg",
    isDark: true,
    defaultOverlay: 0.4,
    fallbackCss: "linear-gradient(135deg, #543822 0%, #241810 100%)",
  },
  {
    id: "bg-velvet-gold",
    name: "Lụa xanh ánh vàng",
    src: "/src/assets/images/bg_velvet_gold_1796887654428.jpg",
    isDark: true,
    defaultOverlay: 0.28,
    fallbackCss: "linear-gradient(135deg, #0D291C 0%, #090B0A 100%)",
  },
];

export const BACKDROPS: BackdropMeta[] = [
  {
    id: "pure-white",
    name: "Trắng tinh khôi",
    bgHex: "#FFFFFF",
    bgSecondaryHex: "#F2F5F1",
    isDark: false,
    recommendedLogoColor: "original",
  },
  {
    id: "brand-soft",
    name: "Gradient theo logo (Sáng)",
    bgHex: "#F4F8F3",
    bgSecondaryHex: "#DDEADD",
    isDark: false,
    isDynamicBrand: true,
    recommendedLogoColor: "original",
  },
  {
    id: "brand-deep",
    name: "Gradient theo logo (Đậm)",
    bgHex: "#123C10",
    bgSecondaryHex: "#061905",
    isDark: true,
    isDynamicBrand: true,
    recommendedLogoColor: "ivory",
  },
  {
    id: "editorial-paper",
    name: "Giấy mỹ thuật",
    bgHex: "#F5F3EC",
    bgSecondaryHex: "#E7E4D8",
    isDark: false,
    recommendedLogoColor: "original",
  },
  {
    id: "roar-forest",
    name: "Xanh rừng ROAR",
    bgHex: "#0B3B07",
    bgSecondaryHex: "#052003",
    isDark: true,
    recommendedLogoColor: "ivory",
  },
  {
    id: "espresso-noir",
    name: "Đen Espresso",
    bgHex: "#151310",
    bgSecondaryHex: "#090807",
    isDark: true,
    recommendedLogoColor: "burnished-gold",
  },
  {
    id: "transparent",
    name: "Nền trong suốt",
    bgHex: "transparent",
    bgSecondaryHex: "transparent",
    isDark: false,
    isTransparent: true,
    recommendedLogoColor: "original",
  },
];

export const LOGO_COLORS: LogoColorMeta[] = [
  { id: "original", name: "Màu gốc", hex: null },
  { id: "ivory", name: "Trắng ngà", hex: "#F7F4EC" },
  { id: "burnished-gold", name: "Vàng kim", hex: "#D6A856" },
  { id: "emerald-bright", name: "Xanh ngọc", hex: "#4ADE80" },
];

export const ASPECT_RATIOS: AspectRatioMeta[] = [
  { id: "1:1", label: "1:1", usage: "Ảnh đại diện / Mạng xã hội", width: 800, height: 800 },
  { id: "16:9", label: "16:9", usage: "Màn hình quán / YouTube", width: 1280, height: 720 },
  { id: "9:16", label: "9:16", usage: "Reels / TikTok / Standee", width: 720, height: 1280 },
  { id: "4:3", label: "4:3", usage: "Trình chiếu / Banner", width: 960, height: 720 },
];

export const BG_REMOVAL_MODES: Array<{
  id: MotionConfig["bgRemoval"];
  label: string;
}> = [
  { id: "auto", label: "Tự động" },
  { id: "light", label: "Nền sáng" },
  { id: "dark", label: "Nền tối" },
  { id: "none", label: "Giữ gốc" },
];

export const SPLIT_MODES: Array<{
  id: MotionConfig["splitMode"];
  label: string;
}> = [
  { id: "smart", label: "Thông minh" },
  { id: "detailed", label: "Chi tiết" },
  { id: "whole", label: "Nguyên khối" },
];

export const DEFAULT_MOTION_CONFIG: MotionConfig = {
  preset: "kinetic-assembly",
  backdrop: "pure-white",
  logoColor: "original",
  logoMaterial: "flat",
  showReflection: false,
  logoPosition: "center",
  logoOpacity: 1.0,
  aspectRatio: "1:1",
  bgRemoval: "auto",
  bgTolerance: 36,
  bgRemoveHoles: true,
  bgDefringe: true,
  logoSharpen: 0.2,
  logoContrast: 1.05,
  logoVibrance: 1.05,
  splitMode: "smart",
  particleStyle: "mosaic",
  auraStyle: "none",
  soundSting: "whoosh-chime",
  durationSec: 4.2,
  speed: 1.0,
  intensity: 1.0,
  scale: 0.74,
  showSheen: true,
  showShadow: false,
  showChromatic: false,
  bgBlur: 4,
  bgOverlay: 0.35,
  headlineText: "",
  headlinePosition: "top",
  headlineStyle: "slide-up",
  headlineFont: "display",
  headlineSize: 1.0,
  enableOutro: false,
  locationBadge: "",
  ctaText: "",
  qrUrl: "",
  qrLabel: "Quét mã QR",
  enableBeatSync: false,
  beatSensitivity: 0.85,
  proofMode: false,
  proofText: "BẢN XEM TRƯỚC · CHƯA THANH TOÁN",
};

export function getBackdropMeta(id: MotionConfig["backdrop"]): BackdropMeta {
  return BACKDROPS.find((b) => b.id === id) ?? BACKDROPS[0];
}

export function getLogoColorMeta(id: MotionConfig["logoColor"]): LogoColorMeta {
  return LOGO_COLORS.find((c) => c.id === id) ?? LOGO_COLORS[0];
}

export function getAspectRatioMeta(id: MotionConfig["aspectRatio"]): AspectRatioMeta {
  return ASPECT_RATIOS.find((a) => a.id === id) ?? ASPECT_RATIOS[0];
}

export function getPresetMeta(id: MotionConfig["preset"]): PresetMeta {
  return MOTION_PRESETS.find((p) => p.id === id) ?? MOTION_PRESETS[0];
}
