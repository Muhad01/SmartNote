"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getSettings } from "@/lib/settings";
import { record, steps, transcribe, voiceFor, type Recorder } from "@/lib/voice";
import { Icon } from "./icons";

/**
 * Push-to-talk: hold the mic (or press it once to start and again to stop, also Alt+V).
 * A waveform shows it is listening; on release the text shows for a moment ("Did you mean…") and is sent.
 */
export function VoiceButton({ onText, label = "Ask by voice", className = "icon-btn", shortcut }: {
  onText: (text: string) => void; label?: string; className?: string; shortcut?: boolean;
}) {
  const [phase, setPhase] = useState<"idle" | "listening" | "reading" | "confirm">("idle");
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const rec = useRef<Recorder | null>(null);
  const bars = useRef<HTMLSpanElement>(null);
  const held = useRef(0);
  const sendTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cb = useRef(onText);
  cb.current = onText;

  const start = async () => {
    if (rec.current) return;
    setErr("");
    if (!getSettings().apiKey) { setErr("Add your Mistral API key in Settings to use voice."); return; }
    try { rec.current = await record(); setPhase("listening"); held.current = Date.now(); }
    catch { setErr("Microphone not available."); }
  };
  const stop = async () => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    setPhase("reading");
    try {
      const t = await transcribe(await r.stop());
      if (!t) { setPhase("idle"); setErr("Didn't catch that. Try again."); return; }
      setText(t); setPhase("confirm");
      sendTimer.current = setTimeout(() => { cb.current(t); setPhase("idle"); }, 1800);
    } catch (e) { setPhase("idle"); setErr((e as Error).message); }
  };

  useEffect(() => {
    if (phase !== "listening") return;
    let raf = 0;
    const tick = () => {
      const l = rec.current?.level() ?? 0;
      bars.current?.querySelectorAll("i").forEach((b, i) => { (b as HTMLElement).style.height = `${4 + l * 28 * (0.5 + ((i * 37) % 10) / 10)}px`; });
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "v") { e.preventDefault(); if (rec.current) void stop(); else void start(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <span style={{ position: "relative", display: "inline-flex" }}>
      <button type="button" className={`${className}${phase === "listening" ? " on" : ""}`} aria-label={phase === "listening" ? "Stop listening" : label}
        aria-pressed={phase === "listening"}
        onPointerDown={(e) => { if (e.button === 0) void start(); }}
        onPointerUp={() => { if (Date.now() - held.current > 400) void stop(); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (rec.current) void stop(); else void start(); } }}>
        <Icon name="mic" size={20} />
      </button>
      {phase !== "idle" || err ? (
        <span className="ain-paper" role="status" style={{ position: "absolute", top: 42, right: 0, zIndex: 60, minWidth: 240, boxShadow: "var(--shadow-float)", fontSize: 14, display: "flex", flexDirection: "column", gap: 8 }}>
          {phase === "listening" && <>
            <span className="muted">Listening… release (or tap again) to send</span>
            <span ref={bars} aria-hidden="true" style={{ display: "flex", gap: 3, alignItems: "center", height: 32 }}>
              {Array.from({ length: 16 }, (_, i) => <i key={i} style={{ width: 3, height: 4, background: "var(--ai)", borderRadius: 2 }} />)}
            </span>
            <button className="ain-mini" onClick={() => { rec.current?.cancel(); rec.current = null; setPhase("idle"); }}>Cancel</button>
          </>}
          {phase === "reading" && <span className="ain-thinking">Writing it down…</span>}
          {phase === "confirm" && <>
            <span className="muted">Did you mean…</span>
            <strong style={{ fontWeight: 600 }}>{text}</strong>
            <span className="btn-row" style={{ gap: 6 }}>
              <button className="ain-mini" onClick={() => { clearTimeout(sendTimer.current); cb.current(text); setPhase("idle"); }}>Send now</button>
              <button className="ain-mini" onClick={() => {
                clearTimeout(sendTimer.current);
                const t = prompt("Fix the text:", text);
                setPhase("idle");
                if (t?.trim()) cb.current(t.trim());
              }}>Edit</button>
              <button className="ain-mini" onClick={() => { clearTimeout(sendTimer.current); setPhase("idle"); }}>Cancel</button>
            </span>
          </>}
          {err && phase === "idle" && <><span className="error">{err}</span><button className="ain-mini" onClick={() => setErr("")}>OK</button></>}
        </span>
      ) : null}
    </span>
  );
}

// Read aloud: one shared player, shown as a bar at the bottom of the screen.
type Player = { steps: string[]; i: number; playing: boolean } | null;
let player: Player = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

function speakStep() {
  speechSynthesis.cancel();
  if (!player) return;
  const u = new SpeechSynthesisUtterance(player.steps[player.i]);
  const lang = getSettings().voiceLanguage;
  const v = voiceFor(lang);
  if (v) u.voice = v;
  u.lang = v?.lang ?? (lang === "ur" ? "ur-PK" : "en-US");
  u.onend = () => {
    if (!player || !player.playing) return;
    if (player.i < player.steps.length - 1) { player = { ...player, i: player.i + 1 }; emit(); speakStep(); }
    else { player = { ...player, playing: false }; emit(); }
  };
  speechSynthesis.speak(u);
}

export function readAloud(md: string) {
  const s = steps(md);
  if (!s.length || typeof speechSynthesis === "undefined") return;
  player = { steps: s, i: 0, playing: true };
  emit();
  speakStep();
}

const control = {
  pause() { if (!player) return; player = { ...player, playing: false }; speechSynthesis.cancel(); emit(); },
  play() { if (!player) return; player = { ...player, playing: true }; emit(); speakStep(); },
  next() { if (!player || player.i >= player.steps.length - 1) return; player = { ...player, i: player.i + 1, playing: true }; emit(); speakStep(); },
  repeat() { if (!player) return; player = { ...player, playing: true }; emit(); speakStep(); },
  prev() { if (!player || player.i === 0) return; player = { ...player, i: player.i - 1, playing: true }; emit(); speakStep(); },
  close() { player = null; speechSynthesis.cancel(); emit(); },
};

export function ReadAloudBar() {
  const p = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => player, () => null);
  if (!p) return null;
  return (
    <div className="ain-paper no-print" role="region" aria-label="Read aloud"
      style={{ position: "fixed", left: "50%", bottom: 20, transform: "translateX(-50%)", zIndex: 90, boxShadow: "var(--shadow-float)", display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", maxWidth: "min(640px, 94vw)" }}>
      <Icon name="speaker" />
      <span style={{ fontSize: 13, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        Step {p.i + 1}/{p.steps.length}: {p.steps[p.i]}
      </span>
      <button className="ain-mini" aria-label="Previous step" onClick={control.prev}>⏮</button>
      <button className="ain-mini" aria-label="Repeat step" onClick={control.repeat}>↻</button>
      {p.playing ? <button className="ain-mini" aria-label="Pause" onClick={control.pause}>⏸</button> : <button className="ain-mini" aria-label="Play" onClick={control.play}>▶</button>}
      <button className="ain-mini" aria-label="Next step" onClick={control.next}>⏭</button>
      <button className="icon-btn" aria-label="Stop reading" onClick={control.close}><Icon name="close" size={16} /></button>
    </div>
  );
}
