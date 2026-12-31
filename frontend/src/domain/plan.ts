/** Plan časa je običan kod: model dobija gotov plan i bira samo kako da ga izvede. */

import type { Situation, StartRequest } from "../api/types.ts";
import { stripMarks } from "./provera.ts";
import data from "./situacije.json";
import tutor from "./tutor.md?raw";

export interface PlanSituation extends Situation {
  /** Uloga tutora, na ruskom, samo za uputstvo. */
  role: string;
}

/** Potvrđena reč iz rečnika, poređana od najnovije. */
export interface KnownWord {
  accented: string;
  translation: string;
  lesson: { id: number; held_on: string | null } | null;
}

export interface Plan {
  situation: PlanSituation | null;
  words: KnownWord[];
  reason: string;
}

export const SITUATIONS: PlanSituation[] = data;
const MAX_WORDS = 10;

/** Prvo reči sa poslednjeg časa, pa ostale. */
function pickWords(words: KnownWord[]): KnownWord[] {
  const dates = words.flatMap(({ lesson }) => (lesson?.held_on ? [lesson as { id: number; held_on: string }] : []));
  const latest = dates.toSorted((a, b) => b.held_on.localeCompare(a.held_on) || b.id - a.id)[0]?.id;
  const isLatest = (word: KnownWord) => latest !== undefined && word.lesson?.id === latest;
  return [...words.filter(isLatest), ...words.filter((word) => !isLatest(word))].slice(0, MAX_WORDS);
}

export function makePlan(request: StartRequest, known: KnownWord[], practised: Map<string, number>): Plan {
  const words = pickWords(known);
  if (request.mode === "uloga") {
    const situation = SITUATIONS.find(({ id }) => id === request.situation);
    if (!situation) throw new Error("Ova situacija ne postoji.");
    return { situation, words, reason: `Izabrao si: ${situation.title}.` };
  }
  if (request.mode === "slobodno")
    return { situation: null, words, reason: "Ti biraš temu, a tutor ubacuje reči koje učiš." };

  // Najmanje vežbana situacija, a među jednakima prva na mapi.
  const times = ({ id }: Situation) => practised.get(id) ?? 0;
  const situation = SITUATIONS.reduce((best, next) => (times(next) < times(best) ? next : best));
  const why = times(situation) === 0 ? "jer je to još nismo vežbali" : "jer si je najmanje vežbao";
  return { situation, words, reason: `Danas radimo „${situation.title}“, ${why}.` };
}

/** Kratko, jer se naplaćuje pri svakoj replici. */
export function instruction({ situation, words }: Plan, mode: StartRequest["mode"]): string {
  const lines = situation
    ? [
        `- Тема: ${situation.title}. Цель: ${situation.goal}`,
        `- Твоя роль в сцене: ${situation.role}. ${
          mode === "uloga" ? "Начни эту сцену сразу." : "Поздоровайся, коротко назови тему и веди урок."
        }`,
        `- Фразы: ${situation.phrases.map(stripMarks).join("; ")}`,
      ]
    : ["- Свободный разговор. Поздоровайся и спроси, о чём он хочет поговорить."];
  if (words.length)
    lines.push(
      `- Слова, которые он учит, используй их: ${words
        .map(({ accented, translation }) => `${stripMarks(accented)} (${translation})`)
        .join(", ")}`,
    );
  return tutor.replace("{plan}", () => lines.join("\n"));
}
