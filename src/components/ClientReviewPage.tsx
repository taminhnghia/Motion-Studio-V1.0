import { useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  ArrowLeft,
  CheckCircle2,
  MessageSquareWarning,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import type { SegmentedLogo } from "../types/motion";
import { renderMotionFrame } from "../lib/motionEngine";
import { getAspectRatioMeta } from "../lib/motionPresets";
import {
  submitClientReviewDecision,
  subscribeSingleReview,
  type ClientReviewSession,
} from "../lib/clientReviewStore";

interface ClientReviewPageProps {
  reviewId: string;
  logo: SegmentedLogo | null;
  user: User | null;
  authBusy: boolean;
  onSignInGoogle: () => void;
  onBackToStudio: () => void;
}

export function ClientReviewPage({
  reviewId,
  logo,
  user,
  authBusy,
  onSignInGoogle,
  onBackToStudio,
}: ClientReviewPageProps) {
  const [review, setReview] = useState<ClientReviewSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [clientName, setClientName] = useState(user?.displayName || "");
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (user?.displayName && !clientName) {
      setClientName(user.displayName);
    }
  }, [user, clientName]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrMsg(null);
    const unsub = subscribeSingleReview(
      reviewId,
      (item) => {
        setReview(item);
        setLoading(false);
      },
      (msg) => {
        setErrMsg(msg);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [reviewId, user]);

  // Animation playback loop for live client review
  useEffect(() => {
    if (!isPlaying || !review) return;
    let raf = 0;
    let last = performance.now();
    const dur = Math.max(0.5, review.config.durationSec / Math.max(0.25, review.config.speed));
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setProgress((p) => (p + dt / dur) % 1);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, review]);

  // Render live frame
  useEffect(() => {
    if (!review || !logo || !canvasRef.current) return;
    const ratio = getAspectRatioMeta(review.config.aspectRatio);
    const canvas = canvasRef.current;
    const maxSide = 860;
    const scale = Math.min(1, maxSide / Math.max(ratio.width, ratio.height));
    const w = Math.round(ratio.width * scale);
    const h = Math.round(ratio.height * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    renderMotionFrame(ctx, w, h, progress, review.config, logo);
  }, [review, logo, progress]);

  const effectiveDuration = review
    ? Math.max(0.5, review.config.durationSec / Math.max(0.25, review.config.speed))
    : 3;
  const currentSec = progress * effectiveDuration;

  const handleSubmit = async (status: "approved" | "changes_requested") => {
    if (!review || submitting) return;
    setSubmitting(true);
    setErrMsg(null);
    try {
      await submitClientReviewDecision(review.id, {
        status,
        clientName: clientName.trim() || user?.displayName || "Khách hàng",
        clientFeedback:
          feedback.trim() ||
          (status === "approved"
            ? "Đã duyệt bản thiết kế này, tiến hành bàn giao file gốc."
            : "Vui lòng điều chỉnh thêm theo trao đổi."),
        feedbackTimestampSec: currentSec,
      });
    } catch {
      setErrMsg("Không thể gửi phản hồi lúc này. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#F7F7F4] text-[#141714] flex flex-col">
      <header className="h-12 px-4 sm:px-6 bg-white border-b border-[#E3E6E1] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/logo-avatar.png"
            alt="Studio"
            className="w-6 h-6 rounded-md object-cover shrink-0"
          />
          <span className="font-display font-bold text-sm text-[#0D4F09] truncate">
            {review?.studioName || "ROAR Motion Studio"} · Duyệt mẫu trực tuyến
          </span>
        </div>
        <button
          type="button"
          onClick={onBackToStudio}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F2F4F1] hover:bg-[#E7EBE6] text-xs font-semibold text-[#141714] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Về xưởng thiết kế</span>
        </button>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 flex flex-col gap-4 justify-center">
        {!user ? (
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-6 sm:p-8 text-center flex flex-col items-center gap-3 shadow-xs">
            <h1 className="font-display text-lg font-bold text-[#141714]">
              Xác thực xem bản thiết kế trực tuyến
            </h1>
            <p className="text-xs text-[#5E665E] max-w-md leading-relaxed">
              Vui lòng đăng nhập nhanh bằng Google để xem hoạt ảnh chất lượng cao và gửi xác nhận duyệt mẫu trực tiếp cho đơn vị thiết kế.
            </p>
            <button
              type="button"
              disabled={authBusy}
              onClick={onSignInGoogle}
              className="px-5 min-h-[40px] rounded-xl bg-[#0D4F09] hover:bg-[#083805] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {authBusy ? "Đang xác thực..." : "Đăng nhập Google để xem & duyệt mẫu"}
            </button>
          </div>
        ) : loading ? (
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-10 text-center text-xs text-[#5E665E]">
            Đang tải bản xem trước thương hiệu...
          </div>
        ) : !review ? (
          <div className="bg-white border border-[#E3E6E1] rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <p className="text-sm font-semibold text-[#141714]">
              Không tìm thấy đường dẫn duyệt mẫu này hoặc link đã bị xóa.
            </p>
            {errMsg && <p className="text-xs text-[#991B1B]">{errMsg}</p>}
            <button
              type="button"
              onClick={onBackToStudio}
              className="px-4 py-2 rounded-xl bg-[#0D4F09] text-white text-xs font-semibold cursor-pointer"
            >
              Quay lại xưởng
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
            {/* Live Stage Player */}
            <section className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#ECEEEB]">
                <div>
                  <h1 className="text-sm font-bold text-[#141714]">{review.brandName}</h1>
                  {review.note && <p className="text-[11px] text-[#5E665E]">{review.note}</p>}
                </div>
                <span className="font-mono-nums text-[11px] text-[#4F574F]">
                  {currentSec.toFixed(1)}s / {effectiveDuration.toFixed(1)}s
                </span>
              </div>

              <div className="flex-1 min-h-[280px] flex items-center justify-center bg-[#F4F5F2] rounded-xl p-3">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[420px] w-auto h-auto rounded-lg shadow-md border border-black/10"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsPlaying((v) => !v)}
                  className="w-9 h-9 rounded-lg bg-[#0D4F09] text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProgress(0);
                    setIsPlaying(true);
                  }}
                  className="w-9 h-9 rounded-lg border border-[#DFE3DE] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  value={Math.round(progress * 1000)}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setProgress(Number(e.target.value) / 1000);
                  }}
                  className="studio-slider flex-1"
                />
              </div>
            </section>

            {/* Client Approval & Timestamped Feedback Panel */}
            <aside className="bg-white border border-[#E3E6E1] rounded-2xl p-4 flex flex-col gap-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#4F574F]">
                Phản hồi & Duyệt mẫu
              </h2>

              {review.status !== "pending" ? (
                <div
                  className={`rounded-xl p-3.5 border flex flex-col gap-2 ${
                    review.status === "approved"
                      ? "bg-[#F0F9EF] border-[#BBE0B7]"
                      : "bg-[#FFFBEB] border-[#FDE68A]"
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    {review.status === "approved" ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#0D4F09]" />
                        <span className="text-[#0D4F09]">Bản thiết kế đã được duyệt!</span>
                      </>
                    ) : (
                      <>
                        <MessageSquareWarning className="w-4 h-4 text-[#B45309]" />
                        <span className="text-[#92400E]">Đã gửi yêu cầu chỉnh sửa</span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] text-[#3F473F]">
                    Người duyệt: <strong>{review.clientName || "Khách hàng"}</strong> · Tại giây{" "}
                    <span className="font-mono-nums">{review.feedbackTimestampSec.toFixed(1)}s</span>
                  </div>
                  {review.clientFeedback && (
                    <p className="text-xs text-[#141714] bg-white/80 rounded-lg p-2.5 border border-black/5">
                      {review.clientFeedback}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold text-[#141714]">Tên của bạn</label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="VD: Anh Minh — Chủ quán"
                      maxLength={80}
                      className="w-full px-2.5 py-2 text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <label className="font-semibold text-[#141714]">Nhận xét chi tiết</label>
                      <span className="font-mono-nums text-[#0D4F09]">
                        Đánh dấu tại {currentSec.toFixed(1)}s
                      </span>
                    </div>
                    <textarea
                      rows={4}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      maxLength={600}
                      placeholder="Ghi chú điểm cần chỉnh hoặc lời xác nhận (tạm dừng thanh phát ở đúng giây muốn góp ý)..."
                      className="w-full px-2.5 py-2 text-xs bg-[#F8F9F7] border border-[#DFE3DE] rounded-lg focus:outline-none focus:border-[#0D4F09] resize-none"
                    />
                  </div>

                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmit("approved")}
                      className="w-full inline-flex items-center justify-center gap-1.5 min-h-[38px] rounded-xl bg-[#0D4F09] hover:bg-[#083805] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Duyệt mẫu này ngay</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmit("changes_requested")}
                      className="w-full inline-flex items-center justify-center gap-1.5 min-h-[36px] rounded-xl border border-[#D97706]/40 bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#92400E] text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <MessageSquareWarning className="w-4 h-4" />
                      <span>Yêu cầu chỉnh sửa thêm</span>
                    </button>
                  </div>
                </>
              )}
              {errMsg && <p className="text-[11px] text-[#991B1B]">{errMsg}</p>}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
