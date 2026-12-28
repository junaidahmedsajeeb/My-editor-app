import type { ScriptLanguage, VoiceId, VoiceProfileAnalysis } from "../types";

export const VOICE_ENVELOPE_FPS = 20;

async function decodeAudioUrl(url: string): Promise<AudioBuffer> {
  const res = await fetch(url);
  const arr = await res.arrayBuffer();
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    return await ctx.decodeAudioData(arr);
  } finally {
    await ctx.close().catch(() => {});
  }
}

function estimateFramePitch(samples: Float32Array, start: number, windowSize: number, sampleRate: number): number {
  const minLag = Math.floor(sampleRate / 340); // max ~340 Hz
  const maxLag = Math.min(windowSize - 1, Math.floor(sampleRate / 75)); // min ~75 Hz
  let energy = 0;
  for (let i = 0; i < windowSize; i++) {
    const v = samples[start + i];
    energy += v * v;
  }
  const rms = Math.sqrt(energy / windowSize);
  if (rms < 0.015) return 0;

  let bestLag = 0;
  let bestCorr = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < windowSize - lag; i += 2) {
      const a = samples[start + i];
      const b = samples[start + i + lag];
      corr += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB) || 1;
    const normCorr = corr / denom;
    if (normCorr > bestCorr) {
      bestCorr = normCorr;
      bestLag = lag;
    }
  }

  if (bestCorr < 0.45 || bestLag === 0) return 0;
  return sampleRate / bestLag;
}

export function extractEnvelopeFromBuffer(buffer: AudioBuffer, fps = VOICE_ENVELOPE_FPS): number[] {
  const channel = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const step = Math.max(1, Math.floor(sampleRate / fps));
  const raw: number[] = [];
  let maxRms = 0.001;

  for (let i = 0; i < channel.length; i += step) {
    const end = Math.min(channel.length, i + step);
    let sum = 0;
    for (let j = i; j < end; j++) {
      const v = channel[j];
      sum += v * v;
    }
    const rms = Math.sqrt(sum / (end - i));
    if (rms > maxRms) maxRms = rms;
    raw.push(rms);
  }

  // Smooth and normalize to 0..1
  return raw.map((v, idx) => {
    const prev = raw[Math.max(0, idx - 1)];
    const next = raw[Math.min(raw.length - 1, idx + 1)];
    const smoothed = (prev * 0.25 + v * 0.5 + next * 0.25) / maxRms;
    return Number(Math.min(1, Math.pow(smoothed, 0.8)).toFixed(3));
  });
}

export async function extractAudioEnvelope(audioUrl: string): Promise<number[]> {
  try {
    const buffer = await decodeAudioUrl(audioUrl);
    return extractEnvelopeFromBuffer(buffer);
  } catch {
    return [];
  }
}

export async function analyzeVoiceSample(
  audioUrl: string,
  language: ScriptLanguage = "bn-BD"
): Promise<{ analysis: VoiceProfileAnalysis; envelope: number[] }> {
  const buffer = await decodeAudioUrl(audioUrl);
  const channel = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const durationSeconds = Number(buffer.duration.toFixed(2));
  const envelope = extractEnvelopeFromBuffer(buffer);

  // 1. Estimate fundamental pitch (F0) across voiced windows in first 25s
  const windowSize = Math.min(2048, Math.floor(sampleRate * 0.045));
  const hop = Math.max(512, Math.floor(sampleRate * 0.06));
  const maxSamples = Math.min(channel.length - windowSize, sampleRate * 25);
  const pitches: number[] = [];
  let zcrSum = 0;
  let zcrCount = 0;
  let activeFrames = 0;
  let totalFrames = 0;
  let prevEnergy = 0;
  let syllablePeaks = 0;

  for (let i = 0; i < maxSamples; i += hop) {
    totalFrames++;
    let sq = 0;
    let zc = 0;
    for (let j = 1; j < windowSize; j++) {
      const curr = channel[i + j];
      const prev = channel[i + j - 1];
      sq += curr * curr;
      if ((curr >= 0 && prev < 0) || (curr < 0 && prev >= 0)) zc++;
    }
    const rms = Math.sqrt(sq / windowSize);
    if (rms > 0.018) {
      activeFrames++;
      zcrSum += (zc / windowSize) * sampleRate;
      zcrCount++;
      const f0 = estimateFramePitch(channel, i, windowSize, sampleRate);
      if (f0 >= 80 && f0 <= 330) pitches.push(f0);
      if (rms > prevEnergy * 1.45 && rms > 0.04) syllablePeaks++;
    }
    prevEnergy = rms;
  }

  pitches.sort((a, b) => a - b);
  const medianPitch =
    pitches.length > 0 ? pitches[Math.floor(pitches.length * 0.5)] : language === "bn-BD" ? 185 : 175;
  const fundamentalHz = Math.round(medianPitch);
  const detectedGender: "Female" | "Male" = fundamentalHz >= 162 ? "Female" : "Male";

  // 2. Spectral brightness (zero-crossing centroid proxy) -> warmth vs presence EQ
  const avgZcrHz = zcrCount > 0 ? zcrSum / zcrCount : 1400;
  const clarityScore = Math.max(25, Math.min(96, Math.round(((avgZcrHz - 600) / 2200) * 100)));
  const warmthScore = Math.max(25, Math.min(96, 108 - clarityScore));

  // 3. Cadence / speaking pace
  const activeSec = Math.max(0.8, (activeFrames / Math.max(1, totalFrames)) * Math.min(25, durationSeconds));
  const peakRate = syllablePeaks / activeSec;

  let cadenceLabel: VoiceProfileAnalysis["cadenceLabel"] = "Natural Conversational";
  let recommendedSpeed = 1.0;
  if (peakRate >= 3.2) {
    cadenceLabel = "Fast & Energetic";
    recommendedSpeed = 1.1;
  } else if (peakRate <= 1.8) {
    cadenceLabel = "Calm & Poised";
    recommendedSpeed = 0.94;
  }

  // 4. Recommend best matching Bangladeshi or English persona + semitone shift
  const baseTargetHz = detectedGender === "Female" ? 205 : 122;
  const semitoneDiff = 12 * Math.log2(Math.max(80, fundamentalHz) / baseTargetHz);
  const recommendedPitchSt = Number(Math.max(-5, Math.min(5, semitoneDiff)).toFixed(1));

  let recommendedVoiceId: VoiceId;
  if (language === "bn-BD") {
    if (detectedGender === "Female") {
      recommendedVoiceId =
        cadenceLabel === "Fast & Energetic"
          ? "bn-bd-mim-creator"
          : warmthScore > 62
            ? "bn-bd-tasnia-care"
            : "bn-bd-nabanita-luxe";
    } else {
      recommendedVoiceId =
        cadenceLabel === "Fast & Energetic"
          ? "bn-bd-rafi-promo"
          : warmthScore > 60
            ? "bn-bd-pradeep-brand"
            : "bn-bd-kabir-story";
    }
  } else {
    recommendedVoiceId = detectedGender === "Female" ? "en-US-AriaNeural" : "en-US-GuyNeural";
  }

  const recommendedWarmth = warmthScore >= 60 ? 3 : 1;
  const recommendedPresence = clarityScore >= 60 ? 3 : 2;
  const detectedToneStyle =
    language === "bn-BD"
      ? `${detectedGender === "Female" ? "Bangladeshi Female" : "Bangladeshi Male"} · ${cadenceLabel} (${fundamentalHz} Hz matched)`
      : `${detectedGender} ${cadenceLabel} voice (${fundamentalHz} Hz matched)`;

  // 5. Speech segments from envelope for automatic subtitle alignment
  const speechSegments: Array<{ start: number; end: number }> = [];
  let segStart: number | null = null;
  let silenceCount = 0;
  for (let i = 0; i < envelope.length; i++) {
    const t = i / VOICE_ENVELOPE_FPS;
    if (envelope[i] > 0.14) {
      if (segStart === null) segStart = t;
      silenceCount = 0;
    } else if (segStart !== null) {
      silenceCount++;
      if (silenceCount >= 7) {
        const end = Math.max(segStart + 0.5, t - 0.2);
        speechSegments.push({ start: Number(segStart.toFixed(2)), end: Number(end.toFixed(2)) });
        segStart = null;
        silenceCount = 0;
      }
    }
  }
  if (segStart !== null) {
    speechSegments.push({
      start: Number(segStart.toFixed(2)),
      end: Number(Math.max(segStart + 0.6, durationSeconds).toFixed(2)),
    });
  }

  return {
    analysis: {
      detectedGender,
      fundamentalHz,
      warmthScore,
      clarityScore,
      cadenceLabel,
      durationSeconds,
      recommendedVoiceId,
      recommendedPitchSt,
      recommendedSpeed,
      recommendedWarmth,
      recommendedPresence,
      detectedToneStyle,
      speechSegments,
    },
    envelope,
  };
}

/**
 * Extracts active speech/sound phrase boundaries from any audio or video URL.
 * Used by Smart Auto-Cut to prevent cutting mid-word and to detect dead intro silences.
 */
export async function analyzeAudioPhrases(
  mediaUrl: string
): Promise<{ duration: number; segments: Array<{ start: number; end: number }>; peakTimes: number[] }> {
  try {
    const buffer = await decodeAudioUrl(mediaUrl);
    const envelope = extractEnvelopeFromBuffer(buffer, VOICE_ENVELOPE_FPS);
    const segments: Array<{ start: number; end: number }> = [];
    const peakTimes: number[] = [];

    let segStart: number | null = null;
    let silenceCount = 0;

    for (let i = 0; i < envelope.length; i++) {
      const t = i / VOICE_ENVELOPE_FPS;
      const val = envelope[i];
      if (val > 0.72 && (i === 0 || val >= envelope[i - 1])) {
        if (peakTimes.length === 0 || t - peakTimes[peakTimes.length - 1] > 0.45) {
          peakTimes.push(Number(t.toFixed(2)));
        }
      }
      if (val > 0.13) {
        if (segStart === null) segStart = t;
        silenceCount = 0;
      } else if (segStart !== null) {
        silenceCount++;
        if (silenceCount >= 5) {
          segments.push({ start: Number(segStart.toFixed(2)), end: Number(Math.max(segStart + 0.35, t - 0.12).toFixed(2)) });
          segStart = null;
          silenceCount = 0;
        }
      }
    }
    if (segStart !== null) {
      segments.push({ start: Number(segStart.toFixed(2)), end: Number(buffer.duration.toFixed(2)) });
    }
    return { duration: buffer.duration, segments, peakTimes };
  } catch {
    return { duration: 0, segments: [], peakTimes: [] };
  }
}

/**
 * Tightens dead silences (> 0.28s) and normalizes commercial loudness on a voice-over track.
 */
export async function trimVoiceAudioSilences(
  audioUrl: string,
  encodeWav: (buf: AudioBuffer) => Blob
): Promise<{ url: string; envelope: number[]; savedSec: number }> {
  const buffer = await decodeAudioUrl(audioUrl);
  const sampleRate = buffer.sampleRate;
  const numChannels = buffer.numberOfChannels;
  const ch0 = buffer.getChannelData(0);

  const frameSamples = Math.floor(sampleRate * 0.02); // 20ms chunks
  const keepPaddingChunks = 5; // keep ~100ms smooth breath pad around speech
  const activeMask = new Uint8Array(Math.ceil(buffer.length / frameSamples));

  for (let idx = 0; idx < activeMask.length; idx++) {
    const start = idx * frameSamples;
    const end = Math.min(buffer.length, start + frameSamples);
    let rms = 0;
    for (let i = start; i < end; i++) rms += ch0[i] * ch0[i];
    rms = Math.sqrt(rms / Math.max(1, end - start));
    if (rms > 0.014) activeMask[idx] = 1;
  }

  // Dilate active windows so breath tails aren't clipped harshly
  const keepMask = new Uint8Array(activeMask.length);
  for (let i = 0; i < activeMask.length; i++) {
    if (activeMask[i]) {
      for (let d = -keepPaddingChunks; d <= keepPaddingChunks; d++) {
        const k = i + d;
        if (k >= 0 && k < keepMask.length) keepMask[k] = 1;
      }
    }
  }

  // Keep max 2 consecutive silent frames (~40-100ms tight gap)
  let totalKeepSamples = 0;
  let silentRun = 0;
  const finalChunkKeep = new Uint8Array(keepMask.length);
  for (let i = 0; i < keepMask.length; i++) {
    if (keepMask[i]) {
      finalChunkKeep[i] = 1;
      silentRun = 0;
    } else {
      silentRun++;
      if (silentRun <= 2) finalChunkKeep[i] = 1;
    }
    if (finalChunkKeep[i]) {
      totalKeepSamples += Math.min(frameSamples, buffer.length - i * frameSamples);
    }
  }

  if (totalKeepSamples < sampleRate * 0.5 || totalKeepSamples >= buffer.length * 0.96) {
    return { url: audioUrl, envelope: extractEnvelopeFromBuffer(buffer), savedSec: 0 };
  }

  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  try {
    const out = ctx.createBuffer(numChannels, totalKeepSamples, sampleRate);

    // Find peak for commercial loudness normalize (0.88)
    let peak = 0.05;
    for (let ch = 0; ch < numChannels; ch++) {
      const src = buffer.getChannelData(ch);
      for (let i = 0; i < src.length; i++) {
        const a = Math.abs(src[i]);
        if (a > peak) peak = a;
      }
    }
    const normGain = Math.min(2.4, 0.88 / peak);

    for (let ch = 0; ch < numChannels; ch++) {
      const src = buffer.getChannelData(ch);
      const dst = out.getChannelData(ch);
      let writePos = 0;
      for (let cIdx = 0; cIdx < finalChunkKeep.length; cIdx++) {
        if (!finalChunkKeep[cIdx]) continue;
        const sStart = cIdx * frameSamples;
        const sEnd = Math.min(buffer.length, sStart + frameSamples);
        for (let s = sStart; s < sEnd && writePos < totalKeepSamples; s++) {
          dst[writePos++] = Math.max(-1, Math.min(1, src[s] * normGain));
        }
      }
    }

    const blob = encodeWav(out);
    const nextUrl = URL.createObjectURL(blob);
    const savedSec = Number(Math.max(0, buffer.duration - out.duration).toFixed(2));
    return {
      url: nextUrl,
      envelope: extractEnvelopeFromBuffer(out),
      savedSec,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
