"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { AppShell } from "@/components/AppShell";
import { ago } from "@/components/DocList";
import { WeakTopics } from "@/components/WeakTopics";
import { stats } from "@/lib/practice";
import { progress } from "@/lib/studytools";

export default function ProgressPage() {
  const p = useLiveQuery(progress, []);
  return (
    <AppShell>
      <div className="page">
        <h1>Progress</h1>
        {p && <>
          <div className="grid3">
            <div className="card"><span className="muted">Study streak</span><strong style={{ fontSize: 28 }}>{p.streak} {p.streak === 1 ? "day" : "days"}</strong></div>
            <div className="card"><span className="muted">Practice sessions</span><strong style={{ fontSize: 28 }}>{p.practice.length}</strong></div>
            <div className="card"><span className="muted">Flashcards due</span><strong style={{ fontSize: 28 }}>{p.cardsDue}</strong></div>
          </div>
          <WeakTopics />
          <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <h2 className="h2">Practice history</h2>
            <div className="list">
              {p.practice.length ? p.practice.map((d) => {
                const s = stats(d.practice!);
                return (
                  <Link key={d.id} href={`/practice?id=${d.id}`} className="list-row">
                    <span className="grow">{d.title}<span className="muted" style={{ display: "block", fontSize: 12 }}>{d.practice!.topic}</span></span>
                    <span className="muted">✅ {s.alone} · 💡 {s.hints} · ❌ {s.fixed} · {d.practice!.status === "done" ? "finished" : "in progress"} · {ago(d.updatedAt)}</span>
                  </Link>
                );
              }) : <div className="empty">No practice yet.</div>}
            </div>
          </section>
          <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <h2 className="h2">Quiz scores</h2>
            <div className="list">
              {p.quizzes.length ? p.quizzes.map((d) => (
                <Link key={d.id} href={`/quiz?id=${d.id}`} className="list-row">
                  <span className="grow">{d.title}</span>
                  <span className="muted">{d.quiz!.questions.filter((q) => q.correct).length}/{d.quiz!.questions.length} · {ago(d.quiz!.finishedAt!)}</span>
                </Link>
              )) : <div className="empty">No finished quizzes yet.</div>}
            </div>
          </section>
        </>}
      </div>
    </AppShell>
  );
}
