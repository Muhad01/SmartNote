"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AppShell } from "@/components/AppShell";
import { docHref } from "@/components/DocList";
import { Icon } from "@/components/icons";
import { db, docText } from "@/lib/db";
import { openSource, pageWord } from "@/lib/rag";

function snippet(text: string, q: string) {
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text.slice(0, 140);
  const s = Math.max(0, i - 60);
  return (s ? "…" : "") + text.slice(s, i + q.length + 80).replace(/\s+/g, " ") + "…";
}

function Results() {
  const q = (useSearchParams().get("q") ?? "").trim();
  const res = useLiveQuery(async () => {
    if (!q) return null;
    const low = q.toLowerCase();
    const docs = await db.docs.filter((d) => !d.trashed && (d.title.toLowerCase().includes(low) || docText(d).toLowerCase().includes(low))).toArray();
    const chunks = await db.chunks.filter((c) => c.text.toLowerCase().includes(low)).limit(30).toArray();
    const mats = new Map((await db.materials.toArray()).map((m) => [m.id, m]));
    return { docs, chunks: chunks.map((c) => ({ c, m: mats.get(c.materialId)! })).filter((x) => x.m) };
  }, [q]);

  return (
    <div className="page">
      <h1>Search: {q}</h1>
      {res && <>
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="h2">Notes ({res.docs.length})</h2>
          <div className="list">
            {res.docs.length ? res.docs.map((d) => (
              <Link key={d.id} href={docHref(d)} className="list-row">
                <Icon name="note" />
                <span className="grow"><strong style={{ fontWeight: 600 }}>{d.title}</strong>
                  <span className="muted" style={{ display: "block", fontSize: 13, whiteSpace: "normal" }}>{snippet(docText(d), q)}</span></span>
              </Link>
            )) : <div className="empty">No notes match. Handwriting is searchable once it has been read (it needs the AI key).</div>}
          </div>
        </section>
        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="h2">Lectures &amp; documents ({res.chunks.length})</h2>
          <div className="list">
            {res.chunks.length ? res.chunks.map(({ c, m }) => (
              <button key={c.id} className="list-row" style={{ width: "100%", border: 0, background: "transparent", textAlign: "left", cursor: "pointer" }}
                onClick={() => openSource({ materialId: m.id, page: c.page })}>
                <Icon name="file" />
                <span className="grow"><strong style={{ fontWeight: 600 }}>{m.name} · {pageWord(m)} {c.page}</strong>
                  <span className="muted" style={{ display: "block", fontSize: 13, whiteSpace: "normal" }}>{snippet(c.text, q)}</span></span>
              </button>
            )) : <div className="empty">No lecture text matches.</div>}
          </div>
        </section>
      </>}
    </div>
  );
}

export default function SearchPage() {
  return <AppShell><Suspense><Results /></Suspense></AppShell>;
}
