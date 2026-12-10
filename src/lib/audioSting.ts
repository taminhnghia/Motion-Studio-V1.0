import type { SoundStingId } from "../types/motion";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

/**
 * Decodes a user-uploaded audio file (MP3, WAV, M4A, OGG) into an AudioBuffer
 * for live preview and video export muxing.
 */
export async function decodeCustomAudioFile(file: File): Promise<AudioBuffer> {
  const ctx = getAudioContext();
  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ Web Audio API.");
  }
  const arrayBuf = await file.arrayBuffer();
  return await ctx.decodeAudioData(arrayBuf.slice(0));
}

function scheduleCustomBuffer(
  ctx: AudioContext,
  destination: AudioNode,
  buffer: AudioBuffer,
  durationSec: number,
  startOffsetSec = 0
): void {
  const now = ctx.currentTime + startOffsetSec;
  const playLen = Math.min(buffer.duration, Math.max(0.4, durationSec));
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.75, now + Math.min(0.08, playLen * 0.15));
  const fadeOutStart = Math.max(now + 0.1, now + playLen - 0.28);
  gain.gain.setValueAtTime(0.75, fadeOutStart);
  gain.gain.exponentialRampToValueAtTime(0.001, now + playLen);

  src.connect(gain);
  gain.connect(destination);
  src.start(now, 0, playLen);
  src.stop(now + playLen + 0.05);
}

/**
 * Schedules a clean, studio-grade procedural sound sting (or uploaded custom audio clip)
 * onto any Web Audio destination (speakers for live preview OR MediaStreamAudioDestinationNode for video export).
 */
export function scheduleSoundSting(
  ctx: AudioContext,
  destination: AudioNode,
  sting: SoundStingId,
  durationSec: number,
  startOffsetSec = 0,
  customBuffer?: AudioBuffer | null
): void {
  if (sting === "none") return;

  if (sting === "custom") {
    if (customBuffer) {
      scheduleCustomBuffer(ctx, destination, customBuffer, durationSec, startOffsetSec);
    }
    return;
  }

  const now = ctx.currentTime + startOffsetSec;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.32, now);
  master.connect(destination);

  const makeNoise = (lenSec: number) => {
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * lenSec));
    const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    return src;
  };

  const lockInTime = now + Math.min(0.95, durationSec * 0.28);

  if (sting === "whoosh-chime") {
    const noise = makeNoise(0.85);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.setValueAtTime(2.6, now);
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(2100, lockInTime);
    filter.frequency.exponentialRampToValueAtTime(480, lockInTime + 0.35);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.28, lockInTime - 0.04);
    nGain.gain.exponentialRampToValueAtTime(0.001, lockInTime + 0.35);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 0.85);

    const notes = [523.25, 659.25, 783.99, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(freq, lockInTime + idx * 0.055);

      const t0 = lockInTime + idx * 0.055;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.18 / (idx * 0.4 + 1), t0 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(2.0, durationSec * 0.65));

      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + Math.min(2.1, durationSec * 0.68));
    });
    return;
  }

  if (sting === "bass-impact") {
    const hitTime = now + Math.min(0.45, durationSec * 0.16);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(165, hitTime);
    osc.frequency.exponentialRampToValueAtTime(44, hitTime + 0.42);

    gain.gain.setValueAtTime(0.0001, hitTime);
    gain.gain.linearRampToValueAtTime(0.65, hitTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 1.05);

    osc.connect(gain);
    gain.connect(master);
    osc.start(hitTime);
    osc.stop(hitTime + 1.1);

    const click = makeNoise(0.09);
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(1200, hitTime);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.32, hitTime);
    cGain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 0.08);
    click.connect(hp);
    hp.connect(cGain);
    cGain.connect(master);
    click.start(hitTime);
    click.stop(hitTime + 0.09);

    const tail = ctx.createOscillator();
    const tGain = ctx.createGain();
    tail.type = "triangle";
    tail.frequency.setValueAtTime(440, hitTime + 0.06);
    tGain.gain.setValueAtTime(0.0001, hitTime + 0.06);
    tGain.gain.linearRampToValueAtTime(0.12, hitTime + 0.12);
    tGain.gain.exponentialRampToValueAtTime(0.0001, hitTime + 1.2);
    tail.connect(tGain);
    tGain.connect(master);
    tail.start(hitTime + 0.06);
    tail.stop(hitTime + 1.25);
    return;
  }

  if (sting === "cafe-warm") {
    const chord = [349.23, 440.0, 523.25, 659.25, 783.99];
    chord.forEach((freq, i) => {
      const t0 = now + 0.08 + i * 0.11;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const lp = ctx.createBiquadFilter();

      osc1.type = "sine";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(freq, t0);
      osc2.frequency.setValueAtTime(freq * 2, t0);

      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1800, t0);
      lp.frequency.exponentialRampToValueAtTime(600, t0 + 1.4);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.15, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(1.8, durationSec * 0.65));

      const osc2Gain = ctx.createGain();
      osc2Gain.gain.setValueAtTime(0.18, t0);

      osc1.connect(lp);
      osc2.connect(osc2Gain);
      osc2Gain.connect(lp);
      lp.connect(gain);
      gain.connect(master);

      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + 1.9);
      osc2.stop(t0 + 1.9);
    });
    return;
  }

  if (sting === "digital-pulse") {
    const seq = [329.63, 493.88, 659.25, 987.77, 659.25];
    seq.forEach((freq, idx) => {
      const t0 = now + 0.06 + idx * 0.14;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t0);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(3200, t0);
      filter.frequency.exponentialRampToValueAtTime(420, t0 + 0.28);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);

      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }
}

/**
 * Plays a live sound sting or custom audio clip through speakers.
 */
export function playLiveSoundSting(
  sting: SoundStingId,
  durationSec: number,
  customBuffer?: AudioBuffer | null
): void {
  if (sting === "none") return;
  if (sting === "custom" && !customBuffer) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    ctx
      .resume()
      .then(() => {
        scheduleSoundSting(ctx, ctx.destination, sting, durationSec, 0.02, customBuffer);
      })
      .catch(() => {
        // Ignore autoplay blocks silently
      });
  } else {
    scheduleSoundSting(ctx, ctx.destination, sting, durationSec, 0.02, customBuffer);
  }
}

/**
 * Creates a dedicated MediaStream audio track for MP4/WebM video export muxing.
 */
export function createExportAudioTrack(
  sting: SoundStingId,
  durationSec: number,
  customBuffer?: AudioBuffer | null
): { track: MediaStreamTrack | null; cleanup: () => void } {
  if (sting === "none" || (sting === "custom" && !customBuffer)) {
    return { track: null, cleanup: () => {} };
  }

  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return { track: null, cleanup: () => {} };

  const ctx = new Ctor();
  const dest = ctx.createMediaStreamDestination();
  scheduleSoundSting(ctx, dest, sting, durationSec, 0.04, customBuffer);

  const track = dest.stream.getAudioTracks()[0] ?? null;
  return {
    track,
    cleanup: () => {
      try {
        track?.stop();
        void ctx.close();
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}
