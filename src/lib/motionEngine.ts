import type { LogoSegment, MotionConfig, SegmentedLogo } from "../types/motion";
import { getBuiltInStingEnvelope, sampleBeatEnergy } from "./audioBeatSync";
import { getTintedCanvas } from "./logoSegmenter";
import { getBackdropMeta, getLogoColorMeta } from "./motionPresets";

// --- Deterministic Easing & Pseudo-Random Utilities ---

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function range(t: number, start: number, end: number): number {
  if (end <= start) return t >= start ? 1 : 0;
  return clamp01((t - start) / (end - start));
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeOutExpo(t: number): number {
  const c = clamp01(t);
  return c === 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBack(t: number, overshoot = 1.45): number {
  const c = clamp01(t);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + overshoot * Math.pow(c - 1, 2);
}

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

interface SegmentTransform {
  dx: number;
  dy: number;
  scaleX: number;
  scaleY: number;
  skewX?: number;
  skewY?: number;
  rot: number;
  alpha: number;
  highlight?: number;
}

function computeSegmentTransform(
  seg: LogoSegment,
  logo: SegmentedLogo,
  t: number,
  config: MotionConfig
): SegmentTransform {
  const intensity = config.intensity;
  const orderFrac =
    seg.zoneCount > 1 ? seg.orderInZone / (seg.zoneCount - 1) : 0;

  const dirX = Math.cos(seg.angle);
  const dirY = Math.sin(seg.angle);
  const tanX = -dirY;
  const tanY = dirX;

  switch (config.preset) {
    case "kinetic-assembly": {
      if (seg.zone === "emblem-arc") {
        const p = range(t, seg.orderInZone * 0.055, 0.28 + seg.orderInZone * 0.055);
        const e = easeOutBack(p, 1.15 * intensity);
        const inv = 1 - e;
        const dist = 54 * intensity;
        const breathe =
          t > 0.45
            ? Math.sin((t - 0.45) * Math.PI * 2 * 1.1 + seg.orderInZone * 2.1) *
              2.2 *
              intensity *
              clamp01((t - 0.45) / 0.15)
            : 0;

        return {
          dx: (tanX * dist * 0.85 + dirX * dist * 0.45) * inv + dirX * breathe,
          dy: (tanY * dist * 0.85 + dirY * dist * 0.45) * inv + dirY * breathe,
          scaleX: 0.65 + 0.35 * e,
          scaleY: 0.65 + 0.35 * e,
          rot: -0.38 * intensity * inv,
          alpha: clamp01(p * 2.2),
        };
      }

      if (seg.zone === "emblem-block") {
        const start = 0.09 + orderFrac * 0.24;
        const p = range(t, start, start + 0.18);
        const e = easeOutBack(p, 1.55 * intensity);
        const inv = 1 - e;
        const dist = 42 * intensity;

        const pulseActive = range(t, 0.52, 0.92);
        const wave =
          pulseActive > 0 && pulseActive < 1
            ? Math.exp(-Math.pow((pulseActive - orderFrac) * 6.5, 2))
            : 0;

        return {
          dx: (dirX * dist * 0.65 - tanX * dist * 0.7) * inv + dirX * wave * 4.5 * intensity,
          dy: (dirY * dist * 0.65 - tanY * dist * 0.7) * inv + dirY * wave * 4.5 * intensity,
          scaleX: (0.25 + 0.75 * e) * (1 + wave * 0.14 * intensity),
          scaleY: (0.25 + 0.75 * e) * (1 + wave * 0.14 * intensity),
          rot: 0.45 * intensity * inv,
          alpha: clamp01(p * 2.4),
          highlight: wave * 0.45,
        };
      }

      if (seg.zone === "wordmark") {
        const start = 0.27 + orderFrac * 0.19;
        const p = range(t, start, start + 0.15);
        const e = easeOutBack(p, 1.2 * intensity);
        const inv = 1 - e;
        return {
          dx: 0,
          dy: 28 * intensity * inv,
          scaleX: 0.86 + 0.14 * e,
          scaleY: 0.86 + 0.14 * e,
          rot: 0,
          alpha: clamp01(p * 2.2),
        };
      }

      const start = 0.46 + orderFrac * 0.14;
      const p = range(t, start, start + 0.16);
      const e = easeOutCubic(p);
      return {
        dx: 0,
        dy: 16 * intensity * (1 - e),
        scaleX: 1,
        scaleY: 1,
        rot: 0,
        alpha: e,
      };
    }

    case "roast-loop": {
      const twoPi = Math.PI * 2;
      const phase = t * twoPi;

      if (seg.zone === "emblem-arc") {
        const wave = Math.sin(phase - seg.angle);
        const breath = (0.5 + 0.5 * wave) * 4.2 * intensity;
        return {
          dx: dirX * breath,
          dy: dirY * breath,
          scaleX: 1 + wave * 0.025 * intensity,
          scaleY: 1 + wave * 0.025 * intensity,
          rot: Math.sin(phase + seg.orderInZone * 2.094) * 0.032 * intensity,
          alpha: 1,
        };
      }

      if (seg.zone === "emblem-block") {
        const blockPhase = phase - orderFrac * twoPi;
        const w1 = Math.sin(blockPhase);
        const pulse = Math.pow(Math.max(0, w1), 2);
        return {
          dx: dirX * pulse * 6.5 * intensity + tanX * Math.cos(blockPhase) * 3.0 * intensity,
          dy: dirY * pulse * 6.5 * intensity + tanY * Math.cos(blockPhase) * 3.0 * intensity,
          scaleX: 1 + pulse * 0.18 * intensity,
          scaleY: 1 + pulse * 0.18 * intensity,
          rot: Math.sin(blockPhase) * 0.1 * intensity,
          alpha: 0.78 + 0.22 * (0.5 + 0.5 * w1),
          highlight: pulse * 0.55,
        };
      }

      if (seg.zone === "wordmark") {
        const w = Math.sin(phase - orderFrac * Math.PI * 1.4);
        const lift = Math.max(0, w) * 3.5 * intensity;
        return {
          dx: 0,
          dy: -lift,
          scaleX: 1 + Math.max(0, w) * 0.025 * intensity,
          scaleY: 1 + Math.max(0, w) * 0.025 * intensity,
          rot: 0,
          alpha: 1,
        };
      }

      const tw = Math.sin(phase - orderFrac * 1.2 - 0.6);
      return {
        dx: 0,
        dy: tw * 1.6 * intensity,
        scaleX: 1,
        scaleY: 1,
        rot: 0,
        alpha: 0.92 + 0.08 * (0.5 + 0.5 * Math.cos(phase)),
      };
    }

    case "vortex-converge": {
      if (seg.zone === "emblem-arc" || seg.zone === "emblem-block") {
        const delay = seg.zone === "emblem-arc" ? 0.02 : 0.05 + orderFrac * 0.08;
        const p = range(t, delay, delay + 0.34);
        const e = easeOutExpo(p);
        const inv = 1 - e;

        const swirlAngle = inv * Math.PI * 1.15 * intensity;
        const expand = 1 + inv * (seg.zone === "emblem-block" ? 1.45 : 0.95) * intensity;

        const relX = seg.cx - logo.emblemCenter.x;
        const relY = seg.cy - logo.emblemCenter.y;
        const cosA = Math.cos(swirlAngle);
        const sinA = Math.sin(swirlAngle);
        const targetX = (relX * cosA - relY * sinA) * expand;
        const targetY = (relX * sinA + relY * cosA) * expand;

        const impact = range(t, 0.34, 0.46);
        const recoil =
          impact > 0 && impact < 1 ? Math.sin(impact * Math.PI) * 3.5 * intensity : 0;

        return {
          dx: targetX - relX + dirX * recoil,
          dy: targetY - relY + dirY * recoil,
          scaleX: 0.35 + 0.65 * e,
          scaleY: 0.35 + 0.65 * e,
          rot: swirlAngle,
          alpha: clamp01(p * 2.6),
        };
      }

      if (seg.zone === "wordmark") {
        const p = range(t, 0.36 + orderFrac * 0.14, 0.5 + orderFrac * 0.14);
        const e = easeOutCubic(p);
        return {
          dx: -18 * intensity * (1 - e),
          dy: 0,
          scaleX: 0.9 + 0.1 * e,
          scaleY: 0.9 + 0.1 * e,
          rot: 0,
          alpha: e,
        };
      }

      const p = range(t, 0.52 + orderFrac * 0.1, 0.68 + orderFrac * 0.1);
      const e = easeOutCubic(p);
      return {
        dx: 0,
        dy: 14 * intensity * (1 - e),
        scaleX: 1,
        scaleY: 1,
        rot: 0,
        alpha: e,
      };
    }

    case "flip-3d-reveal": {
      // Simulated 3D Y-axis card flip per segment with perspective skew and crisp edge glint
      const zoneBase =
        seg.zone === "emblem-arc"
          ? 0.02
          : seg.zone === "emblem-block"
          ? 0.1
          : seg.zone === "wordmark"
          ? 0.28
          : 0.48;
      const zoneSpan =
        seg.zone === "emblem-arc"
          ? 0.12
          : seg.zone === "emblem-block"
          ? 0.22
          : seg.zone === "wordmark"
          ? 0.22
          : 0.14;
      const p = range(t, zoneBase + orderFrac * zoneSpan, zoneBase + orderFrac * zoneSpan + 0.22);
      const e = easeOutBack(p, 0.9 * intensity);
      const inv = 1 - clamp01(e);
      // Angle flips from 90deg (edge-on) to 0deg (face-on)
      const angleY = inv * (Math.PI * 0.52);
      const cosY = Math.cos(angleY);
      const edgeGlint = Math.exp(-Math.pow((p - 0.45) * 6, 2));

      // Subtle living 3D tilt after reveal
      const idleTilt =
        t > 0.65 ? Math.sin((t - 0.65) * Math.PI * 2 * 1.4 + orderFrac * 2) * 0.06 * intensity : 0;

      return {
        dx: 0,
        dy: -10 * intensity * inv,
        scaleX: Math.max(0.02, Math.abs(cosY) * (1 - Math.abs(idleTilt) * 0.2)),
        scaleY: 0.92 + 0.08 * e,
        skewY: Math.sin(angleY) * 0.24 * intensity + idleTilt * 0.35,
        rot: 0,
        alpha: clamp01(p * 3.2),
        highlight: edgeGlint * 0.6,
      };
    }

    case "glitch-pulse": {
      // Seamless loop with crisp rhythmic digital micro-jitters & pop steps
      const twoPi = Math.PI * 2;
      const phase = t * twoPi;
      const inBurst1 = t > 0.16 && t < 0.26;
      const inBurst2 = t > 0.56 && t < 0.64;
      const inBurst3 = t > 0.82 && t < 0.89;
      const glitching = inBurst1 || inBurst2 || inBurst3;

      // Quantized step noise for crisp digital jump
      const stepIdx = Math.floor(t * 28);
      const h1 = hash01(stepIdx * 13.7 + seg.id * 3.1) - 0.5;
      const h2 = hash01(stepIdx * 29.3 + seg.id * 7.9) - 0.5;

      const jitterX = glitching ? h1 * 18 * intensity : 0;
      const jitterY = glitching ? h2 * 7 * intensity : Math.sin(phase + orderFrac * 2) * 1.4 * intensity;
      const blink =
        glitching && hash01(stepIdx * 5.3 + seg.id * 11.1) > 0.84 ? 0.35 : 1;

      return {
        dx: jitterX,
        dy: jitterY,
        scaleX: glitching ? 1 + h1 * 0.12 * intensity : 1,
        scaleY: glitching ? 1 - h2 * 0.08 * intensity : 1,
        skewX: glitching ? h1 * 0.22 * intensity : 0,
        rot: 0,
        alpha: blink,
        highlight: glitching ? Math.abs(h1) * 0.7 : 0,
      };
    }

    case "luxury-sheen": {
      const twoPi = Math.PI * 2;
      const phase = t * twoPi;
      const floatY = Math.sin(phase + seg.angle * 0.8) * 3.0 * intensity;

      if (seg.zone === "emblem-arc") {
        return {
          dx: Math.cos(phase + seg.orderInZone * 2.1) * 1.4 * intensity,
          dy: floatY * 0.85,
          scaleX: 1 + Math.sin(phase) * 0.018 * intensity,
          scaleY: 1 + Math.sin(phase) * 0.018 * intensity,
          rot: Math.sin(phase + seg.orderInZone) * 0.015 * intensity,
          alpha: 1,
        };
      }

      if (seg.zone === "emblem-block") {
        const lev = Math.sin(phase + orderFrac * twoPi) * 4.5 * intensity;
        return {
          dx: dirX * Math.sin(phase + orderFrac * twoPi) * 2.2 * intensity,
          dy: lev,
          scaleX: 1 + Math.sin(phase + orderFrac * twoPi) * 0.06 * intensity,
          scaleY: 1 + Math.sin(phase + orderFrac * twoPi) * 0.06 * intensity,
          rot: Math.cos(phase + orderFrac * twoPi) * 0.04 * intensity,
          alpha: 0.92 + 0.08 * Math.sin(phase + orderFrac * twoPi),
        };
      }

      if (seg.zone === "wordmark") {
        return {
          dx: 0,
          dy: Math.sin(phase - orderFrac * 1.6) * 1.5 * intensity,
          scaleX: 1,
          scaleY: 1,
          rot: 0,
          alpha: 1,
        };
      }

      return {
        dx: 0,
        dy: Math.sin(phase - 1.1) * 1.1 * intensity,
        scaleX: 1,
        scaleY: 1,
        rot: 0,
        alpha: 0.96,
      };
    }

    case "acoustic-wave": {
      const twoPi = Math.PI * 2;
      const phase = t * twoPi;

      if (seg.zone === "emblem-arc") {
        const beat = Math.sin(phase * 2 - seg.orderInZone * 1.5);
        const s = 1 + beat * 0.035 * intensity;
        return {
          dx: dirX * beat * 2.5 * intensity,
          dy: dirY * beat * 2.5 * intensity - Math.abs(Math.sin(phase)) * 3 * intensity,
          scaleX: s,
          scaleY: s,
          rot: Math.sin(phase - seg.orderInZone) * 0.04 * intensity,
          alpha: 1,
        };
      }

      if (seg.zone === "emblem-block") {
        const w = Math.sin(phase * 2 - orderFrac * twoPi);
        return {
          dx: dirX * w * 4.5 * intensity,
          dy: dirY * w * 4.5 * intensity - Math.max(0, w) * 4 * intensity,
          scaleX: 1 + Math.max(0, w) * 0.16 * intensity,
          scaleY: 1 + Math.max(0, w) * 0.16 * intensity,
          rot: w * 0.12 * intensity,
          alpha: 1,
        };
      }

      if (seg.zone === "wordmark") {
        const w = Math.sin(phase * 2 - orderFrac * Math.PI * 2.4);
        const bounce = Math.max(0, w);
        return {
          dx: 0,
          dy: -bounce * 11 * intensity,
          scaleX: 1 - bounce * 0.04 * intensity,
          scaleY: 1 + bounce * 0.08 * intensity,
          rot: Math.cos(phase * 2 - orderFrac * Math.PI * 2.4) * 0.04 * intensity,
          alpha: 1,
        };
      }

      const w = Math.sin(phase * 2 - orderFrac * Math.PI * 1.6 - 0.8);
      return {
        dx: 0,
        dy: -Math.max(0, w) * 4.5 * intensity,
        scaleX: 1,
        scaleY: 1,
        rot: 0,
        alpha: 1,
      };
    }

    case "brand-stamp": {
      if (seg.zone === "emblem-arc") {
        const p = range(t, 0.02, 0.24);
        const e = easeOutBack(p, 1.3 * intensity);
        const inv = 1 - e;
        return {
          dx: 0,
          dy: -24 * intensity * inv,
          scaleX: 1.55 - 0.55 * e,
          scaleY: 1.55 - 0.55 * e,
          rot: 0,
          alpha: clamp01(p * 3),
        };
      }

      if (seg.zone === "emblem-block") {
        const start = 0.18 + orderFrac * 0.2;
        const p = range(t, start, start + 0.14);
        const e = easeOutBack(p, 1.6 * intensity);
        return {
          dx: 0,
          dy: 0,
          scaleX: 0.15 + 0.85 * e,
          scaleY: 0.15 + 0.85 * e,
          rot: (1 - e) * 0.35 * intensity,
          alpha: clamp01(p * 3),
        };
      }

      if (seg.zone === "wordmark") {
        const centerDist = Math.abs(orderFrac - 0.5) * 2;
        const p = range(t, 0.34 + centerDist * 0.1, 0.52 + centerDist * 0.1);
        const e = easeOutCubic(p);
        const inv = 1 - e;
        return {
          dx: (orderFrac - 0.5) * -32 * intensity * inv,
          dy: 10 * intensity * inv,
          scaleX: 0.92 + 0.08 * e,
          scaleY: 0.92 + 0.08 * e,
          rot: 0,
          alpha: e,
        };
      }

      const p = range(t, 0.54, 0.72);
      const e = easeInOutCubic(p);
      return {
        dx: 0,
        dy: 10 * intensity * (1 - e),
        scaleX: 1,
        scaleY: 1,
        rot: 0,
        alpha: e,
      };
    }

    case "origami-unfold": {
      // Geometric hinged paper unfold radiating outward from horizontal/vertical centerlines
      const centerX = logo.bounds.x + logo.bounds.w * 0.5;
      const sideSign = seg.cx >= centerX ? 1 : -1;
      const distFromSpine = Math.abs(seg.cx - centerX) / Math.max(1, logo.bounds.w * 0.5);

      const zoneOffset =
        seg.zone === "emblem-arc"
          ? 0.02
          : seg.zone === "emblem-block"
          ? 0.12
          : seg.zone === "wordmark"
          ? 0.28
          : 0.46;
      const p = range(t, zoneOffset + distFromSpine * 0.16, zoneOffset + distFromSpine * 0.16 + 0.24);
      const e = easeOutBack(p, 0.85 * intensity);
      const inv = 1 - clamp01(e);

      return {
        dx: -sideSign * distFromSpine * 42 * intensity * inv,
        dy: -14 * intensity * inv,
        scaleX: 0.15 + 0.85 * e,
        scaleY: 0.1 + 0.9 * easeOutCubic(p),
        skewX: sideSign * 0.45 * intensity * inv,
        rot: -sideSign * 0.22 * intensity * inv,
        alpha: clamp01(p * 2.8),
      };
    }

    case "magnetic-scatter": {
      // Zero-gravity floating scatter that snaps cleanly together with magnetic pull
      const r1 = (hash01(seg.id * 17.3 + 1.1) - 0.5) * 2;
      const r2 = (hash01(seg.id * 43.9 + 2.7) - 0.5) * 2;
      const r3 = (hash01(seg.id * 91.7 + 4.3) - 0.5) * 2;

      const delay = seg.zone === "tagline" ? 0.16 : seg.zone === "wordmark" ? 0.1 : 0.02;
      const snap = range(t, 0.14 + delay + orderFrac * 0.12, 0.42 + delay + orderFrac * 0.12);
      const e = easeOutBack(snap, 1.35 * intensity);
      const inv = 1 - e;

      const drift = Math.sin(t * Math.PI * 2 + seg.id) * 14 * inv * intensity;
      const scatterX = (r1 * 90 + dirX * 36) * intensity * inv + drift;
      const scatterY = (r2 * 75 + dirY * 36) * intensity * inv + Math.cos(t * Math.PI * 2 + seg.id) * 10 * inv;
      const snapFlash = Math.exp(-Math.pow((snap - 0.72) * 8, 2));

      return {
        dx: scatterX,
        dy: scatterY,
        scaleX: 0.55 + 0.45 * e,
        scaleY: 0.55 + 0.45 * e,
        rot: r3 * 1.1 * intensity * inv,
        alpha: clamp01(t * 6 + 0.2),
        highlight: snapFlash * 0.65,
      };
    }

    case "liquid-ripple": {
      // Silky seamless radial wave undulating smoothly outward from emblem center
      const twoPi = Math.PI * 2;
      const distNorm =
        Math.hypot(seg.cx - logo.emblemCenter.x, seg.cy - logo.emblemCenter.y) /
        Math.max(1, logo.bounds.h * 0.6);
      const wavePhase = t * twoPi - distNorm * 4.2;
      const s = Math.sin(wavePhase);
      const c = Math.cos(wavePhase);

      return {
        dx: dirX * s * 4.5 * intensity,
        dy: c * 5.2 * intensity,
        scaleX: 1 + s * 0.055 * intensity,
        scaleY: 1 - s * 0.045 * intensity,
        skewX: c * 0.045 * intensity,
        rot: s * 0.03 * intensity,
        alpha: 1,
        highlight: Math.max(0, s) * 0.25,
      };
    }

    case "neon-flicker": {
      // Boutique neon-sign ignition with staggered zone warm-up flicker + steady glow
      const igniteAt =
        seg.zone === "emblem-arc"
          ? 0.06
          : seg.zone === "emblem-block"
          ? 0.14 + orderFrac * 0.14
          : seg.zone === "wordmark"
          ? 0.3 + orderFrac * 0.12
          : 0.5;

      let alpha = 0;
      let glow = 0;
      if (t >= igniteAt) {
        const localT = t - igniteAt;
        if (localT < 0.18) {
          // Crisp electric double-flicker before stabilizing
          const step = Math.floor(localT * 45);
          const lit = step % 3 !== 1 && hash01(step * 7.1 + seg.id) > 0.28;
          alpha = lit ? 0.95 : 0.14;
          glow = lit ? 0.75 : 0;
        } else {
          // Subtle living power hum once lit
          const hum = 0.92 + 0.08 * Math.sin(t * Math.PI * 12 + seg.id * 1.7);
          alpha = hum;
          glow = 0.28 + 0.18 * Math.sin(t * Math.PI * 4 + orderFrac * 3);
        }
      }

      return {
        dx: 0,
        dy: 0,
        scaleX: 1,
        scaleY: 1,
        rot: 0,
        alpha,
        highlight: glow * intensity,
      };
    }

    case "cinema-zoom": {
      // Theatrical deep zoom-in with majestic slow settle and letter-tracking contraction
      const centerX = logo.bounds.x + logo.bounds.w * 0.5;
      const centerY = logo.bounds.y + logo.bounds.h * 0.5;
      const relX = seg.cx - centerX;
      const relY = seg.cy - centerY;

      const isText = seg.zone === "wordmark" || seg.zone === "tagline";
      const p = range(t, isText ? 0.14 : 0.0, isText ? 0.62 : 0.52);
      const e = easeOutExpo(p);
      const inv = 1 - e;

      const zoomFactor = (isText ? 0.38 : 0.62) * intensity * inv;
      const slowDrift =
        t > 0.5 ? (t - 0.5) * -0.04 * intensity : 0;

      return {
        dx: relX * (zoomFactor + slowDrift),
        dy: relY * (zoomFactor + slowDrift) + (isText ? 18 * intensity * inv : 0),
        scaleX: 1 + zoomFactor + slowDrift,
        scaleY: 1 + zoomFactor + slowDrift,
        rot: 0,
        alpha: clamp01(p * 1.9),
      };
    }

    case "pendulum-swing": {
      // Playful seamless pendulum swing with phase cascade from emblem down to tagline
      const twoPi = Math.PI * 2;
      const lag =
        seg.zone === "emblem-arc"
          ? 0
          : seg.zone === "emblem-block"
          ? 0.45 + orderFrac * 0.4
          : seg.zone === "wordmark"
          ? 0.95 + orderFrac * 0.35
          : 1.5;

      const swing = Math.sin(t * twoPi - lag);
      const bob = Math.cos(t * twoPi * 2 - lag) * 2.5 * intensity;

      return {
        dx: swing * 9 * intensity,
        dy: -Math.abs(swing) * 3.5 * intensity + bob,
        scaleX: 1,
        scaleY: 1,
        rot: swing * 0.095 * intensity,
        alpha: 1,
      };
    }
  }
}

// Reusable offscreen buffers for compositing sheen & chromatic splits at 60fps
let logoLayerCanvas: HTMLCanvasElement | null = null;
let chromaCyanCanvas: HTMLCanvasElement | null = null;
let chromaRoseCanvas: HTMLCanvasElement | null = null;

function ensureLayer(
  existing: HTMLCanvasElement | null,
  w: number,
  h: number
): HTMLCanvasElement {
  const c = existing ?? document.createElement("canvas");
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}

/**
 * Draw selected Aura / Framing FX behind the logo (seamless deterministic progress01).
 */
function renderAuraLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  emblemX: number,
  emblemY: number,
  emblemR: number,
  t: number,
  config: MotionConfig,
  accentRgb: string,
  isDark: boolean
): void {
  const style = config.auraStyle;
  if (style === "none" && config.preset !== "neon-flicker") return;

  const twoPi = Math.PI * 2;
  const strokeUnit = Math.max(1.5, Math.min(width, height) / 380);

  if (style === "halo" || config.preset === "neon-flicker") {
    const pulse = 0.5 + 0.5 * Math.sin(t * twoPi);
    const radius = Math.max(emblemR * 1.9, Math.min(width, height) * 0.36) * (0.94 + pulse * 0.1);
    const grad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      radius * 0.08,
      width * 0.5,
      height * 0.48,
      radius
    );
    const peak = isDark ? 0.34 + pulse * 0.14 : 0.16 + pulse * 0.08;
    grad.addColorStop(0, `rgba(${accentRgb}, ${peak.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(${accentRgb}, ${(peak * 0.35).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${accentRgb}, 0)`);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  if (style === "orbit-ring") {
    const orbitR = emblemR * 1.24;
    ctx.save();
    ctx.translate(emblemX, emblemY);
    ctx.rotate(t * twoPi);

    // Outer segmented precision arc
    ctx.strokeStyle = `rgba(${accentRgb}, ${isDark ? 0.42 : 0.28})`;
    ctx.lineWidth = strokeUnit * 1.1;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const a0 = (i * twoPi) / 3 + 0.18;
      const a1 = ((i + 1) * twoPi) / 3 - 0.38;
      ctx.beginPath();
      ctx.arc(0, 0, orbitR, a0, a1);
      ctx.stroke();
    }

    // Counter-rotating inner dashed orbit
    ctx.rotate(-t * twoPi * 2);
    ctx.strokeStyle = `rgba(${accentRgb}, ${isDark ? 0.24 : 0.16})`;
    ctx.lineWidth = strokeUnit * 0.8;
    ctx.setLineDash([strokeUnit * 3, strokeUnit * 4.5]);
    ctx.beginPath();
    ctx.arc(0, 0, orbitR * 0.88, 0, twoPi);
    ctx.stroke();

    // Bright orbiting node
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(${accentRgb}, ${isDark ? 0.85 : 0.65})`;
    ctx.beginPath();
    ctx.arc(orbitR, 0, strokeUnit * 2.2, 0, twoPi);
    ctx.fill();
    ctx.restore();
  }

  if (style === "radar-pulse") {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const p = (t + i / 3) % 1;
      const r = emblemR * (0.45 + easeOutCubic(p) * 1.55);
      const alpha = (1 - p) * (isDark ? 0.34 : 0.22);
      ctx.beginPath();
      ctx.arc(emblemX, emblemY, r, 0, twoPi);
      ctx.strokeStyle = `rgba(${accentRgb}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = strokeUnit * (1.2 - p * 0.6);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (style === "frame-draw") {
    const inset = Math.round(Math.min(width, height) * 0.055);
    const fw = width - inset * 2;
    const fh = height - inset * 2;
    const perimeter = (fw + fh) * 2;
    const segLen = perimeter * 0.32;

    ctx.save();
    // Subtle full perimeter guide
    ctx.strokeStyle = `rgba(${accentRgb}, ${isDark ? 0.12 : 0.1})`;
    ctx.lineWidth = strokeUnit;
    ctx.strokeRect(inset, inset, fw, fh);

    // Dual opposite chasing energy strokes around the frame
    ctx.strokeStyle = `rgba(${accentRgb}, ${isDark ? 0.68 : 0.48})`;
    ctx.lineWidth = strokeUnit * 1.5;
    ctx.setLineDash([segLen, perimeter * 0.5 - segLen]);
    ctx.lineDashOffset = -t * perimeter;
    ctx.strokeRect(inset, inset, fw, fh);
    ctx.restore();
  }
}

/**
 * Draw selected Particle FX layer (seamless loop at progress01 ∈ [0, 1)).
 */
function renderParticleLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  emblemX: number,
  emblemY: number,
  emblemR: number,
  t: number,
  config: MotionConfig,
  accentRgb: string,
  isDark: boolean
): void {
  const style = config.particleStyle;
  if (style === "none") return;

  const scaleUnit = Math.min(width, height) / 800;

  if (style === "mosaic") {
    const count = 18;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const f1 = hash01(i * 12.9 + 0.5);
      const f2 = hash01(i * 78.2 + 1.3);
      const life = (t + f1) % 1;
      const fade = Math.sin(life * Math.PI);
      const angle = (i / count) * Math.PI * 2 + f2 * 0.5;
      const orbitR = emblemR * (0.65 + f2 * 0.78);
      const px =
        emblemX +
        Math.cos(angle + life * 0.45) * orbitR * 0.9 +
        Math.sin(life * Math.PI * 2 + i) * 10 * config.intensity * scaleUnit;
      const py =
        emblemY +
        Math.sin(angle) * orbitR * 0.52 -
        life * emblemR * 0.95 * config.intensity;

      const size = Math.max(2, (2.6 + f2 * 3.8) * scaleUnit);
      const alpha = fade * (isDark ? 0.38 : 0.24);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(life * Math.PI + i);
      ctx.fillStyle = `rgba(${accentRgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.roundRect(-size * 0.5, -size * 0.4, size, size * 0.78, size * 0.18);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (style === "sparkle") {
    const count = 16;
    ctx.save();
    for (let i = 0; i < count; i++) {
      const f1 = hash01(i * 19.3 + 2.1);
      const f2 = hash01(i * 53.7 + 4.9);
      const f3 = hash01(i * 97.1 + 0.7);
      const life = (t + f1) % 1;
      // Sharp twinkle pulse
      const twinkle = Math.pow(Math.sin(life * Math.PI), 2.4);
      if (twinkle < 0.04) continue;

      const angle = f2 * Math.PI * 2;
      const dist = emblemR * (0.55 + f3 * 1.15);
      const px = width * 0.5 + Math.cos(angle) * dist * 1.05;
      const py = height * 0.46 + Math.sin(angle) * dist * 0.85;
      const r = (5 + f3 * 7) * scaleUnit * twinkle * (0.75 + 0.25 * config.intensity);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(life * Math.PI * 0.5);
      ctx.fillStyle = `rgba(${accentRgb}, ${(twinkle * (isDark ? 0.82 : 0.55)).toFixed(3)})`;
      // Crisp 4-point editorial star
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? r : r * 0.22;
        const a = (k * Math.PI) / 4;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  if (style === "steam") {
    // Soft curling aromatic coffee-steam wisps rising seamlessly from emblem
    const wisps = 7;
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 0; i < wisps; i++) {
      const f1 = hash01(i * 31.1 + 1.7);
      const life = (t + i / wisps) % 1;
      const fade = Math.sin(life * Math.PI);
      const baseX = emblemX + (i / (wisps - 1) - 0.5) * emblemR * 1.35;
      const startY = emblemY - emblemR * 0.25 - life * emblemR * 0.65;
      const riseH = emblemR * (0.55 + f1 * 0.35) * config.intensity;
      const sway = (10 + f1 * 12) * scaleUnit * config.intensity;

      ctx.beginPath();
      ctx.moveTo(baseX, startY);
      ctx.bezierCurveTo(
        baseX + Math.sin(life * Math.PI * 2 + i) * sway,
        startY - riseH * 0.35,
        baseX - Math.sin(life * Math.PI * 2 + i + 1) * sway,
        startY - riseH * 0.72,
        baseX + Math.cos(life * Math.PI * 2 + i) * sway * 0.6,
        startY - riseH
      );

      ctx.strokeStyle = `rgba(${accentRgb}, ${(fade * (isDark ? 0.24 : 0.14)).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, (5 + f1 * 5) * scaleUnit * (1 - life * 0.35));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (style === "confetti") {
    const count = 24;
    const palette = isDark
      ? ["#D6A856", "#4ADE80", "#F7F4EC", "#38BDF8", "#FB7185"]
      : ["#0D4F09", "#D6A856", "#16A34A", "#EA580C", "#0284C7"];
    ctx.save();
    for (let i = 0; i < count; i++) {
      const f1 = hash01(i * 23.4 + 0.9);
      const f2 = hash01(i * 67.8 + 2.4);
      const f3 = hash01(i * 11.3 + 5.1);
      const life = (t + f1) % 1;
      const fade = Math.sin(life * Math.PI);

      const angle = f2 * Math.PI * 2;
      const burstR = emblemR * (0.4 + easeOutCubic(life) * (1.25 + f3 * 0.65) * config.intensity);
      const px = width * 0.5 + Math.cos(angle) * burstR;
      const py =
        height * 0.46 +
        Math.sin(angle) * burstR * 0.82 +
        life * life * 48 * scaleUnit;

      const rw = (5 + f3 * 5) * scaleUnit;
      const rh = (2.5 + f2 * 2.5) * scaleUnit;
      const flip = Math.cos(life * Math.PI * 6 + i);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle + life * Math.PI * 3);
      ctx.scale(1, Math.max(0.25, Math.abs(flip)));
      ctx.globalAlpha = fade * (isDark ? 0.85 : 0.72);
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(-rw * 0.5, -rh * 0.5, rw, rh);
      ctx.restore();
    }
    ctx.restore();
  }
}

export interface RenderMotionExtras {
  customBgImage?: HTMLImageElement | null;
  qrCanvas?: HTMLCanvasElement | null;
  beatEnvelope?: number[] | null;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

// Extra reusable offscreen buffer for soft mirror reflection pass
let reflectionCanvas: HTMLCanvasElement | null = null;

/**
 * Deterministic, studio-grade Canvas 2D frame renderer.
 * Supports all 14 presets, smart logo-extracted gradients, studio/custom photo backdrops,
 * 3D surface materials (Gold 24K, Chrome, Neon Glow), mirror reflection, watermark positioning & opacity,
 * animated promo headline text, Intro->Hold->Outro closing, Aura, Particles, Sheen, Shadow, RGB Split, and QR End-Card.
 */
export function renderMotionFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress01: number,
  config: MotionConfig,
  logo: SegmentedLogo,
  extras?: RenderMotionExtras
): void {
  const t = ((progress01 % 1) + 1) % 1;
  const backdrop = getBackdropMeta(config.backdrop);
  const logoColor = getLogoColorMeta(config.logoColor);

  const bgPhoto =
    extras?.customBgImage &&
    extras.customBgImage.complete &&
    extras.customBgImage.naturalWidth > 0
      ? extras.customBgImage
      : null;

  const isDarkSurface = bgPhoto ? config.bgOverlay >= 0.25 : backdrop.isDark;

  const domRgb = logo.dominantRgb ?? [13, 79, 9];
  const secRgb = logo.secondaryRgb ?? [214, 168, 86];

  const accentRgb = isDarkSurface
    ? logoColor.hex === "#D6A856" || config.logoMaterial === "gold-foil"
      ? "214, 168, 86"
      : logoColor.hex === "#4ADE80" || config.logoMaterial === "neon-glow"
      ? "74, 222, 128"
      : "247, 244, 236"
    : logoColor.hex === "#D6A856" || config.logoMaterial === "gold-foil"
    ? "180, 130, 42"
    : `${domRgb[0]}, ${domRgb[1]}, ${domRgb[2]}`;

  // Outro closing envelope (Intro -> Hold -> Graceful Outro at t in [0.83, 1.0])
  const outroP = config.enableOutro ? range(t, 0.83, 0.99) : 0;
  const outroEase = easeInOutCubic(outroP);
  const outroAlpha = 1 - outroEase;
  const outroScale = 1 - outroEase * 0.1;

  // Audio Beat Sync reactive energy (100% free Web Audio API envelope)
  const activeEnvelope = config.enableBeatSync
    ? extras?.beatEnvelope && extras.beatEnvelope.length > 0
      ? extras.beatEnvelope
      : getBuiltInStingEnvelope(config.soundSting)
    : null;
  const beatEnergy = config.enableBeatSync
    ? Math.min(1.5, sampleBeatEnergy(activeEnvelope, t) * (config.beatSensitivity ?? 0.85))
    : 0;
  const beatScaleBoost = 1 + beatEnergy * 0.085;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // 1. Studio Backdrop (Custom/Curated Photo OR Dynamic Brand Gradient OR Solid Studio Palette)
  if (bgPhoto) {
    const imgW = bgPhoto.naturalWidth;
    const imgH = bgPhoto.naturalHeight;
    const blurPx = Math.max(0, Math.min(20, config.bgBlur)) * (Math.min(width, height) / 800);
    const pad = blurPx * 2.4;
    const targetW = width + pad * 2;
    const targetH = height + pad * 2;
    const coverScale = Math.max(targetW / imgW, targetH / imgH);
    const drawBgW = imgW * coverScale;
    const drawBgH = imgH * coverScale;
    const drawBgX = (width - drawBgW) * 0.5;
    const drawBgY = (height - drawBgH) * 0.5;

    ctx.save();
    if (blurPx > 0.25) {
      ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    }
    ctx.drawImage(bgPhoto, drawBgX, drawBgY, drawBgW, drawBgH);
    ctx.restore();

    if (config.bgOverlay > 0.01) {
      ctx.fillStyle = `rgba(10, 13, 10, ${Math.min(0.85, config.bgOverlay).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);

      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        Math.min(width, height) * 0.18,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, `rgba(0, 0, 0, ${(config.bgOverlay * 0.42).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }
  } else if (!backdrop.isTransparent) {
    if (backdrop.id === "brand-soft") {
      const grad = ctx.createRadialGradient(
        width * 0.48,
        height * 0.4,
        width * 0.05,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.82
      );
      grad.addColorStop(0, mixRgb([255, 255, 255], domRgb, 0.04));
      grad.addColorStop(0.62, mixRgb([250, 251, 249], domRgb, 0.11));
      grad.addColorStop(1, mixRgb([238, 240, 236], secRgb, 0.2));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    } else if (backdrop.id === "brand-deep") {
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.42,
        width * 0.04,
        width * 0.5,
        height * 0.52,
        Math.max(width, height) * 0.8
      );
      grad.addColorStop(0, mixRgb([18, 20, 18], domRgb, 0.52));
      grad.addColorStop(0.58, mixRgb([10, 12, 10], domRgb, 0.34));
      grad.addColorStop(1, mixRgb([6, 7, 6], secRgb, 0.14));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    } else {
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.44,
        width * 0.06,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.76
      );
      grad.addColorStop(0, backdrop.bgHex);
      grad.addColorStop(1, backdrop.bgSecondaryHex);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // Reserve clean zones for Headline, End-Card, QR, and Reflection
  const hasHeadline = config.headlineText.trim().length > 0;
  const hasLocation = config.locationBadge.trim().length > 0;
  const hasCta = config.ctaText.trim().length > 0;
  const qrImg = extras?.qrCanvas && extras.qrCanvas.width > 0 ? extras.qrCanvas : null;
  const hasQr = Boolean(qrImg && config.qrUrl.trim().length > 0);
  const hasEndCardText = hasLocation || hasCta;
  const isCornerWatermark = config.logoPosition !== "center";

  const reserveTop = hasHeadline && config.headlinePosition === "top" ? height * 0.13 : 0;
  const reserveBottomHeadline =
    hasHeadline && config.headlinePosition === "bottom" ? height * 0.11 : 0;

  const reserveBottomEndCard = hasQr
    ? Math.max(height * 0.17, Math.min(width, height) * 0.19)
    : hasLocation && hasCta
    ? height * 0.15
    : hasEndCardText
    ? height * 0.115
    : 0;

  const reserveBottom = reserveBottomEndCard + reserveBottomHeadline;
  const reflectionPad = config.showReflection && !isCornerWatermark ? height * 0.075 : 0;

  const safeScale = Math.max(0.16, Math.min(config.scale, 0.86));
  const usableW = width * safeScale;
  const usableH = Math.max(40, height - reserveTop - reserveBottom - reflectionPad) * safeScale;
  const fitScale = Math.min(usableW / logo.bounds.w, usableH / logo.bounds.h);

  const drawW = logo.bounds.w * fitScale;
  const drawH = logo.bounds.h * fitScale;

  // Position logo (center OR 4-corner product watermark placement)
  const marginX = Math.round(width * 0.055);
  const marginY = Math.round(height * 0.055);
  let targetBoxX = (width - drawW) * 0.5;
  let targetBoxY =
    reserveTop + (height - reserveTop - reserveBottom - reflectionPad - drawH) * 0.5;

  if (config.logoPosition === "top-left") {
    targetBoxX = marginX;
    targetBoxY = Math.max(marginY, reserveTop + marginY * 0.35);
  } else if (config.logoPosition === "top-right") {
    targetBoxX = width - marginX - drawW;
    targetBoxY = Math.max(marginY, reserveTop + marginY * 0.35);
  } else if (config.logoPosition === "bottom-left") {
    targetBoxX = marginX;
    targetBoxY = height - Math.max(marginY, reserveBottom + marginY * 0.35) - drawH;
  } else if (config.logoPosition === "bottom-right") {
    targetBoxX = width - marginX - drawW;
    targetBoxY = height - Math.max(marginY, reserveBottom + marginY * 0.35) - drawH;
  }

  // Apply Interactive Canvas Composer free-drag offsets (if configured)
  if (typeof config.logoOffsetX === "number" && config.logoOffsetX !== 0) {
    targetBoxX += Math.max(-0.45, Math.min(0.45, config.logoOffsetX)) * width;
  }
  if (typeof config.logoOffsetY === "number" && config.logoOffsetY !== 0) {
    targetBoxY += Math.max(-0.45, Math.min(0.45, config.logoOffsetY)) * height;
  }

  const originX = targetBoxX - logo.bounds.x * fitScale;
  const originY = targetBoxY - logo.bounds.y * fitScale;

  const emblemScreenX = originX + logo.emblemCenter.x * fitScale;
  const emblemScreenY = originY + logo.emblemCenter.y * fitScale;
  const emblemScreenR = logo.emblemRadius * fitScale;

  const logoMasterAlpha = clamp01(config.logoOpacity * outroAlpha);

  // 2. Aura & Frame FX behind logo (scaled by outroAlpha)
  if (outroAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = outroAlpha;
    renderAuraLayer(
      ctx,
      width,
      height,
      emblemScreenX,
      emblemScreenY,
      emblemScreenR,
      t,
      config,
      accentRgb,
      isDarkSurface
    );

    // Beat Sync subtle radial shockwave pulse behind logo
    if (beatEnergy > 0.06) {
      const pulseR = Math.max(emblemScreenR * 1.45, Math.min(width, height) * 0.28) * (1 + beatEnergy * 0.26);
      const bGrad = ctx.createRadialGradient(
        emblemScreenX,
        emblemScreenY,
        pulseR * 0.08,
        emblemScreenX,
        emblemScreenY,
        pulseR
      );
      const bPeak = Math.min(0.42, beatEnergy * (isDarkSurface ? 0.34 : 0.2));
      bGrad.addColorStop(0, `rgba(${accentRgb}, ${bPeak.toFixed(3)})`);
      bGrad.addColorStop(0.6, `rgba(${accentRgb}, ${(bPeak * 0.28).toFixed(3)})`);
      bGrad.addColorStop(1, `rgba(${accentRgb}, 0)`);
      ctx.save();
      ctx.fillStyle = bGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 3. Preset-specific Impact Rings
    if (
      config.preset === "vortex-converge" ||
      config.preset === "brand-stamp" ||
      config.preset === "magnetic-scatter"
    ) {
      const ringStart =
        config.preset === "vortex-converge"
          ? 0.31
          : config.preset === "magnetic-scatter"
          ? 0.42
          : 0.14;

      for (let rIdx = 0; rIdx < 2; rIdx++) {
        const rp = range(t, ringStart + rIdx * 0.07, ringStart + 0.32 + rIdx * 0.07);
        if (rp > 0 && rp < 1) {
          const re = easeOutCubic(rp);
          const radius = emblemScreenR * (0.72 + re * (0.95 + rIdx * 0.25));
          const alpha = (1 - rp) * (rIdx === 0 ? 0.34 : 0.18);
          ctx.save();
          ctx.beginPath();
          ctx.arc(emblemScreenX, emblemScreenY, radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${accentRgb}, ${alpha.toFixed(3)})`;
          ctx.lineWidth = Math.max(1.5, (2.6 - rIdx * 0.8) * (1 - rp * 0.6));
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 4. Particle FX Layer
    renderParticleLayer(
      ctx,
      width,
      height,
      emblemScreenX,
      emblemScreenY,
      emblemScreenR,
      t,
      config,
      accentRgb,
      isDarkSurface
    );
    ctx.restore();
  }

  // 5. Render animated logo segments onto isolated composition layer
  logoLayerCanvas = ensureLayer(logoLayerCanvas, width, height);
  const lctx = logoLayerCanvas.getContext("2d");

  if (lctx && logoMasterAlpha > 0.005) {
    lctx.clearRect(0, 0, width, height);
    lctx.imageSmoothingEnabled = true;
    lctx.imageSmoothingQuality = "high";

    for (const seg of logo.segments) {
      const tr = computeSegmentTransform(seg, logo, t, config);
      if (tr.alpha <= 0.004) continue;

      const sprite = getTintedCanvas(seg.canvas, seg.tintedCache, logoColor.hex);
      const cxScreen = originX + seg.cx * fitScale;
      const cyScreen = originY + seg.cy * fitScale;

      lctx.save();
      lctx.globalAlpha = clamp01(tr.alpha);
      lctx.translate(cxScreen + tr.dx * fitScale, cyScreen + tr.dy * fitScale);
      if (tr.rot !== 0) lctx.rotate(tr.rot);
      if ((tr.skewX && tr.skewX !== 0) || (tr.skewY && tr.skewY !== 0)) {
        lctx.transform(1, tr.skewY ?? 0, tr.skewX ?? 0, 1, 0, 0);
      }
      if (tr.scaleX !== 1 || tr.scaleY !== 1) lctx.scale(tr.scaleX, tr.scaleY);

      lctx.drawImage(
        sprite,
        (seg.x - seg.cx) * fitScale,
        (seg.y - seg.cy) * fitScale,
        seg.w * fitScale,
        seg.h * fitScale
      );

      if (tr.highlight && tr.highlight > 0.02) {
        lctx.globalCompositeOperation = "lighter";
        lctx.globalAlpha = Math.min(0.6, tr.highlight * 0.45);
        lctx.drawImage(
          sprite,
          (seg.x - seg.cx) * fitScale,
          (seg.y - seg.cy) * fitScale,
          seg.w * fitScale,
          seg.h * fitScale
        );
      }

      lctx.restore();
    }

    // 5b. 3D Surface Materials masked strictly to logo silhouette (Gold 24K Foil / Brushed Chrome / Neon Core)
    if (config.logoMaterial === "gold-foil" || config.logoMaterial === "chrome-silver") {
      const shimmerShift = Math.sin(t * Math.PI * 2) * drawW * 0.35;
      lctx.save();
      lctx.globalCompositeOperation = "source-atop";
      const matGrad = lctx.createLinearGradient(
        targetBoxX - drawW * 0.25 + shimmerShift,
        targetBoxY,
        targetBoxX + drawW * 1.25 + shimmerShift,
        targetBoxY + drawH
      );

      if (config.logoMaterial === "gold-foil") {
        matGrad.addColorStop(0.0, "#6E470A");
        matGrad.addColorStop(0.24, "#D6A33E");
        matGrad.addColorStop(0.45, "#FFF4C2");
        matGrad.addColorStop(0.56, "#E7B74E");
        matGrad.addColorStop(0.78, "#9A6716");
        matGrad.addColorStop(1.0, "#F6D984");
      } else {
        // Brushed Platinum Chrome Silver
        matGrad.addColorStop(0.0, "#4B5563");
        matGrad.addColorStop(0.25, "#D1D5DB");
        matGrad.addColorStop(0.47, "#FFFFFF");
        matGrad.addColorStop(0.55, "#9CA3AF");
        matGrad.addColorStop(0.78, "#374151");
        matGrad.addColorStop(1.0, "#E5E7EB");
      }

      lctx.fillStyle = matGrad;
      lctx.fillRect(0, 0, width, height);
      lctx.restore();
    } else if (config.logoMaterial === "neon-glow") {
      // Bright electric core highlight tinted cleanly to accent/logo hue
      lctx.save();
      lctx.globalCompositeOperation = "source-atop";
      const neonCore =
        logoColor.hex === "#D6A856"
          ? "#FDE68A"
          : logoColor.hex === "#4ADE80"
          ? "#BBF7D0"
          : "#F0FDF4";
      lctx.fillStyle = neonCore;
      lctx.globalAlpha = 0.34 + 0.14 * Math.sin(t * Math.PI * 4);
      lctx.fillRect(0, 0, width, height);
      lctx.restore();
    }

    // 6. Specular Studio Light Sheen masked strictly to logo silhouette
    if (config.showSheen) {
      const isLoopPreset =
        config.preset === "roast-loop" ||
        config.preset === "acoustic-wave" ||
        config.preset === "liquid-ripple" ||
        config.preset === "pendulum-swing" ||
        config.preset === "glitch-pulse";

      const sheenPhase =
        config.preset === "luxury-sheen"
          ? (t * 1.45) % 1
          : isLoopPreset
          ? range(t, 0.14, 0.86)
          : range(t, 0.58, 0.94);

      if (sheenPhase > 0 && sheenPhase < 1) {
        const sweepX = originX + logo.bounds.x * fitScale - drawW * 0.45 + sheenPhase * drawW * 1.9;
        const sweepWidth = drawW * 0.34;

        lctx.save();
        lctx.globalCompositeOperation = "source-atop";
        const sheenGrad = lctx.createLinearGradient(
          sweepX - sweepWidth,
          originY,
          sweepX + sweepWidth,
          originY + drawH * 0.85
        );
        const sheenColor = isDarkSurface ? "255, 252, 240" : "255, 255, 255";
        const peakOpacity =
          config.preset === "luxury-sheen" || config.preset === "cinema-zoom"
            ? isDarkSurface
              ? 0.58
              : 0.68
            : isDarkSurface
            ? 0.44
            : 0.54;

        sheenGrad.addColorStop(0, `rgba(${sheenColor}, 0)`);
        sheenGrad.addColorStop(0.45, `rgba(${sheenColor}, ${peakOpacity})`);
        sheenGrad.addColorStop(0.55, `rgba(${sheenColor}, ${peakOpacity})`);
        sheenGrad.addColorStop(1, `rgba(${sheenColor}, 0)`);

        lctx.fillStyle = sheenGrad;
        lctx.fillRect(0, 0, width, height);
        lctx.restore();
      }
    }

    // Apply Outro & Beat Sync scale around logo center when compositing onto main stage
    const logoCenterX = targetBoxX + drawW * 0.5;
    const logoCenterY = targetBoxY + drawH * 0.5;
    const totalLogoScale = outroScale * beatScaleBoost;

    ctx.save();
    ctx.globalAlpha = logoMasterAlpha;
    if (Math.abs(totalLogoScale - 1) > 0.001) {
      ctx.translate(logoCenterX, logoCenterY);
      ctx.scale(totalLogoScale, totalLogoScale);
      ctx.translate(-logoCenterX, -logoCenterY);
    }

    // 6b. Mirror Floor Reflection right beneath the logo
    if (config.showReflection) {
      reflectionCanvas = ensureLayer(reflectionCanvas, width, height);
      const refCtx = reflectionCanvas.getContext("2d");
      if (refCtx) {
        const floorY = targetBoxY + drawH + Math.max(2, Math.round(height * 0.008));
        const refHeight = Math.max(24, drawH * 0.38);

        refCtx.clearRect(0, 0, width, height);
        refCtx.save();
        refCtx.translate(0, floorY * 2);
        refCtx.scale(1, -0.82);
        refCtx.drawImage(logoLayerCanvas, 0, 0);
        refCtx.restore();

        // Vertical fade mask so reflection melts smoothly into the studio floor
        refCtx.save();
        refCtx.globalCompositeOperation = "destination-in";
        const fade = refCtx.createLinearGradient(0, floorY, 0, floorY + refHeight);
        fade.addColorStop(0, "rgba(0, 0, 0, 0.34)");
        fade.addColorStop(0.48, "rgba(0, 0, 0, 0.12)");
        fade.addColorStop(1, "rgba(0, 0, 0, 0)");
        refCtx.fillStyle = fade;
        refCtx.fillRect(0, floorY - 4, width, refHeight + 24);
        refCtx.restore();

        ctx.drawImage(reflectionCanvas, 0, 0);
      }
    }

    // 7. Chromatic RGB Split (when showChromatic enabled OR during glitch-pulse bursts)
    const isGlitchBurst =
      config.preset === "glitch-pulse" &&
      ((t > 0.16 && t < 0.26) || (t > 0.56 && t < 0.64) || (t > 0.82 && t < 0.89));

    if (config.showChromatic || isGlitchBurst) {
      const splitPx =
        (isGlitchBurst ? 7.5 : 3.5 + Math.sin(t * Math.PI * 4) * 1.8) *
        config.intensity *
        (width / 800);

      chromaCyanCanvas = ensureLayer(chromaCyanCanvas, width, height);
      chromaRoseCanvas = ensureLayer(chromaRoseCanvas, width, height);
      const cCtx = chromaCyanCanvas.getContext("2d");
      const rCtx = chromaRoseCanvas.getContext("2d");

      if (cCtx && rCtx) {
        cCtx.clearRect(0, 0, width, height);
        cCtx.drawImage(logoLayerCanvas, 0, 0);
        cCtx.globalCompositeOperation = "source-in";
        cCtx.fillStyle = "#06B6D4";
        cCtx.fillRect(0, 0, width, height);
        cCtx.globalCompositeOperation = "source-over";

        rCtx.clearRect(0, 0, width, height);
        rCtx.drawImage(logoLayerCanvas, 0, 0);
        rCtx.globalCompositeOperation = "source-in";
        rCtx.fillStyle = "#F43F5E";
        rCtx.fillRect(0, 0, width, height);
        rCtx.globalCompositeOperation = "source-over";

        ctx.save();
        ctx.globalAlpha = logoMasterAlpha * (isGlitchBurst ? 0.52 : 0.34);
        ctx.drawImage(chromaCyanCanvas, -splitPx, 0);
        ctx.drawImage(chromaRoseCanvas, splitPx, 0);
        ctx.restore();
      }
    }

    // 8. Composite main logo layer onto stage (with Neon bloom, 3D elevation shadow, or glitch slicing)
    ctx.save();
    if (config.logoMaterial === "neon-glow") {
      const pulse = 0.82 + 0.24 * Math.sin(t * Math.PI * 4);
      const neonColor =
        logoColor.hex === "#D6A856"
          ? "rgba(250, 204, 21, 0.9)"
          : logoColor.hex === "#4ADE80"
          ? "rgba(74, 222, 128, 0.92)"
          : isDarkSurface
          ? "rgba(74, 222, 128, 0.92)"
          : `rgba(${domRgb[0]}, ${domRgb[1]}, ${domRgb[2]}, 0.78)`;

      ctx.shadowColor = neonColor;
      ctx.shadowBlur = Math.max(14, Math.round(width * 0.036 * pulse));
      ctx.drawImage(logoLayerCanvas, 0, 0);
      ctx.shadowBlur = Math.max(6, Math.round(width * 0.015 * pulse));
      ctx.drawImage(logoLayerCanvas, 0, 0);
    } else if (config.showShadow) {
      ctx.shadowColor = isDarkSurface
        ? "rgba(0, 0, 0, 0.62)"
        : "rgba(13, 45, 11, 0.24)";
      ctx.shadowBlur = Math.max(8, Math.round(width * 0.024));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(4, Math.round(height * 0.014));
    }

    if (isGlitchBurst) {
      const slices = 5;
      const sliceH = Math.ceil(height / slices);
      const step = Math.floor(t * 36);
      for (let s = 0; s < slices; s++) {
        const sy = s * sliceH;
        const sh = Math.min(sliceH, height - sy);
        const hVal = hash01(step * 17.3 + s * 9.7) - 0.5;
        const shift = Math.abs(hVal) > 0.22 ? hVal * 26 * config.intensity * (width / 800) : 0;
        ctx.drawImage(logoLayerCanvas, 0, sy, width, sh, shift, sy, width, sh);
      }
    } else {
      ctx.drawImage(logoLayerCanvas, 0, 0);
    }
    ctx.restore();
    ctx.restore();
  }

  // 8b. Animated Promo / Headline Text Overlay
  if (hasHeadline && outroAlpha > 0.01) {
    const rawHeadline = config.headlineText.trim();
    const isAlwaysOnLoop =
      config.preset === "roast-loop" ||
      config.preset === "luxury-sheen" ||
      config.preset === "acoustic-wave" ||
      config.preset === "liquid-ripple" ||
      config.preset === "pendulum-swing" ||
      config.preset === "glitch-pulse";

    const hP = isAlwaysOnLoop
      ? config.headlineStyle === "typewriter"
        ? range(t, 0.02, 0.55)
        : 1
      : range(t, 0.12, 0.42);
    const hEase = easeOutCubic(hP);

    if (hP > 0.01) {
      const minSide = Math.min(width, height);
      const baseFontPx = Math.max(
        14,
        Math.round(minSide * 0.042 * Math.max(0.7, Math.min(1.4, config.headlineSize)))
      );
      const fontFamily =
        config.headlineFont === "serif"
          ? 'Georgia, "Times New Roman", serif'
          : config.headlineFont === "sans"
          ? '"Plus Jakarta Sans", sans-serif'
          : '"Outfit", "Plus Jakarta Sans", sans-serif';
      const fontWeight = config.headlineFont === "serif" ? "700" : "700";

      const headY =
        config.headlinePosition === "top"
          ? Math.round(height * 0.082)
          : Math.round(height - reserveBottomEndCard - height * 0.068);

      const textColor = isDarkSurface
        ? logoColor.hex === "#D6A856" || config.logoMaterial === "gold-foil"
          ? "#F5D98E"
          : "#F7F6F2"
        : "#122411";

      let displayStr = rawHeadline;
      if (config.headlineStyle === "typewriter") {
        const chars = Math.max(1, Math.ceil(rawHeadline.length * clamp01(hP)));
        displayStr = rawHeadline.slice(0, chars);
      }

      ctx.save();
      ctx.font = `${fontWeight} ${baseFontPx}px ${fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const maxHeadW = width * 0.88;
      while (ctx.measureText(displayStr).width > maxHeadW && displayStr.length > 6) {
        displayStr = displayStr.slice(0, -2) + "…";
      }

      let dy = 0;
      let sc = 1;
      let alpha = outroAlpha;

      if (config.headlineStyle === "slide-up") {
        dy = (1 - hEase) * baseFontPx * 0.65;
        alpha *= hEase;
      } else if (config.headlineStyle === "fade-scale") {
        sc = 0.88 + 0.12 * hEase;
        alpha *= hEase;
      } else if (config.headlineStyle === "glow-reveal") {
        alpha *= hEase;
        ctx.shadowColor = `rgba(${accentRgb}, ${(0.75 * hEase).toFixed(2)})`;
        ctx.shadowBlur = Math.round(baseFontPx * 0.65);
      } else if (config.headlineStyle === "typewriter") {
        alpha *= clamp01(hP * 5);
      }

      if (bgPhoto && config.headlineStyle !== "glow-reveal") {
        ctx.shadowColor = isDarkSurface ? "rgba(0, 0, 0, 0.55)" : "rgba(255, 255, 255, 0.65)";
        ctx.shadowBlur = 8;
      }

      const headOffX =
        typeof config.headlineOffsetX === "number"
          ? Math.max(-0.42, Math.min(0.42, config.headlineOffsetX)) * width
          : 0;
      const headOffY =
        typeof config.headlineOffsetY === "number"
          ? Math.max(-0.42, Math.min(0.42, config.headlineOffsetY)) * height
          : 0;

      ctx.globalAlpha = clamp01(alpha);
      ctx.translate(width * 0.5 + headOffX, headY + dy + headOffY);
      if (sc !== 1) ctx.scale(sc, sc);
      ctx.fillStyle = textColor;
      ctx.fillText(displayStr, 0, 0);

      // Subtle blinking caret for typewriter while typing
      if (config.headlineStyle === "typewriter" && hP < 0.98) {
        const tw = ctx.measureText(displayStr).width;
        const caretVisible = Math.floor(t * 16) % 2 === 0;
        if (caretVisible) {
          ctx.fillRect(tw * 0.5 + 3, -baseFontPx * 0.45, Math.max(2, baseFontPx * 0.08), baseFontPx * 0.9);
        }
      }
      ctx.restore();
    }
  }

  // 9. End-Card Lower-Third (Store Location + Hotline/Website CTA + Scannable QR Code)
  if ((hasEndCardText || hasQr) && outroAlpha > 0.01) {
    const isAlwaysOnLoop =
      config.preset === "roast-loop" ||
      config.preset === "luxury-sheen" ||
      config.preset === "acoustic-wave" ||
      config.preset === "liquid-ripple" ||
      config.preset === "pendulum-swing" ||
      config.preset === "glitch-pulse";

    const cardProgress = isAlwaysOnLoop ? 1 : easeOutCubic(range(t, 0.54, 0.76));

    if (cardProgress > 0.01) {
      const minSide = Math.min(width, height);
      const marginBottom = Math.round(height * 0.042);
      const textColor = isDarkSurface
        ? logoColor.hex === "#D6A856" || config.logoMaterial === "gold-foil"
          ? "#F0D18D"
          : "#F2F1EC"
        : "#122411";
      const subTextColor = isDarkSurface
        ? "rgba(242, 241, 236, 0.76)"
        : "rgba(18, 36, 17, 0.74)";
      const lineColor = isDarkSurface
        ? "rgba(247, 244, 236, 0.24)"
        : "rgba(13, 79, 9, 0.2)";

      let qrCardW = 0;
      if (hasQr && qrImg) {
        const qrSize = Math.round(
          Math.max(46, Math.min(minSide * 0.145, reserveBottomEndCard * 0.68))
        );
        const pad = Math.max(5, Math.round(qrSize * 0.1));
        const labelStr = config.qrLabel.trim();
        const labelFontSize = Math.max(9, Math.round(qrSize * 0.165));
        const labelH = labelStr ? Math.round(labelFontSize * 1.45) : 0;
        qrCardW = qrSize + pad * 2;
        const qrCardH = qrSize + pad * 2 + labelH;
        const qrX = width - marginX - qrCardW;
        const qrY = height - marginBottom - qrCardH + (1 - cardProgress) * 14;

        ctx.save();
        ctx.globalAlpha = cardProgress * outroAlpha;
        ctx.shadowColor = "rgba(0, 0, 0, 0.2)";
        ctx.shadowBlur = Math.max(6, Math.round(minSide * 0.018));
        ctx.shadowOffsetY = Math.max(2, Math.round(minSide * 0.006));

        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(qrX, qrY, qrCardW, qrCardH, Math.max(6, Math.round(pad * 1.4)));
        ctx.fill();

        ctx.shadowColor = "transparent";
        ctx.drawImage(qrImg, qrX + pad, qrY + pad, qrSize, qrSize);

        if (labelStr) {
          ctx.font = `600 ${labelFontSize}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = "#141714";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          let dispLabel = labelStr;
          while (ctx.measureText(dispLabel).width > qrCardW - pad * 1.2 && dispLabel.length > 5) {
            dispLabel = dispLabel.slice(0, -2) + "…";
          }
          ctx.fillText(dispLabel, qrX + qrCardW * 0.5, qrY + pad + qrSize + labelH * 0.54);
        }
        ctx.restore();
      }

      if (hasEndCardText) {
        const primaryFont = Math.max(12, Math.round(minSide * 0.0245));
        const secondaryFont = Math.max(11, Math.round(minSide * 0.02));
        const alignLeft = hasQr;
        const textAnchorX = alignLeft ? marginX : width * 0.5;
        const maxTextW = alignLeft
          ? Math.max(80, width - marginX * 2 - qrCardW - Math.round(width * 0.04))
          : width * 0.84;

        const blockCenterY =
          height -
          Math.max(marginBottom + primaryFont * 1.15, reserveBottomEndCard * 0.52) +
          (1 - cardProgress) * 10;

        ctx.save();
        ctx.globalAlpha = cardProgress * 0.95 * outroAlpha;

        if (bgPhoto) {
          ctx.shadowColor = isDarkSurface ? "rgba(0, 0, 0, 0.55)" : "rgba(255, 255, 255, 0.6)";
          ctx.shadowBlur = 6;
        }

        const ruleW = Math.min(maxTextW * 0.45, 140) * cardProgress;
        const ruleY =
          hasLocation && hasCta
            ? blockCenterY - primaryFont * 1.25
            : blockCenterY - primaryFont * 1.05;
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = Math.max(1, width / 900);
        ctx.beginPath();
        if (alignLeft) {
          ctx.moveTo(textAnchorX, ruleY);
          ctx.lineTo(textAnchorX + ruleW, ruleY);
        } else {
          ctx.moveTo(textAnchorX - ruleW * 0.5, ruleY);
          ctx.lineTo(textAnchorX + ruleW * 0.5, ruleY);
        }
        ctx.stroke();

        ctx.textAlign = alignLeft ? "left" : "center";
        ctx.textBaseline = "middle";

        const fitText = (raw: string): string => {
          let s = raw.trim();
          while (ctx.measureText(s).width > maxTextW && s.length > 6) {
            s = s.slice(0, -2) + "…";
          }
          return s;
        };

        if (hasLocation && hasCta) {
          ctx.font = `600 ${primaryFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = textColor;
          ctx.fillText(fitText(config.locationBadge), textAnchorX, blockCenterY - primaryFont * 0.35);

          ctx.font = `500 ${secondaryFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = subTextColor;
          ctx.fillText(fitText(config.ctaText), textAnchorX, blockCenterY + secondaryFont * 0.95);
        } else if (hasLocation) {
          ctx.font = `600 ${primaryFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = textColor;
          ctx.fillText(fitText(config.locationBadge), textAnchorX, blockCenterY);
        } else if (hasCta) {
          ctx.font = `600 ${primaryFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = textColor;
          ctx.fillText(fitText(config.ctaText), textAnchorX, blockCenterY);
        }
        ctx.restore();
      }
    }
  }

  // 10. Client Proof Watermark Overlay (when proofMode is active before client payment)
  if (config.proofMode) {
    const label = (config.proofText || "BẢN XEM TRƯỚC · CHƯA THANH TOÁN").trim().toUpperCase();
    const minSide = Math.min(width, height);
    const wmFont = Math.max(13, Math.round(minSide * 0.032));
    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.rotate(-Math.PI / 6);
    ctx.font = `700 ${wmFont}px "Outfit", "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const strokeCol = isDarkSurface ? "rgba(0, 0, 0, 0.32)" : "rgba(255, 255, 255, 0.48)";
    const fillCol = isDarkSurface ? "rgba(255, 255, 255, 0.24)" : "rgba(20, 23, 20, 0.16)";
    const stepX = Math.max(wmFont * 13, width * 0.55);
    const stepY = Math.max(wmFont * 4.2, height * 0.22);

    for (let y = -height; y <= height; y += stepY) {
      for (let x = -width; x <= width; x += stepX) {
        const offsetX = Math.round(y / stepY) % 2 === 0 ? 0 : stepX * 0.5;
        ctx.lineWidth = Math.max(1.5, wmFont * 0.08);
        ctx.strokeStyle = strokeCol;
        ctx.strokeText(label, x + offsetX, y);
        ctx.fillStyle = fillCol;
        ctx.fillText(label, x + offsetX, y);
      }
    }
    ctx.restore();
  }

  ctx.restore();
}

