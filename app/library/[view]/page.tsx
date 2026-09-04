"use client";
import { use } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ds";
import { DocList } from "@/components/DocList";
import { Notebooks } from "@/components/Notebooks";
import { db } from "@/lib/db";

export default function Library({ params }: { params: Promise<{ view: string }> }) {
  const { view } = use(params);
  const starred = useLiveQuery(() => db.docs.orderBy("updatedAt").reverse().filter((d) => d.starred && !d.trashed).toArray(), []);
  const trash = useLiveQuery(() => db.docs.orderBy("updatedAt").reverse().filter((d) => d.trashed).toArray(), []);
  return (
    <AppShell>
      <div className="page">
        {view === "starred" && <><h1>Starred</h1><DocList docs={starred} empty="Star a note from its ⋯ menu to keep it here." /></>}
        {view === "loose" && <><h1>Loose notes</h1><Notebooks subjectId={null} /></>}
        {view === "trash" && <>
          <div className="btn-row"><h1 style={{ flex: 1 }}>Trash</h1>
            {!!trash?.length && <Button onClick={async () => {
              if (!confirm("Delete everything in Trash forever? This cannot be undone.")) return;
              const ids = trash.map((d) => d.id);
              await db.versions.where("docId").anyOf(ids).delete();
              await db.docs.bulkDelete(ids);
            }}>Empty trash</Button>}
          </div>
          <DocList docs={trash} empty="Trash is empty." />
        </>}
      </div>
    </AppShell>
  );
}
