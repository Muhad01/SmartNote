"use client";
// Render PDF pages to images (and read their text) in the browser with pdf.js.

export interface RenderedPage { image: Blob; w: number; h: number; text: string }

export const PAGE_WIDTH = 760;

export async function renderPdf(file: Blob, onProgress?: (done: number, total: number) => void): Promise<RenderedPage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const out: RenderedPage[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = (PAGE_WIDTH / base.width) * 2;
    const vp = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width; canvas.height = vp.height;
    await page.render({ canvas, viewport: vp }).promise;
    const image = await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), "image/jpeg", 0.85));
    const tc = await page.getTextContent();
    const text = tc.items.map((i) => ("str" in i ? i.str : "")).join(" ").replace(/\s+/g, " ").trim();
    out.push({ image, w: PAGE_WIDTH, h: Math.round(vp.height / 2), text });
    onProgress?.(n, pdf.numPages);
  }
  return out;
}
