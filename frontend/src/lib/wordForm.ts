import type { Aspect, Conjugation, Gender, Pos, Suggestion, Word, WordInput } from "../api/types.ts";
import { slotsFor } from "./words.ts";

/** Stanje forme. Varijante istog oblika su u jednom polju, razdvojene kosom crtom. */
export interface WordForm {
  accented: string;
  translations: string;
  pos: Pos | "";
  lessonId: string;
  learnedOn: string;
  source: Word["source"];
  exampleRu: string;
  exampleSr: string;
  note: string;
  conjugation: Conjugation | "";
  aspect: Aspect | "";
  partner: string;
  gender: Gender | "";
  forms: Record<string, string>;
  missing: string[];
  exception: boolean;
}

export const EMPTY: WordForm = {
  accented: "",
  translations: "",
  pos: "",
  lessonId: "",
  learnedOn: "",
  source: "ručno",
  exampleRu: "",
  exampleSr: "",
  note: "",
  conjugation: "",
  aspect: "",
  partner: "",
  gender: "",
  forms: {},
  missing: [],
  exception: false,
};

export const join = (variants: string[]) => variants.join(" / ");

const split = (text: string, separator: RegExp) =>
  text
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean);

const joinForms = (forms: Record<string, string[]>) =>
  Object.fromEntries(Object.entries(forms).map(([slot, texts]) => [slot, join(texts)]));

export function fromWord(word: Word): WordForm {
  return {
    accented: join([word.accented, ...word.accented_variants]),
    translations: word.translations.join(", "),
    pos: word.pos,
    lessonId: word.lesson ? String(word.lesson.id) : "",
    learnedOn: word.learned_on ?? "",
    source: word.source,
    exampleRu: word.example_ru ?? "",
    exampleSr: word.example_sr ?? "",
    note: word.note ?? "",
    conjugation: word.conjugation ?? "",
    aspect: word.aspect ?? "",
    partner: word.aspect_partner ?? "",
    gender: word.gender ?? "",
    forms: joinForms(word.forms),
    missing: word.missing_forms,
    exception: word.accent_exception,
  };
}

/** Popunjava gramatiku iz izvora, a prevod, lekciju i napomenu ne dira. */
export function withSuggestion(form: WordForm, suggestion: Suggestion): WordForm {
  return {
    ...form,
    accented: join([suggestion.accented, ...suggestion.accented_variants]),
    pos: suggestion.pos ?? form.pos,
    conjugation: suggestion.conjugation ?? "",
    aspect: suggestion.aspect ?? "",
    partner: suggestion.aspect_partner ?? "",
    gender: suggestion.gender ?? "",
    forms: joinForms(suggestion.forms),
    missing: suggestion.missing_forms,
  };
}

/** Vraća null dok nema dovoljno podataka ni za proveru. */
export function toInput(form: WordForm, status: Word["status"]): WordInput | null {
  const [accented, ...variants] = split(form.accented, /\//);
  if (!accented || !form.pos) return null;
  const forms: Record<string, string[]> = {};
  for (const { key } of slotsFor(form.pos)) {
    const texts = split(form.forms[key] ?? "", /\//);
    if (texts.length && !form.missing.includes(key)) forms[key] = texts;
  }
  return {
    accented,
    accented_variants: variants,
    translations: split(form.translations, /,/),
    pos: form.pos,
    lesson_id: form.lessonId ? Number(form.lessonId) : null,
    learned_on: form.learnedOn || null,
    source: form.source,
    example_ru: form.exampleRu.trim() || null,
    example_sr: form.exampleSr.trim() || null,
    note: form.note.trim() || null,
    status,
    accent_exception: form.exception,
    // Konjugacija se pri čuvanju računa iz oblika. Ručni izbor važi samo kad oblika nema dovoljno.
    conjugation: form.forms.sg2 && form.forms.pl3 ? null : form.conjugation || null,
    aspect: form.aspect || null,
    aspect_partner: form.partner.trim() || null,
    gender: form.gender || null,
    forms,
    missing_forms: form.missing,
  };
}
