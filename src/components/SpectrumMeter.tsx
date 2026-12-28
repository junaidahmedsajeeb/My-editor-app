import { useEffect, useRef } from "react";
import { audioEngine } from "../engine/audioEngine";

interface SpectrumMeterProps {
  isPlaying: boolean;
  subBassGain: number;
  punchBassGain: number;
  accentColor: string;
}

export function SpectrumMeter({ isPlaying, subBassGain, punchBassGain, accentColor }: SpectrumMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bars = 28;
    const buf = new Uint8Array(64) as Uint8Array<ArrayBuffer>;
    let rafId = 0;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle baseline
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(0, h - 1, w, 1);

      const hasLive = isPlaying && audioEngine.getSpectrumData(buf);
      const gap = 3;
      const barW = (w - gap * (bars - 1)) / bars;

      for (let i = 0; i < bars; i++) {
        let energy = 0;
        if (hasLive) {
          energy = buf[Math.min(buf.length - 1, Math.floor(i * 1.6))] / 255;
        } else {
          // Gentle EQ curve preview when paused so users see bass shaping immediately
          const t = i / (bars - 1);
          const subWeight = Math.exp(-Math.pow(t / 0.22, 2));
          const punchWeight = Math.exp(-Math.pow((t - 0.24) / 0.16, 2));
          energy = 0.22 + (subBassGain / 28) * subWeight + (punchBassGain / 28) * punchWeight;
        }

        const clamped = Math.max(0.06, Math.min(1, energy));
        const barH = Math.round(clamped * (h - 6));
        const x = i * (barW + gap);
        const y = h - barH - 2;

        // Emphasize low-end bass frequencies with accent tint
        ctx.fillStyle = i < 9 ? accentColor : "rgba(244, 245, 247, 0.36)";
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 2);
        ctx.fill();
      }

      if (isPlaying) {
        rafId = requestAnimationFrame(render);
      }
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, subBassGain, punchBassGain, accentColor]);

  return (
    <div className="w-full rounded-lg bg-[#0C0D10] px-3 py-2.5 border border-white/8">
      <div className="flex items-center justify-between text-[11px] text-[#8E95A2] mb-1.5">
        <span>Frequency curve · Low end highlighted</span>
        <span className="font-mono tabular-nums text-[10px]">60 Hz — 12 kHz</span>
      </div>
      <canvas ref={canvasRef} width={320} height={54} className="w-full h-[54px] block" />
    </div>
  );
}
