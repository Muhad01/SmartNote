"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { db, docText, type Block, type ID } from "@/lib/db";
import { Button, Dialog } from "./ds";

export function VersionsDialog({ docId, onRestore, onClose }: { docId: ID; onRestore: (blocks: Block[], title: string) => void; onClose: () => void }) {
  const versions = useLiveQuery(() => db.versions.where("docId").equals(docId).reverse().sortBy("at"), [docId]);
  return (
    <Dialog title="Version history" onClose={onClose}>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>A version is kept every 5 minutes while you edit.</p>
      <div className="list">
        {versions?.length ? versions.map((v) => (
          <div key={v.id} className="list-row">
            <span className="grow">
              <strong style={{ fontWeight: 600 }}>{new Date(v.at).toLocaleString()}</strong>
              <span className="muted" style={{ display: "block", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis" }}>{docText(v).slice(0, 90) || "Empty"}</span>
            </span>
            <Button onClick={() => { onRestore(v.blocks, v.title); onClose(); }}>Restore</Button>
          </div>
        )) : <div className="empty">No versions yet.</div>}
      </div>
    </Dialog>
  );
}
