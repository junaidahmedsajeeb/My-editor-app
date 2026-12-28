import type { AutotuneSettings, BassEqSettings, MusicSettings, VoiceSettings } from "../types";
import { BUILT_IN_TRACKS, VOICE_OPTIONS, type MusicTrackMeta } from "../data/presets";
import { tuneVoiceBuffer } from "./voiceAutotune";

function resolveVoiceGender(voice: VoiceSettings): "Female" | "Male" {
  const autGender = voice.autotune?.gender;
  if (autGender === "female") return "Female";
  if (autGender === "male") return "Male";
  if (voice.analysis?.detectedGender) return voice.analysis.detectedGender;
  const meta = VOICE_OPTIONS.find((v) => v.id === voice.voiceId);
  return meta?.gender ?? "Female";
}

function isExactVoiceMode(voice: VoiceSettings): boolean {
  return Boolean(voice.exactPassthrough || voice.masterPreset === "exact_original");
}

function getAutotuneFilterValues(voice: VoiceSettings): {
  hpfHz: number;
  mudCutDb: number;
  formantFreq: number;
  formantGain: number;
  deEssGain: number;
  airGain: number;
  exciterAmount: number;
  reverbMix: number;
  doubleMix: number;
  compRatio: number;
} {
  if (isExactVoiceMode(voice)) {
    return {
      hpfHz: 10,
      mudCutDb: 0,
      formantFreq: 1800,
      formantGain: 0,
      deEssGain: 0,
      airGain: 0,
      exciterAmount: 0,
      reverbMix: 0,
      doubleMix: 0,
      compRatio: 1.0,
    };
  }

  const aut: AutotuneSettings | undefined = voice.autotune;
  const gender = resolveVoiceGender(voice);
  const strength = aut?.enabled ? aut.retuneStrength / 100 : 0;
  const shift = aut?.enabled ? aut.formantShift : 0;
  const baseFormant = gender === "Female" ? 2650 : 1250;
  const formantFreq = Math.max(550, Math.min(4800, baseFormant + shift * 140));
  const formantGain = aut?.enabled
    ? shift * 0.8 + (gender === "Female" ? 2.2 : 1.8) * strength
    : 0;

  const deNoise = Math.max(0, Math.min(100, voice.deNoise ?? 45)) / 100;
  const exciter = Math.max(0, Math.min(100, voice.exciter ?? 35)) / 100;
  const reverb = Math.max(0, Math.min(100, voice.studioReverb ?? 14)) / 100;
  const dbl = Math.max(0, Math.min(100, voice.vocalDouble ?? 18)) / 100;

  return {
    hpfHz: (gender === "Female" ? 115 : 78) + deNoise * 25,
    mudCutDb: -3.2 * deNoise,
    formantFreq,
    formantGain,
    deEssGain: -3.8 * Math.max(strength, deNoise * 0.55),
    airGain: (gender === "Female" ? 3.5 : 2.2) * strength + exciter * 2.8,
    exciterAmount: exciter * 32,
    reverbMix: reverb * 0.34,
    doubleMix: dbl * 0.36,
    compRatio: aut?.enabled ? 3.5 + strength * 4.5 : 2.8,
  };
}

function createWarmSaturationCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(0, amount) * 0.4;
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = k === 0 ? x : ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

function createStudioRoomImpulse(ctx: BaseAudioContext, seconds = 0.42, decay = 3.2): AudioBuffer {
  const len = Math.max(1024, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      // Warm damped early reflection density
      const white = Math.random() * 2 - 1;
      data[i] = white * env * (i < 400 ? 0.55 : 0.28);
    }
  }
  return buf;
}

function semitonesToRatio(semitones: number): number {
  return Math.pow(2, semitones / 12);
}

/**
 * Generates a rich, loopable stereo music track using OfflineAudioContext.
 */
export async function synthesizeMusicBuffer(
  track: MusicTrackMeta,
  durationSeconds: number,
  sampleRate = 44100
): Promise<AudioBuffer> {
  const safeDuration = Math.max(4, Math.min(90, durationSeconds));
  const ctx = new OfflineAudioContext(2, Math.ceil(safeDuration * sampleRate), sampleRate);

  const stepDuration = 60 / track.bpm / 4;
  const barDuration = stepDuration * 16;
  const totalSteps = Math.ceil(safeDuration / stepDuration);
  const totalBars = Math.ceil(safeDuration / barDuration);

  const synthMaster = ctx.createGain();
  synthMaster.gain.value = 0.72;
  synthMaster.connect(ctx.destination);

  const noiseBuffer = ctx.createBuffer(1, sampleRate * 0.4, sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) {
    noiseData[i] = Math.random() * 2 - 1;
  }

  for (let bar = 0; bar < totalBars; bar++) {
    const t = bar * barDuration;
    if (t >= safeDuration) break;
    const chord = track.chords[bar % track.chords.length];
    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, t);
    chordGain.gain.exponentialRampToValueAtTime(0.09, t + 0.12);
    chordGain.gain.setValueAtTime(0.075, Math.min(safeDuration, t + barDuration * 0.8));
    chordGain.gain.exponentialRampToValueAtTime(0.0001, Math.min(safeDuration, t + barDuration));

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.setValueAtTime(track.id === "bass_drop" ? 900 : 1600, t);
    padFilter.Q.value = 0.8;

    chordGain.connect(padFilter);
    padFilter.connect(synthMaster);

    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime((idx - 1) * 4, t);
      osc.connect(chordGain);
      osc.start(t);
      osc.stop(Math.min(safeDuration, t + barDuration + 0.05));
    });
  }

  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepDuration;
    if (t >= safeDuration) break;
    const p = step % 16;

    if (track.kickPattern[p]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const punch = track.id === "bass_drop" ? 155 : 128;
      osc.frequency.setValueAtTime(punch, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      gain.gain.setValueAtTime(0.55, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain);
      gain.connect(synthMaster);
      osc.start(t);
      osc.stop(t + 0.3);
    }

    const bassStep = track.bassPattern[p];
    if (p === 0 || bassStep !== 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = track.id === "minimal_pulse" || track.id === "bass_drop" ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(track.baseFreq * semitonesToRatio(bassStep), t);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(track.id === "bass_drop" ? 320 : 420, t);
      filter.frequency.exponentialRampToValueAtTime(140, t + stepDuration * 2.5);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + stepDuration * (track.id === "ambient_atelier" ? 5 : 2.8));
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(synthMaster);
      osc.start(t);
      osc.stop(t + stepDuration * 5.2);
    }

    if (track.snarePattern[p]) {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1850;
      filter.Q.value = 1.1;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(synthMaster);
      noise.start(t);
      noise.stop(t + 0.15);
    }

    if (track.hatPattern[p]) {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 6800;
      const gain = ctx.createGain();
      const accent = p % 4 === 2 ? 0.08 : 0.045;
      gain.gain.setValueAtTime(accent, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(synthMaster);
      noise.start(t);
      noise.stop(t + 0.055);
    }
  }

  return await ctx.startRendering();
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private musicBufferCache = new Map<string, AudioBuffer>();
  private voiceBufferCache = new Map<string, AudioBuffer>();
  private tunedVoiceCache = new Map<string, AudioBuffer>();

  private musicSource: AudioBufferSourceNode | null = null;
  private voiceSource: AudioBufferSourceNode | null = null;

  // Live voice session tracking for instant zero-gap real-time updates & snippet monitor
  private voiceSessionActive = false;
  private voiceAuditionOnly = false;
  private voiceStartedCtxTime = 0;
  private voiceStartBufferOffset = 0;
  private voiceCurrentSpeed = 1.0;
  private voiceCurrentPitchSt = 0;
  private lastTunedKey = "";
  private snippetStopTimer: ReturnType<typeof setTimeout> | null = null;
  private auditionListeners = new Set<(active: boolean) => void>();

  // Live music nodes
  private musicGain: GainNode | null = null;
  private subFilter: BiquadFilterNode | null = null;
  private punchFilter: BiquadFilterNode | null = null;
  private midFilter: BiquadFilterNode | null = null;
  private trebleFilter: BiquadFilterNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // Live broadcast voice mastering + FX nodes
  private voiceHpf: BiquadFilterNode | null = null;
  private voiceWarmth: BiquadFilterNode | null = null;
  private voiceMudCut: BiquadFilterNode | null = null;
  private voiceFormant: BiquadFilterNode | null = null;
  private voicePresence: BiquadFilterNode | null = null;
  private voiceDeEss: BiquadFilterNode | null = null;
  private voiceExciter: WaveShaperNode | null = null;
  private voiceAir: BiquadFilterNode | null = null;
  private voiceComp: DynamicsCompressorNode | null = null;
  private voiceReverbNode: ConvolverNode | null = null;
  private voiceReverbGain: GainNode | null = null;
  private voiceDoublerDelay: DelayNode | null = null;
  private voiceDoublerGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  private masterGain: GainNode | null = null;
  private exportDestination: MediaStreamAudioDestinationNode | null = null;

  public subscribeAuditionState(cb: (active: boolean) => void): () => void {
    this.auditionListeners.add(cb);
    return () => {
      this.auditionListeners.delete(cb);
    };
  }

  private notifyAuditionState(active: boolean): void {
    this.auditionListeners.forEach((cb) => cb(active));
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -10;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.14;

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      // Music EQ chain
      this.subFilter = this.ctx.createBiquadFilter();
      this.subFilter.type = "lowshelf";
      this.subFilter.frequency.value = 60;

      this.punchFilter = this.ctx.createBiquadFilter();
      this.punchFilter.type = "peaking";
      this.punchFilter.frequency.value = 120;
      this.punchFilter.Q.value = 1.3;

      this.midFilter = this.ctx.createBiquadFilter();
      this.midFilter.type = "peaking";
      this.midFilter.frequency.value = 1200;
      this.midFilter.Q.value = 1.0;

      this.trebleFilter = this.ctx.createBiquadFilter();
      this.trebleFilter.type = "highshelf";
      this.trebleFilter.frequency.value = 8000;

      this.shaper = this.ctx.createWaveShaper();
      this.shaper.curve = createWarmSaturationCurve(0);
      this.shaper.oversample = "2x";

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.45;

      this.subFilter.connect(this.punchFilter);
      this.punchFilter.connect(this.midFilter);
      this.midFilter.connect(this.trebleFilter);
      this.trebleFilter.connect(this.shaper);
      this.shaper.connect(this.musicGain);
      this.musicGain.connect(this.masterGain);

      // 10-Stage Broadcast Voice Mastering + Autotune + Studio FX Chain
      this.voiceHpf = this.ctx.createBiquadFilter();
      this.voiceHpf.type = "highpass";
      this.voiceHpf.frequency.value = 90;

      this.voiceWarmth = this.ctx.createBiquadFilter();
      this.voiceWarmth.type = "lowshelf";
      this.voiceWarmth.frequency.value = 210;

      this.voiceMudCut = this.ctx.createBiquadFilter();
      this.voiceMudCut.type = "peaking";
      this.voiceMudCut.frequency.value = 380;
      this.voiceMudCut.Q.value = 1.4;
      this.voiceMudCut.gain.value = -1.5;

      this.voiceFormant = this.ctx.createBiquadFilter();
      this.voiceFormant.type = "peaking";
      this.voiceFormant.frequency.value = 1800;
      this.voiceFormant.Q.value = 1.4;

      this.voicePresence = this.ctx.createBiquadFilter();
      this.voicePresence.type = "peaking";
      this.voicePresence.frequency.value = 3200;
      this.voicePresence.Q.value = 1.2;

      this.voiceDeEss = this.ctx.createBiquadFilter();
      this.voiceDeEss.type = "peaking";
      this.voiceDeEss.frequency.value = 6600;
      this.voiceDeEss.Q.value = 3.0;

      this.voiceExciter = this.ctx.createWaveShaper();
      this.voiceExciter.curve = createWarmSaturationCurve(10);
      this.voiceExciter.oversample = "2x";

      this.voiceAir = this.ctx.createBiquadFilter();
      this.voiceAir.type = "highshelf";
      this.voiceAir.frequency.value = 9800;

      this.voiceComp = this.ctx.createDynamicsCompressor();
      this.voiceComp.threshold.value = -16;
      this.voiceComp.knee.value = 12;
      this.voiceComp.ratio.value = 4.5;
      this.voiceComp.attack.value = 0.004;
      this.voiceComp.release.value = 0.1;

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = 1.0;

      // Parallel Studio Reverb + Stereo Doubler buses
      this.voiceReverbNode = this.ctx.createConvolver();
      this.voiceReverbNode.buffer = createStudioRoomImpulse(this.ctx, 0.42, 3.2);
      this.voiceReverbGain = this.ctx.createGain();
      this.voiceReverbGain.gain.value = 0.05;

      this.voiceDoublerDelay = this.ctx.createDelay(0.05);
      this.voiceDoublerDelay.delayTime.value = 0.014;
      this.voiceDoublerGain = this.ctx.createGain();
      this.voiceDoublerGain.gain.value = 0.06;

      this.voiceHpf.connect(this.voiceWarmth);
      this.voiceWarmth.connect(this.voiceMudCut);
      this.voiceMudCut.connect(this.voiceFormant);
      this.voiceFormant.connect(this.voicePresence);
      this.voicePresence.connect(this.voiceDeEss);
      this.voiceDeEss.connect(this.voiceExciter);
      this.voiceExciter.connect(this.voiceAir);
      this.voiceAir.connect(this.voiceComp);

      // Dry path
      this.voiceComp.connect(this.voiceGain);
      // Parallel reverb path
      this.voiceComp.connect(this.voiceReverbNode);
      this.voiceReverbNode.connect(this.voiceReverbGain);
      this.voiceReverbGain.connect(this.voiceGain);
      // Parallel stereo-like doubler path
      this.voiceComp.connect(this.voiceDoublerDelay);
      this.voiceDoublerDelay.connect(this.voiceDoublerGain);
      this.voiceDoublerGain.connect(this.voiceGain);

      this.voiceGain.connect(this.masterGain);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getExportStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!this.masterGain || !this.compressor) return null;
    if (!this.exportDestination) {
      this.exportDestination = ctx.createMediaStreamDestination();
      this.compressor.connect(this.exportDestination);
    }
    return this.exportDestination.stream;
  }

  public updateBassEq(eq: BassEqSettings): void {
    if (!this.ctx || !this.subFilter || !this.punchFilter || !this.midFilter || !this.trebleFilter || !this.shaper || !this.compressor) return;
    const now = this.ctx.currentTime;
    this.subFilter.gain.setTargetAtTime(eq.subBass, now, 0.03);
    this.punchFilter.gain.setTargetAtTime(eq.punchBass, now, 0.03);
    this.midFilter.gain.setTargetAtTime(eq.midClarity, now, 0.03);
    this.trebleFilter.gain.setTargetAtTime(eq.trebleAir, now, 0.03);
    this.shaper.curve = createWarmSaturationCurve(eq.drive);
    this.compressor.ratio.setTargetAtTime(eq.compressorEnabled ? 4.5 : 1.0, now, 0.05);
  }

  private getVoiceBufferKey(voice: VoiceSettings): string {
    const aut = voice.autotune;
    if (isExactVoiceMode(voice) || !aut?.enabled || aut.retuneStrength <= 0) {
      return `raw:${voice.audioUrl || ""}`;
    }
    const gender = resolveVoiceGender(voice);
    return `tuned:${voice.audioUrl || ""}:${gender}:${aut.scale}:${aut.retuneStrength}`;
  }

  private applyLiveVoiceNodes(voice: VoiceSettings): void {
    if (!this.ctx || !this.voiceGain || !this.voiceWarmth || !this.voicePresence) return;
    const now = this.ctx.currentTime;
    const exact = isExactVoiceMode(voice);
    this.voiceGain.gain.setTargetAtTime(voice.enabled ? voice.volume : 0, now, 0.025);
    this.voiceWarmth.gain.setTargetAtTime(exact ? 0 : voice.warmth, now, 0.025);
    this.voicePresence.gain.setTargetAtTime(exact ? 0 : voice.presence, now, 0.025);

    const tun = getAutotuneFilterValues(voice);
    this.voiceHpf?.frequency.setTargetAtTime(tun.hpfHz, now, 0.025);
    this.voiceMudCut?.gain.setTargetAtTime(tun.mudCutDb, now, 0.025);
    this.voiceFormant?.frequency.setTargetAtTime(tun.formantFreq, now, 0.025);
    this.voiceFormant?.gain.setTargetAtTime(tun.formantGain, now, 0.025);
    this.voiceDeEss?.gain.setTargetAtTime(tun.deEssGain, now, 0.025);
    this.voiceAir?.gain.setTargetAtTime(tun.airGain, now, 0.025);
    if (this.voiceExciter) {
      this.voiceExciter.curve = createWarmSaturationCurve(tun.exciterAmount);
    }
    this.voiceReverbGain?.gain.setTargetAtTime(tun.reverbMix, now, 0.03);
    this.voiceDoublerGain?.gain.setTargetAtTime(tun.doubleMix, now, 0.03);
    this.voiceComp?.ratio.setTargetAtTime(tun.compRatio, now, 0.03);

    // REAL-TIME Speed & Pitch update directly on playing AudioBufferSourceNode!
    if (this.voiceSource) {
      this.voiceSource.playbackRate.setTargetAtTime(voice.speed, now, 0.018);
      const targetDetune = exact ? 0 : voice.pitchSemitones * 100;
      this.voiceSource.detune.setTargetAtTime(targetDetune, now, 0.018);
      this.voiceCurrentSpeed = voice.speed;
      this.voiceCurrentPitchSt = exact ? 0 : voice.pitchSemitones;
    }
  }

  public updateMixVolumes(music: MusicSettings, voice: VoiceSettings, isVoiceSpeaking: boolean): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const duckFactor = music.autoDuck && isVoiceSpeaking && voice.enabled && Boolean(voice.audioUrl) ? 0.36 : 1.0;
    const targetMusic = music.enabled && music.trackId !== "none" ? music.volume * duckFactor : 0;
    this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.08);

    this.applyLiveVoiceNodes(voice);

    // Hot-swap autotune buffer mid-playback if user changed scale/gender/strength live!
    const nextKey = this.getVoiceBufferKey(voice);
    if (this.voiceSessionActive && voice.enabled && voice.audioUrl && nextKey !== this.lastTunedKey) {
      void this.hotSwapVoiceBuffer(voice);
    }
  }

  private async hotSwapVoiceBuffer(voice: VoiceSettings): Promise<void> {
    if (!this.ctx || !this.voiceSessionActive || !voice.audioUrl) return;
    const ctx = this.ctx;
    const nextKey = this.getVoiceBufferKey(voice);
    if (nextKey === this.lastTunedKey) return;

    const elapsedReal = Math.max(0, ctx.currentTime - this.voiceStartedCtxTime);
    const rate = this.voiceCurrentSpeed * Math.pow(2, this.voiceCurrentPitchSt / 12);
    const estOffset = this.voiceStartBufferOffset + elapsedReal * rate;

    const vBuf = await this.getVoiceBuffer(voice);
    const voiceEntryNode = this.voiceHpf ?? this.voiceWarmth;
    if (!vBuf || !voiceEntryNode || !this.voiceSessionActive) return;

    const safeOffset = estOffset % Math.max(0.1, vBuf.duration);
    this.stopVoiceSourceNodeOnly();

    const src = ctx.createBufferSource();
    src.buffer = vBuf;
    src.loop = this.voiceAuditionOnly;
    src.playbackRate.value = voice.speed;
    src.detune.value = voice.pitchSemitones * 100;
    src.connect(voiceEntryNode);
    src.start(ctx.currentTime, safeOffset);

    this.voiceSource = src;
    this.voiceStartedCtxTime = ctx.currentTime;
    this.voiceStartBufferOffset = safeOffset;
    this.voiceCurrentSpeed = voice.speed;
    this.voiceCurrentPitchSt = voice.pitchSemitones;
    this.lastTunedKey = nextKey;
  }

  public async getMusicBuffer(music: MusicSettings, targetDuration: number): Promise<AudioBuffer | null> {
    if (!music.enabled || music.trackId === "none") return null;
    const ctx = this.ensureContext();

    if (music.trackId === "custom" && music.customAudioUrl) {
      const key = `custom:${music.customAudioUrl}`;
      const cached = this.musicBufferCache.get(key);
      if (cached) return cached;
      const resp = await fetch(music.customAudioUrl);
      const arr = await resp.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      this.musicBufferCache.set(key, decoded);
      return decoded;
    }

    const meta = BUILT_IN_TRACKS.find((t) => t.id === music.trackId) ?? BUILT_IN_TRACKS[0];
    const cacheKey = `${meta.id}:${Math.ceil(targetDuration)}`;
    const existing = this.musicBufferCache.get(cacheKey);
    if (existing) return existing;
    const synthesized = await synthesizeMusicBuffer(meta, Math.max(12, targetDuration + 2));
    this.musicBufferCache.set(cacheKey, synthesized);
    return synthesized;
  }

  public async getVoiceBuffer(voice: VoiceSettings): Promise<AudioBuffer | null> {
    if (!voice.audioUrl) return null;
    const ctx = this.ensureContext();
    let raw = this.voiceBufferCache.get(voice.audioUrl);
    if (!raw) {
      const resp = await fetch(voice.audioUrl);
      const arr = await resp.arrayBuffer();
      raw = await ctx.decodeAudioData(arr);
      this.voiceBufferCache.set(voice.audioUrl, raw);
    }

    const aut = voice.autotune;
    if (!isExactVoiceMode(voice) && aut?.enabled && aut.retuneStrength > 0) {
      const gender = resolveVoiceGender(voice);
      const tunedKey = `${voice.audioUrl}:${gender}:${aut.scale}:${aut.retuneStrength}`;
      const cachedTuned = this.tunedVoiceCache.get(tunedKey);
      if (cachedTuned) return cachedTuned;
      const tuned = tuneVoiceBuffer(ctx, raw, aut, gender);
      if (this.tunedVoiceCache.size > 16) {
        const firstKey = this.tunedVoiceCache.keys().next().value;
        if (firstKey) this.tunedVoiceCache.delete(firstKey);
      }
      this.tunedVoiceCache.set(tunedKey, tuned);
      return tuned;
    }

    return raw;
  }

  public async startPlayback(
    startTime: number,
    totalDuration: number,
    music: MusicSettings,
    voice: VoiceSettings,
    bassEq: BassEqSettings
  ): Promise<void> {
    this.stop();
    const ctx = this.ensureContext();
    this.updateBassEq(bassEq);
    this.updateMixVolumes(music, voice, false);

    const now = ctx.currentTime;

    const mBuf = await this.getMusicBuffer(music, totalDuration);
    if (mBuf && this.subFilter && music.enabled && music.trackId !== "none") {
      const src = ctx.createBufferSource();
      src.buffer = mBuf;
      src.loop = true;
      src.connect(this.subFilter);
      const offset = startTime % Math.max(0.1, mBuf.duration);
      src.start(now, offset);
      this.musicSource = src;
    }

    if (voice.enabled && voice.audioUrl) {
      const vBuf = await this.getVoiceBuffer(voice);
      const voiceEntryNode = this.voiceHpf ?? this.voiceWarmth;
      if (vBuf && voiceEntryNode) {
        const src = ctx.createBufferSource();
        src.buffer = vBuf;
        src.playbackRate.value = voice.speed;
        src.detune.value = voice.pitchSemitones * 100;
        src.connect(voiceEntryNode);

        const effectiveDuration = vBuf.duration / (voice.speed * Math.pow(2, voice.pitchSemitones / 12));
        const relStart = startTime - voice.startOffset;
        const bufferOffset = relStart < 0 ? 0 : Math.min(vBuf.duration - 0.01, relStart * voice.speed * Math.pow(2, voice.pitchSemitones / 12));

        if (relStart < 0) {
          src.start(now + Math.abs(relStart), 0);
          this.voiceSource = src;
          this.voiceSessionActive = true;
          this.voiceAuditionOnly = false;
          this.voiceStartedCtxTime = now + Math.abs(relStart);
          this.voiceStartBufferOffset = 0;
          this.lastTunedKey = this.getVoiceBufferKey(voice);
        } else if (relStart < effectiveDuration) {
          src.start(now, Math.max(0, bufferOffset));
          this.voiceSource = src;
          this.voiceSessionActive = true;
          this.voiceAuditionOnly = false;
          this.voiceStartedCtxTime = now;
          this.voiceStartBufferOffset = Math.max(0, bufferOffset);
          this.lastTunedKey = this.getVoiceBufferKey(voice);
        }
        this.voiceCurrentSpeed = voice.speed;
        this.voiceCurrentPitchSt = voice.pitchSemitones;
      }
    }
  }

  /**
   * Starts a continuous real-time looped audition monitor for tweaking Voice, Autotune, Reverb, EQ & Speed live.
   */
  public async startRealtimeVoiceAudition(voice: VoiceSettings, autoStopAfterMs?: number): Promise<void> {
    if (!voice.audioUrl) return;
    if (this.snippetStopTimer) {
      clearTimeout(this.snippetStopTimer);
      this.snippetStopTimer = null;
    }

    // If already running in audition mode, just update DSP in real time & refresh optional auto-stop timer
    if (this.voiceSessionActive && this.voiceAuditionOnly && this.voiceSource) {
      this.applyLiveVoiceNodes(voice);
      const nextKey = this.getVoiceBufferKey(voice);
      if (nextKey !== this.lastTunedKey) {
        await this.hotSwapVoiceBuffer(voice);
      }
      if (autoStopAfterMs) {
        this.snippetStopTimer = setTimeout(() => this.stopVoiceOnly(), autoStopAfterMs);
      }
      return;
    }

    this.stopVoiceOnly();
    const ctx = this.ensureContext();
    const vBuf = await this.getVoiceBuffer(voice);
    const voiceEntryNode = this.voiceHpf ?? this.voiceWarmth;
    if (!vBuf || !voiceEntryNode) return;

    this.applyLiveVoiceNodes(voice);
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = vBuf;
    src.loop = true;
    src.playbackRate.value = voice.speed;
    src.detune.value = voice.pitchSemitones * 100;
    src.connect(voiceEntryNode);
    src.start(now, 0);

    this.voiceSource = src;
    this.voiceSessionActive = true;
    this.voiceAuditionOnly = true;
    this.voiceStartedCtxTime = now;
    this.voiceStartBufferOffset = 0;
    this.voiceCurrentSpeed = voice.speed;
    this.voiceCurrentPitchSt = voice.pitchSemitones;
    this.lastTunedKey = this.getVoiceBufferKey(voice);
    this.notifyAuditionState(true);

    if (autoStopAfterMs) {
      this.snippetStopTimer = setTimeout(() => this.stopVoiceOnly(), autoStopAfterMs);
    }
  }

  public async previewVoiceOnly(voice: VoiceSettings): Promise<void> {
    await this.startRealtimeVoiceAudition(voice);
  }

  private stopVoiceSourceNodeOnly(): void {
    if (this.voiceSource) {
      try {
        this.voiceSource.stop();
        this.voiceSource.disconnect();
      } catch {
        // already stopped
      }
      this.voiceSource = null;
    }
  }

  public stopVoiceOnly(): void {
    if (this.snippetStopTimer) {
      clearTimeout(this.snippetStopTimer);
      this.snippetStopTimer = null;
    }
    this.stopVoiceSourceNodeOnly();
    this.voiceSessionActive = false;
    this.voiceAuditionOnly = false;
    this.notifyAuditionState(false);
  }

  public stop(): void {
    if (this.musicSource) {
      try {
        this.musicSource.stop();
        this.musicSource.disconnect();
      } catch {
        // already stopped
      }
      this.musicSource = null;
    }
    this.stopVoiceOnly();
  }

  public getSpectrumData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public async renderMixedWav(
    totalDuration: number,
    music: MusicSettings,
    voice: VoiceSettings,
    bassEq: BassEqSettings
  ): Promise<Blob> {
    const sampleRate = 44100;
    const offline = new OfflineAudioContext(2, Math.ceil(totalDuration * sampleRate), sampleRate);

    const master = offline.createGain();
    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = bassEq.compressorEnabled ? 4.5 : 1;
    master.connect(comp);
    comp.connect(offline.destination);

    // Music branch
    if (music.enabled && music.trackId !== "none") {
      const mBuf = await this.getMusicBuffer(music, totalDuration);
      if (mBuf) {
        const mSrc = offline.createBufferSource();
        mSrc.buffer = mBuf;
        mSrc.loop = true;

        const sub = offline.createBiquadFilter();
        sub.type = "lowshelf";
        sub.frequency.value = 60;
        sub.gain.value = bassEq.subBass;

        const punch = offline.createBiquadFilter();
        punch.type = "peaking";
        punch.frequency.value = 120;
        punch.Q.value = 1.3;
        punch.gain.value = bassEq.punchBass;

        const mid = offline.createBiquadFilter();
        mid.type = "peaking";
        mid.frequency.value = 1200;
        mid.gain.value = bassEq.midClarity;

        const treble = offline.createBiquadFilter();
        treble.type = "highshelf";
        treble.frequency.value = 8000;
        treble.gain.value = bassEq.trebleAir;

        const shaper = offline.createWaveShaper();
        shaper.curve = createWarmSaturationCurve(bassEq.drive);

        const mGain = offline.createGain();
        mGain.gain.setValueAtTime(music.volume, 0);

        mSrc.connect(sub);
        sub.connect(punch);
        punch.connect(mid);
        mid.connect(treble);
        treble.connect(shaper);
        shaper.connect(mGain);
        mGain.connect(master);
        mSrc.start(0);
      }
    }

    // Broadcast Voice Mastering + Autotune + Studio FX branch (or exact passthrough when exact_original)
    if (voice.enabled && voice.audioUrl) {
      const vBuf = await this.getVoiceBuffer(voice);
      if (vBuf) {
        const exact = isExactVoiceMode(voice);
        const tun = getAutotuneFilterValues(voice);
        const vSrc = offline.createBufferSource();
        vSrc.buffer = vBuf;
        vSrc.playbackRate.value = voice.speed;
        vSrc.detune.value = exact ? 0 : voice.pitchSemitones * 100;

        if (exact) {
          const vGain = offline.createGain();
          vGain.gain.value = voice.volume;
          vSrc.connect(vGain);
          vGain.connect(master);
          vSrc.start(Math.max(0, voice.startOffset));
        } else {
        const hpf = offline.createBiquadFilter();
        hpf.type = "highpass";
        hpf.frequency.value = tun.hpfHz;

        const warm = offline.createBiquadFilter();
        warm.type = "lowshelf";
        warm.frequency.value = 210;
        warm.gain.value = voice.warmth;

        const mudCut = offline.createBiquadFilter();
        mudCut.type = "peaking";
        mudCut.frequency.value = 380;
        mudCut.Q.value = 1.4;
        mudCut.gain.value = tun.mudCutDb;

        const formant = offline.createBiquadFilter();
        formant.type = "peaking";
        formant.frequency.value = tun.formantFreq;
        formant.Q.value = 1.4;
        formant.gain.value = tun.formantGain;

        const pres = offline.createBiquadFilter();
        pres.type = "peaking";
        pres.frequency.value = 3200;
        pres.Q.value = 1.2;
        pres.gain.value = voice.presence;

        const deEss = offline.createBiquadFilter();
        deEss.type = "peaking";
        deEss.frequency.value = 6600;
        deEss.Q.value = 3.0;
        deEss.gain.value = tun.deEssGain;

        const exc = offline.createWaveShaper();
        exc.curve = createWarmSaturationCurve(tun.exciterAmount);

        const air = offline.createBiquadFilter();
        air.type = "highshelf";
        air.frequency.value = 9800;
        air.gain.value = tun.airGain;

        const vComp = offline.createDynamicsCompressor();
        vComp.threshold.value = -16;
        vComp.ratio.value = tun.compRatio;

        const vGain = offline.createGain();
        vGain.gain.value = voice.volume;

        const revNode = offline.createConvolver();
        revNode.buffer = createStudioRoomImpulse(offline, 0.42, 3.2);
        const revGain = offline.createGain();
        revGain.gain.value = tun.reverbMix;

        const dblDelay = offline.createDelay(0.05);
        dblDelay.delayTime.value = 0.014;
        const dblGain = offline.createGain();
        dblGain.gain.value = tun.doubleMix;

        vSrc.connect(hpf);
        hpf.connect(warm);
        warm.connect(mudCut);
        mudCut.connect(formant);
        formant.connect(pres);
        pres.connect(deEss);
        deEss.connect(exc);
        exc.connect(air);
        air.connect(vComp);

        vComp.connect(vGain);
        vComp.connect(revNode);
        revNode.connect(revGain);
        revGain.connect(vGain);
        vComp.connect(dblDelay);
        dblDelay.connect(dblGain);
        dblGain.connect(vGain);

        vGain.connect(master);
        vSrc.start(Math.max(0, voice.startOffset));
        }
      }
    }

    const rendered = await offline.startRendering();
    return audioBufferToWavBlob(rendered);
  }
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const arrayBuffer = new ArrayBuffer(length);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, length - 8, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, buffer.length * numChannels * 2, true);

  let offset = 44;
  const channels = Array.from({ length: numChannels }, (_, i) => buffer.getChannelData(i));
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

export const audioEngine = new StudioAudioEngine();
