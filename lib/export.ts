"use client";
import { toPng } from "html-to-image";
import { blobToDataURL } from "./ai";
import { db, type Doc } from "./db";
import { renderPNG } from "@/components/InkCanvas";

export function download(name: string, data: Blob) {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, "-").trim() || "note";

/** Markdown of a note. Handwriting and images are embedded as images; AI answers are quoted and labelled. */
export async function toMarkdown(doc: Doc): Promise<string> {
  const out: string[] = [`# ${doc.title}`];
  for (const b of doc.blocks) {
    if (b.type === "text" && b.text.trim()) out.push(b.text);
    if (b.type === "ink" && b.strokes.length) {
      const png = renderPNG(b.strokes);
      out.push(png ? `![${b.text ?? "handwriting"}](${png})` : "");
    }
    if (b.type === "answer" && b.content) {
      const label = `**✦ AI${b.kind !== "ask" ? " · " + b.kind : ""}**`;
      const src = b.sources.length ? `\n\nSources: ${b.sources.map((s) => s.label).join(", ")}` : "";
      out.push((`${label}\n\n${b.content}${src}`).split("\n").map((l) => "> " + l).join("\n"));
    }
    if (b.type === "image") {
      const blob = await db.blobs.get(b.blobId);
      if (blob) out.push(`![${b.caption ?? "image"}](${await blobToDataURL(blob.data)})`);
    }
    if (b.type === "table" && b.rows.length) {
      const [head, ...rest] = b.rows;
      out.push([`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rest.map((r) => `| ${r.join(" | ")} |`)].join("\n"));
    }
    if (b.type === "link") out.push(`[${b.label || b.url}](${b.url})`);
    if (b.type === "audio") out.push(`*Audio: ${b.name}*`);
  }
  return out.filter(Boolean).join("\n\n") + "\n";
}

export async function exportMarkdown(doc: Doc) {
  download(`${safe(doc.title)}.md`, new Blob([await toMarkdown(doc)], { type: "text/markdown" }));
}

export async function exportPNG(el: HTMLElement, doc: Doc) {
  const bg = getComputedStyle(el).backgroundColor;
  const url = await toPng(el, { pixelRatio: 2, backgroundColor: bg, filter: (n) => !(n instanceof HTMLElement && n.classList.contains("no-print")) });
  download(`${safe(doc.title)}.png`, await (await fetch(url)).blob());
}

/** PDF through the browser's print dialog (Save as PDF). Print CSS hides the app chrome and keeps ink and answers. */
export function exportPDF() {
  window.print();
}

/** Send a note: the system share sheet where there is one, otherwise a Markdown download. */
export async function shareDoc(doc: Doc) {
  const md = await toMarkdown(doc);
  const file = new File([md], `${safe(doc.title)}.md`, { type: "text/markdown" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ title: doc.title, files: [file] }); return; } catch { return; }
  }
  download(file.name, file);
}
