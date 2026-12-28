import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import {
  analyzeReferenceVoices,
  generateStarVoice,
  getPronunciationDictionary,
  getStarVoiceHistory,
  getStarVoiceStatus,
  resolveStarVoiceFile,
  savePronunciationDictionary,
  type StarDeliveryMode,
  type StarOutputFormat,
} from "./server/starVoiceEngine.ts";

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "30mb" }));

const DATA_DIR = path.resolve(process.env.CUTFRAME_DATA_DIR || path.join(process.cwd(), "data"));
const PRESETS_FILE = path.join(DATA_DIR, "server_presets.json");
const PRESET_MEDIA_DIR = path.join(DATA_DIR, "preset_media");

const ALLOWED_MEDIA_MIME_EXT: Record<string, string> = {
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
  "video/webm": ".webm",
};

const EXT_TO_MIME: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".webm": "audio/webm",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
};

async function ensurePresetStorage(): Promise<void> {
  await fs.promises.mkdir(DATA_DIR, { recursive: true });
  await fs.promises.mkdir(PRESET_MEDIA_DIR, { recursive: true });
}

async function readServerPresets(): Promise<Array<Record<string, unknown>>> {
  try {
    await ensurePresetStorage();
    const raw = await fs.promises.readFile(PRESETS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeServerPresets(presets: Array<Record<string, unknown>>): Promise<void> {
  await ensurePresetStorage();
  const tmp = `${PRESETS_FILE}.${Date.now()}.tmp`;
  await fs.promises.writeFile(tmp, JSON.stringify(presets, null, 2), "utf8");
  await fs.promises.rename(tmp, PRESETS_FILE);
}

const hasGeminiKey = () =>
  Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "YOUR_GEMINI_API_KEY");

// Optional Gemini clients (only called when GEMINI_API_KEY is configured)
const getAiClient = () =>
  new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });

const getAudioAiClient = () =>
  new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: "v1beta",
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });

const GEMINI_VOICES = new Set(["Kore", "Zephyr", "Puck", "Charon", "Fenrir"]);
const VOICE_PERSONA_MAP: Record<string, { edgeVoice: string; rateOffset: number; pitchOffsetHz: number }> = {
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
  "en-US-GuyNeural": { edgeVoice: "en-US-GuyNeural", rateOffset: 0, pitchOffsetHz: 0 },
};

function polishBanglaProsody(text: string): string {
  // Insert natural breathing pauses around danda (।), bullets, and long clauses for smoother Dhaka delivery
  return text
    .replace(/।+/g, "। ")
    .replace(/[·•—–]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

let cachedEdgeTtsBin: string | null | undefined;
let cachedFfmpegBin: string | null | undefined;

async function findEdgeTtsBinary(): Promise<string | null> {
  if (cachedEdgeTtsBin !== undefined) return cachedEdgeTtsBin;
  const candidates = ["edge-tts", "/usr/local/bin/edge-tts", "/root/.local/bin/edge-tts"];
  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ["--version"], { timeout: 4000 });
      cachedEdgeTtsBin = bin;
      return bin;
    } catch {
      // try next
    }
  }
  cachedEdgeTtsBin = null;
  return null;
}

async function findFfmpegBinary(): Promise<string | null> {
  if (cachedFfmpegBin !== undefined) return cachedFfmpegBin;
  const candidates = ["ffmpeg", "/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg"];
  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ["-version"], { timeout: 3000 });
      cachedFfmpegBin = bin;
      return bin;
    } catch {
      // try next
    }
  }
  cachedFfmpegBin = null;
  return null;
}

function buildSmartLocalPlan(input: {
  productName: string;
  offerText: string;
  platform: string;
  vibe: string;
  clipCount: number;
  durationSeconds: number;
  language: string;
}) {
  const isBangla = input.language === "bn-BD" || /[\u0980-\u09FF]/.test(input.productName + input.offerText);
  const clipCount = Math.max(1, Math.min(8, Number(input.clipCount) || 4));
  const total = Math.max(8, Math.min(45, Number(input.durationSeconds) || 12));
  const perCue = Number((total / 4).toFixed(2));

  const vibeKey = input.vibe.toLowerCase();
  const filterPreset = vibeKey.includes("luxury")
    ? "golden_hour"
    : vibeKey.includes("street") || vibeKey.includes("bold")
      ? "noir_luxe"
      : vibeKey.includes("tech")
        ? "cool_editorial"
        : vibeKey.includes("energy") || vibeKey.includes("promo")
          ? "vibrant_pop"
          : "warm_film";

  const musicTrackId = vibeKey.includes("luxury")
    ? "luxury_groove"
    : vibeKey.includes("street") || vibeKey.includes("bold")
      ? "bass_drop"
      : vibeKey.includes("energy") || vibeKey.includes("promo")
        ? "upbeat_retail"
        : vibeKey.includes("tech")
          ? "minimal_pulse"
          : "ambient_atelier";

  const transPool = vibeKey.includes("energy") || vibeKey.includes("street")
    ? ["zoom_punch", "whip_pan", "glitch_flash", "film_burn"]
    : ["film_burn", "cross_dissolve", "zoom_punch", "morph_blur"];

  const transitions = Array.from({ length: clipCount }, (_, i) => transPool[i % transPool.length]);
  const cleanName = input.productName.trim();
  const cleanOffer = input.offerText.trim();

  if (isBangla) {
    const offerLine = cleanOffer || "আজই অর্ডার করুন · ফ্রি হোম ডেলিভারি";
    const cues = [
      { start: 0, end: perCue, text: `পরিচিত হোন ${cleanName}-এর সাথে।`, highlightWord: cleanName.split(" ")[0] },
      { start: perCue, end: perCue * 2, text: `আসল মান ও প্রিমিয়াম অভিজ্ঞতার নিশ্চয়তা।`, highlightWord: "প্রিমিয়াম" },
      { start: perCue * 2, end: perCue * 3, text: `আপনার প্রতিদিনের পছন্দ এখন আরও সহজ।`, highlightWord: "সহজ" },
      { start: perCue * 3, end: total, text: offerLine, highlightWord: offerLine.split(" ")[0] },
    ];
    return {
      coverHeadline: cleanName,
      coverSubhead: offerLine,
      voiceoverScript: `${cleanName} — এখন বাংলাদেশে। আসল মান ও প্রিমিয়াম অভিজ্ঞতার সেরা পছন্দ। আপনার প্রতিদিনের ব্যবহারে আনুন নতুন পরিবর্তন। ${offerLine}।`,
      voiceId: vibeKey.includes("street") || vibeKey.includes("bold") ? "bn-bd-pradeep-brand" : "bn-bd-nabanita-luxe",
      voiceToneStyle: "Warm, poised Bangladeshi Dhaka commercial voice",
      filterPreset,
      musicTrackId,
      transitions,
      subtitles: cues,
      editingNotes: "Generated with built-in smart director (no paid API key required).",
    };
  }

  const offerLine = cleanOffer || "Shop the limited launch today";
  const cues = [
    { start: 0, end: perCue, text: `Meet ${cleanName}. Built to stand out.`, highlightWord: cleanName.split(" ")[0] },
    { start: perCue, end: perCue * 2, text: `Crafted for everyday impact and clean results.`, highlightWord: "clean" },
    { start: perCue * 2, end: perCue * 3, text: `Loved by customers across ${input.platform}.`, highlightWord: "Loved" },
    { start: perCue * 3, end: total, text: offerLine, highlightWord: offerLine.split(" ")[0] },
  ];

  return {
    coverHeadline: cleanName,
    coverSubhead: offerLine,
    voiceoverScript: `Meet ${cleanName}. Crafted for everyday impact and unmistakable quality. Ready to upgrade your routine? ${offerLine}.`,
    voiceId: vibeKey.includes("street") || vibeKey.includes("bold") ? "en-US-GuyNeural" : "en-US-AriaNeural",
    voiceToneStyle: vibeKey.includes("luxury")
      ? "Soft, confident, poised luxury commercial narrator"
      : "Upbeat, energetic social e-commerce voice",
    filterPreset,
    musicTrackId,
    transitions,
    subtitles: cues,
    editingNotes: "Generated with built-in smart director (no paid API key required).",
  };
}

function extractErrorDetails(error: unknown): { status: number; message: string } {
  if (error instanceof Error) {
    return { status: 500, message: error.message.slice(0, 260) };
  }
  return { status: 500, message: "Unexpected server error." };
}

app.get("/api/health", async (_req, res) => {
  const [edgeTtsBin, ffmpegBin] = await Promise.all([findEdgeTtsBinary(), findFfmpegBinary()]);
  res.json({
    ok: true,
    hasApiKey: hasGeminiKey(),
    hasEdgeTts: Boolean(edgeTtsBin),
    hasFfmpeg: Boolean(ffmpegBin),
    mode: edgeTtsBin ? "self_hosted_free_neural" : hasGeminiKey() ? "gemini" : "browser_preview",
  });
});

// Server-side Audio & Video Preset persistence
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

    const savedItem: Record<string, unknown> = {
      ...preset,
      id,
      name,
      savedAt: typeof preset.savedAt === "string" ? preset.savedAt : new Date().toISOString(),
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
    if (!dataBase64 || dataBase64.length > 28_000_000) {
      res.status(400).json({ error: "Media file too large or empty (max ~20MB)." });
      return;
    }

    await ensurePresetStorage();
    const filename = `media-${Date.now()}-${Math.random().toString(36).slice(2, 10)}${ext}`;
    const targetPath = path.resolve(PRESET_MEDIA_DIR, filename);
    if (!targetPath.startsWith(PRESET_MEDIA_DIR + path.sep)) {
      res.status(400).json({ error: "Invalid destination path." });
      return;
    }

    const buf = Buffer.from(dataBase64, "base64");
    await fs.promises.writeFile(targetPath, buf);
    res.json({ ok: true, url: `/api/presets/media/${filename}` });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});

app.get("/api/presets/media/:filename", async (req, res) => {
  try {
    const filename = path.basename(String(req.params.filename || ""));
    if (!/^[a-zA-Z0-9._-]{4,100}$/.test(filename)) {
      res.status(400).json({ error: "Invalid filename." });
      return;
    }
    const resolved = path.resolve(PRESET_MEDIA_DIR, filename);
    if (!resolved.startsWith(PRESET_MEDIA_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: "Media asset not found." });
      return;
    }
    const ext = path.extname(filename).toLowerCase();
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

// STAR VOICE ENGINE (STAR_MASTER_VOICE_V1) API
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
      res.setHeader("Content-Disposition", `attachment; filename="${path.basename(file.resolved)}"`);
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
      bypassCache = false,
    } = req.body ?? {};

    const cleanTitle = typeof title === "string" ? title.trim() : "";
    const cleanScript = typeof script === "string" ? script.trim() : "";
    if (!cleanTitle && !cleanScript) {
      res.status(400).json({ error: "Please provide a video title or script." });
      return;
    }

    const allowedModes = new Set(["auto", "commercial", "storytelling", "informational", "announcement"]);
    const resolvedMode: StarDeliveryMode = allowedModes.has(String(delivery_mode))
      ? (String(delivery_mode) as StarDeliveryMode)
      : "auto";
    const resolvedFormat: StarOutputFormat = output_format === "wav" ? "wav" : "mp3";

    const record = await generateStarVoice({
      title: cleanTitle,
      script: cleanScript || undefined,
      language: String(language || "auto"),
      voice_profile: String(voice_profile || "STAR_MASTER_VOICE_V1"),
      delivery_mode: resolvedMode,
      output_format: resolvedFormat,
      bypassCache: Boolean(bypassCache),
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
      quality_report: record.quality_report,
    });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({
      error: details.message,
      generation_status: "failed",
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
      language = "bn-BD",
    } = req.body ?? {};

    if (!productName || typeof productName !== "string" || !productName.trim()) {
      res.status(400).json({ error: "Please enter a product name or campaign topic." });
      return;
    }

    // Free built-in smart director whenever no paid Gemini API key is set
    if (!hasGeminiKey()) {
      const plan = buildSmartLocalPlan({
        productName,
        offerText: String(offerText || ""),
        platform: String(platform),
        vibe: String(vibe),
        clipCount: Number(clipCount),
        durationSeconds: Number(durationSeconds),
        language: String(language),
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
      `Language: ${isBangla ? "Bangladeshi Bangla (বাংলাদেশী বাংলা, natural Dhaka marketing tone)" : "English"}`,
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
      `Provide 4 short, punchy subtitle cues covering 0 to ${safeDuration} seconds seamlessly.`,
    ]
      .filter(Boolean)
      .join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "You are a senior e-commerce video director for Bangladesh and global Reels/TikTok ads. Return crisp copy with zero hashtags or emojis.",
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
                  highlightWord: { type: "string" },
                },
                required: ["start", "end", "text"],
              },
            },
            editingNotes: { type: "string" },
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
            "editingNotes",
          ],
        },
      },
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
        language: String(language),
      });
      res.json({ plan, engine: "local_free" });
      return;
    }

    res.json({ plan: JSON.parse(rawJson), engine: "gemini" });
  } catch (error) {
    // Gracefully fall back to free local director if upstream key/quota fails
    const { productName, offerText = "", platform = "Instagram Reels", vibe = "Luxury Minimal", clipCount = 3, durationSeconds = 12, language = "bn-BD" } = req.body ?? {};
    if (productName) {
      const plan = buildSmartLocalPlan({
        productName: String(productName),
        offerText: String(offerText),
        platform: String(platform),
        vibe: String(vibe),
        clipCount: Number(clipCount),
        durationSeconds: Number(durationSeconds),
        language: String(language),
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
      pitchHz = 0,
    } = req.body ?? {};

    if (!script || typeof script !== "string" || !script.trim()) {
      res.status(400).json({ error: "Please enter a voice-over script first." });
      return;
    }

    const requestedVoice = String(voice);
    const persona = VOICE_PERSONA_MAP[requestedVoice];
    const safeScript = polishBanglaProsody(script).slice(0, 1400);

    // 1. Free Self-Hosted Neural Voice (edge-tts — Bangladeshi Bangla personas & English, ZERO API key!)
    if (persona) {
      const bin = await findEdgeTtsBinary();
      if (!bin) {
        res.status(503).json({
          error:
            "Free local voice engine (edge-tts) is not installed on this host yet. Click 'Instant Browser Voice Preview' below to hear it right away, or run the Ubuntu installer.",
          code: "EDGE_TTS_MISSING",
        });
        return;
      }

      const rawRate = Number.isFinite(Number(ratePct)) ? Number(ratePct) : persona.rateOffset;
      const rawPitch = Number.isFinite(Number(pitchHz)) ? Number(pitchHz) : persona.pitchOffsetHz;
      const clampedRate = Math.max(-35, Math.min(45, Math.round(rawRate)));
      const clampedPitch = Math.max(-50, Math.min(50, Math.round(rawPitch)));
      const rateArg = `${clampedRate >= 0 ? "+" : ""}${clampedRate}%`;
      const pitchArg = `${clampedPitch >= 0 ? "+" : ""}${clampedPitch}Hz`;

      const tmpFile = path.join(os.tmpdir(), `cutframe-vo-${Date.now()}-${Math.random().toString(36).slice(2)}.mp3`);
      try {
        await execFileAsync(
          bin,
          [
            "--voice",
            persona.edgeVoice,
            "--text",
            safeScript,
            `--rate=${rateArg}`,
            `--pitch=${pitchArg}`,
            "--write-media",
            tmpFile,
          ],
          { timeout: 35000 }
        );

        const mp3Buf = await fs.promises.readFile(tmpFile);
        res.json({
          audioBase64: mp3Buf.toString("base64"),
          mimeType: "audio/mpeg",
          voice: requestedVoice,
          edgeVoice: persona.edgeVoice,
          engine: "edge_tts_free",
          toneStyle,
        });
        return;
      } finally {
        await fs.promises.unlink(tmpFile).catch(() => {});
      }
    }

    // 2. Optional Gemini TTS (if user configures GEMINI_API_KEY)
    if (!hasGeminiKey()) {
      res.status(400).json({
        error:
          "That voice requires an optional Gemini API key. Select a Free voice (Nabanita বা প্রদীপ) to generate voice-overs with zero API cost.",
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
          annotations: [{ type: "speech_metadata", style: safeStyle }],
        },
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [{ language: safeLanguage, voice: safeVoice }],
      },
      store: false,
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
      toneStyle: safeStyle,
    });
  } catch (error) {
    const details = extractErrorDetails(error);
    res.status(details.status).json({ error: details.message });
  }
});

// Fast H.264 MP4 transcode for universal Reels / TikTok / iPhone / WhatsApp playback (uses server FFmpeg)
app.post(
  "/api/export/mp4",
  express.raw({ type: ["video/webm", "application/octet-stream"], limit: "160mb" }),
  async (req, res) => {
    const ffmpegBin = await findFfmpegBinary();
    if (!ffmpegBin) {
      res.status(503).json({ error: "FFmpeg is not available on this host." });
      return;
    }
    const bodyBuf = req.body as Buffer;
    if (!Buffer.isBuffer(bodyBuf) || bodyBuf.length < 100) {
      res.status(400).json({ error: "Invalid video payload." });
      return;
    }

    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const inPath = path.join(os.tmpdir(), `cutframe-in-${id}.webm`);
    const outPath = path.join(os.tmpdir(), `cutframe-out-${id}.mp4`);

    try {
      await fs.promises.writeFile(inPath, bodyBuf);
      await execFileAsync(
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
          outPath,
        ],
        { timeout: 120000 }
      );
      const mp4Buf = await fs.promises.readFile(outPath);
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Content-Disposition", 'attachment; filename="cutframe-reel.mp4"');
      res.send(mp4Buf);
    } catch (error) {
      const details = extractErrorDetails(error);
      res.status(details.status).json({ error: details.message });
    } finally {
      await fs.promises.unlink(inPath).catch(() => {});
      await fs.promises.unlink(outPath).catch(() => {});
    }
  }
);

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Cutframe Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
