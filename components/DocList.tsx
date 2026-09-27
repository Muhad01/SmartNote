"use client";
import Link from "next/link";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type Doc } from "@/lib/db";
import { Icon } from "./icons";
import { MoveDialog, PromptDialog } from "./dialogs";

export function ago(t: number) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 172800) return "yesterday";
  return new Date(t).toLocaleDateString();
}

const KIND_ICON: Record<Doc["kind"], string> = {
  note: "note", chat: "send", summary: "layers", practice: "target", quiz: "chart", flashcards: "cards", sheet: "table",
};
const KIND_LABEL: Record<Doc["kind"], string> = {
  note: "Notes", chat: "Chat", summary: "Summary", practice: "Practice", quiz: "Quiz", flashcards: "Flashcards", sheet: "Sheet",
};

export function docHref(d: Doc) {
  if (d.kind === "chat") return `/chat?id=${d.id}`;
  if (d.kind === "practice") return `/practice?id=${d.id}`;
  if (d.kind === "quiz") return `/quiz?id=${d.id}`;
  if (d.kind === "flashcards") return `/flashcards?id=${d.id}`;
  return `/note?id=${d.id}`;
}

function RowMenu({ d }: { d: Doc }) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"rename" | "move" | null>(null);
  const act = async (a: string) => {
    setOpen(false);
    if (a === "star") await db.docs.update(d.id, { starred: !d.starred });
    if (a === "rename") setDialog("rename");
    if (a === "move") setDialog("move");
    if (a === "trash") await db.docs.update(d.id, { trashed: true });
    if (a === "restore") await db.docs.update(d.id, { trashed: false });
    if (a === "delete" && confirm(`Delete “${d.title}” forever? This cannot be undone.`)) {
      await db.versions.where("docId").equals(d.id).delete();
      await db.docs.delete(d.id);
    }
  };
  const items: [string, string][] = d.trashed
    ? [["restore", "Restore"], ["delete", "Delete forever"]]
    : [["star", d.starred ? "Unstar" : "Star"], ["rename", "Rename"], ["move", "Move"], ["trash", "Move to trash"]];
  return (
    <span style={{ position: "relative" }}>
      <button className="icon-btn" aria-label={`Actions for ${d.title}`} aria-expanded={open}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(!open); }}><Icon name="more" /></button>
      {open && (
        <span role="menu" className="ain-paper" style={{ position: "absolute", right: 0, top: 38, zIndex: 50, padding: 4, display: "flex", flexDirection: "column", minWidth: 160, boxShadow: "var(--shadow-float)" }}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
          {items.map(([k, l]) => <button key={k} role="menuitem" className="mat" onClick={() => act(k)}>{l}</button>)}
        </span>
      )}
      {dialog === "rename" && <PromptDialog title="Rename" label="Title" initial={d.title} onSubmit={(t) => db.docs.update(d.id, { title: t })} onClose={() => setDialog(null)} />}
      {dialog === "move" && <MoveDialog docId={d.id} onClose={() => setDialog(null)} />}
    </span>
  );
}

export function DocList({ docs, empty = "Nothing here yet.", showSubject = true }: { docs: Doc[] | undefined; empty?: string; showSubject?: boolean }) {
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? [];
  const name = (id: string | null) => subjects.find((s) => s.id === id)?.name;
  if (!docs) return null;
  if (!docs.length) return <div className="list"><div className="empty">{empty}</div></div>;
  return (
    <div className="list">
      {docs.map((d) => (
        <Link key={d.id} href={docHref(d)} className="list-row">
          <Icon name={KIND_ICON[d.kind]} color={d.kind === "practice" ? "var(--practice)" : undefined} />
          <span className="grow">{KIND_LABEL[d.kind]} – {d.title}{d.starred && <span aria-label="starred"> ★</span>}</span>
          <span className="muted" style={{ whiteSpace: "nowrap" }}>{showSubject && name(d.subjectId) ? `${name(d.subjectId)} · ` : ""}{ago(d.updatedAt)}</span>
          <RowMenu d={d} />
        </Link>
      ))}
    </div>
  );
}
