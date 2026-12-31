import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Forms } from "../api/types.ts";
import { Izvor } from "../podaci/izvor.ts";
import { imaKorice } from "../components/Korice.tsx";
import { LESSONS, STORIES } from "./gradivo.ts";
import { LINIJE } from "./linije.ts";
import { instruction, type KnownWord, makePlan } from "./plan.ts";
import { countVowels, detectConjugation, fold, tokens, validateText, validateWord } from "./provera.ts";
import { SITUATIONS } from "./situacije.ts";
import { cost, parseGemini } from "./trosak.ts";

const codes = (issues: { code: string }[]) => issues.map(({ code }) => code);

describe("akcenat", () => {
  it.each(["чит*а*ть", "смотр*ю*", "см*о*тришь", "жив*ё*шь", "жить", "в", "Москв*а*", "по-р*у*сски", "ещ*ё*", "мёд"])(
    "ispravno: %s",
    (word) => expect(validateWord(word)).toEqual([]),
  );

  it.each([
    ["читать", "nema_oznake"],
    ["ч*и*т*а*ть", "vise_oznaka"],
    ["ж*и*ть", "jednoslozna"],
    ["чи*т*ать", "nije_samoglasnik"],
    ["чит*ать", "zvezdice"],
    ["чита\u0301ть", "znak_akcenta"],
    ["čitati", "nije_cirilica"],
    ["ж*и*вёшь", "jo_nenaglaseno"],
    ["два слова", "nije_cirilica"],
  ])("neispravno: %s", (word, code) => expect(codes(validateWord(word))).toEqual([code]));

  it("mora da se poklopi sa osnovnim oblikom", () => {
    expect(validateWord("чит*а*ть", "читать")).toEqual([]);
    expect(codes(validateWord("ещ*е*", "ещё"))).toEqual(["razlicit_oblik"]);
  });

  it("proverava rečenicu reč po reč", () => {
    expect(validateText("Я жив*у* в Б*е*лграде, а ты?")).toEqual([]);
    expect(codes(validateText("Я живу в Б*е*лграде."))).toEqual(["nema_oznake"]);
    expect(codes(validateText("Ja живу"))).toEqual(["nije_cirilica"]);
    expect(codes(validateText("..."))).toEqual(["prazno"]);
    expect(codes(validateText("н*е* было"))).toEqual(["jednoslozna", "akcenat_na_prethodnoj"]);
    expect(codes(validateText("не было"))).toEqual(["nema_oznake"]);
  });

  it("poredi bez oznaka i sa ё kao е", () => expect(fold("Жив*ё*шь")).toBe("живешь"));

  it("sve fraze u situacijama imaju akcenat", () => {
    for (const phrase of SITUATIONS.flatMap(({ phrases }) => phrases))
      expect(validateText(phrase).filter((issue) => !issue.can_confirm), phrase).toEqual([]);
  });
});

describe("konjugacija", () => {
  const forms = (ya: string | null, ty: string | null, oni: string | null): Forms =>
    Object.fromEntries(Object.entries({ sg1: ya, sg2: ty, pl3: oni }).flatMap(([k, v]) => (v ? [[k, [v]]] : [])));

  it.each([
    ["чит*а*ю", "чит*а*ешь", "чит*а*ют", "I", false],
    ["жив*у*", "жив*ё*шь", "жив*у*т", "I", false],
    ["говор*ю*", "говор*и*шь", "говор*я*т", "II", false],
    ["смотр*ю*", "см*о*тришь", "см*о*трят", "II", false],
    ["хоч*у*", "х*о*чешь", "хот*я*т", "mešovita", false],
    ["дам", "дашь", "дад*у*т", "mešovita", true],
    ["ем", "ешь", "ед*я*т", "mešovita", true],
    ["бег*у*", "беж*и*шь", "бег*у*т", "mešovita", false],
    ["уч*у*сь", "*у*чишься", "*у*чатся", "II", false],
    ["заним*а*юсь", "заним*а*ешься", "заним*а*ются", "I", false],
    [null, "побед*и*шь", "побед*я*т", "II", false],
  ])("%s, %s, %s", (ya, ty, oni, conjugation, special) =>
    expect(detectConjugation(forms(ya, ty, oni))).toEqual({ conjugation, special }),
  );

  it("bez oblika ne nagađa", () => expect(detectConjugation(forms("чит*а*ю", null, null))).toBeNull());
});

describe("plan časa", () => {
  const word = (translation: string, lesson: KnownWord["lesson"] = null) => ({ accented: "сл*о*во", translation, lesson });

  it("bira najmanje vežbanu situaciju", () => {
    const [first, second] = SITUATIONS;
    expect(makePlan({ mode: "vodi" }, [], new Map()).situation).toBe(first);
    expect(makePlan({ mode: "vodi" }, [], new Map([[first!.id, 1]])).situation).toBe(second);
    const all = new Map(SITUATIONS.map(({ id }, i) => [id, i === 4 ? 1 : 2]));
    expect(makePlan({ mode: "vodi" }, [], all).situation).toBe(SITUATIONS[4]);
    expect(() => makePlan({ mode: "uloga", situation: "nema" }, [], new Map())).toThrow();
  });

  it("daje najviše deset reči i prednost poslednjem času", () => {
    const words = [
      word("nova"),
      word("stara", { id: 1, held_on: "2026-11-01" }),
      word("poslednja", { id: 2, held_on: "2026-12-01" }),
    ];
    const plan = makePlan({ mode: "slobodno" }, words, new Map());
    expect(plan.words.map(({ translation }) => translation)).toEqual(["poslednja", "nova", "stara"]);
    const many = Array.from({ length: 30 }, (_, i) => word(String(i)));
    expect(makePlan({ mode: "vodi" }, many, new Map()).words).toHaveLength(10);
  });
});

describe("trošak", () => {
  const zero = { input_text: 0, input_audio: 0, output_text: 0, output_audio: 0, cached_text: 0, cached_audio: 0 };

  it("ponovljenim tokenima daje popust", () => {
    const usage = parseGemini({
      promptTokenCount: 1000,
      promptTokensDetails: [{ modality: "TEXT", tokenCount: 400 }, { modality: "AUDIO", tokenCount: 600 }],
      cachedContentTokenCount: 500,
      cacheTokensDetails: [{ modality: "TEXT", tokenCount: 300 }, { modality: "AUDIO", tokenCount: 200 }],
      thoughtsTokenCount: 7,
    });
    expect(usage).toEqual({ ...zero, input_text: 100, input_audio: 400, output_text: 7, cached_text: 300, cached_audio: 200 });
  });

  it("ne gubi nerazvrstane tokene i ne izmišlja cenu", () => {
    expect(parseGemini({ promptTokenCount: 50, responseTokenCount: 5 })).toEqual({ ...zero, input_audio: 50, output_audio: 5 });
    expect(cost([zero], "nepoznat")).toBeNull();
    expect(cost([{ ...zero, output_audio: 1e6 }], "gemini-live-1")).toBeCloseTo(12 * 0.88);
  });
});

describe("lekcije i priče", () => {
  const izvor = new Izvor(async (name) => readFileSync(new URL(`../../public/izvor/${name}`, import.meta.url), "utf8"));
  // Imena i nekoliko reči kojih izvor nema. Pregledane su ručno.
  const REVIEWED = new Set(["ив*а*н", "с*е*рбии", "*а*нна", "*а*нне", "б*а*рсик", "м*а*ша", "с*а*ша", "одн*у*", "нег*о*", "зач*е*м", "удивл*ё*нно", "м*я*у",
    "н*а*ша", "*а*нну", "п*е*тя", "м*а*ши", "ив*а*на", "м*и*тя", "воскр*е*се", "не*ё*", "одн*а*", "одн*о*й"]);

  const lessonTexts = LESSONS.flatMap(({ text, words, examples, quiz }) => [
    ...text, ...words.map(([ru]) => ru), ...examples.map(([ru]) => ru), ...quiz.flatMap((q) => [q.question, q.options[0]!]),
  ]); // prettier-ignore
  const stations = SITUATIONS.map(({ station }) => station);
  const storyTexts = STORIES.flatMap(({ title, text }) => [title, ...text.map(([ru]) => ru)]);

  it("svaka ruska reč ima akcenat koji postoji u izvoru", async () => {
    const wrong: string[] = [];
    for (const word of new Set([...stations, ...lessonTexts, ...storyTexts].flatMap(tokens).map((word) => word.toLowerCase()))) {
      if (countVowels(word) <= 1 ? word.includes("*") : validateWord(word).length > 0) wrong.push(word);
      else if (countVowels(word) > 1 && !REVIEWED.has(word) && !(await izvor.form(word))?.options.includes(word)) wrong.push(word);
    }
    expect(wrong).toEqual([]);
  });

  it("svaka situacija ima lekciju, a zadaci imaju različite odgovore", () => {
    for (const lesson of LESSONS) {
      expect(lesson.topic, lesson.id).toBeTruthy();
      for (const { options, question } of lesson.quiz) expect(new Set(options).size, question).toBe(3);
    }
    expect(new Set(STORIES.map(({ id }) => id)).size).toBe(STORIES.length);
  });

  it("svaka priča ima korice, a svaka linija boju", () => {
    expect(STORIES.filter(({ id }) => !imaKorice(id))).toEqual([]);
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    for (const { klasa } of LINIJE) expect(css).toContain(`.${klasa} { --l:`);
  });

  it("tutor dobija reči iz završene lekcije i ceo tekst priče", () => {
    const role = { mode: "uloga", situation: "kasa" } as const;
    expect(makePlan(role, [], new Map()).words).toEqual([]);
    expect(makePlan(role, [], new Map(), { lessons: ["kasa"], stories: [] }).words[0]!.translation).toBe("prodavnica");
    const text = instruction(makePlan({ mode: "prica", story: "jabuke" }, [], new Map()), "prica");
    expect(text).toContain("Старик сажал яблони.");
    expect(text).not.toContain("*");
    expect(() => makePlan({ mode: "prica", story: "nema" }, [], new Map())).toThrow();
  });
});
