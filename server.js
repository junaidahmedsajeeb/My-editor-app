// server.ts
import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
var execFileAsync = promisify(execFile);
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = express();
var PORT = Number(process.env.PORT) || 3e3;
app.use(express.json({ limit: "15mb" }));
var hasGeminiKey = () => Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "YOUR_GEMINI_API_KEY");
var getAiClient = () => new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var getAudioAiClient = () => new GoogleGenAI({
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
var cachedFfmpegBin;
async function findEdgeTtsBinary() {
  if (cachedEdgeTtsBin !== void 0) return cachedEdgeTtsBin;
  const candidates = ["edge-tts", "/usr/local/bin/edge-tts", "/root/.local/bin/edge-tts"];
  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ["--version"], { timeout: 4e3 });
      cachedEdgeTtsBin = bin;
      return bin;
    } catch {
    }
  }
  cachedEdgeTtsBin = null;
  return null;
}
async function findFfmpegBinary() {
  if (cachedFfmpegBin !== void 0) return cachedFfmpegBin;
  const candidates = ["ffmpeg", "/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg"];
  for (const bin of candidates) {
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
    hasApiKey: hasGeminiKey(),
    hasEdgeTts: Boolean(edgeTtsBin),
    hasFfmpeg: Boolean(ffmpegBin),
    mode: edgeTtsBin ? "self_hosted_free_neural" : hasGeminiKey() ? "gemini" : "browser_preview"
  });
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
    if (!hasGeminiKey()) {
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
            tmpFile
          ],
          { timeout: 35e3 }
        );
        const mp3Buf = await fs.promises.readFile(tmpFile);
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
        await fs.promises.unlink(tmpFile).catch(() => {
        });
      }
    }
    if (!hasGeminiKey()) {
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
          outPath
        ],
        { timeout: 12e4 }
      );
      const mp4Buf = await fs.promises.readFile(outPath);
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Content-Disposition", 'attachment; filename="cutframe-reel.mp4"');
      res.send(mp4Buf);
    } catch (error) {
      const details = extractErrorDetails(error);
      res.status(details.status).json({ error: details.message });
    } finally {
      await fs.promises.unlink(inPath).catch(() => {
      });
      await fs.promises.unlink(outPath).catch(() => {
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
