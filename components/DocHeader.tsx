"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { shareDoc } from "@/lib/export";
import type { DocApi } from "@/lib/useDoc";
import { Button, ModeSwitch } from "./ds";
import { Icon } from "./icons";

/** Top bar of a note or chat: breadcrumb, Chat ↔ Note switch, star, share. */
export function DocHeader({ api, mode, extra }: { api: DocApi; mode: "chat" | "note"; extra?: ReactNode }) {
  const router = useRouter();
  const doc = api.doc!;
  const subject = useLiveQuery(() => (doc.subjectId ? db.subjects.get(doc.subjectId) : undefined), [doc.subjectId]);
  const notebook = useLiveQuery(() => (doc.notebookId ? db.notebooks.get(doc.notebookId) : undefined), [doc.notebookId]);
  return (
    <header className="topbar">
      <Link href="/" className="brand">SmartNote</Link>
      <nav aria-label="Breadcrumb" className="muted" style={{ display: "flex", gap: 8, marginLeft: 16, minWidth: 0, overflow: "hidden", whiteSpace: "nowrap" }}>
        {subject ? <Link href={`/subject?id=${subject.id}`} style={{ color: "inherit", textDecoration: "none" }}>{subject.name}</Link> : <Link href="/library/loose" style={{ color: "inherit", textDecoration: "none" }}>Loose notes</Link>}
        <span aria-hidden="true">›</span>
        {notebook ? <><span>{notebook.name}</span><span aria-hidden="true">›</span></> : subject ? <><span>My Notes</span><span aria-hidden="true">›</span></> : null}
        <span style={{ color: "var(--ink)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis" }}>{doc.title}</span>
      </nav>
      <div style={{ flex: 1 }} />
      {extra}
      <ModeSwitch value={mode} onChange={(m) => {
        if (m === mode) return;
        api.setMeta({ kind: m === "chat" ? "chat" : "note" });
        router.push(`/${m}?id=${doc.id}`);
      }} />
      <button className="icon-btn" aria-label={doc.starred ? "Unstar" : "Star"} aria-pressed={doc.starred} onClick={() => api.setMeta({ starred: !doc.starred })}
        style={doc.starred ? { color: "var(--ai-ink)" } : undefined}><Icon name="star" /></button>
      <Button onClick={() => shareDoc({ ...doc, blocks: api.blocks })}>Share</Button>
    </header>
  );
}
