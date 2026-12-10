import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowUpRight, Check, LocateFixed, MapPin, Search } from "lucide-react";
import type { MapsPlace, MapsSearchResponse } from "../types/motion";

interface MapsLocationFinderProps {
  activeLocationBadge: string;
  onApplyLocationBadge: (label: string, mapsUri?: string) => void;
}

const QUICK_SEARCHES = [
  "ROAR COFFEE gần đây",
  "ROAR COFFEE TP. Hồ Chí Minh",
  "ROAR COFFEE Hà Nội",
  "ROAR COFFEE Đà Nẵng",
];

/**
 * Safely renders basic markdown text (paragraphs, bullet lines, **bold**) into React elements
 * without raw HTML injection.
 */
function renderSafeMarkdown(text: string): ReactNode[] {
  const lines = text.split(/\r?\n/);
  const blocks: ReactNode[] = [];

  const renderInline = (line: string, keyPrefix: string): ReactNode[] => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return (
          <strong key={`${keyPrefix}-b-${i}`} className="font-semibold text-[#141714]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={`${keyPrefix}-t-${i}`}>{part}</span>;
    });
  };

  let listItems: string[] = [];
  const flushList = (idx: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${idx}`} className="list-disc pl-5 space-y-1.5 text-sm text-[#3A423A]">
        {listItems.map((item, li) => (
          <li key={`li-${idx}-${li}`} className="leading-relaxed">
            {renderInline(item, `li-${idx}-${li}`)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (/^[-*•]\s+/.test(line)) {
      listItems.push(line.replace(/^[-*•]\s+/, ""));
      return;
    }
    flushList(idx);
    if (line.startsWith("### ")) {
      blocks.push(
        <h4 key={`h4-${idx}`} className="text-sm font-semibold text-[#141714] pt-2">
          {renderInline(line.slice(4), `h4-${idx}`)}
        </h4>
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h3 key={`h3-${idx}`} className="text-base font-semibold text-[#141714] pt-2">
          {renderInline(line.slice(3), `h3-${idx}`)}
        </h3>
      );
    } else {
      blocks.push(
        <p key={`p-${idx}`} className="text-sm text-[#3A423A] leading-relaxed">
          {renderInline(line, `p-${idx}`)}
        </p>
      );
    }
  });

  flushList(lines.length);
  return blocks;
}

export function MapsLocationFinder({
  activeLocationBadge,
  onApplyLocationBadge,
}: MapsLocationFinderProps) {
  const [query, setQuery] = useState("ROAR COFFEE TP. Hồ Chí Minh");
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MapsSearchResponse | null>(null);

  const runSearch = async (searchText: string, overrideCoords?: { latitude: number; longitude: number } | null) => {
    const trimmed = searchText.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);

    const activeCoords = overrideCoords !== undefined ? overrideCoords : coords;

    try {
      const res = await fetch("/api/maps/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: trimmed,
          ...(activeCoords
            ? { latitude: activeCoords.latitude, longitude: activeCoords.longitude }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Không thể tra cứu dữ liệu Google Maps.");
      }
      setResult({
        text: typeof data.text === "string" ? data.text : "",
        places: Array.isArray(data.places) ? (data.places as MapsPlace[]) : [],
      });
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi tìm kiếm địa điểm."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGeoStatus("Trình duyệt không hỗ trợ định vị.");
      return;
    }
    setGeoStatus("Đang lấy vị trí hiện tại...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setCoords(nextCoords);
        setGeoStatus(
          `Đã định vị (${nextCoords.latitude.toFixed(4)}, ${nextCoords.longitude.toFixed(4)})`
        );
        const nearbyQuery = "ROAR COFFEE hoặc quán cà phê đặc sản gần vị trí hiện tại";
        setQuery(nearbyQuery);
        void runSearch(nearbyQuery, nextCoords);
      },
      () => {
        setGeoStatus("Không thể truy cập vị trí. Bạn vẫn có thể nhập tên thành phố để tìm.");
      },
      { timeout: 8000 }
    );
  };

  return (
    <section
      id="dia-diem"
      className="h-full flex flex-col"
      aria-label="Tìm địa điểm cửa hàng ROAR COFFEE qua Google Maps"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:h-full lg:min-h-0 items-start">
        {/* Left column: Context & Search Form */}
        <div className="lg:col-span-5 bg-white border border-[#E3E6E1] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <h2 className="text-lg sm:text-xl font-semibold tracking-tight text-[#141714] text-balance">
              Tìm điểm quán & gắn địa chỉ vào logo
            </h2>
            <p className="text-xs sm:text-sm text-[#555E55] leading-relaxed">
              Tra cứu trực tiếp dữ liệu Google Maps cho hệ thống ROAR COFFEE hoặc khu vực mở quán,
              sau đó gắn nhanh tên chi nhánh vào chân khung hình GIF/Video để trình chiếu tại quầy.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#6B736B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nhập khu vực hoặc tên quán..."
                  className="w-full pl-10 pr-3.5 min-h-[42px] text-base sm:text-sm text-[#141714] bg-[#F8F9F7] border border-[#D8DDD7] rounded-xl focus:outline-none focus:border-[#0D4F09]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-4 min-h-[42px] text-sm font-medium text-white bg-[#0D4F09] hover:bg-[#083805] disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? "Đang tìm..." : "Tìm kiếm"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleLocateMe}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-medium text-[#0D4F09] bg-[#0D4F09]/8 hover:bg-[#0D4F09]/14 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>Dùng vị trí hiện tại</span>
              </button>

              {QUICK_SEARCHES.map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setQuery(item);
                    void runSearch(item);
                  }}
                  className="px-2.5 min-h-[36px] text-xs font-medium text-[#464E46] bg-[#EFF1EE] hover:bg-[#E4E8E3] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {item}
                </button>
              ))}
            </div>

            {geoStatus && <p className="text-xs text-[#5A625A]">{geoStatus}</p>}
          </form>
        </div>

        {/* Right column: Grounded Google Maps Results & Place Links */}
        <div className="lg:col-span-7 bg-white border border-[#E3E6E1] rounded-2xl p-4 sm:p-5 min-h-[240px] lg:h-full lg:min-h-0 lg:overflow-y-auto">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-[#5A625A]">
              <div className="w-7 h-7 rounded-full border-2 border-[#0D4F09]/20 border-t-[#0D4F09] animate-spin" />
              <span>Đang tra cứu dữ liệu mới nhất từ Google Maps...</span>
            </div>
          ) : error ? (
            <div className="text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-4 py-3">
              {error}
            </div>
          ) : !result ? (
            <div className="py-10 flex flex-col items-center justify-center text-center gap-2">
              <MapPin className="w-5 h-5 text-[#0D4F09]" />
              <p className="text-sm font-medium text-[#141714]">
                Chưa có kết quả tra cứu địa điểm
              </p>
              <p className="text-xs text-[#5E665E] max-w-md">
                Nhấn một khu vực gợi ý bên trái hoặc chọn vị trí hiện tại để tải danh sách địa
                điểm thật kèm liên kết Google Maps.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Grounded Markdown Summary */}
              {result.text && (
                <div className="flex flex-col gap-2.5">{renderSafeMarkdown(result.text)}</div>
              )}

              {/* Grounded Google Maps Place Links & Review Snippets */}
              {result.places.length > 0 && (
                <div className="pt-4 border-t border-[#ECEEEB] flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs text-[#5E665E]">
                    <span className="font-medium text-[#141714]">
                      Liên kết địa điểm từ Google Maps
                    </span>
                    <span className="font-mono-nums">{result.places.length} địa điểm</span>
                  </div>

                  <div className="divide-y divide-[#ECEEEB]">
                    {result.places.map((place) => {
                      const isApplied = activeLocationBadge === place.title;
                      return (
                        <div
                          key={place.uri}
                          className="py-3 first:pt-1 last:pb-0 flex flex-col gap-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <a
                              href={place.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D4F09] hover:underline"
                            >
                              <span>{place.title}</span>
                              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                            </a>

                            <button
                              type="button"
                              onClick={() =>
                                onApplyLocationBadge(
                                  isApplied ? "" : place.title,
                                  isApplied ? "" : place.uri
                                )
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                isApplied
                                  ? "bg-[#0D4F09] text-white"
                                  : "bg-[#F2F4F1] text-[#141714] hover:bg-[#E7EBE6]"
                              }`}
                            >
                              {isApplied && <Check className="w-3.5 h-3.5" />}
                              <span>
                                {isApplied ? "Đã gắn địa chỉ & QR" : "Gắn địa chỉ & QR"}
                              </span>
                            </button>
                          </div>

                          {place.snippets.length > 0 && (
                            <div className="flex flex-col gap-1 pl-0.5">
                              {place.snippets.slice(0, 2).map((snip, idx) => (
                                <p
                                  key={`${place.uri}-snip-${idx}`}
                                  className="text-xs text-[#5A625A] leading-relaxed"
                                >
                                  “{snip}”
                                </p>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
