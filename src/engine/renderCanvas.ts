import type {
  ClipItem,
  EditorState,
  FilterSettings,
  SubtitleCue,
  TransitionType,
} from "../types";
import { VOICE_ENVELOPE_FPS } from "./voiceAnalyzer";

export type LoadedMedia = HTMLImageElement | HTMLVideoElement;

export interface RenderAssets {
  mediaMap: Map<string, LoadedMedia>;
  logoImage: HTMLImageElement | null;
  coverImage: HTMLImageElement | null;
}

export function getTotalDuration(state: EditorState): number {
  const coverDur = state.brandKit.coverEnabled ? state.brandKit.coverDuration : 0;
  const clipsDur = state.clips.reduce((acc, c) => acc + c.duration, 0);
  return Math.max(1, coverDur + clipsDur);
}

function getSourceDims(media: LoadedMedia): { sw: number; sh: number } {
  if (media instanceof HTMLVideoElement) {
    return { sw: media.videoWidth || 1080, sh: media.videoHeight || 1920 };
  }
  return { sw: media.naturalWidth || 1080, sh: media.naturalHeight || 1920 };
}

function buildCssFilter(filter: FilterSettings): string {
  const k = filter.intensity;
  const b = 1 + (filter.brightness - 1) * k;
  const c = 1 + (filter.contrast - 1) * k;
  const s = 1 + (filter.saturation - 1) * k;
  const sepia = filter.temperature > 0 ? (filter.temperature / 40) * 0.24 * k : 0;
  const hue = filter.temperature < 0 ? (filter.temperature / 40) * 16 * k : 0;
  return `brightness(${b.toFixed(3)}) contrast(${c.toFixed(3)}) saturate(${s.toFixed(3)}) sepia(${sepia.toFixed(3)}) hue-rotate(${hue.toFixed(1)}deg)`;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  media: LoadedMedia,
  w: number,
  h: number,
  zoom = 1,
  panX = 0,
  panY = 0
): void {
  const { sw, sh } = getSourceDims(media);
  if (sw === 0 || sh === 0) return;
  const srcRatio = sw / sh;
  const dstRatio = w / h;
  let drawW = w;
  let drawH = h;
  if (srcRatio > dstRatio) {
    drawH = h * zoom;
    drawW = drawH * srcRatio;
  } else {
    drawW = w * zoom;
    drawH = drawW / srcRatio;
  }
  const x = (w - drawW) / 2 + panX * (drawW - w) * 0.4;
  const y = (h - drawH) / 2 + panY * (drawH - h) * 0.4;
  ctx.drawImage(media, x, y, drawW, drawH);
}

function getVoiceEnergy(state: EditorState, time: number): number {
  if (!state.voice.enabled || state.voice.syncVideoToVoice === false) return 0;
  const env = state.voice.envelope;
  if (!env || env.length === 0) return 0;
  const rel = time - state.voice.startOffset;
  if (rel < 0) return 0;
  const idxFloat = rel * VOICE_ENVELOPE_FPS;
  const idx0 = Math.floor(idxFloat);
  if (idx0 >= env.length) return 0;
  const idx1 = Math.min(env.length - 1, idx0 + 1);
  const frac = idxFloat - idx0;
  return env[idx0] * (1 - frac) + env[idx1] * frac;
}

function drawProductDuoCard(
  ctx: CanvasRenderingContext2D,
  productMedia: LoadedMedia,
  w: number,
  h: number,
  tSec: number,
  voiceEnergy: number,
  mode: NonNullable<ClipItem["liveMode"]>,
  accentColor: string
): void {
  const cardSize = Math.round(w * (mode === "baby_play" ? 0.3 : 0.28));
  const { sw, sh } = getSourceDims(productMedia);
  const ratio = sw / Math.max(1, sh);
  const boxW = ratio >= 1 ? cardSize : Math.round(cardSize * ratio);
  const boxH = ratio >= 1 ? Math.round(cardSize / ratio) : cardSize;

  const bob = Math.sin(tSec * (mode === "baby_play" ? 3.2 : 2.1)) * (h * 0.012);
  const tilt =
    mode === "baby_play"
      ? Math.sin(tSec * 2.5) * 0.06
      : mode === "man_model"
        ? -0.04 + voiceEnergy * 0.04
        : Math.sin(tSec * 1.6) * 0.035;
  const popScale = 1 + voiceEnergy * 0.1;

  const cx = mode === "man_model" ? w * 0.78 : w * 0.77;
  const cy = mode === "baby_play" ? h * 0.61 + bob : h * 0.64 + bob;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(popScale, popScale);

  // Studio drop shadow + soft aura
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = Math.round(w * 0.035);
  ctx.shadowOffsetY = Math.round(h * 0.01);

  const pad = Math.round(w * 0.016);
  const frameW = boxW + pad * 2;
  const frameH = boxH + pad * 2;
  const r = Math.round(w * 0.03);

  ctx.fillStyle = "rgba(18, 20, 26, 0.82)";
  roundRect(ctx, -frameW / 2, -frameH / 2, frameW, frameH, r);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = accentColor || "rgba(255,255,255,0.45)";
  ctx.lineWidth = Math.max(2, Math.round(w * 0.004));
  ctx.stroke();

  ctx.save();
  roundRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, Math.max(4, r - pad / 2));
  ctx.clip();
  ctx.drawImage(productMedia, -boxW / 2, -boxH / 2, boxW, boxH);
  ctx.restore();

  ctx.restore();
}

function drawLiveSceneAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tSec: number,
  voiceEnergy: number,
  mode: NonNullable<ClipItem["liveMode"]>,
  assets: RenderAssets,
  clip: ClipItem,
  accentColor: string
): void {
  if (mode === "none") return;

  ctx.save();
  if (mode === "baby_play") {
    // Warm joyful glow & gentle floating bokeh sparkles
    const pulse = 0.14 + voiceEnergy * 0.16;
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.06, w * 0.5, h * 0.45, w * 0.72);
    glow.addColorStop(0, `rgba(255, 224, 145, ${pulse.toFixed(3)})`);
    glow.addColorStop(1, "rgba(255, 190, 95, 0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 8; i++) {
      const seed = i * 1.73;
      const px = ((0.14 + 0.72 * ((Math.sin(seed * 3.1) + 1) / 2)) + Math.sin(tSec * 0.9 + seed) * 0.04) * w;
      const py = (((0.88 - ((tSec * 0.11 + i * 0.13) % 0.8))) * h);
      const rad = w * (0.014 + (i % 3) * 0.008) * (1 + voiceEnergy * 0.35);
      const orb = ctx.createRadialGradient(px, py, 0, px, py, rad);
      orb.addColorStop(0, "rgba(255, 245, 200, 0.75)");
      orb.addColorStop(1, "rgba(255, 210, 120, 0)");
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === "woman_model" || mode === "man_model") {
    // Editorial studio rim light sweep synced to voice & rhythm
    const sweepX = (0.2 + ((tSec * 0.22) % 0.8)) * w;
    const alpha = (mode === "man_model" ? 0.16 : 0.13) + voiceEnergy * 0.16;
    const beam = ctx.createLinearGradient(sweepX - w * 0.28, 0, sweepX + w * 0.28, h);
    beam.addColorStop(0, "rgba(255,255,255,0)");
    beam.addColorStop(0.5, mode === "woman_model" ? `rgba(255, 232, 214, ${alpha.toFixed(3)})` : `rgba(205, 230, 255, ${alpha.toFixed(3)})`);
    beam.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, w, h);
  } else if (mode === "product_orbit") {
    const auraAlpha = 0.16 + voiceEnergy * 0.22;
    const aura = ctx.createRadialGradient(w * 0.5, h * 0.52, w * 0.05, w * 0.5, h * 0.52, w * 0.52);
    aura.addColorStop(0, `rgba(255, 255, 255, ${auraAlpha.toFixed(3)})`);
    aura.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();

  if (clip.productOverlaySrc) {
    const prodMedia = assets.mediaMap.get(clip.productOverlaySrc);
    if (prodMedia) {
      drawProductDuoCard(ctx, prodMedia, w, h, tSec, voiceEnergy, mode, accentColor);
    }
  }
}

function drawClip(
  ctx: CanvasRenderingContext2D,
  clip: ClipItem,
  progress: number,
  w: number,
  h: number,
  assets: RenderAssets,
  extraZoom = 1,
  extraX = 0,
  extraY = 0,
  liveOpts?: { tSec: number; voiceEnergy: number; accentColor: string }
): void {
  const media = assets.mediaMap.get(clip.src);
  if (!media) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#1C1F26");
    grad.addColorStop(1, "#0E1014");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = `600 ${Math.round(w * 0.04)}px Outfit, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(clip.name, w / 2, h / 2);
    return;
  }

  let zoom = 1.04;
  let panX = 0;
  let panY = 0;
  let liveAngle = 0;
  let liveOffsetY = 0;
  const p = Math.max(0, Math.min(1, progress));
  const tSec = liveOpts?.tSec ?? p * clip.duration;
  const voiceEnergy = clip.voiceReactive !== false ? (liveOpts?.voiceEnergy ?? 0) : 0;
  const mode = clip.liveMode ?? "none";

  if (clip.motion === "zoom-in") {
    zoom = 1.0 + p * 0.12;
  } else if (clip.motion === "zoom-out") {
    zoom = 1.14 - p * 0.12;
  } else if (clip.motion === "pan-right") {
    zoom = 1.12;
    panX = -0.6 + p * 1.2;
  } else if (clip.motion === "pan-left") {
    zoom = 1.12;
    panX = 0.6 - p * 1.2;
  } else {
    zoom = 1.02;
  }

  // 2.5D Live Scene Kinematics (reacts smoothly to time + voice envelope)
  if (mode === "baby_play") {
    const bounce = Math.abs(Math.sin(tSec * 2.8));
    zoom += 0.04 + bounce * 0.025 + voiceEnergy * 0.04;
    liveAngle = Math.sin(tSec * 2.2) * 0.018;
    liveOffsetY = -bounce * (h * 0.012);
    panX += Math.sin(tSec * 1.4) * 0.18;
  } else if (mode === "woman_model") {
    zoom += 0.05 + Math.sin(tSec * 1.7) * 0.018 + voiceEnergy * 0.032;
    liveAngle = Math.sin(tSec * 1.35) * 0.012;
    panX += Math.sin(tSec * 1.1) * 0.28;
    panY += Math.cos(tSec * 1.7) * 0.14;
  } else if (mode === "man_model") {
    zoom += 0.06 + voiceEnergy * 0.055;
    liveAngle = Math.cos(tSec * 1.9) * 0.015;
    panX += Math.cos(tSec * 1.5) * 0.26;
  } else if (mode === "product_orbit") {
    zoom += 0.05 + voiceEnergy * 0.05;
    liveOffsetY = Math.sin(tSec * 2.4) * (h * 0.018);
  } else if (voiceEnergy > 0.05) {
    zoom += voiceEnergy * 0.028;
  }

  ctx.save();
  ctx.translate(extraX + w / 2, extraY + h / 2 + liveOffsetY);
  if (liveAngle !== 0) ctx.rotate(liveAngle);
  ctx.translate(-w / 2, -h / 2);
  drawCoverImage(ctx, media, w, h, zoom * extraZoom, panX, panY);
  ctx.restore();

  if (mode !== "none") {
    ctx.save();
    ctx.translate(extraX, extraY);
    drawLiveSceneAtmosphere(
      ctx,
      w,
      h,
      tSec,
      voiceEnergy,
      mode,
      assets,
      clip,
      liveOpts?.accentColor ?? "#FF5C35"
    );
    ctx.restore();
  }
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function renderTransition(
  ctx: CanvasRenderingContext2D,
  type: TransitionType,
  t: number, // 0..1
  w: number,
  h: number,
  fromClip: ClipItem,
  fromProgress: number,
  toClip: ClipItem,
  toProgress: number,
  assets: RenderAssets,
  liveOpts?: { tSec: number; voiceEnergy: number; accentColor: string }
): void {
  const e = easeInOutCubic(t);

  switch (type) {
    case "cross_dissolve": {
      drawClip(ctx, fromClip, fromProgress, w, h, assets, 1, 0, 0, liveOpts);
      ctx.save();
      ctx.globalAlpha = e;
      drawClip(ctx, toClip, toProgress, w, h, assets, 1, 0, 0, liveOpts);
      ctx.restore();
      break;
    }
    case "whip_pan": {
      const offset = e * w;
      ctx.save();
      ctx.filter = `blur(${Math.sin(t * Math.PI) * 14}px)`;
      drawClip(ctx, fromClip, fromProgress, w, h, assets, 1.08, -offset, 0, liveOpts);
      drawClip(ctx, toClip, toProgress, w, h, assets, 1.08, w - offset, 0, liveOpts);
      ctx.restore();
      break;
    }
    case "slide_push": {
      const offset = e * h;
      drawClip(ctx, fromClip, fromProgress, w, h, assets, 1.02, 0, -offset * 0.45, liveOpts);
      drawClip(ctx, toClip, toProgress, w, h, assets, 1.02, 0, h - offset, liveOpts);
      break;
    }
    case "zoom_punch": {
      if (t < 0.5) {
        const sub = t * 2;
        drawClip(ctx, fromClip, fromProgress, w, h, assets, 1 + sub * sub * 0.45, 0, 0, liveOpts);
      } else {
        const sub = (t - 0.5) * 2;
        const rev = 1 - sub;
        drawClip(ctx, toClip, toProgress, w, h, assets, 1 + rev * rev * 0.45, 0, 0, liveOpts);
      }
      const flash = Math.pow(1 - Math.abs(t - 0.5) * 2, 2.5);
      ctx.fillStyle = `rgba(255,255,255,${(flash * 0.25).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case "film_burn": {
      drawClip(ctx, t < 0.5 ? fromClip : toClip, t < 0.5 ? fromProgress : toProgress, w, h, assets, 1, 0, 0, liveOpts);
      const intensity = Math.sin(t * Math.PI);
      const grad = ctx.createRadialGradient(w * 0.65, h * 0.35, w * 0.05, w * 0.5, h * 0.5, w * 0.9);
      grad.addColorStop(0, `rgba(255, 224, 155, ${(intensity * 0.95).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(255, 108, 42, ${(intensity * 0.72).toFixed(3)})`);
      grad.addColorStop(1, `rgba(120, 22, 6, ${(intensity * 0.28).toFixed(3)})`);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      break;
    }
    case "glitch_flash": {
      const sliceCount = 8;
      const sliceH = h / sliceCount;
      const jitter = Math.sin(t * Math.PI) * w * 0.08;
      for (let i = 0; i < sliceCount; i++) {
        const useNext = t > 0.45 || (i % 2 === 0 && t > 0.25);
        const dx = ((i % 2 === 0 ? 1 : -1) * jitter * Math.sin(i * 3.1 + t * 24));
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, i * sliceH, w, sliceH + 1);
        ctx.clip();
        drawClip(ctx, useNext ? toClip : fromClip, useNext ? toProgress : fromProgress, w, h, assets, 1.04, dx, 0, liveOpts);
        ctx.restore();
      }
      ctx.fillStyle = `rgba(255, 92, 53, ${(Math.sin(t * Math.PI) * 0.2).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      break;
    }
    case "morph_blur": {
      const blur = Math.sin(t * Math.PI) * 20;
      ctx.save();
      ctx.filter = `blur(${blur.toFixed(1)}px)`;
      drawClip(ctx, fromClip, fromProgress, w, h, assets, 1 + e * 0.08, 0, 0, liveOpts);
      ctx.globalAlpha = e;
      drawClip(ctx, toClip, toProgress, w, h, assets, 1.08 - e * 0.08, 0, 0, liveOpts);
      ctx.restore();
      break;
    }
    case "iris_reveal": {
      drawClip(ctx, fromClip, fromProgress, w, h, assets, 1, 0, 0, liveOpts);
      ctx.save();
      const maxR = Math.hypot(w, h) * 0.6;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, maxR * e, 0, Math.PI * 2);
      ctx.clip();
      drawClip(ctx, toClip, toProgress, w, h, assets, 1, 0, 0, liveOpts);
      ctx.restore();
      break;
    }
  }
}

function drawCoverSlate(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: EditorState,
  assets: RenderAssets,
  localProgress: number
): void {
  const { brandKit } = state;
  const coverMedia = assets.coverImage ?? (state.clips[0] ? assets.mediaMap.get(state.clips[0].src) : null);

  if (coverMedia) {
    drawCoverImage(ctx, coverMedia, w, h, 1.02 + localProgress * 0.055, 0, 0);
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#1E222A");
    grad.addColorStop(1, "#0B0C0F");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Soft lower scrim so cream/studio covers stay luminous while bottom typography pops
  const scrim = ctx.createLinearGradient(0, h * 0.42, 0, h);
  scrim.addColorStop(0, "rgba(10, 15, 28, 0)");
  scrim.addColorStop(0.58, "rgba(10, 15, 28, 0.58)");
  scrim.addColorStop(1, "rgba(10, 15, 28, 0.92)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  const reveal = Math.min(1, localProgress / 0.35);
  const yLift = (1 - easeInOutCubic(reveal)) * (h * 0.025);

  ctx.save();
  ctx.globalAlpha = reveal;
  ctx.textAlign = "center";

  // Dual-tone brand accent rule
  const barW = Math.round(w * 0.16);
  ctx.fillStyle = brandKit.primaryColor;
  ctx.fillRect((w - barW) / 2, h * 0.65 + yLift, barW * 0.65, Math.max(4, Math.round(h * 0.0045)));
  ctx.fillStyle = brandKit.secondaryColor || "#15C2B8";
  ctx.fillRect((w - barW) / 2 + barW * 0.68, h * 0.65 + yLift, barW * 0.32, Math.max(4, Math.round(h * 0.0045)));

  // Headline
  const fontName = brandKit.font;
  const headSize = Math.round(w * 0.076);
  ctx.font = `700 ${headSize}px "${fontName}", "Hind Siliguri", "Anek Bangla", Outfit, sans-serif`;
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(0,0,0,0.58)";
  ctx.shadowBlur = 18;

  const lines = wrapTextLines(ctx, brandKit.coverHeadline || state.projectName, w * 0.84);
  lines.slice(0, 2).forEach((line, i) => {
    ctx.fillText(line, w / 2, h * 0.7 + i * headSize * 1.15 + yLift);
  });

  // Subhead
  const nextY = h * 0.7 + lines.slice(0, 2).length * headSize * 1.12 + yLift;
  if (brandKit.coverSubhead) {
    const subSize = Math.round(w * 0.031);
    ctx.font = `500 ${subSize}px "Hind Siliguri", "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
    ctx.fillStyle = "#F8FAFC";
    ctx.shadowBlur = 10;
    ctx.fillText(brandKit.coverSubhead, w / 2, nextY + subSize * 0.9);
  }

  // Ad CTA Pill on Cover
  if (brandKit.ctaEnabled !== false && brandKit.ctaText) {
    const btnSize = Math.round(w * 0.033);
    ctx.font = `700 ${btnSize}px "Hind Siliguri", Outfit, sans-serif`;
    const textW = ctx.measureText(brandKit.ctaText).width;
    const pillW = Math.min(w * 0.76, textW + Math.round(w * 0.1));
    const pillH = Math.round(btnSize * 1.9);
    const pillX = (w - pillW) / 2;
    const pillY = h * 0.84 + yLift;

    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = brandKit.primaryColor || "#F99D1C";
    roundRect(ctx, pillX, pillY, pillW, pillH, Math.round(pillH / 2));
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#0F172A";
    ctx.textBaseline = "middle";
    ctx.fillText(brandKit.ctaText, w / 2, pillY + pillH / 2 + 1);
  }

  ctx.restore();
}

function drawAdCtaOutro(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  state: EditorState,
  outroProgress: number
): void {
  const { brandKit } = state;
  if (brandKit.ctaEnabled === false || !brandKit.ctaText) return;
  const ease = easeInOutCubic(Math.min(1, outroProgress * 2.2));
  const slideY = (1 - ease) * (h * 0.06);

  ctx.save();
  ctx.globalAlpha = ease;

  const boxW = Math.round(w * 0.84);
  const boxH = Math.round(h * 0.115);
  const bx = (w - boxW) / 2;
  const by = h * 0.845 + slideY;
  const rad = Math.round(w * 0.032);

  ctx.shadowColor = "rgba(0,0,0,0.58)";
  ctx.shadowBlur = 24;
  ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
  roundRect(ctx, bx, by, boxW, boxH, rad);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = brandKit.primaryColor || "#F99D1C";
  ctx.lineWidth = Math.max(2, Math.round(w * 0.004));
  ctx.stroke();

  const ctaSize = Math.round(w * 0.036);
  ctx.font = `700 ${ctaSize}px "${brandKit.font}", "Hind Siliguri", sans-serif`;
  ctx.fillStyle = brandKit.primaryColor || "#F99D1C";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(brandKit.ctaText, w / 2, by + boxH * (brandKit.ctaBadge ? 0.38 : 0.5));

  if (brandKit.ctaBadge) {
    const badgeSize = Math.round(w * 0.025);
    ctx.font = `500 ${badgeSize}px "Hind Siliguri", "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = "#E2E8F0";
    ctx.fillText(brandKit.ctaBadge, w / 2, by + boxH * 0.72);
  }

  ctx.restore();
}

function drawFilterOverlays(ctx: CanvasRenderingContext2D, w: number, h: number, filter: FilterSettings, time: number): void {
  const k = filter.intensity;
  // Temperature tint overlay
  if (Math.abs(filter.temperature) > 2) {
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    const alpha = (Math.abs(filter.temperature) / 40) * 0.25 * k;
    ctx.fillStyle = filter.temperature > 0 ? `rgba(255, 178, 86, ${alpha})` : `rgba(88, 170, 255, ${alpha})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Matte fade lift
  if (filter.fade > 0.01) {
    ctx.fillStyle = `rgba(28, 28, 32, ${(filter.fade * 0.55 * k).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  // Vignette
  if (filter.vignette > 0.01) {
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, Math.hypot(w, h) * 0.58);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, `rgba(0,0,0,${(filter.vignette * 0.85 * k).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Film grain specks (lightweight deterministic pattern)
  if (filter.grain > 0.02) {
    ctx.save();
    const count = Math.floor(filter.grain * 240);
    const seed = Math.floor(time * 18);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    for (let i = 0; i < count; i++) {
      const rx = ((Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1 + 1) % 1;
      const ry = ((Math.sin(i * 93.9898 + seed * 19.123) * 28473.123) % 1 + 1) % 1;
      ctx.fillRect(rx * w, ry * h, Math.max(1.5, w * 0.002), Math.max(1.5, w * 0.002));
    }
    ctx.restore();
  }
}

function drawLogo(ctx: CanvasRenderingContext2D, w: number, h: number, state: EditorState, assets: RenderAssets): void {
  const { brandKit } = state;
  if (!brandKit.logoEnabled) return;
  const padX = Math.round(w * 0.05);
  const padY = Math.round(h * 0.044);

  ctx.save();
  ctx.globalAlpha = brandKit.logoOpacity;

  if (assets.logoImage) {
    const targetW = w * brandKit.logoScale;
    const aspect = assets.logoImage.naturalHeight / Math.max(1, assets.logoImage.naturalWidth);
    const targetH = targetW * aspect;
    const x = brandKit.logoPosition.includes("right") ? w - targetW - padX : padX;
    const y = brandKit.logoPosition.includes("bottom") ? h - targetH - padY : padY;

    if (brandKit.logoStyle !== "clean") {
      // Studio rounded badge trims outer whitespace & frames logo crisply over dark/bright video
      const badgeH = Math.min(targetH * 0.72, targetW * 0.44);
      const badgeW = targetW + Math.round(w * 0.024);
      const bx = brandKit.logoPosition.includes("right") ? w - badgeW - padX : padX;
      const by = brandKit.logoPosition.includes("bottom") ? h - badgeH - padY : padY;
      const radius = Math.round(w * 0.022);

      ctx.save();
      ctx.shadowColor = "rgba(0,0,0,0.42)";
      ctx.shadowBlur = Math.round(w * 0.024);
      ctx.shadowOffsetY = Math.round(h * 0.004);
      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      roundRect(ctx, bx, by, badgeW, badgeH, radius);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = brandKit.primaryColor || "rgba(249, 157, 28, 0.45)";
      ctx.lineWidth = Math.max(1.5, Math.round(w * 0.003));
      ctx.stroke();

      roundRect(ctx, bx, by, badgeW, badgeH, radius);
      ctx.clip();
      const imgPadX = Math.round(w * 0.012);
      const drawW = badgeW - imgPadX * 2;
      const drawH = drawW * aspect;
      ctx.drawImage(assets.logoImage, bx + imgPadX, by + (badgeH - drawH) / 2, drawW, drawH);
      ctx.restore();
    } else {
      ctx.drawImage(assets.logoImage, x, y, targetW, targetH);
    }
  } else {
    // Clean brand wordmark fallback when no image logo is uploaded
    const text = brandKit.name.trim() || "Brand";
    const fontSize = Math.round(w * 0.032);
    ctx.font = `600 ${fontSize}px "${brandKit.font}", "Hind Siliguri", Outfit, sans-serif`;
    ctx.textAlign = brandKit.logoPosition.includes("right") ? "right" : "left";
    ctx.textBaseline = brandKit.logoPosition.includes("bottom") ? "bottom" : "top";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 10;
    const x = brandKit.logoPosition.includes("right") ? w - padX : padX;
    const y = brandKit.logoPosition.includes("bottom") ? h - padY : padY;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawSubtitle(
  ctx: CanvasRenderingContext2D,
  cue: SubtitleCue,
  w: number,
  h: number,
  state: EditorState
): void {
  const { subtitleSettings, brandKit } = state;
  const scale = w / 1080;
  const fontSize = Math.round(subtitleSettings.fontSize * scale);
  const maxWidth = w * 0.84;
  const centerY = h * subtitleSettings.yPosition;

  const fontWeight = subtitleSettings.style === "kinetic" ? 700 : subtitleSettings.style === "editorial" ? 600 : 600;
  const fontFace =
    subtitleSettings.style === "editorial"
      ? '"Tiro Bangla", "Playfair Display", Georgia, serif'
      : `"${brandKit.font}", "Hind Siliguri", "Noto Sans Bengali", "Plus Jakarta Sans", sans-serif`;

  ctx.save();
  ctx.font = `${fontWeight} ${fontSize}px ${fontFace}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const lines = wrapTextLines(ctx, cue.text, maxWidth);
  const lineHeight = fontSize * 1.28;
  const totalH = lines.length * lineHeight;
  const startY = centerY - totalH / 2 + lineHeight / 2;

  // Boxed backing
  if (subtitleSettings.style === "boxed" || (subtitleSettings.style === "kinetic" && subtitleSettings.bgOpacity > 0)) {
    let maxLineW = 0;
    for (const line of lines) {
      maxLineW = Math.max(maxLineW, ctx.measureText(line).width);
    }
    const padX = Math.round(28 * scale);
    const padY = Math.round(16 * scale);
    const boxW = Math.min(w * 0.92, maxLineW + padX * 2);
    const boxH = totalH + padY * 2;
    const radius = Math.round(12 * scale);

    ctx.fillStyle = `rgba(10, 11, 14, ${subtitleSettings.bgOpacity.toFixed(2)})`;
    roundRect(ctx, (w - boxW) / 2, centerY - boxH / 2, boxW, boxH, radius);
    ctx.fill();
  }

  const stripPunct = (s: string) => s.toLowerCase().replace(/[.,!?;:"'()\[\]·—–।]/g, "").trim();
  const hlTarget = cue.highlightWord ? stripPunct(cue.highlightWord) : "";

  lines.forEach((line, idx) => {
    const words = line.split(" ");
    const lineW = ctx.measureText(line).width;
    let cursorX = (w - lineW) / 2;
    const y = startY + idx * lineHeight;

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const normalized = stripPunct(word);
      const isHighlight = Boolean(hlTarget) && normalized === hlTarget;
      const wordWidth = ctx.measureText(word).width;
      const spaceWidth = ctx.measureText(" ").width;

      if (subtitleSettings.style === "underline" && isHighlight) {
        ctx.fillStyle = subtitleSettings.highlightColor || brandKit.primaryColor;
        ctx.fillRect(cursorX, y + fontSize * 0.52, wordWidth, Math.max(3, Math.round(5 * scale)));
      }

      if (subtitleSettings.style === "minimal" || subtitleSettings.style === "editorial") {
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = Math.round(18 * scale);
        ctx.shadowOffsetY = Math.round(3 * scale);
      } else {
        ctx.shadowColor = "rgba(0,0,0,0.45)";
        ctx.shadowBlur = Math.round(8 * scale);
        ctx.shadowOffsetY = 0;
      }

      ctx.fillStyle = isHighlight
        ? subtitleSettings.highlightColor || brandKit.primaryColor
        : subtitleSettings.textColor;

      ctx.fillText(word, cursorX, y);
      cursorX += wordWidth + spaceWidth;
    }
  });

  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  state: EditorState,
  time: number,
  w: number,
  h: number,
  assets: RenderAssets,
  options?: { forceCoverOnly?: boolean }
): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#0A0B0E";
  ctx.fillRect(0, 0, w, h);

  if (options?.forceCoverOnly) {
    ctx.save();
    ctx.filter = buildCssFilter(state.filter);
    drawCoverSlate(ctx, w, h, state, assets, 0.65);
    ctx.restore();
    drawFilterOverlays(ctx, w, h, state.filter, 0);
    drawLogo(ctx, w, h, state, assets);
    return;
  }

  const coverDur = state.brandKit.coverEnabled ? state.brandKit.coverDuration : 0;
  const voiceEnergy = getVoiceEnergy(state, time);
  const liveOpts = {
    tSec: time,
    voiceEnergy,
    accentColor: state.brandKit.primaryColor || "#FF5C35",
  };

  ctx.save();
  ctx.filter = buildCssFilter(state.filter);

  if (state.brandKit.coverEnabled && time < coverDur) {
    drawCoverSlate(ctx, w, h, state, assets, time / Math.max(0.01, coverDur));
  } else if (state.clips.length > 0) {
    const clipTime = Math.max(0, time - coverDur);
    let cursor = 0;
    let drawn = false;

    for (let i = 0; i < state.clips.length; i++) {
      const clip = state.clips[i];
      const clipStart = cursor;
      const clipEnd = cursor + clip.duration;
      const nextClip = state.clips[i + 1];
      const transDur = nextClip ? Math.min(clip.transitionDuration, clip.duration * 0.45, nextClip.duration * 0.45) : 0;

      if (clipTime >= clipStart && clipTime < clipEnd) {
        const localProgress = (clipTime - clipStart) / Math.max(0.01, clip.duration);

        if (nextClip && transDur > 0 && clipTime >= clipEnd - transDur) {
          const transProgress = (clipTime - (clipEnd - transDur)) / transDur;
          renderTransition(
            ctx,
            clip.transitionOut,
            transProgress,
            w,
            h,
            clip,
            localProgress,
            nextClip,
            transProgress * (transDur / Math.max(0.01, nextClip.duration)),
            assets,
            liveOpts
          );
        } else {
          drawClip(ctx, clip, localProgress, w, h, assets, 1, 0, 0, liveOpts);
        }
        drawn = true;
        break;
      }
      cursor = clipEnd;
    }

    if (!drawn) {
      const last = state.clips[state.clips.length - 1];
      drawClip(ctx, last, 1, w, h, assets, 1, 0, 0, liveOpts);
    }
  }
  ctx.restore();

  // Filter tint, fade, vignette, grain
  drawFilterOverlays(ctx, w, h, state.filter, time);

  // Subtle top/bottom vignette for logo & subtitle readability
  if (state.brandKit.logoEnabled || state.subtitleSettings.enabled) {
    const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.18);
    topGrad.addColorStop(0, "rgba(0,0,0,0.38)");
    topGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, h * 0.18);
  }

  // Brand logo watermark
  drawLogo(ctx, w, h, state, assets);

  // Burned-in subtitles (skip during cover slate for clean thumbnail)
  if (state.subtitleSettings.enabled && !(state.brandKit.coverEnabled && time < coverDur)) {
    const activeCue = state.subtitles.find((s) => time >= s.start && time < s.end);
    if (activeCue) {
      drawSubtitle(ctx, activeCue, w, h, state);
    }
  }

  // Ad CTA end-card banner on final 1.6s of the ad
  const totalDur = getTotalDuration(state);
  const ctaWindow = 1.65;
  if (
    state.brandKit.ctaEnabled !== false &&
    state.brandKit.ctaText &&
    totalDur > coverDur + ctaWindow &&
    time >= totalDur - ctaWindow
  ) {
    drawAdCtaOutro(ctx, w, h, state, (time - (totalDur - ctaWindow)) / ctaWindow);
  }
}
