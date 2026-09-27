"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { ID } from "@/lib/db";
import { startPractice, weakTopics } from "@/lib/practice";
import { Button, Thinking } from "./ds";

/** "Weak topics this week": where the most hints and mistakes were needed in practice. */
export function WeakTopics({ subjectId }: { subjectId?: ID | null }) {
  const router = useRouter();
  const topics = useLiveQuery(() => weakTopics(subjectId), [subjectId]);
  const [busy, setBusy] = useState(false);
  if (!topics?.length) return null;
  const max = Math.max(...topics.map((t) => t.hints));
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 className="h2">Weak topics this week</h2>
      <div className="ain-paper" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 24, padding: "16px 20px", fontSize: 14 }}>
        {topics.map((t) => (
          <div key={t.topic} style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>{t.topic}</span><span className="muted">{t.hints} hints</span></div>
            <div className="meter" role="meter" aria-label={`${t.topic}: ${t.hints} hints`} aria-valuenow={t.hints} aria-valuemin={0} aria-valuemax={max}>
              <div style={{ width: `${(t.hints / max) * 100}%` }} />
            </div>
          </div>
        ))}
        {busy ? <Thinking label="Making a problem" /> : (
          <Button variant="practice" onClick={async () => {
            setBusy(true);
            try {
              const last = topics[0].last;
              const d = await startPractice({ problem: last.practice!.problem, mode: "similar", subjectId: last.subjectId, method: last.practice!.method });
              router.push(`/practice?id=${d.id}`);
            } catch (e) { alert((e as Error).message); setBusy(false); }
          }}>Practice</Button>
        )}
      </div>
    </section>
  );
}
