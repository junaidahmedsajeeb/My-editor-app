import type { EditorState, ExportResolution, SubtitleCue } from "../types";
import { getExportDimensions } from "../data/presets";
import { drawFrame, getTotalDuration, type RenderAssets } from "../engine/renderCanvas";
import { audioEngine } from "../engine/audioEngine";

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe % 1) * 100);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(hundredths).padStart(2, "0")}`;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function toSrtTimestamp(seconds: number): string {
  const s = Math.max(0, seconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
}

export function downloadSrt(subtitles: SubtitleCue[], projectName: string): void {
  const sorted = [...subtitles].sort((a, b) => a.start - b.start);
  const content = sorted
    .map((cue, idx) => `${idx + 1}\n${toSrtTimestamp(cue.start)} --> ${toSrtTimestamp(cue.end)}\n${cue.text}\n`)
    .join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const slug = projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "cutframe";
  triggerDownload(blob, `${slug}-subtitles.srt`);
}

export function downloadCoverPng(state: EditorState, assets: RenderAssets, resolution: ExportResolution): void {
  const { width, height } = getExportDimensions(state.aspectRatio, resolution);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  drawFrame(ctx, state, 0, width, height, assets, { forceCoverOnly: true });
  canvas.toBlob((blob) => {
    if (!blob) return;
    const slug = state.projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "cutframe";
    triggerDownload(blob, `${slug}-cover-${resolution}.png`);
  }, "image/png");
}

export function pickSupportedMimeType(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "video/webm", ext: "webm" };
}

export async function exportVideoReel(
  state: EditorState,
  assets: RenderAssets,
  resolution: ExportResolution,
  fps: 30 | 60,
  onProgress: (pct: number) => void,
  preferServerMp4 = true
): Promise<{ filename: string; ext: string; width: number; height: number }> {
  const { width, height } = getExportDimensions(state.aspectRatio, resolution);
  const totalDuration = getTotalDuration(state);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize high-resolution export canvas.");
  }

  // Render first frame before capture starts
  drawFrame(ctx, state, 0, width, height, assets);

  const videoStream = canvas.captureStream(fps);
  const audioStream = audioEngine.getExportStream();

  const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (audioStream) {
    tracks.push(...audioStream.getAudioTracks());
  }
  const combinedStream = new MediaStream(tracks);

  const { mimeType, ext } = pickSupportedMimeType();
  const bitrate = resolution === "4k" ? 18_000_000 : resolution === "1080p" ? 8_500_000 : 4_000_000;

  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: bitrate,
    audioBitsPerSecond: 192_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  // Ensure any video clip elements restart from 0
  assets.mediaMap.forEach((media) => {
    if (media instanceof HTMLVideoElement) {
      media.currentTime = 0;
      media.muted = true;
      void media.play().catch(() => {});
    }
  });

  const completion = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
    recorder.onerror = (ev) => {
      reject(new Error(`Recording error: ${String(ev)}`));
    };
  });

  await audioEngine.startPlayback(0, totalDuration, state.music, state.voice, state.bassEq);
  recorder.start(150);

  const startedAt = performance.now();

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = (performance.now() - startedAt) / 1000;
      const isSpeaking =
        state.voice.enabled &&
        Boolean(state.voice.audioUrl) &&
        elapsed >= state.voice.startOffset &&
        elapsed <= state.voice.startOffset + Math.max(2, totalDuration - state.voice.startOffset - 0.3);

      audioEngine.updateMixVolumes(state.music, state.voice, isSpeaking);
      drawFrame(ctx, state, Math.min(elapsed, totalDuration), width, height, assets);
      onProgress(Math.min(95, Math.round((elapsed / totalDuration) * 95)));

      if (elapsed >= totalDuration) {
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  audioEngine.stop();
  recorder.stop();

  let finalBlob = await completion;
  let finalExt = ext;

  if (preferServerMp4 && ext === "webm") {
    try {
      const res = await fetch("/api/export/mp4", {
        method: "POST",
        headers: { "Content-Type": "video/webm" },
        body: finalBlob,
      });
      if (res.ok) {
        const mp4Blob = await res.blob();
        if (mp4Blob.size > 1000) {
          finalBlob = mp4Blob;
          finalExt = "mp4";
        }
      }
    } catch {
      // fallback silently to WebM
    }
  }

  onProgress(100);

  const slug = state.projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "cutframe";
  const filename = `${slug}-${state.aspectRatio.replace(":", "x")}-${resolution}.${finalExt}`;
  triggerDownload(finalBlob, filename);

  return { filename, ext: finalExt, width, height };
}
