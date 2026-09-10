"use client";
import Link from "next/link";
import { use, useState } from "react";
import { ChatView } from "@/components/ChatView";
import { DocHeader } from "@/components/DocHeader";
import { MaterialsList, UploadButton, useMaterials } from "@/components/Materials";
import { QuickDialog, type QuickKind } from "@/components/QuickActions";
import { ScopePicker } from "@/components/ScopePicker";
import { useDoc } from "@/lib/useDoc";

export default function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const api = useDoc(id);
  const mats = useMaterials(api.doc?.subjectId);
  const [quick, setQuick] = useState<QuickKind | null>(null);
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
            suggestions: sid ? [
              ["Summarize", () => setQuick("summary")],
              ["Simplify", () => setQuick("simplify")],
              ["Make notes", () => setQuick("notes")],
            ] : [],
          }} />
        </main>
      </div>
      {quick && sid && <QuickDialog subjectId={sid} kind={quick} onClose={() => setQuick(null)} />}
    </div>
  );
}
