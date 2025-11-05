"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

type Resolution = {
  label: string;
  width: number;
  height: number;
};

const RESOLUTIONS: Resolution[] = [
  { label: "360p (640x360)", width: 640, height: 360 },
  { label: "720p (1280x720)", width: 1280, height: 720 },
  { label: "1080p (1920x1080)", width: 1920, height: 1080 },
];

function splitIntoLines(text: string, maxLineLength: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current: string[] = [];

  for (const w of words) {
    const next = [...current, w].join(" ");
    if (next.length > maxLineLength) {
      if (current.length > 0) lines.push(current.join(" "));
      current = [w];
    } else {
      current.push(w);
    }
  }
  if (current.length > 0) lines.push(current.join(" "));
  return lines;
}

export default function VideoGenerator() {
  const [prompt, setPrompt] = useState<string>("Apna text yahan likho. Kinetic typography video banega.");
  const [durationSeconds, setDurationSeconds] = useState<number>(6);
  const [resolutionIndex, setResolutionIndex] = useState<number>(1);
  const [includeVoice, setIncludeVoice] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [downloadUrl, setDownloadUrl] = useState<string>("");
  const [error, setError] = useState<string>("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const animationFrameRef = useRef<number | null>(null);

  const selectedRes = RESOLUTIONS[resolutionIndex];

  useEffect(() => {
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const supportsRecording = useMemo(() => {
    return typeof window !== "undefined" && !!HTMLCanvasElement.prototype.captureStream && typeof MediaRecorder !== "undefined";
  }, []);

  function startSpeech(text: string) {
    if (!includeVoice) return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.0;
      utter.pitch = 1.0;
      utter.lang = "hi-IN";
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore
    }
  }

  function stopSpeech() {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  async function generateVideo() {
    setError("");
    setDownloadUrl("");

    if (!supportsRecording) {
      setError("MediaRecorder/canvas capture not supported in this browser.");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const { width, height } = selectedRes;
    canvas.width = width;
    canvas.height = height;

    const stream = canvas.captureStream(60);
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9" : MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
      ? "video/webm;codecs=vp8" : "video/webm";

    const mediaRecorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 });
    mediaRecorderRef.current = mediaRecorder;
    recordedChunksRef.current = [];

    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
    };

    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunksRef.current, { type: mimeType });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setIsGenerating(false);
      stopSpeech();
    };

    setIsGenerating(true);

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setError("Cannot get 2D context");
      setIsGenerating(false);
      return;
    }

    startSpeech(prompt);

    mediaRecorder.start(200);

    const lines = splitIntoLines(prompt, 28);
    const start = performance.now();
    const total = durationSeconds * 1000;

    const gradientColors = [
      [16, 26, 59],
      [18, 32, 75],
      [14, 23, 50],
    ];

    function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }

    function drawBackground(tNorm: number) {
      const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      const c0 = gradientColors[0], c1 = gradientColors[1], c2 = gradientColors[2];
      const r = Math.sin(tNorm * Math.PI * 2) * 0.5 + 0.5;
      const r0 = Math.round(lerp(c0[0], c1[0], r));
      const g0 = Math.round(lerp(c0[1], c1[1], r));
      const b0 = Math.round(lerp(c0[2], c1[2], r));
      const r1 = Math.round(lerp(c1[0], c2[0], r));
      const g1 = Math.round(lerp(c1[1], c2[1], r));
      const b1 = Math.round(lerp(c1[2], c2[2], r));
      g.addColorStop(0, `rgb(${r0}, ${g0}, ${b0})`);
      g.addColorStop(1, `rgb(${r1}, ${g1}, ${b1})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const dots = 80;
      for (let i = 0; i < dots; i++) {
        const angle = (i / dots) * Math.PI * 2 + tNorm * 4;
        const radius = Math.max(canvas.width, canvas.height) * 0.45;
        const x = canvas.width / 2 + Math.cos(angle) * radius;
        const y = canvas.height / 2 + Math.sin(angle) * radius;
        const size = (Math.sin(angle * 3 + tNorm * 8) * 0.5 + 0.5) * 3 + 1;
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawText(tNorm: number) {
      const padding = canvas.width * 0.08;
      const maxWidth = canvas.width - padding * 2;
      const baseFontSize = Math.max(24, Math.min(canvas.width, canvas.height) * 0.08);

      const appearPerLine = total / Math.max(1, lines.length);

      for (let i = 0; i < lines.length; i++) {
        const lineAppearStart = appearPerLine * i;
        const local = Math.min(1, Math.max(0, (performance.now() - start - lineAppearStart) / appearPerLine));
        const y = canvas.height * 0.35 + i * baseFontSize * 1.3;
        const pulse = Math.sin((tNorm * 2 + i * 0.3) * Math.PI) * 0.06 + 0.94;
        const fontSize = baseFontSize * (0.9 + local * 0.4) * pulse;
        ctx.font = `${fontSize}px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto`;
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        const hue = 220 + Math.sin((tNorm + i * 0.1) * Math.PI * 2) * 20;
        const glow = 18 * local;
        ctx.fillStyle = `hsl(${hue} 90% 92% / ${0.9 * local})`;
        ctx.shadowColor = `hsl(${hue} 90% 50% / 0.5)`;
        ctx.shadowBlur = glow;

        const text = lines[i];
        const metrics = ctx.measureText(text);
        const textWidth = Math.min(metrics.width, maxWidth);
        const drawX = canvas.width / 2;
        const drawY = y;

        ctx.fillText(text, drawX, drawY, maxWidth);
        ctx.shadowBlur = 0;
      }
    }

    function tick() {
      const elapsed = performance.now() - start;
      const tNorm = Math.min(1, elapsed / total);
      drawBackground(tNorm);
      drawText(tNorm);
      if (elapsed < total) {
        animationFrameRef.current = requestAnimationFrame(tick);
      } else {
        mediaRecorder.stop();
      }
    }

    tick();
  }

  function stop() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    setIsGenerating(false);
    stopSpeech();
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Text ? Video</h1>
        <p className="text-white/70">Apne text se stylish video banao. Sab kuch browser me hota hai.</p>

        <div className="grid md:grid-cols-3 gap-4 items-start">
          <div className="md:col-span-2 flex flex-col gap-3">
            <label className="text-sm text-white/70">Text</label>
            <textarea
              className="input-field h-36 resize-vertical"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Yahan likho..."
            />
          </div>
          <div className="flex flex-col gap-3">
            <label className="text-sm text-white/70">Duration (seconds)</label>
            <input
              type="number"
              min={2}
              max={30}
              className="input-field"
              value={durationSeconds}
              onChange={(e) => setDurationSeconds(Number(e.target.value))}
            />

            <label className="text-sm text-white/70">Resolution</label>
            <select
              className="input-field"
              value={resolutionIndex}
              onChange={(e) => setResolutionIndex(Number(e.target.value))}
            >
              {RESOLUTIONS.map((r, i) => (
                <option key={r.label} value={i}>{r.label}</option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-sm text-white/90">
              <input
                type="checkbox"
                checked={includeVoice}
                onChange={(e) => setIncludeVoice(e.target.checked)}
              />
              Voice-over (Speech Synthesis)
            </label>

            <div className="flex gap-2 mt-2">
              <button
                className="button-primary"
                onClick={generateVideo}
                disabled={isGenerating || !prompt.trim()}
              >
                {isGenerating ? "Generating?" : "Generate"}
              </button>
              <button
                className="px-4 py-2 rounded-md border border-white/20 hover:bg-white/5 disabled:opacity-50"
                onClick={stop}
                disabled={!isGenerating}
              >
                Stop
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-red-200 text-sm">{error}</div>
        )}

        <div className="grid md:grid-cols-2 gap-6 items-start">
          <div className="rounded-xl overflow-hidden border border-white/10 bg-black/30">
            <canvas ref={canvasRef} className="w-full h-auto block" />
          </div>
          <div className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">Output</h2>
            {!downloadUrl && <p className="text-white/60 text-sm">Generate karke yahan download link milega.</p>}
            {downloadUrl && (
              <a className="button-primary w-fit" href={downloadUrl} download="text-to-video.webm">Download Video (WEBM)</a>
            )}
            <p className="text-white/50 text-xs">Tip: Chrome/Edge par best results. Safari me WebM limited ho sakta hai.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
