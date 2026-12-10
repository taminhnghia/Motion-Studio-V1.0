import QRCode from "qrcode";

const qrCache = new Map<string, HTMLCanvasElement>();

/**
 * Generates or retrieves a crisp, scannable QR code canvas for any URL/text.
 * Synchronously returns cached canvas if ready, and triggers async generation on first request.
 */
export function getOrCreateQrCanvas(
  text: string,
  darkHex: string,
  lightHex: string,
  onReady?: () => void
): HTMLCanvasElement | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const key = `${trimmed}|${darkHex}|${lightHex}`;
  const existing = qrCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement("canvas");
  canvas.width = 220;
  canvas.height = 220;
  qrCache.set(key, canvas);

  QRCode.toCanvas(
    canvas,
    trimmed,
    {
      width: 220,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: darkHex,
        light: lightHex,
      },
    },
    (err) => {
      if (!err && onReady) onReady();
    }
  );

  return canvas;
}

/**
 * Ensures the QR code canvas is completely rendered before synchronous GIF/Video frame export.
 */
export async function ensureQrReady(
  text: string,
  darkHex: string,
  lightHex: string
): Promise<HTMLCanvasElement | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const key = `${trimmed}|${darkHex}|${lightHex}`;
  const existing = qrCache.get(key);
  if (existing && existing.width > 0) return existing;

  const canvas = document.createElement("canvas");
  await QRCode.toCanvas(canvas, trimmed, {
    width: 220,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark: darkHex,
      light: lightHex,
    },
  });
  qrCache.set(key, canvas);
  return canvas;
}
