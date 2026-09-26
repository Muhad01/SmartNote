"use client";
import { blobToDataURL } from "./ai";
import { db, type Doc } from "./db";
import { DEVICE_ONLY, getSettings, setSettings, type Settings } from "./settings";

const FORMAT = "smartnote-backup-1";

/** Everything in one file, to keep as a backup or open on another device. The API key and pen settings stay here. */
export async function exportAll(): Promise<Blob> {
  const settings: Partial<Settings> = { ...getSettings() };
  for (const k of DEVICE_ONLY) delete settings[k];
  const blobs = await Promise.all((await db.blobs.toArray()).map(async (b) => ({ id: b.id, type: b.data.type, data: await blobToDataURL(b.data) })));
  const data = {
    format: FORMAT, exportedAt: Date.now(), settings,
    subjects: await db.subjects.toArray(), notebooks: await db.notebooks.toArray(), docs: await db.docs.toArray(),
    materials: await db.materials.toArray(), chunks: await db.chunks.toArray(), versions: await db.versions.toArray(), blobs,
  };
  return new Blob([JSON.stringify(data)], { type: "application/json" });
}

/** Merge a backup into this device. For notes changed on both, the newer one wins. */
export async function importAll(file: Blob): Promise<{ docs: number }> {
  const data = JSON.parse(await file.text());
  if (data.format !== FORMAT) throw new Error("This is not a SmartNote backup file.");
  let docs = 0;
  await db.transaction("rw", [db.subjects, db.notebooks, db.docs, db.materials, db.chunks, db.versions, db.blobs], async () => {
    await db.subjects.bulkPut(data.subjects);
    await db.notebooks.bulkPut(data.notebooks);
    for (const d of data.docs as Doc[]) {
      const cur = await db.docs.get(d.id);
      if (!cur || cur.updatedAt < d.updatedAt) { await db.docs.put(d); docs++; }
    }
    await db.materials.bulkPut(data.materials);
    await db.chunks.bulkPut(data.chunks);
    await db.versions.bulkPut(data.versions);
    for (const b of data.blobs as { id: string; type: string; data: string }[]) {
      if (await db.blobs.get(b.id)) continue;
      await db.blobs.put({ id: b.id, data: await (await fetch(b.data)).blob() });
    }
  });
  setSettings(data.settings ?? {});
  return { docs };
}

/** Remove every note, subject, upload and setting from this device. */
export async function deleteAllData() {
  await db.delete();
  localStorage.clear();
}
