"use client";
import { useEffect, useRef, useState } from "react";
import { setSettings, useSettings } from "@/lib/settings";
import { Dialog, TipBar } from "./ds";

export type TipContext = "default" | "empty" | "math" | "pdf" | "practice" | "solve" | "chat";

export const TIPS: Record<TipContext, string> = {
  default: "Ask: end a line with ? · Solve: circle → Solve or end with = · Practice: circle → Practice · Stuck? write ? or tap 🎤",
  empty: "Write a question and end it with ? — the answer appears below it.",
  math: "To solve this step by step, circle it and tap Solve. To try it yourself, tap Practice.",
  pdf: "Need space? Drag the page edge or tap ➕ to add a blank page. Circle any example to Solve or Practice it.",
  practice: "Stuck? Write ?, tap Hint, or hold 🎤 and ask.",
  solve: "Want to try the rest yourself? Tap Let me try.",
  chat: "Answers come from your lectures. Tap a source to open the slide.",
};

// A 3-second demo of the gesture each tip describes.
const DEMOS: Record<TipContext, { write: string; result: string }> = {
  default: { write: "What is polymorphism?", result: "✦ AI — One interface, many forms: the same call works on different types." },
  empty: { write: "What is a sprint?", result: "✦ AI — A fixed 1–4 week cycle in which the team builds a working piece." },
  math: { write: "2x + 3 = 11, x =", result: "✦ AI · Solve — Subtract 3, divide by 2: x = 4. Check: 2·4 + 3 = 11 ✓" },
  pdf: { write: "◯ Example 3.2  →  Solve", result: "✦ AI · Solve — worked solution added on a new page beside the slide." },
  practice: { write: "R2 → R2 − R1  ?", result: "💡 Hint 1 — What do you need to eliminate from row 2 first?" },
  solve: { write: "Let me try", result: "Practice opens at the current step. You write the next line." },
  chat: { write: "Where is the use case example?", result: "✦ AI — Lecture 3, slide 14 · 📄 tap to open" },
};

function ShowMe({ ctx, onClose }: { ctx: TipContext; onClose: () => void }) {
  const d = DEMOS[ctx];
  const [n, setN] = useState(0);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const t = setInterval(() => setN((x) => Math.min(x + 1, d.write.length + 6)), 1800 / d.write.length);
    const end = setTimeout(() => close.current(), 4500);
    return () => { clearInterval(t); clearTimeout(end); };
  }, [d]);
  return (
    <Dialog title="How it works" onClose={onClose}>
      <p className="hand" style={{ margin: 0, minHeight: 32 }}>{d.write.slice(0, n)}<span aria-hidden="true">|</span></p>
      <div className="ain-answer" style={{ opacity: n >= d.write.length + 6 ? 1 : 0, transition: "opacity 300ms ease-out" }}>
        <div className="ain-answer-body" style={{ fontSize: 15 }}>{d.result}</div>
      </div>
    </Dialog>
  );
}

export function SmartTipBar({ ctx }: { ctx: TipContext }) {
  const { tipBar } = useSettings();
  const [demo, setDemo] = useState(false);
  if (tipBar === "hidden") return null;
  return (
    <>
      <TipBar collapsed={tipBar === "collapsed"} onToggle={() => setSettings({ tipBar: tipBar === "collapsed" ? "show" : "collapsed" })} onShowMe={() => setDemo(true)}>
        {TIPS[ctx]}
      </TipBar>
      {demo && <ShowMe ctx={ctx} onClose={() => setDemo(false)} />}
    </>
  );
}
