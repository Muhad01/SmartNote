"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { docText, putBlob, uid, type Block, type ID, type PageBlock, type Stroke, type Tool } from "@/lib/db";
import { IMPORT_ACCEPT, importPages } from "@/lib/importDoc";
import { detectTrigger } from "@/lib/answer";
import { recognize } from "@/lib/ai";
import { exportMarkdown, exportPDF, exportPNG } from "@/lib/export";
import { getSettings, useSettings } from "@/lib/settings";
import type { DocApi } from "@/lib/useDoc";
import { AnswerView, type AnswerBlock } from "./AnswerView";
import { AudioBlock, ImageBlock, LinkBlock, TableBlock, TextBlock, type Selection } from "./Blocks";
import { InkCanvas, renderPNG, type LassoHit } from "./InkCanvas";
import { Button, LassoPopup } from "./ds";
import { PAGE_TYPES, PromptDialog } from "./dialogs";
import { Icon } from "./icons";
import { SmartTipBar, type TipContext } from "./SmartTipBar";
import { VersionsDialog } from "./VersionsDialog";
import { PageView, type StudyView } from "./PageView";

const COLORS = ["ink", "#2563eb", "#e5484d", "#0f9d76", "#b45309"];
const PEN_TOOLS: [Tool, string, string][] = [
  ["pen", "Pen", "pen"], ["pencil", "Pencil", "pencil"], ["highlighter", "Highlight", "highlight"],
  ["eraser", "Eraser", "eraser"], ["lasso", "Lasso", "lasso"],
];
const SHAPES: [Tool, string][] = [["line", "Line"], ["rect", "Rectangle"], ["ellipse", "Ellipse"]];

export const ASK_ACTIONS = ["Shorter", "Simpler", "Follow-up", "Regenerate", "Edit", "Convert to note text", "Delete"];
export const SOLVE_ACTIONS = ["Solve another way", "Explain a step", "Regenerate", "Edit", "Convert to note text", "Delete"];

export interface EditorHooks {
  /** Extra lasso / answer actions added by later features (Practice, Read aloud...). */
  lassoActions?: string[];
  answerActions?: (b: AnswerBlock) => string[];
  onAction?: (action: string, ctx: { question: string; block?: AnswerBlock; afterId?: ID; image?: string }) => boolean;
  tip?: TipContext;
  toolbarExtra?: ReactNode;
}

function lastLine(text: string) {
  return text.split("\n").map((l) => l.trim()).filter(Boolean).pop() ?? "";
}

export function NoteEditor({ api, hooks = {} }: { api: DocApi; hooks?: EditorHooks }) {
  const { doc, blocks, update, patchBlock, setMeta, ask, run, reshape } = api;
  const settings = useSettings();
  const [tool, setTool] = useState<Tool>("pen");
  const [color, setColor] = useState(() => getSettings().penColor);
  const [width, setWidth] = useState(() => getSettings().penWidth);
  const [focusId, setFocusId] = useState<ID | null>(null);
  const [sel, setSel] = useState<(Selection & { blockId: ID }) | null>(null);
  const [lasso, setLasso] = useState<(LassoHit & { blockId: ID }) | null>(null);
  const [dialog, setDialog] = useState<null | { kind: "followup" | "step" | "link"; b?: AnswerBlock }>(null);
  const [menu, setMenu] = useState<null | "insert" | "export" | "page" | "shapes" | "layout">(null);
  const [view, setView] = useState<StudyView>("study");
  const [stickyMode, setStickyMode] = useState(false);
  const fileDoc = useRef<HTMLInputElement>(null);
  const [versions, setVersions] = useState(false);
  const [busy, setBusy] = useState("");
  const timers = useRef(new Map<ID, ReturnType<typeof setTimeout>>());
  const paper = useRef<HTMLElement>(null);
  const fileImg = useRef<HTMLInputElement>(null);
  const fileAudio = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState(false);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  if (!doc) return null;
  const hasPages = blocks.some((b) => b.type === "page");

  const answersFor = (bid: ID) => api.getBlocks().filter((b): b is AnswerBlock => b.type === "answer" && b.forBlock === bid);

  const trigger = (bid: ID, manual = false) => {
    const b = api.getBlocks().find((x) => x.id === bid);
    if (!b || (b.type !== "text" && b.type !== "ink")) return;
    const text = b.type === "text" ? b.text : b.text ?? "";
    const line = lastLine(text);
    const t = detectTrigger(line) ?? (manual && line ? { kind: "ask" as const, question: line } : null);
    if (!t) return;
    if (answersFor(bid).some((a) => a.question === t.question)) return;
    if (hooks.onAction?.(t.kind === "practice" ? "Practice" : t.kind === "solve" ? "Solve:auto" : "Ask:auto", { question: t.question, afterId: bid })) return;
    if (t.kind === "practice") return;
    ask({ kind: t.kind, question: t.question, afterId: bid, forBlock: bid });
  };

  const scheduleTrigger = (bid: ID, ms = 1500) => {
    clearTimeout(timers.current.get(bid));
    if (!getSettings().autoTrigger) return;
    timers.current.set(bid, setTimeout(() => trigger(bid), ms));
  };

  // Handwriting is read in the background (for search, "Did you mean…", and ? / = triggers).
  const scheduleRecognize = (bid: ID, strokes: Stroke[]) => {
    const key = "r" + bid;
    clearTimeout(timers.current.get(key));
    if (!getSettings().apiKey || !strokes.length) return;
    timers.current.set(key, setTimeout(async () => {
      try {
        const text = await recognize(renderPNG(strokes)!);
        patchBlock(bid, { text } as Partial<Block>);
        const t = detectTrigger(lastLine(text));
        if (t && getSettings().autoTrigger) setTimeout(() => trigger(bid), 0);
      } catch {}
    }, 2500) as unknown as ReturnType<typeof setTimeout>);
  };

  const insertAfter = (afterId: ID | null, nb: Block) => {
    update((bs) => {
      if (!afterId) return [...bs, nb];
      let i = bs.findIndex((x) => x.id === afterId);
      while (i + 1 < bs.length && bs[i + 1].type === "answer" && (bs[i + 1] as AnswerBlock).forBlock === afterId) i++;
      return [...bs.slice(0, i + 1), nb, ...bs.slice(i + 1)];
    });
  };
  const remove = (bid: ID) => update((bs) => bs.filter((b) => b.id !== bid));
  const append = (nb: Block) => { insertAfter(null, nb); return nb.id; };

  const pickTool = (t: Tool) => {
    setTool(t);
    setMenu(null);
    if (!hasPages && blocks[blocks.length - 1]?.type !== "ink" && t !== "eraser" && t !== "lasso") append({ id: uid(), type: "ink", strokes: [], height: 220 });
  };

  const textTool = () => {
    const last = blocks[blocks.length - 1];
    if (last?.type === "text" && !last.text) setFocusId(last.id);
    else setFocusId(append({ id: uid(), type: "text", text: "" }));
  };

  const answerAction = async (b: AnswerBlock, a: string) => {
    if (hooks.onAction?.(a, { question: b.question, block: b, afterId: b.id })) return;
    switch (a) {
      case "Collapse": return patchBlock(b.id, { collapsed: !b.collapsed }, true);
      case "Shorter": return reshape(b, "make it much shorter");
      case "Simpler": return reshape(b, "use simple words a beginner understands");
      case "Regenerate": return run(b.id, { kind: b.kind, question: b.question, detail: b.detail, method: b.method });
      case "Follow-up": return setDialog({ kind: "followup", b });
      case "Explain a step": return setDialog({ kind: "step", b });
      case "Delete": return remove(b.id);
      case "Convert to note text":
        return update((bs) => bs.map((x) => (x.id === b.id ? { id: b.id, type: "text", text: b.content } : x)));
      case "Solve another way":
        return ask({ kind: "solve", question: b.question, afterId: b.forBlock ?? b.id, forBlock: b.forBlock, method: "another way",
          extra: `Use a different method from this earlier solution:\n${b.content.slice(0, 3000)}` });
    }
  };

  const selectionAction = async (a: string, question: string, afterId: ID, image?: string) => {
    setSel(null); setLasso(null);
    if (a === "Copy") { await navigator.clipboard.writeText(question); return; }
    let q = question;
    if (image && !q) {
      setBusy("Reading handwriting…");
      try { q = await recognize(image); } catch (e) { setBusy(""); alert((e as Error).message); return; }
      setBusy("");
    }
    if (hooks.onAction?.(a, { question: q, afterId, image })) return;
    const kind = a === "Solve" ? "solve" : a === "Explain" ? "explain" : "ask";
    ask({ kind, question: q, afterId, forBlock: afterId });
  };

  const tip: TipContext = hooks.tip ?? (hasPages ? "pdf" : 
    blocks.every((b) => (b.type === "text" && !b.text.trim()) || (b.type === "ink" && !b.strokes.length)) ? "empty"
      : blocks.some((b) => b.type === "answer" && b.kind === "solve") ? "solve"
        : blocks.some((b) => (b.type === "text" && /[=+\-×÷^]|\d\s*[a-z]|\$/.test(b.text)) || (b.type === "ink" && /[=$]/.test(b.text ?? ""))) ? "math"
          : "default");

  const insertFiles = async (files: FileList | null, kind: "image" | "audio") => {
    if (!files) return;
    for (const f of Array.from(files)) {
      const blobId = await putBlob(f);
      append(kind === "image" ? { id: uid(), type: "image", blobId, caption: f.name } : { id: uid(), type: "audio", blobId, name: f.name });
    }
    setMenu(null);
  };

  const toggleRecord = async () => {
    if (recording) { recorder.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const parts: Blob[] = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(parts, { type: rec.mimeType });
        append({ id: uid(), type: "audio", blobId: await putBlob(blob), name: `Recording ${new Date().toLocaleString()}` });
      };
      rec.start();
      recorder.current = rec;
      setRecording(true);
      setMenu(null);
    } catch { alert("Microphone not available."); }
  };

  const importDoc = async (files: FileList | null) => {
    setMenu(null);
    for (const f of Array.from(files ?? [])) {
      try {
        const pages = await importPages(f, doc.subjectId, setBusy);
        update((bs) => {
          // An empty note becomes the document; otherwise the pages are added at the end.
          const empty = bs.every((b) => (b.type === "text" && !b.text.trim()) || (b.type === "ink" && !b.strokes.length));
          return empty ? pages : [...bs, ...pages];
        });
        if (doc.title === "Untitled note") setMeta({ title: f.name.replace(/\.[^.]+$/, "") });
      } catch (e) { alert((e as Error).message); }
    }
    setBusy("");
  };

  const layout = (right: number, bottom: number) => {
    setMenu(null);
    update((bs) => bs.map((b) => (b.type === "page" ? { ...b, right: right < 0 ? Math.round(b.w * 0.8) : right, bottom } : b)));
  };

  const answerActions = (b: AnswerBlock) => hooks.answerActions?.(b) ?? (b.kind === "solve" ? SOLVE_ACTIONS : ASK_ACTIONS);
  const lassoActions = hooks.lassoActions ?? ["Ask", "Solve", "Explain", "Copy"];

  return (
    <>
      <SmartTipBar ctx={tip} />
      <div className="toolbar" role="toolbar" aria-label="Pen tools">
        {PEN_TOOLS.map(([t, l, ic]) => (
          <button key={t} className={`tool${tool === t ? " on" : ""}`} aria-pressed={tool === t} onClick={() => pickTool(t)}><Icon name={ic} size={16} />{l}</button>
        ))}
        <span style={{ position: "relative" }}>
          <button className={`tool${SHAPES.some(([s]) => s === tool) ? " on" : ""}`} aria-expanded={menu === "shapes"} onClick={() => setMenu(menu === "shapes" ? null : "shapes")}><Icon name="shapes" size={16} />Shapes</button>
          {menu === "shapes" && <Menu>{SHAPES.map(([s, l]) => <button key={s} className="mat" onClick={() => pickTool(s)}>{l}</button>)}</Menu>}
        </span>
        <button className="tool" onClick={textTool}><Icon name="text" size={16} />Text</button>
        <span className="tool-sep" />
        <span role="radiogroup" aria-label="Ink colour" style={{ display: "flex", gap: 6 }}>
          {COLORS.map((c) => (
            <button key={c} role="radio" aria-checked={color === c} aria-label={c === "ink" ? "Default ink" : c} className={`swatch${color === c ? " on" : ""}`}
              style={{ background: c === "ink" ? "var(--ink)" : c }} onClick={() => setColor(c)} />
          ))}
        </span>
        <label className="tool" style={{ gap: 4 }}><span className="sr-only">Thickness</span>
          <input type="range" min={1} max={8} step={0.5} value={width} onChange={(e) => setWidth(Number(e.target.value))} style={{ width: 70 }} aria-label="Thickness" />
        </label>
        <span className="tool-sep" />
        <button className="icon-btn" aria-label="Undo" disabled={!api.canUndo} onClick={api.undo}><Icon name="undo" /></button>
        <button className="icon-btn" aria-label="Redo" disabled={!api.canRedo} onClick={api.redo}><Icon name="redo" /></button>
        <span style={{ position: "relative" }}>
          <button className="tool" aria-expanded={menu === "insert"} onClick={() => setMenu(menu === "insert" ? null : "insert")}><Icon name="plus" size={16} />Insert</button>
          {menu === "insert" && (
            <Menu>
              <button className="mat" onClick={() => fileImg.current?.click()}><Icon name="image" />Image</button>
              <button className="mat" onClick={() => fileDoc.current?.click()}><Icon name="file" />PDF, slides or document</button>
              <button className="mat" onClick={() => { append({ id: uid(), type: "table", rows: [["", "", ""], ["", "", ""], ["", "", ""]] }); setMenu(null); }}><Icon name="table" />Table</button>
              <button className="mat" onClick={() => { setDialog({ kind: "link" }); setMenu(null); }}><Icon name="link" />Link</button>
              <button className="mat" onClick={() => fileAudio.current?.click()}><Icon name="audio" />Audio file</button>
              <button className="mat" onClick={toggleRecord}><Icon name="mic" />Record audio</button>
              <button className="mat" onClick={() => { append({ id: uid(), type: "ink", strokes: [], height: 220 }); setMenu(null); }}><Icon name="pen" />Handwriting area</button>
            </Menu>
          )}
        </span>
        {recording && <Button onClick={toggleRecord}>■ Stop recording</Button>}
        <span style={{ position: "relative" }}>
          <button className="tool" aria-expanded={menu === "page"} onClick={() => setMenu(menu === "page" ? null : "page")}><Icon name="layers" size={16} />Page</button>
          {menu === "page" && <Menu>{PAGE_TYPES.map(([k, l]) => (
            <button key={k} className={`mat${doc.pageType === k ? " on" : ""}`} onClick={() => { setMeta({ pageType: k }); setMenu(null); }}>{l}</button>
          ))}</Menu>}
        </span>
        <span style={{ position: "relative" }}>
          <button className="tool" aria-expanded={menu === "export"} onClick={() => setMenu(menu === "export" ? null : "export")}><Icon name="download" size={16} />Export</button>
          {menu === "export" && (
            <Menu>
              <button className="mat" onClick={() => { setMenu(null); setTimeout(exportPDF, 50); }}>PDF</button>
              <button className="mat" onClick={() => { setMenu(null); if (paper.current) void exportPNG(paper.current, { ...doc, blocks }); }}>Image (PNG)</button>
              <button className="mat" onClick={() => { setMenu(null); void exportMarkdown({ ...doc, blocks }); }}>Markdown</button>
            </Menu>
          )}
        </span>
        <button className="tool" onClick={() => setVersions(true)}><Icon name="history" size={16} />History</button>
        {hasPages && <>
          <span className="tool-sep" />
          <label className="tool"><span className="muted">View</span>
            <select className="detail-pick" value={view} onChange={(e) => setView(e.target.value as StudyView)} aria-label="Study view">
              <option value="study">Study view</option><option value="original">Original</option><option value="notes">Notes only</option>
            </select>
          </label>
          <span style={{ position: "relative" }}>
            <button className="tool" aria-expanded={menu === "layout"} onClick={() => setMenu(menu === "layout" ? null : "layout")}>Layout</button>
            {menu === "layout" && <Menu>
              <button className="mat" onClick={() => layout(0, 420)}>Slide + notes below</button>
              <button className="mat" onClick={() => layout(-1, 0)}>Slide + notes on the right</button>
              <button className="mat" onClick={() => layout(900, 900)}>Infinite canvas</button>
              <button className="mat" onClick={() => layout(0, 0)}>No extra space</button>
            </Menu>}
          </span>
          <button className={`tool${stickyMode ? " on" : ""}`} aria-pressed={stickyMode} onClick={() => setStickyMode(!stickyMode)}><Icon name="sticky" size={16} />Sticky</button>
          <button className="tool" onClick={() => ask({ kind: "summary", question: "Summary of this document and my notes",
            extra: `Summarize the document and the student's notes below. Use headings per section and bullets.

${docText({ blocks: api.getBlocks() }).slice(0, 50000)}` })}>Summarize</button>
        </>}
        <div style={{ flex: 1 }} />
        {busy && <span className="ain-thinking" role="status">{busy}</span>}
        {hooks.toolbarExtra}
      </div>
      <input ref={fileImg} type="file" accept="image/*" multiple hidden onChange={(e) => { void insertFiles(e.target.files, "image"); e.target.value = ""; }} />
      <input ref={fileDoc} type="file" accept={IMPORT_ACCEPT} multiple hidden onChange={(e) => { void importDoc(e.target.files); e.target.value = ""; }} />
      <input ref={fileAudio} type="file" accept="audio/*" hidden onChange={(e) => { void insertFiles(e.target.files, "audio"); e.target.value = ""; }} />

      <div className="note-scroll" onClick={() => setMenu(null)}>
        <article ref={paper} className={`note-paper ${doc.pageType}`}>
          <input className="note-title" value={doc.title} aria-label="Note title" onChange={(e) => setMeta({ title: e.target.value })} />
          {blocks.filter((b) => view !== "original" || b.type === "page").map((b) => (
            <div key={b.id} className="block">
              {b.type === "page" && (
                <>
                  <PageView b={b} view={view} tool={tool} color={color} width={width} stickyMode={stickyMode}
                    onPatch={(p, record) => patchBlock(b.id, p as Partial<Block>, record)}
                    onLasso={(hit) => setLasso(hit ? { ...hit, blockId: b.id } : null)}
                    onStickyPlaced={() => setStickyMode(false)}
                    onAddPageAfter={() => insertAfter(b.id, { id: uid(), type: "ink", strokes: [], height: (b as PageBlock).h })} />
                  {lasso?.blockId === b.id && (
                    <div className="lasso-float no-print" style={{ left: lasso.x, top: lasso.y }}>
                      <LassoPopup actions={lassoActions} onAction={(a) => selectionAction(a, "", b.id, lasso.image)} />
                    </div>
                  )}
                </>
              )}
              {b.type === "text" && (
                <TextBlock b={b} focus={focusId === b.id}
                  onFocus={() => setFocusId(b.id)}
                  onChange={(text) => { patchBlock(b.id, { text }, true); scheduleTrigger(b.id); }}
                  onEnter={(rest) => {
                    clearTimeout(timers.current.get(b.id));
                    trigger(b.id);
                    const nb: Block = { id: uid(), type: "text", text: rest };
                    insertAfter(b.id, nb);
                    setFocusId(nb.id);
                  }}
                  onRemove={() => {
                    const i = blocks.findIndex((x) => x.id === b.id);
                    const prev = blocks.slice(0, i).reverse().find((x) => x.type === "text");
                    if (blocks.filter((x) => x.type === "text").length > 1) { remove(b.id); if (prev) setFocusId(prev.id); }
                  }}
                  onSelect={(s) => setSel(s ? { ...s, blockId: b.id } : null)}
                  onAskNow={() => trigger(b.id, true)}
                />
              )}
              {b.type === "text" && sel?.blockId === b.id && (
                <div className="lasso-float no-print" style={{ left: 0, top: "100%" }}>
                  <LassoPopup actions={lassoActions} onAction={(a) => selectionAction(a, sel.text, b.id)} />
                </div>
              )}
              {b.type === "ink" && (
                <>
                  <InkCanvas strokes={b.strokes} height={b.height} tool={tool} color={color} width={width}
                    onChange={(strokes) => { patchBlock(b.id, { strokes }, true); scheduleRecognize(b.id, strokes); }}
                    onResize={(height) => patchBlock(b.id, { height })}
                    onLasso={(hit) => setLasso(hit ? { ...hit, blockId: b.id } : null)} />
                  {lasso?.blockId === b.id && (
                    <div className="lasso-float no-print" style={{ left: lasso.x, top: lasso.y }}>
                      <LassoPopup actions={lassoActions} onAction={(a) => selectionAction(a, "", b.id, lasso.image)} />
                    </div>
                  )}
                  {b.text && (
                    <div className="muted no-print" style={{ fontSize: 13, display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
                      <span>Read as: <em>{b.text}</em></span>
                      <button className="ain-mini" onClick={() => {
                        const t = prompt("Did you mean…? Fix the recognized text:", b.text);
                        if (t !== null) patchBlock(b.id, { text: t } as Partial<Block>, true);
                      }}>Fix</button>
                    </div>
                  )}
                  {!b.strokes.length && blocks.length > 1 && (
                    <button className="ain-mini no-print" style={{ marginTop: 4 }} onClick={() => remove(b.id)}>Remove empty area</button>
                  )}
                </>
              )}
              {b.type === "answer" && (
                <AnswerView b={b} actions={answerActions(b)} onAction={(a) => answerAction(b, a)}
                  onDetail={(detail) => { patchBlock(b.id, { detail }, true); void run(b.id, { kind: b.kind, question: b.question, detail }); }}
                  onEdit={(content) => patchBlock(b.id, { content }, true)} />
              )}
              {b.type === "image" && <ImageBlock b={b} onRemove={() => remove(b.id)} />}
              {b.type === "audio" && <AudioBlock b={b} onRemove={() => remove(b.id)} />}
              {b.type === "table" && <TableBlock b={b} onChange={(rows) => patchBlock(b.id, { rows }, true)} onRemove={() => remove(b.id)} />}
              {b.type === "link" && <LinkBlock b={b} onRemove={() => remove(b.id)} />}
            </div>
          ))}
          <div className="add-row no-print">
            <button className="ain-mini" onClick={textTool}>+ Text</button>
            <button className="ain-mini" onClick={() => append({ id: uid(), type: "ink", strokes: [], height: 220 })}>+ Handwriting</button>
          </div>
        </article>
      </div>

      {dialog?.kind === "followup" && dialog.b && (
        <PromptDialog title="Follow-up question" label="Ask about this answer" ok="Ask" onClose={() => setDialog(null)}
          onSubmit={(q) => { const b = dialog.b!; ask({ kind: "ask", question: q, afterId: b.forBlock ?? b.id, forBlock: b.forBlock,
            history: [{ role: "user", content: b.question }, { role: "assistant", content: b.content }] }); }} />
      )}
      {dialog?.kind === "step" && dialog.b && (
        <PromptDialog title="Explain a step" label="Which step? (number)" ok="Explain" onClose={() => setDialog(null)}
          onSubmit={(n) => { const b = dialog.b!; ask({ kind: "explain", question: `Explain step ${n} of this solution in more depth: why it is done and how.`,
            afterId: b.forBlock ?? b.id, forBlock: b.forBlock, history: [{ role: "user", content: b.question }, { role: "assistant", content: b.content }] }); }} />
      )}
      {dialog?.kind === "link" && (
        <PromptDialog title="Insert link" label="URL" ok="Insert" onClose={() => setDialog(null)}
          onSubmit={(url) => { const u = /^https?:\/\//.test(url) ? url : `https://${url}`; append({ id: uid(), type: "link", url: u, label: u }); }} />
      )}
      {versions && <VersionsDialog docId={doc.id} onRestore={(bs, title) => { update(() => bs); setMeta({ title }); }} onClose={() => setVersions(false)} />}
    </>
  );
}

function Menu({ children }: { children: ReactNode }) {
  return (
    <span role="menu" className="ain-paper" onClick={(e) => e.stopPropagation()}
      style={{ position: "absolute", left: 0, top: 36, zIndex: 50, padding: 4, display: "flex", flexDirection: "column", minWidth: 180, boxShadow: "var(--shadow-float)" }}>
      {children}
    </span>
  );
}

