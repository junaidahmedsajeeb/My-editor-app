import { useCallback, useEffect, useRef, useState } from "react";
import {
  Film,
  Sliders,
  ArrowLeftRight,
  AudioWaveform,
  Type,
  Palette,
  Play,
  Pause,
  SkipBack,
  Volume2,
  VolumeX,
  Upload,
  X,
  Sparkles,
  Server,
} from "lucide-react";
import type {
  ActivePanel,
  AdPresetBundle,
  AiEditPlan,
  AspectRatio,
  BassEqSettings,
  BrandKit,
  ClipItem,
  EditorState,
  ExtractedAudioPreset,
  FilterPresetId,
  FilterSettings,
  MusicTrackId,
  ServerSavedPreset,
  StarDeliveryMode,
  StarOutputFormat,
  StarPronunciationEntry,
  StarVoiceGenerationRecord,
  StarVoiceProfile,
  SubtitleCue,
  TransitionType,
} from "./types";
import {
  ASPECT_RATIO_DIMENSIONS,
  BANGLA_CATEGORY_TEMPLATES,
  BANGLA_SAMPLE_TEMPLATE,
  BASS_EQ_PRESETS,
  BEXORABD_ASSETS,
  BEXORABD_BRAND_KIT,
  BUILT_IN_TRACKS,
  DEFAULT_BRAND_KIT,
  DEFAULT_FILTER,
  EXTRACTED_AUDIO_PRESETS,
  FILTER_PRESETS,
  INITIAL_CLIPS,
  VOICE_MASTER_PRESETS,
} from "./data/presets";
import { drawFrame, getTotalDuration, type LoadedMedia, type RenderAssets } from "./engine/renderCanvas";
import { audioBufferToWavBlob, audioEngine } from "./engine/audioEngine";
import { analyzeVoiceSample, extractAudioEnvelope, trimVoiceAudioSilences } from "./engine/voiceAnalyzer";
import { autoCutProjectToAd, type AdAutocutPace, type AutocutInsights } from "./engine/smartAutocut";
import { formatTimecode } from "./utils/exportUtils";
import { LeftToolPanels } from "./components/LeftToolPanels";
import { Timeline } from "./components/Timeline";
import { AutoEditModal, ExportModal, ServerSetupModal } from "./components/Modals";

const BRAND_KITS_STORAGE_KEY = "cutframe_brand_kits_v1";
const CUSTOM_AD_PRESETS_STORAGE_KEY = "cutframe_custom_ad_presets_v1";

function loadSavedBrandKits(): BrandKit[] {
  try {
    const raw = localStorage.getItem(BRAND_KITS_STORAGE_KEY);
    if (!raw) return [BEXORABD_BRAND_KIT];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [BEXORABD_BRAND_KIT];
    const hasBexora = parsed.some((k: BrandKit) => k.id === BEXORABD_BRAND_KIT.id);
    return hasBexora ? parsed : [BEXORABD_BRAND_KIT, ...parsed];
  } catch {
    return [BEXORABD_BRAND_KIT];
  }
}

function loadCustomAdPresets(): AdPresetBundle[] {
  try {
    const raw = localStorage.getItem(CUSTOM_AD_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const TOOL_RAIL: Array<{ id: ActivePanel; label: string; icon: typeof Film }> = [
  { id: "media", label: "Media", icon: Film },
  { id: "audio", label: "Audio", icon: AudioWaveform },
  { id: "brand", label: "Title", icon: Palette },
  { id: "captions", label: "Subtitles", icon: Type },
  { id: "filters", label: "Filters", icon: Sliders },
  { id: "transitions", label: "Cuts", icon: ArrowLeftRight },
];

const DEFAULT_EXTRACTED_AUDIO = EXTRACTED_AUDIO_PRESETS[0];

const DEFAULT_EXTRACTED_SUBTITLES: SubtitleCue[] = DEFAULT_EXTRACTED_AUDIO.subtitles.map((cue, idx) => ({
  id: `default-sub-${idx + 1}`,
  start: Number((DEFAULT_BRAND_KIT.coverDuration + cue.start).toFixed(2)),
  end: Number((DEFAULT_BRAND_KIT.coverDuration + cue.end).toFixed(2)),
  text: cue.text,
  highlightWord: cue.highlightWord,
}));

export default function App() {
  const [state, setState] = useState<EditorState>({
    projectName: "BexoraBD Launch Reel",
    aspectRatio: "9:16",
    clips: INITIAL_CLIPS,
    filter: DEFAULT_FILTER,
    subtitles: DEFAULT_EXTRACTED_SUBTITLES,
    subtitleSettings: {
      enabled: true,
      style: "kinetic",
      fontSize: 48,
      yPosition: 0.78,
      textColor: "#FFFFFF",
      highlightColor: "#F99D1C",
      bgOpacity: 0.65,
    },
    voice: {
      voiceId: "bn-bd-nabanita-luxe",
      language: "bn-BD",
      engine: "free_local",
      toneStyle: DEFAULT_EXTRACTED_AUDIO.banglaName,
      script: DEFAULT_EXTRACTED_AUDIO.script,
      audioUrl: DEFAULT_EXTRACTED_AUDIO.audioUrl,
      audioBase64: null,
      sampleAudioUrl: null,
      sampleName: null,
      analysis: null,
      envelope: [],
      syncVideoToVoice: true,
      autotune: {
        enabled: false,
        gender: "female",
        scale: "commercial_pop",
        retuneStrength: 0,
        formantShift: 0,
      },
      masterPreset: "exact_original",
      exactPassthrough: true,
      extractedPresetId: DEFAULT_EXTRACTED_AUDIO.id,
      exciter: 0,
      studioReverb: 0,
      vocalDouble: 0,
      deNoise: 0,
      livePreview: true,
      volume: 1.0,
      pitchSemitones: 0,
      speed: 1.0,
      warmth: 0,
      presence: 0,
      startOffset: DEFAULT_BRAND_KIT.coverDuration,
      enabled: true,
    },
    music: {
      trackId: "none",
      customAudioUrl: null,
      customTrackName: null,
      bpm: 98,
      volume: 0.42,
      autoDuck: true,
      autoSyncBeats: false,
      enabled: false,
    },
    bassEq: {
      subBass: 6,
      punchBass: 4,
      midClarity: -1,
      trebleAir: 2,
      drive: 16,
      compressorEnabled: true,
      presetName: "Deep Sub Reel",
    },
    brandKit: DEFAULT_BRAND_KIT,
  });

  const [savedBrandKits, setSavedBrandKits] = useState<BrandKit[]>(() => loadSavedBrandKits());
  const [customAdPresets, setCustomAdPresets] = useState<AdPresetBundle[]>(() => loadCustomAdPresets());
  const [serverPresets, setServerPresets] = useState<ServerSavedPreset[]>([]);
  const [serverPresetBusy, setServerPresetBusy] = useState(false);
  const [starVoiceProfile, setStarVoiceProfile] = useState<StarVoiceProfile | null>(null);
  const [starVoiceHistory, setStarVoiceHistory] = useState<StarVoiceGenerationRecord[]>([]);
  const [starVoiceDictionary, setStarVoiceDictionary] = useState<StarPronunciationEntry[]>([]);
  const [starVoiceGenerating, setStarVoiceGenerating] = useState(false);
  const [starVoiceAnalyzingProfile, setStarVoiceAnalyzingProfile] = useState(false);
  const [starVoiceError, setStarVoiceError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>("audio");
  const [selectedClipId, setSelectedClipId] = useState<string | null>(INITIAL_CLIPS[0].id);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autoEditOpen, setAutoEditOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(
    typeof window !== "undefined" ? window.innerWidth < 1024 : false
  );
  const [voiceGenerating, setVoiceGenerating] = useState(false);
  const [voiceAnalyzing, setVoiceAnalyzing] = useState(false);
  const [voiceTrimming, setVoiceTrimming] = useState(false);
  const [isAuditioningVoice, setIsAuditioningVoice] = useState(false);
  const [autocutBusy, setAutocutBusy] = useState(false);
  const [autocutInsights, setAutocutInsights] = useState<AutocutInsights | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mediaRevision, setMediaRevision] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(state);
  const currentTimeRef = useRef(currentTime);
  const playStartPerfRef = useRef(0);
  const playStartOffsetRef = useRef(0);
  const quickUploadRef = useRef<HTMLInputElement | null>(null);
  const speechPreviewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const assetsRef = useRef<RenderAssets>({
    mediaMap: new Map<string, LoadedMedia>(),
    logoImage: null,
    coverImage: null,
  });

  stateRef.current = state;
  currentTimeRef.current = currentTime;

  useEffect(() => {
    return audioEngine.subscribeAuditionState(setIsAuditioningVoice);
  }, []);

  // Load initial audio envelope & saved server presets on startup
  useEffect(() => {
    let active = true;
    void extractAudioEnvelope(DEFAULT_EXTRACTED_AUDIO.audioUrl).then((envelope) => {
      if (!active || envelope.length === 0) return;
      setState((prev) =>
        prev.voice.extractedPresetId === DEFAULT_EXTRACTED_AUDIO.id && (prev.voice.envelope?.length ?? 0) === 0
          ? { ...prev, voice: { ...prev.voice, envelope } }
          : prev
      );
    });
    void fetch("/api/presets")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.presets)) {
          setServerPresets(data.presets);
        }
      })
      .catch(() => {
        // ignore startup offline fetch errors
      });
    void Promise.all([
      fetch("/api/voice/profile").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/voice/history").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/voice/dictionary").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([profRes, histRes, dictRes]) => {
      if (!active) return;
      if (profRes?.profile) setStarVoiceProfile(profRes.profile);
      if (Array.isArray(histRes?.history)) setStarVoiceHistory(histRes.history);
      if (Array.isArray(dictRes?.entries)) setStarVoiceDictionary(dictRes.entries);
    });
    return () => {
      active = false;
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  // Load images/videos into cache whenever clips, logo, or cover change
  useEffect(() => {
    let active = true;
    const assets = assetsRef.current;

    const loadImage = (url: string, onLoad: (img: HTMLImageElement) => void) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (active) {
          onLoad(img);
          setMediaRevision((n) => n + 1);
        }
      };
      img.src = url;
    };

    for (const clip of state.clips) {
      if (!assets.mediaMap.has(clip.src)) {
        if (clip.kind === "video") {
          const video = document.createElement("video");
          video.src = clip.src;
          video.muted = true;
          video.playsInline = true;
          video.preload = "auto";
          video.onloadeddata = () => {
            if (active) {
              assets.mediaMap.set(clip.src, video);
              setMediaRevision((n) => n + 1);
            }
          };
        } else {
          loadImage(clip.src, (img) => assets.mediaMap.set(clip.src, img));
        }
      }
      if (clip.productOverlaySrc && !assets.mediaMap.has(clip.productOverlaySrc)) {
        loadImage(clip.productOverlaySrc, (img) => assets.mediaMap.set(clip.productOverlaySrc!, img));
      }
    }

    if (state.brandKit.logoUrl) {
      loadImage(state.brandKit.logoUrl, (img) => {
        assets.logoImage = img;
      });
    } else {
      assets.logoImage = null;
    }

    if (state.brandKit.coverImageUrl) {
      loadImage(state.brandKit.coverImageUrl, (img) => {
        assets.coverImage = img;
      });
    } else {
      assets.coverImage = null;
    }

    return () => {
      active = false;
    };
  }, [state.clips, state.brandKit.logoUrl, state.brandKit.coverImageUrl]);

  // Live audio EQ updates during playback
  useEffect(() => {
    audioEngine.updateBassEq(state.bassEq);
  }, [state.bassEq]);

  useEffect(() => {
    audioEngine.updateMixVolumes(
      { ...state.music, enabled: state.music.enabled && !muted },
      { ...state.voice, enabled: state.voice.enabled && !muted },
      isPlaying && currentTime >= state.voice.startOffset
    );
  }, [state.music, state.voice, muted, isPlaying, currentTime]);

  // Track responsive viewport breakpoint for adaptive preview scale & mobile drawer
  useEffect(() => {
    const onResize = () => setIsCompactViewport(window.innerWidth < 1024);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Adaptive preview canvas dimensions (smooth on 2GB RAM / mobile while keeping full 720p/1080p/4K exports)
  const ratioSpec = ASPECT_RATIO_DIMENSIONS[state.aspectRatio];
  const previewScale = isCompactViewport
    ? state.aspectRatio === "16:9"
      ? 0.36
      : 0.34
    : state.aspectRatio === "16:9"
      ? 0.5
      : 0.48;
  const canvasW = Math.round(ratioSpec.w * previewScale);
  const canvasH = Math.round(ratioSpec.h * previewScale);

  // Sync HTML5 video clip playback time when scrubbing
  const syncVideoElements = useCallback((t: number, playing: boolean) => {
    const s = stateRef.current;
    const coverDur = s.brandKit.coverEnabled ? s.brandKit.coverDuration : 0;
    let cursor = coverDur;
    for (const clip of s.clips) {
      const media = assetsRef.current.mediaMap.get(clip.src);
      if (media instanceof HTMLVideoElement) {
        const inRange = t >= cursor && t < cursor + clip.duration;
        if (inRange) {
          const target = Math.max(0, (clip.trimStart || 0) + (t - cursor));
          if (Math.abs(media.currentTime - target) > 0.2) {
            media.currentTime = target;
          }
          if (playing && media.paused) void media.play().catch(() => {});
          if (!playing && !media.paused) media.pause();
        } else if (!media.paused) {
          media.pause();
        }
      }
      cursor += clip.duration;
    }
  }, []);

  // Draw current frame whenever paused state/time changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    syncVideoElements(currentTime, isPlaying);
    drawFrame(ctx, state, currentTime, canvasW, canvasH, assetsRef.current);
  }, [state, currentTime, isPlaying, canvasW, canvasH, mediaRevision, syncVideoElements]);

  // Playback RAF loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const total = getTotalDuration(stateRef.current);

    const tick = () => {
      const elapsed = playStartOffsetRef.current + (performance.now() - playStartPerfRef.current) / 1000;
      const clamped = elapsed >= total ? 0 : elapsed;

      if (elapsed >= total) {
        // Loop seamlessly
        playStartOffsetRef.current = 0;
        playStartPerfRef.current = performance.now();
        void audioEngine.startPlayback(
          0,
          total,
          { ...stateRef.current.music, enabled: stateRef.current.music.enabled && !muted },
          { ...stateRef.current.voice, enabled: stateRef.current.voice.enabled && !muted },
          stateRef.current.bassEq
        );
      }

      setCurrentTime(clamped);
      syncVideoElements(clamped, true);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        drawFrame(ctx, stateRef.current, clamped, canvasW, canvasH, assetsRef.current);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, canvasW, canvasH, muted, syncVideoElements]);

  const togglePlay = useCallback(async () => {
    if (isPlaying) {
      audioEngine.stop();
      setIsPlaying(false);
      return;
    }
    const total = getTotalDuration(stateRef.current);
    const startAt = currentTimeRef.current >= total - 0.1 ? 0 : currentTimeRef.current;
    playStartOffsetRef.current = startAt;
    playStartPerfRef.current = performance.now();
    setCurrentTime(startAt);
    setIsPlaying(true);
    await audioEngine.startPlayback(
      startAt,
      total,
      { ...stateRef.current.music, enabled: stateRef.current.music.enabled && !muted },
      { ...stateRef.current.voice, enabled: stateRef.current.voice.enabled && !muted },
      stateRef.current.bassEq
    );
  }, [isPlaying, muted]);

  const handleSeek = useCallback(
    async (time: number) => {
      const total = getTotalDuration(stateRef.current);
      const clamped = Math.max(0, Math.min(total, time));
      setCurrentTime(clamped);
      playStartOffsetRef.current = clamped;
      playStartPerfRef.current = performance.now();
      syncVideoElements(clamped, isPlaying);
      if (isPlaying) {
        await audioEngine.startPlayback(
          clamped,
          total,
          { ...stateRef.current.music, enabled: stateRef.current.music.enabled && !muted },
          { ...stateRef.current.voice, enabled: stateRef.current.voice.enabled && !muted },
          stateRef.current.bassEq
        );
      }
    },
    [isPlaying, muted, syncVideoElements]
  );

  // Spacebar shortcut for play/pause when not typing in inputs
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        void togglePlay();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay]);

  // Handlers
  const handleAddMediaFiles = (files: FileList) => {
    const added: ClipItem[] = [];
    Array.from(files).forEach((file, i) => {
      const url = URL.createObjectURL(file);
      const isVideo = file.type.startsWith("video/");
      added.push({
        id: `clip-${Date.now()}-${i}`,
        name: file.name.replace(/\.[^/.]+$/, ""),
        kind: isVideo ? "video" : "image",
        src: url,
        duration: isVideo ? 4.0 : 3.0,
        motion: isVideo ? "static" : "zoom-in",
        transitionOut: "zoom_punch",
        transitionDuration: 0.5,
      });
    });
    if (added.length > 0) {
      setState((prev) => ({ ...prev, clips: [...prev.clips, ...added] }));
      setSelectedClipId(added[0].id);
      showToast(`Added ${added.length} media clip${added.length > 1 ? "s" : ""}`);
    }
  };

  const handleUploadCover = (file: File) => {
    const url = URL.createObjectURL(file);
    setState((prev) => ({
      ...prev,
      brandKit: { ...prev.brandKit, coverImageUrl: url, coverEnabled: true },
    }));
    void handleSeek(0.1);
    showToast("Cover image updated");
  };

  const handleUploadLogo = (file: File) => {
    const url = URL.createObjectURL(file);
    setState((prev) => ({
      ...prev,
      brandKit: { ...prev.brandKit, logoUrl: url, logoEnabled: true },
    }));
    showToast("Brand logo uploaded");
  };

  const handleUploadCustomMusic = (file: File) => {
    const url = URL.createObjectURL(file);
    setState((prev) => ({
      ...prev,
      music: {
        ...prev.music,
        trackId: "custom",
        customAudioUrl: url,
        customTrackName: file.name.replace(/\.[^/.]+$/, ""),
        enabled: true,
      },
    }));
    showToast("Custom background music loaded");
  };

  const handleUploadCustomVoice = async (file: File) => {
    const url = URL.createObjectURL(file);
    setVoiceAnalyzing(true);
    setVoiceError(null);
    try {
      const { analysis, envelope } = await analyzeVoiceSample(url, stateRef.current.voice.language);
      setState((prev) => ({
        ...prev,
        voice: {
          ...prev.voice,
          audioUrl: url,
          audioBase64: null,
          sampleAudioUrl: url,
          sampleName: file.name,
          extractedPresetId: null,
          analysis,
          envelope,
          masterPreset: "exact_original",
          exactPassthrough: true,
          pitchSemitones: 0,
          speed: 1.0,
          warmth: 0,
          presence: 0,
          exciter: 0,
          studioReverb: 0,
          vocalDouble: 0,
          deNoise: 0,
          autotune: {
            enabled: false,
            gender: "auto",
            scale: "commercial_pop",
            retuneStrength: 0,
            formantShift: 0,
          },
          toneStyle: `Original Voice · ${file.name}`,
          syncVideoToVoice: true,
          enabled: true,
        },
      }));
      showToast(`Loaded exact voice "${file.name}" (${analysis.durationSeconds.toFixed(1)}s)`);
    } catch {
      const envelope = await extractAudioEnvelope(url);
      setState((prev) => ({
        ...prev,
        voice: {
          ...prev.voice,
          audioUrl: url,
          audioBase64: null,
          sampleAudioUrl: url,
          sampleName: file.name,
          extractedPresetId: null,
          envelope,
          masterPreset: "exact_original",
          exactPassthrough: true,
          pitchSemitones: 0,
          speed: 1.0,
          warmth: 0,
          presence: 0,
          exciter: 0,
          studioReverb: 0,
          vocalDouble: 0,
          deNoise: 0,
          autotune: {
            enabled: false,
            gender: "auto",
            scale: "commercial_pop",
            retuneStrength: 0,
            formantShift: 0,
          },
          toneStyle: `Original Voice · ${file.name}`,
          syncVideoToVoice: true,
          enabled: true,
        },
      }));
      showToast(`Loaded exact voice "${file.name}" — zero changes applied`);
    } finally {
      setVoiceAnalyzing(false);
    }
  };

  const handleAnalyzeVoiceSample = async (file: File, applyDirectRecording = true) => {
    // Always preserve the uploaded/recorded voice 100% unchanged — zero pitch, tone, EQ, or FX alterations.
    setVoiceAnalyzing(true);
    setVoiceError(null);
    try {
      const sampleUrl = URL.createObjectURL(file);
      const { analysis, envelope } = await analyzeVoiceSample(sampleUrl, stateRef.current.voice.language);
      setState((prev) => ({
        ...prev,
        voice: {
          ...prev.voice,
          sampleAudioUrl: sampleUrl,
          sampleName: file.name,
          analysis,
          envelope,
          extractedPresetId: null,
          masterPreset: "exact_original",
          exactPassthrough: true,
          pitchSemitones: 0,
          speed: 1.0,
          warmth: 0,
          presence: 0,
          exciter: 0,
          studioReverb: 0,
          vocalDouble: 0,
          deNoise: 0,
          autotune: {
            enabled: false,
            gender: "auto",
            scale: "commercial_pop",
            retuneStrength: 0,
            formantShift: 0,
          },
          toneStyle: `Original Voice · ${file.name}`,
          syncVideoToVoice: true,
          ...(applyDirectRecording ? { audioUrl: sampleUrl, audioBase64: null, enabled: true } : {}),
        },
      }));
      showToast(`Exact voice ready (${analysis.durationSeconds.toFixed(1)}s) — original tone preserved`);
    } catch {
      setVoiceError("Could not decode sample audio. Try an MP3, WAV, or M4A recording.");
    } finally {
      setVoiceAnalyzing(false);
    }
  };

  const handleSyncTranscriptToSubtitles = (scriptOverride?: string) => {
    const s = stateRef.current;
    const rawScript = (scriptOverride ?? s.voice.script).trim();
    if (!rawScript) {
      showToast("Enter your transcript text first");
      return;
    }

    // Split on sentence terminators (Bangla danda ।, ?, !, ., or newlines)
    const lines = rawScript
      .split(/\n+|(?<=[।.!?])\s+/)
      .map((line) => line.trim())
      .filter(Boolean);

    const chunks: string[] = [];
    for (const line of lines) {
      if (line.length <= 58) {
        chunks.push(line);
      } else {
        const words = line.split(/\s+/);
        let cur = "";
        for (const w of words) {
          if (cur && cur.length + 1 + w.length > 48) {
            chunks.push(cur);
            cur = w;
          } else {
            cur = cur ? `${cur} ${w}` : w;
          }
        }
        if (cur) chunks.push(cur);
      }
    }

    const coverDur = s.brandKit.coverEnabled ? s.brandKit.coverDuration : 0;
    const offset = Math.max(coverDur, s.voice.startOffset || 0);
    const speed = Math.max(0.5, s.voice.speed || 1);
    const rawDur =
      s.voice.analysis?.durationSeconds ||
      (s.voice.envelope && s.voice.envelope.length > 0 ? s.voice.envelope.length / 20 : 0) ||
      Math.max(4, s.clips.reduce((acc, c) => acc + c.duration, 0));
    const effectiveDur = rawDur / speed;
    const segs = s.voice.analysis?.speechSegments ?? [];

    const nextCues: SubtitleCue[] = chunks.map((text, idx) => {
      let start: number;
      let end: number;
      if (segs.length === chunks.length) {
        start = offset + segs[idx].start / speed;
        end = offset + segs[idx].end / speed;
      } else {
        const slice = effectiveDur / chunks.length;
        start = offset + idx * slice;
        end = offset + (idx + 1) * slice;
      }
      const words = text.split(/\s+/).filter((w) => w.length > 2);
      return {
        id: `tr-sub-${Date.now()}-${idx}`,
        start: Number(Math.max(0, start).toFixed(2)),
        end: Number(Math.max(start + 0.4, end).toFixed(2)),
        text,
        highlightWord: words[Math.min(1, words.length - 1)] || undefined,
      };
    });

    setState((prev) => ({
      ...prev,
      voice: {
        ...prev.voice,
        script: rawScript,
      },
      subtitleSettings: {
        ...prev.subtitleSettings,
        enabled: true,
      },
      subtitles: nextCues,
    }));
    showToast(`Synced ${nextCues.length} subtitle lines to your exact voice`);
  };

  const handleLoadCategoryPreset = (categoryId: string) => {
    const tpl = BANGLA_CATEGORY_TEMPLATES.find((t) => t.id === categoryId);
    if (!tpl) return;
    const coverDur = state.brandKit.coverEnabled ? state.brandKit.coverDuration : 0;
    setState((prev) => ({
      ...prev,
      projectName: tpl.label,
      brandKit: {
        ...prev.brandKit,
        font: tpl.font,
        coverHeadline: tpl.coverHeadline,
        coverSubhead: tpl.coverSubhead,
      },
      clips: prev.clips.map((c) => ({
        ...c,
        liveMode: tpl.liveMode,
        voiceReactive: true,
      })),
      voice: {
        ...prev.voice,
        voiceId: tpl.voiceId,
        language: "bn-BD",
        engine: "free_local",
        script: tpl.script,
        syncVideoToVoice: true,
      },
      subtitles: tpl.subtitles.map((cue, idx) => ({
        id: `cat-sub-${Date.now()}-${idx}`,
        start: Number(Math.max(0, coverDur + (cue.start - 1.4)).toFixed(2)),
        end: Number(Math.max(0.5, coverDur + (cue.end - 1.4)).toFixed(2)),
        text: cue.text,
        highlightWord: cue.highlightWord,
      })),
    }));
    showToast(`Applied Live Scene: ${tpl.label}`);
  };

  const handleLoadBanglaTemplate = () => {
    const coverDur = state.brandKit.coverEnabled ? state.brandKit.coverDuration : 0;
    setState((prev) => ({
      ...prev,
      projectName: "গ্লো সিরাম লঞ্চ রিল",
      brandKit: {
        ...prev.brandKit,
        font: "Hind Siliguri",
        coverHeadline: BANGLA_SAMPLE_TEMPLATE.coverHeadline,
        coverSubhead: BANGLA_SAMPLE_TEMPLATE.coverSubhead,
      },
      voice: {
        ...prev.voice,
        voiceId: BANGLA_SAMPLE_TEMPLATE.voiceId,
        language: "bn-BD",
        engine: "free_local",
        toneStyle: "Warm, poised Bangladeshi Dhaka luxury skincare commercial voice",
        script: BANGLA_SAMPLE_TEMPLATE.script,
        audioUrl: null,
        audioBase64: null,
        extractedPresetId: null,
        exactPassthrough: false,
      },
      subtitles: BANGLA_SAMPLE_TEMPLATE.subtitles.map((cue, idx) => ({
        id: `bn-sub-${Date.now()}-${idx}`,
        start: Number(Math.max(0, coverDur + (cue.start - 1.4)).toFixed(2)),
        end: Number(Math.max(0.5, coverDur + (cue.end - 1.4)).toFixed(2)),
        text: cue.text,
        highlightWord: cue.highlightWord,
      })),
    }));
    showToast("Loaded Bangladeshi Bangla preset (বাংলা)");
  };

  const handleApplyExtractedAudio = async (preset: ExtractedAudioPreset) => {
    const coverDur = stateRef.current.brandKit.coverEnabled ? stateRef.current.brandKit.coverDuration : 0;
    const isEnglish = preset.id === "extracted-voice-2";
    const nextVoice: EditorState["voice"] = {
      ...stateRef.current.voice,
      language: isEnglish ? "en-US" : "bn-BD",
      engine: "free_local",
      toneStyle: preset.banglaName,
      script: preset.script,
      audioUrl: preset.audioUrl,
      audioBase64: null,
      extractedPresetId: preset.id,
      masterPreset: "exact_original",
      exactPassthrough: true,
      warmth: 0,
      presence: 0,
      exciter: 0,
      studioReverb: 0,
      vocalDouble: 0,
      deNoise: 0,
      pitchSemitones: 0,
      speed: 1.0,
      autotune: {
        enabled: false,
        gender: preset.gender === "Male" ? "male" : "female",
        scale: "commercial_pop",
        retuneStrength: 0,
        formantShift: 0,
      },
      startOffset: coverDur,
      syncVideoToVoice: true,
      enabled: true,
    };

    setState((prev) => ({
      ...prev,
      voice: nextVoice,
      music: {
        ...prev.music,
        trackId: "none",
        enabled: false,
      },
      subtitles: preset.subtitles.map((cue, idx) => ({
        id: `ext-sub-${Date.now()}-${idx}`,
        start: Number(Math.max(0, coverDur + cue.start).toFixed(2)),
        end: Number(Math.max(0.5, coverDur + cue.end).toFixed(2)),
        text: cue.text,
        highlightWord: cue.highlightWord,
      })),
    }));

    showToast(`Exact audio loaded: ${preset.name}`);
    if (nextVoice.livePreview !== false && !isPlaying && !muted) {
      void audioEngine.startRealtimeVoiceAudition(nextVoice, 6000);
    }

    const envelope = await extractAudioEnvelope(preset.audioUrl);
    if (envelope.length > 0) {
      setState((prev) =>
        prev.voice.extractedPresetId === preset.id
          ? { ...prev, voice: { ...prev.voice, envelope } }
          : prev
      );
    }
  };

  const handleUpdateVoice = (patch: Partial<EditorState["voice"]>) => {
    const prevVoice = stateRef.current.voice;
    const nextVoiceId = patch.voiceId ?? prevVoice.voiceId;
    const nextEngine: EditorState["voice"]["engine"] = "free_local";
    const nextLanguage = patch.language ?? (patch.voiceId ? (nextVoiceId.startsWith("bn-") ? "bn-BD" : "en-US") : prevVoice.language);
    const nextVoice: EditorState["voice"] = {
      ...prevVoice,
      ...patch,
      engine: nextEngine,
      language: nextLanguage,
    };

    setState((prev) => ({
      ...prev,
      voice: {
        ...prev.voice,
        ...patch,
        engine: nextEngine,
        language: nextLanguage,
      },
    }));

    const isAcousticChange =
      "pitchSemitones" in patch ||
      "speed" in patch ||
      "warmth" in patch ||
      "presence" in patch ||
      "volume" in patch ||
      "exciter" in patch ||
      "studioReverb" in patch ||
      "vocalDouble" in patch ||
      "deNoise" in patch ||
      "autotune" in patch ||
      "masterPreset" in patch ||
      "exactPassthrough" in patch ||
      "toneStyle" in patch ||
      "voiceId" in patch;

    if (nextVoice.livePreview !== false && isAcousticChange && !isPlaying && !muted) {
      if (nextVoice.audioUrl && nextVoice.enabled) {
        // Real-time looped DSP & autotune preview while tweaking any parameter
        void audioEngine.startRealtimeVoiceAudition(nextVoice, 4200);
      } else if (
        ("voiceId" in patch || "toneStyle" in patch || "pitchSemitones" in patch || "speed" in patch) &&
        typeof window !== "undefined" &&
        "speechSynthesis" in window &&
        nextVoice.script.trim()
      ) {
        if (speechPreviewTimerRef.current) clearTimeout(speechPreviewTimerRef.current);
        speechPreviewTimerRef.current = setTimeout(() => {
          window.speechSynthesis.cancel();
          const firstSentence = nextVoice.script.split(/[।.!?]/)[0]?.trim() || nextVoice.script.slice(0, 75);
          const utter = new SpeechSynthesisUtterance(firstSentence);
          utter.lang = nextVoice.voiceId.startsWith("bn-") ? "bn-BD" : "en-US";
          utter.rate = Math.max(0.6, Math.min(1.5, nextVoice.speed));
          utter.pitch = Math.max(0.5, Math.min(2, 1 + nextVoice.pitchSemitones / 12));
          const voices = window.speechSynthesis.getVoices();
          const match =
            voices.find((v) => v.lang.toLowerCase().includes("bn-bd")) ||
            voices.find((v) => v.lang.toLowerCase().includes("bn")) ||
            voices.find((v) => v.lang.toLowerCase().includes("en"));
          if (match) utter.voice = match;
          window.speechSynthesis.speak(utter);
        }, 160);
      }
    }
  };

  const handleToggleVoiceAudition = () => {
    if (isAuditioningVoice) {
      audioEngine.stopVoiceOnly();
      return;
    }
    const v = stateRef.current.voice;
    if (v.audioUrl) {
      void audioEngine.startRealtimeVoiceAudition(v);
    } else if (typeof window !== "undefined" && "speechSynthesis" in window && v.script.trim()) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(v.script);
      utter.lang = v.voiceId.startsWith("bn-") ? "bn-BD" : "en-US";
      utter.rate = Math.max(0.6, Math.min(1.5, v.speed));
      utter.pitch = Math.max(0.5, Math.min(2, 1 + v.pitchSemitones / 12));
      window.speechSynthesis.speak(utter);
    }
  };

  const handleTrimVoiceSilences = async () => {
    const v = stateRef.current.voice;
    if (!v.audioUrl) return;
    setVoiceTrimming(true);
    try {
      const { url, envelope, savedSec } = await trimVoiceAudioSilences(v.audioUrl, audioBufferToWavBlob);
      setState((prev) => ({
        ...prev,
        voice: {
          ...prev.voice,
          audioUrl: url,
          audioBase64: null,
          envelope,
          syncVideoToVoice: true,
        },
      }));
      showToast(
        savedSec > 0.1
          ? `Trimmed ${savedSec}s dead silence & normalized loudness`
          : "Voice track loudness normalized cleanly"
      );
      if (stateRef.current.voice.livePreview !== false && !isPlaying) {
        void audioEngine.startRealtimeVoiceAudition({ ...stateRef.current.voice, audioUrl: url }, 4200);
      }
    } catch {
      showToast("Could not trim voice track.");
    } finally {
      setVoiceTrimming(false);
    }
  };

  const synthesizeVoiceover = async (overrideScript?: string, overrideVoiceId?: string, overrideTone?: string) => {
    setVoiceGenerating(true);
    setVoiceError(null);
    try {
      const v = stateRef.current.voice;
      const resolvedVoice = overrideVoiceId ?? v.voiceId;
      const resolvedLanguage = resolvedVoice.startsWith("bn-") ? "bn-BD" : v.language;
      const ratePct = Math.round((v.speed - 1) * 100);
      const pitchHz = Math.round(v.pitchSemitones * 4);

      const res = await fetch("/api/ai/voiceover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: overrideScript ?? v.script,
          voice: resolvedVoice,
          toneStyle: overrideTone ?? v.toneStyle,
          language: resolvedLanguage,
          ratePct,
          pitchHz,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Voice generation failed.");
      }
      const dataUrl = `data:${data.mimeType || "audio/mpeg"};base64,${data.audioBase64}`;
      const envelope = await extractAudioEnvelope(dataUrl);
      setState((prev) => ({
        ...prev,
        voice: {
          ...prev.voice,
          audioUrl: dataUrl,
          audioBase64: data.audioBase64,
          envelope,
          syncVideoToVoice: true,
          enabled: true,
        },
      }));
      showToast(`Generated & synced ${data.voice}`);
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : "Could not synthesize voice-over.");
    } finally {
      setVoiceGenerating(false);
    }
  };

  const handleApplyAiPlan = async (plan: AiEditPlan, generateVoiceNow: boolean) => {
    const filterPreset = FILTER_PRESETS.find((f) => f.id === plan.filterPreset) ?? FILTER_PRESETS[2];
    const musicTrack = BUILT_IN_TRACKS.find((t) => t.id === plan.musicTrackId) ?? BUILT_IN_TRACKS[1];
    const coverDur = state.brandKit.coverEnabled ? state.brandKit.coverDuration : 0;
    const isBanglaPlan = plan.voiceId.startsWith("bn-");
    const banglaFonts = new Set(["Hind Siliguri", "Anek Bangla", "Noto Sans Bengali", "Tiro Bangla"]);

    setState((prev) => ({
      ...prev,
      brandKit: {
        ...prev.brandKit,
        font: isBanglaPlan && !banglaFonts.has(prev.brandKit.font) ? "Hind Siliguri" : prev.brandKit.font,
        coverHeadline: plan.coverHeadline || prev.brandKit.coverHeadline,
        coverSubhead: plan.coverSubhead || prev.brandKit.coverSubhead,
      },
      filter: {
        ...prev.filter,
        preset: filterPreset.id,
        ...filterPreset.settings,
        intensity: 0.9,
      },
      music: {
        ...prev.music,
        trackId: musicTrack.id,
        bpm: musicTrack.bpm,
        enabled: true,
      },
      clips: prev.clips.map((c, idx) => ({
        ...c,
        transitionOut: (plan.transitions[idx] as TransitionType) || c.transitionOut,
      })),
      voice: {
        ...prev.voice,
        script: plan.voiceoverScript || prev.voice.script,
        voiceId: plan.voiceId || prev.voice.voiceId,
        engine: "free_local",
        language: isBanglaPlan ? "bn-BD" : "en-US",
        toneStyle: plan.voiceToneStyle || prev.voice.toneStyle,
      },
      subtitles: plan.subtitles.map((cue, idx) => ({
        id: `ai-sub-${Date.now()}-${idx}`,
        start: Number((coverDur + cue.start).toFixed(2)),
        end: Number((coverDur + cue.end).toFixed(2)),
        text: cue.text,
        highlightWord: cue.highlightWord,
      })),
    }));

    showToast("Edit plan applied to timeline");
    if (generateVoiceNow && plan.voiceoverScript) {
      setActivePanel("audio");
      await synthesizeVoiceover(plan.voiceoverScript, plan.voiceId, plan.voiceToneStyle);
    }
  };

  const handleAutoSyncBeats = () => {
    const beatSec = 60 / Math.max(60, state.music.bpm);
    const barHalf = beatSec * 4; // 4 beats per clip cut
    const snappedDur = Number(Math.max(1.5, Math.min(5.0, barHalf)).toFixed(2));
    const snappedTrans = Number(Math.max(0.28, Math.min(0.75, beatSec * 0.9)).toFixed(2));
    setState((prev) => ({
      ...prev,
      music: { ...prev.music, autoSyncBeats: true },
      clips: prev.clips.map((c) => ({
        ...c,
        duration: snappedDur,
        transitionDuration: snappedTrans,
      })),
    }));
    showToast(`Cuts synced to ${state.music.bpm} BPM (${snappedDur}s per clip)`);
  };

  const handleSmartAdAutoCut = async (pace: AdAutocutPace = "balanced_ad") => {
    setAutocutBusy(true);
    try {
      const { nextState, summary, insights } = await autoCutProjectToAd(stateRef.current, pace);
      setState(nextState);
      setAutocutInsights(insights);
      if (nextState.clips[0]) {
        setSelectedClipId(nextState.clips[0].id);
      }
      void handleSeek(0);
      showToast(summary);
    } catch {
      showToast("Could not analyze clips for auto-cut.");
    } finally {
      setAutocutBusy(false);
    }
  };

  const handleApplyBexoraTheme = (coverVariant: "hero" | "emblem" = "hero") => {
    const coverImg =
      coverVariant === "emblem" ? BEXORABD_ASSETS.coverEmblem : BEXORABD_ASSETS.coverHero;
    const studioCrisp = FILTER_PRESETS.find((f) => f.id === "studio_crisp") ?? FILTER_PRESETS[1];
    setState((prev) => ({
      ...prev,
      projectName: "BexoraBD Launch Reel",
      brandKit: {
        ...BEXORABD_BRAND_KIT,
        coverImageUrl: coverImg,
        savedFilters: prev.brandKit.savedFilters,
      },
      filter: {
        preset: studioCrisp.id,
        intensity: 0.9,
        ...studioCrisp.settings,
      },
      subtitleSettings: {
        ...prev.subtitleSettings,
        highlightColor: "#F99D1C",
        style: "kinetic",
        enabled: true,
      },
    }));
    void handleSeek(0.1);
    showToast(
      coverVariant === "emblem"
        ? "Applied BexoraBD Emblem Smart Theme"
        : "Applied BexoraBD Default Smart Theme"
    );
  };

  const handleApplyAdPreset = (preset: AdPresetBundle) => {
    const filterPreset = FILTER_PRESETS.find((f) => f.id === preset.filterPreset) ?? FILTER_PRESETS[2];
    const musicMeta = BUILT_IN_TRACKS.find((t) => t.id === preset.musicTrackId) ?? BUILT_IN_TRACKS[1];
    const bassMeta = BASS_EQ_PRESETS.find((b) => b.name === preset.bassPresetName) ?? BASS_EQ_PRESETS[1];
    const masterMeta = VOICE_MASTER_PRESETS.find((m) => m.id === preset.voiceMasterPreset) ?? VOICE_MASTER_PRESETS[0];
    const coverDur = preset.brandKit.coverEnabled ? preset.brandKit.coverDuration : 0;
    const isBanglaVoice = preset.voiceId.startsWith("bn-");

    setState((prev) => ({
      ...prev,
      projectName: preset.name,
      aspectRatio: preset.aspectRatio ?? prev.aspectRatio,
      brandKit: {
        ...preset.brandKit,
        savedFilters: prev.brandKit.savedFilters,
      },
      filter: {
        preset: filterPreset.id,
        intensity: 0.92,
        ...filterPreset.settings,
      },
      music: {
        ...prev.music,
        trackId: musicMeta.id,
        bpm: musicMeta.bpm,
        enabled: true,
        autoDuck: true,
      },
      bassEq: {
        ...bassMeta.values,
        presetName: bassMeta.name,
      },
      subtitleSettings: {
        ...prev.subtitleSettings,
        enabled: true,
        style: preset.subtitleStyle,
        highlightColor: preset.brandKit.primaryColor,
      },
      clips: prev.clips.map((c) => ({
        ...c,
        liveMode: preset.liveMode,
        voiceReactive: true,
      })),
      voice: {
        ...prev.voice,
        voiceId: preset.voiceId,
        language: isBanglaVoice ? "bn-BD" : "en-US",
        engine: "free_local",
        toneStyle: preset.voiceToneStyle,
        masterPreset: preset.voiceMasterPreset,
        exactPassthrough: preset.voiceMasterPreset === "exact_original",
        extractedPresetId: null,
        warmth: masterMeta.warmth,
        presence: masterMeta.presence,
        exciter: masterMeta.exciter,
        studioReverb: masterMeta.studioReverb,
        vocalDouble: masterMeta.vocalDouble,
        deNoise: masterMeta.deNoise,
        autotune: { ...preset.autotune },
        script: preset.script,
        audioUrl: null,
        audioBase64: null,
        startOffset: Math.max(1.2, coverDur),
        syncVideoToVoice: true,
        enabled: true,
      },
      subtitles: preset.subtitles.map((cue, idx) => ({
        id: `ad-sub-${Date.now()}-${idx}`,
        start: Number(Math.max(0, cue.start).toFixed(2)),
        end: Number(Math.max(cue.start + 0.5, cue.end).toFixed(2)),
        text: cue.text,
        highlightWord: cue.highlightWord,
      })),
    }));
    void handleSeek(0.1);
    showToast(`Applied Ad Preset: ${preset.name}`);
  };

  const handleSaveCustomAdPreset = (name: string) => {
    const s = stateRef.current;
    const bundle: AdPresetBundle = {
      id: `custom-ad-${Date.now()}`,
      name,
      category: "Custom Ad",
      tagline: `${s.brandKit.name} · ${s.aspectRatio} · ${s.filter.preset.replace(/_/g, " ")}`,
      aspectRatio: s.aspectRatio,
      brandKit: { ...s.brandKit },
      filterPreset: s.filter.preset,
      musicTrackId: s.music.trackId,
      bassPresetName: s.bassEq.presetName,
      subtitleStyle: s.subtitleSettings.style,
      liveMode: s.clips[0]?.liveMode ?? "woman_model",
      voiceId: s.voice.voiceId,
      voiceToneStyle: s.voice.toneStyle,
      voiceMasterPreset: s.voice.masterPreset ?? "studio_broadcast",
      autotune: s.voice.autotune ?? {
        enabled: true,
        gender: "auto",
        scale: "commercial_pop",
        retuneStrength: 58,
        formantShift: 0,
      },
      script: s.voice.script,
      subtitles: s.subtitles.map((c) => ({
        start: c.start,
        end: c.end,
        text: c.text,
        highlightWord: c.highlightWord,
      })),
    };
    const next = [bundle, ...customAdPresets].slice(0, 10);
    setCustomAdPresets(next);
    try {
      localStorage.setItem(CUSTOM_AD_PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
    showToast(`Saved Ad Preset "${name}"`);
  };

  const handleDeleteCustomAdPreset = (id: string) => {
    const next = customAdPresets.filter((p) => p.id !== id);
    setCustomAdPresets(next);
    try {
      localStorage.setItem(CUSTOM_AD_PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSaveBrandKit = () => {
    const kitToSave: BrandKit = {
      ...state.brandKit,
      id: `kit-${Date.now()}`,
    };
    const next = [kitToSave, ...savedBrandKits.filter((k) => k.name !== kitToSave.name)].slice(0, 8);
    setSavedBrandKits(next);
    try {
      localStorage.setItem(BRAND_KITS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota error
    }
    showToast(`Saved Brand Kit "${kitToSave.name}"`);
  };

  const handleDeleteBrandKit = (id: string) => {
    const next = savedBrandKits.filter((k) => k.id !== id);
    setSavedBrandKits(next);
    try {
      localStorage.setItem(BRAND_KITS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistMediaUrlToServer = async (url: string | null | undefined): Promise<string | null> => {
    if (!url) return null;
    if (
      url.startsWith("/assets/") ||
      url.startsWith("/api/presets/media/") ||
      url.startsWith("/api/voice/files/") ||
      url.startsWith("http://") ||
      url.startsWith("https://")
    ) {
      return url;
    }
    if (url.startsWith("data:") && url.length < 180_000) {
      return url;
    }
    try {
      const resp = await fetch(url);
      const blob = await resp.blob();
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || "");
          const idx = result.indexOf(",");
          resolve(idx >= 0 ? result.slice(idx + 1) : result);
        };
        reader.onerror = () => reject(new Error("Failed reading media blob"));
        reader.readAsDataURL(blob);
      });
      const mimeType = (blob.type || "audio/mpeg").split(";")[0].trim();
      const uploadRes = await fetch("/api/presets/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mimeType, dataBase64: base64Data }),
      });
      const uploaded = await uploadRes.json();
      if (uploadRes.ok && typeof uploaded?.url === "string") {
        return uploaded.url;
      }
    } catch {
      // fall back to original URL if server upload fails
    }
    return url;
  };

  const handleSavePresetToServer = async (name: string) => {
    setServerPresetBusy(true);
    try {
      const s = stateRef.current;
      const [
        persistedVoiceUrl,
        persistedSampleUrl,
        persistedMusicUrl,
        persistedLogoUrl,
        persistedCoverUrl,
        persistedClips,
      ] = await Promise.all([
        persistMediaUrlToServer(s.voice.audioUrl),
        persistMediaUrlToServer(s.voice.sampleAudioUrl),
        persistMediaUrlToServer(s.music.customAudioUrl),
        persistMediaUrlToServer(s.brandKit.logoUrl),
        persistMediaUrlToServer(s.brandKit.coverImageUrl),
        Promise.all(
          s.clips.map(async (c) => ({
            ...c,
            src: (await persistMediaUrlToServer(c.src)) ?? c.src,
            productOverlaySrc: c.productOverlaySrc
              ? (await persistMediaUrlToServer(c.productOverlaySrc)) ?? c.productOverlaySrc
              : undefined,
          }))
        ),
      ]);

      const persistedState: EditorState = {
        ...s,
        clips: persistedClips,
        voice: {
          ...s.voice,
          audioUrl: persistedVoiceUrl,
          audioBase64: null,
          sampleAudioUrl: persistedSampleUrl,
        },
        music: {
          ...s.music,
          customAudioUrl: persistedMusicUrl,
        },
        brandKit: {
          ...s.brandKit,
          logoUrl: persistedLogoUrl,
          coverImageUrl: persistedCoverUrl,
        },
      };

      const preset: ServerSavedPreset = {
        id: `srv-preset-${Date.now()}`,
        name: name.trim().slice(0, 100) || `${s.projectName} Preset`,
        savedAt: new Date().toISOString(),
        summary: `${s.aspectRatio} · ${s.voice.speed.toFixed(2)}× · ${s.clips.length} clips · ${
          s.voice.exactPassthrough || s.voice.masterPreset === "exact_original"
            ? "Exact Audio"
            : s.voice.masterPreset || "Custom FX"
        }`,
        state: persistedState,
      };

      const res = await fetch("/api/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to save preset on server.");
      }
      if (Array.isArray(data.presets)) {
        setServerPresets(data.presets);
      }
      showToast(`Saved "${preset.name}" to server`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save preset to server.");
    } finally {
      setServerPresetBusy(false);
    }
  };

  const handleLoadServerPreset = (preset: ServerSavedPreset) => {
    audioEngine.stop();
    setIsPlaying(false);
    setState(preset.state);
    if (preset.state.clips[0]) {
      setSelectedClipId(preset.state.clips[0].id);
    }
    void handleSeek(0);
    if (preset.state.voice.audioUrl && (preset.state.voice.envelope?.length ?? 0) === 0) {
      void extractAudioEnvelope(preset.state.voice.audioUrl).then((envelope) => {
        if (envelope.length > 0) {
          setState((prev) => ({ ...prev, voice: { ...prev.voice, envelope } }));
        }
      });
    }
    showToast(`Loaded server preset: ${preset.name}`);
  };

  const handleDeleteServerPreset = async (id: string) => {
    setServerPresetBusy(true);
    try {
      const res = await fetch(`/api/presets/${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.presets)) {
        setServerPresets(data.presets);
        showToast("Removed server preset");
      }
    } catch {
      showToast("Failed deleting server preset");
    } finally {
      setServerPresetBusy(false);
    }
  };

  const handleApplyStarVoiceRecord = useCallback(
    async (record: StarVoiceGenerationRecord) => {
      if (!record.audio_url) return;
      const coverDur = stateRef.current.brandKit.coverEnabled ? stateRef.current.brandKit.coverDuration : 0;
      const isEnglish = record.detected_language === "en-US";
      const nextVoice: EditorState["voice"] = {
        ...stateRef.current.voice,
        voiceId: "bn-bd-nabanita-luxe",
        language: isEnglish ? "en-US" : "bn-BD",
        engine: "free_local",
        toneStyle: `${record.voice_profile} · ${record.detected_delivery_mode}`,
        script: record.script || record.title,
        audioUrl: record.audio_url,
        audioBase64: null,
        extractedPresetId: null,
        masterPreset: "exact_original",
        exactPassthrough: true,
        warmth: 0,
        presence: 0,
        exciter: 0,
        studioReverb: 0,
        vocalDouble: 0,
        deNoise: 0,
        pitchSemitones: 0,
        speed: 1.0,
        autotune: {
          enabled: false,
          gender: "female",
          scale: "commercial_pop",
          retuneStrength: 0,
          formantShift: 0,
        },
        startOffset: coverDur,
        syncVideoToVoice: true,
        enabled: true,
      };
      setState((prev) => ({
        ...prev,
        voice: nextVoice,
      }));
      showToast(`Placed ${record.voice_profile} (${record.duration.toFixed(1)}s) on timeline`);
      if (nextVoice.livePreview !== false && !isPlaying && !muted) {
        void audioEngine.startRealtimeVoiceAudition(nextVoice, 6000);
      }
      const envelope = await extractAudioEnvelope(record.audio_url);
      if (envelope.length > 0) {
        setState((prev) =>
          prev.voice.audioUrl === record.audio_url
            ? { ...prev, voice: { ...prev.voice, envelope } }
            : prev
        );
      }
    },
    [isPlaying, muted, showToast]
  );

  const handleGenerateStarVoice = async (params: {
    title: string;
    script?: string;
    language: string;
    delivery_mode: StarDeliveryMode;
    output_format: StarOutputFormat;
  }) => {
    setStarVoiceGenerating(true);
    setStarVoiceError(null);
    try {
      const res = await fetch("/api/voice/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: params.title,
          script: params.script,
          language: params.language,
          voice_profile: "STAR_MASTER_VOICE_V1",
          delivery_mode: params.delivery_mode,
          output_format: params.output_format,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.generation_status === "failed") {
        throw new Error(data?.error || "Star Voice generation failed.");
      }

      const histRes = await fetch("/api/voice/history");
      if (histRes.ok) {
        const histData = await histRes.json();
        if (Array.isArray(histData?.history)) {
          setStarVoiceHistory(histData.history);
          const created = histData.history.find((r: StarVoiceGenerationRecord) => r.request_id === data.request_id);
          if (created) {
            await handleApplyStarVoiceRecord(created);
            return;
          }
        }
      }

      // Direct placement fallback if history fetch missed
      await handleApplyStarVoiceRecord({
        request_id: data.request_id,
        created_at: new Date().toISOString(),
        title: params.title,
        script: params.script || params.title,
        voice_profile: data.voice_profile || "STAR_MASTER_VOICE_V1",
        tts_model: data.tts_model || "offline-neural-bn-bd",
        tts_voice: data.tts_voice || "bn-BD-NabanitaNeural",
        detected_language: data.detected_language || "bn-BD",
        detected_delivery_mode: data.detected_delivery_mode || "commercial",
        output_format: params.output_format,
        generation_status: "completed",
        audio_url: data.audio_url,
        wav_url: data.wav_url,
        mp3_url: data.mp3_url,
        duration: data.duration || 0,
        chunks_count: data.chunks_count || 1,
        cached: Boolean(data.cached),
        quality_report: data.quality_report || null,
      });
    } catch (err) {
      setStarVoiceError(err instanceof Error ? err.message : "Could not generate Star Voice narration.");
    } finally {
      setStarVoiceGenerating(false);
    }
  };

  const handleReanalyzeStarProfile = async () => {
    setStarVoiceAnalyzingProfile(true);
    try {
      const res = await fetch("/api/voice/profile/analyze", { method: "POST" });
      const data = await res.json();
      if (res.ok && data?.profile) {
        setStarVoiceProfile(data.profile);
        showToast("Re-analyzed 3 reference audio files for STAR_MASTER_VOICE_V1");
      } else {
        showToast(data?.error || "Could not re-analyze reference profile");
      }
    } catch {
      showToast("Failed re-analyzing reference profile");
    } finally {
      setStarVoiceAnalyzingProfile(false);
    }
  };

  const handleSaveStarDictionary = async (entries: StarPronunciationEntry[]) => {
    setStarVoiceDictionary(entries);
    try {
      const res = await fetch("/api/voice/dictionary", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.entries)) {
        setStarVoiceDictionary(data.entries);
      }
    } catch {
      showToast("Failed updating pronunciation dictionary");
    }
  };

  const totalDuration = getTotalDuration(state);

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#0C0D10] text-[#F4F5F7] flex flex-col">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="h-[52px] shrink-0 px-4 lg:px-6 border-b border-white/8 bg-[#111318] flex items-center justify-between gap-4 lg:gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Cutframe Studio
        </span>

        <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#A3AAB7]">
          <button
            type="button"
            onClick={() => setAutoEditOpen(true)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Auto Edit
          </button>
          <button
            type="button"
            onClick={() => setActivePanel("audio")}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Voice &amp; Bass
          </button>
          <button
            type="button"
            onClick={() => setActivePanel("brand")}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Brand Kit
          </button>
          <button
            type="button"
            onClick={() => setServerOpen(true)}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Server Setup
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              audioEngine.stop();
              setIsPlaying(false);
              setExportOpen(true);
            }}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-[#FF5C35] hover:bg-[#E84D28] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Export Video
          </button>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Desktop Icon Tool Rail */}
        <aside className="hidden lg:flex w-[70px] shrink-0 bg-[#0F1116] border-r border-white/8 py-2.5 flex-col items-center gap-1">
          {TOOL_RAIL.map((tool) => {
            const Icon = tool.icon;
            const active = activePanel === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActivePanel(tool.id)}
                className={`w-[58px] py-2 rounded-lg flex flex-col items-center gap-1 text-[10px] font-medium transition-colors ${
                  active
                    ? "bg-[#FF5C35]/15 text-[#FF8A6B]"
                    : "text-[#8E95A2] hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-full leading-none">{tool.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Desktop Active Tool Panel */}
        <aside className="hidden lg:block w-[320px] shrink-0 bg-[#13151B] border-r border-white/8 overflow-y-auto studio-scroll">
          <LeftToolPanels
            activePanel={activePanel}
            state={state}
            savedBrandKits={savedBrandKits}
            customAdPresets={customAdPresets}
            serverPresets={serverPresets}
            serverPresetBusy={serverPresetBusy}
            selectedClipId={selectedClipId}
            isPlaying={isPlaying}
            onSelectClip={setSelectedClipId}
            onAddMediaFiles={handleAddMediaFiles}
            onUploadCover={handleUploadCover}
            onUploadLogo={handleUploadLogo}
            onUploadCustomMusic={handleUploadCustomMusic}
            onUploadCustomVoice={(f) => void handleUploadCustomVoice(f)}
            onAnalyzeVoiceSample={handleAnalyzeVoiceSample}
            voiceAnalyzing={voiceAnalyzing}
            onUpdateClip={(id, patch) =>
              setState((prev) => ({
                ...prev,
                clips: prev.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
              }))
            }
            onMoveClip={(id, dir) =>
              setState((prev) => {
                const idx = prev.clips.findIndex((c) => c.id === id);
                const nextIdx = idx + dir;
                if (idx < 0 || nextIdx < 0 || nextIdx >= prev.clips.length) return prev;
                const copy = [...prev.clips];
                const [item] = copy.splice(idx, 1);
                copy.splice(nextIdx, 0, item);
                return { ...prev, clips: copy };
              })
            }
            onDeleteClip={(id) =>
              setState((prev) => ({
                ...prev,
                clips: prev.clips.length > 1 ? prev.clips.filter((c) => c.id !== id) : prev.clips,
              }))
            }
            onApplyTransitionAll={(type) => {
              setState((prev) => ({
                ...prev,
                clips: prev.clips.map((c) => ({ ...c, transitionOut: type })),
              }));
              showToast(`Applied ${type.replace("_", " ")} to all cuts`);
            }}
            onUpdateFilter={(patch: Partial<FilterSettings>) =>
              setState((prev) => ({ ...prev, filter: { ...prev.filter, ...patch } }))
            }
            onSelectFilterPreset={(presetId: FilterPresetId) => {
              const found = FILTER_PRESETS.find((p) => p.id === presetId);
              if (!found) return;
              setState((prev) => ({
                ...prev,
                filter: { preset: presetId, intensity: 1, ...found.settings },
              }));
            }}
            onSaveCustomFilter={(name) => {
              const saved = { id: `flt-${Date.now()}`, name, settings: { ...state.filter } };
              setState((prev) => ({
                ...prev,
                brandKit: {
                  ...prev.brandKit,
                  savedFilters: [...prev.brandKit.savedFilters, saved],
                },
              }));
              showToast(`Saved filter "${name}" to Brand Kit`);
            }}
            onUpdateVoice={handleUpdateVoice}
            onApplyExtractedAudio={(preset) => void handleApplyExtractedAudio(preset)}
            onSyncTranscriptToSubtitles={handleSyncTranscriptToSubtitles}
            onGenerateVoiceover={() => synthesizeVoiceover()}
            voiceGenerating={voiceGenerating}
            voiceError={voiceError}
            onTrimVoiceSilences={handleTrimVoiceSilences}
            voiceTrimming={voiceTrimming}
            isAuditioningVoice={isAuditioningVoice}
            onToggleVoiceAudition={handleToggleVoiceAudition}
            onUpdateMusic={(patch) => setState((prev) => ({ ...prev, music: { ...prev.music, ...patch } }))}
            onSelectMusicTrack={(trackId) => {
              const meta = BUILT_IN_TRACKS.find((t) => t.id === trackId);
              setState((prev) => ({
                ...prev,
                music: {
                  ...prev.music,
                  trackId,
                  bpm: meta?.bpm ?? prev.music.bpm,
                  enabled: trackId !== "none",
                },
              }));
            }}
            onAutoSyncBeats={handleAutoSyncBeats}
            onSmartAutoCut={handleSmartAdAutoCut}
            autocutBusy={autocutBusy}
            autocutInsights={autocutInsights}
            onApplyBexoraTheme={handleApplyBexoraTheme}
            onApplyAdPreset={handleApplyAdPreset}
            onSaveCustomAdPreset={handleSaveCustomAdPreset}
            onDeleteCustomAdPreset={handleDeleteCustomAdPreset}
            onSavePresetToServer={handleSavePresetToServer}
            onLoadServerPreset={handleLoadServerPreset}
            onDeleteServerPreset={handleDeleteServerPreset}
            starVoiceProfile={starVoiceProfile}
            starVoiceHistory={starVoiceHistory}
            starVoiceDictionary={starVoiceDictionary}
            starVoiceGenerating={starVoiceGenerating}
            starVoiceAnalyzingProfile={starVoiceAnalyzingProfile}
            starVoiceError={starVoiceError}
            onGenerateStarVoice={handleGenerateStarVoice}
            onApplyStarVoiceRecord={(rec) => void handleApplyStarVoiceRecord(rec)}
            onReanalyzeStarProfile={handleReanalyzeStarProfile}
            onSaveStarDictionary={handleSaveStarDictionary}
            onUpdateBassEq={(patch: Partial<BassEqSettings>) =>
              setState((prev) => ({ ...prev, bassEq: { ...prev.bassEq, ...patch } }))
            }
            onUpdateSubtitles={(cues: SubtitleCue[]) => setState((prev) => ({ ...prev, subtitles: cues }))}
            onUpdateSubtitleSettings={(patch) =>
              setState((prev) => ({
                ...prev,
                subtitleSettings: { ...prev.subtitleSettings, ...patch },
              }))
            }
            onUpdateBrandKit={(patch) =>
              setState((prev) => ({ ...prev, brandKit: { ...prev.brandKit, ...patch } }))
            }
            onSaveBrandKit={handleSaveBrandKit}
            onLoadBrandKit={(kit) => {
              setState((prev) => ({ ...prev, brandKit: { ...kit } }));
              showToast(`Loaded "${kit.name}"`);
            }}
            onDeleteBrandKit={handleDeleteBrandKit}
            onLoadBanglaTemplate={handleLoadBanglaTemplate}
            onLoadCategoryPreset={handleLoadCategoryPreset}
          />
        </aside>

        {/* Center Preview Viewport */}
        <main className="flex-1 min-w-0 bg-[#0C0D10] flex flex-col">
          {/* Format Switcher & Project Name Toolbar */}
          <div className="h-11 shrink-0 px-3 sm:px-5 border-b border-white/6 flex items-center justify-between gap-2 sm:gap-4">
            <input
              type="text"
              value={state.projectName}
              onChange={(e) => setState((prev) => ({ ...prev, projectName: e.target.value }))}
              aria-label="Project name"
              className="hidden sm:block bg-transparent text-xs font-medium text-[#E5E7EB] hover:text-white focus:outline-none truncate max-w-[220px]"
            />

            <div className="flex items-center gap-0.5 sm:gap-1 p-0.5 rounded-lg bg-[#15181F] border border-white/8">
              {(["9:16", "4:5", "1:1", "16:9"] as AspectRatio[]).map((ratio) => {
                const active = state.aspectRatio === ratio;
                return (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, aspectRatio: ratio }))}
                    className={`px-2 sm:px-2.5 py-1 text-[11px] font-medium font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active ? "bg-white/14 text-white" : "text-[#8E95A2] hover:text-white"
                    }`}
                    title={ASPECT_RATIO_DIMENSIONS[ratio].platform}
                  >
                    {ratio}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => quickUploadRef.current?.click()}
              className="flex items-center gap-1.5 text-xs text-[#A3AAB7] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Import Media</span>
              <span className="sm:hidden">Import</span>
            </button>
            <input
              ref={quickUploadRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="hidden"
              onChange={(e) => e.target.files && handleAddMediaFiles(e.target.files)}
            />
          </div>

          {/* Canvas Stage */}
          <div className="flex-1 min-h-0 flex items-center justify-center p-5 overflow-hidden relative">
            <div className="relative h-full max-h-full flex items-center justify-center">
              <canvas
                ref={canvasRef}
                width={canvasW}
                height={canvasH}
                className="max-h-full max-w-full rounded-lg shadow-[0_24px_60px_rgba(0,0,0,0.72)] border border-white/10 bg-black object-contain"
                style={{ aspectRatio: `${canvasW} / ${canvasH}` }}
              />
            </div>

            {toast && (
              <div className="absolute top-4 right-5 px-3.5 py-2 rounded-lg bg-[#1A1E27] border border-white/15 text-xs text-white shadow-xl">
                {toast}
              </div>
            )}
          </div>

          {/* Mobile quick scrub bar */}
          <div className="lg:hidden px-4 pt-2 pb-1 bg-[#0F1116] border-t border-white/6 flex items-center gap-2.5">
            <input
              type="range"
              min={0}
              max={totalDuration}
              step={0.05}
              value={currentTime}
              aria-label="Scrub video timeline"
              onChange={(e) => void handleSeek(parseFloat(e.target.value))}
              className="studio-slider flex-1"
            />
            <button
              type="button"
              onClick={() => setAutoEditOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/8 text-[11px] font-medium text-white shrink-0 whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3 text-[#FF8A6B]" />
              Auto Edit
            </button>
            <button
              type="button"
              onClick={() => setServerOpen(true)}
              aria-label="Server setup guide"
              className="p-1.5 rounded-md bg-white/8 text-[#D1D5DB] shrink-0"
            >
              <Server className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Playback Transport Bar */}
          <div className="h-12 shrink-0 px-4 lg:px-5 lg:border-t lg:border-white/6 bg-[#0F1116] flex items-center justify-between gap-3">
            <div className="hidden sm:block text-[11px] text-[#8E95A2] whitespace-nowrap truncate">
              {ASPECT_RATIO_DIMENSIONS[state.aspectRatio].platform} · {state.filter.preset.replace(/_/g, " ")}
            </div>

            <div className="flex items-center gap-2.5 lg:gap-3 shrink-0 mx-auto sm:mx-0">
              <button
                type="button"
                onClick={() => void handleSeek(0)}
                aria-label="Restart from beginning"
                className="p-2 lg:p-1.5 text-[#A3AAB7] hover:text-white rounded-md transition-colors"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void togglePlay()}
                aria-label={isPlaying ? "Pause preview" : "Play preview"}
                className="w-9 h-9 lg:w-8 lg:h-8 rounded-full bg-white text-[#0C0D10] hover:bg-[#FF5C35] hover:text-white flex items-center justify-center transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
              </button>
              <span className="font-mono tabular-nums text-xs text-[#E5E7EB] w-[96px] text-center">
                {formatTimecode(currentTime)} <span className="text-[#6E7685]">/ {formatTimecode(totalDuration)}</span>
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "Unmute audio" : "Mute audio"}
                className="p-2 lg:p-1.5 text-[#A3AAB7] hover:text-white rounded-md transition-colors"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </main>

        {/* Mobile Slide-Up Tool Drawer */}
        {mobileDrawerOpen && (
          <div
            className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex flex-col justify-end"
            onClick={() => setMobileDrawerOpen(false)}
          >
            <div
              className="w-full max-h-[72vh] bg-[#13151B] border-t border-white/12 rounded-t-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-11 px-4 border-b border-white/8 flex items-center justify-between shrink-0">
                <span className="text-xs font-semibold text-white">
                  {TOOL_RAIL.find((t) => t.id === activePanel)?.label ?? "Editor"}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close panel"
                  className="p-1.5 text-[#8E95A2] hover:text-white rounded-md"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto studio-scroll">
                <LeftToolPanels
                  activePanel={activePanel}
                  state={state}
                  savedBrandKits={savedBrandKits}
                  customAdPresets={customAdPresets}
                  serverPresets={serverPresets}
                  serverPresetBusy={serverPresetBusy}
                  selectedClipId={selectedClipId}
                  isPlaying={isPlaying}
                  onSelectClip={setSelectedClipId}
                  onAddMediaFiles={handleAddMediaFiles}
                  onUploadCover={handleUploadCover}
                  onUploadLogo={handleUploadLogo}
                  onUploadCustomMusic={handleUploadCustomMusic}
                  onUploadCustomVoice={(f) => void handleUploadCustomVoice(f)}
                  onAnalyzeVoiceSample={handleAnalyzeVoiceSample}
                  voiceAnalyzing={voiceAnalyzing}
                  onUpdateClip={(id, patch) =>
                    setState((prev) => ({
                      ...prev,
                      clips: prev.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)),
                    }))
                  }
                  onMoveClip={(id, dir) =>
                    setState((prev) => {
                      const idx = prev.clips.findIndex((c) => c.id === id);
                      const nextIdx = idx + dir;
                      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.clips.length) return prev;
                      const copy = [...prev.clips];
                      const [item] = copy.splice(idx, 1);
                      copy.splice(nextIdx, 0, item);
                      return { ...prev, clips: copy };
                    })
                  }
                  onDeleteClip={(id) =>
                    setState((prev) => ({
                      ...prev,
                      clips: prev.clips.length > 1 ? prev.clips.filter((c) => c.id !== id) : prev.clips,
                    }))
                  }
                  onApplyTransitionAll={(type) => {
                    setState((prev) => ({
                      ...prev,
                      clips: prev.clips.map((c) => ({ ...c, transitionOut: type })),
                    }));
                    showToast(`Applied ${type.replace("_", " ")} to all cuts`);
                  }}
                  onUpdateFilter={(patch: Partial<FilterSettings>) =>
                    setState((prev) => ({ ...prev, filter: { ...prev.filter, ...patch } }))
                  }
                  onSelectFilterPreset={(presetId: FilterPresetId) => {
                    const found = FILTER_PRESETS.find((p) => p.id === presetId);
                    if (!found) return;
                    setState((prev) => ({
                      ...prev,
                      filter: { preset: presetId, intensity: 1, ...found.settings },
                    }));
                  }}
                  onSaveCustomFilter={(name) => {
                    const saved = { id: `flt-${Date.now()}`, name, settings: { ...state.filter } };
                    setState((prev) => ({
                      ...prev,
                      brandKit: {
                        ...prev.brandKit,
                        savedFilters: [...prev.brandKit.savedFilters, saved],
                      },
                    }));
                    showToast(`Saved filter "${name}" to Brand Kit`);
                  }}
                  onUpdateVoice={handleUpdateVoice}
                  onApplyExtractedAudio={(preset) => void handleApplyExtractedAudio(preset)}
                  onSyncTranscriptToSubtitles={handleSyncTranscriptToSubtitles}
                  onGenerateVoiceover={() => synthesizeVoiceover()}
                  voiceGenerating={voiceGenerating}
                  voiceError={voiceError}
                  onTrimVoiceSilences={handleTrimVoiceSilences}
                  voiceTrimming={voiceTrimming}
                  isAuditioningVoice={isAuditioningVoice}
                  onToggleVoiceAudition={handleToggleVoiceAudition}
                  onUpdateMusic={(patch) => setState((prev) => ({ ...prev, music: { ...prev.music, ...patch } }))}
                  onSelectMusicTrack={(trackId) => {
                    const meta = BUILT_IN_TRACKS.find((t) => t.id === trackId);
                    setState((prev) => ({
                      ...prev,
                      music: {
                        ...prev.music,
                        trackId,
                        bpm: meta?.bpm ?? prev.music.bpm,
                        enabled: trackId !== "none",
                      },
                    }));
                  }}
                  onAutoSyncBeats={handleAutoSyncBeats}
                  onSmartAutoCut={handleSmartAdAutoCut}
                  autocutBusy={autocutBusy}
                  autocutInsights={autocutInsights}
                  onApplyBexoraTheme={handleApplyBexoraTheme}
                  onApplyAdPreset={handleApplyAdPreset}
                  onSaveCustomAdPreset={handleSaveCustomAdPreset}
                  onDeleteCustomAdPreset={handleDeleteCustomAdPreset}
                  onSavePresetToServer={handleSavePresetToServer}
                  onLoadServerPreset={handleLoadServerPreset}
                  onDeleteServerPreset={handleDeleteServerPreset}
                  starVoiceProfile={starVoiceProfile}
                  starVoiceHistory={starVoiceHistory}
                  starVoiceDictionary={starVoiceDictionary}
                  starVoiceGenerating={starVoiceGenerating}
                  starVoiceAnalyzingProfile={starVoiceAnalyzingProfile}
                  starVoiceError={starVoiceError}
                  onGenerateStarVoice={handleGenerateStarVoice}
                  onApplyStarVoiceRecord={(rec) => void handleApplyStarVoiceRecord(rec)}
                  onReanalyzeStarProfile={handleReanalyzeStarProfile}
                  onSaveStarDictionary={handleSaveStarDictionary}
                  onUpdateBassEq={(patch: Partial<BassEqSettings>) =>
                    setState((prev) => ({ ...prev, bassEq: { ...prev.bassEq, ...patch } }))
                  }
                  onUpdateSubtitles={(cues: SubtitleCue[]) => setState((prev) => ({ ...prev, subtitles: cues }))}
                  onUpdateSubtitleSettings={(patch) =>
                    setState((prev) => ({
                      ...prev,
                      subtitleSettings: { ...prev.subtitleSettings, ...patch },
                    }))
                  }
                  onUpdateBrandKit={(patch) =>
                    setState((prev) => ({ ...prev, brandKit: { ...prev.brandKit, ...patch } }))
                  }
                  onSaveBrandKit={handleSaveBrandKit}
                  onLoadBrandKit={(kit) => {
                    setState((prev) => ({ ...prev, brandKit: { ...kit } }));
                    showToast(`Loaded "${kit.name}"`);
                  }}
                  onDeleteBrandKit={handleDeleteBrandKit}
                  onLoadBanglaTemplate={handleLoadBanglaTemplate}
                  onLoadCategoryPreset={handleLoadCategoryPreset}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Tool Tab Bar */}
      <nav className="lg:hidden h-14 shrink-0 bg-[#0F1116] border-t border-white/8 grid grid-cols-6 px-1">
        {TOOL_RAIL.map((tool) => {
          const Icon = tool.icon;
          const active = mobileDrawerOpen && activePanel === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                setActivePanel(tool.id);
                setMobileDrawerOpen(true);
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? "text-[#FF8A6B]" : "text-[#8E95A2]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-0.5">{tool.label.split(" ")[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Desktop Bottom Multi-Track Timeline */}
      <div className="hidden lg:block">
        <Timeline
          state={state}
          currentTime={currentTime}
          selectedClipId={selectedClipId}
          onSelectClip={setSelectedClipId}
          onSeek={(t) => void handleSeek(t)}
          onAddClipClick={() => quickUploadRef.current?.click()}
          onSmartAutoCut={() => void handleSmartAdAutoCut("balanced_ad")}
          autocutBusy={autocutBusy}
          onDeleteClip={(id) =>
            setState((prev) => ({
              ...prev,
              clips: prev.clips.length > 1 ? prev.clips.filter((c) => c.id !== id) : prev.clips,
            }))
          }
          onUpdateTransition={(clipId, type) => {
            setState((prev) => ({
              ...prev,
              clips: prev.clips.map((c) => (c.id === clipId ? { ...c, transitionOut: type } : c)),
            }));
            showToast(`Transition set to ${type.replace("_", " ")}`);
          }}
          onOpenPanel={(p) => setActivePanel(p)}
        />
      </div>

      {/* Modals */}
      <AutoEditModal
        open={autoEditOpen}
        onClose={() => setAutoEditOpen(false)}
        state={state}
        onApplyPlan={handleApplyAiPlan}
      />
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        state={state}
        assets={assetsRef.current}
      />
      <ServerSetupModal open={serverOpen} onClose={() => setServerOpen(false)} />
    </div>
  );
}
