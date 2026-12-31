import type { Progress } from "../domain/gradivo.ts";
import type { Baza } from "./baza.ts";

const ID = 2; // u istoj tabeli je pod brojem 1 red sa ključem i podešavanjima

export async function readProgress(baza: Baza): Promise<Progress> {
  const row = await baza.get<Partial<Progress>>("stanje", ID);
  return { lessons: row?.lessons ?? [], stories: row?.stories ?? [] };
}

export async function writeProgress(baza: Baza, progress: Progress): Promise<void> {
  await baza.put("stanje", { id: ID, lessons: progress.lessons, stories: progress.stories });
}

export async function markDone(baza: Baza, kind: keyof Progress, id: string): Promise<void> {
  const progress = await readProgress(baza);
  await writeProgress(baza, { ...progress, [kind]: [...new Set([...progress[kind], id])] });
}
