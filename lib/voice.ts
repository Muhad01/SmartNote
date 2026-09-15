"use client";
import { AIError } from "./ai";
import { getSettings } from "./settings";

/** Encode recorded audio as 16 kHz mono WAV, a format every speech API accepts. */
async function toWav(blob: Blob): Promise<Blob> {
  const ctx = new AudioContext();
  const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();
  const rate = 16000;
  const off = new OfflineAudioContext(1, Math.ceil(buf.duration * rate), rate);
  const src = off.createBufferSource();
  src.buffer = buf; src.connect(off.destination); src.start();
  const data = (await off.startRendering()).getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + data.length * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); out.setUint32(4, 36 + data.length * 2, true); w(8, "WAVE"); w(12, "fmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  w(36, "data"); out.setUint32(40, data.length * 2, true);
  for (let i = 0; i < data.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 0x7fff, true);
  return new Blob([out], { type: "audio/wav" });
}

/** Speech to text with Mistral (Voxtral). English, Urdu, and mixed speech. */
export async function transcribe(blob: Blob): Promise<string> {
  const key = getSettings().apiKey;
  if (!key) throw new AIError("Add your Mistral API key in Settings to use voice.");
  const form = new FormData();
  form.append("file", await toWav(blob), "speech.wav");
  form.append("model", "voxtral-mini-latest");
  const res = await fetch("/api/mistral/audio/transcriptions", { method: "POST", headers: { "x-mistral-key": key }, body: form });
  if (!res.ok) throw new AIError(`Could not transcribe (${res.status})`);
  return ((await res.json()).text ?? "").trim();
}

export interface Recorder { stop: () => Promise<Blob>; cancel: () => void; level: () => number }

/** Start recording from the microphone. level() gives 0..1 loudness for the waveform. */
export async function record(): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => parts.push(e.data);
  const ctx = new AudioContext();
  const an = ctx.createAnalyser();
  an.fftSize = 256;
  ctx.createMediaStreamSource(stream).connect(an);
  const arr = new Uint8Array(an.frequencyBinCount);
  rec.start();
  const end = () => { stream.getTracks().forEach((t) => t.stop()); void ctx.close(); };
  return {
    level: () => { an.getByteTimeDomainData(arr); let m = 0; for (const v of arr) m = Math.max(m, Math.abs(v - 128)); return m / 128; },
    cancel: () => { rec.onstop = null; rec.stop(); end(); },
    stop: () => new Promise((ok) => { rec.onstop = () => { end(); ok(new Blob(parts, { type: rec.mimeType })); }; rec.stop(); }),
  };
}

/** Turn Markdown + LaTeX into words a speech engine can read. */
export function speakable(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " code block. ")
    .replace(/\$\$?([^$]+)\$\$?/g, (_, t: string) => t
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "$1 over $2").replace(/\\cdot|\\times/g, " times ").replace(/\\to|\\rightarrow/g, " becomes ")
      .replace(/\^2/g, " squared").replace(/\^\{?([^}\s]+)\}?/g, " to the power $1").replace(/_\{?([^}\s]+)\}?/g, " $1")
      .replace(/\\sqrt\{([^}]*)\}/g, "square root of $1").replace(/\\[a-zA-Z]+/g, " ").replace(/[{}]/g, ""))
    .replace(/[#*_`>|]/g, "").replace(/\[(.*?)\]\(.*?\)/g, "$1").replace(/\s+/g, " ").trim();
}

/** Split an answer into steps for read-aloud: headings, list items, paragraphs. */
export function steps(md: string): string[] {
  return md.split(/\n(?=#{1,6}\s)|\n\s*\n|\n(?=\s*(?:[-*+]|\d+[.)])\s)/).map(speakable).filter(Boolean);
}

export function voiceFor(lang: "en" | "ur") {
  const vs = speechSynthesis.getVoices();
  return lang === "ur" ? vs.find((v) => v.lang.startsWith("ur")) ?? vs.find((v) => v.lang.startsWith("hi")) : vs.find((v) => v.lang.startsWith("en"));
}
