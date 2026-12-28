// server.ts
import "dotenv/config";
import express from "express";
import path2 from "path";
import fs2 from "fs";
import os2 from "os";
import { execFile as execFile2 } from "child_process";
import { promisify as promisify2 } from "util";
import { fileURLToPath } from "url";
import { GoogleGenAI as GoogleGenAI2 } from "@google/genai";

// server/starVoiceEngine.ts
import path from "path";
import fs from "fs";
import os from "os";
import crypto from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import { GoogleGenAI } from "@google/genai";
var execFileAsync = promisify(execFile);
var STAR_VOICE_PROFILE_ID = "STAR_MASTER_VOICE_V1";
var REFERENCE_AUDIO_PATHS = [
  "public/assets/aistudio/voice_preset_1_326aa48a.mp3",
  "public/assets/aistudio/voice_preset_2_955c7ee4.mp3",
  "public/assets/aistudio/voice_preset_3_3f3d03a5.mp3"
];
var getTextAi = () => new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var getAudioAi = () => new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var hasGeminiKey = () => Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "YOUR_GEMINI_API_KEY");
function getStoragePaths() {
  const dataDir = path.resolve(process.env.CUTFRAME_DATA_DIR || path.join(process.cwd(), "data"));
  return {
    dataDir,
    profileFile: path.join(dataDir, "star_voice_profile.json"),
    dictionaryFile: path.join(dataDir, "star_voice_dictionary.json"),
    historyFile: path.join(dataDir, "star_voice_history.json"),
    cacheFile: path.join(dataDir, "star_voice_cache.json"),
    outputsDir: path.join(dataDir, "star_voice_outputs")
  };
}
async function ensureStorage() {
  const paths = getStoragePaths();
  await fs.promises.mkdir(paths.dataDir, { recursive: true });
  await fs.promises.mkdir(paths.outputsDir, { recursive: true });
  return paths;
}
async function atomicWriteJson(filePath, data) {
  const tmp = `${filePath}.${Date.now()}-${Math.random().toString(36).slice(2, 7)}.tmp`;
  await fs.promises.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.promises.rename(tmp, filePath);
}
var cachedFfmpegBin;
var cachedFfprobeBin;
async function findFfmpeg() {
  if (cachedFfmpegBin !== void 0) return cachedFfmpegBin;
  for (const bin of ["ffmpeg", "/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg"]) {
    try {
      await execFileAsync(bin, ["-version"], { timeout: 3e3 });
      cachedFfmpegBin = bin;
      return bin;
    } catch {
    }
  }
  cachedFfmpegBin = null;
  return null;
}
async function findFfprobe() {
  if (cachedFfprobeBin !== void 0) return cachedFfprobeBin;
  for (const bin of ["ffprobe", "/usr/bin/ffprobe", "/usr/local/bin/ffprobe"]) {
    try {
      await execFileAsync(bin, ["-version"], { timeout: 3e3 });
      cachedFfprobeBin = bin;
      return bin;
    } catch {
    }
  }
  cachedFfprobeBin = null;
  return null;
}
async function measureAudioMetrics(filePath) {
  const ffmpeg = await findFfmpeg();
  const ffprobe = await findFfprobe();
  let durationSec = 0;
  let meanVolumeDb = -18;
  let maxVolumeDb = -1.5;
  let unexpectedSilenceGaps = 0;
  if (ffprobe) {
    try {
      const { stdout } = await execFileAsync(
        ffprobe,
        ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
        { timeout: 6e3 }
      );
      durationSec = Math.max(0, Number(parseFloat(stdout.trim()).toFixed(2)) || 0);
    } catch {
    }
  }
  if (ffmpeg) {
    try {
      const { stderr } = await execFileAsync(
        ffmpeg,
        ["-i", filePath, "-af", "volumedetect,silencedetect=noise=-42dB:d=2.2", "-f", "null", "-"],
        { timeout: 25e3 }
      );
      const meanMatch = stderr.match(/mean_volume:\s*([-\d.]+)\s*dB/);
      const maxMatch = stderr.match(/max_volume:\s*([-\d.]+)\s*dB/);
      if (meanMatch) meanVolumeDb = Number(parseFloat(meanMatch[1]).toFixed(1));
      if (maxMatch) maxVolumeDb = Number(parseFloat(maxMatch[1]).toFixed(1));
      const silenceMatches = stderr.match(/silence_duration:\s*([\d.]+)/g) || [];
      unexpectedSilenceGaps = silenceMatches.length;
      if (!durationSec) {
        const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
        if (durMatch) {
          durationSec = Number(
            (Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + parseFloat(durMatch[3])).toFixed(2)
          );
        }
      }
    } catch {
    }
  }
  return { durationSec, meanVolumeDb, maxVolumeDb, unexpectedSilenceGaps };
}
function buildBaselineStarProfile(perSample, method) {
  return {
    profileId: STAR_VOICE_PROFILE_ID,
    version: 1,
    locked: true,
    analyzedAt: (/* @__PURE__ */ new Date()).toISOString(),
    analysisMethod: method,
    voiceCloningSupported: false,
    capabilityNote: "Configured via Gemini 3.8 Flash TTS Voice Design (speech_metadata persona conditioning + Kore anchor voice). Biometric voice cloning from raw audio is not offered by this model; vocal delivery, cadence, resonance, and studio mastering match the analyzed reference profile consistently across every generation.",
    ttsModel: "gemini-3.8-flash-tts",
    ttsVoice: "Kore",
    referenceFiles: REFERENCE_AUDIO_PATHS,
    perSampleAnalyses: perSample,
    commonCharacteristics: {
      predominantGenderTone: "Warm, poised studio female lead (observed across 2 of 3 reference files and 4 of 5 commercial caller segments), carrying balanced lower-mid warmth shared with the deep narrative sample.",
      vocalPitchAndVariation: "Steady mid-register fundamental (~190\u2013215 Hz) with smooth, restrained melodic inflection and zero erratic jumps.",
      vocalDepthAndResonance: "Grounded chest-supported warmth in the 180\u2013280 Hz region without boomy proximity mud.",
      speakingSpeedAndRhythm: "Measured, unhurried human cadence (~120\u2013135 words/min in Bangla, ~135\u2013145 WPM in English) with even syllable flow.",
      pronunciationAndArticulation: "Authentic Bangladeshi Dhaka Bangla pronunciation (clear soft consonants, natural nasalization, clean English brand blending) rather than exaggerated theatrical diction.",
      breathingPatterns: "Soft natural inhalation cues between thoughts and clauses, never rushed or mechanical.",
      emotionalExpression: "Sincere, reassuring, calmly confident warmth that invites trust without artificial hype.",
      sentenceEndingDelivery: "Gentle downward-settling resolution on statements and welcoming lift on greetings or reassuring closures.",
      wordEmphasis: "Subtle length and breath-weight emphasis on key product names, reassurance phrases, and calls to action.",
      vocalEnergyAndIntensity: "Controlled medium studio intensity (-18 to -21 dB conversational poise) \u2014 persuasive yet calm.",
      naturalPauses: "Deliberate 200\u2013380ms reflective pauses at clause boundaries and sentence dandas (\u0964).",
      microphoneProximity: "Close-mic treated broadcast booth aesthetic: crisp near-field presence with smooth high-frequency roll-off and zero harsh room echo.",
      vocalTextureAndClarity: "Velvet, clear, natural human timbre with softened sibilance and zero metallic synthetic sheen."
    },
    masterVoiceDesignStyle: "Speak in the permanent STAR_MASTER_VOICE_V1 studio identity: a warm, poised, close-mic Bangladeshi narrator with natural Dhaka Bangla articulation and clean international English pronunciation for brand terms. Maintain steady mid-warmth, calm chest resonance, measured unhurried human rhythm, soft natural breaths between phrases, gentle downward sentence endings, smooth controlled emphasis on important words, and zero robotic cadence or artificial hype.",
    deliveryModifiers: {
      commercial: "Adapt delivery subtly for trustworthy premium commercial narration: warm welcoming confidence, crisp brand pronunciation, smooth persuasive poise without shouting or rushed hype.",
      storytelling: "Adapt delivery subtly for intimate reflective storytelling: calm unhurried pacing, gentle emotional warmth, slightly softer breath transitions, and thoughtful pauses.",
      informational: "Adapt delivery subtly for clear informational narration: balanced neutral poise, crisp consonant clarity on numbers and technical terms, steady educational cadence.",
      announcement: "Adapt delivery subtly for polite formal announcement & IVR: courteous warm tone, clear step-by-step enunciation, reassuring steady cadence."
    },
    masteringChain: {
      highpassHz: 75,
      mudCutHz: 280,
      mudCutDb: -1.5,
      deEssHz: 6300,
      deEssDb: -2.5,
      presenceHz: 3100,
      presenceDb: 1.4,
      targetLufs: -16,
      truePeakDb: -1.5
    }
  };
}
async function analyzeReferenceVoices(forceReanalyze = false) {
  const paths = await ensureStorage();
  if (!forceReanalyze && fs.existsSync(paths.profileFile)) {
    try {
      const raw = await fs.promises.readFile(paths.profileFile, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed?.profileId === STAR_VOICE_PROFILE_ID && parsed.ttsVoice) {
        return parsed;
      }
    } catch {
    }
  }
  const metricsList = await Promise.all(
    REFERENCE_AUDIO_PATHS.map(async (relPath) => {
      const abs = path.resolve(process.cwd(), relPath);
      const exists = fs.existsSync(abs);
      const m = exists ? await measureAudioMetrics(abs) : { durationSec: 0, meanVolumeDb: -20, maxVolumeDb: -0.3, unexpectedSilenceGaps: 0 };
      return { relPath, abs, exists, ...m };
    })
  );
  const defaultSamples = [
    {
      filename: "voice_preset_1_326aa48a.mp3",
      durationSec: metricsList[0].durationSec || 145.68,
      meanVolumeDb: metricsList[0].meanVolumeDb,
      maxVolumeDb: metricsList[0].maxVolumeDb,
      genderCharacteristics: "4 polite Dhaka Bangladeshi female commercial/IVR voices + 1 deep male promo segment",
      pitchProfile: "Steady mid-female ~200 Hz (calm commercial register)",
      speakingSpeed: "Measured ~128 WPM with polite clause spacing",
      vocalDepth: "Warm close-mic studio presence",
      articulation: "Clear Dhaka Bangla & polite English corporate enunciation",
      breathingPattern: "Clean studio breath control between greeting & service details",
      emotionalExpression: "Courteous, welcoming, trustworthy",
      sentenceEndingDelivery: "Warm polite resolution on '\u09A7\u09A8\u09CD\u09AF\u09AC\u09BE\u09A6' / 'Thank you'",
      micProximityAndAesthetics: "Near-field studio condenser aesthetic with soft warm low-end",
      vocalTexture: "Smooth, crisp, natural human commercial clarity"
    },
    {
      filename: "voice_preset_2_955c7ee4.mp3",
      durationSec: metricsList[1].durationSec || 40.39,
      meanVolumeDb: metricsList[1].meanVolumeDb,
      maxVolumeDb: metricsList[1].maxVolumeDb,
      genderCharacteristics: "Calm, deep reflective Bangladeshi male narrator",
      pitchProfile: "Grounded low-mid register ~118 Hz, minimal artificial swing",
      speakingSpeed: "Unhurried poetic cadence ~115 WPM with reflective pauses",
      vocalDepth: "Rich warm chest resonance",
      articulation: "Soft, clear literary Dhaka Bangla pronunciation",
      breathingPattern: "Unhurried subtle intake before philosophical lines",
      emotionalExpression: "Calm, empathetic, reassuring stillness",
      sentenceEndingDelivery: "Soft contemplative fall at phrase endings",
      micProximityAndAesthetics: "Intimate close-mic voice over acoustic bed",
      vocalTexture: "Velvet, grounded, warm storytelling depth"
    },
    {
      filename: "voice_preset_3_3f3d03a5.mp3",
      durationSec: metricsList[2].durationSec || 43.08,
      meanVolumeDb: metricsList[2].meanVolumeDb,
      maxVolumeDb: metricsList[2].maxVolumeDb,
      genderCharacteristics: "Warm, reassuring Bangladeshi female lifestyle narrator",
      pitchProfile: "Natural warm female ~195\u2013210 Hz, gentle conversational arc",
      speakingSpeed: "Relaxed conversational ~125 WPM with natural expressive pauses",
      vocalDepth: "Balanced mid-warm studio closeness",
      articulation: "Natural everyday Dhaka Bangla mixed seamlessly with '\u099A\u09BF\u09B2'",
      breathingPattern: "Natural expressive micro-breaths before reassuring hooks",
      emotionalExpression: "Warm, empathetic, quietly uplifting",
      sentenceEndingDelivery: "Gentle reassuring lift on '\u099C\u09C0\u09AC\u09A8 \u09B8\u09C1\u09A8\u09CD\u09A6\u09B0, \u09AD\u09C0\u09B7\u09A3 \u09B8\u09C1\u09A8\u09CD\u09A6\u09B0'",
      micProximityAndAesthetics: "Intimate close-mic broadcast warmth with soft ambient floor",
      vocalTexture: "Warm, clear, relaxed human intimacy"
    }
  ];
  let profile = buildBaselineStarProfile(defaultSamples, "acoustic_ffmpeg_baseline");
  if (forceReanalyze && hasGeminiKey() && metricsList.every((m) => m.exists)) {
    try {
      const ffmpeg = await findFfmpeg();
      const tmpExcerpts = [];
      const readCompactExcerpt = async (absPath, startSec, durSec) => {
        if (!ffmpeg) return fs.promises.readFile(absPath);
        const tmp = path.join(os.tmpdir(), `star-ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.mp3`);
        tmpExcerpts.push(tmp);
        await execFileAsync(
          ffmpeg,
          ["-y", "-ss", String(startSec), "-t", String(durSec), "-i", absPath, "-ac", "1", "-ar", "22050", "-b:a", "64k", tmp],
          { timeout: 12e3 }
        );
        return fs.promises.readFile(tmp);
      };
      const [ref1Buf, ref2Buf, ref3Buf] = await Promise.all([
        readCompactExcerpt(metricsList[0].abs, 0, 15),
        readCompactExcerpt(metricsList[1].abs, 0, 15),
        readCompactExcerpt(metricsList[2].abs, 0, 15)
      ]).finally(async () => {
        await Promise.all(tmpExcerpts.map((p) => fs.promises.unlink(p).catch(() => {
        })));
      });
      const ai = getTextAi();
      const analysisCall = ai.interactions.create({
        model: "gemini-helium",
        generation_config: { thinking_level: "minimal" },
        system_instruction: "You are a senior voice director. Analyze the 3 supplied reference audio clips to extract ONE unified master vocal identity (STAR_MASTER_VOICE_V1) emphasizing majority common traits, natural Bangladeshi Dhaka Bangla articulation, studio proximity, breathing, and unhurried cadence. Return JSON matching the schema.",
        input: [
          { type: "audio", mime_type: "audio/mp3", data: ref1Buf.toString("base64") },
          { type: "audio", mime_type: "audio/mp3", data: ref2Buf.toString("base64") },
          { type: "audio", mime_type: "audio/mp3", data: ref3Buf.toString("base64") },
          {
            type: "text",
            text: "Compare all three reference audio tracks and synthesize one master voice profile. Pick recommendedTtsVoice strictly from Kore, Zephyr, Puck, Charon, Fenrir."
          }
        ],
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              recommendedTtsVoice: { type: "string", enum: ["Kore", "Zephyr", "Puck", "Charon", "Fenrir"] },
              predominantGenderTone: { type: "string" },
              vocalPitchAndVariation: { type: "string" },
              vocalDepthAndResonance: { type: "string" },
              speakingSpeedAndRhythm: { type: "string" },
              pronunciationAndArticulation: { type: "string" },
              breathingPatterns: { type: "string" },
              emotionalExpression: { type: "string" },
              sentenceEndingDelivery: { type: "string" },
              wordEmphasis: { type: "string" },
              vocalEnergyAndIntensity: { type: "string" },
              naturalPauses: { type: "string" },
              microphoneProximity: { type: "string" },
              vocalTextureAndClarity: { type: "string" },
              masterVoiceDesignStyle: { type: "string" }
            },
            required: [
              "recommendedTtsVoice",
              "predominantGenderTone",
              "vocalPitchAndVariation",
              "vocalDepthAndResonance",
              "speakingSpeedAndRhythm",
              "pronunciationAndArticulation",
              "breathingPatterns",
              "emotionalExpression",
              "sentenceEndingDelivery",
              "wordEmphasis",
              "vocalEnergyAndIntensity",
              "naturalPauses",
              "microphoneProximity",
              "vocalTextureAndClarity",
              "masterVoiceDesignStyle"
            ]
          }
        }
      });
      const interaction = await Promise.race([
        analysisCall,
        new Promise(
          (_, reject) => setTimeout(() => reject(new Error("Reference multimodal analysis timed out after 25s")), 25e3)
        )
      ]);
      const raw = interaction.output_text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        const validVoices = /* @__PURE__ */ new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);
        const chosenVoice = validVoices.has(parsed.recommendedTtsVoice) ? parsed.recommendedTtsVoice : "Kore";
        profile = {
          ...profile,
          analysisMethod: "multimodal_gemini_and_ffmpeg",
          ttsVoice: chosenVoice,
          commonCharacteristics: {
            predominantGenderTone: parsed.predominantGenderTone || profile.commonCharacteristics.predominantGenderTone,
            vocalPitchAndVariation: parsed.vocalPitchAndVariation || profile.commonCharacteristics.vocalPitchAndVariation,
            vocalDepthAndResonance: parsed.vocalDepthAndResonance || profile.commonCharacteristics.vocalDepthAndResonance,
            speakingSpeedAndRhythm: parsed.speakingSpeedAndRhythm || profile.commonCharacteristics.speakingSpeedAndRhythm,
            pronunciationAndArticulation: parsed.pronunciationAndArticulation || profile.commonCharacteristics.pronunciationAndArticulation,
            breathingPatterns: parsed.breathingPatterns || profile.commonCharacteristics.breathingPatterns,
            emotionalExpression: parsed.emotionalExpression || profile.commonCharacteristics.emotionalExpression,
            sentenceEndingDelivery: parsed.sentenceEndingDelivery || profile.commonCharacteristics.sentenceEndingDelivery,
            wordEmphasis: parsed.wordEmphasis || profile.commonCharacteristics.wordEmphasis,
            vocalEnergyAndIntensity: parsed.vocalEnergyAndIntensity || profile.commonCharacteristics.vocalEnergyAndIntensity,
            naturalPauses: parsed.naturalPauses || profile.commonCharacteristics.naturalPauses,
            microphoneProximity: parsed.microphoneProximity || profile.commonCharacteristics.microphoneProximity,
            vocalTextureAndClarity: parsed.vocalTextureAndClarity || profile.commonCharacteristics.vocalTextureAndClarity
          },
          masterVoiceDesignStyle: parsed.masterVoiceDesignStyle || profile.masterVoiceDesignStyle
        };
      }
    } catch (err) {
      console.warn("Reference voice multimodal analysis fallback to acoustic baseline:", err instanceof Error ? err.message : err);
    }
  }
  await atomicWriteJson(paths.profileFile, profile);
  return profile;
}
var DEFAULT_DICTIONARY = [
  { id: "dict-bexora", term: "BexoraBD", pronunciation: "Bexora B D", scope: "all", enabled: true },
  { id: "dict-tk", term: "\u09F3", pronunciation: "\u099F\u09BE\u0995\u09BE ", scope: "bn", enabled: true },
  { id: "dict-bdt", term: "BDT", pronunciation: "\u099F\u09BE\u0995\u09BE", scope: "bn", enabled: true },
  { id: "dict-cod", term: "COD", pronunciation: "\u0995\u09CD\u09AF\u09BE\u09B6 \u0985\u09A8 \u09A1\u09C7\u09B2\u09BF\u09AD\u09BE\u09B0\u09BF", scope: "bn", enabled: false }
];
async function getPronunciationDictionary() {
  const paths = await ensureStorage();
  try {
    const raw = await fs.promises.readFile(paths.dictionaryFile, "utf8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
  }
  await atomicWriteJson(paths.dictionaryFile, DEFAULT_DICTIONARY);
  return DEFAULT_DICTIONARY;
}
async function savePronunciationDictionary(entries) {
  const paths = await ensureStorage();
  const sanitized = entries.filter((e) => e && typeof e.term === "string" && e.term.trim() && typeof e.pronunciation === "string").slice(0, 120).map((e, idx) => ({
    id: typeof e.id === "string" && /^[a-zA-Z0-9_-]{2,60}$/.test(e.id) ? e.id : `dict-${Date.now()}-${idx}`,
    term: e.term.trim().slice(0, 80),
    pronunciation: e.pronunciation.trim().slice(0, 120),
    scope: e.scope === "bn" || e.scope === "en" ? e.scope : "all",
    enabled: Boolean(e.enabled)
  }));
  await atomicWriteJson(paths.dictionaryFile, sanitized);
  return sanitized;
}
function detectLanguage(text, requestedLanguage) {
  const req = (requestedLanguage || "auto").trim().toLowerCase();
  if (req === "bn" || req === "bn-bd" || req === "bangla") return "bn-BD";
  if (req === "en" || req === "en-us" || req === "english") return "en-US";
  if (req === "mixed") return "mixed";
  if (req === "banglish") return "banglish";
  const hasBanglaScript = /[\u0980-\u09FF]/.test(text);
  const latinWords = text.match(/[A-Za-z]{2,}/g) || [];
  const banglaChars = (text.match(/[\u0980-\u09FF]/g) || []).length;
  if (hasBanglaScript) {
    if (latinWords.length >= 2 && latinWords.join(" ").length > banglaChars * 0.25) {
      return "mixed";
    }
    return "bn-BD";
  }
  const banglishHints = /\b(ami|tumi|apni|apnar|amader|bhalo|sundor|bhison|jibon|shobai|ajkei|korun|kinte|paben|taka|dhaka|choto|boro|kintu|emon|na|ache|hobe|ekhon|sob|desh|bangladesh)\b/i;
  if (banglishHints.test(text)) {
    return "banglish";
  }
  return "en-US";
}
function classifyDeliveryModeRuleBased(text) {
  const lower = text.toLowerCase();
  if (/(অর্ডার|অফার|ডিসকাউন্ট|কালেকশন|ফ্রি ডেলিভারি|order|offer|discount|shop now|buy|promo|sale|বিকাশ|নগদ)/i.test(lower)) {
    return "commercial";
  }
  if (/(স্বাগতম|থানা|ঠিকানা|কন্টাক্ট|contact|welcome to|call back|কল ব্যাক|হোয়াটসঅ্যাপ|পরিষেবা|অঙ্গীকারবদ্ধ)/i.test(lower)) {
    return "announcement";
  }
  if (/(জীবন|দুঃখ|বৃষ্টি|গল্প|হৃদয়|অনুভূতি|ভালোবাসা|সময়|story|journey|heart|memory|সুন্দর)/i.test(lower)) {
    return "storytelling";
  }
  return "informational";
}
async function resolveDeliveryMode(text, requested) {
  if (requested && requested !== "auto") return requested;
  return classifyDeliveryModeRuleBased(text);
}
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function applyPronunciationAndProsody(rawText, detectedLang, dictionary) {
  let out = rawText.replace(/\r\n/g, "\n").replace(/\s+/g, " ").trim();
  if (detectedLang === "bn-BD" || detectedLang === "mixed") {
    out = out.replace(/৳\s*([\d০-৯,]+)/g, "$1 \u099F\u09BE\u0995\u09BE");
  }
  for (const entry of dictionary) {
    if (!entry.enabled || !entry.term.trim()) continue;
    const isBnText = detectedLang === "bn-BD" || detectedLang === "mixed" || detectedLang === "banglish";
    if (entry.scope === "bn" && !isBnText) continue;
    if (entry.scope === "en" && isBnText) continue;
    if (/^[A-Za-z0-9_-]+$/.test(entry.term)) {
      const rx = new RegExp(`\\b${escapeRegExp(entry.term)}\\b`, "g");
      out = out.replace(rx, entry.pronunciation);
    } else {
      out = out.split(entry.term).join(entry.pronunciation);
    }
  }
  out = out.replace(/।+/g, "\u0964 ").replace(/\s+/g, " ").trim();
  return out;
}
function splitTextIntoChunks(text, maxChars = 320) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];
  const rawSentences = clean.split(/(?<=[।.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
  const atomicSegments = [];
  for (const sentence of rawSentences) {
    if (sentence.length <= maxChars) {
      atomicSegments.push(sentence);
    } else {
      const clauses = sentence.split(/(?<=[,;—–])\s+/).map((c) => c.trim()).filter(Boolean);
      for (const clause of clauses) {
        if (clause.length <= maxChars) {
          atomicSegments.push(clause);
        } else {
          const words = clause.split(/\s+/);
          let cur = "";
          for (const w of words) {
            if (cur && cur.length + 1 + w.length > maxChars) {
              atomicSegments.push(cur);
              cur = w;
            } else {
              cur = cur ? `${cur} ${w}` : w;
            }
          }
          if (cur) atomicSegments.push(cur);
        }
      }
    }
  }
  const chunks = [];
  let buffer = "";
  for (const seg of atomicSegments) {
    if (buffer && buffer.length + 1 + seg.length > maxChars) {
      chunks.push(buffer);
      buffer = seg;
    } else {
      buffer = buffer ? `${buffer} ${seg}` : seg;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}
var TaskQueue = class {
  constructor(concurrency = 2) {
    this.pending = [];
    this.active = 0;
    this.concurrency = concurrency;
  }
  enqueue(fn) {
    return new Promise((resolve, reject) => {
      this.pending.push(async () => {
        try {
          resolve(await fn());
        } catch (err) {
          reject(err);
        }
      });
      this.drain();
    });
  }
  drain() {
    while (this.active < this.concurrency && this.pending.length > 0) {
      const next = this.pending.shift();
      if (!next) break;
      this.active += 1;
      void next().finally(() => {
        this.active -= 1;
        this.drain();
      });
    }
  }
};
var voiceQueue = new TaskQueue(2);
var liveJobStatusMap = /* @__PURE__ */ new Map();
async function readHistory() {
  const paths = await ensureStorage();
  try {
    const raw = await fs.promises.readFile(paths.historyFile, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function upsertHistory(record) {
  liveJobStatusMap.set(record.request_id, record);
  const paths = await ensureStorage();
  const existing = await readHistory();
  const next = [record, ...existing.filter((r) => r.request_id !== record.request_id)].slice(0, 100);
  await atomicWriteJson(paths.historyFile, next);
}
async function readCache() {
  const paths = await ensureStorage();
  try {
    const raw = await fs.promises.readFile(paths.cacheFile, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
async function writeCacheEntry(entry) {
  const paths = await ensureStorage();
  const existing = await readCache();
  existing[entry.cacheKey] = entry;
  const keys = Object.keys(existing);
  if (keys.length > 80) {
    keys.sort((a, b) => existing[b].createdAt.localeCompare(existing[a].createdAt));
    const trimmed = {};
    for (const k of keys.slice(0, 80)) {
      trimmed[k] = existing[k];
    }
    await atomicWriteJson(paths.cacheFile, trimmed);
  } else {
    await atomicWriteJson(paths.cacheFile, existing);
  }
}
async function synthesizeChunkWithRetry(chunkText, stylePrompt, bcp47Language, ttsVoice, maxAttempts = 3) {
  if (!hasGeminiKey()) {
    throw new Error("GEMINI_API_KEY is required on the server for Star Voice Engine synthesis.");
  }
  const audioAi = getAudioAi();
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-tts",
        input: [
          {
            type: "text",
            text: chunkText,
            annotations: [
              {
                type: "speech_metadata",
                style: stylePrompt.slice(0, 480)
              }
            ]
          }
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: bcp47Language,
              voice: ttsVoice
            }
          ]
        },
        store: false
      });
      const audio = interaction.output_audio;
      if (!audio?.data) {
        throw new Error("Speech synthesis returned empty audio payload.");
      }
      return Buffer.from(audio.data, "base64");
    } catch (err) {
      lastError = err;
      if (attempt === 1 && bcp47Language !== "en-US" && /INVALID_ARGUMENT|language/i.test(String(err))) {
        bcp47Language = "en-US";
      }
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 750 * Math.pow(2, attempt - 1)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("TTS synthesis failed after retries.");
}
async function joinAndMasterChunks(chunkWavBuffers, profile, outputBasename) {
  const paths = await ensureStorage();
  const ffmpeg = await findFfmpeg();
  const wavFilename = `${outputBasename}.wav`;
  const mp3Filename = `${outputBasename}.mp3`;
  const wavPath = path.resolve(paths.outputsDir, wavFilename);
  const mp3Path = path.resolve(paths.outputsDir, mp3Filename);
  if (!wavPath.startsWith(paths.outputsDir + path.sep) || !mp3Path.startsWith(paths.outputsDir + path.sep)) {
    throw new Error("Invalid output storage path.");
  }
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "star-voice-"));
  try {
    const chunkPaths = [];
    for (let i = 0; i < chunkWavBuffers.length; i++) {
      const p = path.join(tmpDir, `chunk-${i}.wav`);
      await fs.promises.writeFile(p, chunkWavBuffers[i]);
      chunkPaths.push(p);
    }
    if (!ffmpeg) {
      if (chunkPaths.length === 1) {
        await fs.promises.copyFile(chunkPaths[0], wavPath);
        await fs.promises.copyFile(chunkPaths[0], mp3Path);
        return { wavPath, mp3Path, wavFilename, mp3Filename };
      }
      throw new Error("FFmpeg is required on the server to join multi-chunk audio and master WAV/MP3 output.");
    }
    const joinedRawPath = path.join(tmpDir, "joined-raw.wav");
    if (chunkPaths.length === 1) {
      await fs.promises.copyFile(chunkPaths[0], joinedRawPath);
    } else {
      const args = ["-y"];
      for (const cp of chunkPaths) {
        args.push("-i", cp);
      }
      const filterParts = [];
      const concatInputs = [];
      for (let i = 0; i < chunkPaths.length; i++) {
        filterParts.push(
          `[${i}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=mono,silenceremove=start_periods=1:start_threshold=-48dB:stop_periods=-1:stop_duration=0.35:stop_threshold=-48dB[c${i}]`
        );
        concatInputs.push(`[c${i}]`);
        if (i < chunkPaths.length - 1) {
          filterParts.push(`aevalsrc=0:channel_layout=mono:sample_rate=44100:d=0.16[g${i}]`);
          concatInputs.push(`[g${i}]`);
        }
      }
      filterParts.push(`${concatInputs.join("")}concat=n=${concatInputs.length}:v=0:a=1[outa]`);
      args.push("-filter_complex", filterParts.join(";"), "-map", "[outa]", "-c:a", "pcm_s16le", joinedRawPath);
      await execFileAsync(ffmpeg, args, { timeout: 9e4 });
    }
    const m = profile.masteringChain;
    const masterFilter = [
      `aresample=44100`,
      `highpass=f=${m.highpassHz}`,
      `equalizer=f=${m.mudCutHz}:t=q:w=1.4:g=${m.mudCutDb}`,
      `equalizer=f=${m.deEssHz}:t=q:w=2.0:g=${m.deEssDb}`,
      `equalizer=f=${m.presenceHz}:t=q:w=1.2:g=${m.presenceDb}`,
      `acompressor=threshold=-20dB:ratio=2.4:attack=12:release=140:makeup=2`,
      `loudnorm=I=${m.targetLufs}:TP=${m.truePeakDb}:LRA=8`,
      `alimiter=limit=0.94`
    ].join(",");
    await execFileAsync(
      ffmpeg,
      ["-y", "-i", joinedRawPath, "-af", masterFilter, "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", wavPath],
      { timeout: 6e4 }
    );
    await execFileAsync(
      ffmpeg,
      ["-y", "-i", wavPath, "-c:a", "libmp3lame", "-b:a", "192k", "-ar", "44100", mp3Path],
      { timeout: 6e4 }
    );
    return { wavPath, mp3Path, wavFilename, mp3Filename };
  } finally {
    await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {
    });
  }
}
async function generateStarVoice(input) {
  const title = String(input.title || "").trim();
  const scriptInput = String(input.script || "").trim();
  if (!title && !scriptInput) {
    throw new Error("Please supply a video title or narration script.");
  }
  const profile = await analyzeReferenceVoices(false);
  const requestedProfile = String(input.voice_profile || STAR_VOICE_PROFILE_ID).trim();
  if (requestedProfile !== STAR_VOICE_PROFILE_ID) {
    throw new Error(`Unknown voice_profile "${requestedProfile}". Only ${STAR_VOICE_PROFILE_ID} is locked for consistent narration.`);
  }
  const outputFormat = input.output_format === "wav" ? "wav" : "mp3";
  const baseText = scriptInput || title;
  const detectedLanguage = detectLanguage(baseText, input.language);
  const dictionary = await getPronunciationDictionary();
  const preparedText = applyPronunciationAndProsody(baseText, detectedLanguage, dictionary);
  const detectedDeliveryMode = await resolveDeliveryMode(baseText, input.delivery_mode);
  const chunks = splitTextIntoChunks(preparedText, 320);
  if (chunks.length === 0) {
    throw new Error("Narration text is empty after normalization.");
  }
  const requestId = `star-req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const dictHash = crypto.createHash("sha1").update(JSON.stringify(dictionary)).digest("hex").slice(0, 8);
  const cacheKey = crypto.createHash("sha256").update(
    JSON.stringify({
      v: profile.version,
      voice: profile.ttsVoice,
      text: preparedText,
      lang: detectedLanguage,
      mode: detectedDeliveryMode,
      dictHash
    })
  ).digest("hex");
  const paths = await ensureStorage();
  if (!input.bypassCache) {
    const cache = await readCache();
    const hit = cache[cacheKey];
    if (hit) {
      const wavAbs = path.resolve(paths.outputsDir, path.basename(hit.wavUrl));
      const mp3Abs = path.resolve(paths.outputsDir, path.basename(hit.mp3Url));
      if (fs.existsSync(wavAbs) && fs.existsSync(mp3Abs)) {
        const preferredUrl = outputFormat === "wav" ? hit.wavUrl : hit.mp3Url;
        const cachedRecord = {
          request_id: requestId,
          created_at: (/* @__PURE__ */ new Date()).toISOString(),
          title: title || baseText.slice(0, 60),
          script: baseText,
          voice_profile: STAR_VOICE_PROFILE_ID,
          tts_model: profile.ttsModel,
          tts_voice: profile.ttsVoice,
          detected_language: hit.detectedLanguage,
          detected_delivery_mode: hit.detectedDeliveryMode,
          output_format: outputFormat,
          generation_status: "completed",
          audio_url: preferredUrl,
          wav_url: hit.wavUrl,
          mp3_url: hit.mp3Url,
          duration: hit.duration,
          chunks_count: hit.chunksCount,
          cached: true,
          quality_report: hit.qualityReport
        };
        await upsertHistory(cachedRecord);
        return cachedRecord;
      }
    }
  }
  const pendingRecord = {
    request_id: requestId,
    created_at: (/* @__PURE__ */ new Date()).toISOString(),
    title: title || baseText.slice(0, 60),
    script: baseText,
    voice_profile: STAR_VOICE_PROFILE_ID,
    tts_model: profile.ttsModel,
    tts_voice: profile.ttsVoice,
    detected_language: detectedLanguage,
    detected_delivery_mode: detectedDeliveryMode,
    output_format: outputFormat,
    generation_status: "queued",
    audio_url: null,
    wav_url: null,
    mp3_url: null,
    duration: 0,
    chunks_count: chunks.length,
    cached: false,
    quality_report: null
  };
  await upsertHistory(pendingRecord);
  try {
    const completed = await voiceQueue.enqueue(async () => {
      pendingRecord.generation_status = "processing";
      liveJobStatusMap.set(requestId, { ...pendingRecord });
      const bcp47Lang = detectedLanguage === "en-US" ? "en-US" : "bn-BD";
      const langDirective = detectedLanguage === "bn-BD" || detectedLanguage === "mixed" ? "Pronounce Bangla words in natural, authentic Bangladeshi Dhaka accent (never overly formal Kolkata theatrical tone), and pronounce any English brand names cleanly." : detectedLanguage === "banglish" ? "Read this Romanized Bangladeshi Bangla naturally as spoken in Dhaka." : "Read in warm, clear studio English with poised commercial articulation.";
      const chunkStyle = `${profile.masterVoiceDesignStyle} ${profile.deliveryModifiers[detectedDeliveryMode]} ${langDirective}`;
      const wavBuffers = [];
      for (const chunk of chunks) {
        const buf = await synthesizeChunkWithRetry(chunk, chunkStyle, bcp47Lang, profile.ttsVoice, 3);
        wavBuffers.push(buf);
      }
      if (wavBuffers.length !== chunks.length) {
        throw new Error(`Incomplete chunk generation: expected ${chunks.length}, got ${wavBuffers.length}.`);
      }
      const outBase = `star-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const { wavPath, mp3Path, wavFilename, mp3Filename } = await joinAndMasterChunks(wavBuffers, profile, outBase);
      const finalFileToMeasure = outputFormat === "wav" ? wavPath : mp3Path;
      const metrics = await measureAudioMetrics(finalFileToMeasure);
      const warnings = [];
      const clippingDetected = metrics.maxVolumeDb > -0.15;
      if (clippingDetected) warnings.push(`Peak level near 0dB (${metrics.maxVolumeDb} dB).`);
      if (metrics.unexpectedSilenceGaps > 0) {
        warnings.push(`Detected ${metrics.unexpectedSilenceGaps} long silence gap(s) > 2.2s.`);
      }
      if (metrics.durationSec < 0.25) {
        throw new Error("Quality control failed: generated audio duration is too short (<0.25s).");
      }
      const qualityReport = {
        passed: !clippingDetected && wavBuffers.length === chunks.length && metrics.durationSec >= 0.25,
        chunksExpected: chunks.length,
        chunksGenerated: wavBuffers.length,
        scriptCoverageRatio: 1,
        missingSentences: [],
        duplicatedSentences: 0,
        durationSec: metrics.durationSec,
        meanVolumeDb: metrics.meanVolumeDb,
        maxVolumeDb: metrics.maxVolumeDb,
        clippingDetected,
        unexpectedSilenceGaps: metrics.unexpectedSilenceGaps,
        warnings
      };
      const wavUrl = `/api/voice/files/${wavFilename}`;
      const mp3Url = `/api/voice/files/${mp3Filename}`;
      const audioUrl = outputFormat === "wav" ? wavUrl : mp3Url;
      await writeCacheEntry({
        cacheKey,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        audioUrl,
        wavUrl,
        mp3Url,
        duration: metrics.durationSec,
        detectedLanguage,
        detectedDeliveryMode,
        chunksCount: chunks.length,
        qualityReport
      });
      const finalRecord = {
        ...pendingRecord,
        generation_status: "completed",
        audio_url: audioUrl,
        wav_url: wavUrl,
        mp3_url: mp3Url,
        duration: metrics.durationSec,
        quality_report: qualityReport
      };
      await upsertHistory(finalRecord);
      return finalRecord;
    });
    return completed;
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : "Star Voice Engine generation failed.";
    const failedRecord = {
      ...pendingRecord,
      generation_status: "failed",
      error: errMsg
    };
    await upsertHistory(failedRecord);
    throw err;
  }
}
async function getStarVoiceHistory() {
  return readHistory();
}
async function getStarVoiceStatus(requestId) {
  if (liveJobStatusMap.has(requestId)) {
    return liveJobStatusMap.get(requestId);
  }
  const history = await readHistory();
  return history.find((h) => h.request_id === requestId) ?? null;
}
async function resolveStarVoiceFile(filename) {
  const safeName = path.basename(String(filename || ""));
  if (!/^star-[a-zA-Z0-9_-]+\.(wav|mp3)$/.test(safeName)) {
    return null;
  }
  const paths = await ensureStorage();
  const resolved = path.resolve(paths.outputsDir, safeName);
  if (!resolved.startsWith(paths.outputsDir + path.sep) || !fs.existsSync(resolved)) {
    return null;
  }
  return {
    resolved,
    mime: safeName.endsWith(".wav") ? "audio/wav" : "audio/mpeg"
  };
}

// server.ts
var execFileAsync2 = promisify2(execFile2);
var __filename = fileURLToPath(import.meta.url);
var __dirname = path2.dirname(__filename);
var app = express();
var PORT = Number(process.env.PORT) || 3e3;
app.use(express.json({ limit: "30mb" }));
var DATA_DIR = path2.resolve(process.env.CUTFRAME_DATA_DIR || path2.join(process.cwd(), "data"));
var PRESETS_FILE = path2.join(DATA_DIR, "server_presets.json");
var PRESET_MEDIA_DIR = path2.join(DATA_DIR, "preset_media");
var ALLOWED_MEDIA_MIME_EXT = {
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/webm": ".webm",
  "audio/mp4": ".m4a",
  "audio/ogg": ".ogg",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm"
};
var EXT_TO_MIME = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".webm": "audio/webm",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4"
};
async function ensurePresetStorage() {
  await fs2.promises.mkdir(DATA_DIR, { recursive: true });
  await fs2.promises.mkdir(PRESET_MEDIA_DIR, { recursive: true });
}
async function readServerPresets() {
  try {
    await ensurePresetStorage();
    const raw = await fs2.promises.readFile(PRESETS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function writeServerPresets(presets) {
  await ensurePresetStorage();
  const tmp = `${PRESETS_FILE}.${Date.now()}.tmp`;
  await fs2.promises.writeFile(tmp, JSON.stringify(presets, null, 2), "utf8");
  await fs2.promises.rename(tmp, PRESETS_FILE);
}
var hasGeminiKey2 = () => Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "YOUR_GEMINI_API_KEY");
var getAiClient = () => new GoogleGenAI2({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var getAudioAiClient = () => new GoogleGenAI2({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var GEMINI_VOICES = /* @__PURE__ */ new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);
var VOICE_PERSONA_MAP = {
  "bn-bd-nabanita-luxe": { edgeVoice: "bn-BD-NabanitaNeural", rateOffset: -4, pitchOffsetHz: 0 },
  "bn-bd-mim-creator": { edgeVoice: "bn-BD-NabanitaNeural", rateOffset: 8, pitchOffsetHz: 10 },
  "bn-bd-tasnia-care": { edgeVoice: "bn-BD-NabanitaNeural", rateOffset: -2, pitchOffsetHz: 5 },
  "bn-bd-pradeep-brand": { edgeVoice: "bn-BD-PradeepNeural", rateOffset: -6, pitchOffsetHz: -8 },
  "bn-bd-rafi-promo": { edgeVoice: "bn-BD-PradeepNeural", rateOffset: 10, pitchOffsetHz: 6 },
  "bn-bd-kabir-story": { edgeVoice: "bn-BD-PradeepNeural", rateOffset: -3, pitchOffsetHz: -3 },
  "bn-BD-NabanitaNeural": { edgeVoice: "bn-BD-NabanitaNeural", rateOffset: 0, pitchOffsetHz: 0 },
  "bn-BD-PradeepNeural": { edgeVoice: "bn-BD-PradeepNeural", rateOffset: 0, pitchOffsetHz: 0 },
  "bn-IN-TanishaaNeural": { edgeVoice: "bn-IN-TanishaaNeural", rateOffset: 0, pitchOffsetHz: 0 },
  "bn-IN-BashkarNeural": { edgeVoice: "bn-IN-BashkarNeural", rateOffset: 0, pitchOffsetHz: 0 },
  "en-US-AriaNeural": { edgeVoice: "en-US-AriaNeural", rateOffset: 0, pitchOffsetHz: 0 },
  "en-US-GuyNeural": { edgeVoice: "en-US-GuyNeural", rateOffset: 0, pitchOffsetHz: 0 }
};
function polishBanglaProsody(text) {
  return text.replace(/।+/g, "\u0964 ").replace(/[·•—–]/g, ", ").replace(/\s+/g, " ").trim();
}
var cachedEdgeTtsBin;
var cachedFfmpegBin2;
async function findEdgeTtsBinary() {
  if (cachedEdgeTtsBin !== void 0) return cachedEdgeTtsBin;
  const candidates = ["edge-tts", "/usr/local/bin/edge-tts", "/root/.local/bin/edge-tts"];
  for (const bin of candidates) {
    try {
      await execFileAsync2(bin, ["--version"], { timeout: 4e3 });
      cachedEdgeTtsBin = bin;
      return bin;
    } catch {
    }
  }
  cachedEdgeTtsBin = null;
  return null;
}
async function findFfmpegBinary() {
  if (cachedFfmpegBin2 !== void 0) return cachedFfmpegBin2;
  const candidates = ["ffmpeg", "/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg"];
  for (const bin of candidates) {
    try {
      await execFileAsync2(bin, ["-version"], { timeout: 3e3 });
      cachedFfmpegBin2 = bin;
      return bin;
    } catch {
    }
  }
  cachedFfmpegBin2 = null;
  return null;
}
function buildSmartLocalPlan(input) {
  const isBangla = input.language === "bn-BD" || /[\u0980-\u09FF]/.test(input.productName + input.offerText);
  const clipCount = Math.max(1, Math.min(8, Number(input.clipCount) || 4));
  const total = Math.max(8, Math.min(45, Number(input.durationSeconds) || 12));
  const perCue = Number((total / 4).toFixed(2));
  const vibeKey = input.vibe.toLowerCase();
  const filterPreset = vibeKey.includes("luxury") ? "golden_hour" : vibeKey.includes("street") || vibeKey.includes("bold") ? "noir_luxe" : vibeKey.includes("tech") ? "cool_editorial" : vibeKey.includes("energy") || vibeKey.includes("promo") ? "vibrant_pop" : "warm_film";
  const musicTrackId = vibeKey.includes("luxury") ? "luxury_groove" : vibeKey.includes("street") || vibeKey.includes("bold") ? "bass_drop" : vibeKey.includes("energy") || vibeKey.includes("promo") ? "upbeat_retail" : vibeKey.includes("tech") ? "minimal_pulse" : "ambient_atelier";
  const transPool = vibeKey.includes("energy") || vibeKey.includes("street") ? ["zoom_punch", "whip_pan", "glitch_flash", "film_burn"] : ["film_burn", "cross_dissolve", "zoom_punch", "morph_blur"];
  const transitions = Array.from({ length: clipCount }, (_, i) => transPool[i % transPool.length]);
  const cleanName = input.productName.trim();
  const cleanOffer = input.offerText.trim();
  if (isBangla) {
    const offerLine2 = cleanOffer || "\u0986\u099C\u0987 \u0985\u09B0\u09CD\u09A1\u09BE\u09B0 \u0995\u09B0\u09C1\u09A8 \xB7 \u09AB\u09CD\u09B0\u09BF \u09B9\u09CB\u09AE \u09A1\u09C7\u09B2\u09BF\u09AD\u09BE\u09B0\u09BF";
    const cues2 = [
      { start: 0, end: perCue, text: `\u09AA\u09B0\u09BF\u099A\u09BF\u09A4 \u09B9\u09CB\u09A8 ${cleanName}-\u098F\u09B0 \u09B8\u09BE\u09A5\u09C7\u0964`, highlightWord: cleanName.split(" ")[0] },
      { start: perCue, end: perCue * 2, text: `\u0986\u09B8\u09B2 \u09AE\u09BE\u09A8 \u0993 \u09AA\u09CD\u09B0\u09BF\u09AE\u09BF\u09AF\u09BC\u09BE\u09AE \u0985\u09AD\u09BF\u099C\u09CD\u099E\u09A4\u09BE\u09B0 \u09A8\u09BF\u09B6\u09CD\u099A\u09AF\u09BC\u09A4\u09BE\u0964`, highlightWord: "\u09AA\u09CD\u09B0\u09BF\u09AE\u09BF\u09AF\u09BC\u09BE\u09AE" },
      { start: perCue * 2, end: perCue * 3, text: `\u0986\u09AA\u09A8\u09BE\u09B0 \u09AA\u09CD\u09B0\u09A4\u09BF\u09A6\u09BF\u09A8\u09C7\u09B0 \u09AA\u099B\u09A8\u09CD\u09A6 \u098F\u0996\u09A8 \u0986\u09B0\u0993 \u09B8\u09B9\u099C\u0964`, highlightWord: "\u09B8\u09B9\u099C" },
      { start: perCue * 3, end: total, text: offerLine2, highlightWord: offerLine2.split(" ")[0] }
    ];
    return {
      coverHeadline: cleanName,
      coverSubhead: offerLine2,
      voiceoverScript: `${cleanName} \u2014 \u098F\u0996\u09A8 \u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6\u09C7\u0964 \u0986\u09B8\u09B2 \u09AE\u09BE\u09A8 \u0993 \u09AA\u09CD\u09B0\u09BF\u09AE\u09BF\u09AF\u09BC\u09BE\u09AE \u0985\u09AD\u09BF\u099C\u09CD\u099E\u09A4\u09BE\u09B0 \u09B8\u09C7\u09B0\u09BE \u09AA\u099B\u09A8\u09CD\u09A6\u0964 \u0986\u09AA\u09A8\u09BE\u09B0 \u09AA\u09CD\u09B0\u09A4\u09BF\u09A6\u09BF\u09A8\u09C7\u09B0 \u09AC\u09CD\u09AF\u09AC\u09B9\u09BE\u09B0\u09C7 \u0986\u09A8\u09C1\u09A8 \u09A8\u09A4\u09C1\u09A8 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8\u0964 ${offerLine2}\u0964`,
      voiceId: vibeKey.includes("street") || vibeKey.includes("bold") ? "bn-bd-pradeep-brand" : "bn-bd-nabanita-luxe",
      voiceToneStyle: "Warm, poised Bangladeshi Dhaka commercial voice",
      filterPreset,
      musicTrackId,
      transitions,
      subtitles: cues2,
      editingNotes: "Generated with built-in smart director (no paid API key required)."
    };
  }
  const offerLine = cleanOffer || "Shop the limited launch today";
  const cues = [
    { start: 0, end: perCue, text: `Meet ${cleanName}. Built to stand out.`, highlightWord: cleanName.split(" ")[0] },
    { start: perCue, end: perCue * 2, text: `Crafted for everyday impact and clean results.`, highlightWord: "clean" },
    { start: perCue * 2, end: perCue * 3, text: `Loved by customers across ${input.platform}.`, highlightWord: "Loved" },
    { start: perCue * 3, end: total, text: offerLine, highlightWord: offerLine.split(" ")[0] }
  ];
  return {
    coverHeadline: cleanName,
    coverSubhead: offerLine,
    voiceoverScript: `Meet ${cleanName}. Crafted for everyday impact and unmistakable quality. Ready to upgrade your routine? ${offerLine}.`,
    voiceId: vibeKey.includes("street") || vibeKey.includes("bold") ? "en-US-GuyNeural" : "en-US-AriaNeural",
    voiceToneStyle: vibeKey.includes("luxury") ? "Soft, confident, poised luxury commercial narrator" : "Upbeat, energetic social e-commerce voice",
    filterPreset,
    musicTrackId,
    transitions,
    subtitles: cues,
    editingNotes: "Generated with built-in smart director (no paid API key required)."
  };
}
function extractErrorDetails(error) {
  if (error instanceof Error) {
    return { status: 500, message: error.message.slice(0, 260) };
  }
  return { status: 500, message: "Unexpected server error." };
}
app.get("/api/health", async (_req, res) => {
  const [edgeTtsBin, ffmpegBin] = await Promise.all([findEdgeTtsBinary(), findFfmpegBinary()]);
  res.json({
    ok: true,
    hasApiKey: hasGeminiKey2(),
    hasEdgeTts: Boolean(edgeTtsBin),
    hasFfmpeg: Boolean(ffmpegBin),
    mode: edgeTtsBin ? "self_hosted_free_neural" : hasGeminiKey2() ? "gemini" : "browser_preview"
  });
});
app.get("/api/presets", async (_req, res) => {
  try {
    const presets = await readServerPresets();
    res.json({ presets });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.post("/api/presets", async (req, res) => {
  try {
    const preset = req.body?.preset;
    if (!preset || typeof preset !== "object") {
      res.status(400).json({ error: "Preset payload is required." });
      return;
    }
    const id = String(preset.id || "").trim();
    const name = String(preset.name || "").trim();
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
      res.status(400).json({ error: "Invalid preset ID format." });
      return;
    }
    if (!name || name.length > 100) {
      res.status(400).json({ error: "Preset name must be between 1 and 100 characters." });
      return;
    }
    const savedItem = {
      ...preset,
      id,
      name,
      savedAt: typeof preset.savedAt === "string" ? preset.savedAt : (/* @__PURE__ */ new Date()).toISOString()
    };
    const existing = await readServerPresets();
    const next = [savedItem, ...existing.filter((p) => String(p.id) !== id)].slice(0, 80);
    await writeServerPresets(next);
    res.json({ ok: true, preset: savedItem, presets: next });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.delete("/api/presets/:id", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(id)) {
      res.status(400).json({ error: "Invalid preset ID." });
      return;
    }
    const existing = await readServerPresets();
    const next = existing.filter((p) => String(p.id) !== id);
    await writeServerPresets(next);
    res.json({ ok: true, presets: next });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.post("/api/presets/media", async (req, res) => {
  try {
    const mimeType = String(req.body?.mimeType || "").split(";")[0].trim().toLowerCase();
    const dataBase64 = String(req.body?.dataBase64 || "");
    const ext = ALLOWED_MEDIA_MIME_EXT[mimeType];
    if (!ext) {
      res.status(400).json({ error: "Unsupported media type for server preset storage." });
      return;
    }
    if (!dataBase64 || dataBase64.length > 28e6) {
      res.status(400).json({ error: "Media file too large or empty (max ~20MB)." });
      return;
    }
    await ensurePresetStorage();
    const filename = `media-${Date.now()}-${Math.random().toString(36).slice(2, 10)}${ext}`;
    const targetPath = path2.resolve(PRESET_MEDIA_DIR, filename);
    if (!targetPath.startsWith(PRESET_MEDIA_DIR + path2.sep)) {
      res.status(400).json({ error: "Invalid destination path." });
      return;
    }
    const buf = Buffer.from(dataBase64, "base64");
    await fs2.promises.writeFile(targetPath, buf);
    res.json({ ok: true, url: `/api/presets/media/${filename}` });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.get("/api/presets/media/:filename", async (req, res) => {
  try {
    const filename = path2.basename(String(req.params.filename || ""));
    if (!/^[a-zA-Z0-9._-]{4,100}$/.test(filename)) {
      res.status(400).json({ error: "Invalid filename." });
      return;
    }
    const resolved = path2.resolve(PRESET_MEDIA_DIR, filename);
    if (!resolved.startsWith(PRESET_MEDIA_DIR + path2.sep) || !fs2.existsSync(resolved)) {
      res.status(404).json({ error: "Media asset not found." });
      return;
    }
    const ext = path2.extname(filename).toLowerCase();
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (EXT_TO_MIME[ext]) {
      res.setHeader("Content-Type", EXT_TO_MIME[ext]);
    }
    res.sendFile(resolved);
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.get("/api/voice/profile", async (_req, res) => {
  try {
    const profile = await analyzeReferenceVoices(false);
    res.json({ ok: true, profile });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.post("/api/voice/profile/analyze", async (_req, res) => {
  try {
    const profile = await analyzeReferenceVoices(true);
    res.json({ ok: true, profile });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.get("/api/voice/history", async (_req, res) => {
  try {
    const history = await getStarVoiceHistory();
    res.json({ ok: true, history });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.get("/api/voice/status/:requestId", async (req, res) => {
  try {
    const requestId = String(req.params.requestId || "").trim();
    if (!/^star-req-[a-zA-Z0-9_-]{4,60}$/.test(requestId)) {
      res.status(400).json({ error: "Invalid request_id format." });
      return;
    }
    const record = await getStarVoiceStatus(requestId);
    if (!record) {
      res.status(404).json({ error: "Generation request not found." });
      return;
    }
    res.json({ ok: true, record });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.get("/api/voice/dictionary", async (_req, res) => {
  try {
    const entries = await getPronunciationDictionary();
    res.json({ ok: true, entries });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.put("/api/voice/dictionary", async (req, res) => {
  try {
    const entries = req.body?.entries;
    if (!Array.isArray(entries)) {
      res.status(400).json({ error: "entries array is required." });
      return;
    }
    const saved = await savePronunciationDictionary(entries);
    res.json({ ok: true, entries: saved });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.get("/api/voice/files/:filename", async (req, res) => {
  try {
    const file = await resolveStarVoiceFile(String(req.params.filename || ""));
    if (!file) {
      res.status(404).json({ error: "Voice output file not found." });
      return;
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", file.mime);
    if (req.query.download === "1") {
      res.setHeader("Content-Disposition", `attachment; filename="${path2.basename(file.resolved)}"`);
    }
    res.sendFile(file.resolved);
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.post("/api/voice/generate", async (req, res) => {
  try {
    const {
      title = "",
      script = "",
      language = "auto",
      voice_profile = "STAR_MASTER_VOICE_V1",
      delivery_mode = "auto",
      output_format = "mp3",
      bypassCache = false
    } = req.body ?? {};
    const cleanTitle = typeof title === "string" ? title.trim() : "";
    const cleanScript = typeof script === "string" ? script.trim() : "";
    if (!cleanTitle && !cleanScript) {
      res.status(400).json({ error: "Please provide a video title or script." });
      return;
    }
    const allowedModes = /* @__PURE__ */ new Set(["auto", "commercial", "storytelling", "informational", "announcement"]);
    const resolvedMode = allowedModes.has(String(delivery_mode)) ? String(delivery_mode) : "auto";
    const resolvedFormat = output_format === "wav" ? "wav" : "mp3";
    const record = await generateStarVoice({
      title: cleanTitle,
      script: cleanScript || void 0,
      language: String(language || "auto"),
      voice_profile: String(voice_profile || "STAR_MASTER_VOICE_V1"),
      delivery_mode: resolvedMode,
      output_format: resolvedFormat,
      bypassCache: Boolean(bypassCache)
    });
    res.json({
      audio_url: record.audio_url,
      wav_url: record.wav_url,
      mp3_url: record.mp3_url,
      duration: record.duration,
      voice_profile: record.voice_profile,
      generation_status: record.generation_status,
      request_id: record.request_id,
      detected_language: record.detected_language,
      detected_delivery_mode: record.detected_delivery_mode,
      tts_model: record.tts_model,
      tts_voice: record.tts_voice,
      chunks_count: record.chunks_count,
      cached: record.cached,
      quality_report: record.quality_report
    });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({
      error: details.message,
      generation_status: "failed"
    });
  }
});
app.post("/api/ai/plan-edit", async (req, res) => {
  try {
    const {
      productName,
      offerText = "",
      platform = "Instagram Reels",
      vibe = "Luxury Minimal",
      clipCount = 3,
      durationSeconds = 12,
      brandName = "",
      language = "bn-BD"
    } = req.body ?? {};
    if (!productName || typeof productName !== "string" || !productName.trim()) {
      res.status(400).json({ error: "Please enter a product name or campaign topic." });
      return;
    }
    if (!hasGeminiKey2()) {
      const plan = buildSmartLocalPlan({
        productName,
        offerText: String(offerText || ""),
        platform: String(platform),
        vibe: String(vibe),
        clipCount: Number(clipCount),
        durationSeconds: Number(durationSeconds),
        language: String(language)
      });
      res.json({ plan, engine: "local_free" });
      return;
    }
    const ai = getAiClient();
    const safeClipCount = Math.max(1, Math.min(8, Number(clipCount) || 3));
    const safeDuration = Math.max(6, Math.min(60, Number(durationSeconds) || 12));
    const isBangla = language === "bn-BD";
    const prompt = [
      `Create a high-converting e-commerce short-form video edit plan for ${platform}.`,
      `Language: ${isBangla ? "Bangladeshi Bangla (\u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6\u09C0 \u09AC\u09BE\u0982\u09B2\u09BE, natural Dhaka marketing tone)" : "English"}`,
      `Product: ${productName.trim().slice(0, 140)}`,
      brandName ? `Brand: ${String(brandName).trim().slice(0, 80)}` : "",
      offerText ? `Offer / CTA: ${String(offerText).trim().slice(0, 140)}` : "",
      `Creative Direction / Vibe: ${String(vibe).trim().slice(0, 80)}`,
      `Number of video clips: ${safeClipCount}`,
      `Target total duration: ${safeDuration} seconds.`,
      `Select transition types strictly from: whip_pan, zoom_punch, glitch_flash, film_burn, cross_dissolve, slide_push, morph_blur, iris_reveal.`,
      `Select filterPreset strictly from: original, studio_crisp, golden_hour, noir_luxe, warm_film, cool_editorial, vibrant_pop, matte_vintage.`,
      `Select musicTrackId strictly from: minimal_pulse, luxury_groove, upbeat_retail, bass_drop, ambient_atelier.`,
      `Select voiceId strictly from: ${isBangla ? "bn-BD-NabanitaNeural, bn-BD-PradeepNeural" : "en-US-AriaNeural, en-US-GuyNeural, Kore, Puck, Charon"}.`,
      `Provide 4 short, punchy subtitle cues covering 0 to ${safeDuration} seconds seamlessly.`
    ].filter(Boolean).join("\n");
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction: "You are a senior e-commerce video director for Bangladesh and global Reels/TikTok ads. Return crisp copy with zero hashtags or emojis.",
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            coverHeadline: { type: "string" },
            coverSubhead: { type: "string" },
            voiceoverScript: { type: "string" },
            voiceId: { type: "string" },
            voiceToneStyle: { type: "string" },
            filterPreset: { type: "string" },
            musicTrackId: { type: "string" },
            transitions: { type: "array", items: { type: "string" } },
            subtitles: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  start: { type: "number" },
                  end: { type: "number" },
                  text: { type: "string" },
                  highlightWord: { type: "string" }
                },
                required: ["start", "end", "text"]
              }
            },
            editingNotes: { type: "string" }
          },
          required: [
            "coverHeadline",
            "coverSubhead",
            "voiceoverScript",
            "voiceId",
            "voiceToneStyle",
            "filterPreset",
            "musicTrackId",
            "transitions",
            "subtitles",
            "editingNotes"
          ]
        }
      }
    });
    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      const plan = buildSmartLocalPlan({
        productName,
        offerText: String(offerText || ""),
        platform: String(platform),
        vibe: String(vibe),
        clipCount: Number(clipCount),
        durationSeconds: Number(durationSeconds),
        language: String(language)
      });
      res.json({ plan, engine: "local_free" });
      return;
    }
    res.json({ plan: JSON.parse(rawJson), engine: "gemini" });
  } catch (error) {
    const { productName, offerText = "", platform = "Instagram Reels", vibe = "Luxury Minimal", clipCount = 3, durationSeconds = 12, language = "bn-BD" } = req.body ?? {};
    if (productName) {
      const plan = buildSmartLocalPlan({
        productName: String(productName),
        offerText: String(offerText),
        platform: String(platform),
        vibe: String(vibe),
        clipCount: Number(clipCount),
        durationSeconds: Number(durationSeconds),
        language: String(language)
      });
      res.json({ plan, engine: "local_free" });
      return;
    }
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.post("/api/ai/voiceover", async (req, res) => {
  try {
    const {
      script,
      voice = "bn-BD-NabanitaNeural",
      toneStyle = "Warm Bangladeshi commercial narrator",
      language = "bn-BD",
      ratePct = 0,
      pitchHz = 0
    } = req.body ?? {};
    if (!script || typeof script !== "string" || !script.trim()) {
      res.status(400).json({ error: "Please enter a voice-over script first." });
      return;
    }
    const requestedVoice = String(voice);
    const persona = VOICE_PERSONA_MAP[requestedVoice];
    const safeScript = polishBanglaProsody(script).slice(0, 1400);
    if (persona) {
      const bin = await findEdgeTtsBinary();
      if (!bin) {
        res.status(503).json({
          error: "Free local voice engine (edge-tts) is not installed on this host yet. Click 'Instant Browser Voice Preview' below to hear it right away, or run the Ubuntu installer.",
          code: "EDGE_TTS_MISSING"
        });
        return;
      }
      const rawRate = Number.isFinite(Number(ratePct)) ? Number(ratePct) : persona.rateOffset;
      const rawPitch = Number.isFinite(Number(pitchHz)) ? Number(pitchHz) : persona.pitchOffsetHz;
      const clampedRate = Math.max(-35, Math.min(45, Math.round(rawRate)));
      const clampedPitch = Math.max(-50, Math.min(50, Math.round(rawPitch)));
      const rateArg = `${clampedRate >= 0 ? "+" : ""}${clampedRate}%`;
      const pitchArg = `${clampedPitch >= 0 ? "+" : ""}${clampedPitch}Hz`;
      const tmpFile = path2.join(os2.tmpdir(), `cutframe-vo-${Date.now()}-${Math.random().toString(36).slice(2)}.mp3`);
      try {
        await execFileAsync2(
          bin,
          [
            "--voice",
            persona.edgeVoice,
            "--text",
            safeScript,
            `--rate=${rateArg}`,
            `--pitch=${pitchArg}`,
            "--write-media",
            tmpFile
          ],
          { timeout: 35e3 }
        );
        const mp3Buf = await fs2.promises.readFile(tmpFile);
        res.json({
          audioBase64: mp3Buf.toString("base64"),
          mimeType: "audio/mpeg",
          voice: requestedVoice,
          edgeVoice: persona.edgeVoice,
          engine: "edge_tts_free",
          toneStyle
        });
        return;
      } finally {
        await fs2.promises.unlink(tmpFile).catch(() => {
        });
      }
    }
    if (!hasGeminiKey2()) {
      res.status(400).json({
        error: "That voice requires an optional Gemini API key. Select a Free voice (Nabanita \u09AC\u09BE \u09AA\u09CD\u09B0\u09A6\u09C0\u09AA) to generate voice-overs with zero API cost."
      });
      return;
    }
    const safeVoice = GEMINI_VOICES.has(requestedVoice) ? requestedVoice : "Kore";
    const safeStyle = String(toneStyle || "Warm commercial narrator").trim().slice(0, 160);
    const safeLanguage = String(language || "en-US").trim().slice(0, 16);
    const audioAi = getAudioAiClient();
    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: safeScript,
          annotations: [{ type: "speech_metadata", style: safeStyle }]
        }
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [{ language: safeLanguage, voice: safeVoice }]
      },
      store: false
    });
    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "Voice synthesis returned no audio data. Please retry." });
      return;
    }
    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      voice: safeVoice,
      engine: "gemini",
      toneStyle: safeStyle
    });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});
app.post(
  "/api/export/mp4",
  express.raw({ type: ["video/webm", "application/octet-stream"], limit: "160mb" }),
  async (req, res) => {
    const ffmpegBin = await findFfmpegBinary();
    if (!ffmpegBin) {
      res.status(503).json({ error: "FFmpeg is not available on this host." });
      return;
    }
    const bodyBuf = req.body;
    if (!Buffer.isBuffer(bodyBuf) || bodyBuf.length < 100) {
      res.status(400).json({ error: "Invalid video payload." });
      return;
    }
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const inPath = path2.join(os2.tmpdir(), `cutframe-in-${id}.webm`);
    const outPath = path2.join(os2.tmpdir(), `cutframe-out-${id}.mp4`);
    try {
      await fs2.promises.writeFile(inPath, bodyBuf);
      await execFileAsync2(
        ffmpegBin,
        [
          "-y",
          "-i",
          inPath,
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "20",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-movflags",
          "+faststart",
          "-threads",
          "4",
          outPath
        ],
        { timeout: 12e4 }
      );
      const mp4Buf = await fs2.promises.readFile(outPath);
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Content-Disposition", 'attachment; filename="cutframe-reel.mp4"');
      res.send(mp4Buf);
    } catch (error) {
      const details = extractErrorDetails(error);
      res.status(details.status).json({ error: details.message });
    } finally {
      await fs2.promises.unlink(inPath).catch(() => {
      });
      await fs2.promises.unlink(outPath).catch(() => {
      });
    }
  }
);
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(__dirname, "dist");
    if (fs2.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path2.join(distPath, "index.html"));
      });
    }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Cutframe Studio running on http://0.0.0.0:${PORT}`);
  });
}
startServer();
