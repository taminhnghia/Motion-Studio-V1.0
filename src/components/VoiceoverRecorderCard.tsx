import { useEffect, useRef, useState } from "react";
import { Check, Mic, Play, Square, Trash2 } from "lucide-react";

interface VoiceoverRecorderCardProps {
  onApplyVoiceoverFile: (file: File) => void;
  onEnableBeatSync: () => void;
}

const MAX_SECONDS = 15;

export function VoiceoverRecorderCard({
  onApplyVoiceoverFile,
  onEnableBeatSync,
}: VoiceoverRecorderCardProps) {
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [level, setLevel] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const timerRef = useRef<number>(0);
  const chunksRef = useRef<BlobPart[]>([]);

  const cleanupStreams = () => {
    cancelAnimationFrame(rafRef.current);
    clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close().catch(() => undefined);
    }
    audioCtxRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupStreams();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [recordedUrl]);

  const stopRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      rec.stop();
    }
    setRecording(false);
    setLevel(0);
    cleanupStreams();
  };

  const startRecording = async () => {
    setError(null);
    setApplied(false);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Trình duyệt không hỗ trợ ghi âm trực tiếp từ Micro.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Live microphone VU meter via Web Audio AnalyserNode
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const updateMeter = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        setLevel(Math.min(1, rms * 3.8));
        rafRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || "audio/webm" });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
      };

      recorder.start();
      setRecording(true);
      setElapsedSec(0);
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const sec = (Date.now() - startedAt) / 1000;
        setElapsedSec(sec);
        if (sec >= MAX_SECONDS) {
          stopRecording();
        }
      }, 100);
    } catch {
      setError("Chưa được cấp quyền Micro. Hãy cho phép quyền Micro trên trình duyệt.");
      cleanupStreams();
    }
  };

  const handleApplyToIntro = () => {
    if (!recordedBlob) return;
    const ext = recordedBlob.type.includes("mp4") ? "m4a" : "webm";
    const file = new File([recordedBlob], `long-tieng-roar.${ext}`, {
      type: recordedBlob.type || "audio/webm",
    });
    onApplyVoiceoverFile(file);
    onEnableBeatSync();
    setApplied(true);
  };

  const handleClear = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setElapsedSec(0);
    setApplied(false);
    setError(null);
  };

  return (
    <div className="mt-1 rounded-xl bg-[#F8F9F7] border border-[#E7EAE5] p-2.5 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#141714]">
          <Mic className="w-3.5 h-3.5 text-[#0D4F09]" />
          <span>Thu âm lồng tiếng Intro (Micro)</span>
        </span>
        <span className="font-mono-nums text-[10px] text-[#5E665E]">
          {recording ? `${elapsedSec.toFixed(1)}s / ${MAX_SECONDS}s` : "Miễn phí · Tối đa 15s"}
        </span>
      </div>

      {/* Live recording VU bar */}
      {recording && (
        <div className="w-full h-2 rounded-full bg-[#E3E6E1] overflow-hidden">
          <div
            className="h-full bg-[#0D4F09] transition-[width] duration-75"
            style={{ width: `${Math.max(8, Math.round(level * 100))}%` }}
          />
        </div>
      )}

      <div className="flex items-center gap-1.5">
        {!recording ? (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg bg-[#141714] hover:bg-[#272D27] text-white cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>{recordedBlob ? "Thu âm lại" : "Bắt đầu thu lời chào"}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>Dừng ghi âm</span>
          </button>
        )}

        {recordedUrl && !recording && (
          <>
            <button
              type="button"
              onClick={() => {
                const a = new Audio(recordedUrl);
                void a.play().catch(() => undefined);
              }}
              title="Nghe lại bản thu"
              className="inline-flex items-center justify-center w-8 h-[30px] rounded-lg border border-[#DFE3DE] bg-white text-[#141714] hover:bg-[#F2F4F1] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleClear}
              title="Xóa bản thu"
              className="inline-flex items-center justify-center w-8 h-[30px] rounded-lg border border-[#DFE3DE] bg-white text-[#5E665E] hover:text-[#991B1B] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {recordedBlob && !recording && (
        <button
          type="button"
          onClick={handleApplyToIntro}
          className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[30px] text-[11px] font-semibold rounded-lg bg-[#0D4F09] hover:bg-[#083805] text-white cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>
            {applied
              ? "Đã ghép vào Video & đồng bộ nhịp giọng nói!"
              : "Ghép vào Video & đồng bộ nhịp (Beat Sync)"}
          </span>
        </button>
      )}

      {error && <p className="text-[11px] text-[#991B1B]">{error}</p>}
    </div>
  );
}
