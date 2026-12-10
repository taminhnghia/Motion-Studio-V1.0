import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export function OfflineIndicator() {
  const [offline, setOffline] = useState<boolean>(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 lg:bottom-4 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#141714] border border-white/15 rounded-xl shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#F59E0B]" />
      <span>Đang làm việc ngoại tuyến (Offline) · Các công cụ thiết kế vẫn hoạt động bình thường</span>
    </div>
  );
}
