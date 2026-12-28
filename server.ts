import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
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
let cachedEspeakBin: string | null | undefined;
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

async function findEspeakBinary(): Promise<string | null> {
  if (cachedEspeakBin !== undefined) return cachedEspeakBin;
  const candidates = ["espeak-ng", "espeak", "/usr/bin/espeak-ng", "/usr/bin/espeak"];
  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ["--version"], { timeout: 3000 });
      cachedEspeakBin = bin;
      return bin;
    } catch {
      // try next
    }
  }
  cachedEspeakBin = null;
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
      editingNotes: "Generated offline with built-in smart director (zero API keys required).",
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
    editingNotes: "Generated offline with built-in smart director (zero API keys required).",
  };
}

function extractErrorDetails(error: unknown): { status: number; message: string } {
  if (error instanceof Error) {
    return { status: 500, message: error.message.slice(0, 260) };
  }
  return { status: 500, message: "Unexpected server error." };
}

app.get("/api/health", async (_req, res) => {
  const [edgeTtsBin, espeakBin, ffmpegBin] = await Promise.all([
    findEdgeTtsBinary(),
    findEspeakBinary(),
    findFfmpegBinary(),
  ]);
  res.json({
    ok: true,
    offline: true,
    hasEdgeTts: Boolean(edgeTtsBin),
    hasEspeak: Boolean(espeakBin),
    hasFfmpeg: Boolean(ffmpegBin),
    mode: edgeTtsBin ? "offline_neural_tts" : espeakBin ? "offline_espeak_tts" : "browser_local",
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
    const isMissingBinary = /not installed on this host/i.test(details.message);
    res.status(isMissingBinary ? 503 : details.status).json({
      error: details.message,
      code: isMissingBinary ? "OFFLINE_TTS_MISSING" : undefined,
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
      language = "bn-BD",
    } = req.body ?? {};

    if (!productName || typeof productName !== "string" || !productName.trim()) {
      res.status(400).json({ error: "Please enter a product name or campaign topic." });
      return;
    }

    const plan = buildSmartLocalPlan({
      productName: productName.trim(),
      offerText: String(offerText || ""),
      platform: String(platform),
      vibe: String(vibe),
      clipCount: Number(clipCount),
      durationSeconds: Number(durationSeconds),
      language: String(language),
    });
    res.json({ plan, engine: "offline_local" });
  } catch (error) {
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
    const persona = VOICE_PERSONA_MAP[requestedVoice] ?? VOICE_PERSONA_MAP["bn-bd-nabanita-luxe"];
    const safeScript = polishBanglaProsody(script).slice(0, 1400);

    const rawRate = Number.isFinite(Number(ratePct)) ? Number(ratePct) : persona.rateOffset;
    const rawPitch = Number.isFinite(Number(pitchHz)) ? Number(pitchHz) : persona.pitchOffsetHz;
    const clampedRate = Math.max(-35, Math.min(45, Math.round(rawRate)));
    const clampedPitch = Math.max(-50, Math.min(50, Math.round(rawPitch)));
    const rateArg = `${clampedRate >= 0 ? "+" : ""}${clampedRate}%`;
    const pitchArg = `${clampedPitch >= 0 ? "+" : ""}${clampedPitch}Hz`;

    const edgeBin = await findEdgeTtsBinary();
    const espeakBin = await findEspeakBinary();

    if (!edgeBin && !espeakBin) {
      res.status(503).json({
        error:
          "Local voice engine (edge-tts / espeak-ng) is not installed on this host yet. Click 'Instant Browser Voice Preview' below or choose a Default Original Audio Preset.",
        code: "OFFLINE_TTS_MISSING",
      });
      return;
    }

    if (edgeBin) {
      const tmpFile = path.join(os.tmpdir(), `cutframe-vo-${Date.now()}-${Math.random().toString(36).slice(2)}.mp3`);
      try {
        await execFileAsync(
          edgeBin,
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
          engine: "offline_neural_tts",
          toneStyle,
        });
        return;
      } catch (edgeErr) {
        if (!espeakBin) throw edgeErr;
      } finally {
        await fs.promises.unlink(tmpFile).catch(() => {});
      }
    }

    if (espeakBin) {
      const tmpWav = path.join(os.tmpdir(), `cutframe-espeak-${Date.now()}-${Math.random().toString(36).slice(2)}.wav`);
      const isEnglish = String(language).startsWith("en") || persona.edgeVoice.startsWith("en-");
      const wpm = Math.max(105, Math.min(200, Math.round(145 * (1 + clampedRate / 100))));
      const pitchVal = Math.max(20, Math.min(85, Math.round(50 + clampedPitch * 0.4)));
      try {
        await execFileAsync(
          espeakBin,
          ["-v", isEnglish ? "en-us" : "bn", "-s", String(wpm), "-p", String(pitchVal), "-w", tmpWav, safeScript],
          { timeout: 25000 }
        );
        const wavBuf = await fs.promises.readFile(tmpWav);
        res.json({
          audioBase64: wavBuf.toString("base64"),
          mimeType: "audio/wav",
          voice: requestedVoice,
          edgeVoice: isEnglish ? "espeak-en" : "espeak-bn",
          engine: "offline_espeak_tts",
          toneStyle,
        });
        return;
      } finally {
        await fs.promises.unlink(tmpWav).catch(() => {});
      }
    }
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
