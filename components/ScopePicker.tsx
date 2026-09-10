"use client";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type ID } from "@/lib/db";
import { Button, Dialog } from "./ds";

/** Whole subject · One lecture · Selected files. value null = whole subject. */
export function ScopePicker({ subjectId, value, onChange }: { subjectId: ID; value: ID[] | null | undefined; onChange: (v: ID[] | null) => void }) {
  const mats = useLiveQuery(() => db.materials.where("subjectId").equals(subjectId).toArray(), [subjectId]) ?? [];
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"all" | "one" | "some">("all");
  const [pick, setPick] = useState<ID[]>([]);
  const cur = value ?? null;
  const label = !cur ? "Whole subject" : cur.length === 1 ? mats.find((m) => m.id === cur[0])?.name.replace(/\.[^.]+$/, "") ?? "One lecture" : `${cur.length} files`;

  return (
    <>
      <button className="tool" onClick={() => { setMode(!cur ? "all" : cur.length === 1 ? "one" : "some"); setPick(cur ?? []); setOpen(true); }}>
        <span className="muted">Scope:</span> <strong>{label}</strong>
      </button>
      {open && (
        <Dialog title="What should the AI use?" onClose={() => setOpen(false)}>
          <div role="radiogroup" style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 14 }}>
            <label><input type="radio" checked={mode === "all"} onChange={() => setMode("all")} /> Whole subject</label>
            <label><input type="radio" checked={mode === "one"} onChange={() => { setMode("one"); setPick(pick.slice(0, 1)); }} /> One lecture</label>
            {mode === "one" && (
              <select className="input" value={pick[0] ?? ""} onChange={(e) => setPick([e.target.value])} aria-label="Lecture">
                <option value="" disabled>Choose a lecture…</option>
                {mats.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            )}
            <label><input type="radio" checked={mode === "some"} onChange={() => setMode("some")} /> Selected files</label>
            {mode === "some" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 4, paddingLeft: 20 }}>
                {mats.map((m) => (
                  <label key={m.id}><input type="checkbox" checked={pick.includes(m.id)}
                    onChange={(e) => setPick(e.target.checked ? [...pick, m.id] : pick.filter((x) => x !== m.id))} /> {m.name}</label>
                ))}
                {!mats.length && <span className="muted">No materials yet.</span>}
              </div>
            )}
          </div>
          <div className="btn-row" style={{ justifyContent: "flex-end" }}>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={mode !== "all" && !pick.length} onClick={() => { onChange(mode === "all" ? null : pick); setOpen(false); }}>Apply</Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
