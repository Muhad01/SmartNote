"use client";
import { useEffect, useRef, useState } from "react";
import type { Block } from "@/lib/db";
import { db } from "@/lib/db";
import { Markdown } from "./Markdown";

type Of<T extends Block["type"]> = Extract<Block, { type: T }>;

export interface Selection { text: string; x: number; y: number }

/** A typed paragraph. Enter = new paragraph, Shift+Enter = new line, Ctrl+Enter = ask now. */
export function TextBlock({ b, focus, onChange, onEnter, onRemove, onSelect, onAskNow, onFocus }: {
  b: Of<"text">; focus: boolean;
  onChange: (text: string) => void; onEnter: (rest: string) => void; onRemove: () => void;
  onSelect: (s: Selection | null) => void; onAskNow: () => void; onFocus: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false);
  const preview = !editing && !focus && b.text.includes("$");

  useEffect(() => {
    const t = ref.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = t.scrollHeight + "px";
  });
  useEffect(() => { if (focus) ref.current?.focus(); }, [focus]);

  if (preview) {
    return (
      <div className={`block-text${b.hand ? " hand" : ""}`} role="button" tabIndex={0} aria-label="Edit paragraph"
        onClick={() => setEditing(true)} onKeyDown={(e) => { if (e.key === "Enter") setEditing(true); }} style={{ cursor: "text" }}>
        <Markdown text={b.text} />
      </div>
    );
  }
  return (
    <textarea
      ref={ref}
      className={`block-text${b.hand ? " hand" : ""}`}
      rows={1}
      value={b.text}
      autoFocus={editing}
      placeholder={focus ? "Write here. End a question with ? for an answer." : undefined}
      aria-label="Note text"
      onFocus={onFocus}
      onBlur={() => { setEditing(false); setTimeout(() => onSelect(null), 200); }}
      onChange={(e) => onChange(e.target.value)}
      onSelect={(e) => {
        const t = e.currentTarget;
        const sel = t.value.slice(t.selectionStart, t.selectionEnd).trim();
        if (!sel) return onSelect(null);
        const r = t.getBoundingClientRect();
        onSelect({ text: sel, x: 0, y: t.offsetTop + r.height + 4 });
      }}
      onKeyDown={(e) => {
        const t = e.currentTarget;
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onAskNow(); return; }
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          const rest = t.value.slice(t.selectionEnd);
          onChange(t.value.slice(0, t.selectionStart));
          onEnter(rest);
        }
        if (e.key === "Backspace" && !t.value) { e.preventDefault(); onRemove(); }
      }}
    />
  );
}

export function ImageBlock({ b, onRemove }: { b: Of<"image">; onRemove: () => void }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    db.blobs.get(b.blobId).then((x) => { if (x) { u = URL.createObjectURL(x.data); setUrl(u); } });
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [b.blobId]);
  return (
    <figure style={{ margin: 0 }}>
      {url && <img src={url} alt={b.caption ?? "Inserted image"} className="note-img" />}
      <button className="ain-mini no-print" onClick={onRemove} style={{ marginTop: 4 }}>Remove image</button>
    </figure>
  );
}

export function AudioBlock({ b, onRemove }: { b: Of<"audio">; onRemove: () => void }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let u: string | undefined;
    db.blobs.get(b.blobId).then((x) => { if (x) { u = URL.createObjectURL(x.data); setUrl(u); } });
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [b.blobId]);
  return (
    <div className="btn-row">
      {url && <audio controls src={url} aria-label={b.name} />}
      <span className="muted" style={{ fontSize: 13 }}>{b.name}</span>
      <button className="ain-mini no-print" onClick={onRemove}>Remove</button>
    </div>
  );
}

export function TableBlock({ b, onChange, onRemove }: { b: Of<"table">; onChange: (rows: string[][]) => void; onRemove: () => void }) {
  const set = (r: number, c: number, v: string) => onChange(b.rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)));
  return (
    <div>
      <table className="note-table">
        <tbody>
          {b.rows.map((row, r) => (
            <tr key={r}>{row.map((cell, c) => (
              <td key={c}><input className="block-text" style={{ fontSize: 14, fontWeight: r === 0 ? 600 : 400 }} value={cell}
                aria-label={`Row ${r + 1} column ${c + 1}`} onChange={(e) => set(r, c, e.target.value)} /></td>
            ))}</tr>
          ))}
        </tbody>
      </table>
      <div className="btn-row no-print" style={{ marginTop: 4 }}>
        <button className="ain-mini" onClick={() => onChange([...b.rows, b.rows[0].map(() => "")])}>+ Row</button>
        <button className="ain-mini" onClick={() => onChange(b.rows.map((r) => [...r, ""]))}>+ Column</button>
        {b.rows.length > 1 && <button className="ain-mini" onClick={() => onChange(b.rows.slice(0, -1))}>− Row</button>}
        {b.rows[0].length > 1 && <button className="ain-mini" onClick={() => onChange(b.rows.map((r) => r.slice(0, -1)))}>− Column</button>}
        <button className="ain-mini" onClick={onRemove}>Remove table</button>
      </div>
    </div>
  );
}

export function LinkBlock({ b, onRemove }: { b: Of<"link">; onRemove: () => void }) {
  return (
    <div className="btn-row">
      <a href={b.url} target="_blank" rel="noopener noreferrer">{b.label || b.url}</a>
      <button className="ain-mini no-print" onClick={onRemove}>Remove</button>
    </div>
  );
}
