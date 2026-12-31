/** Koje reči iz teksta vredi da same uđu u rečnik. Kad nije jasno koja je reč, ne nagađa. */

import type { Suggestion } from "../api/types.ts";
import { countVowels, fold, stripMarks, tokens } from "./provera.ts";

/** Zamenice, predlozi, veznici i rečce. Ima ih u svakoj rečenici, pa bi zatrpali rečnik. */
const SITNE = new Set(
  `я ты он она оно мы вы они меня тебя его ее нас вас их мне тебе ему ей нам вам им мной тобой нами вами ими себя себе
  мой твой свой наш ваш этот тот это весь все сам самый такой так который какой каков никой кто что чей ничего ничто
  и а но да или ли же не ни бы если чтобы что как то вот уж ну ой ах мяу
  в во на с со к ко у о об от до из за по под при над для без про через между перед
  быть есть нет будет один двух`
    .split(/\s+/)
    .map(fold),
);

/** Oblici koje izvor vodi i kao zasebnu reč sa sasvim drugim značenjem (службы su i pomoćne zgrade). */
const VARLJIVE = new Set(["службы", "лена"]);

/** Reči iz teksta, svaka jednom. Ime usred rečenice preskače: Лена nije лён. */
export function pomenute(text: string): string[] {
  const sentences = text.split(/[.!?…«»„“\n]+/).map(tokens);
  const veliko = (token: string) => /^\*?[А-ЯЁ]/.test(token);
  const names = new Set(sentences.flatMap((words) => words.slice(1).filter(veliko).map(fold)));
  const skip = (token: string) =>
    stripMarks(token).length < 2 || [SITNE, VARLJIVE, names].some((words) => words.has(fold(token)));
  return [
    ...new Set(
      sentences
        .flat()
        .filter((token) => !skip(token))
        .map((token) => token.toLowerCase()),
    ),
  ];
}

// "знать" je i glagol i imenica (plemstvo), a u razgovoru je skoro uvek ono što je ovde prvo.
const REDOSLED = ["glagol", "izraz", "pridev", "imenica"];

/** Bira osnovnu reč za oblik iz teksta, ili null kad ih ima više, a ne zna se koja je. */
export function izaberi(form: string, found: Suggestion[]): Suggestion | null {
  const forms = (item: Suggestion) => [item.accented, ...item.accented_variants, ...Object.values(item.forms).flat()];
  // Akcenat razlikuje з*а*мок i зам*о*к.
  const accented = form.includes("*")
    ? found.filter((item) => forms(item).some((text) => text.toLowerCase() === form))
    : [];
  const left = accented.length ? accented : found;
  const exact = left.filter((item) => fold(item.accented) === fold(form));
  const spelled = exact.filter((item) => stripMarks(item.accented).toLowerCase() === stripMarks(form));
  const best = spelled.length ? spelled : left;
  const rank = (item: Suggestion) => REDOSLED.indexOf(item.pos ?? "izraz");
  const first = Math.min(...best.map(rank));
  const chosen = spelled.length ? best.filter((item) => rank(item) === first) : best;
  return chosen.length === 1 && !SITNE.has(fold(chosen[0]!.accented)) ? chosen[0]! : null;
}

/** Izvor ume da navede i deset značenja. Prva tri su dovoljna. */
export const znacenja = (translation: string | null): string[] =>
  (translation ?? "")
    .split(/[,;](?![^(]*\))/)
    .map((text) => text.trim())
    .filter((text) => text && !/[а-яё]/i.test(text)) // „Adjective of лев“ nije prevod
    .slice(0, 3);

/** Jedna reč, a ne izraz od više njih. */
export const jednaRec = (text: string) => tokens(text).length === 1 && countVowels(text) > 0;
