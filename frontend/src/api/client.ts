/** Sve što ekrani mogu da urade sa podacima. Servera nema: podaci su u telefonu. */

import { type Baza, PhoneBaza } from "../podaci/baza.ts";
import { fromNetwork, Izvor } from "../podaci/izvor.ts";
import { makeBackup, restoreBackup } from "../podaci/kopija.ts";
import { markDone, readProgress } from "../podaci/napredak.ts";
import { Razgovori } from "../podaci/razgovori.ts";
import { Recnik } from "../podaci/recnik.ts";
import { connectionFor } from "../voice/token.ts";
import type { Progress } from "../domain/gradivo.ts";
import type { Lesson } from "./types.ts";

export { ApiError } from "./error.ts";

export function createApi(baza: Baza, izvor: Izvor, connect = connectionFor) {
  const recnik = new Recnik(baza, izvor);
  const razgovori = new Razgovori(baza, recnik, connect);
  return {
    words: recnik.search.bind(recnik),
    word: recnik.word.bind(recnik),
    check: recnik.check.bind(recnik),
    save: recnik.save.bind(recnik),
    remove: (id: number) => baza.remove("reci", id),
    suggest: recnik.suggest,
    accentText: recnik.accentText.bind(recnik),
    lookup: recnik.lookup.bind(recnik),
    csv: recnik.csv.bind(recnik),
    lessons: async () =>
      (await baza.all<Lesson>("lekcije")).sort(
        (a, b) => (b.held_on ?? "").localeCompare(a.held_on ?? "") || b.id - a.id,
      ),
    addLesson: async (lesson: Omit<Lesson, "id">): Promise<Lesson> => ({ ...lesson, id: await baza.put("lekcije", lesson) }),
    home: razgovori.home.bind(razgovori),
    startConversation: razgovori.start.bind(razgovori),
    resumeConversation: razgovori.resume.bind(razgovori),
    saveProgress: razgovori.progress.bind(razgovori),
    conversation: razgovori.conversation.bind(razgovori),
    settings: razgovori.settings.bind(razgovori),
    saveSettings: razgovori.saveSettings.bind(razgovori),
    saveKey: razgovori.saveKey.bind(razgovori),
    progress: () => readProgress(baza),
    markDone: (kind: keyof Progress, id: string) => markDone(baza, kind, id),
    backup: () => makeBackup(baza),
    restore: (text: string) => restoreBackup(baza, text),
  };
}

export const api = createApi(new PhoneBaza(), new Izvor(fromNetwork));
