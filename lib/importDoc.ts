"use client";
import { ocr, recognize, blobToDataURL } from "./ai";
import { putBlob, uid, type ID, type PageBlock } from "./db";
import { PAGE_WIDTH, renderPdf } from "./pdf";
import { addMaterial } from "./rag";
import { getSettings } from "./settings";

export const IMPORT_ACCEPT = ".pdf,.ppt,.pptx,.doc,.docx,image/*";

function page(file: string, n: number, p: Partial<PageBlock>): PageBlock {
  return { id: uid(), type: "page", file, page: n, w: PAGE_WIDTH, h: 983, text: "", right: 0, bottom: 0, marginStyle: "lined", strokes: [], stickies: [], ...p };
}

async function imageSize(blob: Blob) {
  const bmp = await createImageBitmap(blob);
  const r = { w: PAGE_WIDTH, h: Math.round((bmp.height / bmp.width) * PAGE_WIDTH) };
  bmp.close();
  return r;
}

/**
 * Turn a PDF, slide deck, Word file or image into page blocks for annotation.
 * PDFs and images show as they look; slides and Word files are read with Mistral OCR and shown as text pages.
 * Inside a subject the file also goes into Lectures & Materials, so answers cite its pages.
 */
export async function importPages(file: File, subjectId: ID | null, onProgress?: (msg: string) => void): Promise<PageBlock[]> {
  const materialId = subjectId ? await addMaterial(subjectId, file) : undefined;
  const hasKey = !!getSettings().apiKey;
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);

  if (isPdf) {
    let pages;
    try { pages = await renderPdf(file, (d, t) => onProgress?.(`Opening ${file.name}… ${d}/${t} pages`)); }
    catch { throw new Error(`Could not open ${file.name}. The PDF may be damaged or password-protected.`); }
    let texts = pages.map((p) => p.text);
    if (hasKey && texts.every((t) => !t)) {
      onProgress?.(`Reading scanned pages…`);
      try { texts = await ocr(file, file.name); } catch {}
    }
    return Promise.all(pages.map(async (p, i) => page(file.name, i + 1, { w: p.w, h: p.h, imageId: await putBlob(p.image), text: texts[i] ?? "", materialId })));
  }

  if (file.type.startsWith("image/")) {
    const { w, h } = await imageSize(file);
    let text = "";
    if (hasKey) { onProgress?.("Reading the image…"); try { text = await recognize(await blobToDataURL(file)); } catch {} }
    return [page(file.name, 1, { w, h, imageId: await putBlob(file), text, materialId })];
  }

  if (!hasKey) throw new Error("Slides and Word files are read with the AI. Add your Mistral API key in Settings, or export the file as PDF.");
  onProgress?.(`Reading ${file.name}…`);
  const texts = await ocr(file, file.name);
  const slides = /\.pptx?$/i.test(file.name);
  return texts.map((t, i) => page(file.name, i + 1, { h: slides ? 428 : 983, text: t, materialId }));
}
