/** Lekcije i priče. Svaki ruski tekst nosi akcenat, a test ga poredi sa izvorom. */

import lekcije from "./lekcije.json";
import price from "./price.json";
import { SITUATIONS } from "./situacije.ts";

/** Ruski tekst, pa srpski prevod. */
export type Pair = [ru: string, sr: string];

export interface Lesson {
  /** Isto kao situacija koju lekcija priprema. */
  id: string;
  title: string;
  topic: string;
  text: string[];
  words: Pair[];
  examples: Pair[];
  /** Prvi ponuđeni odgovor je tačan, a ekran ih meša. */
  quiz: { question: string; options: string[] }[];
}

export interface Story {
  id: string;
  title: string;
  title_sr: string;
  level: string;
  /** "AI" ili ime pisca. */
  author: string;
  text: Pair[];
}

export const LESSONS: Lesson[] = SITUATIONS.map(({ id, title }) => ({
  ...(lekcije as unknown as Omit<Lesson, "title">[]).find((lesson) => lesson.id === id)!,
  title,
}));

export const STORIES = price as unknown as Story[];

/** Šta sam završio, po id-ju. */
export interface Progress {
  lessons: string[];
  stories: string[];
}

/** Prva nezavršena po redu, ili null kad je sve gotovo. */
export const next = <T extends { id: string }>(items: T[], done: string[]): T | null =>
  items.find(({ id }) => !done.includes(id)) ?? null;
