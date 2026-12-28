import type {
  ClipItem,
  EditorState,
  SubtitleCue,
  TransitionType,
} from "../types";
import { BASS_EQ_PRESETS, BUILT_IN_TRACKS, FILTER_PRESETS } from "../data/presets";
import { analyzeAudioPhrases, VOICE_ENVELOPE_FPS } from "./voiceAnalyzer";

export type AdAutocutPace = "viral_fast" | "balanced_ad" | "luxury_story";

export interface AutocutInsights {
  cutsCount: number;
  bpm: number;
  sceneChangesDetected: number;
  voicePhraseAligned: boolean;
  skippedIntroSec: number;
  note: string;
}

interface PaceConfig {
  label: string;
  clipDurations: number[];
  transitions: TransitionType[];
  musicId: "upbeat_retail" | "minimal_pulse" | "luxury_groove" | "bass_drop";
  bassPresetName: string;
  filterPresetId: "vibrant_pop" | "studio_crisp" | "golden_hour";
}

const PACE_CONFIGS: Record<AdAutocutPace, PaceConfig> = {
  viral_fast: {
    label: "Viral Fast Cut (Reels / TikTok)",
    clipDurations: [1.5, 1.85, 2.05, 1.8, 2.15],
    transitions: ["zoom_punch", "whip_pan", "glitch_flash", "zoom_punch", "film_burn"],
    musicId: "upbeat_retail",
    bassPresetName: "TikTok Punch",
    filterPresetId: "vibrant_pop",
  },
  balanced_ad: {
    label: "Smart Ad Funnel (Hook → Offer)",
    clipDurations: [1.75, 2.25, 2.4, 2.05, 2.45],
    transitions: ["zoom_punch", "whip_pan", "film_burn", "slide_push", "cross_dissolve"],
    musicId: "minimal_pulse",
    bassPresetName: "Deep Sub Reel",
    filterPresetId: "studio_crisp",
  },
  luxury_story: {
    label: "Luxury Commercial Polish",
    clipDurations: [2.15, 2.7, 2.85, 2.5, 2.95],
    transitions: ["film_burn", "morph_blur", "cross_dissolve", "iris_reveal", "cross_dissolve"],
    musicId: "luxury_groove",
    bassPresetName: "Warm Analog",
    filterPresetId: "golden_hour",
  },
};

const AD_SCENE_ROLES_EN = ["Hook", "Reveal", "Key Benefit", "Close-Up", "Offer CTA"];
const AD_SCENE_ROLES_BN = ["হুক", "প্রোডাক্ট রিভিল", "মূল সুবিধা", "ডিটেইল শট", "অফার CTA"];

interface FrameIntelligence {
  time: number;
  score: number;
  isSceneCut: boolean;
}

async function analyzeVideoIntelligence(
  src: string
): Promise<{ duration: number; frames: FrameIntelligence[]; sceneChanges: number }> {
  if (typeof document === "undefined") {
    return { duration: 12, frames: [], sceneChanges: 0 };
  }

  const video = document.createElement("video");
  video.src = src;
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";

  await new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, 4500);
    video.onloadedmetadata = () => {
      clearTimeout(timer);
      resolve();
    };
    video.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
  });

  const totalDur = Number.isFinite(video.duration) && video.duration > 0.6 ? video.duration : 12;
  const sampleCount = Math.min(28, Math.max(10, Math.floor(totalDur * 1.8)));
  const w = 48;
  const h = 48;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { duration: totalDur, frames: [], sceneChanges: 0 };

  const frames: FrameIntelligence[] = [];
  let prevLuma: Float32Array | null = null;
  let sceneChanges = 0;

  // Trim away first 0.25s and last 0.25s phone-handling jitter on longer raw clips
  const safeStart = totalDur > 4 ? 0.28 : 0.08;
  const safeSpan = Math.max(0.4, totalDur - safeStart - (totalDur > 4 ? 0.25 : 0.08));

  for (let i = 0; i < sampleCount; i++) {
    const targetTime = safeStart + (i / Math.max(1, sampleCount - 1)) * safeSpan;

    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const t = setTimeout(finish, 320);
      video.onseeked = () => {
        clearTimeout(t);
        finish();
      };
      try {
        video.currentTime = targetTime;
      } catch {
        clearTimeout(t);
        finish();
      }
    });

    ctx.drawImage(video, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const luma = new Float32Array(w * h);

    let sumLuma = 0;
    let centerMotion = 0;
    let totalMotion = 0;
    let edgeDetail = 0;
    let chromaSum = 0;

    for (let y = 0; y < h; y++) {
      const inCenterY = y >= h * 0.2 && y <= h * 0.8;
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const idx = p * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        luma[p] = lum;
        sumLuma += lum;
        chromaSum += Math.max(r, g, b) - Math.min(r, g, b);

        if (x > 0) edgeDetail += Math.abs(lum - luma[p - 1]);
        if (prevLuma) {
          const d = Math.abs(lum - prevLuma[p]);
          totalMotion += d;
          if (inCenterY && x >= w * 0.2 && x <= w * 0.8) {
            centerMotion += d;
          }
        }
      }
    }

    const avgLum = sumLuma / (w * h);
    const exposureFactor = avgLum < 20 || avgLum > 244 ? 0.25 : 1.0;
    const avgMotion = prevLuma ? totalMotion / (w * h) : 12;
    const normCenterMotion = prevLuma ? centerMotion / (w * h * 0.36 * 22) : 0.45;
    const normDetail = edgeDetail / (w * h * 20);
    const normColor = chromaSum / (w * h * 48);

    // Shot change / angle cut detection
    const isSceneCut = prevLuma !== null && avgMotion > 28;
    if (isSceneCut) sceneChanges++;

    const score =
      (normCenterMotion * 0.48 + normDetail * 0.28 + normColor * 0.24 + (isSceneCut ? 0.22 : 0)) *
      exposureFactor;

    frames.push({ time: targetTime, score, isSceneCut });
    prevLuma = luma;
  }

  video.src = "";
  return { duration: totalDur, frames, sceneChanges };
}

function snapToBeat(targetSec: number, bpm: number): number {
  const beat = 60 / Math.max(70, bpm);
  const beatsCount = Math.max(2, Math.round(targetSec / beat));
  return Number(Math.max(1.25, Math.min(4.2, beatsCount * beat)).toFixed(2));
}

function findNearestVoicePauseDuration(
  clipIdx: number,
  targetDur: number,
  cursorStart: number,
  speechSegments: Array<{ start: number; end: number }>
): number | null {
  if (speechSegments.length === 0) return null;
  const targetEnd = cursorStart + targetDur;
  let bestEnd: number | null = null;
  let bestDist = 0.85; // only snap if a natural pause lies within +-0.85s

  for (const seg of speechSegments) {
    const d = Math.abs(seg.end - targetEnd);
    if (d < bestDist && seg.end - cursorStart >= 1.2) {
      bestDist = d;
      bestEnd = seg.end;
    }
  }
  if (bestEnd === null && speechSegments[clipIdx]) {
    const segDur = speechSegments[clipIdx].end - speechSegments[clipIdx].start;
    if (segDur >= 1.25 && segDur <= 4.5) return Number(segDur.toFixed(2));
  }
  return bestEnd !== null ? Number(Math.max(1.2, bestEnd - cursorStart).toFixed(2)) : null;
}

export async function splitVideoClipToAdCuts(
  clip: ClipItem,
  pace: AdAutocutPace,
  bpm: number,
  isBangla: boolean
): Promise<{ cuts: ClipItem[]; sceneChanges: number; skippedIntroSec: number }> {
  const cfg = PACE_CONFIGS[pace];
  const [{ duration: rawDur, frames, sceneChanges }, videoAudio] = await Promise.all([
    analyzeVideoIntelligence(clip.src),
    analyzeAudioPhrases(clip.src),
  ]);

  const cutCount = rawDur >= 10.5 ? 5 : rawDur >= 6 ? 4 : 3;
  const motions: ClipItem["motion"][] = ["zoom-in", "pan-right", "zoom-out", "pan-left", "zoom-in"];
  const roles = isBangla ? AD_SCENE_ROLES_BN : AD_SCENE_ROLES_EN;
  const baseName = clip.name.replace(/\s*·.*$/, "");

  // Find candidate starts across N timeline zones + boost audio-peak / scene-cut moments
  const candidates: Array<{ trimStart: number; dur: number; combinedScore: number; origOrder: number }> = [];

  for (let i = 0; i < cutCount; i++) {
    const baseDur = snapToBeat(cfg.clipDurations[i % cfg.clipDurations.length], bpm);
    const zoneStart = (i / cutCount) * Math.max(0.4, rawDur - baseDur);
    const zoneEnd = ((i + 1) / cutCount) * rawDur;

    const zoneFrames = frames.filter((f) => f.time >= zoneStart && f.time < zoneEnd);
    let bestFrame = zoneFrames[0];
    let bestScore = -1;

    for (const f of zoneFrames) {
      // Bonus if near a spoken/audio transient peak inside the raw video
      const nearAudioPeak = videoAudio.peakTimes.some((pt) => Math.abs(pt - f.time) < 0.7) ? 0.25 : 0;
      const total = f.score + nearAudioPeak;
      if (total > bestScore) {
        bestScore = total;
        bestFrame = f;
      }
    }

    let trimStart = bestFrame
      ? Math.min(Math.max(0, rawDur - baseDur), Math.max(0, bestFrame.time - baseDur * 0.18))
      : zoneStart;

    // Avoid starting inside silent dead intro of the raw video if detected
    if (i === 0 && videoAudio.segments[0] && videoAudio.segments[0].start > 0.35 && videoAudio.segments[0].start < rawDur * 0.45) {
      trimStart = Math.max(trimStart, videoAudio.segments[0].start);
    }

    candidates.push({
      trimStart: Number(trimStart.toFixed(2)),
      dur: Number(Math.max(1.2, Math.min(baseDur, Math.max(1.2, rawDur - trimStart))).toFixed(2)),
      combinedScore: Math.max(0.1, bestScore),
      origOrder: i,
    });
  }

  // Smart Hook Ordering: move the single strongest visual+audio moment to Cut 0 (Hook)
  let hookIdx = 0;
  for (let i = 1; i < candidates.length; i++) {
    if (candidates[i].combinedScore > candidates[hookIdx].combinedScore * 1.14) {
      hookIdx = i;
    }
  }
  const ordered = [
    candidates[hookIdx],
    ...candidates.filter((_, idx) => idx !== hookIdx),
  ];

  const skippedIntroSec = Number(Math.min(...candidates.map((c) => c.trimStart)).toFixed(2));

  const cuts: ClipItem[] = ordered.map((item, idx) => ({
    id: `autocut-${Date.now()}-${idx}`,
    name: `${baseName} · ${roles[idx % roles.length]}`,
    kind: "video",
    src: clip.src,
    trimStart: item.trimStart,
    duration: item.dur,
    motion: motions[idx % motions.length],
    liveMode: clip.liveMode && clip.liveMode !== "none" ? clip.liveMode : idx === 0 ? "product_orbit" : "none",
    productOverlaySrc: clip.productOverlaySrc ?? null,
    voiceReactive: true,
    transitionOut: cfg.transitions[idx % cfg.transitions.length],
    transitionDuration: pace === "viral_fast" ? 0.34 : 0.46,
  }));

  return { cuts, sceneChanges, skippedIntroSec };
}

function buildAdSubtitles(
  clips: ClipItem[],
  coverDuration: number,
  existingSubtitles: SubtitleCue[],
  isBangla: boolean
): SubtitleCue[] {
  const defaultEn = [
    { text: "Stop scrolling — look at this upgrade.", highlightWord: "upgrade" },
    { text: "Built for smooth everyday performance.", highlightWord: "smooth" },
    { text: "Premium quality you can feel instantly.", highlightWord: "Premium" },
    { text: "Limited launch stock — grab yours today.", highlightWord: "Limited" },
    { text: "Order now with fast home delivery!", highlightWord: "Order" },
  ];

  const defaultBn = [
    { text: "এক নজরে দেখে নিন দারুণ পরিবর্তন!", highlightWord: "পরিবর্তন" },
    { text: "প্রিমিয়াম কোয়ালিটি ও স্মার্ট ফিনিশ।", highlightWord: "প্রিমিয়াম" },
    { text: "প্রতিদিনের ব্যবহারে একদম পারফেক্ট।", highlightWord: "পারফেক্ট" },
    { text: "বিশেষ অফার সীমিত সময়ের জন্য।", highlightWord: "অফার" },
    { text: "আজই অর্ডার করুন হোম ডেলিভারিতে!", highlightWord: "অর্ডার" },
  ];

  const fallbackPool = isBangla ? defaultBn : defaultEn;
  let cursor = coverDuration;

  return clips.map((c, idx) => {
    const start = Number(cursor.toFixed(2));
    const end = Number((cursor + c.duration).toFixed(2));
    cursor += c.duration;

    const existing = existingSubtitles[idx];
    const fb = fallbackPool[idx % fallbackPool.length];

    return {
      id: existing?.id || `ad-sub-${Date.now()}-${idx}`,
      start,
      end,
      text: existing?.text?.trim() ? existing.text : fb.text,
      highlightWord: existing?.highlightWord || fb.highlightWord,
    };
  });
}

function deriveEnvelopeSegments(envelope: number[] | undefined): Array<{ start: number; end: number }> {
  if (!envelope || envelope.length === 0) return [];
  const segs: Array<{ start: number; end: number }> = [];
  let start: number | null = null;
  let sil = 0;
  for (let i = 0; i < envelope.length; i++) {
    const t = i / VOICE_ENVELOPE_FPS;
    if (envelope[i] > 0.14) {
      if (start === null) start = t;
      sil = 0;
    } else if (start !== null) {
      sil++;
      if (sil >= 6) {
        segs.push({ start, end: Math.max(start + 0.4, t - 0.15) });
        start = null;
        sil = 0;
      }
    }
  }
  if (start !== null) {
    segs.push({ start, end: envelope.length / VOICE_ENVELOPE_FPS });
  }
  return segs;
}

/**
 * Intelligent Audio + Visual Ad Auto-Cut Engine.
 * Detects scene changes, scores center-weighted motion, re-orders strongest Hook first,
 * trims dead intro silences, aligns cuts to voice pauses & music BPM, and updates EQ/captions.
 */
export async function autoCutProjectToAd(
  state: EditorState,
  pace: AdAutocutPace
): Promise<{
  nextState: EditorState;
  summary: string;
  insights: AutocutInsights;
}> {
  const cfg = PACE_CONFIGS[pace];
  const musicMeta = BUILT_IN_TRACKS.find((t) => t.id === cfg.musicId) ?? BUILT_IN_TRACKS[2];
  const bpm = state.music.trackId === "custom" ? state.music.bpm : musicMeta.bpm;
  const isBangla =
    state.voice.language === "bn-BD" ||
    state.voice.voiceId.startsWith("bn-") ||
    /[\u0980-\u09FF]/.test(state.brandKit.coverHeadline + state.voice.script);

  const voiceSegments =
    state.voice.analysis?.speechSegments && state.voice.analysis.speechSegments.length > 0
      ? state.voice.analysis.speechSegments
      : deriveEnvelopeSegments(state.voice.envelope);

  const motions: ClipItem["motion"][] = ["zoom-in", "pan-right", "zoom-out", "pan-left", "zoom-in"];
  const expandedClips: ClipItem[] = [];
  let totalSceneChanges = 0;
  let skippedIntroTotal = 0;
  let splitVideoCount = 0;

  for (let i = 0; i < state.clips.length; i++) {
    const clip = state.clips[i];
    if (clip.kind === "video" && (state.clips.length <= 2 || clip.duration >= 4.2)) {
      const res = await splitVideoClipToAdCuts(clip, pace, bpm, isBangla);
      expandedClips.push(...res.cuts);
      totalSceneChanges += res.sceneChanges;
      skippedIntroTotal += res.skippedIntroSec;
      splitVideoCount++;
    } else {
      const beatDur = snapToBeat(cfg.clipDurations[i % cfg.clipDurations.length], bpm);
      expandedClips.push({
        ...clip,
        duration: beatDur,
        motion: motions[i % motions.length],
        voiceReactive: true,
        transitionOut: cfg.transitions[i % cfg.transitions.length],
        transitionDuration: pace === "viral_fast" ? 0.34 : 0.46,
      });
    }
  }

  // Align clip cut points to natural spoken voice pauses so cuts never slice mid-word!
  let voicePhraseAligned = false;
  if (voiceSegments.length > 0 && state.voice.enabled) {
    let relCursor = 0;
    for (let i = 0; i < expandedClips.length; i++) {
      const alignedDur = findNearestVoicePauseDuration(
        i,
        expandedClips[i].duration,
        relCursor,
        voiceSegments
      );
      if (alignedDur !== null) {
        expandedClips[i] = { ...expandedClips[i], duration: alignedDur };
        voicePhraseAligned = true;
      }
      relCursor += expandedClips[i].duration;
    }
  }

  const coverDuration = state.brandKit.coverEnabled ? Math.min(1.25, state.brandKit.coverDuration) : 0;
  const bassMeta = BASS_EQ_PRESETS.find((b) => b.name === cfg.bassPresetName);
  const filterMeta = FILTER_PRESETS.find((f) => f.id === cfg.filterPresetId);

  const nextFilter =
    state.filter.preset === "original" && filterMeta
      ? { preset: filterMeta.id, intensity: 0.9, ...filterMeta.settings }
      : state.filter;

  const nextSubtitles = buildAdSubtitles(expandedClips, coverDuration, state.subtitles, isBangla);

  const nextState: EditorState = {
    ...state,
    clips: expandedClips,
    filter: nextFilter,
    subtitles: nextSubtitles,
    subtitleSettings: {
      ...state.subtitleSettings,
      enabled: true,
      style: pace === "luxury_story" ? "editorial" : "kinetic",
    },
    music: {
      ...state.music,
      trackId: state.music.trackId === "custom" ? "custom" : musicMeta.id,
      bpm,
      enabled: true,
      autoDuck: true,
      autoSyncBeats: true,
    },
    bassEq: bassMeta ? { ...bassMeta.values, presetName: bassMeta.name } : state.bassEq,
    brandKit: {
      ...state.brandKit,
      coverDuration: state.brandKit.coverEnabled ? coverDuration : state.brandKit.coverDuration,
    },
  };

  const noteParts = [
    `${expandedClips.length} ad cuts @ ${bpm} BPM`,
    totalSceneChanges > 0 ? `${totalSceneChanges} scene changes detected` : "Hook prioritized first",
    skippedIntroTotal > 0.2 ? `trimmed ${skippedIntroTotal.toFixed(1)}s dull intro` : null,
    voicePhraseAligned ? "aligned to voice phrases" : null,
  ].filter(Boolean);

  const insights: AutocutInsights = {
    cutsCount: expandedClips.length,
    bpm,
    sceneChangesDetected: totalSceneChanges,
    voicePhraseAligned,
    skippedIntroSec: Number(skippedIntroTotal.toFixed(2)),
    note: noteParts.join(" · "),
  };

  const summary =
    splitVideoCount > 0
      ? `Smart Auto-Cut: ${insights.note}`
      : `Smart Ad Funnel ready: ${insights.note}`;

  return { nextState, summary, insights };
}
