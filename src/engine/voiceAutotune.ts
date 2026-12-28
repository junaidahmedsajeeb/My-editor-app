import type { AutotuneScale, AutotuneSettings } from "../types";

const SCALE_PITCH_CLASSES: Record<AutotuneScale, number[]> = {
  // Major Pentatonic (C, D, E, G, A) - ideal for upbeat commercial voices
  commercial_pop: [0, 2, 4, 7, 9],
  // Warm Dorian / Natural commercial flow (C, D, Eb, F, G, A, Bb)
  luxury_warm: [0, 2, 3, 5, 7, 9, 10],
  // Full Major (C, D, E, F, G, A, B)
  bright_major: [0, 2, 4, 5, 7, 9, 11],
  // Grounded Minor Pentatonic (C, Eb, F, G, Bb) - deep confident narration
  deep_podcast: [0, 3, 5, 7, 10],
};

function detectFramePitchHz(
  samples: Float32Array,
  start: number,
  windowSize: number,
  sampleRate: number,
  minHz: number,
  maxHz: number
): number | null {
  let rms = 0;
  for (let i = 0; i < windowSize; i++) {
    const v = samples[start + i] || 0;
    rms += v * v;
  }
  rms = Math.sqrt(rms / windowSize);
  if (rms < 0.015) return null; // skip silence / soft unvoiced breaths

  const minLag = Math.max(12, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(windowSize - 4, Math.floor(sampleRate / minHz));

  let bestLag = -1;
  let bestCorr = 0;
  let energy0 = 0;

  for (let i = 0; i < windowSize - maxLag; i++) {
    const s = samples[start + i] || 0;
    energy0 += s * s;
  }
  if (energy0 < 1e-6) return null;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let cross = 0;
    let energyLag = 0;
    const limit = windowSize - maxLag;
    for (let i = 0; i < limit; i++) {
      const a = samples[start + i] || 0;
      const b = samples[start + i + lag] || 0;
      cross += a * b;
      energyLag += b * b;
    }
    const denom = Math.sqrt(energy0 * Math.max(1e-8, energyLag));
    const corr = cross / denom;
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  if (bestLag <= 0 || bestCorr < 0.62) return null;
  return sampleRate / bestLag;
}

function nearestScaleMidiRatio(freqHz: number, scale: AutotuneScale, strength: number): number {
  const midi = 69 + 12 * Math.log2(freqHz / 440);
  const allowed = SCALE_PITCH_CLASSES[scale];

  let nearestMidi = midi;
  let minDiff = Infinity;
  const baseOctave = Math.floor(midi / 12) - 1;

  for (let oct = baseOctave; oct <= baseOctave + 2; oct++) {
    for (const pc of allowed) {
      const candidate = oct * 12 + pc;
      const diff = Math.abs(candidate - midi);
      if (diff < minDiff) {
        minDiff = diff;
        nearestMidi = candidate;
      }
    }
  }

  // Clamp shift within +-1.8 semitones so speech stays natural and intelligible
  const rawShiftSt = Math.max(-1.8, Math.min(1.8, nearestMidi - midi));
  const targetShiftSt = rawShiftSt * Math.max(0, Math.min(1, strength));
  return Math.pow(2, targetShiftSt / 12);
}

/**
 * Lightweight PSOLA-style pitch-quantized autotune for Male & Female studio voices.
 * Keeps CPU & RAM footprint tiny for 2GB RAM servers while delivering crisp pitch-lock.
 */
export function tuneVoiceBuffer(
  ctx: BaseAudioContext,
  source: AudioBuffer,
  autotune: AutotuneSettings,
  detectedGender: "Female" | "Male"
): AudioBuffer {
  const strength = Math.max(0, Math.min(100, autotune.retuneStrength)) / 100;
  if (!autotune.enabled || strength <= 0.02) {
    return source;
  }

  const effectiveGender =
    autotune.gender === "auto" ? detectedGender.toLowerCase() : autotune.gender;
  const minHz = effectiveGender === "female" ? 150 : 78;
  const maxHz = effectiveGender === "female" ? 345 : 210;

  const sampleRate = source.sampleRate;
  const length = source.length;
  const numChannels = source.numberOfChannels;
  const out = ctx.createBuffer(numChannels, length, sampleRate);

  const frameSize = Math.round(sampleRate * 0.028); // ~28ms Hann window
  const hopSize = Math.round(frameSize / 2);

  // Precompute Hann window
  const hann = new Float32Array(frameSize);
  for (let i = 0; i < frameSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (frameSize - 1)));
  }

  // Analyze pitch on channel 0 and derive per-frame ratios with temporal smoothing
  const ch0 = source.getChannelData(0);
  const frameRatios: number[] = [];
  let prevRatio = 1.0;

  for (let pos = 0; pos < length; pos += hopSize) {
    const f0 = detectFramePitchHz(ch0, pos, frameSize, sampleRate, minHz, maxHz);
    const rawRatio = f0 ? nearestScaleMidiRatio(f0, autotune.scale, strength) : 1.0;
    const smoothFactor = f0 ? 0.35 + strength * 0.45 : 0.25;
    const smoothed = prevRatio + (rawRatio - prevRatio) * smoothFactor;
    prevRatio = smoothed;
    frameRatios.push(smoothed);
  }

  for (let ch = 0; ch < numChannels; ch++) {
    const srcData = source.getChannelData(ch);
    const dstData = out.getChannelData(ch);
    const normAcc = new Float32Array(length);

    let frameIdx = 0;
    for (let pos = 0; pos < length; pos += hopSize) {
      const ratio = frameRatios[frameIdx++] ?? 1.0;
      const half = frameSize * 0.5;

      for (let i = 0; i < frameSize; i++) {
        const outIdx = pos + i;
        if (outIdx >= length) break;
        const win = hann[i];
        // Resample inside frame centered on middle so phase stays coherent
        const srcOffset = half + (i - half) * ratio;
        const srcPos = pos + srcOffset;
        const i0 = Math.max(0, Math.min(length - 1, Math.floor(srcPos)));
        const i1 = Math.min(length - 1, i0 + 1);
        const frac = srcPos - Math.floor(srcPos);
        const sample = srcData[i0] * (1 - frac) + srcData[i1] * frac;

        dstData[outIdx] += sample * win;
        normAcc[outIdx] += win;
      }
    }

    const dryMix = 1 - strength * 0.85;
    const wetMix = strength * 0.85;
    for (let i = 0; i < length; i++) {
      const tuned = normAcc[i] > 1e-4 ? dstData[i] / normAcc[i] : srcData[i];
      dstData[i] = srcData[i] * dryMix + tuned * wetMix;
    }
  }

  return out;
}
