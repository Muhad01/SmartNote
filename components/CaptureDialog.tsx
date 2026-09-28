"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { blobToDataURL, recognize } from "@/lib/ai";
import { createDoc, db, putBlob, uid, type Block } from "@/lib/db";
import { startPractice } from "@/lib/practice";
import { addMaterial } from "@/lib/rag";
import { Button, Dialog, Thinking } from "./ds";
import { Icon } from "./icons";
import { takeSharedFile } from "./ServiceWorker";

export type CaptureAction = "Ask" | "Solve" | "Practice" | "Add to notes";
export interface Captured { blob: Blob; dataUrl: string; text: string }

/** Grab one frame of a screen, window or tab the user picks (web stand-in for the desktop screen-capture shortcut). */
async function captureScreen(): Promise<Blob> {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
  try {
    const video = document.createElement("video");
    video.srcObject = stream; video.muted = true;
    await video.play();
    await new Promise((r) => setTimeout(r, 300));
    const c = document.createElement("canvas");
    c.width = video.videoWidth; c.height = video.videoHeight;
    c.getContext("2d")!.drawImage(video, 0, 0);
    return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!), "image/png"));
  } finally { stream.getTracks().forEach((t) => t.stop()); }
}

async function crop(blob: Blob, r: { x: number; y: number; w: number; h: number } | null): Promise<Blob> {
  if (!r) return blob;
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(r.w * bmp.width)); c.height = Math.max(1, Math.round(r.h * bmp.height));
  c.getContext("2d")!.drawImage(bmp, r.x * bmp.width, r.y * bmp.height, c.width, c.height, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok) => c.toBlob((b) => ok(b!), "image/png"));
}

/**
 * Scan: photo / gallery, screen capture or a pasted screenshot → crop → Ask · Solve · Practice · Add to notes · Add to subject materials.
 * onUse handles the result inside an open note; without it, a new note (or practice) is made.
 */
export function CaptureDialog({ onClose, onUse, initial, subjectId = null }: {
  onClose: () => void; onUse?: (a: CaptureAction, c: Captured) => void; initial?: Blob | "screen"; subjectId?: string | null;
}) {
  const router = useRouter();
  const [img, setImg] = useState<Blob | null>(initial instanceof Blob ? initial : null);
  const [url, setUrl] = useState<string>();
  const [sel, setSel] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [subject, setSubject] = useState<string>(subjectId ?? "");
  const subjects = useLiveQuery(() => db.subjects.toArray(), []) ?? [];
  const file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!img) return;
    const u = URL.createObjectURL(img);
    setUrl(u); setSel(null);
    return () => URL.revokeObjectURL(u);
  }, [img]);

  const screen = async () => {
    setErr("");
    try { setImg(await captureScreen()); } catch { setErr("Screen capture was cancelled or is not allowed in this browser."); }
  };

  useEffect(() => {
    if (initial === "screen") void screen();
    const onPaste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/"));
      if (f) { e.preventDefault(); setImg(f); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };

  const act = async (a: CaptureAction | "Add to subject materials") => {
    if (!img) return;
    setErr("");
    try {
      const blob = await crop(img, sel && sel.w > 0.02 && sel.h > 0.02 ? sel : null);
      if (a === "Add to subject materials") {
        if (!subject) { setErr("Choose a subject first."); return; }
        setBusy("Adding…");
        await addMaterial(subject, new File([blob], `Scan ${new Date().toLocaleString().replace(/[/:]/g, "-")}.png`, { type: "image/png" }));
        router.push(`/subject?id=${subject}`);
        onClose();
        return;
      }
      const dataUrl = await blobToDataURL(blob);
      let text = "";
      if (a !== "Add to notes") { setBusy("Reading the question…"); text = await recognize(dataUrl); }
      if (onUse) { onUse(a, { blob, dataUrl, text }); onClose(); return; }
      if (a === "Practice") {
        setBusy("Opening practice…");
        const d = await startPractice({ problem: text, mode: "same", subjectId: subject || null });
        router.push(`/practice?id=${d.id}`); onClose(); return;
      }
      const imgBlock: Block = { id: uid(), type: "image", blobId: await putBlob(blob), caption: "Scan" };
      const blocks: Block[] = a === "Add to notes" ? [imgBlock] : [imgBlock, { id: uid(), type: "text", text: a === "Solve" ? `solve: ${text}` : text }];
      const d = await createDoc({ title: text.slice(0, 60) || "Scan", subjectId: subject || null, blocks });
      router.push(`/note?id=${d.id}${a === "Add to notes" ? "" : "&ask=1"}`);
      onClose();
    } catch (e) { setErr((e as Error).message); setBusy(""); }
  };

  return (
    <Dialog title="Scan" onClose={busy ? () => {} : onClose}>
      {!img ? (
        <>
          <div className="btn-row">
            <Button variant="primary" onClick={() => file.current?.click()}><Icon name="camera" /> Photo or image</Button>
            {typeof navigator !== "undefined" && "getDisplayMedia" in (navigator.mediaDevices ?? {}) && <Button onClick={screen}><Icon name="image" /> Capture screen</Button>}
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Or paste a screenshot with Ctrl+V. Tip: Ctrl+Shift+Q opens screen capture from anywhere in SmartNote.</p>
          <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setImg(f); }} />
        </>
      ) : (
        <>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>Drag over the question to crop it, or use the whole image.</p>
          <div ref={box} style={{ position: "relative", userSelect: "none", touchAction: "none", cursor: "crosshair", lineHeight: 0 }}
            onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); start.current = pos(e); setSel(null); }}
            onPointerMove={(e) => {
              if (!start.current) return;
              const p = pos(e), s = start.current;
              setSel({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
            }}
            onPointerUp={() => { start.current = null; }}>
            {url && <img src={url} alt="Scanned image" style={{ width: "100%", borderRadius: 8, border: "1px solid var(--border)" }} draggable={false} />}
            {sel && <div aria-hidden="true" style={{ position: "absolute", left: `${sel.x * 100}%`, top: `${sel.y * 100}%`, width: `${sel.w * 100}%`, height: `${sel.h * 100}%`, border: "2px dashed var(--ai-ink)", background: "rgba(246,160,77,.12)" }} />}
          </div>
          {busy ? <Thinking label={busy} /> : (
            <>
              <div className="btn-row">
                <Button variant="primary" onClick={() => act("Ask")}>Ask</Button>
                <Button onClick={() => act("Solve")}>Solve</Button>
                <Button variant="practice" onClick={() => act("Practice")}>Practice</Button>
                <Button onClick={() => act("Add to notes")}>Add to notes</Button>
              </div>
              <div className="btn-row">
                <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
                  <option value="">Choose a subject…</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <Button onClick={() => act("Add to subject materials")}>Add to subject materials</Button>
              </div>
              <Button onClick={() => setImg(null)}>Use another image</Button>
            </>
          )}
        </>
      )}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
    </Dialog>
  );
}

/** App-wide: Ctrl+Shift+Q captures the screen, and a screenshot pasted outside a text field opens Scan. */
export function CaptureHost() {
  const [open, setOpen] = useState<null | Blob | "screen">(null);
  useEffect(() => {
    // Shared from another app (share target): open Scan with the image.
    if (new URLSearchParams(location.search).get("shared") !== "1") return;
    history.replaceState(null, "", location.pathname);
    void takeSharedFile().then((f) => { if (f) setOpen(f); });
  }, []);
  useEffect(() => {
    // Desktop app: Ctrl+Shift+Q anywhere on the computer sends a screenshot here.
    const desk = (window as unknown as { smartnoteDesktop?: { onCapture: (cb: (png: Uint8Array) => void) => void } }).smartnoteDesktop;
    desk?.onCapture((png) => setOpen(new Blob([png as BlobPart], { type: "image/png" })));
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "q") { e.preventDefault(); setOpen("screen"); } };
    const onPaste = (e: ClipboardEvent) => {
      if (open || (e.target as HTMLElement).closest?.("input, textarea, [contenteditable]")) return;
      if (document.querySelector(".dialog")) return;
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/"));
      if (f) { e.preventDefault(); setOpen(f); }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("paste", onPaste); };
  }, [open]);
  if (!open) return null;
  return <CaptureDialog initial={open} onClose={() => setOpen(null)} />;
}
