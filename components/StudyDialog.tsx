"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type ID } from "@/lib/db";
import { makeFlashcards, makeNoteTool, makeQuiz, type StudySource, type Tool } from "@/lib/studytools";
import { docHref } from "./DocList";
import { Button, Dialog, Thinking } from "./ds";

export const TOOL_LABEL: Record<Tool, string> = {
  quiz: "Quiz me", flashcards: "Flashcards", sheet: "Formula sheet", important: "Important questions", practiceSet: "Practice set",
};

/** Make a quiz, flashcards, formula sheet, important questions or a practice set from a note, notebook, lecture or subject. */
export function StudyDialog({ tool, subjectId, docId, onClose }: { tool: Tool; subjectId: ID | null; docId?: ID; onClose: () => void }) {
  const router = useRouter();
  const notebooks = useLiveQuery(() => db.notebooks.filter((n) => n.subjectId === subjectId).toArray(), [subjectId]) ?? [];
  const mats = useLiveQuery(() => (subjectId ? db.materials.where("subjectId").equals(subjectId).filter((m) => m.status === "ready").toArray() : []), [subjectId]) ?? [];
  const [src, setSrc] = useState(docId ? `note:${docId}` : subjectId ? `subject:${subjectId}` : "");
  const [count, setCount] = useState(5);
  const [type, setType] = useState<"mcq" | "written" | "mixed">("mcq");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const go = async () => {
    const [k, id] = src.split(":");
    const source: StudySource = k === "note" ? { kind: "note", docId: id } : k === "notebook" ? { kind: "notebook", notebookId: id }
      : k === "lecture" ? { kind: "lecture", subjectId: subjectId!, materialId: id } : { kind: "subject", subjectId: id };
    setBusy(true); setErr("");
    try {
      const d = tool === "quiz" ? await makeQuiz(source, { count, type }) : tool === "flashcards" ? await makeFlashcards(source, count * 3) : await makeNoteTool(tool, source);
      router.push(docHref(d));
      onClose();
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  return (
    <Dialog title={TOOL_LABEL[tool]} onClose={busy ? () => {} : onClose}>
      <label className="field">From
        <select value={src} onChange={(e) => setSrc(e.target.value)}>
          {docId && <option value={`note:${docId}`}>This note</option>}
          {notebooks.map((n) => <option key={n.id} value={`notebook:${n.id}`}>Notebook: {n.name}</option>)}
          {mats.map((m) => <option key={m.id} value={`lecture:${m.id}`}>Lecture: {m.name}</option>)}
          {subjectId && <option value={`subject:${subjectId}`}>Whole subject</option>}
        </select>
      </label>
      {tool === "quiz" && <>
        <label className="field">Questions<input type="number" min={3} max={20} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
        <label className="field">Kind
          <select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="mcq">Multiple choice</option><option value="written">Written answers</option><option value="mixed">Mixed</option>
          </select>
        </label>
      </>}
      {busy && <Thinking label="Making it" />}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
      <div className="btn-row" style={{ justifyContent: "flex-end" }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="primary" disabled={busy || !src} onClick={go}>Make</Button>
      </div>
    </Dialog>
  );
}
