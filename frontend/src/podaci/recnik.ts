/** Rečnik: čuvanje reči i poređenje sa izvorom. Izvor ima greške, pa se ovde
 *  ništa ne ispravlja samo: razlike se samo prikazuju. */

import { ApiError } from "../api/error.ts";
import type {
  AccentedText,
  Check,
  Difference,
  Forms,
  Lesson,
  Lookup,
  Pos,
  Suggestion,
  Word,
  WordInput,
  WordSummary,
} from "../api/types.ts";
import type { Pair } from "../domain/gradivo.ts";
import { izaberi, jednaRec, pomenute, znacenja } from "../domain/pominjanje.ts";
import { checkWord, countVowels, detectConjugation, fold, foldSerbian, stripMarks, tokens } from "../domain/provera.ts";
import { grammar, slotsFor } from "../lib/words.ts";
import type { Baza } from "./baza.ts";
import type { Entry, Izvor } from "./izvor.ts";

/** Red u bazi. Razlike se ne čuvaju, jer zavise od izvora. */
export interface WordRow extends WordInput {
  id: number;
  conjugation_special: boolean;
  accent_status: Word["accent_status"];
  created_at: string;
  /** Lekcija, priča ili razgovor iz kog je reč sama ušla. */
  poreklo?: string;
}

const OWN_POS = ["glagol", "imenica", "pridev"];
const slotKeys = (pos: Pos) => slotsFor(pos).map(({ key }) => key);
const lower = (texts: string[]) => texts.map((text) => text.toLowerCase());

const DEFAULTS: Omit<WordInput, "accented" | "pos"> = {
  accented_variants: [],
  translations: [],
  lesson_id: null,
  learned_on: null,
  source: "ručno",
  example_ru: null,
  example_sr: null,
  note: null,
  status: "potvrđeno",
  accent_exception: false,
  conjugation: null,
  aspect: null,
  aspect_partner: null,
  gender: null,
  forms: {},
  missing_forms: [],
};

/** Uklanja oblike koji ne pripadaju vrsti reči, na primer posle promene vrste u formi. */
function normalized(input: Partial<WordInput> & Pick<WordInput, "accented" | "pos">): WordInput {
  const word = { ...DEFAULTS, ...input };
  const slots = slotKeys(word.pos);
  const [verb, noun] = [word.pos === "glagol", word.pos === "imenica"];
  const missing = slots.filter((slot) => word.missing_forms.includes(slot));
  return {
    accented: word.accented.trim(),
    accented_variants: word.accented_variants,
    translations: word.translations,
    pos: word.pos,
    lesson_id: word.lesson_id,
    learned_on: word.learned_on,
    source: word.source,
    example_ru: word.example_ru || null,
    example_sr: word.example_sr || null,
    note: word.note || null,
    status: word.status,
    accent_exception: word.accent_exception,
    conjugation: verb ? word.conjugation : null,
    aspect: verb ? word.aspect : null,
    aspect_partner: verb ? word.aspect_partner : null,
    gender: noun ? word.gender : null,
    forms: Object.fromEntries(
      slots
        .filter((slot) => word.forms[slot]?.length && !missing.includes(slot))
        .map((slot) => [slot, word.forms[slot]!]),
    ),
    missing_forms: missing,
  };
}

function toSuggestion(entry: Entry): Suggestion {
  const pos = OWN_POS.includes(entry.pos) ? (entry.pos as Pos) : null;
  const slots = pos ? slotKeys(pos) : [];
  const forms: Forms = Object.fromEntries(slots.filter((s) => entry.forms[s]).map((s) => [s, entry.forms[s]!]));
  const detected = pos === "glagol" ? detectConjugation(forms) : null;
  return {
    accented: entry.accented,
    accented_variants: (entry.forms.lemma ?? []).slice(1),
    pos,
    aspect: entry.aspect,
    aspect_partner: entry.partner,
    gender: entry.gender,
    forms,
    missing_forms: entry.missing.filter((slot) => slots.includes(slot)),
    conjugation: detected?.conjugation ?? null,
    conjugation_special: detected?.special ?? false,
    translation_en: entry.translation,
  };
}

/** Prenosi veliko početno slovo i kad je baš ono naglašeno (*О*сень). */
function matchCase(word: string, accented: string): string {
  if (word[0] === word[0]!.toLowerCase()) return accented;
  const first = accented.startsWith("*") ? 1 : 0;
  return accented.slice(0, first) + accented[first]!.toUpperCase() + accented.slice(first + 1);
}

export class Recnik {
  constructor(
    private baza: Baza,
    private izvor: Izvor,
  ) {}

  rows = () => this.baza.all<WordRow>("reci");

  suggest = async (query: string): Promise<Suggestion[]> => (await this.izvor.entries(query)).map(toSuggestion);

  private async compare(word: WordInput): Promise<Pick<Check, "accent_status" | "differences">> {
    const result = (differences: Difference[], unknown: boolean) => ({
      accent_status: differences.length
        ? ("razlikuje se" as const)
        : unknown
          ? ("nije proveren" as const)
          : ("proveren" as const),
      differences,
    });
    const words = tokens(word.accented);
    if (words.length !== 1) {
      const found = await Promise.all(words.map((token) => this.izvor.form(token)));
      const differences = words.flatMap((token, i) =>
        found[i] && !found[i].options.includes(token.toLowerCase())
          ? [{ field: "accented", mine: [token], source: found[i].options }]
          : [],
      );
      return result(differences, found.includes(null));
    }

    const all = await this.izvor.entries(word.accented);
    const same = all.filter(
      (entry) => entry.pos === word.pos || (!OWN_POS.includes(word.pos) && !OWN_POS.includes(entry.pos)),
    );
    const entries = same.length ? same : all;
    if (!entries.length) return result([], true);
    // з*а*мок i зам*о*к: poredi sa unosom koji ima isti akcenat, ako postoji.
    const entry = entries.find((e) => lower(e.forms.lemma ?? []).includes(word.accented.toLowerCase()));
    if (!entry) {
      const source = [...new Set(entries.flatMap((e) => e.forms.lemma ?? []))];
      return result([{ field: "accented", mine: [word.accented, ...word.accented_variants], source }], false);
    }

    const differences: Difference[] = [];
    let unknown = false;
    for (const slot of slotKeys(word.pos)) {
      const mine = word.forms[slot] ?? [];
      const source = entry.forms[slot] ?? [];
      const missing = word.missing_forms.includes(slot);
      if (missing || entry.missing.includes(slot)) {
        if (mine.length || (source.length && missing)) differences.push({ field: slot, mine, source });
      } else if (mine.length && !source.length) unknown = true;
      // Izvor ume da navede i dodatne varijante; dovoljno je da moja bude među njima.
      else if (mine.some((text) => !source.includes(text))) differences.push({ field: slot, mine, source });
    }
    return result(differences, unknown);
  }

  async check(input: WordInput): Promise<Check> {
    const word = normalized(input);
    const detected = detectConjugation(word.forms);
    return {
      issues: checkWord(word),
      ...(await this.compare(word)),
      conjugation: detected?.conjugation ?? word.conjugation,
      conjugation_special: detected?.special ?? false,
    };
  }

  async save(input: Partial<WordInput>, id?: number): Promise<{ id: number }> {
    const word = normalized(input as WordInput);
    const issues = checkWord(word);
    if (word.lesson_id !== null && !(await this.baza.get("lekcije", word.lesson_id)))
      issues.push({
        field: "lesson_id",
        code: "lekcija",
        message: "Izabrana lekcija više ne postoji.",
        can_confirm: false,
      });
    if (issues.length) throw new ApiError("Reč nije sačuvana. Ispravi označena polja.", issues);

    const rows = await this.rows();
    const same = rows.find((row) => row.accented === word.accented && row.pos === word.pos && row.id !== id);
    if (same) throw new ApiError("Ova reč je već u rečniku.", [], same.id);
    // Bez interneta se reč ipak čuva, samo ostaje neproverena.
    const { accent_status } = await this.compare(word).catch(() => ({ accent_status: "nije proveren" as const }));
    const detected = detectConjugation(word.forms);
    const old = rows.find((item) => item.id === id);
    const row = {
      ...word,
      ...(id === undefined ? {} : { id }),
      conjugation: detected?.conjugation ?? word.conjugation,
      conjugation_special: detected?.special ?? false,
      accent_status,
      created_at: old?.created_at ?? new Date().toISOString(),
      ...(old?.poreklo ? { poreklo: old.poreklo } : {}),
    };
    return { id: await this.baza.put("reci", row) };
  }

  /** Reč iz izvora, sa mojim prevodom ako postoji. Kad nešto fali, ulazi kao predlog. */
  private fromSource(
    { translation_en, ...suggestion }: Omit<Suggestion, "conjugation_special">,
    sr?: string,
  ): WordInput {
    const word = normalized({
      ...suggestion,
      pos: suggestion.pos ?? "izraz",
      translations: sr ? [sr] : znacenja(translation_en),
    });
    return checkWord(word).length ? { ...word, status: "predlog" } : word;
  }

  /** Dodaje kliknutu reč. */
  add = (suggestion: Omit<Suggestion, "conjugation_special">, source: Word["source"], sr?: string) =>
    this.save({ ...this.fromSource(suggestion, sr), source });

  /** Dodaje sve reči iz teksta kojih još nema. Bez interneta ne dodaje ništa, da se kasnije pokuša ponovo. */
  async pokupi(pairs: Pair[], texts: string[], source: Word["source"], poreklo: string, skip: string[]): Promise<void> {
    const find = async (form: string) => {
      const lemmas = [...new Set((await this.izvor.form(form))?.lemmas ?? [])];
      return izaberi(form, (await Promise.all(lemmas.map(this.suggest))).flat());
    };
    const listed = pairs.map(async ([ru, sr]) => {
      const found = jednaRec(ru) ? await find(ru.toLowerCase()) : null;
      // Prevod važi za oblik iz spiska, pa ide uz reč samo kad je to baš ona.
      if (found && fold(found.accented) === fold(ru)) return this.fromSource(found, sr);
      return normalized({ accented: ru, pos: "izraz", translations: [sr] });
    });
    const mentioned = pomenute(texts.join("\n")).map(async (form) => {
      const found = await find(form);
      return found && znacenja(found.translation_en).length ? this.fromSource(found) : null;
    });
    const words = (await Promise.all([...listed, ...mentioned])).filter((word) => word !== null);

    const known = new Set([
      ...(await this.rows()).map((row) => row.accented.toLowerCase()),
      ...skip.map((text) => text.toLowerCase()),
    ]);
    for (const word of words) {
      const key = word.accented.toLowerCase();
      if (known.has(key) || checkWord(word).length) continue;
      known.add(key);
      const { id } = await this.save({ ...word, source });
      await this.baza.put("reci", { ...(await this.baza.get<WordRow>("reci", id))!, poreklo });
    }
  }

  odakle = async (poreklo: string): Promise<WordRow[]> => (await this.rows()).filter((row) => row.poreklo === poreklo);

  async word(id: number): Promise<Word> {
    const row = await this.baza.get<WordRow>("reci", id);
    if (!row) throw new ApiError("Ova reč više nije u rečniku.");
    const lesson = row.lesson_id === null ? undefined : await this.baza.get<Lesson>("lekcije", row.lesson_id);
    const { differences } = await this.compare(row).catch(() => ({ differences: [] }));
    return { ...row, lemma: stripMarks(row.accented), lesson: lesson ?? null, differences };
  }

  async search(params: URLSearchParams): Promise<WordSummary[]> {
    const query = params.get("q")?.trim() ?? "";
    const [ru, sr] = [fold(query), foldSerbian(query)];
    const lessons = new Map((await this.baza.all<Lesson>("lekcije")).map((lesson) => [lesson.id, lesson]));
    const is = (name: string, value: string | number | null) => !params.get(name) || params.get(name) === String(value);
    return (await this.rows())
      .filter(
        (row) =>
          (!query ||
            [row.accented, ...Object.values(row.forms).flat()].some((text) => fold(text).includes(ru)) ||
            row.translations.some((text) => foldSerbian(text).includes(sr))) &&
          is("lesson_id", row.lesson_id) &&
          is("pos", row.pos) &&
          is("conjugation", row.conjugation) &&
          (!params.get("unverified") || row.accent_status !== "proveren" || row.status === "predlog"),
      )
      .sort((a, b) => fold(a.accented).localeCompare(fold(b.accented), "ru"))
      .map((row) => ({ ...row, lesson: lessons.get(row.lesson_id ?? -1) ?? null }));
  }

  /** Dopunjava akcente u rečenici. Kad ima više mogućnosti (дома), ne bira sam. */
  async accentText(text: string): Promise<AccentedText> {
    const words = [...new Set(tokens(text))].filter((word) => !word.includes("*") && countVowels(word) > 1);
    const own = new Map<string, Set<string>>();
    for (const row of await this.rows())
      for (const form of [row.accented, ...Object.values(row.forms).flat()])
        own.set(fold(form), (own.get(fold(form)) ?? new Set()).add(form.toLowerCase()));

    const chosen = new Map<string, string>();
    const unresolved: AccentedText["unresolved"] = [];
    await Promise.all(
      words.map(async (word) => {
        // Reči kojih nema u izvoru uzima iz mog rečnika.
        const options = (await this.izvor.form(word))?.options ?? [...(own.get(fold(word)) ?? [])];
        if (options.length === 1) chosen.set(word, matchCase(word, options[0]!));
        else unresolved.push({ word, options: [...options].sort() });
      }),
    );
    return { text: text.replace(/[А-Яа-яЁё*]+(?:-[А-Яа-яЁё*]+)*/g, (word) => chosen.get(word) ?? word), unresolved };
  }

  /** Reč iz transkripta, u bilo kom obliku: prvo moj rečnik, pa izvor. */
  async lookup(form: string): Promise<Lookup[]> {
    const norm = fold(form);
    const describe = (pos: string | null, word: Pick<Suggestion, "conjugation" | "conjugation_special" | "gender">) =>
      [pos, grammar(word)].filter(Boolean).join(", ");
    const own = (await this.rows()).filter((row) =>
      [row.accented, ...Object.values(row.forms).flat()].some((text) => fold(text) === norm),
    );
    if (own.length)
      return own.map((row) => ({
        accented: row.accented,
        word_id: row.id,
        translations: row.translations,
        translation_en: null,
        grammar: describe(row.pos, row),
        suggestion: null,
      }));
    const lemmas = (await this.izvor.form(form))?.lemmas ?? [];
    const sorted = lemmas.toSorted((a, b) => Number(b === norm) - Number(a === norm)).slice(0, 4);
    return (await Promise.all(sorted.map(this.suggest)))
      .flat()
      .map(({ translation_en, conjugation_special, ...suggestion }) => ({
        accented: suggestion.accented,
        word_id: null,
        translations: [],
        translation_en,
        grammar: describe(suggestion.pos, { ...suggestion, conjugation_special }),
        suggestion: { ...suggestion, pos: suggestion.pos ?? "izraz" },
      }));
  }

  /** Tabela za Excel. */
  async csv(): Promise<string> {
    const slots = [...slotKeys("glagol"), ...slotKeys("imenica")];
    const cell = (value: string) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
    const lines = (await this.search(new URLSearchParams())).map((summary) => {
      const row = summary as unknown as WordRow & { lesson: Lesson | null };
      return [
        stripMarks(row.accented), row.accented, row.translations.join("; "), row.pos, row.conjugation, row.aspect,
        row.aspect_partner, row.gender, row.lesson?.title, row.learned_on, row.example_ru, row.example_sr, row.note,
        row.status, row.accent_status, ...slots.map((slot) => row.forms[slot]?.join("; ")),
      ].map((value) => cell(value ?? "")); // prettier-ignore
    });
    const header = [
      "reč", "akcenat", "prevod", "vrsta", "konjugacija", "vid", "vidski_parnjak", "rod", "lekcija", "naučeno",
      "primer", "prevod_primera", "napomena", "status", "provera_akcenta", ...slots,
    ]; // prettier-ignore
    // Oznaka na početku služi da Excel prepozna ćirilicu.
    return `\ufeff${[header, ...lines].map((line) => line.join(",")).join("\r\n")}\r\n`;
  }
}
