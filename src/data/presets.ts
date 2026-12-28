import type {
  AspectRatio,
  BassEqSettings,
  BrandKit,
  ClipItem,
  ExportResolution,
  FilterPresetId,
  FilterSettings,
  MusicTrackId,
  SubtitleCue,
  SubtitleStyleId,
  TransitionType,
  VoiceId,
} from "../types";

export const SAMPLE_ASSETS = {
  cover: "/src/assets/images/reel_cover_serum_1798444748167.jpg",
  texture: "/src/assets/images/reel_clip_texture_1798444749519.jpg",
  unbox: "/src/assets/images/reel_clip_unbox_1798444748228.jpg",
  lifestyle: "/src/assets/images/reel_clip_lifestyle_1798444750528.jpg",
};

export const INITIAL_CLIPS: ClipItem[] = [
  {
    id: "clip-1",
    name: "Serum Bottle Hero",
    kind: "image",
    src: SAMPLE_ASSETS.cover,
    duration: 3.0,
    motion: "zoom-in",
    transitionOut: "zoom_punch",
    transitionDuration: 0.55,
  },
  {
    id: "clip-2",
    name: "Golden Oil Texture",
    kind: "image",
    src: SAMPLE_ASSETS.texture,
    duration: 3.0,
    motion: "pan-right",
    transitionOut: "whip_pan",
    transitionDuration: 0.5,
  },
  {
    id: "clip-3",
    name: "Packaging Reveal",
    kind: "image",
    src: SAMPLE_ASSETS.unbox,
    duration: 3.0,
    motion: "zoom-out",
    transitionOut: "film_burn",
    transitionDuration: 0.6,
  },
  {
    id: "clip-4",
    name: "Sunlit Water Finish",
    kind: "image",
    src: SAMPLE_ASSETS.lifestyle,
    duration: 3.2,
    motion: "zoom-in",
    transitionOut: "cross_dissolve",
    transitionDuration: 0.5,
  },
];

export const INITIAL_SUBTITLES: SubtitleCue[] = [
  {
    id: "sub-1",
    start: 1.4,
    end: 4.1,
    text: "Meet the radiance drop everyone is talking about.",
    highlightWord: "radiance",
  },
  {
    id: "sub-2",
    start: 4.1,
    end: 7.2,
    text: "Cold-pressed botanical lipids for instant glass glow.",
    highlightWord: "glass",
  },
  {
    id: "sub-3",
    start: 7.2,
    end: 10.3,
    text: "Crafted in small batches. Wrapped in matte stone.",
    highlightWord: "small",
  },
  {
    id: "sub-4",
    start: 10.3,
    end: 13.6,
    text: "Shop the limited launch today with free shipping.",
    highlightWord: "limited",
  },
];

export const DEFAULT_BRAND_KIT: BrandKit = {
  id: "kit-default",
  name: "Solis Botanicals",
  primaryColor: "#FF5C35",
  secondaryColor: "#F4EDE2",
  font: "Outfit",
  logoUrl: null,
  logoPosition: "top-right",
  logoScale: 0.16,
  logoOpacity: 0.92,
  logoEnabled: true,
  coverEnabled: true,
  coverDuration: 1.4,
  coverImageUrl: SAMPLE_ASSETS.cover,
  coverHeadline: "Luminous Repair Serum",
  coverSubhead: "Limited Edition Drop · 20% Off First Order",
  savedFilters: [],
};

export interface FilterPresetMeta {
  id: FilterPresetId;
  name: string;
  description: string;
  swatch: string;
  settings: Omit<FilterSettings, "preset" | "intensity">;
}

export const FILTER_PRESETS: FilterPresetMeta[] = [
  {
    id: "original",
    name: "Original",
    description: "Unprocessed natural color",
    swatch: "linear-gradient(135deg, #2d2f36 0%, #5b606e 100%)",
    settings: { brightness: 1, contrast: 1, saturation: 1, temperature: 0, fade: 0, vignette: 0, grain: 0 },
  },
  {
    id: "studio_crisp",
    name: "Studio Crisp",
    description: "High-clarity commercial contrast",
    swatch: "linear-gradient(135deg, #1b222c 0%, #8ea4bf 100%)",
    settings: { brightness: 1.05, contrast: 1.18, saturation: 1.08, temperature: -4, fade: 0, vignette: 0.15, grain: 0.04 },
  },
  {
    id: "golden_hour",
    name: "Golden Hour",
    description: "Warm sunlit luxury glow",
    swatch: "linear-gradient(135deg, #70411a 0%, #e5a95d 100%)",
    settings: { brightness: 1.06, contrast: 1.12, saturation: 1.22, temperature: 22, fade: 0.04, vignette: 0.22, grain: 0.08 },
  },
  {
    id: "noir_luxe",
    name: "Noir Luxe",
    description: "Editorial monochrome contrast",
    swatch: "linear-gradient(135deg, #0e0e10 0%, #7d7e85 100%)",
    settings: { brightness: 1.0, contrast: 1.32, saturation: 0.05, temperature: 0, fade: 0.05, vignette: 0.35, grain: 0.14 },
  },
  {
    id: "warm_film",
    name: "Warm Film",
    description: "Analog 35mm skin & amber tones",
    swatch: "linear-gradient(135deg, #5e382e 0%, #d49c79 100%)",
    settings: { brightness: 1.02, contrast: 1.08, saturation: 0.94, temperature: 16, fade: 0.1, vignette: 0.25, grain: 0.18 },
  },
  {
    id: "cool_editorial",
    name: "Cool Editorial",
    description: "Clean architectural slate grade",
    swatch: "linear-gradient(135deg, #182736 0%, #7da4c2 100%)",
    settings: { brightness: 1.03, contrast: 1.15, saturation: 0.88, temperature: -20, fade: 0.06, vignette: 0.18, grain: 0.06 },
  },
  {
    id: "vibrant_pop",
    name: "Vibrant Pop",
    description: "Punchy color for TikTok & Reels",
    swatch: "linear-gradient(135deg, #a62d1f 0%, #ff8b3d 100%)",
    settings: { brightness: 1.06, contrast: 1.24, saturation: 1.42, temperature: 8, fade: 0, vignette: 0.12, grain: 0.02 },
  },
  {
    id: "matte_vintage",
    name: "Matte Vintage",
    description: "Lifted shadows with soft grain",
    swatch: "linear-gradient(135deg, #3c3a32 0%, #a69c84 100%)",
    settings: { brightness: 1.04, contrast: 0.92, saturation: 0.78, temperature: 10, fade: 0.2, vignette: 0.28, grain: 0.22 },
  },
];

export const DEFAULT_FILTER: FilterSettings = {
  preset: "golden_hour",
  intensity: 0.85,
  brightness: 1.06,
  contrast: 1.12,
  saturation: 1.22,
  temperature: 22,
  fade: 0.04,
  vignette: 0.22,
  grain: 0.08,
};

export interface TransitionMeta {
  id: TransitionType;
  name: string;
  tag: string;
}

export const TRANSITIONS: TransitionMeta[] = [
  { id: "zoom_punch", name: "Zoom Punch", tag: "AI Beat Hit" },
  { id: "whip_pan", name: "Whip Pan", tag: "Fast Kinetic" },
  { id: "film_burn", name: "Film Burn", tag: "Warm Flash" },
  { id: "glitch_flash", name: "Glitch Flash", tag: "Street Drop" },
  { id: "cross_dissolve", name: "Cross Dissolve", tag: "Luxury Soft" },
  { id: "slide_push", name: "Slide Push", tag: "Editorial" },
  { id: "morph_blur", name: "Morph Blur", tag: "Optical Pull" },
  { id: "iris_reveal", name: "Iris Reveal", tag: "Spotlight" },
];

export const LIVE_SCENE_MODES: Array<{
  id: import("../types").LiveSceneMode;
  name: string;
  banglaName: string;
  desc: string;
}> = [
  {
    id: "none",
    name: "Standard Motion",
    banglaName: "সাধারণ মোশন",
    desc: "Clean zoom/pan camera move",
  },
  {
    id: "baby_play",
    name: "Baby Smile & Play + Product",
    banglaName: "শিশুর হাসি ও খেলার লাইভ দৃশ্য",
    desc: "Playful joyful bounce, warm golden sparkles & floating product duo",
  },
  {
    id: "woman_model",
    name: "Woman Product Modeling",
    banglaName: "নারী মডেলিং ও বিউটি",
    desc: "2.5D runway sway, soft beauty rim-glow & foreground product showcase",
  },
  {
    id: "man_model",
    name: "Man Lifestyle Modeling",
    banglaName: "পুরুষ মডেলিং ও স্মার্ট লুক",
    desc: "Dynamic parallax angle, bold specular sweep & voice-synced product pop",
  },
  {
    id: "product_orbit",
    name: "3D Product Levitation",
    banglaName: "প্রোডাক্ট থ্রি-ডি ফ্লোটিং",
    desc: "Studio pedestal float with voice-reactive glow & gleam",
  },
];

export interface VoiceOption {
  id: VoiceId;
  name: string;
  gender: "Female" | "Male";
  region: "Bangladeshi Bangla" | "Bangla (WB)" | "English (US)";
  engine: "free_local" | "gemini";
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
    profile: "Poised, velvet Dhaka luxury beauty & skincare commercial · Free",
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
    profile: "Bright, expressive Gen-Z Dhaka TikTok & fashion host · Free",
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
    profile: "Gentle, smiling motherly tone for baby, food & family products · Free",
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
    profile: "Deep, authoritative Bangladeshi cinema & luxury brand voice · Free",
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
    profile: "High-energy Dhaka e-commerce sale, gadget & menswear ad · Free",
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
    profile: "Natural, trustworthy Dhaka creator review & documentary · Free",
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
    profile: "Soft, bright editorial Bangla · Free",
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
    profile: "Clear, bold Bangla ad host · Free",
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
    profile: "Modern e-commerce creator · Free",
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
    profile: "Energetic product launch host · Free",
  },
  {
    id: "Kore",
    name: "Kore",
    gender: "Female",
    region: "English (US)",
    engine: "gemini",
    baseModel: "Kore",
    defaultRatePct: 0,
    defaultPitchSt: 0,
    defaultWarmth: 2,
    defaultPresence: 3,
    profile: "Studio commercial · Optional Gemini API",
  },
  {
    id: "Puck",
    name: "Puck",
    gender: "Male",
    region: "English (US)",
    engine: "gemini",
    baseModel: "Puck",
    defaultRatePct: 0,
    defaultPitchSt: 0,
    defaultWarmth: 2,
    defaultPresence: 3,
    profile: "Upbeat host · Optional Gemini API",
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
    style: "Stylish, confident Dhaka fashion and beauty reel presenter",
  },
  {
    label: "গভীর ব্র্যান্ড ভয়েস",
    ratePct: -8,
    pitchSt: -2.2,
    style: "Deep, authoritative Bangladeshi brand film narrator",
  },
  {
    label: "Energetic Promo",
    ratePct: 10,
    pitchSt: 1.0,
    style: "Upbeat, exciting e-commerce social ad voice with crisp emphasis on benefits",
  },
];

export const BANGLA_SAMPLE_TEMPLATE = {
  coverHeadline: "লাক্সারি গ্লো সিরাম",
  coverSubhead: "সীমিত অফার · আজই অর্ডার করলে ২০% ছাড়",
  voiceId: "bn-bd-nabanita-luxe" as VoiceId,
  script:
    "ত্বকের আসল উজ্জ্বলতা ফিরে পেতে চান? নিয়ে এলাম আমাদের নতুন প্রিমিয়াম গ্লো সিরাম। প্রাকৃতিক উপাদানে তৈরি, যা প্রথম ব্যবহারেই দেবে সতেজ ও মসৃণ ত্বক। আজই অর্ডার করুন আর পান ফ্রি হোম ডেলিভারি।",
  subtitles: [
    { start: 1.4, end: 4.1, text: "ত্বকের আসল উজ্জ্বলতা ফিরে পেতে চান?", highlightWord: "উজ্জ্বলতা" },
    { start: 4.1, end: 7.1, text: "নিয়ে এলাম আমাদের প্রিমিয়াম গ্লো সিরাম।", highlightWord: "প্রিমিয়াম" },
    { start: 7.1, end: 10.2, text: "প্রথম ব্যবহারেই দেবে সতেজ ও মসৃণ ত্বক।", highlightWord: "সতেজ" },
    { start: 10.2, end: 13.6, text: "আজই অর্ডার করুন · ফ্রি হোম ডেলিভারি।", highlightWord: "অর্ডার" },
  ],
};

export const BANGLA_CATEGORY_TEMPLATES: Array<{
  id: string;
  label: string;
  liveMode: import("../types").LiveSceneMode;
  voiceId: VoiceId;
  font: import("../types").BrandFont;
  coverHeadline: string;
  coverSubhead: string;
  script: string;
  subtitles: Array<{ start: number; end: number; text: string; highlightWord: string }>;
}> = [
  {
    id: "baby",
    label: "শিশুর হাসি ও প্রোডাক্ট",
    liveMode: "baby_play",
    voiceId: "bn-bd-tasnia-care",
    font: "Anek Bangla",
    coverHeadline: "সোনামণির নিরাপদ আনন্দ",
    coverSubhead: "১০০% বেবি-সেফ কোমল যত্ন · সারা বাংলাদেশে হোম ডেলিভারি",
    script:
      "আপনার সোনামণির হাসিই তো আপনার সবচেয়ে বড় আনন্দ! তাই নিয়ে এলাম শতভাগ নিরাপদ ও নরম বেবি প্রোডাক্ট। খেলাধুলা আর যত্নে শিশু থাকবে সারাক্ষণ হাসিখুশি ও আরামে। আজই অর্ডার করুন বিশেষ ছাড়ে!",
    subtitles: [
      { start: 1.4, end: 4.2, text: "আপনার সোনামণির হাসিই সবচেয়ে বড় আনন্দ!", highlightWord: "হাসিই" },
      { start: 4.2, end: 7.2, text: "শতভাগ নিরাপদ ও কোমল বেবি প্রোডাক্ট।", highlightWord: "নিরাপদ" },
      { start: 7.2, end: 10.3, text: "খেলাধুলায় শিশু থাকবে হাসিখুশি ও আরামে।", highlightWord: "হাসিখুশি" },
      { start: 10.3, end: 13.5, text: "আজই অর্ডার করুন বিশেষ ছাড়ে!", highlightWord: "অর্ডার" },
    ],
  },
  {
    id: "woman",
    label: "নারী মডেলিং ও বিউটি",
    liveMode: "woman_model",
    voiceId: "bn-bd-mim-creator",
    font: "Hind Siliguri",
    coverHeadline: "ঢাকা প্রিমিয়াম কালেকশন",
    coverSubhead: "নতুন স্টাইল ও গ্লো · ক্যাশ অন ডেলিভারি",
    script:
      "প্রতিদিন নিজেকে আরও আত্মবিশ্বাসী আর আকর্ষণীয় দেখতে চান? আমাদের নতুন কালেকশন আর স্কিনকেয়ার ঠিক আপনার জন্যই তৈরি। নিখুঁত ফিনিশ আর আরামদায়ক অনুভূতিতে থাকুন সবার নজরকাড়া। অর্ডার করতে ইনবক্স করুন এখনই!",
    subtitles: [
      { start: 1.4, end: 4.2, text: "নিজেকে আরও আকর্ষণীয় দেখতে চান?", highlightWord: "আকর্ষণীয়" },
      { start: 4.2, end: 7.2, text: "আমাদের নতুন প্রিমিয়াম কালেকশন আপনার জন্য।", highlightWord: "প্রিমিয়াম" },
      { start: 7.2, end: 10.4, text: "নিখুঁত ফিনিশে থাকুন সবার নজরকাড়া।", highlightWord: "নজরকাড়া" },
      { start: 10.4, end: 13.5, text: "অর্ডার করতে ইনবক্স করুন এখনই!", highlightWord: "এখনই" },
    ],
  },
  {
    id: "man",
    label: "পুরুষ মডেলিং ও গ্যাজেট",
    liveMode: "man_model",
    voiceId: "bn-bd-rafi-promo",
    font: "Tiro Bangla",
    coverHeadline: "স্মার্ট মেনজ স্টাইল এডিশন",
    coverSubhead: "প্রিমিয়াম কোয়ালিটি · ২৪ ঘণ্টায় ডেলিভারি",
    script:
      "স্মার্ট লুক আর প্রিমিয়াম পারফরম্যান্স একসাথে চান? দেখে নিন আমাদের লেটেস্ট মেনজ কালেকশন। অফিস, পার্টি কিংবা প্রতিদিনের স্টাইলে দেবে নিখুঁত ফিট আর আধুনিক লুক। স্টক শেষ হওয়ার আগেই অর্ডার কনফার্ম করুন!",
    subtitles: [
      { start: 1.4, end: 4.2, text: "স্মার্ট লুক আর পারফরম্যান্স একসাথে!", highlightWord: "স্মার্ট" },
      { start: 4.2, end: 7.2, text: "দেখে নিন লেটেস্ট মেনজ কালেকশন।", highlightWord: "লেটেস্ট" },
      { start: 7.2, end: 10.4, text: "প্রতিদিনের স্টাইলে নিখুঁত আধুনিক লুক।", highlightWord: "আধুনিক" },
      { start: 10.4, end: 13.5, text: "স্টক শেষ হওয়ার আগেই অর্ডার করুন!", highlightWord: "অর্ডার" },
    ],
  },
];

export const FONT_OPTIONS: Array<{ value: string; label: string; group: string }> = [
  { value: "Hind Siliguri", label: "Hind Siliguri (হিন্দ শিলিগুড়ি — Modern Bangla)", group: "Bangla" },
  { value: "Anek Bangla", label: "Anek Bangla (অনেক বাংলা — Bold Reel Title)", group: "Bangla" },
  { value: "Tiro Bangla", label: "Tiro Bangla (তিরো বাংলা — Luxury Editorial)", group: "Bangla" },
  { value: "Noto Sans Bengali", label: "Noto Sans Bengali (ক্রিস্প সাবটাইটেল)", group: "Bangla" },
  { value: "Outfit", label: "Outfit (Modern Geometric)", group: "English" },
  { value: "Plus Jakarta Sans", label: "Plus Jakarta Sans (Clean Retail)", group: "English" },
  { value: "Playfair Display", label: "Playfair Display (Luxury Serif)", group: "English" },
  { value: "Barlow Condensed", label: "Barlow Condensed (Bold Promo)", group: "English" },
];

export interface MusicTrackMeta {
  id: Exclude<MusicTrackId, "none" | "custom">;
  name: string;
  genre: string;
  bpm: number;
  baseFreq: number;
  chords: number[][];
  kickPattern: number[]; // 16 steps
  snarePattern: number[];
  hatPattern: number[];
  bassPattern: number[]; // semitone offsets relative to baseFreq
}

export const BUILT_IN_TRACKS: MusicTrackMeta[] = [
  {
    id: "minimal_pulse",
    name: "Minimal Pulse",
    genre: "Modern Tech / Editorial",
    bpm: 118,
    baseFreq: 55, // A1
    chords: [
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [196, 246.94, 293.66],
      [164.81, 196, 246.94],
    ],
    kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatPattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
    bassPattern: [0, 0, 0, 12, 0, 0, -4, 0, -2, 0, 0, 10, -5, 0, 0, 0],
  },
  {
    id: "luxury_groove",
    name: "Luxury Groove",
    genre: "Beauty & Skincare",
    bpm: 98,
    baseFreq: 49, // G1
    chords: [
      [196, 233.08, 293.66, 349.23],
      [155.56, 196, 233.08, 293.66],
      [174.61, 220, 261.63, 329.63],
      [146.83, 174.61, 220, 261.63],
    ],
    kickPattern: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hatPattern: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0],
    bassPattern: [0, 0, 0, 0, 0, 3, -4, 0, -2, 0, 0, 0, -5, 0, -7, 0],
  },
  {
    id: "upbeat_retail",
    name: "Upbeat Retail",
    genre: "TikTok & Reels Promo",
    bpm: 126,
    baseFreq: 65.41, // C2
    chords: [
      [261.63, 329.63, 392],
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [196, 246.94, 293.66],
    ],
    kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1],
    bassPattern: [0, 0, 12, 0, -3, 0, 9, 0, -7, 0, 5, 0, -5, 0, 7, 0],
  },
  {
    id: "bass_drop",
    name: "Bass Drop Promo",
    genre: "Sub-Heavy Streetwear",
    bpm: 132,
    baseFreq: 41.2, // E1
    chords: [
      [164.81, 196, 246.94],
      [164.81, 196, 246.94],
      [130.81, 164.81, 196],
      [146.83, 185, 220],
    ],
    kickPattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
    snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatPattern: [1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1],
    bassPattern: [0, 0, 0, 0, 0, 0, 0, 3, -4, 0, -4, 0, -2, -2, 0, 7],
  },
  {
    id: "ambient_atelier",
    name: "Ambient Atelier",
    genre: "Minimal Fashion & Craft",
    bpm: 84,
    baseFreq: 51.91, // G#1
    chords: [
      [207.65, 261.63, 311.13],
      [174.61, 207.65, 261.63],
      [155.56, 196, 233.08],
      [138.59, 174.61, 207.65],
    ],
    kickPattern: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snarePattern: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatPattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    bassPattern: [0, 0, 0, 0, -3, 0, 0, 0, -5, 0, 0, 0, -7, 0, 0, 0],
  },
];

export const BASS_EQ_PRESETS: Array<{ name: string; values: Omit<BassEqSettings, "presetName"> }> = [
  {
    name: "Flat Studio",
    values: { subBass: 0, punchBass: 0, midClarity: 0, trebleAir: 0, drive: 0, compressorEnabled: true },
  },
  {
    name: "Deep Sub Reel",
    values: { subBass: 9, punchBass: 5, midClarity: -1, trebleAir: 3, drive: 18, compressorEnabled: true },
  },
  {
    name: "TikTok Punch",
    values: { subBass: 7, punchBass: 8, midClarity: 2, trebleAir: 4, drive: 26, compressorEnabled: true },
  },
  {
    name: "Voice First",
    values: { subBass: 3, punchBass: -2, midClarity: -4, trebleAir: 1, drive: 0, compressorEnabled: true },
  },
  {
    name: "Warm Analog",
    values: { subBass: 5, punchBass: 4, midClarity: 1, trebleAir: -2, drive: 34, compressorEnabled: true },
  },
];

export const SUBTITLE_STYLES: Array<{ id: SubtitleStyleId; name: string; desc: string }> = [
  { id: "kinetic", name: "Kinetic Bold", desc: "High-impact Reels highlight" },
  { id: "editorial", name: "Editorial", desc: "Refined magazine caption" },
  { id: "boxed", name: "Boxed Contrast", desc: "Solid dark backing pill" },
  { id: "underline", name: "Accent Rule", desc: "Underline brand highlight" },
  { id: "minimal", name: "Minimal Clean", desc: "Soft shadow lower-third" },
];

export const ASPECT_RATIO_DIMENSIONS: Record<AspectRatio, { label: string; platform: string; w: number; h: number }> = {
  "9:16": { label: "9:16", platform: "Reels / TikTok / Shorts", w: 1080, h: 1920 },
  "4:5": { label: "4:5", platform: "Instagram Feed", w: 1080, h: 1350 },
  "1:1": { label: "1:1", platform: "Square Carousel", w: 1080, h: 1080 },
  "16:9": { label: "16:9", platform: "YouTube / Web Hero", w: 1920, h: 1080 },
};

export const EXPORT_RESOLUTION_SCALE: Record<ExportResolution, { label: string; desc: string; multiplier: number }> = {
  "720p": { label: "720p HD", desc: "Fast preview & WhatsApp", multiplier: 2 / 3 },
  "1080p": { label: "1080p Full HD", desc: "Reels, TikTok & Shorts", multiplier: 1 },
  "4k": { label: "4K Ultra HD", desc: "2160p cinema master", multiplier: 2 },
};

export function getExportDimensions(ratio: AspectRatio, resolution: ExportResolution): { width: number; height: number } {
  const base = ASPECT_RATIO_DIMENSIONS[ratio];
  const scale = EXPORT_RESOLUTION_SCALE[resolution].multiplier;
  const width = Math.round((base.w * scale) / 2) * 2;
  const height = Math.round((base.h * scale) / 2) * 2;
  return { width, height };
}
