"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { createDoc, createSubject, db, type ID, type PageType } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { Button, Dialog } from "./ds";

export function PromptDialog({ title, label, initial = "", ok = "Save", onSubmit, onClose }: {
  title: string; label: string; initial?: string; ok?: string; onSubmit: (v: string) => unknown; onClose: () => void;
}) {
  const [v, setV] = useState(initial);
  return (
    <Dialog title={title} onClose={onClose}>
      <form style={{ display: "contents" }} onSubmit={async (e) => { e.preventDefault(); if (v.trim()) { await onSubmit(v.trim()); onClose(); } }}>
        <label className="field">{label}<input autoFocus value={v} onChange={(e) => setV(e.target.value)} /></label>
        <div className="btn-row" style={{ justifyContent: "flex-end" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit">{ok}</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function NewSubjectDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  return (
    <PromptDialog title="New subject" label="Subject name, e.g. Software Engineering" ok="Create"
      onSubmit={async (name) => { const s = await createSubject(name); router.push(`/subject?id=${s.id}`); }} onClose={onClose} />
  );
}

export const PAGE_TYPES: [PageType, string][] = [["blank", "Blank"], ["lined", "Lined"], ["grid", "Grid"], ["dotted", "Dotted"], ["infinite", "Infinite canvas"]];

export function NewNoteDialog({ subjectId = null, notebookId = null, onClose }: { subjectId?: ID | null; notebookId?: ID | null; onClose: () => void }) {
  const router = useRouter();
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? [];
  const [subject, setSubject] = useState<string>(subjectId ?? "");
  const notebooks = useLiveQuery(() => db.notebooks.filter((n) => n.subjectId === (subject || null)).toArray(), [subject]) ?? [];
  const [notebook, setNotebook] = useState<string>(notebookId ?? "");
  const [pageType, setPageType] = useState<PageType>(getSettings().pageType);
  const [title, setTitle] = useState("");
  return (
    <Dialog title="New note" onClose={onClose}>
      <form style={{ display: "contents" }} onSubmit={async (e) => {
        e.preventDefault();
        const d = await createDoc({ title: title.trim() || "Untitled note", subjectId: subject || null, notebookId: notebook || null, pageType });
        router.push(`/note?id=${d.id}`);
      }}>
        <label className="field">Title<input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Untitled note" /></label>
        <label className="field">Subject
          <select value={subject} onChange={(e) => { setSubject(e.target.value); setNotebook(""); }}>
            <option value="">None (loose note)</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        {notebooks.length > 0 && (
          <label className="field">Notebook
            <select value={notebook} onChange={(e) => setNotebook(e.target.value)}>
              <option value="">None</option>
              {notebooks.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
            </select>
          </label>
        )}
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ marginBottom: 6 }}>Page type</legend>
          <div className="btn-row">
            {PAGE_TYPES.map(([k, l]) => (
              <button key={k} type="button" className={`ain-chip${pageType === k ? " is-on" : ""}`} aria-pressed={pageType === k}
                style={pageType === k ? { borderColor: "var(--ai-ink)", background: "var(--ai-bg)" } : undefined} onClick={() => setPageType(k)}>{l}</button>
            ))}
          </div>
        </fieldset>
        <div className="btn-row" style={{ justifyContent: "flex-end" }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit">Create</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function MoveDialog({ docId, onClose }: { docId: ID; onClose: () => void }) {
  const doc = useLiveQuery(() => db.docs.get(docId), [docId]);
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? [];
  const notebooks = useLiveQuery(() => db.notebooks.toArray(), []) ?? [];
  const [target, setTarget] = useState<string | null>(null);
  if (!doc) return null;
  const cur = target ?? `${doc.subjectId ?? ""}|${doc.notebookId ?? ""}`;
  const options: [string, string][] = [["|", "Loose notes"]];
  for (const n of notebooks.filter((n) => !n.subjectId)) options.push([`|${n.id}`, `Loose notes › ${n.name}`]);
  for (const s of subjects) {
    options.push([`${s.id}|`, s.name]);
    for (const n of notebooks.filter((n) => n.subjectId === s.id)) options.push([`${s.id}|${n.id}`, `${s.name} › ${n.name}`]);
  }
  return (
    <Dialog title={`Move “${doc.title}”`} onClose={onClose}>
      <label className="field">Move to
        <select value={cur} onChange={(e) => setTarget(e.target.value)}>
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <div className="btn-row" style={{ justifyContent: "flex-end" }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={async () => {
          const [s, n] = cur.split("|");
          await db.docs.update(docId, { subjectId: s || null, notebookId: n || null, updatedAt: Date.now() });
          onClose();
        }}>Move</Button>
      </div>
    </Dialog>
  );
}
