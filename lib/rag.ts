"use client";
import { db, uid, putBlob, type Chunk, type ID, type Material, type Source } from "./db";
import { embed, ocr } from "./ai";

const TEXT_TYPES = /\.(txt|md|markdown|csv)$/i;
const MAX_CHUNK = 1800;

function split(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  for (const para of text.split(/\n{2,}/)) {
    if ((cur + "\n\n" + para).length > MAX_CHUNK && cur) { out.push(cur); cur = ""; }
    cur = cur ? cur + "\n\n" + para : para;
    while (cur.length > MAX_CHUNK) { out.push(cur.slice(0, MAX_CHUNK)); cur = cur.slice(MAX_CHUNK); }
  }
  if (cur.trim()) out.push(cur);
  return out;
}

async function readPages(file: Blob, name: string): Promise<string[]> {
  if (TEXT_TYPES.test(name) || file.type.startsWith("text/")) {
    const text = await file.text();
    const pages: string[] = [];
    for (let i = 0; i < text.length; i += 3000) pages.push(text.slice(i, i + 3000));
    return pages.length ? pages : [""];
  }
  return ocr(file, name);
}

/** Add a file to a subject's Lectures & Materials and make it searchable for the AI. */
export async function addMaterial(subjectId: ID, file: File): Promise<ID> {
  const blobId = await putBlob(file);
  const m: Material = {
    id: uid(), subjectId, name: file.name, mime: file.type, size: file.size, blobId,
    status: "reading", done: 0, total: 0, createdAt: Date.now(),
  };
  await db.materials.add(m);
  void ingest(m, file);
  return m.id;
}

export async function ingest(m: Material, file: Blob) {
  try {
    const pages = await readPages(file, m.name);
    await db.materials.update(m.id, { total: pages.length, done: 0 });
    await db.chunks.where("materialId").equals(m.id).delete();
    for (let p = 0; p < pages.length; p++) {
      const pieces = split(pages[p]).filter((t) => t.trim().length > 20);
      if (pieces.length) {
        const vecs = await embed(pieces);
        const chunks: Chunk[] = pieces.map((text, i) => ({
          id: uid(), materialId: m.id, subjectId: m.subjectId, page: p + 1, text, embedding: vecs[i],
        }));
        await db.chunks.bulkAdd(chunks);
      }
      await db.materials.update(m.id, { done: p + 1 });
    }
    await db.materials.update(m.id, { status: "ready" });
  } catch (e) {
    await db.materials.update(m.id, { status: "error", error: (e as Error).message });
  }
}

export async function retryMaterial(m: Material) {
  const blob = await db.blobs.get(m.blobId);
  if (!blob) return;
  await db.materials.update(m.id, { status: "reading", error: undefined, done: 0 });
  void ingest(m, blob.data);
}

export async function removeMaterial(id: ID) {
  const m = await db.materials.get(id);
  await db.chunks.where("materialId").equals(id).delete();
  if (m) await db.blobs.delete(m.blobId);
  await db.materials.delete(id);
}

function cosine(a: number[], b: number[]) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

export interface Retrieved { chunk: Chunk; material: Material; score: number }

/** The material chunks most relevant to a question. scope = material ids, or null for the whole subject. */
export async function retrieve(subjectId: ID, query: string, scope: ID[] | null, k = 6): Promise<Retrieved[]> {
  let chunks = await db.chunks.where("subjectId").equals(subjectId).toArray();
  if (scope) chunks = chunks.filter((c) => scope.includes(c.materialId));
  if (!chunks.length) return [];
  const [q] = await embed([query]);
  const mats = new Map((await db.materials.where("subjectId").equals(subjectId).toArray()).map((m) => [m.id, m]));
  return chunks
    .map((chunk) => ({ chunk, material: mats.get(chunk.materialId)!, score: cosine(q, chunk.embedding) }))
    .filter((r) => r.material)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

export function pageWord(m: Pick<Material, "name" | "mime">) {
  return /\.(pptx?|key)$/i.test(m.name) || m.mime.includes("presentation") ? "slide" : "p.";
}

export function sourceOf(r: Retrieved): Source {
  const word = pageWord(r.material);
  const base = r.material.name.replace(/\.[^.]+$/, "");
  return { materialId: r.material.id, name: r.material.name, page: r.chunk.page, label: `${base} · ${word} ${r.chunk.page}` };
}

/** Open a material at a page in a new tab (PDFs jump to the page). */
export async function openSource(s: Pick<Source, "materialId" | "page">) {
  const m = await db.materials.get(s.materialId);
  if (!m) return;
  const blob = await db.blobs.get(m.blobId);
  if (!blob) return;
  const url = URL.createObjectURL(blob.data);
  window.open(m.mime === "application/pdf" ? `${url}#page=${s.page}` : url, "_blank", "noopener");
}
