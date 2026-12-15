import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import { DEFAULT_MOTION_CONFIG } from "./motionPresets";
import type { MotionConfig } from "../types/motion";

export type ClientReviewStatus = "pending" | "approved" | "changes_requested";

export interface ClientReviewSession {
  id: string;
  ownerId: string;
  brandName: string;
  studioName: string;
  note: string;
  config: MotionConfig;
  status: ClientReviewStatus;
  clientName: string;
  clientFeedback: string;
  feedbackTimestampSec: number;
  updatedAtMs: number;
}

function sanitizeStr(val: string | undefined, maxLen: number): string {
  return (val ?? "").trim().slice(0, maxLen);
}

function generateReviewId(): string {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let out = "rv_";
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      out += chars[bytes[i] % chars.length];
    }
    return out;
  }
  for (let i = 0; i < 20; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function parseReviewDoc(
  docId: string,
  data: Record<string, unknown>
): ClientReviewSession | null {
  try {
    const rawConfig =
      typeof data.configJson === "string" ? JSON.parse(data.configJson) : {};
    const mergedConfig: MotionConfig = {
      ...DEFAULT_MOTION_CONFIG,
      ...(typeof rawConfig === "object" && rawConfig !== null ? rawConfig : {}),
    };
    const updatedTs = data.updatedAt as Timestamp | undefined;
    const statusRaw = data.status;
    const status: ClientReviewStatus =
      statusRaw === "approved" || statusRaw === "changes_requested"
        ? statusRaw
        : "pending";

    return {
      id: typeof data.id === "string" ? data.id : docId,
      ownerId: typeof data.ownerId === "string" ? data.ownerId : "",
      brandName: typeof data.brandName === "string" ? data.brandName : "ROAR COFFEE",
      studioName:
        typeof data.studioName === "string" ? data.studioName : "ROAR Motion Studio",
      note: typeof data.note === "string" ? data.note : "",
      config: mergedConfig,
      status,
      clientName: typeof data.clientName === "string" ? data.clientName : "",
      clientFeedback: typeof data.clientFeedback === "string" ? data.clientFeedback : "",
      feedbackTimestampSec:
        typeof data.feedbackTimestampSec === "number" ? data.feedbackTimestampSec : 0,
      updatedAtMs:
        updatedTs && typeof updatedTs.toMillis === "function"
          ? updatedTs.toMillis()
          : Date.now(),
    };
  } catch {
    return null;
  }
}

export async function createClientReviewLink(
  ownerId: string,
  input: {
    brandName: string;
    studioName: string;
    note: string;
    config: MotionConfig;
  }
): Promise<ClientReviewSession> {
  const reviewId = generateReviewId();
  const path = `reviews/${reviewId}`;
  const brandName = sanitizeStr(input.brandName, 100) || "ROAR COFFEE";
  const studioName = sanitizeStr(input.studioName, 80) || "ROAR Motion Studio";
  const note = sanitizeStr(input.note, 300);
  const configJson = JSON.stringify(input.config).slice(0, 6000);

  const payload = {
    id: reviewId,
    ownerId,
    brandName,
    studioName,
    note,
    configJson,
    status: "pending" as const,
    clientName: "",
    clientFeedback: "",
    feedbackTimestampSec: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "reviews", reviewId), payload);
    return {
      id: reviewId,
      ownerId,
      brandName,
      studioName,
      note,
      config: input.config,
      status: "pending",
      clientName: "",
      clientFeedback: "",
      feedbackTimestampSec: 0,
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeOwnerReviews(
  ownerId: string,
  onUpdate: (items: ClientReviewSession[]) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  const q = query(
    collection(db, "reviews"),
    where("ownerId", "==", ownerId),
    orderBy("updatedAt", "desc"),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: ClientReviewSession[] = [];
      snap.forEach((d) => {
        const parsed = parseReviewDoc(d.id, d.data() as Record<string, unknown>);
        if (parsed) items.push(parsed);
      });
      onUpdate(items);
    },
    (err) => {
      onError?.("Không thể tải danh sách link duyệt mẫu lúc này.");
      try {
        handleFirestoreError(err, OperationType.LIST, "reviews");
      } catch {
        // Logged
      }
    }
  );
}

export function subscribeSingleReview(
  reviewId: string,
  onUpdate: (item: ClientReviewSession | null) => void,
  onError?: (msg: string) => void
): Unsubscribe {
  const path = `reviews/${reviewId}`;
  return onSnapshot(
    doc(db, "reviews", reviewId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(parseReviewDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      onError?.("Không thể mở bản xem trước này. Vui lòng đăng nhập Google để xác thực.");
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // Logged
      }
    }
  );
}

export async function submitClientReviewDecision(
  reviewId: string,
  decision: {
    status: "approved" | "changes_requested";
    clientName: string;
    clientFeedback: string;
    feedbackTimestampSec: number;
  }
): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, "reviews", reviewId), {
      status: decision.status,
      clientName: sanitizeStr(decision.clientName, 80) || "Khách hàng",
      clientFeedback: sanitizeStr(decision.clientFeedback, 600),
      feedbackTimestampSec: Math.max(
        0,
        Math.min(30, Number(decision.feedbackTimestampSec.toFixed(2)))
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function reopenClientReview(
  reviewId: string,
  nextConfig: MotionConfig
): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await updateDoc(doc(db, "reviews", reviewId), {
      configJson: JSON.stringify(nextConfig).slice(0, 6000),
      status: "pending",
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteClientReviewLink(reviewId: string): Promise<void> {
  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, "reviews", reviewId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function buildShareReviewUrl(reviewId: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set("review", reviewId);
  return url.toString();
}
