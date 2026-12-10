import "dotenv/config";
import http from "http";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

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
  app.use(express.json({ limit: "2mb" }));

  // Google Maps Grounding API endpoint using gemini-4-hydrogen
  app.post("/api/maps/search", async (req, res) => {
    try {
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
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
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
