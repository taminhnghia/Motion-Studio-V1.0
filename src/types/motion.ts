export type PresetId =
  | "kinetic-assembly"
  | "roast-loop"
  | "vortex-converge"
  | "luxury-sheen"
  | "acoustic-wave"
  | "brand-stamp"
  | "flip-3d-reveal"
  | "glitch-pulse"
  | "origami-unfold"
  | "magnetic-scatter"
  | "liquid-ripple"
  | "neon-flicker"
  | "cinema-zoom"
  | "pendulum-swing";

export type PresetCategory = "all" | "intro" | "loop" | "bold";

export type BackdropId =
  | "pure-white"
  | "editorial-paper"
  | "roar-forest"
  | "espresso-noir"
  | "brand-soft"
  | "brand-deep"
  | "transparent";

export type LogoColorId = "original" | "ivory" | "burnished-gold" | "emerald-bright";

export type LogoMaterialId = "flat" | "gold-foil" | "chrome-silver" | "neon-glow";

export type LogoPositionId =
  | "center"
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right";

export type HeadlineStyleId = "slide-up" | "typewriter" | "fade-scale" | "glow-reveal";

export type HeadlineFontId = "display" | "sans" | "serif";

export type StudioSceneStyleId =
  | "sunlight"
  | "aurora"
  | "bokeh"
  | "silk"
  | "spotlight"
  | "waves";

export type AspectRatioId = "1:1" | "16:9" | "9:16" | "4:3";

export type BgRemovalMode = "auto" | "light" | "dark" | "none";

export type SplitMode = "smart" | "detailed" | "whole";

export type ParticleStyle = "none" | "mosaic" | "sparkle" | "steam" | "confetti";

export type AuraStyle = "none" | "halo" | "orbit-ring" | "radar-pulse" | "frame-draw";

export type SoundStingId =
  | "none"
  | "whoosh-chime"
  | "bass-impact"
  | "cafe-warm"
  | "digital-pulse"
  | "custom";

export type MockupMode = "none" | "avatar" | "reels" | "tv";

export interface MotionConfig {
  preset: PresetId;
  backdrop: BackdropId;
  logoColor: LogoColorId;
  logoMaterial: LogoMaterialId;
  showReflection: boolean;
  logoPosition: LogoPositionId;
  logoOpacity: number; // 0.25 to 1.0 (for product watermarking)
  aspectRatio: AspectRatioId;
  bgRemoval: BgRemovalMode;
  bgTolerance: number; // 10 to 85
  bgRemoveHoles: boolean;
  bgDefringe: boolean;
  logoSharpen: number; // 0 to 1
  logoContrast: number; // 0.85 to 1.4
  logoVibrance: number; // 0.8 to 1.5
  splitMode: SplitMode;
  particleStyle: ParticleStyle;
  auraStyle: AuraStyle;
  soundSting: SoundStingId;
  durationSec: number;
  speed: number;
  intensity: number; // 0.4 to 1.5
  scale: number; // 0.18 to 0.86
  showSheen: boolean;
  showShadow: boolean;
  showChromatic: boolean;
  /** Photo backdrop tuning */
  bgBlur: number; // 0 to 16 px
  bgOverlay: number; // 0 to 0.8 opacity
  /** Animated Headline / Promo Overlay + Outro */
  headlineText: string;
  headlinePosition: "top" | "bottom";
  headlineStyle: HeadlineStyleId;
  headlineFont: HeadlineFontId;
  headlineSize: number; // 0.7 to 1.4
  enableOutro: boolean;
  /** End-card info & scannable QR code */
  locationBadge: string;
  ctaText: string;
  qrUrl: string;
  qrLabel: string;
  /** Audio Beat Sync (Web Audio API) */
  enableBeatSync: boolean;
  beatSensitivity: number; // 0.25 to 1.5
  /** Client Proof Watermark mode before payment */
  proofMode: boolean;
  proofText: string;
  /** Interactive Canvas Composer free-drag layout offsets */
  logoOffsetX?: number; // -0.42 to 0.42 fraction of stage width
  logoOffsetY?: number; // -0.42 to 0.42 fraction of stage height
  logoRotateDeg?: number; // -45 to 45 deg
  headlineOffsetX?: number; // -0.4 to 0.4 fraction of stage width
  headlineOffsetY?: number; // -0.4 to 0.4 fraction of stage height
}

export interface SavedBrandPreset {
  id: string;
  name: string;
  createdAt: number;
  builtIn?: boolean;
  config: MotionConfig;
}

export interface PresetMeta {
  id: PresetId;
  name: string;
  subtitle: string;
  category: Exclude<PresetCategory, "all">;
  seamlessLoop: boolean;
  defaultDuration: number;
}

export interface BackdropMeta {
  id: BackdropId;
  name: string;
  bgHex: string;
  bgSecondaryHex: string;
  isDark: boolean;
  isTransparent?: boolean;
  isDynamicBrand?: boolean;
  recommendedLogoColor: LogoColorId;
}

export interface LogoColorMeta {
  id: LogoColorId;
  name: string;
  hex: string | null; // null = keep original logo colors
}

export interface AspectRatioMeta {
  id: AspectRatioId;
  label: string;
  usage: string;
  width: number;
  height: number;
}

export type SegmentZone = "emblem-arc" | "emblem-block" | "wordmark" | "tagline";

export interface LogoSegment {
  id: number;
  zone: SegmentZone;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  area: number;
  angle: number;
  radius: number;
  orderInZone: number;
  zoneCount: number;
  canvas: HTMLCanvasElement;
  tintedCache: Map<string, HTMLCanvasElement>;
}

export interface SegmentedLogo {
  sourceWidth: number;
  sourceHeight: number;
  bounds: { x: number; y: number; w: number; h: number };
  emblemCenter: { x: number; y: number };
  emblemRadius: number;
  /** Extracted RGB dominant color from the uploaded logo */
  dominantRgb: [number, number, number];
  /** Secondary harmonious RGB extracted or derived */
  secondaryRgb: [number, number, number];
  segments: LogoSegment[];
  fullCanvas: HTMLCanvasElement;
  fullTintedCache: Map<string, HTMLCanvasElement>;
}

export interface MapsPlace {
  title: string;
  uri: string;
  placeId?: string;
  snippets: string[];
}

export interface MapsSearchResponse {
  text: string;
  places: MapsPlace[];
}
