"use client";
import { useEffect, useRef, useState } from "react";
import { db, uid, type PageBlock, type Stroke, type Tool } from "@/lib/db";
import { InkCanvas, type LassoHit } from "./InkCanvas";
import { Markdown } from "./Markdown";

export type StudyView = "study" | "original" | "notes";

function useBlobUrl(id?: string) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!id) return;
    let u: string | undefined;
    db.blobs.get(id).then((x) => { if (x) { u = URL.createObjectURL(x.data); setUrl(u); } });
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [id]);
  return url;
}

const MARGIN_BG: Record<PageBlock["marginStyle"], string> = {
  blank: "none",
  lined: "repeating-linear-gradient(transparent 0 31px, var(--border) 31px 32px)",
  grid: "linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)",
};

/** An imported page or slide with extra writing space around it. */
export function PageView({ b, view, tool, color, width, stickyMode, onPatch, onLasso, onAddPageAfter, onStickyPlaced }: {
  b: PageBlock; view: StudyView; tool: Tool; color: string; width: number; stickyMode: boolean;
  onPatch: (p: Partial<PageBlock>, record?: boolean) => void;
  onLasso: (hit: LassoHit | null) => void;
  onAddPageAfter: () => void;
  onStickyPlaced: () => void;
}) {
  const img = useBlobUrl(b.imageId);
  const box = useRef<HTMLDivElement>(null);
  const totalW = b.w + b.right;
  const totalH = b.h + b.bottom;
  const label = `${b.file.replace(/\.[^.]+$/, "")} · ${/\.pptx?$/i.test(b.file) ? "slide" : "page"} ${b.page}`;

  const drag = (axis: "right" | "bottom") => (e: React.PointerEvent) => {
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY, v: b[axis] };
    const scale = totalW / (box.current?.getBoundingClientRect().width || totalW);
    const move = (ev: PointerEvent) => {
      const d = axis === "right" ? (ev.clientX - start.x) * scale : (ev.clientY - start.y) * scale;
      onPatch({ [axis]: Math.max(0, Math.round(start.v + d)) });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); onPatch({}, true); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  if (view === "notes") {
    const hasNotes = b.strokes.length || b.stickies.length;
    return (
      <div className="ain-paper" style={{ fontSize: 14 }}>
        <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>📄 {label}</div>
        {b.stickies.map((s) => <p key={s.id} style={{ margin: "0 0 4px" }}>🗒 {s.text}</p>)}
        {b.strokes.length > 0 && <p className="muted" style={{ margin: 0 }}>{b.strokes.length} handwritten marks on this page</p>}
        {!hasNotes && <p className="muted" style={{ margin: 0 }}>No notes on this page.</p>}
      </div>
    );
  }

  const original = view === "original";
  const w = original ? b.w : totalW;
  const h = original ? b.h : totalH;

  return (
    <figure style={{ margin: 0 }} aria-label={label}>
      <div ref={box} style={{ position: "relative", width: "100%", aspectRatio: `${w} / ${h}`, background: "var(--paper)", border: "1px solid var(--border)", borderRadius: 8, overflow: "hidden" }}>
        {!original && (b.right > 0 || b.bottom > 0) && (
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: MARGIN_BG[b.marginStyle], backgroundSize: b.marginStyle === "grid" ? "24px 24px" : undefined }} />
        )}
        <div style={{ position: "absolute", left: 0, top: 0, width: `${(b.w / w) * 100}%`, height: `${(b.h / h) * 100}%`, background: "#fff", boxShadow: !original ? "0 0 0 1px var(--border)" : undefined }}>
          {img ? <img src={img} alt={label} style={{ width: "100%", height: "100%", display: "block" }} />
            : <div style={{ padding: 20, color: "#1f2328", fontSize: 13, overflow: "auto", height: "100%" }}><Markdown text={b.text || "(empty page)"} /></div>}
        </div>
        {!original && (
          <InkCanvas overlay strokes={b.strokes} height={totalH} logicalWidth={totalW} tool={tool} color={color} width={width}
            background={img ? { url: img, w: b.w, h: b.h } : undefined}
            onChange={(strokes: Stroke[]) => onPatch({ strokes }, true)} onLasso={onLasso} onResize={() => {}} />
        )}
        {!original && stickyMode && (
          <button aria-label="Place sticky note here" style={{ position: "absolute", inset: 0, background: "transparent", border: 0, cursor: "copy" }}
            onClick={(e) => {
              const r = box.current!.getBoundingClientRect();
              const x = ((e.clientX - r.left) / r.width) * totalW, y = ((e.clientY - r.top) / r.height) * totalH;
              onPatch({ stickies: [...b.stickies, { id: uid(), x, y, text: "" }] }, true);
              onStickyPlaced();
            }} />
        )}
        {!original && b.stickies.map((s) => (
          <div key={s.id} style={{ position: "absolute", left: `${(s.x / totalW) * 100}%`, top: `${(s.y / totalH) * 100}%`, zIndex: 5 }}>
            {s.collapsed ? (
              <button className="ain-mini" style={{ background: "var(--tip)" }} aria-label={`Open sticky: ${s.text}`}
                onClick={() => onPatch({ stickies: b.stickies.map((x) => (x.id === s.id ? { ...x, collapsed: false } : x)) }, true)}>🗒</button>
            ) : (
              <div style={{ background: "var(--tip)", border: "1px solid var(--border)", borderRadius: 8, padding: 6, width: 180, boxShadow: "var(--shadow-float)", display: "flex", flexDirection: "column", gap: 4 }}>
                <textarea autoFocus={!s.text} value={s.text} rows={3} aria-label="Sticky note"
                  style={{ font: "inherit", fontSize: 13, border: 0, background: "transparent", color: "var(--ink)", resize: "none", outline: "none" }}
                  onChange={(e) => onPatch({ stickies: b.stickies.map((x) => (x.id === s.id ? { ...x, text: e.target.value } : x)) })} />
                <span className="btn-row no-print" style={{ gap: 4 }}>
                  <button className="ain-mini" onClick={() => onPatch({ stickies: b.stickies.map((x) => (x.id === s.id ? { ...x, collapsed: true } : x)) }, true)}>Collapse</button>
                  <button className="ain-mini" onClick={() => onPatch({ stickies: b.stickies.filter((x) => x.id !== s.id) }, true)}>Delete</button>
                </span>
              </div>
            )}
          </div>
        ))}
        {!original && <>
          <div role="separator" aria-label="Drag to add space on the right" title="Drag to add space"
            onPointerDown={drag("right")} className="no-print"
            style={{ position: "absolute", top: 0, right: 0, width: 10, height: "100%", cursor: "ew-resize", background: "linear-gradient(90deg, transparent, var(--border))", zIndex: 6 }} />
          <div role="separator" aria-label="Drag to add space below" title="Drag to add space"
            onPointerDown={drag("bottom")} className="no-print"
            style={{ position: "absolute", left: 0, bottom: 0, height: 10, width: "100%", cursor: "ns-resize", background: "linear-gradient(transparent, var(--border))", zIndex: 6 }} />
        </>}
      </div>
      {!original && (
        <figcaption className="btn-row no-print" style={{ marginTop: 6, gap: 6, fontSize: 12 }}>
          <span className="muted" style={{ flex: 1 }}>{label}</span>
          <button className="ain-mini" onClick={onAddPageAfter}>➕ Add page after</button>
          <select className="detail-pick" aria-label="Margin style" value={b.marginStyle} onChange={(e) => onPatch({ marginStyle: e.target.value as PageBlock["marginStyle"] }, true)}>
            <option value="blank">Blank space</option><option value="lined">Lined space</option><option value="grid">Grid space</option>
          </select>
        </figcaption>
      )}
    </figure>
  );
}
