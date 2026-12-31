/** Plan časa je običan kod: model dobija gotov plan i bira samo kako da ga izvede. */

import type { Situation, StartRequest } from "../api/types.ts";
import { LESSONS, type Progress, STORIES, type Story } from "./gradivo.ts";
import { stripMarks } from "./provera.ts";
import { type PlanSituation, SITUATIONS } from "./situacije.ts";
import tutor from "./tutor.md?raw";

/** Potvrđena reč iz rečnika, poređana od najnovije. */
export interface KnownWord {
  accented: string;
  translation: string;
  lesson: { id: number; held_on: string | null } | null;
}

export interface Plan {
  title: string;
  situation: PlanSituation | null;
  story: Story | null;
  words: Pick<KnownWord, "accented" | "translation">[];
  reason: string;
}

const MAX_WORDS = 10;

/** Prvo reči sa poslednjeg časa, pa ostale. */
function pickWords(words: KnownWord[]): KnownWord[] {
  const dates = words.flatMap(({ lesson }) => (lesson?.held_on ? [lesson as { id: number; held_on: string }] : []));
  const latest = dates.toSorted((a, b) => b.held_on.localeCompare(a.held_on) || b.id - a.id)[0]?.id;
  const isLatest = (word: KnownWord) => latest !== undefined && word.lesson?.id === latest;
  return [...words.filter(isLatest), ...words.filter((word) => !isLatest(word))].slice(0, MAX_WORDS);
}

/** Reči iz završene lekcije idu prve, jer su baš za ovu situaciju. */
function wordsFor({ id }: PlanSituation, words: KnownWord[], done: Progress): Plan["words"] {
  const lesson = done.lessons.includes(id) ? LESSONS.find((item) => item.id === id) : undefined;
  const learned = (lesson?.words ?? []).map(([accented, translation]) => ({ accented, translation }));
  return [...learned, ...pickWords(words)].slice(0, MAX_WORDS);
}

export function makePlan(
  request: StartRequest,
  known: KnownWord[],
  practised: Map<string, number>,
  done: Progress = { lessons: [], stories: [] },
): Plan {
  if (request.mode === "uloga") {
    const situation = SITUATIONS.find(({ id }) => id === request.situation);
    if (!situation) throw new Error("Ova situacija ne postoji.");
    const { title } = situation;
    return { title, situation, story: null, words: wordsFor(situation, known, done), reason: `Izabrao si: ${title}.` };
  }
  if (request.mode === "prica") {
    const story = STORIES.find(({ id }) => id === request.story);
    if (!story) throw new Error("Ova priča ne postoji.");
    const title = `Priča: ${story.title_sr}`;
    return { title, situation: null, story, words: pickWords(known), reason: `Pričate o priči „${story.title_sr}“.` };
  }
  if (request.mode === "slobodno")
    return {
      title: "Slobodan razgovor",
      situation: null,
      story: null,
      words: pickWords(known),
      reason: "Ti biraš temu, a tutor ubacuje reči koje učiš.",
    };

  // Najmanje vežbana situacija, a među jednakima prva na mapi.
  const times = ({ id }: Situation) => practised.get(id) ?? 0;
  const situation = SITUATIONS.reduce((best, next) => (times(next) < times(best) ? next : best));
  const why = times(situation) === 0 ? "jer je to još nismo vežbali" : "jer si je najmanje vežbao";
  return {
    title: situation.title,
    situation,
    story: null,
    words: wordsFor(situation, known, done),
    reason: `Danas radimo „${situation.title}“, ${why}.`,
  };
}

/** Kratko, jer se naplaćuje pri svakoj replici. */
export function instruction({ situation, story, words }: Plan, mode: StartRequest["mode"]): string {
  const lines = situation
    ? [
        `- Тема: ${situation.title}. Цель: ${situation.goal}`,
        `- Твоя роль в сцене: ${situation.role}. ${
          mode === "uloga" ? "Начни эту сцену сразу." : "Поздоровайся, коротко назови тему и веди урок."
        }`,
        `- Фразы: ${situation.phrases.map(stripMarks).join("; ")}`,
      ]
    : story
      ? [
          `- Ученик прочитал этот рассказ: ${stripMarks(story.text.map(([ru]) => ru).join(" "))}`,
          "- Поздоровайся и поговори с ним об этом рассказе: по одному простому вопросу, сначала что случилось, потом что он думает.",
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
