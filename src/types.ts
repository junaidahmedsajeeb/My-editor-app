export type AspectRatio = "9:16" | "4:5" | "1:1" | "16:9";

export type TransitionType =
  | "whip_pan"
  | "zoom_punch"
  | "glitch_flash"
  | "film_burn"
  | "cross_dissolve"
  | "slide_push"
  | "morph_blur"
  | "iris_reveal";

export type FilterPresetId =
  | "original"
  | "studio_crisp"
  | "golden_hour"
  | "noir_luxe"
  | "warm_film"
  | "cool_editorial"
  | "vibrant_pop"
  | "matte_vintage";

export type SubtitleStyleId =
  | "kinetic"
  | "editorial"
  | "boxed"
  | "underline"
  | "minimal";

export type MusicTrackId =
  | "none"
  | "minimal_pulse"
  | "luxury_groove"
  | "upbeat_retail"
  | "bass_drop"
  | "ambient_atelier"
  | "custom";

export type LiveSceneMode =
  | "none"
  | "baby_play"
  | "woman_model"
  | "man_model"
  | "product_orbit";

export type VoiceId =
  | "bn-bd-nabanita-luxe"
  | "bn-bd-mim-creator"
  | "bn-bd-tasnia-care"
  | "bn-bd-pradeep-brand"
  | "bn-bd-rafi-promo"
  | "bn-bd-kabir-story"
  | "bn-BD-NabanitaNeural"
  | "bn-BD-PradeepNeural"
  | "bn-IN-TanishaaNeural"
  | "bn-IN-BashkarNeural"
  | "en-US-AriaNeural"
  | "en-US-GuyNeural"
  | "Kore"
  | "Zephyr"
  | "Puck"
  | "Charon"
  | "Fenrir";

export type VoiceEngine = "free_local" | "gemini";

export type ScriptLanguage = "bn-BD" | "en-US";

export type LogoPosition = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export type ExportResolution = "720p" | "1080p" | "4k";

export type BrandFont =
  | "Outfit"
  | "Plus Jakarta Sans"
  | "Playfair Display"
  | "Barlow Condensed"
  | "Hind Siliguri"
  | "Anek Bangla"
  | "Noto Sans Bengali"
  | "Tiro Bangla";

export interface ClipItem {
  id: string;
  name: string;
  kind: "image" | "video";
  src: string;
  duration: number; // seconds
  motion: "zoom-in" | "zoom-out" | "pan-right" | "pan-left" | "static";
  liveMode?: LiveSceneMode;
  productOverlaySrc?: string | null;
  voiceReactive?: boolean;
  transitionOut: TransitionType;
  transitionDuration: number; // seconds (0.25 - 1.2)
  trimStart?: number; // for videos
}

export interface FilterSettings {
  preset: FilterPresetId;
  brightness: number; // 0.6 - 1.4
  contrast: number; // 0.6 - 1.6
  saturation: number; // 0 - 2.0
  temperature: number; // -40 to +40 (cool to warm)
  fade: number; // 0 - 0.35
  vignette: number; // 0 - 0.85
  grain: number; // 0 - 0.4
  intensity: number; // 0 - 1
}

export interface SavedFilterPreset {
  id: string;
  name: string;
  settings: FilterSettings;
}

export interface SubtitleCue {
  id: string;
  start: number; // relative to start of clips (or absolute)
  end: number;
  text: string;
  highlightWord?: string;
}

export interface SubtitleSettings {
  enabled: boolean;
  style: SubtitleStyleId;
  fontSize: number; // 28 - 64 at 1080 ref width
  yPosition: number; // 0.15 - 0.88 of frame height
  textColor: string;
  highlightColor: string;
  bgOpacity: number; // 0 - 0.9
}

export interface VoiceProfileAnalysis {
  detectedGender: "Female" | "Male";
  fundamentalHz: number;
  warmthScore: number; // 0 - 100
  clarityScore: number; // 0 - 100
  cadenceLabel: "Calm & Poised" | "Natural Conversational" | "Fast & Energetic";
  durationSeconds: number;
  recommendedVoiceId: VoiceId;
  recommendedPitchSt: number;
  recommendedSpeed: number;
  recommendedWarmth: number;
  recommendedPresence: number;
  detectedToneStyle: string;
  speechSegments: Array<{ start: number; end: number }>;
}

export type AutotuneGender = "auto" | "female" | "male";

export type AutotuneScale =
  | "commercial_pop"
  | "luxury_warm"
  | "bright_major"
  | "deep_podcast";

export type VoiceMasterPresetId =
  | "exact_original"
  | "custom"
  | "studio_broadcast"
  | "velvet_beauty"
  | "tiktok_hype"
  | "deep_cinema"
  | "crisp_podcast";

export interface AutotuneSettings {
  enabled: boolean;
  gender: AutotuneGender;
  scale: AutotuneScale;
  retuneStrength: number; // 0 - 100
  formantShift: number; // -6 to +6
}

export interface VoiceSettings {
  voiceId: VoiceId;
  language: ScriptLanguage;
  engine: VoiceEngine;
  toneStyle: string;
  script: string;
  audioUrl: string | null; // data URL or object URL
  audioBase64: string | null;
  sampleAudioUrl?: string | null;
  sampleName?: string | null;
  analysis?: VoiceProfileAnalysis | null;
  envelope?: number[]; // 20Hz normalized amplitude array (0..1) for live video sync
  syncVideoToVoice?: boolean;
  autotune?: AutotuneSettings;
  masterPreset?: VoiceMasterPresetId;
  exactPassthrough?: boolean; // bypass EQ/FX/autotune completely so extracted audio plays identically to original
  exciter?: number; // 0 - 100 harmonic brilliance
  studioReverb?: number; // 0 - 100 boutique room ambience
  vocalDouble?: number; // 0 - 100 stereo studio vocal doubler
  deNoise?: number; // 0 - 100 boxiness & low-end clean
  livePreview?: boolean; // auto-preview audio changes in real time
  extractedPresetId?: string | null;
  volume: number; // 0 - 1.5
  pitchSemitones: number; // -12 to +12
  speed: number; // 0.75 - 1.4
  warmth: number; // -8 to +10 dB
  presence: number; // -8 to +10 dB
  startOffset: number; // seconds from start of video
  enabled: boolean;
}

export interface MusicSettings {
  trackId: MusicTrackId;
  customAudioUrl: string | null;
  customTrackName: string | null;
  bpm: number;
  volume: number; // 0 - 1.0
  autoDuck: boolean; // duck music under voice-over
  autoSyncBeats: boolean;
  enabled: boolean;
}

export interface BassEqSettings {
  subBass: number; // 60Hz (-12 to +14 dB)
  punchBass: number; // 120Hz (-10 to +12 dB)
  midClarity: number; // 1200Hz (-10 to +10 dB)
  trebleAir: number; // 8000Hz (-10 to +10 dB)
  drive: number; // 0 - 100 soft saturation amount
  compressorEnabled: boolean;
  presetName: string;
}

export interface BrandKit {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  font: BrandFont;
  logoUrl: string | null;
  logoPosition: LogoPosition;
  logoScale: number; // 0.08 - 0.32 of frame width
  logoOpacity: number; // 0.15 - 1.0
  logoEnabled: boolean;
  logoStyle?: "clean" | "badge";
  coverEnabled: boolean;
  coverDuration: number; // seconds (0.8 - 3.5)
  coverImageUrl: string | null;
  coverHeadline: string;
  coverSubhead: string;
  ctaEnabled?: boolean;
  ctaText?: string;
  ctaBadge?: string;
  savedFilters: SavedFilterPreset[];
}

export interface AdPresetBundle {
  id: string;
  name: string;
  category: string;
  tagline: string;
  aspectRatio?: AspectRatio;
  brandKit: BrandKit;
  filterPreset: FilterPresetId;
  musicTrackId: MusicTrackId;
  bassPresetName: string;
  subtitleStyle: SubtitleStyleId;
  liveMode: LiveSceneMode;
  voiceId: VoiceId;
  voiceToneStyle: string;
  voiceMasterPreset: VoiceMasterPresetId;
  autotune: AutotuneSettings;
  script: string;
  subtitles: Array<{ start: number; end: number; text: string; highlightWord?: string }>;
}

export interface AiEditPlan {
  coverHeadline: string;
  coverSubhead: string;
  voiceoverScript: string;
  voiceId: VoiceId;
  voiceToneStyle: string;
  filterPreset: FilterPresetId;
  musicTrackId: MusicTrackId;
  transitions: TransitionType[];
  subtitles: Array<{
    start: number;
    end: number;
    text: string;
    highlightWord?: string;
  }>;
  editingNotes: string;
}

export type ActivePanel =
  | "media"
  | "filters"
  | "transitions"
  | "audio"
  | "captions"
  | "brand";

export interface ExtractedAudioPreset {
  id: string;
  name: string;
  banglaName: string;
  category: string;
  gender: "Female" | "Male";
  durationSec: number;
  audioUrl: string;
  script: string;
  subtitles: Array<{ start: number; end: number; text: string; highlightWord?: string }>;
}

export interface ServerSavedPreset {
  id: string;
  name: string;
  savedAt: string;
  summary: string;
  state: EditorState;
}

export type StarDeliveryMode =
  | "auto"
  | "commercial"
  | "storytelling"
  | "informational"
  | "announcement";

export type StarOutputFormat = "wav" | "mp3";

export interface StarPronunciationEntry {
  id: string;
  term: string;
  pronunciation: string;
  scope: "all" | "bn" | "en";
  enabled: boolean;
}

export interface StarQualityReport {
  passed: boolean;
  chunksExpected: number;
  chunksGenerated: number;
  scriptCoverageRatio: number;
  missingSentences: string[];
  duplicatedSentences: number;
  durationSec: number;
  meanVolumeDb: number;
  maxVolumeDb: number;
  clippingDetected: boolean;
  unexpectedSilenceGaps: number;
  warnings: string[];
}

export interface StarVoiceGenerationRecord {
  request_id: string;
  created_at: string;
  title: string;
  script: string;
  voice_profile: string;
  tts_model: string;
  tts_voice: string;
  detected_language: "bn-BD" | "en-US" | "mixed" | "banglish";
  detected_delivery_mode: Exclude<StarDeliveryMode, "auto">;
  output_format: StarOutputFormat;
  generation_status: "queued" | "processing" | "completed" | "failed";
  audio_url: string | null;
  wav_url: string | null;
  mp3_url: string | null;
  duration: number;
  chunks_count: number;
  cached: boolean;
  quality_report: StarQualityReport | null;
  error?: string;
}

export interface StarVoiceProfile {
  profileId: string;
  version: number;
  locked: boolean;
  analyzedAt: string;
  analysisMethod: string;
  voiceCloningSupported: boolean;
  capabilityNote: string;
  ttsModel: string;
  ttsVoice: string;
  referenceFiles: string[];
  commonCharacteristics: Record<string, string>;
  masterVoiceDesignStyle: string;
}

export interface EditorState {
  projectName: string;
  aspectRatio: AspectRatio;
  clips: ClipItem[];
  filter: FilterSettings;
  subtitles: SubtitleCue[];
  subtitleSettings: SubtitleSettings;
  voice: VoiceSettings;
  music: MusicSettings;
  bassEq: BassEqSettings;
  brandKit: BrandKit;
}
