import type { MotionConfig, SavedBrandPreset } from "../types/motion";
import { DEFAULT_MOTION_CONFIG } from "./motionPresets";

const STORAGE_KEY = "roar_motion_studio_brand_kits_v1";

export const BUILTIN_BRAND_KITS: SavedBrandPreset[] = [
  {
    id: "builtin-tv-cafe",
    name: "Màn hình TV quán (16:9)",
    createdAt: 1,
    builtIn: true,
    config: {
      ...DEFAULT_MOTION_CONFIG,
      preset: "luxury-sheen",
      backdrop: "roar-forest",
      logoColor: "ivory",
      aspectRatio: "16:9",
      particleStyle: "steam",
      auraStyle: "halo",
      soundSting: "cafe-warm",
      showSheen: true,
      showShadow: true,
      showChromatic: false,
      durationSec: 4.4,
    },
  },
  {
    id: "builtin-reels-bold",
    name: "Reels / TikTok nổi bật (9:16)",
    createdAt: 2,
    builtIn: true,
    config: {
      ...DEFAULT_MOTION_CONFIG,
      preset: "glitch-pulse",
      backdrop: "espresso-noir",
      logoColor: "burnished-gold",
      aspectRatio: "9:16",
      particleStyle: "sparkle",
      auraStyle: "frame-draw",
      soundSting: "digital-pulse",
      showSheen: true,
      showShadow: true,
      showChromatic: true,
      durationSec: 3.2,
    },
  },
  {
    id: "builtin-avatar-clean",
    name: "Avatar mạng xã hội (1:1)",
    createdAt: 3,
    builtIn: true,
    config: {
      ...DEFAULT_MOTION_CONFIG,
      preset: "roast-loop",
      backdrop: "brand-soft",
      logoColor: "original",
      aspectRatio: "1:1",
      particleStyle: "mosaic",
      auraStyle: "orbit-ring",
      soundSting: "whoosh-chime",
      showSheen: true,
      showShadow: false,
      showChromatic: false,
      durationSec: 3.4,
    },
  },
];

export function loadSavedBrandPresets(): SavedBrandPreset[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return BUILTIN_BRAND_KITS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return BUILTIN_BRAND_KITS;
    const userItems = parsed.filter(
      (item): item is SavedBrandPreset =>
        item &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        typeof item.config === "object" &&
        !item.builtIn
    );
    return [...userItems, ...BUILTIN_BRAND_KITS];
  } catch {
    return BUILTIN_BRAND_KITS;
  }
}

export function saveUserBrandPreset(
  name: string,
  config: MotionConfig,
  existingList: SavedBrandPreset[]
): SavedBrandPreset[] {
  const trimmed = name.trim() || `Mẫu thương hiệu ${new Date().toLocaleTimeString("vi-VN")}`;
  const entry: SavedBrandPreset = {
    id: `user-${Date.now()}`,
    name: trimmed,
    createdAt: Date.now(),
    builtIn: false,
    config: { ...config },
  };
  const next = [entry, ...existingList.filter((i) => !i.builtIn), ...BUILTIN_BRAND_KITS];
  persistUserOnly(next);
  return next;
}

export function deleteUserBrandPreset(
  id: string,
  existingList: SavedBrandPreset[]
): SavedBrandPreset[] {
  const next = existingList.filter((item) => item.id !== id || item.builtIn);
  persistUserOnly(next);
  return next;
}

function persistUserOnly(allPresets: SavedBrandPreset[]): void {
  try {
    const userOnly = allPresets.filter((p) => !p.builtIn);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(userOnly));
  } catch {
    // Ignore storage quota issues
  }
}
