/** OpenRussian podaci za proveru akcenta. Podeljeni su po azbuci na male fajlove,
 *  a jednom preuzet fajl ostaje u telefonu. Format opisuje alati/napravi_izvor.py. */

import type { Aspect, Forms, Gender } from "../api/types.ts";
import { fold } from "../domain/provera.ts";

export interface Entry {
  norm: string;
  accented: string;
  pos: string;
  aspect: Aspect | null;
  partner: string | null;
  gender: Gender | null;
  translation: string | null;
  missing: string[];
  forms: Forms;
}

export interface FormInfo {
  /** Svi mogući akcenti ovog oblika. */
  options: string[];
  /** Osnovne reči kojima oblik pripada. */
  lemmas: string[];
}

interface Index {
  oblici: string[];
  reci: string[];
}

/** Poslednji fajl koji počinje rečju koja nije posle tražene. */
function locate(starts: string[], norm: string): number {
  let low = 0;
  let high = starts.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (starts[middle]! <= norm) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

export class Izvor {
  private files = new Map<string, Promise<unknown>>();

  constructor(private load: (name: string) => Promise<string>) {}

  private once<T>(name: string, parse: (text: string) => T): Promise<T> {
    let file = this.files.get(name) as Promise<T> | undefined;
    if (!file) {
      file = this.load(name).then(parse);
      file.catch(() => this.files.delete(name)); // bez mreže: sledeći put pokušaj ponovo
      this.files.set(name, file);
    }
    return file;
  }

  private async part<T>(kind: keyof Index, norm: string, parse: (text: string) => Map<string, T>) {
    const index = await this.once("indeks.json", (text) => JSON.parse(text) as Index);
    const number = locate(index[kind], norm);
    return number < 0 ? undefined : (await this.once(`${kind}${number}.txt`, parse)).get(norm);
  }

  async form(word: string): Promise<FormInfo | null> {
    const line = await this.part("oblici", fold(word), (text) => new Map(text.split("\n").map((l) => [fold(l.split(/[,|]/, 1)[0]!), l])));
    if (!line) return null;
    const [options, ...lemmas] = line.split("|");
    return {
      options: options!.split(","),
      lemmas: lemmas.map((lemma) => {
        const comma = lemma.indexOf(",");
        return fold(word).slice(0, Number(lemma.slice(0, comma))) + lemma.slice(comma + 1);
      }),
    };
  }

  async entries(word: string): Promise<Entry[]> {
    const found = await this.part("reci", fold(word), (text) => {
      const entries = new Map<string, Entry[]>();
      for (const line of text.split("\n")) {
        const [norm, accented, pos, aspect, partner, gender, translation, missing, forms] = JSON.parse(line);
        const entry = { norm, accented, pos, aspect, partner, gender, translation, missing, forms } as Entry;
        entries.set(norm, [...(entries.get(norm) ?? []), entry]);
      }
      return entries;
    });
    return found ?? [];
  }
}

const FOLDER = `${import.meta.env.BASE_URL}izvor/`;

/** Prvo iz telefona, pa sa mreže. Kad stigne nova verzija podataka, stara se briše. */
export async function fromNetwork(name: string): Promise<string> {
  const cacheName = `izvor-${__IZVOR__}`;
  const url = `${FOLDER}${name}?v=${__IZVOR__}`;
  const cache = await globalThis.caches?.open(cacheName).catch(() => undefined);
  const saved = await cache?.match(url);
  if (saved) return saved.text();
  const response = await fetch(url);
  if (!response.ok) throw new Error("Podaci za akcenat nisu dostupni.");
  if (cache) {
    await cache.put(url, response.clone()).catch(() => {});
    for (const old of await caches.keys())
      if (old.startsWith("izvor-") && old !== cacheName) void caches.delete(old);
  }
  return response.text();
}
