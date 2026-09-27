"use client";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Suspense, useState } from "react";
import { CHAT_ACTIONS, ChatView } from "@/components/ChatView";
import { PracticePanel, StartPracticeDialog } from "@/components/PracticePanel";
import { readAloud } from "@/components/Voice";
import { StudyDialog } from "@/components/StudyDialog";
import type { ID } from "@/lib/db";
import { DocHeader } from "@/components/DocHeader";
import { MaterialsList, UploadButton, useMaterials } from "@/components/Materials";
import { QuickDialog, type QuickKind } from "@/components/QuickActions";
import { ScopePicker } from "@/components/ScopePicker";
import { useDoc } from "@/lib/useDoc";

function ChatPageInner() {
  const id = useSearchParams().get("id") ?? "";
  const api = useDoc(id);
  const mats = useMaterials(api.doc?.subjectId);
  const [quick, setQuick] = useState<QuickKind | null>(null);
  const [practiceId, setPracticeId] = useState<ID | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [quiz, setQuiz] = useState(false);
  if (api.doc === undefined) return null;
  if (api.doc === null) return <div className="page"><h1>Chat not found</h1><Link href="/">Go home</Link></div>;
  const doc = api.doc;
  const sid = doc.subjectId;
  return (
    <div className="shell">
      <DocHeader api={api} mode="chat" extra={sid ? <ScopePicker subjectId={sid} value={doc.scope} onChange={(scope) => api.setMeta({ scope })} /> : null} />
      <div className="body-row">
        {sid && (
          <nav className="sidenav" aria-label="Lectures and materials">
            <div className="section-label" style={{ marginTop: 4 }}>Lectures &amp; materials ({mats.length})</div>
            <MaterialsList subjectId={sid} active={doc.scope ?? null} />
            <div style={{ marginTop: 12, padding: "0 4px" }}><UploadButton subjectId={sid} /></div>
          </nav>
        )}
        <main className="main">
          <ChatView api={api} hooks={{
            answerActions: () => [...CHAT_ACTIONS.slice(0, 2), "Practice", "Read aloud", ...CHAT_ACTIONS.slice(2)],
            onAction: (a, b) => {
              if (a === "Practice") { setStart(b.question); return true; }
              if (a === "Read aloud") { readAloud(b.content); return true; }
              return false;
            },
            voice: true,
            suggestions: sid ? [
              ["Summarize", () => setQuick("summary")],
              ["Simplify", () => setQuick("simplify")],
              ["Make notes", () => setQuick("notes")],
              ["Quiz me", () => setQuiz(true)],
            ] : [],
          }} />
        </main>
        {practiceId && <PracticePanel id={practiceId} onClose={() => setPracticeId(null)} onOpen={setPracticeId} />}
      </div>
      {start && <StartPracticeDialog problem={start} subjectId={sid} sourceDocId={doc.id} onStarted={setPracticeId} onClose={() => setStart(null)} />}
      {quiz && <StudyDialog tool="quiz" subjectId={sid} docId={doc.id} onClose={() => setQuiz(false)} />}
      {quick && sid && <QuickDialog subjectId={sid} kind={quick} onClose={() => setQuick(null)} />}
    </div>
  );
}

/** Static page with ?id=, so one cached copy opens any note offline. */
export default function ChatPage() {
  return <Suspense><ChatPageInner /></Suspense>;
}
