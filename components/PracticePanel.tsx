"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { createDoc, db, uid, type ID, type PracticeLine } from "@/lib/db";
import { recognize } from "@/lib/ai";
import { checkLine, finish, mutate, nextHint, solveRest, startPractice, stats, stopHere } from "@/lib/practice";
import { Markdown } from "./Markdown";
import { Button, HintButton, Thinking } from "./ds";
import { Icon } from "./icons";
import { InkCanvas, renderPNG } from "./InkCanvas";
import { VoiceButton } from "./Voice";
import type { Stroke } from "@/lib/db";

/** The practice area: the student works, the tutor helps on request (hint ladder, mistake check, result card). */
export function PracticePanel({ id, onClose, onOpen, full }: { id: ID; onClose?: () => void; onOpen: (id: ID) => void; full?: boolean }) {
  const router = useRouter();
  const doc = useLiveQuery(() => db.docs.get(id), [id]);
  const [typing, setTyping] = useState(false);
  const [q, setQ] = useState("");
  const [why, setWhy] = useState<ID | null>(null);
  const [busy, setBusy] = useState("");
  const [ink, setInk] = useState<Stroke[] | null>(null);
  const timers = useRef(new Map<ID, ReturnType<typeof setTimeout>>());
  const inputs = useRef(new Map<ID, HTMLInputElement>());
  const [focus, setFocus] = useState<ID | null>(null);
  // Typed text shows at once; the database copy catches up in the background.
  const [drafts, setDrafts] = useState<Record<ID, string>>({});
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { if (focus) inputs.current.get(focus)?.focus(); }, [focus]);
  const tutorCount = doc?.practice?.tutor.length ?? 0;
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [tutorCount]);

  if (!doc?.practice) return null;
  const p = doc.practice;
  const last = p.tutor[p.tutor.length - 1];
  const thinking = !!last?.thinking;

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label);
    try { await fn(); } catch (e) { alert((e as Error).message); }
    setBusy("");
  };

  const setLine = (lineId: ID, text: string) => {
    setDrafts((d) => ({ ...d, [lineId]: text }));
    void mutate(id, (s) => ({ ...s, lines: s.lines.map((l) => (l.id === lineId ? { ...l, text, state: undefined } : l)) }));
    clearTimeout(timers.current.get(lineId));
    // "?" on a line asks for help; otherwise the line is checked after a 2 second pause.
    timers.current.set(lineId, setTimeout(() => {
      if (text.trim().endsWith("?")) void run("", () => nextHint(id, text.trim()));
      else void checkLine(id, lineId);
    }, 2000));
  };

  const addLine = (after: ID, text = "") => {
    const nl: PracticeLine = { id: uid(), text };
    void mutate(id, (s) => {
      const i = s.lines.findIndex((l) => l.id === after);
      return { ...s, lines: [...s.lines.slice(0, i + 1), nl, ...s.lines.slice(i + 1)] };
    }).then(() => setFocus(nl.id));
    return nl.id;
  };

  const next = async (mode: "similar" | "harder") => {
    await run("Making a new problem…", async () => {
      const nd = await startPractice({ problem: p.problem, mode, subjectId: doc.subjectId, sourceDocId: p.sourceDocId, method: p.method, difficulty: p.difficulty });
      onOpen(nd.id);
    });
  };

  const saveToNotes = async () => {
    const work = p.lines.filter((l) => l.text.trim()).map((l) => `${l.text}${l.byAI ? "  *(tutor)*" : ""}`).join("\n\n");
    const s = stats(p);
    const nd = await createDoc({
      title: `Practice – ${doc.title}`, subjectId: doc.subjectId,
      blocks: [
        { id: uid(), type: "text", text: p.problem },
        { id: uid(), type: "text", text: work },
        { id: uid(), type: "answer", kind: "practice", question: p.problem, sources: [], detail: "full", status: "done",
          content: `${p.solution ? p.solution + "\n\n" : ""}✅ ${s.alone} steps done alone · 💡 ${s.hints} hints used · ❌ ${s.fixed} mistakes fixed${p.result ? `\n\n${p.result.feedback}` : ""}` },
      ],
    });
    router.push(`/note?id=${nd.id}`);
  };

  const s = stats(p);

  return (
    <aside className="panel" aria-label="Practice" style={full ? { flex: 1, maxWidth: "none", borderLeft: 0 } : undefined}>
      <div className="panel-head">
        <Icon name="target" color="var(--practice)" />
        <strong>Practice</strong>
        <span className="muted" style={{ fontSize: 12 }}>{p.topic}</span>
        {onClose && <button className="icon-btn" aria-label="Close practice" onClick={onClose}><Icon name="close" /></button>}
      </div>
      <div style={{ padding: 16, borderBottom: "1px solid var(--border)", fontSize: 14, display: "flex", flexDirection: "column", gap: 4 }}>
        <div><span className="muted">Solve:</span> <Markdown text={p.problem} /></div>
        {p.method && <div><span className="muted">Method:</span> {p.method}</div>}
      </div>

      <div style={{ flex: 1, minHeight: 240, overflow: "auto", padding: "16px 16px", display: "flex", flexDirection: "column", gap: 6, backgroundImage: "repeating-linear-gradient(transparent 0 35px, var(--border) 35px 36px)" }}>
        {p.lines.map((l, i) => (
          <div key={l.id}>
            <input
              ref={(el) => { if (el) inputs.current.set(l.id, el); else inputs.current.delete(l.id); }}
              className="block-text hand" value={drafts[l.id] ?? l.text} readOnly={l.byAI || p.status === "done"}
              aria-label={`Line ${i + 1}${l.byAI ? ", done by tutor" : ""}`} aria-invalid={l.state === "wrong"}
              placeholder={i === p.lines.length - 1 && !l.text ? "Write your next step… (end with ? to ask)" : undefined}
              style={{ fontSize: 18, color: l.byAI ? "var(--ai-ink)" : undefined, textDecoration: l.state === "wrong" ? "underline wavy var(--warn)" : undefined, textUnderlineOffset: 6 }}
              onChange={(e) => setLine(l.id, e.target.value)}
              onKeyDown={(e) => {
                const cur = drafts[l.id] ?? l.text;
                if (e.key === "Enter") { e.preventDefault(); clearTimeout(timers.current.get(l.id)); if (cur.trim() && !cur.trim().endsWith("?")) void checkLine(id, l.id); addLine(l.id); }
                if (e.key === "Backspace" && !cur && p.lines.length > 1) {
                  e.preventDefault();
                  void mutate(id, (st) => ({ ...st, lines: st.lines.filter((x) => x.id !== l.id) }));
                  setFocus(p.lines[Math.max(0, i - 1)].id);
                }
              }}
            />
            {l.state === "checking" && <span className="muted" style={{ fontSize: 12 }}>checking…</span>}
            {l.state === "wrong" && (
              <span style={{ fontSize: 13, display: "flex", alignItems: "center", gap: 8 }}>
                Check this line again
                <button className="ain-mini" onClick={() => setWhy(why === l.id ? null : l.id)}>Why is it wrong?</button>
              </span>
            )}
            {why === l.id && l.why && <span className="notice" style={{ display: "block", fontSize: 13, marginTop: 4 }}>{l.why}</span>}
          </div>
        ))}
        {ink && (
          <div>
            <InkCanvas strokes={ink} height={160} tool="pen" color="ink" width={2.5} onChange={setInk} onLasso={() => {}} onResize={() => {}} />
            <div className="btn-row" style={{ marginTop: 4 }}>
              <button className="ain-mini" disabled={!ink.length} onClick={() => run("Reading…", async () => {
                const text = await recognize(renderPNG(ink)!);
                const lastLine = p.lines[p.lines.length - 1];
                if (!lastLine.text.trim()) setLine(lastLine.id, text); else { const nid = addLine(lastLine.id, text); setTimeout(() => void checkLine(id, nid), 300); }
                setInk([]);
              })}>Add as line</button>
              <button className="ain-mini" onClick={() => setInk(null)}>Close pen</button>
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: 16, borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 12, maxHeight: "50vh", overflow: "auto" }}>
        {p.tutor.slice(-3).map((m) => m.role === "student"
          ? <div key={m.id} className="bubble" style={{ fontSize: 14 }}>{m.text}</div>
          : (
            <section key={m.id} className="ain-answer" aria-label="Tutor">
              <div className="ain-answer-label">✦ Tutor{m.level ? ` · ${["", "Nudge", "Formula", "One step"][m.level]}` : ""}</div>
              <div className="ain-answer-body" style={{ fontSize: 15 }}>{m.thinking && !m.text ? <Thinking /> : <Markdown text={m.text} />}</div>
            </section>
          ))}
        <div ref={end} />

        {p.result && (
          <div className="ain-paper" role="status" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <strong style={{ fontWeight: 600 }}>{p.status === "done" ? (p.solvedByAI ? "Solved with the tutor" : "Well done!") : "Not quite yet"}</strong>
            <span style={{ fontSize: 14 }}>{p.result.feedback}</span>
            {p.status === "done" && <span style={{ fontSize: 14 }}>✅ {s.alone} steps done alone · 💡 {s.hints} hints used · ❌ {s.fixed} mistakes fixed</span>}
          </div>
        )}

        {p.status === "done" ? (
          <div className="btn-row">
            <Button variant="practice" onClick={() => next("similar")} disabled={!!busy}>Try a similar problem</Button>
            <Button onClick={() => next("harder")} disabled={!!busy}>Harder one</Button>
            <Button onClick={saveToNotes}>Save to notes</Button>
          </div>
        ) : last?.askContinue ? (
          <div className="btn-row">
            <Button variant="practice" onClick={() => run("", () => solveRest(id))}>Continue</Button>
            <Button onClick={() => { void stopHere(id); setFocus(p.lines[p.lines.length - 1].id); }}>I&apos;ll try</Button>
          </div>
        ) : (
          <>
            <div className="btn-row">
              <HintButton level={p.level} onClick={() => run("", () => nextHint(id))} disabled={thinking || p.level >= 3} />
              <VoiceButton className="ain-btn" label="Ask by voice" onText={(t) => run("", () => nextHint(id, t))} />
              <Button onClick={() => setTyping(!typing)}>Type</Button>
              <Button onClick={() => setInk(ink ? null : [])}>✏️ Pen</Button>
            </div>
            {typing && (
              <form className="btn-row" onSubmit={(e) => { e.preventDefault(); if (q.trim()) { void run("", () => nextHint(id, q.trim())); setQ(""); setTyping(false); } }}>
                <input className="input" style={{ flex: 1 }} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="I don't understand which formula to use…" aria-label="Ask the tutor" />
                <Button type="submit" variant="practice">Ask</Button>
              </form>
            )}
            <div className="btn-row">
              <Button variant="practice" onClick={() => run("Checking…", () => finish(id))} disabled={!!busy || thinking}>I&apos;m done</Button>
              <div style={{ flex: 1 }} />
              <Button onClick={() => run("", () => solveRest(id))} disabled={thinking}>Solve it for me</Button>
            </div>
          </>
        )}
        {busy && <Thinking label={busy} />}
      </div>
    </aside>
  );
}

/** Ask: practice the same problem or a new similar one. */
export function StartPracticeDialog({ problem, subjectId, sourceDocId, method, intro, onStarted, onClose }: {
  problem: string; subjectId: ID | null; sourceDocId?: ID | null; method?: string; intro?: string;
  onStarted: (id: ID) => void; onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const go = async (mode: "same" | "similar") => {
    setBusy(true); setErr("");
    try { const d = await startPractice({ problem, mode, subjectId, sourceDocId, method, intro }); onStarted(d.id); onClose(); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return (
    <div className="dialog-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Practice">
        <h2>Practice</h2>
        <div className="notice"><Markdown text={problem} /></div>
        {busy ? <Thinking label="Setting up" /> : (
          <div className="btn-row">
            <Button variant="practice" onClick={() => go("same")}>This problem</Button>
            <Button onClick={() => go("similar")}>A similar problem</Button>
            <Button onClick={onClose}>Cancel</Button>
          </div>
        )}
        {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
      </div>
    </div>
  );
}
