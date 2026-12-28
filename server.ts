import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import os from "os";
import { execFile } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "15mb" }));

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
const FREE_NEURAL_VOICES = new Set([
  "bn-BD-NabanitaNeural",
  "bn-BD-PradeepNeural",
  "bn-IN-TanishaaNeural",
  "bn-IN-BashkarNeural",
  "en-US-AriaNeural",
  "en-US-GuyNeural",
]);

let cachedEdgeTtsBin: string | null | undefined;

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
      voiceId: vibeKey.includes("street") || vibeKey.includes("bold") ? "bn-BD-PradeepNeural" : "bn-BD-NabanitaNeural",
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
  const edgeTtsBin = await findEdgeTtsBinary();
  res.json({
    ok: true,
    hasApiKey: hasGeminiKey(),
    hasEdgeTts: Boolean(edgeTtsBin),
    mode: edgeTtsBin ? "self_hosted_free_neural" : hasGeminiKey() ? "gemini" : "browser_preview",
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

    const safeScript = script.trim().slice(0, 1400);
    const requestedVoice = String(voice);

    // 1. Free Self-Hosted Neural Voice (edge-tts — Bangladeshi Bangla & English, ZERO API key!)
    if (FREE_NEURAL_VOICES.has(requestedVoice)) {
      const bin = await findEdgeTtsBinary();
      if (!bin) {
        res.status(503).json({
          error:
            "Free local voice engine (edge-tts) is not installed on this host yet. Click 'Browser Voice Preview' below to hear it right away, or run the one-command installer on your Ubuntu server.",
          code: "EDGE_TTS_MISSING",
        });
        return;
      }

      const clampedRate = Math.max(-35, Math.min(45, Math.round(Number(ratePct) || 0)));
      const clampedPitch = Math.max(-50, Math.min(50, Math.round(Number(pitchHz) || 0)));
      const rateArg = `${clampedRate >= 0 ? "+" : ""}${clampedRate}%`;
      const pitchArg = `${clampedPitch >= 0 ? "+" : ""}${clampedPitch}Hz`;

      const tmpFile = path.join(os.tmpdir(), `cutframe-vo-${Date.now()}-${Math.random().toString(36).slice(2)}.mp3`);
      try {
        await execFileAsync(
          bin,
          [
            "--voice",
            requestedVoice,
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
