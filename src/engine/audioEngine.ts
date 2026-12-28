import type { BassEqSettings, MusicSettings, VoiceSettings } from "../types";
import { BUILT_IN_TRACKS, type MusicTrackMeta } from "../data/presets";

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

function semitonesToRatio(semitones: number): number {
  return Math.pow(2, semitones / 12);
}

/**
 * Generates a rich, loopable stereo music track using OfflineAudioContext.
 * Includes punchy sub-bass, kick drum, crisp snare/clap, hi-hats, and lush chords.
 */
export async function synthesizeMusicBuffer(
  track: MusicTrackMeta,
  durationSeconds: number,
  sampleRate = 44100
): Promise<AudioBuffer> {
  const safeDuration = Math.max(4, Math.min(90, durationSeconds));
  const ctx = new OfflineAudioContext(2, Math.ceil(safeDuration * sampleRate), sampleRate);

  const stepDuration = 60 / track.bpm / 4; // 16th note
  const barDuration = stepDuration * 16;
  const totalSteps = Math.ceil(safeDuration / stepDuration);
  const totalBars = Math.ceil(safeDuration / barDuration);

  // Master bus inside synth
  const synthMaster = ctx.createGain();
  synthMaster.gain.value = 0.72;
  synthMaster.connect(ctx.destination);

  // Reusable noise buffer for hats/snares
  const noiseBuffer = ctx.createBuffer(1, sampleRate * 0.4, sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) {
    noiseData[i] = Math.random() * 2 - 1;
  }

  // Lush pad chords per bar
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

  // Rhythmic percussion & sub-bass
  for (let step = 0; step < totalSteps; step++) {
    const t = step * stepDuration;
    if (t >= safeDuration) break;
    const p = step % 16;

    // Kick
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

    // Bass note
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

    // Snare / clap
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

    // Crisp hi-hat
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

  private musicSource: AudioBufferSourceNode | null = null;
  private voiceSource: AudioBufferSourceNode | null = null;

  // Live music nodes
  private musicGain: GainNode | null = null;
  private subFilter: BiquadFilterNode | null = null;
  private punchFilter: BiquadFilterNode | null = null;
  private midFilter: BiquadFilterNode | null = null;
  private trebleFilter: BiquadFilterNode | null = null;
  private shaper: WaveShaperNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // Live voice nodes
  private voiceGain: GainNode | null = null;
  private voiceWarmth: BiquadFilterNode | null = null;
  private voicePresence: BiquadFilterNode | null = null;

  private masterGain: GainNode | null = null;
  private exportDestination: MediaStreamAudioDestinationNode | null = null;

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

      // Voice EQ chain
      this.voiceWarmth = this.ctx.createBiquadFilter();
      this.voiceWarmth.type = "lowshelf";
      this.voiceWarmth.frequency.value = 210;

      this.voicePresence = this.ctx.createBiquadFilter();
      this.voicePresence.type = "peaking";
      this.voicePresence.frequency.value = 3200;
      this.voicePresence.Q.value = 1.2;

      this.voiceGain = this.ctx.createGain();
      this.voiceGain.gain.value = 1.0;

      this.voiceWarmth.connect(this.voicePresence);
      this.voicePresence.connect(this.voiceGain);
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

  public updateMixVolumes(music: MusicSettings, voice: VoiceSettings, isVoiceSpeaking: boolean): void {
    if (!this.ctx || !this.musicGain || !this.voiceGain || !this.voiceWarmth || !this.voicePresence) return;
    const now = this.ctx.currentTime;
    const duckFactor = music.autoDuck && isVoiceSpeaking && voice.enabled && Boolean(voice.audioUrl) ? 0.36 : 1.0;
    const targetMusic = music.enabled && music.trackId !== "none" ? music.volume * duckFactor : 0;
    this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.08);
    this.voiceGain.gain.setTargetAtTime(voice.enabled ? voice.volume : 0, now, 0.04);
    this.voiceWarmth.gain.setTargetAtTime(voice.warmth, now, 0.04);
    this.voicePresence.gain.setTargetAtTime(voice.presence, now, 0.04);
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
    const cached = this.voiceBufferCache.get(voice.audioUrl);
    if (cached) return cached;
    const ctx = this.ensureContext();
    const resp = await fetch(voice.audioUrl);
    const arr = await resp.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    this.voiceBufferCache.set(voice.audioUrl, decoded);
    return decoded;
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

    // Start music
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

    // Start voice-over with pitch (detune) & speed tuning
    if (voice.enabled && voice.audioUrl) {
      const vBuf = await this.getVoiceBuffer(voice);
      if (vBuf && this.voiceWarmth) {
        const src = ctx.createBufferSource();
        src.buffer = vBuf;
        src.playbackRate.value = voice.speed;
        src.detune.value = voice.pitchSemitones * 100;
        src.connect(this.voiceWarmth);

        const effectiveDuration = vBuf.duration / (voice.speed * Math.pow(2, voice.pitchSemitones / 12));
        const relStart = startTime - voice.startOffset;
        if (relStart < 0) {
          src.start(now + Math.abs(relStart), 0);
          this.voiceSource = src;
        } else if (relStart < effectiveDuration) {
          const bufferOffset = Math.min(vBuf.duration - 0.01, relStart * voice.speed * Math.pow(2, voice.pitchSemitones / 12));
          src.start(now, Math.max(0, bufferOffset));
          this.voiceSource = src;
        }
      }
    }
  }

  public async previewVoiceOnly(voice: VoiceSettings): Promise<void> {
    this.stopVoiceOnly();
    if (!voice.audioUrl) return;
    const ctx = this.ensureContext();
    const vBuf = await this.getVoiceBuffer(voice);
    if (!vBuf || !this.voiceWarmth || !this.voiceGain || !this.voicePresence) return;

    const now = ctx.currentTime;
    this.voiceWarmth.gain.setTargetAtTime(voice.warmth, now, 0.02);
    this.voicePresence.gain.setTargetAtTime(voice.presence, now, 0.02);
    this.voiceGain.gain.setTargetAtTime(voice.volume, now, 0.02);

    const src = ctx.createBufferSource();
    src.buffer = vBuf;
    src.playbackRate.value = voice.speed;
    src.detune.value = voice.pitchSemitones * 100;
    src.connect(this.voiceWarmth);
    src.start(now, 0);
    this.voiceSource = src;
  }

  public stopVoiceOnly(): void {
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

    // Voice branch
    if (voice.enabled && voice.audioUrl) {
      const vBuf = await this.getVoiceBuffer(voice);
      if (vBuf) {
        const vSrc = offline.createBufferSource();
        vSrc.buffer = vBuf;
        vSrc.playbackRate.value = voice.speed;
        vSrc.detune.value = voice.pitchSemitones * 100;

        const warm = offline.createBiquadFilter();
        warm.type = "lowshelf";
        warm.frequency.value = 210;
        warm.gain.value = voice.warmth;

        const pres = offline.createBiquadFilter();
        pres.type = "peaking";
        pres.frequency.value = 3200;
        pres.Q.value = 1.2;
        pres.gain.value = voice.presence;

        const vGain = offline.createGain();
        vGain.gain.value = voice.volume;

        vSrc.connect(warm);
        warm.connect(pres);
        pres.connect(vGain);
        vGain.connect(master);
        vSrc.start(Math.max(0, voice.startOffset));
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
  view.setUint16(20, 1, true); // PCM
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
