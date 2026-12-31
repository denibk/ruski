/** Pravila za akcenat, konjugaciju i celu reč. Ne zna ni za čuvanje ni za mrežu. */

import type { Conjugation, Forms, Issue, WordInput } from "../api/types.ts";
import { isVowel } from "../lib/accent.ts";
import { NOUN, PAST, PRESENT, slotsFor } from "../lib/words.ts";

type Found = Omit<Issue, "field">;

const TOKEN = /[А-Яа-яЁё*]+(?:-[А-Яа-яЁё*]+)*/g;
const WORD = /^[А-Яа-яЁё]+(?:-[А-Яа-яЁё]+)*$/;
const COMBINING = /[\u0300\u0301]/;

export const stripMarks = (text: string) => text.replaceAll("*", "");

/** Oblik za poređenje i pretragu: mala slova, bez oznaka, ё kao е. */
export const fold = (text: string) => stripMarks(text).toLowerCase().replaceAll("ё", "е").trim();

/** Da "sta" nađe "šta", a "djak" i "đak" budu isto. */
export const foldSerbian = (text: string) =>
  text.toLowerCase().replaceAll("đ", "dj").normalize("NFD").replace(/\p{M}/gu, "");

export const countVowels = (text: string) => [...text].filter(isVowel).length;
export const tokens = (text: string): string[] => text.match(TOKEN) ?? [];

const issue = (code: string, message: string, can_confirm = false): Found => ({ code, message, can_confirm });

/** Proverava jednu reč. Prazna lista znači da je zapis ispravan. */
export function validateWord(accented: string, bare?: string): Found[] {
  if (COMBINING.test(accented)) return [issue("znak_akcenta", "Akcenat označi zvezdicama, a ne crticom iznad slova.")];
  const plain = stripMarks(accented);
  if (!WORD.test(plain))
    return [issue("nije_cirilica", `„${plain}“ mora da bude jedna reč napisana ruskom ćirilicom.`)];
  if ((accented.split("*").length - 1) % 2) return [issue("zvezdice", `U „${accented}“ nedostaje jedna zvezdica.`)];

  const issues: Found[] = [];
  if (bare !== undefined && plain !== bare)
    issues.push(issue("razlicit_oblik", `„${plain}“ se ne poklapa sa osnovnim oblikom „${bare}“.`));
  const marks = [...accented.matchAll(/\*([^*]*)\*/g)].map((match) => match[1]!);
  if (marks.some((mark) => mark.length !== 1 || !isVowel(mark)))
    return [...issues, issue("nije_samoglasnik", "Između zvezdica mora da stoji tačno jedan samoglasnik.")];

  if (countVowels(plain) <= 1) {
    if (marks.length) issues.push(issue("jednoslozna", `„${plain}“ ima jedan slog, pa nema oznaku.`, true));
  } else if (!marks.length) {
    issues.push(issue("nema_oznake", `„${plain}“ ima više slogova, pa mora da ima označen akcenat.`));
  } else if (marks.length > 1) {
    issues.push(issue("vise_oznaka", `„${plain}“ sme da ima samo jedan označen samoglasnik.`));
  } else if (/ё/i.test(plain) && marks[0]!.toLowerCase() !== "ё") {
    issues.push(issue("jo_nenaglaseno", `U „${plain}“ akcenat je po pravilu na slovu ё.`, true));
  }
  return issues;
}

/** Proverava izraz ili rečenicu, reč po reč. Interpunkcija i brojevi su dozvoljeni. */
export function validateText(text: string): Found[] {
  if (COMBINING.test(text)) return [issue("znak_akcenta", "Akcenat označi zvezdicama, a ne crticom iznad slova.")];
  if (/[A-Za-zČĆŠŽĐčćšžđ]/.test(text)) return [issue("nije_cirilica", "Ruski tekst mora da bude napisan ćirilicom.")];
  const words = tokens(text);
  if (!words.length) return [issue("prazno", "Upiši ruski tekst.")];
  if (text.replace(TOKEN, "").includes("*"))
    return [issue("zvezdice", "Zvezdice smeju da stoje samo oko samoglasnika.")];
  return words.flatMap((word, i) => {
    const previous = words[i - 1] ?? "";
    return validateWord(word).map((found) =>
      // "н*е* было": akcenat celog spoja nosi jednosložna reč ispred.
      found.code === "nema_oznake" && previous.includes("*") && countVowels(previous) === 1
        ? issue("akcenat_na_prethodnoj", `„${word}“ nema oznaku jer je akcenat na „${previous}“.`, true)
        : found,
    );
  });
}

const stem = (form: string) => fold(form).replace(/(ся|сь)$/, "");

/** Konjugacija se određuje iz ličnih oblika, nikad iz nastavka infinitiva.
 *  Vraća null kad oblika nema dovoljno, umesto da nagađa. */
export function detectConjugation(forms: Forms): { conjugation: Conjugation; special: boolean } | null {
  const [ya, ty, oni] = [forms.sg1?.[0], forms.sg2?.[0], forms.pl3?.[0]];
  if (!ty || !oni) return null;
  const type = (text: string, first: RegExp, second: RegExp) =>
    first.test(stem(text)) ? "I" : second.test(stem(text)) ? "II" : "?";
  const byTy = type(ty, /ешь$/, /ишь$/);
  const byOni = type(oni, /[ую]т$/, /[ая]т$/);
  // дам, ем: я na -м imaju samo glagoli sa posebnim obrascem.
  if ((ya && stem(ya).endsWith("м")) || byTy === "?" || byOni === "?") return { conjugation: "mešovita", special: true };
  return { conjugation: byTy === byOni ? byTy : "mešovita", special: false };
}

const LABELS = Object.fromEntries(
  [...PRESENT, ...PAST, ...NOUN].map(({ key, label }) => [key, stripMarks(label)]),
);

/** Sve što sprečava čuvanje, sa imenom polja na koje se odnosi. */
export function checkWord(word: WordInput): Issue[] {
  const issues: Issue[] = [];
  const add = (field: string, found: Found[]) =>
    issues.push(...found.filter((f) => !(word.accent_exception && f.can_confirm)).map((f) => ({ field, ...f })));

  const lemma = stripMarks(word.accented);
  // Izraz od više reči proverava se reč po reč.
  add("accented", tokens(word.accented).length === 1 ? validateWord(word.accented, lemma) : validateText(word.accented));
  for (const variant of word.accented_variants) {
    if (stripMarks(variant) !== lemma)
      add("accented", [issue("varijanta", `„${variant}“ nije isti oblik kao „${lemma}“.`)]);
    add("accented", validateText(variant));
  }
  if (word.example_ru) add("example_ru", validateText(word.example_ru));
  if (word.aspect_partner) add("aspect_partner", validateText(word.aspect_partner));

  const slots = slotsFor(word.pos).map(({ key }) => key);
  for (const slot of slots) for (const text of word.forms[slot] ?? []) add(slot, validateText(text));

  const detected = word.pos === "glagol" ? detectConjugation(word.forms) : null;
  if (detected && word.conjugation && word.conjugation !== detected.conjugation)
    add("conjugation", [issue("konjugacija", `Po ličnim oblicima konjugacija je ${detected.conjugation}.`)]);

  if (word.status === "potvrđeno") {
    if (!word.translations.length) add("translations", [issue("prevod", "Upiši bar jedan prevod.")]);
    for (const slot of slots)
      if (!word.forms[slot]?.length && !word.missing_forms.includes(slot))
        add(slot, [issue("nedostaje", `Upiši oblik (${LABELS[slot]}) ili označi da ne postoji.`)]);
    if (word.pos === "glagol" && !detected && !word.conjugation)
      add("conjugation", [issue("konjugacija", "Izaberi konjugaciju.")]);
    if (word.pos === "imenica" && !word.gender) add("gender", [issue("rod", "Izaberi rod.")]);
  }
  return issues;
}
