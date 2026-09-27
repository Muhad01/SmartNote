"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ds";
import { PromptDialog } from "@/components/dialogs";
import { MaterialsList, UploadButton, useMaterials } from "@/components/Materials";
import { Notebooks } from "@/components/Notebooks";
import { WeakTopics } from "@/components/WeakTopics";
import { ImportButton } from "@/components/ImportButton";
import { StudyDialog, TOOL_LABEL } from "@/components/StudyDialog";
import type { Tool } from "@/lib/studytools";
import { QuickDialog, type QuickKind } from "@/components/QuickActions";
import { createDoc, db, deleteSubject } from "@/lib/db";

function SubjectPageInner() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const subject = useLiveQuery(() => db.subjects.get(id).then((s) => s ?? null), [id]);
  const mats = useMaterials(id);
  const [quick, setQuick] = useState<QuickKind | null>(null);
  const [rename, setRename] = useState(false);
  const [tool, setTool] = useState<Tool | null>(null);
  if (subject === undefined) return null;
  if (subject === null) return <AppShell><div className="page"><h1>Subject not found</h1><Link href="/">Go home</Link></div></AppShell>;

  const ready = mats.filter((m) => m.status === "ready").length;
  const reading = mats.filter((m) => m.status === "reading").length;
  const start = async (kind: "chat" | "note") => {
    const d = await createDoc({ kind, subjectId: id, title: kind === "chat" ? "New chat" : "Untitled note", blocks: kind === "chat" ? [] : undefined });
    router.push(`/${kind}?id=${d.id}`);
  };

  return (
    <AppShell activeSubject={id}>
      <div className="page">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="btn-row">
            <h1 style={{ flex: 1 }}>{subject.name}</h1>
            <Button onClick={() => setRename(true)}>Rename</Button>
            <Button onClick={async () => {
              if (!confirm(`Delete “${subject.name}”? Its materials are removed and its notes go to Trash.`)) return;
              await deleteSubject(id);
              router.push("/");
            }}>Delete</Button>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            {mats.length} materials · {ready} ready{reading ? ` · ${reading} reading` : ""}
          </p>
          <div className="btn-row">
            <Button variant="primary" onClick={() => start("chat")}>💬 New chat</Button>
            <Button onClick={() => start("note")}>✏️ New note</Button>
            <ImportButton subjectId={id} label="Import & annotate" />
            <span className="tool-sep" />
            <Button onClick={() => setQuick("summary")}>Summarize</Button>
            <Button onClick={() => setQuick("simplify")}>Simplify</Button>
            <Button onClick={() => setQuick("notes")}>Make notes</Button>
          </div>
          <div className="btn-row">
            {(Object.keys(TOOL_LABEL) as Tool[]).map((t) => <Button key={t} onClick={() => setTool(t)}>{TOOL_LABEL[t]}</Button>)}
          </div>
        </div>

        <WeakTopics subjectId={id} />

        <section id="materials" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="btn-row"><h2 className="h2" style={{ flex: 1 }}>Lectures &amp; Materials</h2><UploadButton subjectId={id} /></div>
          <div className="list" style={{ padding: 8 }}><MaterialsList subjectId={id} removable /></div>
        </section>

        <section id="results" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="h2">My Notes &amp; Results</h2>
          <Notebooks subjectId={id} />
        </section>
      </div>
      {quick && <QuickDialog subjectId={id} kind={quick} onClose={() => setQuick(null)} />}
      {tool && <StudyDialog tool={tool} subjectId={id} onClose={() => setTool(null)} />}
      {rename && <PromptDialog title="Rename subject" label="Name" initial={subject.name} onClose={() => setRename(false)}
        onSubmit={(name) => db.subjects.update(id, { name })} />}
    </AppShell>
  );
}

/** Static page with ?id=, so one cached copy opens any note offline. */
export default function SubjectPage() {
  return <Suspense><SubjectPageInner /></Suspense>;
}
