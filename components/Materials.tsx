"use client";
import { useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, type ID, type Material } from "@/lib/db";
import { addMaterial, openSource, pageWord, removeMaterial, retryMaterial } from "@/lib/rag";
import { getSettings } from "@/lib/settings";
import { Button } from "./ds";
import { Icon } from "./icons";

export const MATERIAL_ACCEPT = ".pdf,.ppt,.pptx,.doc,.docx,.txt,.md,image/*";

export function useMaterials(subjectId: ID | null | undefined) {
  return useLiveQuery(() => (subjectId ? db.materials.where("subjectId").equals(subjectId).sortBy("createdAt") : []), [subjectId]) ?? [];
}

export function UploadButton({ subjectId, label = "Add materials", variant }: { subjectId: ID; label?: string; variant?: "primary" }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant={variant} onClick={() => {
        if (!getSettings().apiKey) { alert("Add your Mistral API key in Settings first: the AI reads your materials with it."); return; }
        input.current?.click();
      }}>{label}</Button>
      <input ref={input} type="file" multiple accept={MATERIAL_ACCEPT} hidden onChange={async (e) => {
        for (const f of Array.from(e.target.files ?? [])) await addMaterial(subjectId, f);
        e.target.value = "";
      }} />
    </>
  );
}

function Status({ m }: { m: Material }) {
  if (m.status === "ready") return null;
  if (m.status === "error") return (
    <div style={{ margin: "0 12px 6px", fontSize: 12 }} className="error">
      Could not read: {m.error} <button className="ain-mini" onClick={() => retryMaterial(m)}>Retry</button>
    </div>
  );
  const word = pageWord(m) === "slide" ? "slides" : "pages";
  return (
    <div className="muted" style={{ margin: "0 12px 6px", display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }} role="status">
      {m.total ? `Reading ${m.name.replace(/\.[^.]+$/, "")}… ${m.done}/${m.total} ${word}` : `Reading ${m.name.replace(/\.[^.]+$/, "")}…`}
      <div className="progress"><div style={{ width: `${m.total ? (m.done / m.total) * 100 : 8}%` }} /></div>
    </div>
  );
}

/** Lectures & Materials list for a subject: open, remove, reading progress. */
export function MaterialsList({ subjectId, active, onPick, removable }: { subjectId: ID; active?: ID[] | null; onPick?: (id: ID) => void; removable?: boolean }) {
  const mats = useMaterials(subjectId);
  if (!mats.length) return <div className="empty">No materials yet. Upload slides, PDFs, Word files or photos of the board.</div>;
  return (
    <>
      {mats.map((m) => (
        <div key={m.id}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <button className={`mat${active?.includes(m.id) ? " on" : ""}`} onClick={() => (onPick ? onPick(m.id) : openSource({ materialId: m.id, page: 1 }))} title={m.name}>
              <Icon name={m.mime.startsWith("image/") ? "image" : "file"} />
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name.replace(/\.[^.]+$/, "")}</span>
            </button>
            {removable && <button className="icon-btn" aria-label={`Remove ${m.name}`} onClick={() => { if (confirm(`Remove ${m.name} from this subject?`)) void removeMaterial(m.id); }}><Icon name="trash" size={16} /></button>}
          </div>
          <Status m={m} />
        </div>
      ))}
    </>
  );
}
