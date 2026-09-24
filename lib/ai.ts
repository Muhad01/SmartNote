"use client";
import { getSettings } from "./settings";

export type Part = { type: "text"; text: string } | { type: "image_url"; image_url: string };
export interface Msg { role: "system" | "user" | "assistant"; content: string | Part[] }

export class AIError extends Error {}

const USAGE = "smartnote.usage";
export interface Usage { month: string; requests: number; tokens: number }
export function getUsage(): Usage {
  const month = new Date().toISOString().slice(0, 7);
  try { const u = JSON.parse(localStorage.getItem(USAGE) || "null"); if (u?.month === month) return u; } catch {}
  return { month, requests: 0, tokens: 0 };
}
function count() {
  const u = getUsage();
  localStorage.setItem(USAGE, JSON.stringify({ ...u, requests: u.requests + 1 }));
}
function addTokens(n: number) {
  const u = getUsage();
  localStorage.setItem(USAGE, JSON.stringify({ ...u, tokens: u.tokens + n }));
}

function key() {
  const k = getSettings().apiKey;
  if (!k) throw new AIError("Add your Mistral API key in Settings to use AI features.");
  return k;
}

async function post(path: string, body: unknown, signal?: AbortSignal) {
  if (typeof navigator !== "undefined" && !navigator.onLine) throw new AIError("You are offline. AI features need internet.");
  const res = await fetch(`/api/mistral/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-mistral-key": key() },
    body: JSON.stringify(body),
    signal,
  });
  if (res.ok) count();
  if (!res.ok) {
    let msg = `AI request failed (${res.status})`;
    try { const j = await res.json(); msg = j.message || j.error?.message || j.error || (typeof j.detail === "string" ? j.detail : j.detail?.[0]?.msg) || msg; } catch {}
    throw new AIError(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return res;
}

/** Chat completion. Streams tokens to onToken when given; returns the full text. */
export async function chat(
  messages: Msg[],
  opts: { model?: string; onToken?: (full: string) => void; signal?: AbortSignal; json?: boolean; temperature?: number } = {},
): Promise<string> {
  const hasImage = messages.some((m) => Array.isArray(m.content) && m.content.some((p) => p.type === "image_url"));
  const s = getSettings();
  const model = opts.model ?? (hasImage ? s.visionModel : s.model);
  const stream = !!opts.onToken;
  const res = await post("chat/completions", {
    model, messages, stream,
    temperature: opts.temperature ?? 0.3,
    ...(opts.json ? { response_format: { type: "json_object" } } : {}),
  }, opts.signal);

  if (!stream) {
    const j = await res.json();
    if (j.usage?.total_tokens) addTokens(j.usage.total_tokens);
    return j.choices?.[0]?.message?.content ?? "";
  }
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "", full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const data = t.slice(5).trim();
      if (data === "[DONE]") continue;
      try {
        const chunk = JSON.parse(data);
        if (chunk.usage?.total_tokens) addTokens(chunk.usage.total_tokens);
        const delta = chunk.choices?.[0]?.delta?.content;
        if (delta) { full += delta; opts.onToken!(full); }
      } catch {}
    }
  }
  return full;
}

/** Ask for a JSON object and parse it. */
export async function chatJSON<T>(messages: Msg[], opts: { model?: string; signal?: AbortSignal } = {}): Promise<T> {
  const text = await chat(messages, { ...opts, json: true, temperature: 0.2 });
  try { return JSON.parse(text) as T; }
  catch { throw new AIError("The AI returned an unreadable answer. Try again."); }
}

export async function embed(texts: string[]): Promise<number[][]> {
  const res = await post("embeddings", { model: "mistral-embed", input: texts });
  const j = await res.json();
  return j.data.map((d: { embedding: number[] }) => d.embedding);
}

export function blobToDataURL(b: Blob): Promise<string> {
  return new Promise((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => fail(r.error);
    r.readAsDataURL(b);
  });
}

/** Mistral OCR: returns markdown per page. Handles PDFs, images and office documents, scanned or not. */
export async function ocr(file: Blob, name: string): Promise<string[]> {
  const url = await blobToDataURL(file);
  const isImage = file.type.startsWith("image/");
  const res = await post("ocr", {
    model: "mistral-ocr-latest",
    document: isImage ? { type: "image_url", image_url: url } : { type: "document_url", document_url: url, document_name: name },
  });
  const j = await res.json();
  return (j.pages ?? []).map((p: { markdown: string }) => p.markdown ?? "");
}

/** Read text from an image (handwriting, photo, screenshot). Math comes back as LaTeX. */
export async function recognize(image: string): Promise<string> {
  const text = await chat([
    { role: "system", content: "Transcribe the handwriting or text in the image exactly. Write math as LaTeX between $ signs. Return only the transcription, nothing else. If the image is empty, return an empty string." },
    { role: "user", content: [{ type: "image_url", image_url: image }] },
  ], { temperature: 0 });
  return text.trim();
}
