"use client";
import Link from "next/link";
import { use } from "react";
import { Rail } from "@/components/AppShell";
import { DocHeader } from "@/components/DocHeader";
import { NoteEditor } from "@/components/NoteEditor";
import { ScopePicker } from "@/components/ScopePicker";
import { useDoc } from "@/lib/useDoc";
import { useUndoKeys } from "@/lib/useUndoKeys";

export default function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const api = useDoc(id);
  useUndoKeys(api);
  if (api.doc === undefined) return null;
  if (api.doc === null) return <div className="page"><h1>Note not found</h1><Link href="/">Go home</Link></div>;
  const doc = api.doc;
  return (
    <div className="shell">
      <DocHeader api={api} mode="note" />
      <div className="body-row">
        <Rail activeSubject={doc.subjectId} />
        <main className="main">
          <NoteEditor api={api} hooks={{
            toolbarExtra: doc.subjectId ? <ScopePicker subjectId={doc.subjectId} value={doc.scope} onChange={(scope) => api.setMeta({ scope })} /> : null,
          }} />
        </main>
      </div>
    </div>
  );
}
