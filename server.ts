import "dotenv/config";
import fs from "fs";
import http from "http";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

// Lightweight in-memory sliding-window rate limiter for /api/maps/search (20 req/min/IP)
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(clientKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const recent = (rateBuckets.get(clientKey) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= RATE_MAX_REQUESTS) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000));
    rateBuckets.set(clientKey, recent);
    return { allowed: false, retryAfterSec };
  }
  recent.push(now);
  rateBuckets.set(clientKey, recent);
  if (rateBuckets.size > 2000) {
    for (const [k, list] of rateBuckets.entries()) {
      if (list.every((ts) => ts <= cutoff)) rateBuckets.delete(k);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

function getSafePublicBaseUrl(): string | null {
  const raw = (process.env.APP_URL || "").trim().replace(/\/+$/, "");
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
    }
  } catch {
    return null;
  }
  return null;
}

function injectProductionCanonicalHtml(html: string): string {
  const baseUrl = getSafePublicBaseUrl();
  if (!baseUrl) return html;
  const escapedBase = baseUrl.replace(/"/g, "&quot;");
  let out = html
    .replace(/content="\/og-thumbnail\.jpg"/g, `content="${escapedBase}/og-thumbnail.jpg"`)
    .replace(/"image":\s*"\/og-thumbnail\.jpg"/g, `"image": "${escapedBase}/og-thumbnail.jpg"`);
  if (!out.includes('rel="canonical"')) {
    out = out.replace(
      "</head>",
      `    <link rel="canonical" href="${escapedBase}/" />\n    <meta property="og:url" content="${escapedBase}/" />\n  </head>`
    );
  }
  return out;
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY chưa được cấu hình trên máy chủ.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface ExtractedPlace {
  title: string;
  uri: string;
  placeId?: string;
  snippets: string[];
}

function extractMapsGrounding(response: unknown): ExtractedPlace[] {
  const resp = response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{
          maps?: {
            uri?: string;
            title?: string;
            placeId?: string;
            placeAnswerSources?: {
              reviewSnippets?: Array<{
                content?: string;
                uri?: string;
                title?: string;
              }>;
            };
          };
        }>;
      };
    }>;
  };

  const chunks = resp?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const seen = new Set<string>();
  const places: ExtractedPlace[] = [];

  for (const chunk of chunks) {
    const maps = chunk?.maps;
    if (!maps || !maps.uri) continue;
    const key = maps.uri;
    if (seen.has(key)) continue;
    seen.add(key);

    const reviewSnippets = maps.placeAnswerSources?.reviewSnippets ?? [];
    const snippets: string[] = [];
    for (const snip of reviewSnippets) {
      if (snip?.content && typeof snip.content === "string") {
        snippets.push(snip.content.trim());
      }
    }

    places.push({
      title: maps.title || "Địa điểm trên Google Maps",
      uri: maps.uri,
      placeId: maps.placeId,
      snippets,
    });
  }

  return places;
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "2mb" }));

  // Production-safe baseline HTTP security headers (iframe-compatible)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
    next();
  });

  // Cloud Run / uptime monitor health endpoint
  app.get("/api/health", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      status: "ok",
      service: "roar-motion-studio",
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Google Maps Grounding API endpoint using gemini-4-hydrogen
  app.post("/api/maps/search", async (req, res) => {
    try {
      const clientKey = req.ip || req.socket.remoteAddress || "unknown";
      const rate = checkRateLimit(clientKey);
      if (!rate.allowed) {
        res.setHeader("Retry-After", String(rate.retryAfterSec));
        res.status(429).json({
          error: `Bạn đang tìm kiếm quá nhanh. Vui lòng thử lại sau ${rate.retryAfterSec} giây.`,
        });
        return;
      }

      const rawQuery = typeof req.body?.query === "string" ? req.body.query.trim() : "";
      if (!rawQuery) {
        res.status(400).json({ error: "Vui lòng nhập từ khóa địa điểm cần tìm." });
        return;
      }
      if (rawQuery.length > 300) {
        res.status(400).json({ error: "Từ khóa tìm kiếm quá dài (tối đa 300 ký tự)." });
        return;
      }

      const lat = typeof req.body?.latitude === "number" ? req.body.latitude : undefined;
      const lng = typeof req.body?.longitude === "number" ? req.body.longitude : undefined;

      const ai = getGeminiClient();

      const prompt = `Bạn là trợ lý địa điểm cho thương hiệu ROAR COFFEE tại Việt Nam. Hãy sử dụng dữ liệu Google Maps để tìm thông tin mới nhất, chính xác nhất về: "${rawQuery}".
Trả lời bằng tiếng Việt ngắn gọn, rõ ràng (dạng gạch đầu dòng) gồm tên địa điểm, địa chỉ cụ thể, giờ mở cửa hoặc điểm nổi bật nếu có. Nếu người dùng tìm ROAR COFFEE mà khu vực chưa có chi nhánh cụ thể, hãy nêu rõ và gợi ý các quán cà phê đặc sản / không gian phù hợp gần đó để tham khảo điểm chiếu màn hình logo.`;

      const config: {
        tools: Array<{ googleMaps: Record<string, never> }>;
        toolConfig?: {
          retrievalConfig: {
            latLng: { latitude: number; longitude: number };
          };
        };
      } = {
        tools: [{ googleMaps: {} }],
      };

      if (
        lat !== undefined &&
        lng !== undefined &&
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        config.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: lat,
              longitude: lng,
            },
          },
        };
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config,
      });

      const places = extractMapsGrounding(response);
      res.json({
        text: response.text ?? "",
        places,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Không thể kết nối dữ liệu Google Maps lúc này.";
      console.error("[/api/maps/search] error:", err);
      res.status(500).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== "true",
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    const indexPath = path.join(distDir, "index.html");
    const cachedIndexHtml = fs.existsSync(indexPath)
      ? injectProductionCanonicalHtml(fs.readFileSync(indexPath, "utf-8"))
      : null;

    app.use(
      "/assets",
      express.static(path.join(distDir, "assets"), {
        maxAge: "1y",
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.endsWith("sw.js") || filePath.endsWith(".html") || filePath.endsWith("manifest.webmanifest")) {
            res.setHeader("Cache-Control", "no-cache");
          }
        },
      })
    );
    app.get("/{*path}", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      if (cachedIndexHtml) {
        res.type("html").send(cachedIndexHtml);
        return;
      }
      res.sendFile(indexPath);
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`ROAR Motion Studio server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
