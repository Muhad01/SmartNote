"use client";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { Rail } from "@/components/AppShell";
import { DocHeader } from "@/components/DocHeader";
import { ASK_ACTIONS, NoteEditor, SOLVE_ACTIONS } from "@/components/NoteEditor";
import { PracticePanel, StartPracticeDialog } from "@/components/PracticePanel";
import { ScopePicker } from "@/components/ScopePicker";
import { Thinking } from "@/components/ds";
import { readAloud, VoiceButton } from "@/components/Voice";
import { detectTrigger } from "@/lib/answer";
import { uid, type Block, type ID } from "@/lib/db";
import { startPractice } from "@/lib/practice";
import { useDoc } from "@/lib/useDoc";
import { useUndoKeys } from "@/lib/useUndoKeys";

export default function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const api = useDoc(id);
  useUndoKeys(api);
  const [practiceId, setPracticeId] = useState<ID | null>(null);
  const [start, setStart] = useState<{ problem: string } | null>(null);
  const [busy, setBusy] = useState("");
  const asked = useRef(false);

  // Voice question from the Home screen: /note/<id>?ask=1 answers the first line.
  useEffect(() => {
    if (!api.doc || asked.current) return;
    asked.current = true;
    if (new URLSearchParams(location.search).get("ask") !== "1") return;
    history.replaceState(null, "", location.pathname);
    const first = api.getBlocks().find((b) => b.type === "text");
    if (first?.type === "text") api.ask({ kind: detectTrigger(first.text)?.kind === "solve" ? "solve" : "ask", question: first.text, afterId: first.id, forBlock: first.id });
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
              ? ["Solve another way", "Explain a step", "Let me try", "Practice similar", "Read aloud", ...SOLVE_ACTIONS.slice(2)]
              : [...ASK_ACTIONS.slice(0, 3), "Read aloud", ...ASK_ACTIONS.slice(3)],
            onAction: (a, ctx) => {
              if (a === "Practice") { setStart({ problem: ctx.question }); return true; }
              if (a === "Let me try") { void practice(ctx.question, "same", ctx.block?.method, "Your turn. Write the next step yourself. Tap Hint if you get stuck."); return true; }
              if (a === "Practice similar") { void practice(ctx.question, "similar", ctx.block?.method); return true; }
              if (a === "Read aloud" && ctx.block) { readAloud(ctx.block.content); return true; }
              return false;
            },
            toolbarExtra: <>
              {busy && <Thinking label={busy} />}
              <VoiceButton onText={voiceToNote} shortcut />
              {doc.subjectId && <ScopePicker subjectId={doc.subjectId} value={doc.scope} onChange={(scope) => api.setMeta({ scope })} />}
            </>,
          }} />
        </main>
        {practiceId && <PracticePanel id={practiceId} onClose={() => setPracticeId(null)} onOpen={setPracticeId} />}
      </div>
      {start && <StartPracticeDialog problem={start.problem} subjectId={doc.subjectId} sourceDocId={doc.id}
        onStarted={setPracticeId} onClose={() => setStart(null)} />}
    </div>
  );
}
