import React, { useRef, useState } from "react";
import {
  Upload,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  Square,
  Loader2,
  Download,
  Save,
  RefreshCw,
  Mic,
  Sparkles,
  Wand2,
  X,
  Scissors,
  Volume2,
  Server,
} from "lucide-react";
import type {
  ActivePanel,
  AdPresetBundle,
  AutotuneGender,
  AutotuneScale,
  AutotuneSettings,
  BassEqSettings,
  BrandFont,
  BrandKit,
  ClipItem,
  EditorState,
  ExtractedAudioPreset,
  FilterPresetId,
  FilterSettings,
  LiveSceneMode,
  LogoPosition,
  MusicTrackId,
  ServerSavedPreset,
  StarDeliveryMode,
  StarOutputFormat,
  StarPronunciationEntry,
  StarVoiceGenerationRecord,
  StarVoiceProfile,
  SubtitleCue,
  TransitionType,
  VoiceMasterPresetId,
} from "../types";
import {
  AD_CAMPAIGN_PRESETS,
  AUTOTUNE_SCALE_OPTIONS,
  BANGLA_CATEGORY_TEMPLATES,
  BASS_EQ_PRESETS,
  BEXORABD_ASSETS,
  BUILT_IN_TRACKS,
  EXTRACTED_AUDIO_PRESETS,
  FILTER_PRESETS,
  FONT_OPTIONS,
  LIVE_SCENE_MODES,
  SUBTITLE_STYLES,
  TRANSITIONS,
  VOICE_MASTER_PRESETS,
  VOICE_OPTIONS,
  VOICE_TONE_PRESETS,
} from "../data/presets";
import type { AdAutocutPace, AutocutInsights } from "../engine/smartAutocut";
import { downloadSrt } from "../utils/exportUtils";
import { SpectrumMeter } from "./SpectrumMeter";

interface LeftToolPanelsProps {
  activePanel: ActivePanel;
  state: EditorState;
  savedBrandKits: BrandKit[];
  customAdPresets: AdPresetBundle[];
  serverPresets: ServerSavedPreset[];
  serverPresetBusy: boolean;
  selectedClipId: string | null;
  isPlaying: boolean;
  onSelectClip: (id: string) => void;
  onAddMediaFiles: (files: FileList) => void;
  onUploadCover: (file: File) => void;
  onUploadLogo: (file: File) => void;
  onUploadCustomMusic: (file: File) => void;
  onUploadCustomVoice: (file: File) => void;
  onAnalyzeVoiceSample: (file: File, applyDirectRecording: boolean) => Promise<void>;
  voiceAnalyzing: boolean;
  onUpdateClip: (id: string, patch: Partial<ClipItem>) => void;
  onMoveClip: (id: string, dir: -1 | 1) => void;
  onDeleteClip: (id: string) => void;
  onApplyTransitionAll: (type: TransitionType) => void;
  onUpdateFilter: (patch: Partial<FilterSettings>) => void;
  onSelectFilterPreset: (presetId: FilterPresetId) => void;
  onSaveCustomFilter: (name: string) => void;
  onUpdateVoice: (patch: Partial<EditorState["voice"]>) => void;
  onApplyExtractedAudio: (preset: ExtractedAudioPreset) => void;
  onSyncTranscriptToSubtitles: (scriptOverride?: string) => void;
  onGenerateVoiceover: () => Promise<void>;
  voiceGenerating: boolean;
  voiceError: string | null;
  onTrimVoiceSilences: () => Promise<void>;
  voiceTrimming: boolean;
  isAuditioningVoice: boolean;
  onToggleVoiceAudition: () => void;
  onUpdateMusic: (patch: Partial<EditorState["music"]>) => void;
  onSelectMusicTrack: (trackId: MusicTrackId) => void;
  onAutoSyncBeats: () => void;
  onSmartAutoCut: (pace: AdAutocutPace) => Promise<void>;
  autocutBusy: boolean;
  autocutInsights: AutocutInsights | null;
  onApplyBexoraTheme: (coverVariant?: "hero" | "emblem") => void;
  onApplyAdPreset: (preset: AdPresetBundle) => void;
  onSaveCustomAdPreset: (name: string) => void;
  onDeleteCustomAdPreset: (id: string) => void;
  onSavePresetToServer: (name: string) => Promise<void>;
  onLoadServerPreset: (preset: ServerSavedPreset) => void;
  onDeleteServerPreset: (id: string) => Promise<void>;
  starVoiceProfile: StarVoiceProfile | null;
  starVoiceHistory: StarVoiceGenerationRecord[];
  starVoiceDictionary: StarPronunciationEntry[];
  starVoiceGenerating: boolean;
  starVoiceAnalyzingProfile: boolean;
  starVoiceError: string | null;
  onGenerateStarVoice: (params: {
    title: string;
    script?: string;
    language: string;
    delivery_mode: StarDeliveryMode;
    output_format: StarOutputFormat;
  }) => Promise<void>;
  onApplyStarVoiceRecord: (record: StarVoiceGenerationRecord) => void;
  onReanalyzeStarProfile: () => Promise<void>;
  onSaveStarDictionary: (entries: StarPronunciationEntry[]) => Promise<void>;
  onUpdateBassEq: (patch: Partial<BassEqSettings>) => void;
  onUpdateSubtitles: (cues: SubtitleCue[]) => void;
  onUpdateSubtitleSettings: (patch: Partial<EditorState["subtitleSettings"]>) => void;
  onUpdateBrandKit: (patch: Partial<BrandKit>) => void;
  onSaveBrandKit: () => void;
  onLoadBrandKit: (kit: BrandKit) => void;
  onDeleteBrandKit: (id: string) => void;
  onLoadBanglaTemplate: () => void;
  onLoadCategoryPreset: (categoryId: string) => void;
}

function SliderField({
  label,
  value,
  valueLabel,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#CBD1DB]">{label}</span>
        <span className="font-mono tabular-nums text-[11px] text-[#8E95A2]">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-slider"
      />
    </div>
  );
}

export function LeftToolPanels(props: LeftToolPanelsProps) {
  const { activePanel, state } = props;
  const [audioTab, setAudioTab] = useState<"voice" | "music">("voice");
  const [customFilterName, setCustomFilterName] = useState("");
  const [customAdPresetName, setCustomAdPresetName] = useState("");
  const [serverPresetName, setServerPresetName] = useState("");
  const [recordingSample, setRecordingSample] = useState(false);
  const [starTitle, setStarTitle] = useState("");
  const [starScript, setStarScript] = useState("");
  const [starLanguage, setStarLanguage] = useState("auto");
  const [starDeliveryMode, setStarDeliveryMode] = useState<StarDeliveryMode>("auto");
  const [starOutputFormat, setStarOutputFormat] = useState<StarOutputFormat>("mp3");
  const [showStarDetails, setShowStarDetails] = useState(false);
  const [showAdvancedAudio, setShowAdvancedAudio] = useState(false);
  const [newDictTerm, setNewDictTerm] = useState("");
  const [newDictPron, setNewDictPron] = useState("");

  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const musicInputRef = useRef<HTMLInputElement | null>(null);
  const voiceInputRef = useRef<HTMLInputElement | null>(null);
  const voiceSampleInputRef = useRef<HTMLInputElement | null>(null);
  const productOverlayInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const selectedClip = state.clips.find((c) => c.id === props.selectedClipId) ?? state.clips[0];

  const handleToggleMicRecord = async () => {
    if (recordingSample && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingSample(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        const file = new File([blob], "my-voice-recording.webm", { type: blob.type });
        void props.onAnalyzeVoiceSample(file, true);
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecordingSample(true);
    } catch {
      // ignore permission denial silently
    }
  };

  // --- MEDIA PANEL ---
  if (activePanel === "media") {
    return (
      <div className="p-4 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white font-display">Project Media</h2>
          <button
            type="button"
            onClick={() => mediaInputRef.current?.click()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-white bg-[#FF5C35] hover:bg-[#E84D28] rounded-md transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload
          </button>
          <input
            ref={mediaInputRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => e.target.files && props.onAddMediaFiles(e.target.files)}
          />
        </div>

        {/* Smart Normal Video -> Ad Video Auto-Cut */}
        <div className="p-3 rounded-lg bg-[#0C0D10] border border-[#FF5C35]/35 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Wand2 className="w-3.5 h-3.5 text-[#FF8A6B]" />
              Smart Ad Auto-Cut
            </span>
            {props.autocutBusy && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF8A6B]" />}
          </div>
          <p className="text-[10px] text-[#8E95A2] leading-snug">
            Turns any normal video or photos into high-retention Hook → Benefit → CTA ad cuts synced to beats.
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "viral_fast", label: "Viral Fast" },
                { id: "balanced_ad", label: "Ad Funnel" },
                { id: "luxury_story", label: "Luxury" },
              ] as Array<{ id: AdAutocutPace; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={props.autocutBusy}
                onClick={() => void props.onSmartAutoCut(opt.id)}
                className="py-1.5 px-2 rounded-md bg-[#FF5C35]/15 hover:bg-[#FF5C35]/30 border border-[#FF5C35]/40 text-[10px] font-semibold text-white transition-colors disabled:opacity-50"
              >
                {opt.label}
              </button>
            ))}
          </div>
          {props.autocutInsights && (
            <div className="px-2 py-1.5 rounded bg-[#161922] border border-white/8 text-[10px] text-[#D1D5DB] leading-snug">
              <span className="text-[#15C2B8] font-semibold">Smart Analysis:</span> {props.autocutInsights.note}
            </div>
          )}
        </div>

        {/* One-Click Default BexoraBD Smart Theme */}
        <button
          type="button"
          onClick={() => props.onApplyBexoraTheme("hero")}
          className="w-full p-2.5 rounded-lg bg-white/4 hover:bg-white/8 border border-white/12 flex items-center gap-2.5 text-left transition-colors"
        >
          <img
            src={BEXORABD_ASSETS.logo}
            alt="BexoraBD"
            className="w-10 h-7 rounded object-contain bg-white px-1 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">Apply BexoraBD Smart Theme</div>
            <div className="text-[10px] text-[#F99D1C] truncate">1-click logo, cover &amp; smart colors</div>
          </div>
        </button>

        {/* Quick Cover & Logo uploaders */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => coverInputRef.current?.click()}
            className="p-2.5 rounded-lg bg-white/4 hover:bg-white/8 border border-dashed border-white/15 text-left transition-colors"
          >
            <div className="text-[11px] font-medium text-white">Cover Image</div>
            <div className="text-[10px] text-[#8E95A2] mt-0.5 truncate">
              {state.brandKit.coverImageUrl ? "Replace cover" : "Upload JPG/PNG"}
            </div>
          </button>
          <input
            ref={coverInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && props.onUploadCover(e.target.files[0])}
          />

          <button
            type="button"
            onClick={() => logoInputRef.current?.click()}
            className="p-2.5 rounded-lg bg-white/4 hover:bg-white/8 border border-dashed border-white/15 text-left transition-colors"
          >
            <div className="text-[11px] font-medium text-white">Brand Logo</div>
            <div className="text-[10px] text-[#8E95A2] mt-0.5 truncate">
              {state.brandKit.logoUrl ? "Replace logo" : "Upload PNG/SVG"}
            </div>
          </button>
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && props.onUploadLogo(e.target.files[0])}
          />
        </div>

        {/* Clip list */}
        <div className="space-y-2">
          <div className="text-[11px] text-[#8E95A2] flex items-center justify-between">
            <span>Timeline clips</span>
            <span className="font-mono tabular-nums">{state.clips.length}</span>
          </div>
          <div className="space-y-1.5">
            {state.clips.map((clip, idx) => {
              const active = clip.id === selectedClip?.id;
              return (
                <div
                  key={clip.id}
                  onClick={() => props.onSelectClip(clip.id)}
                  className={`p-2 rounded-lg border flex items-center gap-2.5 cursor-pointer transition-colors ${
                    active
                      ? "bg-[#FF5C35]/10 border-[#FF5C35]/55"
                      : "bg-white/3 border-white/8 hover:border-white/20"
                  }`}
                >
                  <div className="w-10 h-12 rounded bg-black/50 overflow-hidden shrink-0">
                    {clip.kind === "image" ? (
                      <img src={clip.src} alt={clip.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[9px] text-[#8E95A2]">VID</div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-white truncate">{clip.name}</div>
                    <div className="text-[10px] text-[#8E95A2] font-mono tabular-nums mt-0.5">
                      {clip.duration.toFixed(1)}s · {clip.motion.replace("-", " ")}
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        props.onMoveClip(clip.id, -1);
                      }}
                      aria-label="Move clip up"
                      className="p-1 text-[#8E95A2] hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === state.clips.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        props.onMoveClip(clip.id, 1);
                      }}
                      aria-label="Move clip down"
                      className="p-1 text-[#8E95A2] hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    {state.clips.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          props.onDeleteClip(clip.id);
                        }}
                        aria-label="Delete clip"
                        className="p-1 text-[#8E95A2] hover:text-red-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bangladeshi Live Scene Niche Presets */}
        <div className="space-y-1.5">
          <div className="text-[11px] text-[#8E95A2]">Quick Live Video Scenes (বাংলা)</div>
          <div className="grid grid-cols-3 gap-1.5">
            {BANGLA_CATEGORY_TEMPLATES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => props.onLoadCategoryPreset(cat.id)}
                className="px-2 py-1.5 rounded-md bg-white/4 hover:bg-[#FF5C35]/15 border border-white/10 hover:border-[#FF5C35]/60 text-[10px] font-medium text-[#E5E7EB] text-center leading-tight transition-colors"
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Selected Clip Inspector */}
        {selectedClip && (
          <div className="pt-4 border-t border-white/8 space-y-3.5">
            <div className="text-xs font-semibold text-white">Selected Clip · {selectedClip.name}</div>
            <SliderField
              label="Duration"
              value={selectedClip.duration}
              valueLabel={`${selectedClip.duration.toFixed(1)}s`}
              min={1.0}
              max={10.0}
              step={0.1}
              onChange={(val) => props.onUpdateClip(selectedClip.id, { duration: val })}
            />
            <div className="space-y-1.5">
              <label className="text-xs text-[#CBD1DB] block">Image-to-Live-Video Scene Mode</label>
              <select
                value={selectedClip.liveMode ?? "none"}
                onChange={(e) =>
                  props.onUpdateClip(selectedClip.id, {
                    liveMode: e.target.value as LiveSceneMode,
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white"
              >
                {LIVE_SCENE_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.banglaName})
                  </option>
                ))}
              </select>
              <div className="text-[10px] text-[#8E95A2] leading-snug">
                {LIVE_SCENE_MODES.find((m) => m.id === (selectedClip.liveMode ?? "none"))?.desc}
              </div>
            </div>

            {/* Dual-layer Subject + Product Photo Overlay */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#CBD1DB]">Pair Product Photo (Baby / Model Duo)</span>
                {selectedClip.productOverlaySrc && (
                  <button
                    type="button"
                    onClick={() => props.onUpdateClip(selectedClip.id, { productOverlaySrc: null })}
                    className="text-[10px] text-[#FCA5A5] hover:text-white flex items-center gap-0.5"
                  >
                    <X className="w-3 h-3" /> Remove
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => productOverlayInputRef.current?.click()}
                className="w-full py-1.5 px-2.5 rounded-md bg-white/5 hover:bg-white/10 border border-dashed border-white/15 text-[11px] text-[#D1D5DB] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Upload className="w-3 h-3 text-[#FF8A6B]" />
                {selectedClip.productOverlaySrc ? "Replace Paired Product Image" : "Attach Product Image to Animate Together"}
              </button>
              <input
                ref={productOverlayInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = URL.createObjectURL(f);
                  props.onUpdateClip(selectedClip.id, {
                    productOverlaySrc: url,
                    liveMode:
                      selectedClip.liveMode && selectedClip.liveMode !== "none"
                        ? selectedClip.liveMode
                        : "woman_model",
                  });
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#CBD1DB] block">Base Camera Motion</label>
              <select
                value={selectedClip.motion}
                onChange={(e) =>
                  props.onUpdateClip(selectedClip.id, {
                    motion: e.target.value as ClipItem["motion"],
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white"
              >
                <option value="zoom-in">Slow Zoom In</option>
                <option value="zoom-out">Slow Zoom Out</option>
                <option value="pan-right">Drift Right</option>
                <option value="pan-left">Drift Left</option>
                <option value="static">Locked Static</option>
              </select>
            </div>

            <label className="flex items-center justify-between text-xs text-[#CBD1DB] pt-1 cursor-pointer">
              <span>Sync Clip Animation to Voice</span>
              <input
                type="checkbox"
                checked={selectedClip.voiceReactive !== false}
                onChange={(e) => props.onUpdateClip(selectedClip.id, { voiceReactive: e.target.checked })}
                className="accent-[#FF5C35]"
              />
            </label>
          </div>
        )}
      </div>
    );
  }

  // --- FILTERS PANEL ---
  if (activePanel === "filters") {
    return (
      <div className="p-4 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white font-display">Filters &amp; Grade</h2>
          <button
            type="button"
            onClick={() => props.onSelectFilterPreset("original")}
            className="text-[11px] text-[#8E95A2] hover:text-white flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {FILTER_PRESETS.map((preset) => {
            const active = state.filter.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => props.onSelectFilterPreset(preset.id)}
                className={`rounded-lg overflow-hidden border text-left transition-colors ${
                  active ? "border-[#FF5C35] bg-[#FF5C35]/10" : "border-white/10 bg-white/3 hover:border-white/25"
                }`}
              >
                <div className="h-10 w-full" style={{ background: preset.swatch }} />
                <div className="px-2 py-1.5">
                  <div className="text-[11px] font-medium text-white truncate">{preset.name}</div>
                </div>
              </button>
            );
          })}
        </div>

        {state.brandKit.savedFilters.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] text-[#8E95A2]">Saved in Brand Kit</div>
            <div className="flex flex-wrap gap-1.5">
              {state.brandKit.savedFilters.map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() => props.onUpdateFilter(sf.settings)}
                  className="px-2.5 py-1 rounded-md bg-white/6 hover:bg-white/12 text-[11px] text-[#E5E7EB] border border-white/10 transition-colors"
                >
                  {sf.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-white/8 space-y-3.5">
          <SliderField
            label="Filter Intensity"
            value={state.filter.intensity}
            valueLabel={`${Math.round(state.filter.intensity * 100)}%`}
            min={0}
            max={1}
            step={0.05}
            onChange={(intensity) => props.onUpdateFilter({ intensity })}
          />
          <SliderField
            label="Exposure"
            value={state.filter.brightness}
            valueLabel={`${Math.round((state.filter.brightness - 1) * 100)}%`}
            min={0.65}
            max={1.35}
            step={0.01}
            onChange={(brightness) => props.onUpdateFilter({ brightness })}
          />
          <SliderField
            label="Contrast"
            value={state.filter.contrast}
            valueLabel={`${Math.round((state.filter.contrast - 1) * 100)}%`}
            min={0.7}
            max={1.55}
            step={0.01}
            onChange={(contrast) => props.onUpdateFilter({ contrast })}
          />
          <SliderField
            label="Saturation"
            value={state.filter.saturation}
            valueLabel={`${Math.round(state.filter.saturation * 100)}%`}
            min={0}
            max={1.9}
            step={0.02}
            onChange={(saturation) => props.onUpdateFilter({ saturation })}
          />
          <SliderField
            label="Temperature"
            value={state.filter.temperature}
            valueLabel={state.filter.temperature > 0 ? `+${state.filter.temperature} Warm` : `${state.filter.temperature} Cool`}
            min={-40}
            max={40}
            step={1}
            onChange={(temperature) => props.onUpdateFilter({ temperature })}
          />
          <SliderField
            label="Matte Fade"
            value={state.filter.fade}
            valueLabel={`${Math.round(state.filter.fade * 100)}%`}
            min={0}
            max={0.35}
            step={0.01}
            onChange={(fade) => props.onUpdateFilter({ fade })}
          />
          <SliderField
            label="Vignette"
            value={state.filter.vignette}
            valueLabel={`${Math.round(state.filter.vignette * 100)}%`}
            min={0}
            max={0.85}
            step={0.02}
            onChange={(vignette) => props.onUpdateFilter({ vignette })}
          />
          <SliderField
            label="Film Grain"
            value={state.filter.grain}
            valueLabel={`${Math.round(state.filter.grain * 100)}%`}
            min={0}
            max={0.4}
            step={0.01}
            onChange={(grain) => props.onUpdateFilter({ grain })}
          />
        </div>

        <div className="pt-3 border-t border-white/8 space-y-2">
          <div className="text-xs font-medium text-[#D1D5DB]">Save Custom Filter</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={customFilterName}
              onChange={(e) => setCustomFilterName(e.target.value)}
              placeholder="e.g., Warm Amber Look"
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white placeholder:text-[#6E7685]"
            />
            <button
              type="button"
              onClick={() => {
                if (!customFilterName.trim()) return;
                props.onSaveCustomFilter(customFilterName.trim());
                setCustomFilterName("");
              }}
              className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/18 text-xs font-medium text-white whitespace-nowrap"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- TRANSITIONS PANEL ---
  if (activePanel === "transitions") {
    return (
      <div className="p-4 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-white font-display">Transitions</h2>
          <p className="text-[11px] text-[#8E95A2] mt-1">
            Editing cut after: <span className="text-white">{selectedClip?.name ?? "Clip 1"}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          {TRANSITIONS.map((tr) => {
            const active = selectedClip?.transitionOut === tr.id;
            return (
              <button
                key={tr.id}
                type="button"
                onClick={() => selectedClip && props.onUpdateClip(selectedClip.id, { transitionOut: tr.id })}
                className={`px-3 py-2.5 rounded-lg border flex items-center justify-between transition-colors ${
                  active
                    ? "bg-[#FF5C35]/15 border-[#FF5C35] text-white"
                    : "bg-white/3 border-white/8 text-[#D1D5DB] hover:border-white/25"
                }`}
              >
                <span className="text-xs font-medium">{tr.name}</span>
                <span className="text-[10px] text-[#8E95A2]">{tr.tag}</span>
              </button>
            );
          })}
        </div>

        {selectedClip && (
          <div className="pt-3 border-t border-white/8 space-y-3">
            <SliderField
              label="Transition Duration"
              value={selectedClip.transitionDuration}
              valueLabel={`${selectedClip.transitionDuration.toFixed(2)}s`}
              min={0.25}
              max={1.1}
              step={0.05}
              onChange={(transitionDuration) =>
                props.onUpdateClip(selectedClip.id, { transitionDuration })
              }
            />
            <button
              type="button"
              onClick={() => props.onApplyTransitionAll(selectedClip.transitionOut)}
              className="w-full py-2 px-3 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-medium text-white transition-colors"
            >
              Apply to All Cuts
            </button>
          </div>
        )}
      </div>
    );
  }

  // --- AUDIO & VOICE PANEL ---
  if (activePanel === "audio") {
    return (
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white font-display">Audio &amp; Voice</h2>
          <label className="flex items-center gap-1.5 text-[11px] text-[#8E95A2] cursor-pointer">
            <input
              type="checkbox"
              checked={state.voice.enabled}
              onChange={(e) => props.onUpdateVoice({ enabled: e.target.checked })}
              className="accent-[#15C2B8]"
            />
            Voice On
          </label>
        </div>

        {/* Sub-tab switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0C0D10] border border-white/8">
          <button
            type="button"
            onClick={() => setAudioTab("voice")}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              audioTab === "voice" ? "bg-[#1E222B] text-white" : "text-[#8E95A2] hover:text-white"
            }`}
          >
            My Voice
          </button>
          <button
            type="button"
            onClick={() => setAudioTab("music")}
            className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              audioTab === "music" ? "bg-[#1E222B] text-white" : "text-[#8E95A2] hover:text-white"
            }`}
          >
            Music &amp; EQ
          </button>
        </div>

        {audioTab === "voice" ? (
          <div className="space-y-3.5">
            {/* 1. UPLOADED VOICE (EXACT ORIGINAL — ZERO CHANGES) */}
            <div className="p-3.5 rounded-lg bg-[#0C0D10] border border-[#15C2B8]/55 space-y-3">
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-white">Your Voice · Exact Original</div>
                <p className="text-[11px] text-[#8E95A2] leading-snug">
                  Upload or record your audio. Pitch, tone, and voice stay 100% unchanged for your transcript &amp; subtitles.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={props.voiceAnalyzing}
                  onClick={() => voiceInputRef.current?.click()}
                  className="py-2 px-3 rounded-md bg-[#15C2B8] hover:bg-[#12afa6] disabled:opacity-60 text-[11px] font-semibold text-[#0C0D10] flex items-center justify-center gap-1.5 transition-colors"
                >
                  {props.voiceAnalyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Upload Audio
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleMicRecord()}
                  className={`py-2 px-3 rounded-md text-[11px] font-medium flex items-center justify-center gap-1.5 border transition-colors ${
                    recordingSample
                      ? "bg-[#FF5C35] border-[#FF5C35] text-white"
                      : "bg-white/6 hover:bg-white/12 border-white/12 text-white"
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  {recordingSample ? "Stop Rec" : "Record"}
                </button>
                <input
                  ref={voiceInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && void props.onAnalyzeVoiceSample(e.target.files[0], true)}
                />
              </div>

              {/* Active Voice Track Controls */}
              {state.voice.audioUrl && (
                <div className="pt-2.5 border-t border-white/8 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-[#E5E7EB] font-medium truncate">
                      {state.voice.sampleName || state.voice.toneStyle || "Active Audio Track"}
                    </span>
                    <button
                      type="button"
                      onClick={props.onToggleVoiceAudition}
                      className="px-2.5 py-1 rounded bg-white/8 hover:bg-white/14 text-white font-medium flex items-center gap-1 shrink-0"
                    >
                      {props.isAuditioningVoice ? <Square className="w-3 h-3 fill-current" /> : <Play className="w-3 h-3 fill-current" />}
                      {props.isAuditioningVoice ? "Stop" : "Play"}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#A3AAB7]">Playback Speed</span>
                      <span className="font-mono tabular-nums text-[#15C2B8]">{state.voice.speed.toFixed(2)}×</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {[
                        { label: "0.85×", speed: 0.85 },
                        { label: "1.0×", speed: 1.0 },
                        { label: "1.15×", speed: 1.15 },
                        { label: "1.25×", speed: 1.25 },
                      ].map((sp) => (
                        <button
                          key={sp.label}
                          type="button"
                          onClick={() => props.onUpdateVoice({ speed: sp.speed, exactPassthrough: true, masterPreset: "exact_original", pitchSemitones: 0 })}
                          className={`py-1 rounded text-[10px] font-mono font-medium border transition-colors ${
                            Math.abs(state.voice.speed - sp.speed) < 0.02
                              ? "bg-[#15C2B8]/20 border-[#15C2B8] text-white"
                              : "bg-white/4 border-white/10 text-[#9CA3AF] hover:text-white"
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      min={0.65}
                      max={1.5}
                      step={0.05}
                      value={state.voice.speed}
                      onChange={(e) =>
                        props.onUpdateVoice({
                          speed: parseFloat(e.target.value),
                          exactPassthrough: true,
                          masterPreset: "exact_original",
                          pitchSemitones: 0,
                        })
                      }
                      className="studio-slider"
                    />
                  </div>

                  <SliderField
                    label="Voice Volume"
                    value={state.voice.volume}
                    valueLabel={`${Math.round(state.voice.volume * 100)}%`}
                    min={0}
                    max={1.5}
                    step={0.05}
                    onChange={(volume) => props.onUpdateVoice({ volume })}
                  />
                </div>
              )}

              {/* Transcript -> Sync Subtitles to Exact Voice */}
              <div className="pt-2.5 border-t border-white/8 space-y-2">
                <div className="text-[11px] font-medium text-[#D1D5DB]">Transcript for Subtitles</div>
                <textarea
                  rows={3}
                  value={state.voice.script}
                  onChange={(e) => props.onUpdateVoice({ script: e.target.value })}
                  placeholder="Paste or type your Bangla / English transcript here..."
                  className="w-full px-2.5 py-2 rounded-md bg-[#13151B] border border-white/12 text-xs text-white placeholder:text-[#6E7685] leading-relaxed resize-y"
                  style={{ fontFamily: '"Hind Siliguri", "Plus Jakarta Sans", sans-serif' }}
                />
                <button
                  type="button"
                  onClick={() => props.onSyncTranscriptToSubtitles()}
                  className="w-full py-2 px-3 rounded-md bg-[#FF5C35] hover:bg-[#E84D28] text-[11px] font-semibold text-white transition-colors"
                >
                  Sync Subtitles to My Voice
                </button>
              </div>
            </div>

            {/* 2. DEFAULT EXACT EXTRACTED AUDIO PRESETS */}
            <div className="p-3 rounded-lg bg-[#0C0D10] border border-white/10 space-y-2">
              <div className="text-xs font-semibold text-white">Default Original Audio Presets</div>
              <p className="text-[10px] text-[#8E95A2] leading-snug">
                Tap any saved original track to use it untouched on the timeline.
              </p>
              <div className="space-y-1.5 max-h-[190px] overflow-y-auto studio-scroll pr-0.5">
                {EXTRACTED_AUDIO_PRESETS.map((item) => {
                  const active =
                    state.voice.extractedPresetId === item.id || state.voice.audioUrl === item.audioUrl;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => props.onApplyExtractedAudio(item)}
                      className={`w-full px-2.5 py-2 rounded-md border text-left transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? "bg-[#15C2B8]/15 border-[#15C2B8] text-white"
                          : "bg-white/4 border-white/10 text-[#D1D5DB] hover:border-white/25"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold truncate">{item.name}</div>
                        <div className="text-[10px] text-[#8E95A2] truncate">
                          {item.banglaName} · {item.durationSec.toFixed(1)}s
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[#15C2B8] shrink-0">
                        {active ? "Active" : item.gender}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. SAVE EDITED AUDIO/VIDEO TO SERVER */}
            <div className="p-3 rounded-lg bg-[#0C0D10] border border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-[#F99D1C]" />
                  Save Preset to Server
                </span>
                {props.serverPresetBusy && <Loader2 className="w-3 h-3 animate-spin text-[#F99D1C]" />}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={serverPresetName}
                  onChange={(e) => setServerPresetName(e.target.value)}
                  placeholder="Preset name..."
                  className="flex-1 min-w-0 px-2 py-1.5 rounded bg-[#13151B] border border-white/12 text-[11px] text-white placeholder:text-[#6E7685]"
                />
                <button
                  type="button"
                  disabled={props.serverPresetBusy}
                  onClick={() => {
                    const label = serverPresetName.trim() || `${state.projectName} Preset`;
                    void props.onSavePresetToServer(label);
                    setServerPresetName("");
                  }}
                  className="px-3 py-1.5 rounded bg-white/12 hover:bg-white/20 disabled:opacity-50 text-[11px] font-medium text-white whitespace-nowrap"
                >
                  Save
                </button>
              </div>
              {props.serverPresets.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-white/8 max-h-[115px] overflow-y-auto studio-scroll">
                  {props.serverPresets.map((sp) => (
                    <div key={sp.id} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => props.onLoadServerPreset(sp)}
                        className="flex-1 min-w-0 px-2 py-1 rounded bg-white/5 hover:bg-white/12 text-left transition-colors"
                      >
                        <div className="text-[11px] font-medium text-white truncate">{sp.name}</div>
                        <div className="text-[9px] text-[#8E95A2] truncate">{sp.summary}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void props.onDeleteServerPreset(sp.id)}
                        aria-label="Delete server preset"
                        className="p-1 text-[#6E7685] hover:text-red-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. COLLAPSIBLE ADVANCED STUDIO TOOLS (KEEPS UI CLEAN & CAPCUT-LIKE) */}
            <button
              type="button"
              onClick={() => setShowAdvancedAudio((v) => !v)}
              className="w-full py-2 px-3 rounded-lg bg-white/4 hover:bg-white/8 border border-white/10 text-[11px] font-medium text-[#A3AAB7] hover:text-white flex items-center justify-between transition-colors"
            >
              <span>Advanced Voice FX, Offline TTS &amp; Autotune</span>
              <span className="font-mono text-[10px]">{showAdvancedAudio ? "Hide" : "Show"}</span>
            </button>

            {showAdvancedAudio && (
              <div className="space-y-4 pt-1">
            {/* STAR MASTER VOICE V1 ENGINE */}
            <div className="p-3 rounded-lg bg-[#0C0D10] border border-[#FF5C35]/50 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF8A6B]" />
                  STAR MASTER VOICE V1
                </span>
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#FF5C35]/15 text-[#FF8A6B]">
                  {props.starVoiceProfile?.ttsVoice ?? "bn-BD-NabanitaNeural"} · Offline
                </span>
              </div>
              <p className="text-[10px] text-[#8E95A2] leading-snug">
                Server-side studio narration tuned from your 3 reference voices. Unlimited length, Bangla/English/Banglish auto-detect &amp; QC mastering.
              </p>

              <div className="space-y-1.5">
                <input
                  type="text"
                  value={starTitle}
                  onChange={(e) => setStarTitle(e.target.value)}
                  placeholder={`Video title (or leave blank to use "${state.projectName}")`}
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#13151B] border border-white/12 text-xs text-white placeholder:text-[#6E7685]"
                />
                <textarea
                  rows={3}
                  value={starScript}
                  onChange={(e) => setStarScript(e.target.value)}
                  placeholder="Optional full script (unlimited duration — narrated verbatim without cutting any sentence)..."
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#13151B] border border-white/12 text-xs text-white placeholder:text-[#6E7685] leading-relaxed resize-y"
                  style={{ fontFamily: '"Hind Siliguri", "Plus Jakarta Sans", sans-serif' }}
                />
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={starLanguage}
                  onChange={(e) => setStarLanguage(e.target.value)}
                  aria-label="Star Voice language"
                  className="px-2 py-1.5 rounded bg-[#13151B] border border-white/12 text-[10px] text-white"
                >
                  <option value="auto">Auto Lang</option>
                  <option value="bn-BD">Bangla (BD)</option>
                  <option value="mixed">Mixed BN+EN</option>
                  <option value="banglish">Banglish</option>
                  <option value="en-US">English</option>
                </select>
                <select
                  value={starDeliveryMode}
                  onChange={(e) => setStarDeliveryMode(e.target.value as StarDeliveryMode)}
                  aria-label="Star Voice delivery mode"
                  className="px-2 py-1.5 rounded bg-[#13151B] border border-white/12 text-[10px] text-white"
                >
                  <option value="auto">Auto Tone</option>
                  <option value="commercial">Ad Promo</option>
                  <option value="storytelling">Storytelling</option>
                  <option value="informational">Info</option>
                  <option value="announcement">IVR / Notice</option>
                </select>
                <select
                  value={starOutputFormat}
                  onChange={(e) => setStarOutputFormat(e.target.value as StarOutputFormat)}
                  aria-label="Star Voice output format"
                  className="px-2 py-1.5 rounded bg-[#13151B] border border-white/12 text-[10px] text-white font-mono"
                >
                  <option value="mp3">MP3</option>
                  <option value="wav">WAV</option>
                </select>
              </div>

              {props.starVoiceError && (
                <div className="text-[10px] text-[#FCA5A5] bg-red-950/40 border border-red-500/30 rounded px-2 py-1.5">
                  {props.starVoiceError}
                </div>
              )}

              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={props.starVoiceGenerating}
                  onClick={() =>
                    void props.onGenerateStarVoice({
                      title: starTitle.trim() || state.projectName,
                      script: starScript.trim() || undefined,
                      language: starLanguage,
                      delivery_mode: starDeliveryMode,
                      output_format: starOutputFormat,
                    })
                  }
                  className="flex-1 py-2 px-2.5 rounded-md bg-[#FF5C35] hover:bg-[#E84D28] disabled:opacity-60 text-[11px] font-semibold text-white flex items-center justify-center gap-1.5 transition-colors"
                >
                  {props.starVoiceGenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {props.starVoiceGenerating ? "Synthesizing..." : "Generate Star Narration"}
                </button>
                <button
                  type="button"
                  onClick={() => setStarScript(state.voice.script)}
                  title="Copy active editor script into Star Voice"
                  className="px-2 py-2 rounded-md bg-white/8 hover:bg-white/14 text-[10px] text-[#D1D5DB] whitespace-nowrap"
                >
                  Use Script
                </button>
              </div>

              {/* Latest completed Star Voice result / downloads */}
              {props.starVoiceHistory[0] && props.starVoiceHistory[0].generation_status === "completed" && (
                <div className="p-2 rounded bg-[#13151B] border border-white/10 space-y-1.5 text-[10px]">
                  <div className="flex items-center justify-between text-[#D1D5DB]">
                    <span className="font-mono text-[#15C2B8]">
                      {props.starVoiceHistory[0].duration.toFixed(1)}s · {props.starVoiceHistory[0].detected_language} · {props.starVoiceHistory[0].detected_delivery_mode}
                    </span>
                    <span className="text-[9px] text-[#8E95A2]">
                      {props.starVoiceHistory[0].quality_report?.passed ? "QC Verified" : "Ready"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => props.onApplyStarVoiceRecord(props.starVoiceHistory[0])}
                      className="flex-1 py-1 px-2 rounded bg-[#15C2B8]/20 hover:bg-[#15C2B8]/30 border border-[#15C2B8]/40 text-white font-medium"
                    >
                      Place on Timeline
                    </button>
                    {props.starVoiceHistory[0].wav_url && (
                      <a
                        href={`${props.starVoiceHistory[0].wav_url}?download=1`}
                        className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 text-[#E5E7EB] font-mono"
                      >
                        WAV
                      </a>
                    )}
                    {props.starVoiceHistory[0].mp3_url && (
                      <a
                        href={`${props.starVoiceHistory[0].mp3_url}?download=1`}
                        className="px-2 py-1 rounded bg-white/8 hover:bg-white/14 text-[#E5E7EB] font-mono"
                      >
                        MP3
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* Profile Inspector, Dictionary & Recent History */}
              <button
                type="button"
                onClick={() => setShowStarDetails((v) => !v)}
                className="w-full py-1 text-[10px] text-[#A3AAB7] hover:text-white flex items-center justify-between border-t border-white/8 pt-1.5"
              >
                <span>Master Profile, Pronunciation Dictionary &amp; History ({props.starVoiceHistory.length})</span>
                <span>{showStarDetails ? "Hide" : "Show"}</span>
              </button>

              {showStarDetails && (
                <div className="space-y-2.5 pt-1 border-t border-white/8 text-[10px]">
                  {props.starVoiceProfile && (
                    <div className="p-2 rounded bg-[#13151B] border border-white/8 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          {props.starVoiceProfile.profileId} ({props.starVoiceProfile.ttsModel})
                        </span>
                        <button
                          type="button"
                          disabled={props.starVoiceAnalyzingProfile}
                          onClick={() => void props.onReanalyzeStarProfile()}
                          className="text-[#15C2B8] hover:underline flex items-center gap-1 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-2.5 h-2.5 ${props.starVoiceAnalyzingProfile ? "animate-spin" : ""}`} />
                          Re-Analyze 3 Refs
                        </button>
                      </div>
                      <p className="text-[9px] text-[#9CA3AF] leading-snug">
                        {props.starVoiceProfile.capabilityNote}
                      </p>
                      <div className="text-[9px] text-[#CBD1DB] space-y-0.5 pt-1">
                        <div>• Pitch: {props.starVoiceProfile.commonCharacteristics.vocalPitchAndVariation}</div>
                        <div>• Rhythm: {props.starVoiceProfile.commonCharacteristics.speakingSpeedAndRhythm}</div>
                        <div>• Delivery: {props.starVoiceProfile.commonCharacteristics.sentenceEndingDelivery}</div>
                      </div>
                    </div>
                  )}

                  {/* Custom Pronunciation Dictionary */}
                  <div className="space-y-1">
                    <div className="font-semibold text-[#CBD1DB]">Pronunciation Dictionary</div>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={newDictTerm}
                        onChange={(e) => setNewDictTerm(e.target.value)}
                        placeholder="Word/Brand"
                        className="w-1/2 px-1.5 py-1 rounded bg-[#13151B] border border-white/12 text-[10px] text-white"
                      />
                      <input
                        type="text"
                        value={newDictPron}
                        onChange={(e) => setNewDictPron(e.target.value)}
                        placeholder="Spoken form"
                        className="w-1/2 px-1.5 py-1 rounded bg-[#13151B] border border-white/12 text-[10px] text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newDictTerm.trim() || !newDictPron.trim()) return;
                          const next: StarPronunciationEntry[] = [
                            ...props.starVoiceDictionary,
                            {
                              id: `dict-${Date.now()}`,
                              term: newDictTerm.trim(),
                              pronunciation: newDictPron.trim(),
                              scope: "all",
                              enabled: true,
                            },
                          ];
                          void props.onSaveStarDictionary(next);
                          setNewDictTerm("");
                          setNewDictPron("");
                        }}
                        className="px-2 py-1 rounded bg-[#FF5C35] text-white font-semibold"
                      >
                        Add
                      </button>
                    </div>
                    <div className="space-y-1 max-h-[85px] overflow-y-auto studio-scroll">
                      {props.starVoiceDictionary.map((entry) => (
                        <div key={entry.id} className="flex items-center justify-between gap-1.5 px-1.5 py-1 rounded bg-white/4">
                          <label className="flex items-center gap-1.5 min-w-0 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={entry.enabled}
                              onChange={(e) =>
                                void props.onSaveStarDictionary(
                                  props.starVoiceDictionary.map((d) =>
                                    d.id === entry.id ? { ...d, enabled: e.target.checked } : d
                                  )
                                )
                              }
                              className="accent-[#15C2B8]"
                            />
                            <span className="truncate text-[#E5E7EB]">
                              {entry.term} → {entry.pronunciation}
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              void props.onSaveStarDictionary(
                                props.starVoiceDictionary.filter((d) => d.id !== entry.id)
                              )
                            }
                            aria-label="Remove dictionary entry"
                            className="text-[#6E7685] hover:text-red-400"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Generation History */}
                  {props.starVoiceHistory.length > 0 && (
                    <div className="space-y-1">
                      <div className="font-semibold text-[#CBD1DB]">Recent Star Voice History</div>
                      <div className="space-y-1 max-h-[100px] overflow-y-auto studio-scroll">
                        {props.starVoiceHistory.slice(0, 8).map((rec) => (
                          <div key={rec.request_id} className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={rec.generation_status !== "completed" || !rec.audio_url}
                              onClick={() => props.onApplyStarVoiceRecord(rec)}
                              className="flex-1 min-w-0 px-2 py-1 rounded bg-white/5 hover:bg-white/12 text-left disabled:opacity-50"
                            >
                              <div className="truncate text-white font-medium">{rec.title}</div>
                              <div className="text-[9px] text-[#8E95A2] truncate">
                                {rec.duration.toFixed(1)}s · {rec.detected_language} · {rec.chunks_count} chunk(s) · {rec.generation_status}
                              </div>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Quick Bangladeshi Bangla Template */}
            <button
              type="button"
              onClick={props.onLoadBanglaTemplate}
              className="w-full py-2 px-3 rounded-lg bg-white/6 hover:bg-white/12 border border-white/12 text-xs font-medium text-[#FFD3C6] transition-colors flex items-center justify-center gap-1.5"
            >
              Load Bangladeshi Bangla Reel Preset (বাংলা)
            </button>

            {/* My Own Voice Style Auto-Detector */}
            <div className="p-3 rounded-lg bg-[#0C0D10] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF8A6B]" />
                  My Voice Style Auto-Match
                </span>
                <span className="text-[10px] text-[#8E95A2]">Free DSP</span>
              </div>
              <p className="text-[10px] text-[#8E95A2] leading-snug">
                Upload or record a 5s voice example. Cutframe detects your pitch, warmth &amp; pace automatically and syncs video motion.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={props.voiceAnalyzing}
                  onClick={() => voiceSampleInputRef.current?.click()}
                  className="py-1.5 px-2 rounded-md bg-white/8 hover:bg-white/14 text-[11px] font-medium text-white flex items-center justify-center gap-1 transition-colors"
                >
                  {props.voiceAnalyzing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                  Upload Sample
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleMicRecord()}
                  className={`py-1.5 px-2 rounded-md text-[11px] font-medium flex items-center justify-center gap-1 transition-colors ${
                    recordingSample
                      ? "bg-[#FF5C35] text-white"
                      : "bg-white/8 hover:bg-white/14 text-white"
                  }`}
                >
                  <Mic className="w-3 h-3" />
                  {recordingSample ? "Stop Rec" : "Record Mic"}
                </button>
                <input
                  ref={voiceSampleInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && void props.onAnalyzeVoiceSample(e.target.files[0], false)}
                />
              </div>

              {state.voice.analysis && (
                <div className="pt-2 border-t border-white/8 space-y-1.5 text-[10px]">
                  <div className="text-[#FFD3C6] font-medium truncate">
                    Detected: {state.voice.analysis.detectedToneStyle}
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[#A3AAB7] font-mono tabular-nums">
                    <div>F0: {state.voice.analysis.fundamentalHz}Hz</div>
                    <div>Warm: {state.voice.analysis.warmthScore}%</div>
                    <div>Clarity: {state.voice.analysis.clarityScore}%</div>
                  </div>
                  {state.voice.sampleAudioUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        const segs = state.voice.analysis?.speechSegments ?? [];
                        const coverDur = state.brandKit.coverEnabled ? state.brandKit.coverDuration : 0;
                        const updatedSubs =
                          segs.length > 0 && state.subtitles.length > 0
                            ? state.subtitles.map((cue, i) => {
                                const seg = segs[i];
                                if (!seg) return cue;
                                return {
                                  ...cue,
                                  start: Number((coverDur + seg.start).toFixed(2)),
                                  end: Number((coverDur + seg.end).toFixed(2)),
                                };
                              })
                            : state.subtitles;
                        props.onUpdateSubtitles(updatedSubs);
                        props.onUpdateVoice({
                          audioUrl: state.voice.sampleAudioUrl!,
                          audioBase64: null,
                          enabled: true,
                          syncVideoToVoice: true,
                        });
                      }}
                      className="w-full py-1.5 px-2 rounded bg-[#FF5C35]/20 hover:bg-[#FF5C35]/30 border border-[#FF5C35]/40 text-[10px] font-medium text-white transition-colors"
                    >
                      Use My Recording &amp; Auto-Sync Subtitles
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Male / Female Free Neural Voices (Bangladeshi Bangla + English) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD1DB] font-medium">Bangladeshi &amp; Global Voices</span>
                <label className="flex items-center gap-1.5 text-[11px] text-[#8E95A2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.voice.enabled}
                    onChange={(e) => props.onUpdateVoice({ enabled: e.target.checked })}
                    className="accent-[#FF5C35]"
                  />
                  On
                </label>
              </div>
              <div className="space-y-1.5 max-h-[220px] overflow-y-auto studio-scroll pr-0.5">
                {VOICE_OPTIONS.filter((v) => v.engine === "free_local").map((v) => {
                  const active = state.voice.voiceId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        props.onUpdateVoice({
                          voiceId: v.id,
                          engine: "free_local",
                          language: v.id.startsWith("bn-") ? "bn-BD" : "en-US",
                          pitchSemitones: v.defaultPitchSt,
                          speed: Number((1 + v.defaultRatePct / 100).toFixed(2)),
                          warmth: v.defaultWarmth,
                          presence: v.defaultPresence,
                        })
                      }
                      className={`w-full px-3 py-2 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? "bg-[#FF5C35]/14 border-[#FF5C35] text-white"
                          : "bg-white/3 border-white/8 text-[#D1D5DB] hover:border-white/20"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">
                          {v.name} <span className="font-normal text-[#8E95A2]">· {v.gender}</span>
                        </div>
                        <div className="text-[10px] text-[#8E95A2] truncate">{v.profile}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editable Voice Tone */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#CBD1DB] block">Bangladeshi Tone &amp; Delivery</label>
              <div className="flex flex-wrap gap-1">
                {VOICE_TONE_PRESETS.map((tp) => {
                  const active = state.voice.toneStyle === tp.style;
                  return (
                    <button
                      key={tp.label}
                      type="button"
                      onClick={() =>
                        props.onUpdateVoice({
                          toneStyle: tp.style,
                          pitchSemitones: tp.pitchSt,
                          speed: Number((1 + tp.ratePct / 100).toFixed(2)),
                        })
                      }
                      className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors ${
                        active
                          ? "bg-[#FF5C35]/20 border-[#FF5C35] text-white"
                          : "bg-white/4 border-white/10 text-[#9CA3AF] hover:text-white"
                      }`}
                    >
                      {tp.label}
                    </button>
                  );
                })}
              </div>
              <input
                type="text"
                value={state.voice.toneStyle}
                onChange={(e) => props.onUpdateVoice({ toneStyle: e.target.value })}
                placeholder="Describe exact tone, energy, and pacing..."
                className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white placeholder:text-[#6E7685]"
              />
            </div>

            {/* Script */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#CBD1DB] block">Script (বাংলা বা English)</label>
              <textarea
                rows={4}
                value={state.voice.script}
                onChange={(e) => props.onUpdateVoice({ script: e.target.value })}
                placeholder="আপনার প্রোডাক্টের ভয়েস স্ক্রিপ্ট লিখুন..."
                className="w-full px-2.5 py-2 rounded-lg bg-[#0C0D10] border border-white/12 text-xs text-white leading-relaxed placeholder:text-[#6E7685] resize-none"
                style={{ fontFamily: '"Hind Siliguri", "Plus Jakarta Sans", sans-serif' }}
              />
            </div>

            {props.voiceError && (
              <div className="text-[11px] text-[#FCA5A5] bg-red-950/40 border border-red-500/30 rounded-lg px-2.5 py-2">
                {props.voiceError}
              </div>
            )}

            {/* Generate / Upload / Instant Browser Preview */}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={props.voiceGenerating}
                onClick={props.onGenerateVoiceover}
                className="flex-1 py-2 px-3 rounded-lg bg-[#FF5C35] hover:bg-[#E84D28] disabled:opacity-60 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {props.voiceGenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {props.voiceGenerating ? "Generating..." : "Generate Free Voice"}
              </button>
              <button
                type="button"
                onClick={() => voiceInputRef.current?.click()}
                title="Upload your own voice WAV/MP3"
                className="px-2.5 py-2 rounded-lg bg-white/8 hover:bg-white/14 text-[#E5E7EB] transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <input
                ref={voiceInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && props.onUploadCustomVoice(e.target.files[0])}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
                window.speechSynthesis.cancel();
                const utter = new SpeechSynthesisUtterance(state.voice.script);
                utter.lang = state.voice.voiceId.startsWith("bn-") ? "bn-BD" : "en-US";
                utter.rate = Math.max(0.6, Math.min(1.5, state.voice.speed));
                utter.pitch = Math.max(0.5, Math.min(2, 1 + state.voice.pitchSemitones / 12));
                const voices = window.speechSynthesis.getVoices();
                const match =
                  voices.find((v) => v.lang.toLowerCase().includes("bn-bd")) ||
                  voices.find((v) => v.lang.toLowerCase().includes("bn")) ||
                  voices.find((v) => v.lang.toLowerCase().includes("en"));
                if (match) utter.voice = match;
                window.speechSynthesis.speak(utter);
              }}
              className="w-full py-1.5 px-3 rounded-md bg-white/6 hover:bg-white/12 text-xs text-[#E5E7EB] flex items-center justify-center gap-1.5 transition-colors"
            >
              <Play className="w-3 h-3" />
              Instant Browser Voice Preview
            </button>

            {state.voice.audioUrl && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={props.onToggleVoiceAudition}
                    className={`py-1.5 px-2.5 rounded-md text-[11px] font-medium flex items-center justify-center gap-1.5 transition-colors border ${
                      props.isAuditioningVoice
                        ? "bg-[#FF5C35] border-[#FF5C35] text-white"
                        : "bg-white/10 hover:bg-white/16 border-white/12 text-white"
                    }`}
                  >
                    {props.isAuditioningVoice ? <Square className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                    {props.isAuditioningVoice ? "Stop Monitor" : "Live Monitor"}
                  </button>
                  <button
                    type="button"
                    disabled={props.voiceTrimming}
                    onClick={() => void props.onTrimVoiceSilences()}
                    className="py-1.5 px-2.5 rounded-md bg-white/8 hover:bg-white/14 border border-white/12 text-[11px] font-medium text-[#E5E7EB] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    {props.voiceTrimming ? <Loader2 className="w-3 h-3 animate-spin" /> : <Scissors className="w-3 h-3 text-[#15C2B8]" />}
                    Clean &amp; Trim
                  </button>
                </div>
              </div>
            )}

            {/* Real-Time Auto-Preview + Broadcast Mastering Presets */}
            <div className="p-3 rounded-lg bg-[#0C0D10] border border-[#15C2B8]/35 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Broadcast Mastering Chain</span>
                <label className="flex items-center gap-1.5 text-[10px] text-[#15C2B8] font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.voice.livePreview !== false}
                    onChange={(e) => props.onUpdateVoice({ livePreview: e.target.checked })}
                    className="accent-[#15C2B8]"
                  />
                  Live Auto-Preview
                </label>
              </div>
              <div className="flex flex-wrap gap-1">
                {VOICE_MASTER_PRESETS.map((mp) => {
                  const active = (state.voice.masterPreset ?? "exact_original") === mp.id;
                  return (
                    <button
                      key={mp.id}
                      type="button"
                      title={mp.desc}
                      onClick={() =>
                        props.onUpdateVoice({
                          masterPreset: mp.id as VoiceMasterPresetId,
                          exactPassthrough: mp.id === "exact_original",
                          warmth: mp.warmth,
                          presence: mp.presence,
                          exciter: mp.exciter,
                          studioReverb: mp.studioReverb,
                          vocalDouble: mp.vocalDouble,
                          deNoise: mp.deNoise,
                          autotune: { ...mp.autotune },
                        })
                      }
                      className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors ${
                        active
                          ? "bg-[#15C2B8]/20 border-[#15C2B8] text-white"
                          : "bg-white/4 border-white/10 text-[#9CA3AF] hover:text-white"
                      }`}
                    >
                      {mp.name}
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-[#8E95A2] leading-snug">
                {VOICE_MASTER_PRESETS.find((m) => m.id === (state.voice.masterPreset ?? "exact_original"))?.desc ??
                  "Custom studio vocal chain · any change previews immediately"}
              </p>
            </div>

            {/* Pitch, Tone & Pro Studio FX (Live Real-Time Updates) */}
            <div className="pt-3 border-t border-white/8 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Real-Time Voice &amp; Studio FX</span>
                <span className="text-[10px] text-[#8E95A2]">Zero-lag DSP</span>
              </div>
              <SliderField
                label="Pitch Shift"
                value={state.voice.pitchSemitones}
                valueLabel={`${state.voice.pitchSemitones >= 0 ? "+" : ""}${state.voice.pitchSemitones.toFixed(1)} st`}
                min={-12}
                max={12}
                step={0.5}
                onChange={(pitchSemitones) => props.onUpdateVoice({ pitchSemitones })}
              />
              <SliderField
                label="Speaking Speed"
                value={state.voice.speed}
                valueLabel={`${state.voice.speed.toFixed(2)}×`}
                min={0.65}
                max={1.5}
                step={0.05}
                onChange={(speed) => props.onUpdateVoice({ speed })}
              />
              <SliderField
                label="Chest Warmth (210 Hz)"
                value={state.voice.warmth}
                valueLabel={`${state.voice.warmth >= 0 ? "+" : ""}${state.voice.warmth.toFixed(0)} dB`}
                min={-8}
                max={10}
                step={1}
                onChange={(warmth) => props.onUpdateVoice({ warmth, exactPassthrough: false, masterPreset: "custom" })}
              />
              <SliderField
                label="Clarity Presence (3.2 kHz)"
                value={state.voice.presence}
                valueLabel={`${state.voice.presence >= 0 ? "+" : ""}${state.voice.presence.toFixed(0)} dB`}
                min={-8}
                max={10}
                step={1}
                onChange={(presence) => props.onUpdateVoice({ presence, exactPassthrough: false, masterPreset: "custom" })}
              />
              <SliderField
                label="Harmonic Exciter (Shine)"
                value={state.voice.exciter ?? 0}
                valueLabel={`${Math.round(state.voice.exciter ?? 0)}%`}
                min={0}
                max={100}
                step={2}
                onChange={(exciter) => props.onUpdateVoice({ exciter, exactPassthrough: false, masterPreset: "custom" })}
              />
              <SliderField
                label="De-Mud & Room Clean"
                value={state.voice.deNoise ?? 0}
                valueLabel={`${Math.round(state.voice.deNoise ?? 0)}%`}
                min={0}
                max={100}
                step={2}
                onChange={(deNoise) => props.onUpdateVoice({ deNoise, exactPassthrough: false, masterPreset: "custom" })}
              />
              <SliderField
                label="Studio Room Reverb"
                value={state.voice.studioReverb ?? 0}
                valueLabel={`${Math.round(state.voice.studioReverb ?? 0)}%`}
                min={0}
                max={100}
                step={2}
                onChange={(studioReverb) => props.onUpdateVoice({ studioReverb, exactPassthrough: false, masterPreset: "custom" })}
              />
              <SliderField
                label="Stereo Vocal Doubler"
                value={state.voice.vocalDouble ?? 0}
                valueLabel={`${Math.round(state.voice.vocalDouble ?? 0)}%`}
                min={0}
                max={100}
                step={2}
                onChange={(vocalDouble) => props.onUpdateVoice({ vocalDouble, exactPassthrough: false, masterPreset: "custom" })}
              />
              <SliderField
                label="Voice Level"
                value={state.voice.volume}
                valueLabel={`${Math.round(state.voice.volume * 100)}%`}
                min={0}
                max={1.5}
                step={0.05}
                onChange={(volume) => props.onUpdateVoice({ volume })}
              />
              <SliderField
                label="Start Delay"
                value={state.voice.startOffset}
                valueLabel={`${state.voice.startOffset.toFixed(1)}s`}
                min={0}
                max={4}
                step={0.1}
                onChange={(startOffset) => props.onUpdateVoice({ startOffset })}
              />
              <label className="flex items-center justify-between text-xs text-[#CBD1DB] pt-1 cursor-pointer">
                <span>Sync Live Video Motion to Voice</span>
                <input
                  type="checkbox"
                  checked={state.voice.syncVideoToVoice !== false}
                  onChange={(e) => props.onUpdateVoice({ syncVideoToVoice: e.target.checked })}
                  className="accent-[#FF5C35]"
                />
              </label>
            </div>

            {/* Male & Female Studio Vocal Autotune */}
            {(() => {
              const aut: AutotuneSettings = state.voice.autotune ?? {
                enabled: true,
                gender: "auto",
                scale: "commercial_pop",
                retuneStrength: 58,
                formantShift: 0,
              };
              const updateAut = (patch: Partial<AutotuneSettings>) =>
                props.onUpdateVoice({ autotune: { ...aut, ...patch } });

              return (
                <div className="p-3 rounded-lg bg-[#0C0D10] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">Male &amp; Female Autotune</span>
                    <label className="flex items-center gap-1.5 text-[11px] text-[#CBD1DB] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={aut.enabled}
                        onChange={(e) => updateAut({ enabled: e.target.checked })}
                        className="accent-[#FF5C35]"
                      />
                      On
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "auto", label: "Auto" },
                        { id: "female", label: "Female" },
                        { id: "male", label: "Male" },
                      ] as Array<{ id: AutotuneGender; label: string }>
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => updateAut({ gender: g.id, enabled: true })}
                        className={`py-1.5 rounded text-[11px] font-medium border transition-colors ${
                          aut.gender === g.id
                            ? "bg-[#FF5C35]/20 border-[#FF5C35] text-white"
                            : "bg-white/4 border-white/10 text-[#9CA3AF] hover:text-white"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-[#CBD1DB] block">Pitch-Lock Scale</label>
                    <select
                      value={aut.scale}
                      onChange={(e) => updateAut({ scale: e.target.value as AutotuneScale, enabled: true })}
                      className="w-full px-2.5 py-1.5 rounded-md bg-[#13151B] border border-white/12 text-xs text-white"
                    >
                      {AUTOTUNE_SCALE_OPTIONS.map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.name} — {sc.desc}
                        </option>
                      ))}
                    </select>
                  </div>

                  <SliderField
                    label="Pitch-Lock Strength"
                    value={aut.retuneStrength}
                    valueLabel={`${Math.round(aut.retuneStrength)}%`}
                    min={0}
                    max={100}
                    step={2}
                    onChange={(retuneStrength) => updateAut({ retuneStrength, enabled: true })}
                  />

                  <SliderField
                    label="Formant Tone (Deep ↔ Bright)"
                    value={aut.formantShift}
                    valueLabel={aut.formantShift > 0 ? `+${aut.formantShift}` : `${aut.formantShift}`}
                    min={-6}
                    max={6}
                    step={1}
                    onChange={(formantShift) => updateAut({ formantShift, enabled: true })}
                  />
                </div>
              );
            })()}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Music track list */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD1DB] font-medium">Background Track</span>
                <button
                  type="button"
                  onClick={() => musicInputRef.current?.click()}
                  className="text-[11px] text-[#FF8A6B] hover:text-white flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  Upload MP3
                </button>
                <input
                  ref={musicInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && props.onUploadCustomMusic(e.target.files[0])}
                />
              </div>

              <div className="space-y-1.5">
                {BUILT_IN_TRACKS.map((tr) => {
                  const active = state.music.trackId === tr.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => props.onSelectMusicTrack(tr.id)}
                      className={`w-full px-3 py-2 rounded-lg border text-left transition-colors flex items-center justify-between ${
                        active
                          ? "bg-[#FF5C35]/14 border-[#FF5C35] text-white"
                          : "bg-white/3 border-white/8 text-[#D1D5DB] hover:border-white/20"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{tr.name}</div>
                        <div className="text-[10px] text-[#8E95A2]">{tr.genre}</div>
                      </div>
                      <span className="font-mono tabular-nums text-[10px] text-[#8E95A2]">{tr.bpm} BPM</span>
                    </button>
                  );
                })}
                {state.music.customTrackName && (
                  <button
                    type="button"
                    onClick={() => props.onSelectMusicTrack("custom")}
                    className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between ${
                      state.music.trackId === "custom"
                        ? "bg-[#FF5C35]/14 border-[#FF5C35] text-white"
                        : "bg-white/3 border-white/8 text-[#D1D5DB]"
                    }`}
                  >
                    <span className="text-xs truncate">{state.music.customTrackName}</span>
                    <span className="text-[10px] text-[#8E95A2]">Custom</span>
                  </button>
                )}
              </div>
            </div>

            {/* Auto-Sync Controls */}
            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                onClick={props.onAutoSyncBeats}
                className="w-full py-2 px-3 rounded-lg bg-[#FF5C35] hover:bg-[#E84D28] text-xs font-semibold text-white transition-colors"
              >
                Auto-Sync Cuts to {state.music.bpm} BPM Beats
              </button>
              <div className="flex items-center justify-between text-xs text-[#CBD1DB]">
                <span>Music Volume</span>
                <span className="font-mono tabular-nums text-[11px] text-[#8E95A2]">
                  {Math.round(state.music.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={state.music.volume}
                onChange={(e) => props.onUpdateMusic({ volume: parseFloat(e.target.value) })}
                className="studio-slider"
              />
              <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.music.autoDuck}
                  onChange={(e) => props.onUpdateMusic({ autoDuck: e.target.checked })}
                  className="accent-[#FF5C35]"
                />
                <span>Auto-duck music under voice-over</span>
              </label>
            </div>

            {/* Fine-Tune Bass Studio */}
            <div className="pt-4 border-t border-white/8 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Fine-Tune Bass Studio</span>
                <label className="flex items-center gap-1.5 text-[11px] text-[#8E95A2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={state.bassEq.compressorEnabled}
                    onChange={(e) => props.onUpdateBassEq({ compressorEnabled: e.target.checked })}
                    className="accent-[#FF5C35]"
                  />
                  Limiter
                </label>
              </div>

              <SpectrumMeter
                isPlaying={props.isPlaying}
                subBassGain={state.bassEq.subBass}
                punchBassGain={state.bassEq.punchBass}
                accentColor={state.brandKit.primaryColor || "#FF5C35"}
              />

              <div className="flex flex-wrap gap-1">
                {BASS_EQ_PRESETS.map((p) => {
                  const active = state.bassEq.presetName === p.name;
                  return (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => props.onUpdateBassEq({ ...p.values, presetName: p.name })}
                      className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors ${
                        active
                          ? "bg-[#FF5C35]/20 border-[#FF5C35] text-white"
                          : "bg-white/4 border-white/10 text-[#9CA3AF] hover:text-white"
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>

              <SliderField
                label="Sub-Bass (60 Hz)"
                value={state.bassEq.subBass}
                valueLabel={`${state.bassEq.subBass >= 0 ? "+" : ""}${state.bassEq.subBass.toFixed(1)} dB`}
                min={-12}
                max={14}
                step={0.5}
                onChange={(subBass) => props.onUpdateBassEq({ subBass, presetName: "Custom" })}
              />
              <SliderField
                label="Punch Bass (120 Hz)"
                value={state.bassEq.punchBass}
                valueLabel={`${state.bassEq.punchBass >= 0 ? "+" : ""}${state.bassEq.punchBass.toFixed(1)} dB`}
                min={-10}
                max={12}
                step={0.5}
                onChange={(punchBass) => props.onUpdateBassEq({ punchBass, presetName: "Custom" })}
              />
              <SliderField
                label="Mid Clarity (1.2 kHz)"
                value={state.bassEq.midClarity}
                valueLabel={`${state.bassEq.midClarity >= 0 ? "+" : ""}${state.bassEq.midClarity.toFixed(1)} dB`}
                min={-10}
                max={10}
                step={0.5}
                onChange={(midClarity) => props.onUpdateBassEq({ midClarity, presetName: "Custom" })}
              />
              <SliderField
                label="Treble Air (8 kHz)"
                value={state.bassEq.trebleAir}
                valueLabel={`${state.bassEq.trebleAir >= 0 ? "+" : ""}${state.bassEq.trebleAir.toFixed(1)} dB`}
                min={-10}
                max={10}
                step={0.5}
                onChange={(trebleAir) => props.onUpdateBassEq({ trebleAir, presetName: "Custom" })}
              />
              <SliderField
                label="Analog Saturation Drive"
                value={state.bassEq.drive}
                valueLabel={`${Math.round(state.bassEq.drive)}%`}
                min={0}
                max={100}
                step={1}
                onChange={(drive) => props.onUpdateBassEq({ drive, presetName: "Custom" })}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- CAPTIONS PANEL ---
  if (activePanel === "captions") {
    const addCue = () => {
      const lastEnd = state.subtitles.length > 0 ? Math.max(...state.subtitles.map((s) => s.end)) : 1.4;
      const next: SubtitleCue = {
        id: `sub-${Date.now()}`,
        start: Number(lastEnd.toFixed(1)),
        end: Number((lastEnd + 2.5).toFixed(1)),
        text: "New caption line",
        highlightWord: "caption",
      };
      props.onUpdateSubtitles([...state.subtitles, next]);
    };

    return (
      <div className="p-4 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white font-display">Subtitles</h2>
          <label className="flex items-center gap-1.5 text-xs text-[#CBD1DB] cursor-pointer">
            <input
              type="checkbox"
              checked={state.subtitleSettings.enabled}
              onChange={(e) => props.onUpdateSubtitleSettings({ enabled: e.target.checked })}
              className="accent-[#FF5C35]"
            />
            Show
          </label>
        </div>

        {/* Auto-sync subtitles from exact voice transcript */}
        <div className="p-3 rounded-lg bg-[#0C0D10] border border-[#15C2B8]/40 space-y-2">
          <div className="text-xs font-semibold text-white">Transcript → Auto Subtitles</div>
          <p className="text-[11px] text-[#8E95A2] leading-snug">
            Paste your transcript and sync lines directly to your active voice timing without changing the voice.
          </p>
          <textarea
            rows={3}
            value={state.voice.script}
            onChange={(e) => props.onUpdateVoice({ script: e.target.value })}
            placeholder="Paste your Bangla or English transcript..."
            className="w-full px-2.5 py-2 rounded-md bg-[#13151B] border border-white/12 text-xs text-white placeholder:text-[#6E7685] leading-relaxed resize-y"
            style={{ fontFamily: '"Hind Siliguri", "Plus Jakarta Sans", sans-serif' }}
          />
          <button
            type="button"
            onClick={() => props.onSyncTranscriptToSubtitles()}
            className="w-full py-2 px-3 rounded-md bg-[#15C2B8] hover:bg-[#12afa6] text-[11px] font-semibold text-[#0C0D10] transition-colors"
          >
            Split &amp; Sync to Voice
          </button>
        </div>

        {/* Style selector */}
        <div className="space-y-1.5">
          {SUBTITLE_STYLES.map((st) => {
            const active = state.subtitleSettings.style === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => props.onUpdateSubtitleSettings({ style: st.id })}
                className={`w-full px-3 py-2 rounded-lg border text-left transition-colors flex items-center justify-between ${
                  active
                    ? "bg-[#FF5C35]/14 border-[#FF5C35] text-white"
                    : "bg-white/3 border-white/8 text-[#D1D5DB] hover:border-white/20"
                }`}
              >
                <span className="text-xs font-medium">{st.name}</span>
                <span className="text-[10px] text-[#8E95A2]">{st.desc}</span>
              </button>
            );
          })}
        </div>

        <div className="space-y-3 pt-2 border-t border-white/8">
          <SliderField
            label="Font Size"
            value={state.subtitleSettings.fontSize}
            valueLabel={`${state.subtitleSettings.fontSize}px`}
            min={30}
            max={74}
            step={2}
            onChange={(fontSize) => props.onUpdateSubtitleSettings({ fontSize })}
          />
          <SliderField
            label="Vertical Position"
            value={state.subtitleSettings.yPosition}
            valueLabel={`${Math.round(state.subtitleSettings.yPosition * 100)}%`}
            min={0.18}
            max={0.86}
            step={0.01}
            onChange={(yPosition) => props.onUpdateSubtitleSettings({ yPosition })}
          />
          <SliderField
            label="Backing Opacity"
            value={state.subtitleSettings.bgOpacity}
            valueLabel={`${Math.round(state.subtitleSettings.bgOpacity * 100)}%`}
            min={0}
            max={0.92}
            step={0.02}
            onChange={(bgOpacity) => props.onUpdateSubtitleSettings({ bgOpacity })}
          />
          <div className="grid grid-cols-2 gap-2 pt-1">
            <label className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/10 text-[11px] text-[#CBD1DB]">
              <span>Text</span>
              <input
                type="color"
                value={state.subtitleSettings.textColor}
                onChange={(e) => props.onUpdateSubtitleSettings({ textColor: e.target.value })}
                className="w-5 h-5 bg-transparent border-0 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/10 text-[11px] text-[#CBD1DB]">
              <span>Highlight</span>
              <input
                type="color"
                value={state.subtitleSettings.highlightColor}
                onChange={(e) => props.onUpdateSubtitleSettings({ highlightColor: e.target.value })}
                className="w-5 h-5 bg-transparent border-0 cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Cue editor */}
        <div className="pt-3 border-t border-white/8 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">Timed Lines</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => downloadSrt(state.subtitles, state.projectName)}
                className="px-2 py-1 rounded bg-white/6 hover:bg-white/12 text-[10px] text-[#D1D5DB] flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                SRT
              </button>
              <button
                type="button"
                onClick={addCue}
                className="px-2 py-1 rounded bg-[#FF5C35] hover:bg-[#E84D28] text-[10px] font-medium text-white flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                Line
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {state.subtitles.map((cue) => (
              <div key={cue.id} className="p-2.5 rounded-lg bg-[#0C0D10] border border-white/10 space-y-2">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={cue.start}
                    onChange={(e) =>
                      props.onUpdateSubtitles(
                        state.subtitles.map((c) =>
                          c.id === cue.id ? { ...c, start: Math.max(0, parseFloat(e.target.value) || 0) } : c
                        )
                      )
                    }
                    className="w-16 px-1.5 py-0.5 rounded bg-white/6 text-[10px] font-mono tabular-nums text-white"
                  />
                  <span className="text-[10px] text-[#6E7685]">to</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={cue.end}
                    onChange={(e) =>
                      props.onUpdateSubtitles(
                        state.subtitles.map((c) =>
                          c.id === cue.id ? { ...c, end: Math.max(c.start + 0.3, parseFloat(e.target.value) || 0) } : c
                        )
                      )
                    }
                    className="w-16 px-1.5 py-0.5 rounded bg-white/6 text-[10px] font-mono tabular-nums text-white"
                  />
                  <button
                    type="button"
                    onClick={() => props.onUpdateSubtitles(state.subtitles.filter((c) => c.id !== cue.id))}
                    className="ml-auto p-1 text-[#6E7685] hover:text-red-400"
                    aria-label="Delete caption line"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={cue.text}
                  onChange={(e) =>
                    props.onUpdateSubtitles(
                      state.subtitles.map((c) => (c.id === cue.id ? { ...c, text: e.target.value } : c))
                    )
                  }
                  className="w-full bg-transparent text-xs text-white leading-snug resize-none focus:outline-none"
                />
                <input
                  type="text"
                  value={cue.highlightWord || ""}
                  onChange={(e) =>
                    props.onUpdateSubtitles(
                      state.subtitles.map((c) => (c.id === cue.id ? { ...c, highlightWord: e.target.value } : c))
                    )
                  }
                  placeholder="Highlight word"
                  className="w-full px-2 py-1 rounded bg-white/5 text-[10px] text-[#FF997E] placeholder:text-[#6E7685]"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // --- BRAND KIT PANEL ---
  return (
    <div className="p-4 space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white font-display">Title &amp; Brand</h2>
        <button
          type="button"
          onClick={props.onSaveBrandKit}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#FF5C35] hover:bg-[#E84D28] text-[11px] font-medium text-white transition-colors"
        >
          <Save className="w-3 h-3" />
          Save Kit
        </button>
      </div>

      {/* Server Saved Full Audio & Video Presets */}
      <div className="p-3 rounded-lg bg-[#0C0D10] border border-[#15C2B8]/40 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-[#15C2B8]" />
            Server Saved Audio &amp; Video Presets
          </span>
          {props.serverPresetBusy && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#15C2B8]" />}
        </div>
        <p className="text-[10px] text-[#8E95A2] leading-snug">
          Saves your full edited audio (speed, voice, music) &amp; video (clips, cover, filter, captions, CTA) permanently on the server.
        </p>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={serverPresetName}
            onChange={(e) => setServerPresetName(e.target.value)}
            placeholder="Preset name (e.g. Bexora Ad Final)"
            className="flex-1 min-w-0 px-2 py-1.5 rounded bg-[#13151B] border border-white/12 text-[11px] text-white placeholder:text-[#6E7685]"
          />
          <button
            type="button"
            disabled={props.serverPresetBusy}
            onClick={() => {
              const label = serverPresetName.trim() || `${state.projectName} Preset`;
              void props.onSavePresetToServer(label);
              setServerPresetName("");
            }}
            className="px-2.5 py-1.5 rounded bg-[#FF5C35] hover:bg-[#E84D28] disabled:opacity-50 text-[11px] font-semibold text-white whitespace-nowrap"
          >
            Save to Server
          </button>
        </div>

        {props.serverPresets.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-white/8 max-h-[170px] overflow-y-auto studio-scroll">
            {props.serverPresets.map((sp) => (
              <div
                key={sp.id}
                className="p-2 rounded bg-white/4 hover:bg-white/8 border border-white/10 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-white truncate">{sp.name}</div>
                  <div className="text-[9px] text-[#8E95A2] truncate">{sp.summary}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => props.onLoadServerPreset(sp)}
                    className="px-2 py-1 rounded bg-[#15C2B8]/20 hover:bg-[#15C2B8]/35 border border-[#15C2B8]/40 text-[10px] font-semibold text-white"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => void props.onDeleteServerPreset(sp.id)}
                    aria-label="Delete server preset"
                    className="p-1 text-[#6E7685] hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Ad Campaign Preset Studio (BexoraBD Logo & Covers + Full Campaign Presets) */}
      <div className="p-3 rounded-lg bg-[#0C0D10] border border-[#F99D1C]/40 space-y-3">
        <div className="flex items-center gap-2.5">
          <img
            src={BEXORABD_ASSETS.logo}
            alt="BexoraBD Logo"
            className="w-12 h-8 rounded bg-white object-contain px-1 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white">BexoraBD Ad Preset Studio</div>
            <div className="text-[10px] text-[#8E95A2] truncate">Full Cover + Voice + FX + CTA Campaigns</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => props.onApplyBexoraTheme("hero")}
            className="py-1.5 px-2 rounded-md bg-[#F99D1C] hover:bg-[#e58d12] text-[11px] font-semibold text-[#0C0D10] transition-colors"
          >
            1-Click Hero Theme
          </button>
          <button
            type="button"
            onClick={() => props.onApplyBexoraTheme("emblem")}
            className="py-1.5 px-2 rounded-md bg-white/8 hover:bg-white/14 border border-white/15 text-[11px] font-medium text-white transition-colors"
          >
            Emblem Cover
          </button>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-white/8">
          <div className="text-[10px] uppercase tracking-wider text-[#F99D1C] font-semibold">
            Ready Ad-Friendly Campaigns
          </div>
          {[...AD_CAMPAIGN_PRESETS, ...props.customAdPresets].map((preset) => (
            <div
              key={preset.id}
              className="p-2 rounded-md bg-white/4 hover:bg-white/8 border border-white/10 transition-colors space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-white truncate">{preset.name}</div>
                  <div className="text-[9px] text-[#8E95A2] truncate">{preset.tagline}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => props.onApplyAdPreset(preset)}
                    className="px-2 py-1 rounded bg-[#FF5C35] hover:bg-[#E84D28] text-[10px] font-semibold text-white transition-colors"
                  >
                    Apply
                  </button>
                  {preset.id.startsWith("custom-ad-") && (
                    <button
                      type="button"
                      onClick={() => props.onDeleteCustomAdPreset(preset.id)}
                      aria-label="Delete preset"
                      className="p-1 text-[#6E7685] hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-1 border-t border-white/8 space-y-1.5">
          <div className="text-[10px] text-[#8E95A2]">Save Current Look + Voice + CTA as Ad Preset</div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={customAdPresetName}
              onChange={(e) => setCustomAdPresetName(e.target.value)}
              placeholder="e.g. Eid Flash Sale Ad"
              className="flex-1 min-w-0 px-2 py-1 rounded bg-[#13151B] border border-white/12 text-[11px] text-white placeholder:text-[#6E7685]"
            />
            <button
              type="button"
              onClick={() => {
                if (!customAdPresetName.trim()) return;
                props.onSaveCustomAdPreset(customAdPresetName.trim());
                setCustomAdPresetName("");
              }}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/18 text-[11px] font-medium text-white whitespace-nowrap"
            >
              Save
            </button>
          </div>
        </div>
      </div>

      {/* Saved Kits Switcher */}
      {props.savedBrandKits.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] text-[#8E95A2]">Saved brand kits</div>
          <div className="space-y-1">
            {props.savedBrandKits.map((kit) => (
              <div key={kit.id} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => props.onLoadBrandKit(kit)}
                  className="flex-1 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-left text-xs text-white flex items-center gap-2"
                >
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: kit.primaryColor }} />
                  <span className="truncate">{kit.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => props.onDeleteBrandKit(kit.id)}
                  aria-label="Delete kit"
                  className="p-1.5 text-[#6E7685] hover:text-red-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Identity */}
      <div className="space-y-3">
        <div>
          <label className="text-xs text-[#CBD1DB] block mb-1">Brand Name</label>
          <input
            type="text"
            value={state.brandKit.name}
            onChange={(e) => props.onUpdateBrandKit({ name: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/10 text-[11px] text-[#CBD1DB]">
            <span>Primary</span>
            <input
              type="color"
              value={state.brandKit.primaryColor}
              onChange={(e) => props.onUpdateBrandKit({ primaryColor: e.target.value })}
              className="w-5 h-5 bg-transparent border-0 cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/10 text-[11px] text-[#CBD1DB]">
            <span>Secondary</span>
            <input
              type="color"
              value={state.brandKit.secondaryColor}
              onChange={(e) => props.onUpdateBrandKit({ secondaryColor: e.target.value })}
              className="w-5 h-5 bg-transparent border-0 cursor-pointer"
            />
          </label>
        </div>

        <div>
          <label className="text-xs text-[#CBD1DB] block mb-1">Title &amp; Subtitle Font (Bangla &amp; English)</label>
          <select
            value={state.brandKit.font}
            onChange={(e) => props.onUpdateBrandKit({ font: e.target.value as BrandFont })}
            className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Logo */}
      <div className="pt-3 border-t border-white/8 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Logo Watermark</span>
          <label className="flex items-center gap-1.5 text-[11px] text-[#CBD1DB] cursor-pointer">
            <input
              type="checkbox"
              checked={state.brandKit.logoEnabled}
              onChange={(e) => props.onUpdateBrandKit({ logoEnabled: e.target.checked })}
              className="accent-[#FF5C35]"
            />
            Show
          </label>
        </div>

        <button
          type="button"
          onClick={() => logoInputRef.current?.click()}
          className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-dashed border-white/18 text-xs text-[#E5E7EB] flex items-center justify-center gap-2 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          {state.brandKit.logoUrl ? "Replace Uploaded Logo" : "Upload Logo (PNG / SVG)"}
        </button>
        <input
          ref={logoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && props.onUploadLogo(e.target.files[0])}
        />

        <div className="grid grid-cols-2 gap-1.5">
          {(["badge", "clean"] as const).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => props.onUpdateBrandKit({ logoStyle: style })}
              className={`py-1.5 rounded text-[10px] font-medium border transition-colors ${
                (state.brandKit.logoStyle ?? "badge") === style
                  ? "bg-[#FF5C35]/20 border-[#FF5C35] text-white"
                  : "bg-white/3 border-white/10 text-[#9CA3AF]"
              }`}
            >
              {style === "badge" ? "Studio Pill Frame" : "Transparent Cutout"}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {(["top-left", "top-right", "bottom-left", "bottom-right"] as LogoPosition[]).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => props.onUpdateBrandKit({ logoPosition: pos })}
              className={`py-1.5 rounded text-[10px] font-medium border capitalize transition-colors ${
                state.brandKit.logoPosition === pos
                  ? "bg-[#FF5C35]/20 border-[#FF5C35] text-white"
                  : "bg-white/3 border-white/10 text-[#9CA3AF]"
              }`}
            >
              {pos.replace("-", " ")}
            </button>
          ))}
        </div>

        <SliderField
          label="Logo Scale"
          value={state.brandKit.logoScale}
          valueLabel={`${Math.round(state.brandKit.logoScale * 100)}%`}
          min={0.08}
          max={0.34}
          step={0.01}
          onChange={(logoScale) => props.onUpdateBrandKit({ logoScale })}
        />
        <SliderField
          label="Logo Opacity"
          value={state.brandKit.logoOpacity}
          valueLabel={`${Math.round(state.brandKit.logoOpacity * 100)}%`}
          min={0.15}
          max={1}
          step={0.05}
          onChange={(logoOpacity) => props.onUpdateBrandKit({ logoOpacity })}
        />
      </div>

      {/* Cover Slate */}
      <div className="pt-3 border-t border-white/8 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Cover Intro Slate</span>
          <label className="flex items-center gap-1.5 text-[11px] text-[#CBD1DB] cursor-pointer">
            <input
              type="checkbox"
              checked={state.brandKit.coverEnabled}
              onChange={(e) => props.onUpdateBrandKit({ coverEnabled: e.target.checked })}
              className="accent-[#FF5C35]"
            />
            On
          </label>
        </div>

        <button
          type="button"
          onClick={() => coverInputRef.current?.click()}
          className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-dashed border-white/18 text-xs text-[#E5E7EB] flex items-center justify-center gap-2 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          Upload Custom Cover Image
        </button>
        <input
          ref={coverInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && props.onUploadCover(e.target.files[0])}
        />

        <input
          type="text"
          value={state.brandKit.coverHeadline}
          onChange={(e) => props.onUpdateBrandKit({ coverHeadline: e.target.value })}
          placeholder="Cover headline"
          className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white"
        />
        <input
          type="text"
          value={state.brandKit.coverSubhead}
          onChange={(e) => props.onUpdateBrandKit({ coverSubhead: e.target.value })}
          placeholder="Offer / subhead"
          className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white"
        />
        <SliderField
          label="Cover Duration"
          value={state.brandKit.coverDuration}
          valueLabel={`${state.brandKit.coverDuration.toFixed(1)}s`}
          min={0.6}
          max={3.5}
          step={0.1}
          onChange={(coverDuration) => props.onUpdateBrandKit({ coverDuration })}
        />
      </div>

      {/* Outro Ad CTA Banner */}
      <div className="pt-3 border-t border-white/8 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white">Ad Offer CTA Outro Banner</span>
          <label className="flex items-center gap-1.5 text-[11px] text-[#CBD1DB] cursor-pointer">
            <input
              type="checkbox"
              checked={state.brandKit.ctaEnabled !== false}
              onChange={(e) => props.onUpdateBrandKit({ ctaEnabled: e.target.checked })}
              className="accent-[#FF5C35]"
            />
            Show
          </label>
        </div>
        <input
          type="text"
          value={state.brandKit.ctaText ?? ""}
          onChange={(e) => props.onUpdateBrandKit({ ctaText: e.target.value })}
          placeholder="CTA Button Text (e.g. আজই অর্ডার করুন →)"
          className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white"
        />
        <input
          type="text"
          value={state.brandKit.ctaBadge ?? ""}
          onChange={(e) => props.onUpdateBrandKit({ ctaBadge: e.target.value })}
          placeholder="Delivery / Offer Badge"
          className="w-full px-2.5 py-1.5 rounded-md bg-[#0C0D10] border border-white/12 text-xs text-white"
        />
      </div>
    </div>
  );
}
