"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ds";
import { Markdown } from "@/components/Markdown";
import { db } from "@/lib/db";
import { review } from "@/lib/studytools";

/** Flip a card, mark it Easy or Hard. Hard cards come back sooner. */
function FlashcardsPageInner() {
  const id = useSearchParams().get("id") ?? "";
  const doc = useLiveQuery(() => db.docs.get(id).then((d) => d ?? null), [id]);
  const [flipped, setFlipped] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  if (doc === undefined) return null;
  if (!doc?.cards) return <AppShell><div className="page"><h1>Flashcards not found</h1><Link href="/">Go home</Link></div></AppShell>;
  const due = doc.cards.filter((c) => c.due <= now).sort((a, b) => a.due - b.due);
  const card = due[0];

  const mark = async (easy: boolean) => {
    const cards = doc.cards!.map((c) => (c.id === card.id ? review(c, easy) : c));
    await db.docs.update(id, { cards, updatedAt: Date.now() });
    setFlipped(false); setNow(Date.now());
  };

  return (
    <AppShell activeSubject={doc.subjectId}>
      <div className="page" style={{ maxWidth: 720, gap: 20 }}>
        <div className="btn-row"><h1 style={{ flex: 1 }}>{doc.title}</h1><span className="muted">{due.length} due · {doc.cards.length} cards</span></div>
        {card ? (
          <>
            <button className="ain-paper" onClick={() => setFlipped(!flipped)} aria-label={flipped ? "Show front" : "Flip card"}
              style={{ minHeight: 240, display: "grid", placeItems: "center", textAlign: "center", fontSize: 20, cursor: "pointer", color: "var(--ink)", font: "inherit" }}>
              <div><div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>{flipped ? "Answer" : "Tap to flip"}</div><Markdown text={flipped ? card.back : card.front} /></div>
            </button>
            {flipped && (
              <div className="btn-row" style={{ justifyContent: "center" }}>
                <Button onClick={() => mark(false)}>Hard</Button>
                <Button variant="practice" onClick={() => mark(true)}>Easy</Button>
              </div>
            )}
          </>
        ) : (
          <div className="ain-paper">
            <p style={{ margin: 0 }}>All done for now. Hard cards come back in a minute, easy ones in a few days.</p>
            <Button style={{ marginTop: 12 }} onClick={() => setNow(Date.now() + 365 * 86400000)}>Review all again</Button>
          </div>
        )}
      </div>
    </AppShell>
  );
}

/** Static page with ?id=, so one cached copy opens any note offline. */
export default function FlashcardsPage() {
  return <Suspense><FlashcardsPageInner /></Suspense>;
}
