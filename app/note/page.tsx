"use client";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { Rail } from "@/components/AppShell";
import { DocHeader } from "@/components/DocHeader";
import { ASK_ACTIONS, NoteEditor, SOLVE_ACTIONS } from "@/components/NoteEditor";
import { PracticePanel, StartPracticeDialog } from "@/components/PracticePanel";
import { ScopePicker } from "@/components/ScopePicker";
import { Thinking } from "@/components/ds";
import { CaptureDialog } from "@/components/CaptureDialog";
import { StudyDialog, TOOL_LABEL } from "@/components/StudyDialog";
import { moreLikeThis, type Tool } from "@/lib/studytools";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/icons";
import { readAloud, VoiceButton } from "@/components/Voice";
import { detectTrigger } from "@/lib/answer";
import { putBlob, uid, type Block, type ID } from "@/lib/db";
import { startPractice } from "@/lib/practice";
import { useDoc } from "@/lib/useDoc";
import { useUndoKeys } from "@/lib/useUndoKeys";

function NotePageInner() {
  const id = useSearchParams().get("id") ?? "";
  const api = useDoc(id);
  useUndoKeys(api);
  const [practiceId, setPracticeId] = useState<ID | null>(null);
  const [start, setStart] = useState<{ problem: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [scan, setScan] = useState(false);
  const [tool, setTool] = useState<Tool | null>(null);
  const router = useRouter();
  const asked = useRef(false);

  // Voice question or scan from elsewhere: /note?id=<id>&ask=1 answers the first line.
  useEffect(() => {
    if (!api.doc || asked.current) return;
    asked.current = true;
    if (new URLSearchParams(location.search).get("ask") !== "1") return;
    history.replaceState(null, "", `${location.pathname}?id=${id}`);
    const first = api.getBlocks().find((b) => b.type === "text");
    if (first?.type === "text") {
      const t = detectTrigger(first.text);
      api.ask({ kind: t?.kind === "solve" ? "solve" : "ask", question: t?.question ?? first.text, afterId: first.id, forBlock: first.id });
    }
  }, [api]);

  if (api.doc === undefined) return null;
  if (api.doc === null) return <div className="page"><h1>Note not found</h1><Link href="/">Go home</Link></div>;
  const doc = api.doc;

  const practice = async (problem: string, mode: "same" | "similar", method?: string, intro?: string) => {
    setBusy(mode === "same" ? "Opening practice…" : "Making a similar problem…");
    try { setPracticeId((await startPractice({ problem, mode, subjectId: doc.subjectId, sourceDocId: doc.id, method, intro })).id); }
    catch (e) { alert((e as Error).message); }
    setBusy("");
  };

  const voiceToNote = (text: string) => {
    const qb: Block = { id: uid(), type: "text", text };
    api.update((bs) => [...bs, qb]);
    const t = detectTrigger(text);
    if (t?.kind === "practice") { setStart({ problem: t.question }); return; }
    api.ask({ kind: t?.kind ?? "ask", question: t?.question ?? text, afterId: qb.id, forBlock: qb.id });
  };

  return (
    <div className="shell">
      <DocHeader api={api} mode="note" />
      <div className="body-row">
        <Rail activeSubject={doc.subjectId} />
        <main className="main">
          <NoteEditor api={api} hooks={{
            tip: practiceId ? "practice" : undefined,
            lassoActions: ["Ask", "Solve", "Practice", "Explain", "Copy"],
            answerActions: (b) => b.kind === "solve"
              ? ["Solve another way", "Explain a step", "Let me try", "Practice similar", "5 more like this", "Read aloud", ...SOLVE_ACTIONS.slice(2)]
              : [...ASK_ACTIONS.slice(0, 3), "Read aloud", ...ASK_ACTIONS.slice(3)],
            onAction: (a, ctx) => {
              if (a === "Practice") { setStart({ problem: ctx.question }); return true; }
              if (a === "Let me try") { void practice(ctx.question, "same", ctx.block?.method, "Your turn. Write the next step yourself. Tap Hint if you get stuck."); return true; }
              if (a === "Practice similar") { void practice(ctx.question, "similar", ctx.block?.method); return true; }
              if (a === "Read aloud" && ctx.block) { readAloud(ctx.block.content); return true; }
              if (a === "5 more like this") {
                setBusy("Writing 5 more…");
                moreLikeThis(ctx.question, 5, false, doc.subjectId).then((d) => router.push(`/note?id=${d.id}`)).catch((e) => { alert(e.message); setBusy(""); });
                return true;
              }
              return false;
            },
            toolbarExtra: <>
              {busy && <Thinking label={busy} />}
              <select className="detail-pick" aria-label="Study tools" value="" onChange={(e) => setTool(e.target.value as Tool)}>
                <option value="" disabled>Study…</option>
                {(Object.keys(TOOL_LABEL) as Tool[]).map((t) => <option key={t} value={t}>{TOOL_LABEL[t]}</option>)}
              </select>
              <button className="tool" onClick={() => setScan(true)}><Icon name="camera" size={16} />Scan</button>
              <VoiceButton onText={voiceToNote} shortcut />
              {doc.subjectId && <ScopePicker subjectId={doc.subjectId} value={doc.scope} onChange={(scope) => api.setMeta({ scope })} />}
            </>,
          }} />
        </main>
        {practiceId && <PracticePanel id={practiceId} onClose={() => setPracticeId(null)} onOpen={setPracticeId} />}
      </div>
      {tool && <StudyDialog tool={tool} subjectId={doc.subjectId} docId={doc.id} onClose={() => setTool(null)} />}
      {scan && <CaptureDialog subjectId={doc.subjectId} onClose={() => setScan(false)} onUse={async (a, c) => {
        const img: Block = { id: uid(), type: "image", blobId: await putBlob(c.blob), caption: "Scan" };
        if (a === "Add to notes") { api.update((bs) => [...bs, img]); return; }
        if (a === "Practice") { api.update((bs) => [...bs, img]); setStart({ problem: c.text }); return; }
        const qb: Block = { id: uid(), type: "text", text: c.text };
        api.update((bs) => [...bs, img, qb]);
        api.ask({ kind: a === "Solve" ? "solve" : "ask", question: c.text, afterId: qb.id, forBlock: qb.id });
      }} />}
      {start && <StartPracticeDialog problem={start.problem} subjectId={doc.subjectId} sourceDocId={doc.id}
        onStarted={setPracticeId} onClose={() => setStart(null)} />}
    </div>
  );
}

/** Static page with ?id=, so one cached copy opens any note offline. */
export default function NotePage() {
  return <Suspense><NotePageInner /></Suspense>;
}
