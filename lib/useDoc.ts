"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { db, docText, uid, type AnswerKind, type Block, type Detail, type Doc, type ID } from "./db";
import { answer, rewrite, type AnswerInput } from "./answer";
import type { Msg } from "./ai";
import { getSettings } from "./settings";

type AnswerBlock = Extract<Block, { type: "answer" }>;
const VERSION_EVERY = 5 * 60 * 1000;

export interface AskOptions {
  kind: AnswerKind; question: string; afterId?: ID; forBlock?: ID; image?: string;
  method?: string; detail?: Detail; history?: Msg[]; extra?: string;
}

/**
 * One note/chat document: local state, auto-save, undo/redo, version history, and the AI runner.
 * Notes and chats are the same document seen two ways, so switching Chat ↔ Note keeps the context.
 */
export function useDoc(id: ID) {
  const [doc, setDoc] = useState<Doc | null | undefined>(undefined);
  const blocks = useRef<Block[]>([]);
  const [, render] = useState(0);
  const past = useRef<Block[][]>([]);
  const future = useRef<Block[][]>([]);
  const lastRecord = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const meta = useRef<Doc | null>(null);
  const controllers = useRef(new Map<ID, AbortController>());

  useEffect(() => {
    let live = true;
    db.docs.get(id).then((d) => {
      if (!live) return;
      meta.current = d ?? null;
      // An answer left unfinished by a reload or a closed tab.
      blocks.current = (d?.blocks ?? []).map((b) => (b.type === "answer" && b.status === "thinking"
        ? { ...b, status: "error" as const, content: b.content || "Interrupted. Tap Regenerate." } : b));
      past.current = []; future.current = [];
      setDoc(d ?? null);
    });
    return () => {
      live = false;
      controllers.current.forEach((c) => c.abort());
      if (pending.current) void saveNow();
    };
  }, [id]);

  const pending = useRef(false);
  async function saveNow() {
    pending.current = false;
    {
      const m = meta.current;
      if (!m) return;
      const now = Date.now();
      // Answers still being written are saved as they stand; a reload shows them as unfinished.
      await db.docs.update(m.id, { blocks: blocks.current, title: m.title, pageType: m.pageType, scope: m.scope ?? null, updatedAt: now });
      const last = await db.versions.where("docId").equals(m.id).last();
      if (!last || now - last.at > VERSION_EVERY) {
        await db.versions.add({ id: uid(), docId: m.id, at: now, title: m.title, blocks: blocks.current });
      }
    }
  }

  const save = useCallback(() => {
    clearTimeout(saveTimer.current);
    pending.current = true;
    saveTimer.current = setTimeout(saveNow, 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Change blocks. record=false for AI streaming, so undo skips token-by-token states. */
  const update = useCallback((fn: (b: Block[]) => Block[], record = true) => {
    const prev = blocks.current;
    const next = fn(prev);
    if (next === prev) return;
    if (record) {
      const now = Date.now();
      if (now - lastRecord.current > 800) { past.current.push(prev); if (past.current.length > 500) past.current.shift(); }
      lastRecord.current = now;
      future.current = [];
    }
    blocks.current = next;
    render((n) => n + 1);
    save();
  }, [save]);

  const setMeta = useCallback((patch: Partial<Doc>) => {
    if (!meta.current) return;
    meta.current = { ...meta.current, ...patch };
    setDoc(meta.current);
    save();
  }, [save]);

  const undo = useCallback(() => {
    const p = past.current.pop();
    if (!p) return;
    future.current.push(blocks.current);
    blocks.current = p; lastRecord.current = 0;
    render((n) => n + 1); save();
  }, [save]);

  const redo = useCallback(() => {
    const f = future.current.pop();
    if (!f) return;
    past.current.push(blocks.current);
    blocks.current = f;
    render((n) => n + 1); save();
  }, [save]);

  const patchBlock = useCallback((bid: ID, patch: Partial<Block>, record = false) => {
    update((bs) => bs.map((b) => (b.id === bid ? ({ ...b, ...patch } as Block) : b)), record);
  }, [update]);

  /** Fill an answer block by running the AI. */
  const run = useCallback(async (bid: ID, input: Omit<AnswerInput, "onToken" | "signal" | "subjectId" | "scope" | "pageContext">) => {
    controllers.current.get(bid)?.abort();
    const ctl = new AbortController();
    controllers.current.set(bid, ctl);
    patchBlock(bid, { status: "thinking", content: "", sources: [], verify: undefined, offSource: undefined });
    try {
      const m = meta.current!;
      const res = await answer({
        ...input, subjectId: m.subjectId, scope: m.scope ?? null,
        pageContext: docText({ blocks: blocks.current.filter((b) => b.id !== bid) }),
        signal: ctl.signal,
        onToken: (t) => patchBlock(bid, { content: t }),
      });
      patchBlock(bid, { ...res, status: "done" });
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      patchBlock(bid, { status: "error", content: (e as Error).message });
    } finally {
      controllers.current.delete(bid);
    }
  }, [patchBlock]);

  /** Insert a new answer block (after afterId, or at the end) and fill it. */
  const ask = useCallback((o: AskOptions) => {
    const b: AnswerBlock = {
      id: uid(), type: "answer", kind: o.kind, question: o.question, content: "", sources: [],
      detail: o.detail ?? getSettings().detail, status: "thinking", forBlock: o.forBlock, method: o.method,
    };
    update((bs) => {
      if (!o.afterId) return [...bs, b];
      let i = bs.findIndex((x) => x.id === o.afterId);
      if (i < 0) return [...bs, b];
      // Place after the block and any answers already under it.
      while (i + 1 < bs.length && bs[i + 1].type === "answer" && (bs[i + 1] as AnswerBlock).forBlock === (o.forBlock ?? o.afterId)) i++;
      return [...bs.slice(0, i + 1), b, ...bs.slice(i + 1)];
    });
    void run(b.id, { kind: o.kind, question: o.question, image: o.image, method: o.method, detail: b.detail, history: o.history, extra: o.extra });
    return b.id;
  }, [update, run]);

  const reshape = useCallback(async (b: AnswerBlock, how: string) => {
    const before = b.content;
    patchBlock(b.id, { status: "thinking" }, true);
    try {
      const t = await rewrite(before, how, (t) => patchBlock(b.id, { content: t }));
      patchBlock(b.id, { content: t, status: "done" });
    } catch (e) {
      patchBlock(b.id, { content: before, status: "done" });
      alert((e as Error).message);
    }
  }, [patchBlock]);

  return {
    doc, blocks: blocks.current, getBlocks: () => blocks.current, update, patchBlock, setMeta, undo, redo,
    canUndo: past.current.length > 0, canRedo: future.current.length > 0,
    ask, run, reshape,
    stop: (bid: ID) => controllers.current.get(bid)?.abort(),
  };
}

export type DocApi = ReturnType<typeof useDoc>;
