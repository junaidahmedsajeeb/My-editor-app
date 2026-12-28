import type {
  AdPresetBundle,
  AspectRatio,
  AutotuneScale,
  AutotuneSettings,
  BassEqSettings,
  BrandFont,
  BrandKit,
  ClipItem,
  ExportResolution,
  ExtractedAudioPreset,
  FilterPresetId,
  FilterSettings,
  LiveSceneMode,
  MusicTrackId,
  SubtitleCue,
  SubtitleStyleId,
  TransitionType,
  VoiceId,
  VoiceMasterPresetId,
} from "../types";

import coverSerum from "../assets/images/reel_cover_serum_1798444748167.jpg";
import clipUnbox from "../assets/images/reel_clip_unbox_1798444748228.jpg";
import clipTexture from "../assets/images/reel_clip_texture_1798444749519.jpg";
import clipLifestyle from "../assets/images/reel_clip_lifestyle_1798444750528.jpg";

export const SAMPLE_ASSETS = {
  cover: coverSerum,
  unbox: clipUnbox,
  texture: clipTexture,
  lifestyle: clipLifestyle,
};

export const INITIAL_CLIPS: ClipItem[] = [
  {
    id: "clip-1",
    name: "Hero Unboxing",
    kind: "image",
    src: clipUnbox,
    duration: 2.8,
    motion: "zoom-in",
    liveMode: "product_orbit",
    voiceReactive: true,
    transitionOut: "zoom_punch",
    transitionDuration: 0.45,
  },
  {
    id: "clip-2",
    name: "Texture Dropper",
    kind: "image",
    src: clipTexture,
    duration: 2.8,
    motion: "pan-right",
    liveMode: "woman_model",
    voiceReactive: true,
    transitionOut: "film_burn",
    transitionDuration: 0.5,
  },
  {
    id: "clip-3",
    name: "Glow Lifestyle",
    kind: "image",
    src: clipLifestyle,
    duration: 3.0,
    motion: "zoom-out",
    liveMode: "product_orbit",
    voiceReactive: true,
    transitionOut: "cross_dissolve",
    transitionDuration: 0.55,
  },
];

export const INITIAL_SUBTITLES: SubtitleCue[] = [
  {
    id: "sub-1",
    start: 1.5,
    end: 4.1,
    text: "Introducing BexoraBD curated essentials",
    highlightWord: "BexoraBD",
  },
  {
    id: "sub-2",
    start: 4.1,
    end: 6.9,
    text: "Skincare, baby care & smart tech in one place",
    highlightWord: "baby care",
  },
  {
    id: "sub-3",
    start: 6.9,
    end: 9.8,
    text: "Order today with fast delivery across Bangladesh",
    highlightWord: "Order today",
  },
];

export const BEXORABD_ASSETS = {
  logo: "/assets/aistudio/IMG_20261227_150752_4a5fc61b.jpg",
  coverHero: "/assets/aistudio/IMG-20261227-WA0004_989bb284.jpg",
  coverEmblem: "/assets/aistudio/IMG_20261227_154359_07b81f3c.jpg",
};

export const BEXORABD_BRAND_KIT: BrandKit = {
  id: "brand-bexorabd",
  name: "BexoraBD",
  primaryColor: "#F99D1C",
  secondaryColor: "#0B1D33",
  font: "Hind Siliguri",
  logoUrl: BEXORABD_ASSETS.logo,
  logoPosition: "top-right",
  logoScale: 0.2,
  logoOpacity: 0.94,
  logoEnabled: true,
  logoStyle: "badge",
  coverEnabled: true,
  coverDuration: 1.6,
  coverImageUrl: BEXORABD_ASSETS.coverHero,
  coverHeadline: "BexoraBD",
  coverSubhead: "Glow, Nurture, Connect.",
  ctaEnabled: true,
  ctaText: "Shop Now →",
  ctaBadge: "Authentic Bangladesh",
  savedFilters: [],
};

export const DEFAULT_BRAND_KIT: BrandKit = BEXORABD_BRAND_KIT;

export const AUTOTUNE_SCALE_OPTIONS: Array<{
  id: AutotuneScale;
  name: string;
  desc: string;
}> = [
  { id: "commercial_pop", name: "Commercial Pop", desc: "Bright balanced ad tuning" },
  { id: "luxury_warm", name: "Luxury Warm", desc: "Smooth velvet beauty tone" },
  { id: "bright_major", name: "Bright Major", desc: "Energetic Reels / TikTok lift" },
  { id: "deep_podcast", name: "Deep Podcast", desc: "Natural grounded male/narration" },
];

export const VOICE_MASTER_PRESETS: Array<{
  id: VoiceMasterPresetId;
  name: string;
  desc: string;
  warmth: number;
  presence: number;
  exciter: number;
  studioReverb: number;
  vocalDouble: number;
  deNoise: number;
  autotune: AutotuneSettings;
}> = [
  {
    id: "exact_original",
    name: "Exact Original",
    desc: "Bypass all EQ, FX, and tuning — preserves the exact uploaded or extracted audio tone.",
    warmth: 0,
    presence: 0,
    exciter: 0,
    studioReverb: 0,
    vocalDouble: 0,
    deNoise: 0,
    autotune: { enabled: false, gender: "auto", scale: "commercial_pop", retuneStrength: 0, formantShift: 0 },
  },
  {
    id: "studio_broadcast",
    name: "Studio Broadcast",
    desc: "Clean radio compression, crisp articulation, and gentle booth warmth.",
    warmth: 3,
    presence: 3,
    exciter: 35,
    studioReverb: 12,
    vocalDouble: 16,
    deNoise: 55,
    autotune: { enabled: true, gender: "auto", scale: "commercial_pop", retuneStrength: 35, formantShift: 0 },
  },
  {
    id: "velvet_beauty",
    name: "Velvet Beauty",
    desc: "Silky, intimate skincare & fashion female voice polish with airy top-end.",
    warmth: 4,
    presence: 2,
    exciter: 48,
    studioReverb: 22,
    vocalDouble: 24,
    deNoise: 50,
    autotune: { enabled: true, gender: "female", scale: "luxury_warm", retuneStrength: 42, formantShift: 1 },
  },
  {
    id: "tiktok_hype",
    name: "TikTok Hype",
    desc: "Punchy upfront promo voice built to cut through mobile speakers.",
    warmth: 1,
    presence: 5,
    exciter: 62,
    studioReverb: 10,
    vocalDouble: 28,
    deNoise: 60,
    autotune: { enabled: true, gender: "auto", scale: "bright_major", retuneStrength: 58, formantShift: 0.5 },
  },
  {
    id: "deep_cinema",
    name: "Deep Cinema",
    desc: "Rich chest resonance for luxury watches, menswear, and trailer storytelling.",
    warmth: 6,
    presence: 2,
    exciter: 24,
    studioReverb: 26,
    vocalDouble: 20,
    deNoise: 45,
    autotune: { enabled: true, gender: "male", scale: "deep_podcast", retuneStrength: 30, formantShift: -1.5 },
  },
  {
    id: "crisp_podcast",
    name: "Crisp Podcast",
    desc: "Balanced natural clarity with zero artificial sheen for reviews & education.",
    warmth: 2,
    presence: 3,
    exciter: 20,
    studioReverb: 6,
    vocalDouble: 8,
    deNoise: 65,
    autotune: { enabled: false, gender: "auto", scale: "deep_podcast", retuneStrength: 0, formantShift: 0 },
  },
];

export interface FilterPresetMeta {
  id: FilterPresetId;
  name: string;
  swatch: string;
  settings: Omit<FilterSettings, "preset" | "intensity">;
}

export const FILTER_PRESETS: FilterPresetMeta[] = [
  {
    id: "original",
    name: "Original",
    swatch: "linear-gradient(135deg,#3A3F4B,#1C2029)",
    settings: { brightness: 1.0, contrast: 1.0, saturation: 1.0, temperature: 0, fade: 0, vignette: 0, grain: 0 },
  },
  {
    id: "studio_crisp",
    name: "Studio Crisp",
    swatch: "linear-gradient(135deg,#F8FAFC,#CBD5E1 48%,#0F172A)",
    settings: { brightness: 1.04, contrast: 1.1, saturation: 1.08, temperature: 2, fade: 0.02, vignette: 0.14, grain: 0.04 },
  },
  {
    id: "golden_hour",
    name: "Golden Hour",
    swatch: "linear-gradient(135deg,#FDBA74,#F59E0B 50%,#78350F)",
    settings: { brightness: 1.05, contrast: 1.08, saturation: 1.16, temperature: 20, fade: 0.06, vignette: 0.2, grain: 0.07 },
  },
  {
    id: "noir_luxe",
    name: "Noir Luxe",
    swatch: "linear-gradient(135deg,#334155,#0F172A 55%,#020617)",
    settings: { brightness: 0.94, contrast: 1.24, saturation: 0.72, temperature: -6, fade: 0.04, vignette: 0.38, grain: 0.14 },
  },
  {
    id: "warm_film",
    name: "Warm Film",
    swatch: "linear-gradient(135deg,#FED7AA,#D97706 55%,#451A03)",
    settings: { brightness: 1.03, contrast: 1.04, saturation: 1.06, temperature: 14, fade: 0.11, vignette: 0.22, grain: 0.12 },
  },
  {
    id: "cool_editorial",
    name: "Cool Editorial",
    swatch: "linear-gradient(135deg,#BAE6FD,#0284C7 55%,#0C4A6E)",
    settings: { brightness: 1.02, contrast: 1.12, saturation: 0.96, temperature: -16, fade: 0.04, vignette: 0.18, grain: 0.06 },
  },
  {
    id: "vibrant_pop",
    name: "Vibrant Pop",
    swatch: "linear-gradient(135deg,#FB7185,#F97316 50%,#FACC15)",
    settings: { brightness: 1.06, contrast: 1.14, saturation: 1.32, temperature: 6, fade: 0, vignette: 0.1, grain: 0.02 },
  },
  {
    id: "matte_vintage",
    name: "Matte Vintage",
    swatch: "linear-gradient(135deg,#D6D3D1,#A8A29E 55%,#57534E)",
    settings: { brightness: 1.02, contrast: 0.92, saturation: 0.82, temperature: 10, fade: 0.2, vignette: 0.26, grain: 0.18 },
  },
];

export const DEFAULT_FILTER: FilterSettings = {
  preset: "studio_crisp",
  intensity: 0.9,
  ...FILTER_PRESETS[1].settings,
};

export interface TransitionMeta {
  id: TransitionType;
  name: string;
  tag: string;
}

export const TRANSITIONS: TransitionMeta[] = [
  { id: "zoom_punch", name: "Zoom Punch", tag: "Beat Hit" },
  { id: "whip_pan", name: "Whip Pan", tag: "Fast Kinetic" },
  { id: "film_burn", name: "Film Burn", tag: "Warm Flash" },
  { id: "glitch_flash", name: "Glitch Flash", tag: "Street Drop" },
  { id: "cross_dissolve", name: "Cross Dissolve", tag: "Luxury Soft" },
  { id: "slide_push", name: "Slide Push", tag: "Editorial" },
  { id: "morph_blur", name: "Morph Blur", tag: "Optical Pull" },
  { id: "iris_reveal", name: "Iris Reveal", tag: "Spotlight" },
];

export const LIVE_SCENE_MODES: Array<{
  id: LiveSceneMode;
  name: string;
  banglaName: string;
  desc: string;
}> = [
  {
    id: "none",
    name: "Standard Motion",
    banglaName: "সাধারণ মোশন",
    desc: "Clean smooth zoom or pan camera movement",
  },
  {
    id: "baby_play",
    name: "Baby Play & Smile",
    banglaName: "বেবি স্মাইল ও প্লে",
    desc: "Gentle playful bounce, warm sparkle bokeh, and joyful product pairing",
  },
  {
    id: "woman_model",
    name: "Woman Modeling",
    banglaName: "মহিলা মডেলিং",
    desc: "Editorial beauty pan, soft key-light shimmer, and voice-synced poise",
  },
  {
    id: "man_model",
    name: "Man Modeling",
    banglaName: "পুরুষ মডেলিং",
    desc: "Bold confident push-in, rim-light sweep, and commercial presence",
  },
  {
    id: "product_orbit",
    name: "Product 3D Float",
    banglaName: "প্রোডাক্ট থ্রি-ডি ফ্লোটিং",
    desc: "Studio pedestal float with voice-reactive glow & gleam",
  },
];

export interface VoiceOption {
  id: VoiceId;
  name: string;
  gender: "Female" | "Male";
  region: "Bangladeshi Bangla" | "Bangla (WB)" | "English (US)";
  engine: "free_local";
  baseModel: string;
  defaultRatePct: number;
  defaultPitchSt: number;
  defaultWarmth: number;
  defaultPresence: number;
  profile: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  {
    id: "bn-bd-nabanita-luxe",
    name: "নবনীতা · ঢাকা লাক্সারি (Nabanita Luxe)",
    gender: "Female",
    region: "Bangladeshi Bangla",
    engine: "free_local",
    baseModel: "bn-BD-NabanitaNeural",
    defaultRatePct: -4,
    defaultPitchSt: 0,
    defaultWarmth: 3,
    defaultPresence: 2,
    profile: "Poised, velvet Dhaka luxury beauty & skincare commercial · Offline",
  },
  {
    id: "bn-bd-mim-creator",
    name: "মিম · ট্রেন্ডিং রিলস (Mim Reels Creator)",
    gender: "Female",
    region: "Bangladeshi Bangla",
    engine: "free_local",
    baseModel: "bn-BD-NabanitaNeural",
    defaultRatePct: 10,
    defaultPitchSt: 1.8,
    defaultWarmth: 1,
    defaultPresence: 4,
    profile: "Bright, expressive Gen-Z Dhaka TikTok & fashion host · Offline",
  },
  {
    id: "bn-bd-tasnia-care",
    name: "তাসনিয়া · বেবি ও কেয়ার (Tasnia Warm)",
    gender: "Female",
    region: "Bangladeshi Bangla",
    engine: "free_local",
    baseModel: "bn-BD-NabanitaNeural",
    defaultRatePct: -2,
    defaultPitchSt: 0.7,
    defaultWarmth: 4,
    defaultPresence: 2,
    profile: "Gentle, smiling motherly tone for baby, food & family products · Offline",
  },
  {
    id: "bn-bd-pradeep-brand",
    name: "প্রদীপ · ব্র্যান্ড ভয়েস (Pradeep Studio)",
    gender: "Male",
    region: "Bangladeshi Bangla",
    engine: "free_local",
    baseModel: "bn-BD-PradeepNeural",
    defaultRatePct: -6,
    defaultPitchSt: -2.0,
    defaultWarmth: 4,
    defaultPresence: 3,
    profile: "Deep, authoritative Bangladeshi cinema & luxury brand voice · Offline",
  },
  {
    id: "bn-bd-rafi-promo",
    name: "রাফি · ফ্ল্যাশ অফার (Rafi Promo Host)",
    gender: "Male",
    region: "Bangladeshi Bangla",
    engine: "free_local",
    baseModel: "bn-BD-PradeepNeural",
    defaultRatePct: 12,
    defaultPitchSt: 1.2,
    defaultWarmth: 2,
    defaultPresence: 4,
    profile: "High-energy Dhaka e-commerce sale, gadget & menswear ad · Offline",
  },
  {
    id: "bn-bd-kabir-story",
    name: "কবীর · স্টোরিটেলিং (Kabir Calm)",
    gender: "Male",
    region: "Bangladeshi Bangla",
    engine: "free_local",
    baseModel: "bn-BD-PradeepNeural",
    defaultRatePct: -3,
    defaultPitchSt: -0.8,
    defaultWarmth: 3,
    defaultPresence: 2,
    profile: "Natural, trustworthy Dhaka creator review & documentary · Offline",
  },
  {
    id: "bn-IN-TanishaaNeural",
    name: "তানিশা · সফট এডিটোরিয়াল (Tanishaa)",
    gender: "Female",
    region: "Bangla (WB)",
    engine: "free_local",
    baseModel: "bn-IN-TanishaaNeural",
    defaultRatePct: 0,
    defaultPitchSt: 0,
    defaultWarmth: 2,
    defaultPresence: 2,
    profile: "Soft, bright editorial Bangla · Offline",
  },
  {
    id: "bn-IN-BashkarNeural",
    name: "ভাস্কর · ক্ল্যাসিক অ্যাড (Bashkar)",
    gender: "Male",
    region: "Bangla (WB)",
    engine: "free_local",
    baseModel: "bn-IN-BashkarNeural",
    defaultRatePct: 0,
    defaultPitchSt: 0,
    defaultWarmth: 2,
    defaultPresence: 2,
    profile: "Clear, bold Bangla ad host · Offline",
  },
  {
    id: "en-US-AriaNeural",
    name: "Aria (English US)",
    gender: "Female",
    region: "English (US)",
    engine: "free_local",
    baseModel: "en-US-AriaNeural",
    defaultRatePct: 0,
    defaultPitchSt: 0,
    defaultWarmth: 2,
    defaultPresence: 3,
    profile: "Modern e-commerce creator · Offline",
  },
  {
    id: "en-US-GuyNeural",
    name: "Guy (English US)",
    gender: "Male",
    region: "English (US)",
    engine: "free_local",
    baseModel: "en-US-GuyNeural",
    defaultRatePct: 2,
    defaultPitchSt: 0,
    defaultWarmth: 2,
    defaultPresence: 3,
    profile: "Energetic product launch host · Offline",
  },
];

export const VOICE_TONE_PRESETS = [
  {
    label: "ঢাকা প্রিমিয়াম",
    ratePct: -4,
    pitchSt: 0,
    style: "Warm, poised Bangladeshi Dhaka luxury skincare commercial voice",
  },
  {
    label: "উৎসাহী অফার",
    ratePct: 12,
    pitchSt: 1.5,
    style: "Energetic, exciting Bangladeshi e-commerce flash sale ad tone",
  },
  {
    label: "বেবি ও মম কেয়ার",
    ratePct: -2,
    pitchSt: 0.8,
    style: "Gentle, smiling, affectionate Bangladeshi voice for baby and family care",
  },
  {
    label: "ফ্যাশন মডেলিং",
    ratePct: 4,
    pitchSt: 0.5,
    style: "Confident modern Dhaka fashion editorial narrator",
  },
  {
    label: "গভীর স্টোরি",
    ratePct: -8,
    pitchSt: -1.5,
    style: "Calm, deep reflective Bangladeshi storytelling tone",
  },
];

export const BANGLA_SAMPLE_TEMPLATE = {
  coverHeadline: "গ্লো সিরাম কালেকশন",
  coverSubhead: "আজই অর্ডার করুন · ফ্রি ডেলিভারি",
  voiceId: "bn-bd-nabanita-luxe" as VoiceId,
  script:
    "আপনার ত্বকের প্রাকৃতিক উজ্জ্বলতা ফিরিয়ে আনতে এখন বাংলাদেশে BexoraBD-এর প্রিমিয়াম গ্লো সিরাম। আজই অর্ডার করুন আর পান সারা বাংলাদেশে দ্রুত ক্যাশ অন ডেলিভারি।",
  subtitles: [
    { start: 1.4, end: 4.0, text: "প্রাকৃতিক উজ্জ্বলতা ফিরিয়ে আনুন", highlightWord: "উজ্জ্বলতা" },
    { start: 4.0, end: 6.8, text: "BexoraBD প্রিমিয়াম গ্লো সিরাম", highlightWord: "BexoraBD" },
    { start: 6.8, end: 9.8, text: "আজই অর্ডার করুন · ক্যাশ অন ডেলিভারি", highlightWord: "অর্ডার" },
  ],
};

export const BANGLA_CATEGORY_TEMPLATES: Array<{
  id: string;
  label: string;
  font: BrandFont;
  liveMode: LiveSceneMode;
  voiceId: VoiceId;
  coverHeadline: string;
  coverSubhead: string;
  script: string;
  subtitles: Array<{ start: number; end: number; text: string; highlightWord?: string }>;
}> = [
  {
    id: "baby_care",
    label: "বেবি কেয়ার",
    font: "Hind Siliguri",
    liveMode: "baby_play",
    voiceId: "bn-bd-tasnia-care",
    coverHeadline: "অর্গানিক বেবি কেয়ার",
    coverSubhead: "সোনামণির নরম ত্বকের সুরক্ষা",
    script:
      "আপনার সোনামণির হাসি ও নরম ত্বকের জন্য নিরাপদ অর্গানিক বেবি কেয়ার লোশন। ক্ষতিকর কেমিক্যাল মুক্ত, প্রতিদিন নিশ্চিন্তে ব্যবহার করুন।",
    subtitles: [
      { start: 1.4, end: 4.0, text: "সোনামণির নরম ত্বকের যত্ন", highlightWord: "সোনামণির" },
      { start: 4.0, end: 6.8, text: "১০০% নিরাপদ অর্গানিক ফর্মুলা", highlightWord: "অর্গানিক" },
      { start: 6.8, end: 9.8, text: "আজই অর্ডার করুন BexoraBD-তে", highlightWord: "BexoraBD" },
    ],
  },
  {
    id: "skincare_woman",
    label: "স্কিনকেয়ার মডেল",
    font: "Hind Siliguri",
    liveMode: "woman_model",
    voiceId: "bn-bd-nabanita-luxe",
    coverHeadline: "লাক্সারি স্কিনকেয়ার",
    coverSubhead: "৭ দিনে দৃশ্যমান গ্লো",
    script:
      "ত্বকের সতেজতা ও প্রাকৃতিক লাবণ্য ধরে রাখতে বেছে নিন BexoraBD-এর অথেনটিক স্কিনকেয়ার সিরাম। আসল পণ্যের নিশ্চয়তা সরাসরি আপনার দরজায়।",
    subtitles: [
      { start: 1.4, end: 4.0, text: "সতেজ ও উজ্জ্বল ত্বকের গোপন রহস্য", highlightWord: "উজ্জ্বল" },
      { start: 4.0, end: 6.8, text: "অথেনটিক প্রিমিয়াম স্কিনকেয়ার", highlightWord: "অথেনটিক" },
      { start: 6.8, end: 9.8, text: "এখনই ইনবক্স বা অর্ডার করুন", highlightWord: "অর্ডার" },
    ],
  },
  {
    id: "mens_tech",
    label: "গ্যাজেট ও মেনস",
    font: "Anek Bangla",
    liveMode: "man_model",
    voiceId: "bn-bd-rafi-promo",
    coverHeadline: "স্মার্ট টেক ও লাইফস্টাইল",
    coverSubhead: "এক্সক্লুসিভ লঞ্চ অফার",
    script:
      "স্মার্ট স্টাইল আর সেরা পারফরম্যান্সের জন্য BexoraBD নিয়ে এলো নতুন প্রিমিয়াম গ্যাজেট কালেকশন। সীমিত সময়ের অফারে আজই সংগ্রহ করুন।",
    subtitles: [
      { start: 1.4, end: 3.9, text: "আপনার স্টাইলকে করুন আরও স্মার্ট", highlightWord: "স্মার্ট" },
      { start: 3.9, end: 6.7, text: "সেরা মানের গ্যাজেট কালেকশন", highlightWord: "গ্যাজেট" },
      { start: 6.7, end: 9.6, text: "সীমিত সময়ের ফ্ল্যাশ অফার", highlightWord: "ফ্ল্যাশ অফার" },
    ],
  },
];

export const FONT_OPTIONS: Array<{ value: string; label: string; group: string }> = [
  { value: "Hind Siliguri", label: "Hind Siliguri (বাংলা · Modern)", group: "Bangla" },
  { value: "Anek Bangla", label: "Anek Bangla (বাংলা · Bold Ads)", group: "Bangla" },
  { value: "Noto Sans Bengali", label: "Noto Sans Bengali (বাংলা · Clean)", group: "Bangla" },
  { value: "Tiro Bangla", label: "Tiro Bangla (বাংলা · Editorial)", group: "Bangla" },
  { value: "Outfit", label: "Outfit (Modern Geometric)", group: "English" },
  { value: "Plus Jakarta Sans", label: "Plus Jakarta Sans (Clean UI)", group: "English" },
  { value: "Playfair Display", label: "Playfair Display (Luxury Serif)", group: "English" },
  { value: "Barlow Condensed", label: "Barlow Condensed (Bold Reels)", group: "English" },
];

export interface MusicTrackMeta {
  id: Exclude<MusicTrackId, "none" | "custom">;
  name: string;
  genre: string;
  bpm: number;
  baseFreq: number;
  chords: number[][];
  kickPattern: number[];
  snarePattern: number[];
  hatPattern: number[];
  bassPattern: number[];
}

export const BUILT_IN_TRACKS: MusicTrackMeta[] = [
  {
    id: "minimal_pulse",
    name: "Minimal Pulse",
    genre: "Modern Tech & Clean Ad",
    bpm: 112,
    baseFreq: 55,
    chords: [
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [196, 246.94, 293.66],
      [164.81, 196, 246.94],
    ],
    kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatPattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
    bassPattern: [0, 0, 0, 3, 0, 0, 5, 0, 0, 0, 0, 3, 7, 0, 5, 0],
  },
  {
    id: "luxury_groove",
    name: "Luxury Groove",
    genre: "Skincare & Boutique",
    bpm: 98,
    baseFreq: 49,
    chords: [
      [196, 246.94, 293.66, 369.99],
      [164.81, 196, 246.94, 293.66],
      [146.83, 185, 220, 277.18],
      [174.61, 220, 261.63, 329.63],
    ],
    kickPattern: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    bassPattern: [0, 0, 0, 0, 0, 0, 7, 0, 5, 0, 0, 0, 3, 0, 0, 0],
  },
  {
    id: "upbeat_retail",
    name: "Upbeat Retail",
    genre: "Flash Sale & TikTok",
    bpm: 124,
    baseFreq: 65.41,
    chords: [
      [261.63, 329.63, 392],
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [196, 246.94, 293.66],
    ],
    kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snarePattern: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
    hatPattern: [1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1],
    bassPattern: [0, 0, 7, 0, 5, 0, 3, 0, 0, 0, 7, 0, 12, 0, 7, 0],
  },
  {
    id: "bass_drop",
    name: "Bass Drop",
    genre: "Streetwear & Bold Promo",
    bpm: 128,
    baseFreq: 43.65,
    chords: [
      [174.61, 207.65, 261.63],
      [155.56, 196, 233.08],
      [138.59, 174.61, 207.65],
      [130.81, 155.56, 196],
    ],
    kickPattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],
    snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hatPattern: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
    bassPattern: [0, 0, 0, 12, 0, 0, 7, 0, 0, 0, 0, 10, 0, 7, 5, 0],
  },
  {
    id: "ambient_atelier",
    name: "Ambient Atelier",
    genre: "Baby Care & Soft Story",
    bpm: 84,
    baseFreq: 55,
    chords: [
      [220, 277.18, 329.63, 415.3],
      [185, 220, 277.18, 329.63],
      [146.83, 185, 220, 277.18],
      [164.81, 207.65, 246.94, 329.63],
    ],
    kickPattern: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snarePattern: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatPattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    bassPattern: [0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0],
  },
];

export const BASS_EQ_PRESETS: Array<{ name: string; values: Omit<BassEqSettings, "presetName"> }> = [
  {
    name: "Flat Studio",
    values: { subBass: 0, punchBass: 0, midClarity: 0, trebleAir: 0, drive: 0, compressorEnabled: false },
  },
  {
    name: "Deep Sub Reel",
    values: { subBass: 6, punchBass: 4, midClarity: -1, trebleAir: 2, drive: 16, compressorEnabled: true },
  },
  {
    name: "TikTok Punch",
    values: { subBass: 8, punchBass: 7, midClarity: 2, trebleAir: 4, drive: 26, compressorEnabled: true },
  },
  {
    name: "Warm Analog",
    values: { subBass: 4, punchBass: 3, midClarity: 0, trebleAir: 1, drive: 14, compressorEnabled: true },
  },
  {
    name: "Vocal Focus",
    values: { subBass: -2, punchBass: 0, midClarity: 4, trebleAir: 3, drive: 6, compressorEnabled: true },
  },
];

export const SUBTITLE_STYLES: Array<{ id: SubtitleStyleId; name: string; desc: string }> = [
  { id: "kinetic", name: "Kinetic Highlight", desc: "Bold punchy word pop" },
  { id: "editorial", name: "Editorial Serif", desc: "Clean luxury magazine" },
  { id: "boxed", name: "Boxed Caption", desc: "High-contrast readable" },
  { id: "underline", name: "Accent Underline", desc: "Minimal brand bar" },
  { id: "minimal", name: "Minimal Clean", desc: "Subtle lower-third" },
];

export const ASPECT_RATIO_DIMENSIONS: Record<AspectRatio, { label: string; platform: string; w: number; h: number }> = {
  "9:16": { label: "9:16", platform: "Reels / TikTok / Shorts", w: 1080, h: 1920 },
  "4:5": { label: "4:5", platform: "Instagram & FB Feed", w: 1080, h: 1350 },
  "1:1": { label: "1:1", platform: "Square Catalog Ad", w: 1080, h: 1080 },
  "16:9": { label: "16:9", platform: "YouTube & Hero Banner", w: 1920, h: 1080 },
};

export const EXPORT_RESOLUTION_SCALE: Record<ExportResolution, { label: string; desc: string; multiplier: number }> = {
  "720p": { label: "720p HD", desc: "Fast WhatsApp & preview", multiplier: 0.6667 },
  "1080p": { label: "1080p Full HD", desc: "Recommended Reels / TikTok", multiplier: 1.0 },
  "4k": { label: "4K Ultra HD", desc: "Maximum ad clarity", multiplier: 2.0 },
};

export const AD_CAMPAIGN_PRESETS: AdPresetBundle[] = [
  {
    id: "ad-bexora-hero",
    name: "BexoraBD Hero Launch",
    category: "Brand Launch",
    tagline: "Official logo, hero cover & studio color grade",
    aspectRatio: "9:16",
    brandKit: BEXORABD_BRAND_KIT,
    filterPreset: "studio_crisp",
    musicTrackId: "minimal_pulse",
    bassPresetName: "Deep Sub Reel",
    subtitleStyle: "kinetic",
    liveMode: "product_orbit",
    voiceId: "bn-bd-nabanita-luxe",
    voiceToneStyle: "Warm, poised Bangladeshi Dhaka commercial voice",
    voiceMasterPreset: "exact_original",
    autotune: { enabled: false, gender: "female", scale: "commercial_pop", retuneStrength: 0, formantShift: 0 },
    script:
      "BexoraBD-তে স্বাগতম। স্কিনকেয়ার, বেবি কেয়ার ও স্মার্ট গ্যাজেটের বিশ্বস্ত অনলাইন ঠিকানা। আজই অর্ডার করুন।",
    subtitles: [
      { start: 1.6, end: 4.2, text: "BexoraBD-তে স্বাগতম", highlightWord: "BexoraBD" },
      { start: 4.2, end: 7.0, text: "স্কিনকেয়ার · বেবি কেয়ার · গ্যাজেট", highlightWord: "স্কিনকেয়ার" },
      { start: 7.0, end: 9.8, text: "আজই অর্ডার করুন · দ্রুত ডেলিভারি", highlightWord: "অর্ডার" },
    ],
  },
  {
    id: "ad-bexora-baby",
    name: "BexoraBD Baby Care Reel",
    category: "Baby & Mom",
    tagline: "Soft joyful pacing with gentle warm audio",
    aspectRatio: "9:16",
    brandKit: {
      ...BEXORABD_BRAND_KIT,
      coverImageUrl: BEXORABD_ASSETS.coverHero,
      coverHeadline: "Organic Baby Care",
      coverSubhead: "Gentle Protection Every Day",
      ctaText: "Order Now →",
    },
    filterPreset: "warm_film",
    musicTrackId: "ambient_atelier",
    bassPresetName: "Warm Analog",
    subtitleStyle: "editorial",
    liveMode: "baby_play",
    voiceId: "bn-bd-tasnia-care",
    voiceToneStyle: "Gentle, smiling Bangladeshi voice for baby and family care",
    voiceMasterPreset: "velvet_beauty",
    autotune: { enabled: true, gender: "female", scale: "luxury_warm", retuneStrength: 32, formantShift: 0.5 },
    script:
      "সোনামণির নরম ত্বকের জন্য নিরাপদ অর্গানিক বেবি কেয়ার। প্রতিদিনের যত্নে BexoraBD থাকছে আপনার পাশে।",
    subtitles: [
      { start: 1.6, end: 4.3, text: "সোনামণির নরম ত্বকের সুরক্ষা", highlightWord: "সোনামণির" },
      { start: 4.3, end: 7.2, text: "নিরাপদ অর্গানিক বেবি কেয়ার", highlightWord: "অর্গানিক" },
      { start: 7.2, end: 10.0, text: "অর্ডার করুন BexoraBD-তে", highlightWord: "BexoraBD" },
    ],
  },
  {
    id: "ad-bexora-flash",
    name: "BexoraBD Flash Sale",
    category: "Promo Ad",
    tagline: "High-energy TikTok/Reels hook with punchy bass",
    aspectRatio: "9:16",
    brandKit: {
      ...BEXORABD_BRAND_KIT,
      coverImageUrl: BEXORABD_ASSETS.coverEmblem,
      coverHeadline: "Flash Offer Live",
      coverSubhead: "Limited Stock · Shop Fast",
      ctaText: "Grab Offer →",
    },
    filterPreset: "vibrant_pop",
    musicTrackId: "upbeat_retail",
    bassPresetName: "TikTok Punch",
    subtitleStyle: "boxed",
    liveMode: "man_model",
    voiceId: "bn-bd-rafi-promo",
    voiceToneStyle: "Energetic Bangladeshi flash sale ad host",
    voiceMasterPreset: "tiktok_hype",
    autotune: { enabled: true, gender: "male", scale: "bright_major", retuneStrength: 48, formantShift: 0 },
    script:
      "BexoraBD-তে চলছে ধামাকা ফ্ল্যাশ অফার! সীমিত স্টক শেষ হওয়ার আগেই আজই অর্ডার করুন।",
    subtitles: [
      { start: 1.6, end: 4.0, text: "ধামাকা ফ্ল্যাশ অফার চলছে!", highlightWord: "ফ্ল্যাশ অফার" },
      { start: 4.0, end: 6.8, text: "সীমিত স্টক · সারা দেশে ডেলিভারি", highlightWord: "সীমিত স্টক" },
      { start: 6.8, end: 9.6, text: "এখনই অর্ডার করুন BexoraBD", highlightWord: "BexoraBD" },
    ],
  },
];

export const EXTRACTED_AUDIO_PRESETS: ExtractedAudioPreset[] = [
  {
    id: "extracted-voice-1",
    name: "Original Caller (BN)",
    banglaName: "কলার ভয়েস ১ (বাংলা · অরিজিনাল)",
    category: "Commercial IVR",
    gender: "Female",
    durationSec: 14.63,
    audioUrl: "/assets/audio/sample_voice_1_caller_bn.mp3",
    script: "স্বাগতম। আপনার পছন্দের প্রোডাক্ট ও সেবা সম্পর্কে জানতে আমাদের সাথেই থাকুন।",
    subtitles: [
      { start: 0, end: 4.8, text: "স্বাগতম! আমাদের সেবায় আপনাকে জানাই আন্তরিক শুভেচ্ছা", highlightWord: "স্বাগতম" },
      { start: 4.8, end: 9.8, text: "আপনার পছন্দের প্রোডাক্ট অর্ডার করুন সহজেই", highlightWord: "অর্ডার" },
      { start: 9.8, end: 14.6, text: "আমাদের সাথে থাকার জন্য ধন্যবাদ", highlightWord: "ধন্যবাদ" },
    ],
  },
  {
    id: "extracted-voice-2",
    name: "Corporate Studio (EN)",
    banglaName: "কর্পোরেট স্টুডিও (ইংরেজি · অরিজিনাল)",
    category: "Corporate",
    gender: "Female",
    durationSec: 32.84,
    audioUrl: "/assets/audio/sample_voice_2_corporate_en.mp3",
    script: "Welcome. Thank you for connecting with us. Our team is committed to delivering authentic quality and fast service.",
    subtitles: [
      { start: 0, end: 6.5, text: "Welcome — thank you for reaching out", highlightWord: "Welcome" },
      { start: 6.5, end: 14.0, text: "Authentic quality and reliable care", highlightWord: "Authentic" },
      { start: 14.0, end: 22.0, text: "We are ready to assist you every step", highlightWord: "assist" },
    ],
  },
  {
    id: "extracted-voice-3",
    name: "Male Brand Promo (BN)",
    banglaName: "পুরুষ ব্র্যান্ড প্রোমো (বাংলা · অরিজিনাল)",
    category: "Promo",
    gender: "Male",
    durationSec: 27.95,
    audioUrl: "/assets/audio/sample_voice_3_male_bn.mp3",
    script: "প্রিমিয়াম কোয়ালিটি আর বিশ্বস্ত সেবার নিশ্চয়তা নিয়ে আমরা আছি আপনার পাশে।",
    subtitles: [
      { start: 0, end: 7.0, text: "প্রিমিয়াম কোয়ালিটি ও বিশ্বস্ত সেবা", highlightWord: "প্রিমিয়াম" },
      { start: 7.0, end: 15.0, text: "আজই বেছে নিন আপনার সেরা পছন্দ", highlightWord: "পছন্দ" },
      { start: 15.0, end: 24.0, text: "সারা বাংলাদেশে দ্রুত ডেলিভারি", highlightWord: "ডেলিভারি" },
    ],
  },
  {
    id: "extracted-voice-4",
    name: "Business Support (BN)",
    banglaName: "বিজনেস সাপোর্ট (বাংলা · অরিজিনাল)",
    category: "Business",
    gender: "Female",
    durationSec: 27.95,
    audioUrl: "/assets/audio/sample_voice_4_business_bn.mp3",
    script: "আপনার যেকোনো প্রয়োজনে আমাদের টিম সবসময় পাশে আছে। দ্রুত সমাধানের জন্য যোগাযোগ করুন।",
    subtitles: [
      { start: 0, end: 7.0, text: "আপনার প্রয়োজনে আমরা সবসময় পাশে আছি", highlightWord: "সবসময়" },
      { start: 7.0, end: 15.0, text: "দ্রুত ও নির্ভরযোগ্য সাপোর্ট সেবা", highlightWord: "নির্ভরযোগ্য" },
      { start: 15.0, end: 24.0, text: "যেকোনো সময় যোগাযোগ করুন", highlightWord: "যোগাযোগ" },
    ],
  },
  {
    id: "extracted-voice-5",
    name: "Online Store Greeting (BN)",
    banglaName: "অনলাইন স্টোর গ্রিটিং (বাংলা · অরিজিনাল)",
    category: "E-Commerce",
    gender: "Female",
    durationSec: 30.04,
    audioUrl: "/assets/audio/sample_voice_5_store_bn.mp3",
    script: "আমাদের অনলাইন স্টোরে আপনাকে স্বাগতম। নতুন কালেকশন দেখতে ও অর্ডার করতে আমাদের সাথে থাকুন।",
    subtitles: [
      { start: 0, end: 7.5, text: "অনলাইন স্টোরে আপনাকে স্বাগতম", highlightWord: "স্বাগতম" },
      { start: 7.5, end: 16.0, text: "নতুন কালেকশন এখন হাতের নাগালে", highlightWord: "কালেকশন" },
      { start: 16.0, end: 26.0, text: "নিশ্চিন্তে অর্ডার করুন আজই", highlightWord: "অর্ডার" },
    ],
  },
  {
    id: "extracted-male-story",
    name: "Deep Male Story (BN)",
    banglaName: "গভীর স্টোরিটেলিং পুরুষ (বাংলা · অরিজিনাল)",
    category: "Storytelling",
    gender: "Male",
    durationSec: 34.35,
    audioUrl: "/assets/audio/extracted_male_story_bn.mp3",
    script: "জীবনের প্রতিটি সুন্দর মুহূর্তকে ধরে রাখুন প্রশান্তি ও ভালোবাসার সাথে।",
    subtitles: [
      { start: 0, end: 8.5, text: "জীবনের প্রতিটি সুন্দর মুহূর্ত", highlightWord: "সুন্দর" },
      { start: 8.5, end: 18.0, text: "প্রশান্তি ও ভালোবাসার গল্প", highlightWord: "ভালোবাসার" },
      { start: 18.0, end: 28.0, text: "নিজের মতো করে বাঁচুন প্রতিদিন", highlightWord: "প্রতিদিন" },
    ],
  },
  {
    id: "extracted-female-life",
    name: "Warm Female Lifestyle (BN)",
    banglaName: "লাইফস্টাইল নারী ভয়েস (বাংলা · অরিজিনাল)",
    category: "Lifestyle",
    gender: "Female",
    durationSec: 38.64,
    audioUrl: "/assets/audio/extracted_female_life_bn.mp3",
    script: "জীবন সুন্দর, ভীষণ সুন্দর। নিজেকে সময় দিন, আর প্রতিটি দিন উপভোগ করুন।",
    subtitles: [
      { start: 0, end: 9.0, text: "জীবন সুন্দর, ভীষণ সুন্দর", highlightWord: "ভীষণ সুন্দর" },
      { start: 9.0, end: 19.0, text: "নিজেকে সময় দিন একটু চিল করুন", highlightWord: "চিল" },
      { start: 19.0, end: 30.0, text: "প্রতিটি মুহূর্ত উপভোগ করুন", highlightWord: "উপভোগ" },
    ],
  },
];

export function getExportDimensions(
  ratio: AspectRatio,
  resolution: ExportResolution
): { width: number; height: number } {
  const base = ASPECT_RATIO_DIMENSIONS[ratio];
  const scale = EXPORT_RESOLUTION_SCALE[resolution].multiplier;
  const width = Math.max(2, Math.round((base.w * scale) / 2) * 2);
  const height = Math.max(2, Math.round((base.h * scale) / 2) * 2);
  return { width, height };
}
