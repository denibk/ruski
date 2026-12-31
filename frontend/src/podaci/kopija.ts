import { ApiError } from "../api/error.ts";
import type { Baza } from "./baza.ts";
import { readProgress, writeProgress } from "./napredak.ts";
import { readSkupljeno, writeSkupljeno } from "./skupljac.ts";

const CONTENT = ["reci", "lekcije", "razgovori"] as const;

/** Sve osim Gemini ključa: fajl se šalje kroz druge aplikacije, a ključ ne sme sa njim. */
export async function makeBackup(baza: Baza): Promise<string> {
  const content = await Promise.all(CONTENT.map((store) => baza.all(store)));
  return JSON.stringify({
    aplikacija: "ruski",
    verzija: 1,
    napravljeno: new Date().toISOString(),
    napredak: await readProgress(baza),
    obrisane: (await readSkupljeno(baza)).obrisane,
    ...Object.fromEntries(CONTENT.map((store, i) => [store, content[i]])),
  });
}

/** Zamenjuje ceo sadržaj. Pogrešan fajl se odbija pre nego što se bilo šta promeni. */
export async function restoreBackup(baza: Baza, text: string): Promise<{ words: number }> {
  let file: Record<string, unknown> = {};
  try {
    file = JSON.parse(text);
  } catch {
    // isto kao pogrešan fajl
  }
  const valid = (rows: unknown): rows is { id: number }[] =>
    Array.isArray(rows) && rows.every((row) => Number.isInteger(row?.id));
  if (file?.aplikacija !== "ruski" || file.verzija !== 1 || !CONTENT.every((store) => valid(file[store])))
    throw new ApiError("Ovo nije kopija iz ove aplikacije. Ništa nije promenjeno.");
  await baza.replace(Object.fromEntries(CONTENT.map((store) => [store, file[store] as object[]])));
  // Kopije iz prve verzije nemaju napredak.
  const { lessons, stories } = (file.napredak ?? {}) as Record<string, unknown>;
  const ids = (value: unknown) => (Array.isArray(value) ? value.filter((id) => typeof id === "string") : []);
  await writeProgress(baza, { lessons: ids(lessons), stories: ids(stories) });
  await writeSkupljeno(baza, { ceka: [], obrisane: ids(file.obrisane) });
  return { words: (file.reci as object[]).length };
}
