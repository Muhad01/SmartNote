"use client";
import { chat } from "./ai";
import { createDoc, db, uid, type Doc, type DocKind, type ID, type Source } from "./db";
import { pageWord } from "./rag";
import { getSettings } from "./settings";

/** Full text of a subject's materials (or the chosen ones), in page order, with page tags. */
export async function materialText(subjectId: ID, scope: ID[] | null, max = 60000) {
  const mats = (await db.materials.where("subjectId").equals(subjectId).sortBy("createdAt")).filter((m) => !scope || scope.includes(m.id));
  const parts: string[] = [];
  const sources: Source[] = [];
  let len = 0;
  for (const m of mats) {
    const chunks = (await db.chunks.where("materialId").equals(m.id).toArray()).sort((a, b) => a.page - b.page);
    const base = m.name.replace(/\.[^.]+$/, "");
    for (const c of chunks) {
      if (len > max) break;
      const label = `${base} · ${pageWord(m)} ${c.page}`;
      parts.push(`[${label}]\n${c.text}`);
      if (!sources.some((s) => s.materialId === m.id)) sources.push({ materialId: m.id, name: m.name, page: c.page, label: base });
      len += c.text.length;
    }
  }
  return { text: parts.join("\n\n"), sources, names: mats.map((m) => m.name.replace(/\.[^.]+$/, "")) };
}

const lang = () => (getSettings().language === "ur" ? "Urdu" : "English");

/** Make a note in My Notes & Results from the subject's materials. Returns the new note. */
export async function generateFromMaterials(o: {
  subjectId: ID; scope: ID[] | null; kind: DocKind; title: string; instruction: string; onToken?: (t: string) => void;
}): Promise<Doc> {
  const { text, sources } = await materialText(o.subjectId, o.scope);
  if (!text.trim()) throw new Error("No readable materials in this scope yet. Upload lectures first, or wait for them to finish reading.");
  const content = await chat([
    { role: "system", content: `You are SmartNote, a study assistant. Answer in ${lang()}. Use Markdown and LaTeX ($...$) for math. Use only the lecture materials given. Follow the instructor's terms and notation. Where useful, mention the slide or page in brackets like (L3 · slide 8).` },
    { role: "user", content: `${o.instruction}\n\nLecture materials:\n${text}` },
  ], { onToken: o.onToken });
  return createDoc({
    kind: o.kind, title: o.title, subjectId: o.subjectId, scope: o.scope,
    blocks: [{ id: uid(), type: "answer", kind: "summary", question: o.title, content, sources, detail: "full", status: "done" }],
  });
}

/** Rewrite a hard paragraph in simple words, saved as a note. */
export async function simplify(subjectId: ID | null, input: string, language: "en" | "ur"): Promise<Doc> {
  const content = await chat([
    { role: "system", content: `Rewrite the text in very simple ${language === "ur" ? "Urdu" : "English"} that a beginner understands. Keep every fact and formula correct. Use short sentences and one small example. Use Markdown and LaTeX for math.` },
    { role: "user", content: input },
  ]);
  const q = { id: uid(), type: "text" as const, text: input };
  return createDoc({
    kind: "note", title: `Simplified – ${input.slice(0, 40)}`, subjectId,
    blocks: [q, { id: uid(), type: "answer", kind: "explain", question: "Simplify", content, sources: [], detail: "full", status: "done", forBlock: q.id }],
  });
}
