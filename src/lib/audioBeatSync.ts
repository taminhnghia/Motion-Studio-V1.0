import type { SoundStingId } from "../types/motion";

/**
 * Pure client-side Web Audio API beat energy extractor (100% free, zero APIs).
 * Computes normalized RMS + positive transient onset envelope across `bins` buckets
 * covering the active animation duration so logo scale, aura, and glow pulse in sync with music.
 */
export function extractBeatEnvelope(
  buffer: AudioBuffer,
  durationSec: number,
  bins = 64
): number[] {
  const sampleRate = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const maxSamples = Math.min(ch0.length, Math.max(1, Math.floor(durationSec * sampleRate)));
  const binSize = Math.max(1, Math.floor(maxSamples / bins));

  const rms: number[] = new Array(bins).fill(0);
  let maxRms = 0.0001;

  for (let b = 0; b < bins; b++) {
    const start = b * binSize;
    const end = Math.min(maxSamples, start + binSize);
    if (start >= end) break;
    // Stride sampling for fast extraction even on long MP3 files
    const step = Math.max(1, Math.floor((end - start) / 256));
    let sumSq = 0;
    let count = 0;
    for (let i = start; i < end; i += step) {
      const sample = ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i];
      sumSq += sample * sample;
      count++;
    }
    const val = count > 0 ? Math.sqrt(sumSq / count) : 0;
    rms[b] = val;
    if (val > maxRms) maxRms = val;
  }

  // Combine normalized RMS energy + transient onset punch so beats feel crisp
  const envelope: number[] = new Array(bins).fill(0);
  let prev = 0;
  let peak = 0.0001;
  for (let b = 0; b < bins; b++) {
    const norm = rms[b] / maxRms;
    const onset = Math.max(0, norm - prev * 0.72);
    const combined = norm * 0.55 + onset * 0.95;
    envelope[b] = combined;
    if (combined > peak) peak = combined;
    prev = norm;
  }

  for (let b = 0; b < bins; b++) {
    // Shape with slight contrast curve for clean rhythmic bounce
    const v = Math.max(0, Math.min(1, envelope[b] / peak));
    envelope[b] = Number(Math.pow(v, 1.35).toFixed(4));
  }

  return envelope;
}

/**
 * Provides a deterministic rhythmic envelope for built-in Web Audio sound stings
 * when Beat Sync is enabled without an uploaded custom track.
 */
export function getBuiltInStingEnvelope(sting: SoundStingId, bins = 64): number[] {
  const env: number[] = new Array(bins).fill(0);
  if (sting === "none") return env;

  for (let i = 0; i < bins; i++) {
    const t = i / bins;
    let val = 0;
    if (sting === "bass-impact") {
      val = Math.exp(-Math.pow((t - 0.16) * 14, 2)) + 0.45 * Math.exp(-Math.pow((t - 0.55) * 9, 2));
    } else if (sting === "digital-pulse") {
      // 5 crisp synth beats
      const beats = [0.06, 0.22, 0.38, 0.54, 0.7];
      for (const b of beats) {
        val = Math.max(val, Math.exp(-Math.pow((t - b) * 18, 2)));
      }
    } else if (sting === "cafe-warm") {
      const chords = [0.08, 0.2, 0.32, 0.44, 0.56];
      for (const b of chords) {
        val = Math.max(val, 0.75 * Math.exp(-Math.pow((t - b) * 12, 2)));
      }
    } else {
      // whoosh-chime swell + lock-in chime
      val =
        0.55 * Math.exp(-Math.pow((t - 0.28) * 11, 2)) +
        0.85 * Math.exp(-Math.pow((t - 0.36) * 14, 2));
    }
    env[i] = Math.max(0, Math.min(1, val));
  }
  return env;
}

/**
 * Smoothly samples beat energy ∈ [0, 1] at deterministic progress01 ∈ [0, 1).
 */
export function sampleBeatEnergy(
  envelope: number[] | null | undefined,
  progress01: number
): number {
  if (!envelope || envelope.length === 0) return 0;
  const t = ((progress01 % 1) + 1) % 1;
  const fIdx = t * (envelope.length - 1);
  const i0 = Math.floor(fIdx);
  const i1 = Math.min(envelope.length - 1, i0 + 1);
  const frac = fIdx - i0;
  return envelope[i0] * (1 - frac) + envelope[i1] * frac;
}
