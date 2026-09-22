import Dexie, { type EntityTable } from "dexie";

export type ID = string;
export const uid = () => crypto.randomUUID();

export interface Subject { id: ID; name: string; createdAt: number }
export interface Notebook { id: ID; name: string; subjectId: ID | null; createdAt: number }

export type Tool = "pen" | "pencil" | "highlighter" | "eraser" | "lasso" | "line" | "rect" | "ellipse";
export interface Stroke { tool: Tool; color: string; width: number; points: [number, number][] }

export interface Source { materialId: ID; name: string; page: number; label: string }
export type AnswerKind = "ask" | "solve" | "practice" | "explain" | "summary";
export type Detail = "short" | "full" | "hint";

export type Block =
  | { id: ID; type: "text"; text: string; hand?: boolean }
  | { id: ID; type: "ink"; strokes: Stroke[]; height: number; text?: string }
  | {
      id: ID; type: "answer"; kind: AnswerKind; question: string; content: string;
      sources: Source[]; detail: Detail; status: "thinking" | "done" | "error";
      verify?: "ok" | "failed"; collapsed?: boolean; forBlock?: ID; method?: string; offSource?: boolean;
    }
  | { id: ID; type: "image"; blobId: ID; caption?: string }
  | { id: ID; type: "table"; rows: string[][] }
  | { id: ID; type: "link"; url: string; label: string }
  | { id: ID; type: "audio"; blobId: ID; name: string }
  | PageBlock;

export interface Sticky { id: ID; x: number; y: number; text: string; collapsed?: boolean }
/**
 * One page or slide of an imported document. The original file is never changed:
 * the page is shown as an image, and margins, ink and stickies are a separate layer.
 */
export interface PageBlock {
  id: ID; type: "page"; file: string; page: number; w: number; h: number;
  imageId?: ID; text: string; materialId?: ID;
  right: number; bottom: number; marginStyle: "blank" | "lined" | "grid";
  strokes: Stroke[]; stickies: Sticky[];
}

export interface PracticeLine { id: ID; text: string; state?: "ok" | "wrong" | "checking"; why?: string; wasWrong?: boolean; byAI?: boolean }
export interface TutorMsg { id: ID; role: "tutor" | "student"; text: string; level?: number; askContinue?: boolean; thinking?: boolean }
export interface PracticeState {
  problem: string; method?: string; topic: string; difficulty: number;
  lines: PracticeLine[]; tutor: TutorMsg[];
  /** Hint ladder position for the current step: 0 none yet, 1 nudge, 2 formula, 3 one step done. */
  level: number;
  hints: number; mistakes: number; fixed: number;
  status: "working" | "done"; solvedByAI?: boolean; solution?: string;
  result?: { correct: boolean; feedback: string };
  sourceDocId?: ID | null;
}

export interface QuizQuestion {
  id: ID; type: "mcq" | "written"; q: string; options?: string[]; answer: string; explanation: string;
  given?: string; correct?: boolean; feedback?: string;
}
export interface Quiz { questions: QuizQuestion[]; finishedAt?: number }
export interface Card { id: ID; front: string; back: string; due: number; interval: number; reviews: number }

export type DocKind = "note" | "chat" | "summary" | "practice" | "quiz" | "flashcards" | "sheet";
export type PageType = "blank" | "lined" | "grid" | "dotted" | "infinite";

export interface Doc {
  id: ID; kind: DocKind; title: string; subjectId: ID | null; notebookId: ID | null;
  blocks: Block[]; pageType: PageType; starred: boolean; trashed: boolean;
  createdAt: number; updatedAt: number;
  /** Which lecture materials the AI uses: null = whole subject. */
  scope?: ID[] | null;
  practice?: PracticeState;
  quiz?: Quiz;
  cards?: Card[];
}

export interface Material {
  id: ID; subjectId: ID; name: string; mime: string; size: number; blobId: ID;
  status: "reading" | "ready" | "error"; done: number; total: number; error?: string; createdAt: number;
}
export interface Chunk { id: ID; materialId: ID; subjectId: ID; page: number; text: string; embedding: number[] }
export interface StoredBlob { id: ID; data: Blob }
export interface Version { id: ID; docId: ID; at: number; title: string; blocks: Block[] }

class SmartNoteDB extends Dexie {
  subjects!: EntityTable<Subject, "id">;
  notebooks!: EntityTable<Notebook, "id">;
  docs!: EntityTable<Doc, "id">;
  materials!: EntityTable<Material, "id">;
  chunks!: EntityTable<Chunk, "id">;
  blobs!: EntityTable<StoredBlob, "id">;
  versions!: EntityTable<Version, "id">;

  constructor() {
    super("smartnote");
    this.version(1).stores({
      subjects: "id, createdAt",
      notebooks: "id, subjectId",
      docs: "id, subjectId, notebookId, kind, updatedAt, trashed, starred",
      materials: "id, subjectId",
      chunks: "id, materialId, subjectId",
      blobs: "id",
      versions: "id, docId, at",
    });
  }
}

export const db = new SmartNoteDB();

export async function putBlob(data: Blob): Promise<ID> {
  const id = uid();
  await db.blobs.add({ id, data });
  return id;
}

export async function createDoc(p: Partial<Doc> = {}): Promise<Doc> {
  const now = Date.now();
  const doc: Doc = {
    id: uid(), kind: "note", title: "Untitled note", subjectId: null, notebookId: null,
    blocks: [{ id: uid(), type: "text", text: "" }], pageType: "blank",
    starred: false, trashed: false, createdAt: now, updatedAt: now, ...p,
  };
  await db.docs.add(doc);
  return doc;
}

export async function createSubject(name: string): Promise<Subject> {
  const s: Subject = { id: uid(), name, createdAt: Date.now() };
  await db.subjects.add(s);
  return s;
}

export async function deleteSubject(id: ID) {
  await db.transaction("rw", [db.subjects, db.docs, db.materials, db.chunks, db.notebooks], async () => {
    await db.docs.where("subjectId").equals(id).modify({ trashed: true, subjectId: null });
    await db.materials.where("subjectId").equals(id).delete();
    await db.chunks.where("subjectId").equals(id).delete();
    await db.notebooks.where("subjectId").equals(id).delete();
    await db.subjects.delete(id);
  });
}

/** Plain text of a doc: typed text, recognized handwriting, AI answers. Used for search, export and AI context. */
export function docText(d: Pick<Doc, "blocks">): string {
  return d.blocks.map((b) => {
    switch (b.type) {
      case "text": return b.text;
      case "ink": return b.text ?? "";
      case "answer": return b.content;
      case "table": return b.rows.map((r) => r.join(" | ")).join("\n");
      case "link": return `${b.label} ${b.url}`;
      case "page": return [b.text, ...b.stickies.map((x) => x.text)].filter(Boolean).join("\n");
      default: return "";
    }
  }).filter(Boolean).join("\n");
}
