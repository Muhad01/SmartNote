"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, uid, type ID } from "@/lib/db";
import { Button } from "./ds";
import { DocList } from "./DocList";
import { NewNoteDialog, PromptDialog } from "./dialogs";

/** Notes of one subject (or loose notes), grouped by notebook, with notebook create / rename / delete. */
export function Notebooks({ subjectId, kinds }: { subjectId: ID | null; kinds?: string[] }) {
  const notebooks = useLiveQuery(() => db.notebooks.filter((n) => n.subjectId === subjectId).toArray(), [subjectId]) ?? [];
  const docs = useLiveQuery(
    () => db.docs.orderBy("updatedAt").reverse().filter((d) => !d.trashed && d.subjectId === subjectId && (!kinds || kinds.includes(d.kind))).toArray(),
    [subjectId, kinds?.join()],
  );
  const [nb, setNb] = useState<ID | "">("");
  const [dialog, setDialog] = useState<"new" | "rename" | "note" | null>(null);
  const current = notebooks.find((n) => n.id === nb);
  const shown = docs?.filter((d) => (nb ? d.notebookId === nb : true));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="btn-row">
        <button className="sugg" aria-pressed={nb === ""} style={nb === "" ? { borderColor: "var(--ai-ink)" } : undefined} onClick={() => setNb("")}>All</button>
        {notebooks.map((n) => (
          <button key={n.id} className="sugg" aria-pressed={nb === n.id} style={nb === n.id ? { borderColor: "var(--ai-ink)" } : undefined} onClick={() => setNb(n.id)}>{n.name}</button>
        ))}
        <button className="sugg muted" onClick={() => setDialog("new")}>+ Notebook</button>
        <div style={{ flex: 1 }} />
        {current && <>
          <Button onClick={() => setDialog("rename")}>Rename notebook</Button>
          <Button onClick={async () => {
            if (!confirm(`Delete notebook “${current.name}”? Its notes stay, outside any notebook.`)) return;
            await db.docs.where("notebookId").equals(current.id).modify({ notebookId: null });
            await db.notebooks.delete(current.id);
            setNb("");
          }}>Delete notebook</Button>
        </>}
        <Button variant="primary" onClick={() => setDialog("note")}>New note</Button>
      </div>
      <DocList docs={shown} showSubject={false} empty="No notes here yet." />
      {dialog === "new" && <PromptDialog title="New notebook" label="Name" ok="Create" onClose={() => setDialog(null)}
        onSubmit={async (name) => { const id = uid(); await db.notebooks.add({ id, name, subjectId, createdAt: Date.now() }); setNb(id); }} />}
      {dialog === "rename" && current && <PromptDialog title="Rename notebook" label="Name" initial={current.name} onClose={() => setDialog(null)}
        onSubmit={(name) => db.notebooks.update(current.id, { name })} />}
      {dialog === "note" && <NewNoteDialog subjectId={subjectId} notebookId={nb || null} onClose={() => setDialog(null)} />}
    </div>
  );
}
