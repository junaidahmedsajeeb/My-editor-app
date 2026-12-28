import React, { useRef, useState } from "react";
import { Plus, Trash2, ArrowLeftRight, ZoomIn, ZoomOut, Music, Mic, Type, Wand2, Loader2 } from "lucide-react";
import type { ClipItem, EditorState, TransitionType } from "../types";
import { TRANSITIONS } from "../data/presets";
import { getTotalDuration } from "../engine/renderCanvas";
import { formatTimecode } from "../utils/exportUtils";

interface TimelineProps {
  state: EditorState;
  currentTime: number;
  selectedClipId: string | null;
  onSelectClip: (id: string) => void;
  onSeek: (time: number) => void;
  onAddClipClick: () => void;
  onSmartAutoCut: () => void;
  autocutBusy?: boolean;
  onDeleteClip: (id: string) => void;
  onUpdateTransition: (clipId: string, type: TransitionType) => void;
  onOpenPanel: (panel: "audio" | "captions" | "brand" | "transitions") => void;
}

export function Timeline({
  state,
  currentTime,
  selectedClipId,
  onSelectClip,
  onSeek,
  onAddClipClick,
  onSmartAutoCut,
  autocutBusy,
  onDeleteClip,
  onUpdateTransition,
  onOpenPanel,
}: TimelineProps) {
  const [pxPerSec, setPxPerSec] = useState(74);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [transMenuClipId, setTransMenuClipId] = useState<string | null>(null);

  const totalDuration = getTotalDuration(state);
  const coverDur = state.brandKit.coverEnabled ? state.brandKit.coverDuration : 0;
  const contentWidth = Math.max(760, Math.ceil((totalDuration + 1) * pxPerSec));

  // Beat markers from music BPM
  const beatInterval = state.music.bpm > 0 ? 60 / state.music.bpm : 0.5;
  const beatMarkers: number[] = [];
  if (state.music.enabled && state.music.trackId !== "none") {
    for (let t = beatInterval; t < totalDuration; t += beatInterval) {
      beatMarkers.push(t);
    }
  }

  // Ruler major ticks
  const rulerTicks: number[] = [];
  const step = pxPerSec < 55 ? 2 : 1;
  for (let t = 0; t <= Math.ceil(totalDuration); t += step) {
    rulerTicks.push(t);
  }

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(contentWidth, clientX - rect.left));
    const sec = Math.max(0, Math.min(totalDuration, x / pxPerSec));
    onSeek(sec);
  };

  const handleRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    seekFromClientX(e.clientX);
  };

  const handleRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    seekFromClientX(e.clientX);
  };

  return (
    <div className="h-[228px] shrink-0 bg-[#111318] border-t border-white/8 flex flex-col select-none">
      {/* Timeline Toolbar */}
      <div className="h-9 px-4 border-b border-white/6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-medium text-[#F4F5F7] whitespace-nowrap">Timeline</span>
          <span className="text-white/20" aria-hidden="true">·</span>
          <span className="text-xs font-mono tabular-nums text-[#8E95A2] whitespace-nowrap">
            {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
          </span>
          {state.music.autoSyncBeats && (
            <>
              <span className="text-white/20" aria-hidden="true">·</span>
              <span className="text-[11px] text-[#FF8A6B] whitespace-nowrap">
                Beat-synced ({state.music.bpm} BPM)
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={autocutBusy}
            onClick={onSmartAutoCut}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-white bg-[#FF5C35]/20 hover:bg-[#FF5C35]/35 border border-[#FF5C35]/50 rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            title="Convert normal video into smart Hook-Benefit-CTA ad cuts"
          >
            {autocutBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-[#FF8A6B]" />}
            Smart Ad Auto-Cut
          </button>
          <button
            type="button"
            onClick={onAddClipClick}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#F4F5F7] bg-white/6 hover:bg-white/12 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Media
          </button>
          <div className="h-4 w-px bg-white/10 mx-1" />
          <button
            type="button"
            onClick={() => setPxPerSec((p) => Math.max(38, p - 14))}
            aria-label="Zoom out timeline"
            className="p-1 text-[#8E95A2] hover:text-white rounded transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono tabular-nums text-[#8E95A2] w-9 text-center">
            {Math.round((pxPerSec / 74) * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setPxPerSec((p) => Math.min(160, p + 14))}
            aria-label="Zoom in timeline"
            className="p-1 text-[#8E95A2] hover:text-white rounded transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Tracks Area */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Track Labels */}
        <div className="w-28 shrink-0 border-r border-white/6 bg-[#0F1116] flex flex-col pt-6 text-[11px] text-[#8E95A2]">
          <div className="h-14 px-3 flex items-center font-medium text-[#D1D5DB]">Video</div>
          <button
            type="button"
            onClick={() => onOpenPanel("captions")}
            className="h-8 px-3 flex items-center gap-1.5 hover:text-white text-left transition-colors"
          >
            <Type className="w-3 h-3 shrink-0" />
            Captions
          </button>
          <button
            type="button"
            onClick={() => onOpenPanel("audio")}
            className="h-8 px-3 flex items-center gap-1.5 hover:text-white text-left transition-colors"
          >
            <Mic className="w-3 h-3 shrink-0" />
            Voice-Over
          </button>
          <button
            type="button"
            onClick={() => onOpenPanel("audio")}
            className="h-8 px-3 flex items-center gap-1.5 hover:text-white text-left transition-colors"
          >
            <Music className="w-3 h-3 shrink-0" />
            Music
          </button>
        </div>

        {/* Scrollable Track Lane */}
        <div className="flex-1 overflow-x-auto overflow-y-hidden studio-scroll relative">
          <div ref={trackRef} className="relative h-full" style={{ width: `${contentWidth}px` }}>
            {/* Time Ruler */}
            <div
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              className="h-6 border-b border-white/6 relative cursor-ew-resize bg-[#0E1015]"
            >
              {rulerTicks.map((t) => (
                <div
                  key={t}
                  className="absolute top-0 bottom-0 flex flex-col justify-between pointer-events-none"
                  style={{ left: `${t * pxPerSec}px` }}
                >
                  <span className="text-[10px] font-mono tabular-nums text-[#6E7685] pl-1 leading-none pt-1">
                    {t}s
                  </span>
                  <div className="w-px h-1.5 bg-white/15" />
                </div>
              ))}
              {/* Subtle BPM tick marks along ruler bottom */}
              {beatMarkers.map((bt, idx) => (
                <div
                  key={`b-${idx}`}
                  className="absolute bottom-0 w-px h-1 bg-[#FF5C35]/40 pointer-events-none"
                  style={{ left: `${bt * pxPerSec}px` }}
                />
              ))}
            </div>

            {/* Video Track */}
            <div className="h-14 relative flex items-center border-b border-white/5 px-0 py-1.5">
              {/* Cover Slate Block */}
              {state.brandKit.coverEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenPanel("brand");
                    onSeek(0.1);
                  }}
                  className="h-11 rounded-md bg-[#2A2320] border border-[#FF5C35]/45 hover:border-[#FF5C35] overflow-hidden relative shrink-0 mr-px transition-colors text-left"
                  style={{ width: `${Math.max(46, coverDur * pxPerSec)}px` }}
                  title="Cover Slate — click to edit in Brand Kit"
                >
                  {state.brandKit.coverImageUrl && (
                    <img
                      src={state.brandKit.coverImageUrl}
                      alt="Cover slate"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-55"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-1.5 py-1 flex flex-col justify-end">
                    <span className="text-[10px] font-semibold text-white truncate">Cover</span>
                    <span className="text-[9px] font-mono tabular-nums text-white/75">{coverDur.toFixed(1)}s</span>
                  </div>
                </button>
              )}

              {/* Clips */}
              {state.clips.map((clip: ClipItem, idx: number) => {
                const isSelected = clip.id === selectedClipId;
                const width = Math.max(54, clip.duration * pxPerSec);
                const hasNext = idx < state.clips.length - 1;
                const transMeta = TRANSITIONS.find((t) => t.id === clip.transitionOut);

                return (
                  <div key={clip.id} className="relative h-11 shrink-0 mr-px flex items-center" style={{ width: `${width}px` }}>
                    <div
                      onClick={() => onSelectClip(clip.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && onSelectClip(clip.id)}
                      className={`group w-full h-full rounded-md overflow-hidden relative border transition-colors ${
                        isSelected
                          ? "border-[#FF5C35] ring-1 ring-[#FF5C35]/50"
                          : "border-white/12 hover:border-white/30"
                      }`}
                    >
                      {clip.kind === "image" ? (
                        <img
                          src={clip.src}
                          alt={clip.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover opacity-75"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#1C212A] flex items-center justify-center text-[10px] text-white/60">
                          Video
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent px-2 py-1 flex items-end justify-between gap-1">
                        <div className="min-w-0">
                          <div className="text-[10px] font-medium text-white truncate">{clip.name}</div>
                          <div className="text-[9px] font-mono tabular-nums text-white/70">{clip.duration.toFixed(1)}s</div>
                        </div>
                        {state.clips.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteClip(clip.id);
                            }}
                            aria-label={`Remove ${clip.name}`}
                            className="opacity-0 group-hover:opacity-100 p-1 bg-black/60 hover:bg-red-500/80 text-white rounded transition-opacity"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Transition connector button between clips */}
                    {hasNext && (
                      <div className="absolute -right-2.5 z-20">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTransMenuClipId(transMenuClipId === clip.id ? null : clip.id);
                            onSelectClip(clip.id);
                          }}
                          title={`Transition: ${transMeta?.name ?? clip.transitionOut}`}
                          className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                            transMenuClipId === clip.id
                              ? "bg-[#FF5C35] border-[#FF5C35] text-white"
                              : "bg-[#191C23] border-white/25 text-[#D1D5DB] hover:border-[#FF5C35] hover:text-white"
                          }`}
                        >
                          <ArrowLeftRight className="w-2.5 h-2.5" />
                        </button>

                        {transMenuClipId === clip.id && (
                          <div
                            className="fixed z-50 bg-[#1A1D24] border border-white/15 rounded-lg p-1.5 shadow-2xl w-44"
                            style={{ transform: "translate(-40%, -115%)" }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="text-[10px] font-medium text-[#8E95A2] px-2 py-1">Select transition</div>
                            {TRANSITIONS.map((tr) => (
                              <button
                                key={tr.id}
                                type="button"
                                onClick={() => {
                                  onUpdateTransition(clip.id, tr.id);
                                  setTransMenuClipId(null);
                                }}
                                className={`w-full text-left px-2 py-1.5 rounded text-xs flex items-center justify-between transition-colors ${
                                  clip.transitionOut === tr.id
                                    ? "bg-[#FF5C35]/20 text-[#FF997E]"
                                    : "text-[#E5E7EB] hover:bg-white/8"
                                }`}
                              >
                                <span>{tr.name}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Captions Track */}
            <div className="h-8 relative border-b border-white/5 flex items-center">
              {state.subtitleSettings.enabled ? (
                state.subtitles.map((cue) => (
                  <button
                    key={cue.id}
                    type="button"
                    onClick={() => {
                      onOpenPanel("captions");
                      onSeek(cue.start + 0.05);
                    }}
                    className="absolute h-5 rounded bg-[#232833] border border-white/10 hover:border-white/30 px-1.5 text-[10px] text-[#E5E7EB] truncate text-left transition-colors"
                    style={{
                      left: `${cue.start * pxPerSec}px`,
                      width: `${Math.max(24, (cue.end - cue.start) * pxPerSec - 2)}px`,
                    }}
                    title={cue.text}
                  >
                    {cue.text}
                  </button>
                ))
              ) : (
                <span className="text-[10px] text-[#6E7685] pl-2">Captions hidden</span>
              )}
            </div>

            {/* Voice-Over Track */}
            <div className="h-8 relative border-b border-white/5 flex items-center">
              {state.voice.audioUrl && state.voice.enabled ? (
                <button
                  type="button"
                  onClick={() => onOpenPanel("audio")}
                  className="absolute h-5 rounded bg-[#2F211B] border border-[#FF5C35]/40 px-2 flex items-center gap-2 text-[10px] text-[#FFD3C6] truncate hover:border-[#FF5C35] transition-colors"
                  style={{
                    left: `${state.voice.startOffset * pxPerSec}px`,
                    width: `${Math.max(80, (totalDuration - state.voice.startOffset - 0.3) * pxPerSec)}px`,
                  }}
                >
                  <span className="truncate font-medium">
                    {state.voice.voiceId} · {state.voice.pitchSemitones >= 0 ? `+${state.voice.pitchSemitones}` : state.voice.pitchSemitones} st · {state.voice.speed.toFixed(2)}x
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenPanel("audio")}
                  className="text-[10px] text-[#6E7685] hover:text-[#D1D5DB] pl-2 transition-colors"
                >
                  No voice-over generated yet · Click to add male/female voice
                </button>
              )}
            </div>

            {/* Music Track */}
            <div className="h-8 relative flex items-center">
              {state.music.enabled && state.music.trackId !== "none" ? (
                <button
                  type="button"
                  onClick={() => onOpenPanel("audio")}
                  className="absolute h-5 rounded bg-[#1A252E] border border-white/15 hover:border-white/35 px-2 flex items-center overflow-hidden text-[10px] text-[#CBE2F5] transition-colors"
                  style={{ left: 0, width: `${totalDuration * pxPerSec}px` }}
                >
                  <span className="truncate z-10 font-medium">
                    {state.music.customTrackName || state.music.trackId.replace(/_/g, " ")} · {state.music.bpm} BPM · Bass {state.bassEq.subBass >= 0 ? `+${state.bassEq.subBass}` : state.bassEq.subBass} dB
                  </span>
                  {/* Visual beat markers inside music clip */}
                  {beatMarkers.map((bt, i) => (
                    <span
                      key={i}
                      className="absolute top-0 bottom-0 w-px bg-white/12 pointer-events-none"
                      style={{ left: `${bt * pxPerSec}px` }}
                    />
                  ))}
                </button>
              ) : (
                <span className="text-[10px] text-[#6E7685] pl-2">Background music muted</span>
              )}
            </div>

            {/* Playhead */}
            <div
              className="absolute top-0 bottom-0 w-px bg-[#FF5C35] pointer-events-none z-30"
              style={{ left: `${Math.min(contentWidth, currentTime * pxPerSec)}px` }}
            >
              <div className="w-2.5 h-2.5 -ml-[4.5px] bg-[#FF5C35] rounded-xs rotate-45 -mt-1" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
