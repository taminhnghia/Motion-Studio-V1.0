import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Link2,
  MessageSquareWarning,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type { MotionConfig } from "../types/motion";
import {
  buildShareReviewUrl,
  createClientReviewLink,
  deleteClientReviewLink,
  reopenClientReview,
  subscribeOwnerReviews,
  type ClientReviewSession,
} from "../lib/clientReviewStore";

interface ClientReviewModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  authBusy: boolean;
  onSignInGoogle: () => void;
  brandName: string;
  studioName: string;
  config: MotionConfig;
  onOpenPreviewReviewId: (reviewId: string) => void;
}

export function ClientReviewModal({
  open,
  onClose,
  user,
  authBusy,
  onSignInGoogle,
  brandName,
  studioName,
  config,
  onOpenPreviewReviewId,
}: ClientReviewModalProps) {
  const [note, setNote] = useState("Gửi anh/chị xem trước hiệu ứng logo bản mới nhất ạ.");
  const [creating, setCreating] = useState(false);
  const [reviews, setReviews] = useState<ClientReviewSession[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    const unsub = subscribeOwnerReviews(
      user.uid,
      (items) => setReviews(items),
      (msg) => setErrMsg(msg)
    );
    return () => unsub();
  }, [open, user]);

  if (!open) return null;

  const handleCreate = async () => {
    if (!user || creating) return;
    setCreating(true);
    setErrMsg(null);
    try {
      const created = await createClientReviewLink(user.uid, {
        brandName: brandName || "ROAR COFFEE",
        studioName: studioName || "ROAR Motion Studio",
        note,
        config,
      });
      const link = buildShareReviewUrl(created.id);
      try {
        await navigator.clipboard.writeText(link);
        setCopiedId(created.id);
        setTimeout(() => setCopiedId(null), 2200);
      } catch {
        // ignore clipboard failure
      }
    } catch {
      setErrMsg("Không thể tạo link duyệt mẫu lúc này. Vui lòng thử lại.");
    } finally {
      setCreating(false);
    }
  };

  const handleCopy = async (reviewId: string) => {
    try {
      await navigator.clipboard.writeText(buildShareReviewUrl(reviewId));
      setCopiedId(reviewId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Link duyệt mẫu trực tuyến cho khách hàng"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] bg-white rounded-2xl border border-[#E3E6E1] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#ECEEEB] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#0D4F09]/10 text-[#0D4F09] flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#141714]">
                Link duyệt mẫu trực tuyến (Client Live Review)
              </h2>
              <p className="text-[11px] text-[#5E665E]">
                Gửi link qua Zalo để khách xem hiệu ứng thật, bấm Duyệt & nhận xét theo từng giây
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5E665E] hover:bg-[#F2F4F1] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {!user ? (
            <div className="rounded-xl border border-[#DFE3DE] bg-[#F8F9F7] p-5 text-center flex flex-col items-center gap-3">
              <p className="text-xs text-[#4F574F] max-w-md leading-relaxed">
                Đăng nhập Google miễn phí (1 chạm) để tạo đường dẫn duyệt mẫu lưu trên Cloud Firestore và nhận phản hồi trực tiếp từ khách hàng theo thời gian thực.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignInGoogle}
                className="inline-flex items-center gap-2 px-4 min-h-[38px] rounded-xl bg-[#0D4F09] hover:bg-[#083805] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{authBusy ? "Đang đăng nhập..." : "Đăng nhập Google để tạo link duyệt mẫu"}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Create New Review Link Card */}
              <div className="rounded-xl border border-[#DCE5DA] bg-[#F5FAF4] p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0D4F09]">
                    Tạo link duyệt cho kịch bản hiện tại ({brandName || "ROAR COFFEE"})
                  </span>
                  <span className="text-[11px] text-[#4F574F]">
                    {config.proofMode ? "Đang bật đóng dấu bản nháp" : "Bản rõ nét không đóng dấu"}
                  </span>
                </div>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={280}
                  placeholder="Lời nhắn gửi khách hàng..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CFE0CC] rounded-lg focus:outline-none focus:border-[#0D4F09]"
                />
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => void handleCreate()}
                    className="inline-flex items-center gap-1.5 px-4 min-h-[36px] rounded-xl bg-[#0D4F09] hover:bg-[#083805] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{creating ? "Đang tạo link..." : "Tạo & sao chép link gửi khách"}</span>
                  </button>
                </div>
              </div>

              {errMsg && <p className="text-xs text-[#991B1B]">{errMsg}</p>}

              {/* Existing Review Links List */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#141714]">
                  Các link duyệt mẫu đã gửi ({reviews.length})
                </span>
                {reviews.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#DFE3DE] p-5 text-center text-xs text-[#5E665E]">
                    Chưa có link duyệt mẫu nào. Bấm nút phía trên để tạo link đầu tiên gửi khách qua Zalo!
                  </div>
                ) : (
                  reviews.map((rv) => (
                    <div
                      key={rv.id}
                      className="rounded-xl border border-[#E3E6E1] bg-white p-3 flex flex-col gap-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-bold text-[#141714] truncate">
                            {rv.brandName}
                          </span>
                          {rv.status === "approved" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E8F7E6] text-[#0D4F09]">
                              <CheckCircle2 className="w-3 h-3" />
                              Khách đã duyệt
                            </span>
                          ) : rv.status === "changes_requested" ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF3C7] text-[#92400E]">
                              <MessageSquareWarning className="w-3 h-3" />
                              Cần chỉnh sửa
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F2F4F1] text-[#4F574F]">
                              <Clock className="w-3 h-3" />
                              Đang chờ khách duyệt
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleCopy(rv.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F2F4F1] hover:bg-[#E5EAE3] text-[11px] font-semibold text-[#141714] cursor-pointer"
                          >
                            {copiedId === rv.id ? (
                              <Check className="w-3 h-3 text-[#0D4F09]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedId === rv.id ? "Đã chép" : "Chép link"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenPreviewReviewId(rv.id);
                            }}
                            title="Xem góc nhìn khách hàng"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0D4F09]/10 hover:bg-[#0D4F09]/18 text-[11px] font-semibold text-[#0D4F09] cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Mở xem</span>
                          </button>
                          {rv.status === "changes_requested" && (
                            <button
                              type="button"
                              onClick={() => void reopenClientReview(rv.id, config)}
                              title="Cập nhật bản mới & mở duyệt lại"
                              className="p-1.5 rounded-lg bg-[#F2F4F1] hover:bg-[#E5EAE3] text-[#0D4F09] cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void deleteClientReviewLink(rv.id)}
                            title="Xóa link duyệt"
                            className="p-1.5 rounded-lg text-[#5E665E] hover:text-[#991B1B] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {rv.clientFeedback && (
                        <div className="rounded-lg bg-[#FAFBF9] border border-[#E7EAE5] px-2.5 py-2 text-[11px] text-[#2C332C]">
                          <div className="font-semibold text-[#141714]">
                            {rv.clientName || "Khách hàng"} · Nhận xét tại giây{" "}
                            <span className="font-mono-nums text-[#0D4F09]">
                              {rv.feedbackTimestampSec.toFixed(1)}s
                            </span>
                          </div>
                          <p className="mt-0.5 leading-relaxed">{rv.clientFeedback}</p>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
