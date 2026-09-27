"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createDoc, type ID } from "@/lib/db";
import { IMPORT_ACCEPT, importPages } from "@/lib/importDoc";
import { Button, Dialog, Thinking } from "./ds";

/** Import a PDF, slides, Word file or image as a note you can write around. */
export function ImportButton({ subjectId = null, label = "Import" }: { subjectId?: ID | null; label?: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  return (
    <>
      <Button onClick={() => input.current?.click()}>{label}</Button>
      <input ref={input} type="file" accept={IMPORT_ACCEPT} hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (!f) return;
        setBusy(`Opening ${f.name}…`);
        try {
          const pages = await importPages(f, subjectId, setBusy);
          const d = await createDoc({ title: f.name.replace(/\.[^.]+$/, ""), subjectId, blocks: pages });
          router.push(`/note?id=${d.id}`);
        } catch (err) { alert((err as Error).message); setBusy(""); }
      }} />
      {busy && <Dialog title="Importing" onClose={() => {}}><Thinking label={busy} /></Dialog>}
    </>
  );
}
