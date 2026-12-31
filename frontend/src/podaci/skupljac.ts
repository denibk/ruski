/** Reči iz lekcija, priča i razgovora same ulaze u rečnik.
 *
 *  Šta treba pokupiti prvo se zapiše, a briše se tek kad reči uđu. Zato ništa ne
 *  propada kad nema interneta ili kad se aplikacija zatvori usred razgovora. */

import type { Progress } from "../domain/gradivo.ts";
import { LESSONS, type Pair, STORIES } from "../domain/gradivo.ts";
import type { Word } from "../api/types.ts";
import type { Baza } from "./baza.ts";
import type { Recnik, WordRow } from "./recnik.ts";

/** Odakle je reč: "lessons:upoznavanje", "stories:repa" ili "razgovor:5". */
export type Poreklo = `${keyof Progress | "razgovor"}:${string}`;

interface Stanje {
  ceka: Poreklo[];
  /** Reči koje sam obrisao. Ne vraćaju se same. */
  obrisane: string[];
}

const ID = 3; // pod 1 je ključ, a pod 2 napredak

export async function readSkupljeno(baza: Baza): Promise<Stanje> {
  const row = await baza.get<Partial<Stanje>>("stanje", ID);
  return { ceka: row?.ceka ?? [], obrisane: row?.obrisane ?? [] };
}

export const writeSkupljeno = async (baza: Baza, stanje: Stanje): Promise<void> =>
  void (await baza.put("stanje", { id: ID, ...stanje }));

export class Skupljac {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private baza: Baza,
    private recnik: Recnik,
    /** Replike završenog razgovora, ili null dok još traje. */
    private replike: (id: number, pokretanje: boolean) => Promise<string[] | null>,
  ) {}

  /** Jedno po jedno, da ista reč ne uđe dva puta. */
  private red<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work);
    this.queue = next.catch(() => {});
    return next;
  }

  private async izmeni(change: (stanje: Stanje) => Stanje) {
    await writeSkupljeno(this.baza, change(await readSkupljeno(this.baza)));
  }

  zapisi = (poreklo: Poreklo) =>
    this.red(() => this.izmeni((old) => ({ ...old, ceka: [...new Set([...old.ceka, poreklo])] })));

  obrisi = (id: number) =>
    this.red(async () => {
      const row = await this.baza.get<WordRow>("reci", id);
      if (row) await this.izmeni((old) => ({ ...old, obrisane: [...new Set([...old.obrisane, row.accented])] }));
      await this.baza.remove("reci", id);
    });

  private async pokupi(poreklo: Poreklo, pokretanje: boolean) {
    const { ceka, obrisane } = await readSkupljeno(this.baza);
    if (!ceka.includes(poreklo)) return;
    const [kind, id] = [poreklo.slice(0, poreklo.indexOf(":")), poreklo.slice(poreklo.indexOf(":") + 1)];
    let pairs: Pair[] = [];
    let texts: string[] = [];
    let source: Word["source"] = "razgovor";
    if (kind === "lessons") {
      const lesson = LESSONS.find((item) => item.id === id);
      [pairs, texts, source] = [lesson?.words ?? [], lesson?.examples.map(([ru]) => ru) ?? [], "lekcija"];
    } else if (kind === "stories") {
      const story = STORIES.find((item) => item.id === id);
      [texts, source] = [story?.text.map(([ru]) => ru) ?? [], "priča"];
    } else {
      const said = await this.replike(Number(id), pokretanje);
      if (!said) return;
      texts = said;
    }
    await this.recnik.pokupi(pairs, texts, source, poreklo, obrisane);
    await this.izmeni((old) => ({ ...old, ceka: old.ceka.filter((item) => item !== poreklo) }));
  }

  /** Reči koje su ušle odavde, i kad se ekran otvori ponovo. */
  skupi = (poreklo: Poreklo) =>
    this.red(async () => {
      await this.pokupi(poreklo, false);
      return this.recnik.odakle(poreklo);
    });

  /** Pri pokretanju: ono što je prošli put ostalo. Tada nijedan razgovor ne traje. */
  skupiZaostalo = async () => {
    for (const poreklo of (await readSkupljeno(this.baza)).ceka)
      await this.red(() => this.pokupi(poreklo, true)).catch(() => {}); // bez interneta čeka sledeći put
  };
}
