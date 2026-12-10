import type { MotionConfig, SavedBrandPreset } from "../types/motion";
import { DEFAULT_MOTION_CONFIG } from "./motionPresets";

export interface RoarProjectSnapshot {
  app: "ROAR Motion Studio";
  schemaVersion: 1;
  exportedAt: string;
  config: MotionConfig;
  customPresets: SavedBrandPreset[];
}

export function exportProjectSnapshotJson(
  config: MotionConfig,
  savedPresets: SavedBrandPreset[],
  filenamePrefix = "roar-du-an"
): void {
  const snapshot: RoarProjectSnapshot = {
    app: "ROAR Motion Studio",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    config,
    customPresets: savedPresets.filter((p) => !p.builtIn),
  };
  const json = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filenamePrefix}.roar.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function parseProjectSnapshotFile(file: File): Promise<{
  config: MotionConfig;
  customPresets: SavedBrandPreset[];
}> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Tệp JSON không đúng định dạng.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Không tìm thấy dữ liệu dự án hợp lệ.");
  }

  const obj = parsed as Partial<RoarProjectSnapshot>;
  if (!obj.config || typeof obj.config !== "object") {
    throw new Error("Tệp dự án thiếu cấu hình hiệu ứng.");
  }

  // Safely merge over DEFAULT_MOTION_CONFIG so older/partial snapshots never break
  const mergedConfig: MotionConfig = {
    ...DEFAULT_MOTION_CONFIG,
    ...obj.config,
  };

  const validPresets: SavedBrandPreset[] = Array.isArray(obj.customPresets)
    ? obj.customPresets
        .filter(
          (p): p is SavedBrandPreset =>
            Boolean(p && typeof p === "object" && typeof p.name === "string" && p.config)
        )
        .map((p) => ({
          ...p,
          builtIn: false,
          config: { ...DEFAULT_MOTION_CONFIG, ...p.config },
        }))
    : [];

  return { config: mergedConfig, customPresets: validPresets };
}
