import { useState } from "react";
import { X, Copy, Check, Download, Film, Image as ImageIcon, FileText, Volume2, Loader2, Server } from "lucide-react";
import type { AiEditPlan, EditorState, ExportResolution } from "../types";
import { EXPORT_RESOLUTION_SCALE, getExportDimensions } from "../data/presets";
import { downloadCoverPng, downloadSrt, exportVideoReel, triggerDownload } from "../utils/exportUtils";
import { audioEngine } from "../engine/audioEngine";
import { getTotalDuration, type RenderAssets } from "../engine/renderCanvas";

interface AutoEditModalProps {
  open: boolean;
  onClose: () => void;
  state: EditorState;
  onApplyPlan: (plan: AiEditPlan, generateVoiceNow: boolean) => Promise<void>;
}

export function AutoEditModal({ open, onClose, state, onApplyPlan }: AutoEditModalProps) {
  const [productName, setProductName] = useState(state.brandKit.coverHeadline || "Luminous Repair Serum");
  const [offerText, setOfferText] = useState("20% off launch offer with free shipping");
  const [platform, setPlatform] = useState("Instagram Reels");
  const [vibe, setVibe] = useState("Luxury Minimal");
  const [language, setLanguage] = useState<"bn-BD" | "en-US">("bn-BD");
  const [autoVoice, setAutoVoice] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const clipsDuration = state.clips.reduce((acc, c) => acc + c.duration, 0);
      const res = await fetch("/api/ai/plan-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName,
          offerText,
          platform,
          vibe,
          clipCount: state.clips.length,
          durationSeconds: Math.max(8, Math.round(clipsDuration)),
          brandName: state.brandKit.name,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate edit plan.");
      }
      await onApplyPlan(data.plan as AiEditPlan, autoVoice);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate AI edit plan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-xl bg-[#15181F] border border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white font-display">AI Auto-Edit Director</h2>
            <p className="text-xs text-[#8E95A2] mt-0.5">
              Builds transitions, color grade, script, captions, and soundtrack for your product.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="p-1.5 text-[#8E95A2] hover:text-white rounded-md">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">Product or Campaign</label>
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g., Botanical Repair Face Serum"
              className="w-full px-3 py-2 rounded-lg bg-[#0C0D10] border border-white/12 text-sm text-white placeholder:text-[#6E7685]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">Offer or Call-to-Action</label>
            <input
              type="text"
              value={offerText}
              onChange={(e) => setOfferText(e.target.value)}
              placeholder="e.g., 20% off today · Shop the link"
              className="w-full px-3 py-2 rounded-lg bg-[#0C0D10] border border-white/12 text-sm text-white placeholder:text-[#6E7685]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as "bn-BD" | "en-US")}
                className="w-full px-2.5 py-2 rounded-lg bg-[#0C0D10] border border-white/12 text-xs text-white"
              >
                <option value="bn-BD">বাংলা (BD)</option>
                <option value="en-US">English</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">Platform</label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#0C0D10] border border-white/12 text-xs text-white"
              >
                <option>Instagram Reels</option>
                <option>TikTok</option>
                <option>YouTube Shorts</option>
                <option>Instagram Feed Ad</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#D1D5DB] mb-1.5">Creative Vibe</label>
              <select
                value={vibe}
                onChange={(e) => setVibe(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#0C0D10] border border-white/12 text-xs text-white"
              >
                <option>Luxury Minimal</option>
                <option>High-Energy Promo</option>
                <option>Warm Editorial</option>
                <option>Bold Streetwear</option>
                <option>Modern Tech Clean</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#D1D5DB] pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoVoice}
              onChange={(e) => setAutoVoice(e.target.checked)}
              className="accent-[#FF5C35] w-4 h-4 rounded"
            />
            <span>Also generate matching AI voice-over right after planning</span>
          </label>

          {error && (
            <div className="text-xs text-[#FCA5A5] bg-red-950/50 border border-red-500/30 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#D1D5DB] hover:text-white rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-[#FF5C35] hover:bg-[#E84D28] disabled:opacity-60 rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? "Directing Edit..." : "Build Auto Edit"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  state: EditorState;
  assets: RenderAssets;
}

export function ExportModal({ open, onClose, state, assets }: ExportModalProps) {
  const [resolution, setResolution] = useState<ExportResolution>("1080p");
  const [fps, setFps] = useState<30 | 60>(30);
  const [exporting, setExporting] = useState(false);
  const [exportingWav, setExportingWav] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const dims = getExportDimensions(state.aspectRatio, resolution);
  const totalDur = getTotalDuration(state);

  const handleVideoExport = async () => {
    setError(null);
    setResultMsg(null);
    setExporting(true);
    setProgress(0);
    try {
      const info = await exportVideoReel(state, assets, resolution, fps, setProgress);
      setResultMsg(`Downloaded ${info.filename} (${info.width}×${info.height})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed in this browser.");
    } finally {
      setExporting(false);
    }
  };

  const handleWavExport = async () => {
    setExportingWav(true);
    setError(null);
    try {
      const blob = await audioEngine.renderMixedWav(totalDur, state.music, state.voice, state.bassEq);
      const slug = state.projectName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "cutframe";
      triggerDownload(blob, `${slug}-master-audio.wav`);
      setResultMsg(`Downloaded ${slug}-master-audio.wav`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not render WAV mixdown.");
    } finally {
      setExportingWav(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" onClick={exporting ? undefined : onClose}>
      <div
        className="w-full max-w-lg rounded-xl bg-[#15181F] border border-white/12 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white font-display">Export High-Resolution Video</h2>
            <p className="text-xs text-[#8E95A2] mt-0.5 tabular-nums">
              {state.aspectRatio} · {dims.width} × {dims.height}px · {totalDur.toFixed(1)}s duration
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#8E95A2] hover:text-white rounded-md disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Resolution */}
          <div>
            <label className="block text-xs font-medium text-[#D1D5DB] mb-2">Resolution</label>
            <div className="grid grid-cols-3 gap-2">
              {(["720p", "1080p", "4k"] as ExportResolution[]).map((resKey) => {
                const meta = EXPORT_RESOLUTION_SCALE[resKey];
                const d = getExportDimensions(state.aspectRatio, resKey);
                const active = resolution === resKey;
                return (
                  <button
                    key={resKey}
                    type="button"
                    onClick={() => setResolution(resKey)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      active
                        ? "bg-[#FF5C35]/15 border-[#FF5C35] text-white"
                        : "bg-[#0C0D10] border-white/10 text-[#D1D5DB] hover:border-white/25"
                    }`}
                  >
                    <div className="text-xs font-semibold">{meta.label}</div>
                    <div className="text-[10px] font-mono tabular-nums text-[#8E95A2] mt-0.5">
                      {d.width}×{d.height}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Frame Rate */}
          <div>
            <label className="block text-xs font-medium text-[#D1D5DB] mb-2">Frame Rate</label>
            <div className="grid grid-cols-2 gap-2">
              {([30, 60] as const).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setFps(rate)}
                  className={`py-2 px-3 rounded-lg border text-xs font-medium transition-colors tabular-nums ${
                    fps === rate
                      ? "bg-[#FF5C35]/15 border-[#FF5C35] text-white"
                      : "bg-[#0C0D10] border-white/10 text-[#D1D5DB] hover:border-white/25"
                  }`}
                >
                  {rate} fps {rate === 60 ? "· Ultra Smooth" : "· Social Standard"}
                </button>
              ))}
            </div>
          </div>

          {/* Primary video render progress */}
          {exporting && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#D1D5DB]">
                <span>Recording canvas &amp; mastering audio...</span>
                <span className="font-mono tabular-nums">{progress}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#FF5C35] transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {resultMsg && (
            <div className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-500/30 rounded-lg px-3 py-2">
              {resultMsg}
            </div>
          )}

          {error && (
            <div className="text-xs text-[#FCA5A5] bg-red-950/50 border border-red-500/30 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {/* Export Video CTA */}
          <button
            type="button"
            disabled={exporting}
            onClick={handleVideoExport}
            className="w-full py-2.5 px-4 rounded-lg bg-[#FF5C35] hover:bg-[#E84D28] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
            {exporting ? `Rendering ${resolution}...` : `Download Video (${resolution})`}
          </button>

          {/* Asset Downloads */}
          <div className="pt-3 border-t border-white/8">
            <div className="text-[11px] text-[#8E95A2] mb-2">Individual assets</div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => downloadCoverPng(state, assets, resolution)}
                className="py-2 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#E5E7EB] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Cover PNG
              </button>
              <button
                type="button"
                onClick={() => downloadSrt(state.subtitles, state.projectName)}
                className="py-2 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-[#E5E7EB] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                SRT File
              </button>
              <button
                type="button"
                disabled={exportingWav}
                onClick={handleWavExport}
                className="py-2 px-2 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-50 text-xs text-[#E5E7EB] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                {exportingWav ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                Audio WAV
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#6E7685] leading-relaxed">
            Video renders directly in your browser with transitions, filters, logo watermark, burned-in captions, pitched voice-over, and bass-EQ soundtrack baked in.
          </p>
        </div>
      </div>
    </div>
  );
}

interface ServerSetupModalProps {
  open: boolean;
  onClose: () => void;
}

const SERVER_IP = "103.112.206.142";

const INSTALL_STEPS = [
  {
    title: "One-command install from your GitHub repo (zero API key needed)",
    cmd: `# Replace YOUR_USERNAME/YOUR_REPO with your synced GitHub repository link
REPO_URL="https://github.com/YOUR_USERNAME/YOUR_REPO.git" \\
  bash <(curl -fsSL https://raw.githubusercontent.com/YOUR_USERNAME/YOUR_REPO/main/install-ubuntu.sh)`,
  },
  {
    title: "Or upgrade your already-prepared server manually (Node 20 + Free Bangla TTS + PM2)",
    cmd: `# 1. Remove old Ubuntu Node 10 & install Node 20 LTS + PM2 + FREE edge-tts (Bangladeshi Bangla voices)
sudo apt remove -y nodejs npm libnode64 nodejs-doc libnode-dev
sudo apt install -y python3 python3-pip fonts-noto-core fonts-beng
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
sudo pip3 install --upgrade edge-tts

# 2. Clone your GitHub repo into /var/www/cutframe-studio
rm -f /var/www/cutframe-studio/package-lock.json
git clone --depth 1 https://github.com/YOUR_USERNAME/YOUR_REPO.git /tmp/cutframe
cp -rf /tmp/cutframe/. /var/www/cutframe-studio/ && rm -rf /tmp/cutframe

# 3. Build safely within 2 GB RAM (8 vCPU tuned) & start (NO Gemini API key required!)
cd /var/www/cutframe-studio
export NODE_OPTIONS="--max-old-space-size=1280"
export UV_THREADPOOL_SIZE=8
npm install --no-audit --no-fund
npm run build
pm2 delete cutframe-studio 2>/dev/null || true
pm2 start /var/www/cutframe-studio/ecosystem.config.cjs
pm2 save && pm2 startup
pm2 status`,
  },
];

export function ServerSetupModal({ open, onClose }: ServerSetupModalProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  if (!open) return null;

  const copyText = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-2xl max-h-[88vh] rounded-xl bg-[#15181F] border border-white/12 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/8 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Server className="w-4 h-4 text-[#FF5C35]" />
            <div>
              <h2 className="text-base font-semibold text-white font-display">Ubuntu 20.04 Server Installation</h2>
              <p className="text-xs text-[#8E95A2] font-mono tabular-nums mt-0.5">
                {SERVER_IP} · 2 GB RAM · 8 vCPU · 200 GB HDD
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close modal" className="p-1.5 text-[#8E95A2] hover:text-white rounded-md">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto studio-scroll space-y-5">
          {INSTALL_STEPS.map((step, idx) => (
            <div key={idx} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[#F4F5F7]">{step.title}</h3>
                <button
                  type="button"
                  onClick={() => copyText(step.cmd, idx)}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-white/6 hover:bg-white/12 text-[11px] text-[#D1D5DB] transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedIdx === idx ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="p-3.5 rounded-lg bg-[#0B0C10] border border-white/8 text-[11px] font-mono text-[#D6DCE5] overflow-x-auto leading-relaxed">
                <code>{step.cmd}</code>
              </pre>
            </div>
          ))}

          <div className="text-xs text-[#8E95A2] pt-2 border-t border-white/8 flex items-center justify-between gap-4">
            <span>After step 4, open <span className="font-mono text-white">http://{SERVER_IP}</span> in your browser.</span>
            <button
              type="button"
              onClick={() => copyText(INSTALL_STEPS.map((s) => s.cmd).join("\n\n"), 99)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF5C35] hover:bg-[#E84D28] text-white text-xs font-medium whitespace-nowrap shrink-0"
            >
              {copiedIdx === 99 ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              {copiedIdx === 99 ? "All Copied" : "Copy All Commands"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
