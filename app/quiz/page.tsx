"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AppShell } from "@/components/AppShell";
import { Button, Thinking } from "@/components/ds";
import { Markdown } from "@/components/Markdown";
import { db, type QuizQuestion } from "@/lib/db";
import { gradeWritten } from "@/lib/studytools";

/** Quiz with instant feedback: multiple choice checks at once, written answers are graded by the AI. */
function QuizPageInner() {
  const id = useSearchParams().get("id") ?? "";
  const doc = useLiveQuery(() => db.docs.get(id).then((d) => d ?? null), [id]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  if (doc === undefined) return null;
  if (!doc?.quiz) return <AppShell><div className="page"><h1>Quiz not found</h1><Link href="/">Go home</Link></div></AppShell>;
  const qs = doc.quiz.questions;
  const done = qs.filter((q) => q.given !== undefined && q.correct !== undefined).length;
  const score = qs.filter((q) => q.correct).length;

  const save = async (q: QuizQuestion, patch: Partial<QuizQuestion>) => {
    const questions = qs.map((x) => (x.id === q.id ? { ...x, ...patch } : x));
    const all = questions.every((x) => x.correct !== undefined);
    await db.docs.update(id, { quiz: { questions, finishedAt: all ? Date.now() : undefined }, updatedAt: Date.now() });
  };

  return (
    <AppShell activeSubject={doc.subjectId}>
      <div className="page" style={{ maxWidth: 800, gap: 20 }}>
        <div className="btn-row"><h1 style={{ flex: 1 }}>{doc.title}</h1><span className="muted">{done}/{qs.length} answered · score {score}</span></div>
        {qs.map((q, i) => (
          <section key={q.id} className="ain-paper" style={{ display: "flex", flexDirection: "column", gap: 10 }} aria-label={`Question ${i + 1}`}>
            <strong style={{ fontWeight: 600 }}>{i + 1}.</strong>
            <Markdown text={q.q} />
            {q.type === "mcq" ? (
              <div role="radiogroup" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {q.options!.map((o) => {
                  const picked = q.given === o, right = q.given !== undefined && o === q.answer;
                  return (
                    <button key={o} role="radio" aria-checked={picked} disabled={q.given !== undefined} className="mat"
                      style={{ border: "1px solid var(--border)", background: right ? "color-mix(in srgb, var(--practice) 18%, var(--paper))" : picked ? "color-mix(in srgb, var(--warn) 15%, var(--paper))" : undefined }}
                      onClick={() => save(q, { given: o, correct: o === q.answer })}>
                      <span style={{ flex: 1 }}><Markdown text={o} /></span>{right && " ✓"}{picked && !right && " ✗"}
                    </button>
                  );
                })}
              </div>
            ) : q.given === undefined || q.correct === undefined ? (
              <form className="btn-row" onSubmit={async (e) => {
                e.preventDefault();
                const given = (drafts[q.id] ?? "").trim();
                if (!given) return;
                setBusy(q.id);
                try { const r = await gradeWritten(q, given); await save(q, { given, correct: r.correct, feedback: r.feedback }); }
                catch (err) { alert((err as Error).message); }
                setBusy(null);
              }}>
                <input className="input" style={{ flex: 1 }} value={drafts[q.id] ?? ""} onChange={(e) => setDrafts({ ...drafts, [q.id]: e.target.value })} aria-label={`Answer ${i + 1}`} placeholder="Your answer" />
                {busy === q.id ? <Thinking label="Checking" /> : <Button type="submit" variant="primary">Check</Button>}
              </form>
            ) : <p style={{ margin: 0 }}>Your answer: {q.given}</p>}
            {q.correct !== undefined && (
              <div className="notice" role="status">
                <strong style={{ fontWeight: 600 }}>{q.correct ? "Correct" : "Not quite"}</strong>
                {q.feedback && <> — {q.feedback}</>}
                {!q.correct && <div>Answer: <Markdown text={q.answer} /></div>}
                <Markdown text={q.explanation} />
              </div>
            )}
          </section>
        ))}
        {done === qs.length && <div className="ain-paper" role="status"><strong style={{ fontWeight: 600 }}>Score: {score}/{qs.length}</strong></div>}
      </div>
    </AppShell>
  );
}

/** Static page with ?id=, so one cached copy opens any note offline. */
export default function QuizPage() {
  return <Suspense><QuizPageInner /></Suspense>;
}
