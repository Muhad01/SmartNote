"use client";
import Link from "next/link";
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ds";
import { DocList } from "@/components/DocList";
import { NewNoteDialog, NewSubjectDialog } from "@/components/dialogs";
import { Icon } from "@/components/icons";
import { WeakTopics } from "@/components/WeakTopics";
import { CaptureDialog } from "@/components/CaptureDialog";
import { ImportButton } from "@/components/ImportButton";
import { db } from "@/lib/db";
import { useSettings } from "@/lib/settings";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function Home() {
  const { name, apiKey } = useSettings();
  const [dialog, setDialog] = useState<"note" | "subject" | "scan" | null>(null);
  const subjects = useLiveQuery(async () => {
    const list = await db.subjects.orderBy("createdAt").toArray();
    return Promise.all(list.map(async (s) => ({
      ...s,
      lectures: await db.materials.where("subjectId").equals(s.id).count(),
      notes: await db.docs.where("subjectId").equals(s.id).filter((d) => !d.trashed).count(),
    })));
  }, []);
  const recent = useLiveQuery(() => db.docs.orderBy("updatedAt").reverse().filter((d) => !d.trashed).limit(8).toArray(), []);

  return (
    <AppShell>
      <div className="page">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <h1>{greeting()}{name ? `, ${name}` : ""}</h1>
          {!apiKey && <div className="notice">Add your Mistral API key in <Link href="/settings">Settings</Link> to turn on answers, Solve and lecture chat. Notes work without it.</div>}
          <div className="btn-row">
            <Button variant="primary" onClick={() => setDialog("note")}>New note</Button>
            <Button onClick={() => setDialog("subject")}>New subject</Button>
            <Button onClick={() => setDialog("scan")}>Scan</Button>
            <ImportButton />
          </div>
        </div>

        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="h2">Subjects</h2>
          <div className="grid3">
            {subjects?.map((s, i) => (
              <Link key={s.id} href={`/subject?id=${s.id}`} className="card">
                <span className="card-icon" style={i % 2 ? { background: "var(--bg)", color: "var(--muted)" } : undefined}><Icon name="folder" /></span>
                <strong style={{ fontSize: 17, fontWeight: 600 }}>{s.name}</strong>
                <span className="muted" style={{ fontSize: 14 }}>{s.lectures} lectures · {s.notes} notes</span>
              </Link>
            ))}
            <button className="card dashed" onClick={() => setDialog("subject")}><Icon name="plus" size={22} />New subject</button>
          </div>
        </section>

        <section style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 className="h2">Continue</h2>
          <DocList docs={recent} empty="No notes yet. Tap New note to start writing." />
        </section>

        <WeakTopics />
      </div>
      {dialog === "note" && <NewNoteDialog onClose={() => setDialog(null)} />}
      {dialog === "subject" && <NewSubjectDialog onClose={() => setDialog(null)} />}
      {dialog === "scan" && <CaptureDialog onClose={() => setDialog(null)} />}
    </AppShell>
  );
}
