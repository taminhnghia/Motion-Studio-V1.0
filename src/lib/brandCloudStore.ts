import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import type { MotionConfig } from "../types/motion";
import { DEFAULT_MOTION_CONFIG } from "./motionPresets";
import { db, handleFirestoreError, OperationType } from "./firebase";

export interface BrandWorkspaceProfile {
  id: string;
  brandName: string;
  tagline: string;
  address: string;
  hotline: string;
  qrUrl: string;
  config: MotionConfig;
  updatedAtMs: number;
}

export interface AgencyProfileSettings {
  studioName: string;
  agencyHotline: string;
  agencyWebsite: string;
  agencyEmail: string;
  defaultProofText: string;
}

export const DEFAULT_AGENCY_SETTINGS: AgencyProfileSettings = {
  studioName: "ROAR Motion Studio",
  agencyHotline: "1900 6868",
  agencyWebsite: "roarcoffee.vn",
  agencyEmail: "studio@roarcoffee.vn",
  defaultProofText: "BẢN XEM TRƯỚC · CHƯA THANH TOÁN",
};

const LOCAL_BRANDS_KEY = "roar_studio_workspace_brands_v1";
const LOCAL_AGENCY_KEY = "roar_studio_agency_settings_v1";

function sanitizeId(raw?: string): string {
  const cleaned = (raw || "")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 48);
  return cleaned || `brand_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? "").trim().slice(0, max);
}

export function loadLocalBrands(): BrandWorkspaceProfile[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_BRANDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is BrandWorkspaceProfile => Boolean(item && typeof item === "object" && "id" in item))
      .map((item) => ({
        ...item,
        config: { ...DEFAULT_MOTION_CONFIG, ...(item.config ?? {}) },
      }));
  } catch {
    return [];
  }
}

export function saveLocalBrands(brands: BrandWorkspaceProfile[]): void {
  try {
    window.localStorage.setItem(LOCAL_BRANDS_KEY, JSON.stringify(brands));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalAgencySettings(): AgencyProfileSettings {
  try {
    const raw = window.localStorage.getItem(LOCAL_AGENCY_KEY);
    if (!raw) return DEFAULT_AGENCY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AgencyProfileSettings>;
    return {
      ...DEFAULT_AGENCY_SETTINGS,
      ...parsed,
      studioName: clampStr(parsed.studioName, 80) || DEFAULT_AGENCY_SETTINGS.studioName,
    };
  } catch {
    return DEFAULT_AGENCY_SETTINGS;
  }
}

export function saveLocalAgencySettings(settings: AgencyProfileSettings): void {
  try {
    window.localStorage.setItem(LOCAL_AGENCY_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeCloudBrands(
  userId: string,
  onChange: (brands: BrandWorkspaceProfile[]) => void,
  onError?: (msg: string) => void
): () => void {
  const path = `users/${userId}/brands`;
  const q = query(
    collection(db, "users", userId, "brands"),
    orderBy("updatedAt", "desc"),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: BrandWorkspaceProfile[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        let cfg: MotionConfig = DEFAULT_MOTION_CONFIG;
        try {
          if (typeof d.configJson === "string") {
            cfg = { ...DEFAULT_MOTION_CONFIG, ...(JSON.parse(d.configJson) as Partial<MotionConfig>) };
          }
        } catch {
          cfg = DEFAULT_MOTION_CONFIG;
        }
        const ts = d.updatedAt as { toMillis?: () => number } | undefined;
        items.push({
          id: typeof d.id === "string" ? d.id : docSnap.id,
          brandName: typeof d.brandName === "string" ? d.brandName : "Thương hiệu",
          tagline: typeof d.tagline === "string" ? d.tagline : "",
          address: typeof d.address === "string" ? d.address : "",
          hotline: typeof d.hotline === "string" ? d.hotline : "",
          qrUrl: typeof d.qrUrl === "string" ? d.qrUrl : "",
          config: cfg,
          updatedAtMs: ts && typeof ts.toMillis === "function" ? ts.toMillis() : Date.now(),
        });
      });
      saveLocalBrands(items);
      onChange(items);
    },
    (err) => {
      onError?.("Không thể đồng bộ danh sách thương hiệu từ đám mây.");
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function saveCloudBrandProfile(
  userId: string,
  profile: Omit<BrandWorkspaceProfile, "id" | "updatedAtMs"> & { id?: string }
): Promise<BrandWorkspaceProfile> {
  const brandId = sanitizeId(profile.id);
  const path = `users/${userId}/brands/${brandId}`;
  const docRef = doc(db, "users", userId, "brands", brandId);

  const brandName = clampStr(profile.brandName, 100) || "Thương hiệu mới";
  const tagline = clampStr(profile.tagline, 160);
  const address = clampStr(profile.address, 180);
  const hotline = clampStr(profile.hotline, 80);
  const qrUrl = clampStr(profile.qrUrl, 400);
  const presetId = clampStr(profile.config.preset, 48) || "kinetic-assembly";
  const configJson = JSON.stringify(profile.config).slice(0, 5950);

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        brandName,
        tagline,
        address,
        hotline,
        qrUrl,
        presetId,
        configJson,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id: brandId,
        ownerId: userId,
        brandName,
        tagline,
        address,
        hotline,
        qrUrl,
        presetId,
        configJson,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }

  return {
    id: brandId,
    brandName,
    tagline,
    address,
    hotline,
    qrUrl,
    config: profile.config,
    updatedAtMs: Date.now(),
  };
}

export async function deleteCloudBrandProfile(userId: string, brandId: string): Promise<void> {
  const safeId = sanitizeId(brandId);
  const path = `users/${userId}/brands/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", userId, "brands", safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function subscribeCloudAgencySettings(
  userId: string,
  onChange: (settings: AgencyProfileSettings) => void
): () => void {
  const path = `users/${userId}/settings/agency`;
  const docRef = doc(db, "users", userId, "settings", "agency");
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      const merged: AgencyProfileSettings = {
        studioName:
          typeof d.studioName === "string" && d.studioName.trim()
            ? d.studioName.trim()
            : DEFAULT_AGENCY_SETTINGS.studioName,
        agencyHotline: typeof d.agencyHotline === "string" ? d.agencyHotline : "",
        agencyWebsite: typeof d.agencyWebsite === "string" ? d.agencyWebsite : "",
        agencyEmail: typeof d.agencyEmail === "string" ? d.agencyEmail : "",
        defaultProofText:
          typeof d.defaultProofText === "string"
            ? d.defaultProofText
            : DEFAULT_AGENCY_SETTINGS.defaultProofText,
      };
      saveLocalAgencySettings(merged);
      onChange(merged);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError
      }
    }
  );
}

export async function saveCloudAgencySettings(
  userId: string,
  settings: AgencyProfileSettings
): Promise<void> {
  const path = `users/${userId}/settings/agency`;
  const docRef = doc(db, "users", userId, "settings", "agency");
  const studioName = clampStr(settings.studioName, 80) || DEFAULT_AGENCY_SETTINGS.studioName;
  const agencyHotline = clampStr(settings.agencyHotline, 80);
  const agencyWebsite = clampStr(settings.agencyWebsite, 200);
  const agencyEmail = clampStr(settings.agencyEmail, 120);
  const defaultProofText = clampStr(settings.defaultProofText, 100);

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, {
        studioName,
        agencyHotline,
        agencyWebsite,
        agencyEmail,
        defaultProofText,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: userId,
        studioName,
        agencyHotline,
        agencyWebsite,
        agencyEmail,
        defaultProofText,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
