"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ID } from "@/lib/db";
import { generateFromMaterials, simplify } from "@/lib/study";
import { getSettings } from "@/lib/settings";
import { Button, Dialog, Thinking } from "./ds";
import { useMaterials } from "./Materials";

export type QuickKind = "summary" | "notes" | "simplify";

const TITLES: Record<QuickKind, string> = { summary: "Summarize", notes: "Make study notes", simplify: "Simplify" };

/** Summarize / Make notes / Simplify, saved into My Notes & Results. */
export function QuickDialog({ subjectId, kind, onClose }: { subjectId: ID; kind: QuickKind; onClose: () => void }) {
  const router = useRouter();
  const mats = useMaterials(subjectId).filter((m) => m.status === "ready");
  const [scope, setScope] = useState<string>("all");
  const [text, setText] = useState("");
  const [language, setLanguage] = useState<"en" | "ur">(getSettings().language);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const go = async () => {
    setBusy(true); setErr("");
    try {
      let doc;
      if (kind === "simplify") doc = await simplify(subjectId, text, language);
      else {
        const sc = scope === "all" ? null : [scope];
        const name = scope === "all" ? "Whole subject" : mats.find((m) => m.id === scope)?.name.replace(/\.[^.]+$/, "") ?? "";
        doc = await generateFromMaterials({
          subjectId, scope: sc, kind: kind === "summary" ? "summary" : "note",
          title: `${kind === "summary" ? "Summary" : "Study notes"} – ${name}`,
          instruction: kind === "summary"
            ? "Write a short summary of these lectures: the main ideas as headings, key points as bullets, and the key definitions and formulas."
            : "Make complete, well-organized study notes from these lectures: headings per topic, definitions, formulas, worked examples from the slides, and a short recap at the end.",
        });
      }
      router.push(`/note?id=${doc.id}`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  return (
    <Dialog title={TITLES[kind]} onClose={busy ? () => {} : onClose}>
      {kind === "simplify" ? (
        <>
          <label className="field">Paste the hard paragraph or slide text
            <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <label className="field">Language
            <select value={language} onChange={(e) => setLanguage(e.target.value as "en" | "ur")}><option value="en">English</option><option value="ur">Urdu</option></select>
          </label>
        </>
      ) : (
        <label className="field">From
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            <option value="all">Whole subject</option>
            {mats.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      )}
      {busy && <Thinking label="Working" />}
      {err && <p className="error" style={{ margin: 0 }}>{err}</p>}
      <div className="btn-row" style={{ justifyContent: "flex-end" }}>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="primary" disabled={busy || (kind === "simplify" && !text.trim())} onClick={go}>{TITLES[kind]}</Button>
      </div>
    </Dialog>
  );
}
