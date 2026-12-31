import { describe, expect, it } from "vitest";
import { createApi } from "../api/client.ts";
import type { WordInput } from "../api/types.ts";
import type { connectionFor } from "../voice/token.ts";
import { pomenute } from "../domain/pominjanje.ts";
import { MemoryBaza } from "./baza.ts";
import { Izvor } from "./izvor.ts";

const verb = (norm: string, accented: string, forms: object, missing: string[] = [], partner: string | null = null) =>
  [norm, accented, "glagol", "nesvršeni", partner, null, "read", missing, { lemma: [accented], ...forms }];
const ENTRIES = [
  ["дом", "дом", "imenica", null, null, "muški", "house", [], { lemma: ["дом"], sg_gen: ["д*о*ма"], pl_nom: ["дом*а*"] }],
  ["дома", "д*о*ма", "ostalo", null, null, null, "at home", [], { lemma: ["д*о*ма"] }],
  ["еще", "ещ*ё*", "ostalo", null, null, null, "still", [], { lemma: ["ещ*ё*"] }],
  verb("жить", "жить", {
    sg1: ["жив*у*"], sg2: ["жив*ё*шь"], sg3: ["жив*ё*т"], pl1: ["жив*ё*м"], pl2: ["жив*ё*те"], pl3: ["жив*у*т"],
    past_m: ["жил"], past_f: ["жил*а*"], past_n: ["ж*и*ло", "жил*о*"], past_pl: ["ж*и*ли"],
  }),
  ["замок", "з*а*мок", "imenica", null, null, null, "castle", [], { lemma: ["з*а*мок"], sg_gen: ["з*а*мка"], pl_nom: ["з*а*мки"] }],
  ["замок", "зам*о*к", "imenica", null, null, "muški", "lock", [], { lemma: ["зам*о*к"], sg_gen: ["замк*а*"], pl_nom: ["замк*и*"] }],
  ["осень", "*о*сень", "imenica", null, null, "ženski", "autumn", [], { lemma: ["*о*сень"], sg_gen: ["*о*сени"], pl_nom: ["*о*сени"] }],
  verb("победить", "побед*и*ть", {
    sg2: ["побед*и*шь"], sg3: ["побед*и*т"], pl1: ["побед*и*м"], pl2: ["побед*и*те"], pl3: ["побед*я*т"],
    past_m: ["побед*и*л"], past_f: ["побед*и*ла"], past_n: ["побед*и*ло"], past_pl: ["побед*и*ли"],
  }, ["sg1"]),
  verb("читать", "чит*а*ть", {
    sg1: ["чит*а*ю"], sg2: ["чит*а*ешь"], sg3: ["чит*а*ет"], pl1: ["чит*а*ем"], pl2: ["чит*а*ете"], pl3: ["чит*а*ют"],
    past_m: ["чит*а*л"], past_f: ["чит*а*ла"], past_n: ["чит*а*ло"], past_pl: ["чит*а*ли"],
  }, [], "прочит*а*ть"),
]; // prettier-ignore
const FILES: Record<string, string> = {
  "indeks.json": JSON.stringify({ oblici: ["дом", "осень"], reci: ["дом", "осень"] }),
  "oblici0.txt": ["дом|3,", "д*о*ма,дом*а*|3,|4,", "ещ*ё*|3,", "жить|4,", "з*а*мок,зам*о*к|5,"].join("\n"),
  "oblici1.txt": ["*о*сень|5,", "чит*а*ешь|4,ть", "чит*а*ть|6,", "чит*а*ю|4,ть"].join("\n"),
  "reci0.txt": ENTRIES.slice(0, 6).map((entry) => JSON.stringify(entry)).join("\n"),
  "reci1.txt": ENTRIES.slice(6).map((entry) => JSON.stringify(entry)).join("\n"),
};

const KEY = "tajni-kljuc";
const EMPTY = { seconds: 0, turns: [], usage: [], ended: false };

/** Aplikacija bez telefona i bez mreže. Pravi Gemini se nikad ne zove. */
async function setup() {
  const calls: { key: string; instruction: string; handle: string | null }[] = [];
  const google = { error: null as Error | null };
  const connect: typeof connectionFor = async (key, instruction = "", handle = null) => {
    if (google.error) throw google.error;
    calls.push({ key, instruction, handle });
    return { provider: "gemini", url: "wss://proba", setup: {} };
  };
  const baza = new MemoryBaza();
  const api = createApi(baza, new Izvor(async (name) => FILES[name]!), connect);
  await api.saveKey(KEY);
  const fromSource = async (q: string, changes: Partial<WordInput> = {}): Promise<Partial<WordInput>> => {
    const { translation_en: _, conjugation_special: __, pos, ...rest } = (await api.suggest(q))[0]!;
    return { ...rest, pos: pos!, translations: ["prevod"], ...changes };
  };
  const last = () => calls.at(-1)!;
  return { api, baza, google, last, fromSource };
}

const fields = (promise: Promise<unknown>) =>
  promise.then(
    () => [],
    (error) => [...new Set((error.issues as { field: string }[]).map(({ field }) => field))].sort(),
  );

describe("rečnik", () => {
  it("čuva glagol iz izvora sa svim oblicima", async () => {
    const { api, fromSource } = await setup();
    const { id } = await api.save(await fromSource("читать"));
    const word = await api.word(id);
    expect(word).toMatchObject({ conjugation: "I", accent_status: "proveren", aspect_partner: "прочит*а*ть", lemma: "читать" });
    expect(Object.keys(word.forms)).toHaveLength(10);
  });

  it("čuva ravnopravne varijante i oblik koji ne postoji", async () => {
    const { api, fromSource } = await setup();
    const live = await api.word((await api.save(await fromSource("жить"))).id);
    expect(live.forms.past_n).toEqual(["ж*и*ло", "жил*о*"]);
    const win = await api.word((await api.save(await fromSource("победить"))).id);
    expect(win).toMatchObject({ conjugation: "II", missing_forms: ["sg1"], accent_status: "proveren" });
  });

  it("nepotpun glagol pušta samo kao predlog", async () => {
    const { api } = await setup();
    const word = { accented: "чит*а*ть", pos: "glagol", translations: ["čitati"] } as const;
    expect(await fields(api.save({ ...word, translations: ["čitati"] }))).toEqual(expect.arrayContaining(["sg1", "past_pl", "conjugation"]));
    await expect(api.save({ ...word, translations: ["čitati"], status: "predlog" })).resolves.toBeDefined();
  });

  it("odbija pogrešnu konjugaciju i akcenat", async () => {
    const { api, fromSource } = await setup();
    const word = await fromSource("читать", { conjugation: "II" });
    word.forms!.sg1 = ["читаю"];
    expect(await fields(api.save(word))).toEqual(["conjugation", "sg1"]);
  });

  it("razliku od izvora prikazuje, a ne sprečava čuvanje", async () => {
    const { api, fromSource } = await setup();
    const word = await fromSource("читать");
    word.forms!.sg1 = ["ч*и*таю"];
    const check = await api.check(word as WordInput);
    expect(check.accent_status).toBe("razlikuje se");
    expect(check.differences).toEqual([{ field: "sg1", mine: ["ч*и*таю"], source: ["чит*а*ю"] }]);
    await expect(api.save(word)).resolves.toBeDefined();
  });

  it("з*а*мок i зам*о*к su dva unosa, a isti unos se ne ponavlja", async () => {
    const { api } = await setup();
    const [castle, lock] = await api.suggest("замок");
    for (const { translation_en: _, conjugation_special: __, ...word } of [castle!, lock!])
      await api.save({ ...word, pos: "imenica", gender: "muški", translations: ["x"] });
    const found = await api.words(new URLSearchParams({ q: "замок" }));
    expect(found.map((word) => word.accent_status)).toEqual(["proveren", "proveren"]);
    await expect(api.save({ accented: "зам*о*к", pos: "imenica", status: "predlog" })).rejects.toMatchObject({ wordId: 2 });
  });

  it("izuzetak traži potvrdu", async () => {
    const { api } = await setup();
    const word = { accented: "н*е* было", pos: "izraz" as const, translations: ["nije bilo"] };
    expect(await fields(api.save(word))).toEqual(["accented"]);
    await expect(api.save({ ...word, accent_exception: true })).resolves.toBeDefined();
  });

  it.each([
    [{ q: "еще" }, ["ещ*ё*"]],
    [{ q: "ЕЩЁ" }, ["ещ*ё*"]],
    [{ q: "jos" }, ["ещ*ё*"]],
    [{ q: "читаешь" }, ["чит*а*ть"]],
    [{ q: "čita" }, ["чит*а*ть"]],
    [{ q: "%" }, []],
    [{ pos: "glagol" }, ["чит*а*ть"]],
    [{ conjugation: "II" }, []],
    [{ unverified: "true" }, ["к*е*лья"]],
    [{ lesson_id: "1" }, ["ещ*ё*"]],
    [{}, ["ещ*ё*", "к*е*лья", "чит*а*ть"]],
  ])("pretraga %j", async (params, expected) => {
    const { api, fromSource } = await setup();
    const lesson = await api.addLesson({ title: "Čas 1", held_on: "2026-11-02" });
    await api.save(await fromSource("читать", { translations: ["čitati"] }));
    await api.save({ accented: "ещ*ё*", pos: "prilog", translations: ["još"], lesson_id: lesson.id });
    await api.save({ accented: "к*е*лья", pos: "izraz", translations: ["kelija"] });
    const found = await api.words(new URLSearchParams(params as Record<string, string>));
    expect(found.map((word) => word.accented)).toEqual(expected);
  });

  it("menja i briše reč, a nepoznatu lekciju odbija", async () => {
    const { api, fromSource } = await setup();
    const { id } = await api.save(await fromSource("читать"));
    await api.save(await fromSource("читать", { translations: ["čitati", "pročitavati"] }), id);
    expect((await api.word(id)).translations).toEqual(["čitati", "pročitavati"]);
    expect(await fields(api.save(await fromSource("жить", { lesson_id: 99 })))).toEqual(["lesson_id"]);
    await api.remove(id);
    await expect(api.word(id)).rejects.toThrow("više nije u rečniku");
  });

  it("dopunjava akcente, a dvosmislenu reč ostavlja meni", async () => {
    const { api } = await setup();
    const result = await api.accentText("Осень. Я ещё читаю дома.");
    expect(result.text).toBe("*О*сень. Я ещ*ё* чит*а*ю дома.");
    expect(result.unresolved).toEqual([{ word: "дома", options: ["д*о*ма", "дом*а*"] }]);
  });

  it("klik na reč nalazi osnovnu reč, a posle čuvanja moj unos", async () => {
    const { api } = await setup();
    const [found] = await api.lookup("читаешь");
    expect(found).toMatchObject({ accented: "чит*а*ть", word_id: null, grammar: "glagol, I konjugacija" });
    await api.add({ ...found!.suggestion!, translation_en: found!.translation_en }, "razgovor");
    expect(await api.word(1)).toMatchObject({ translations: ["read"], status: "potvrđeno", source: "razgovor" });
    expect((await api.lookup("читаешь"))[0]!.word_id).toBe(1);
    expect(await api.lookup("абракадабра")).toEqual([]);
  });

  it("čuva reč i kad izvor nije dostupan", async () => {
    const api = createApi(new MemoryBaza(), new Izvor(() => Promise.reject(new Error("nema mreže"))));
    const { id } = await api.save({ accented: "к*е*лья", pos: "izraz", translations: ["kelija"] });
    expect((await api.word(id)).accent_status).toBe("nije proveren");
  });

  it("izvozi tabelu", async () => {
    const { api, fromSource } = await setup();
    await api.save(await fromSource("читать", { translations: ["čitati", 'kaže "čitaj"'] }));
    const [header, row] = (await api.csv()).split("\r\n");
    expect(header).toMatch(/^\ufeffreč,akcenat,prevod/);
    expect(row).toContain('читать,чит*а*ть,"čitati; kaže ""čitaj""",glagol,I');
  });
});

describe("razgovor", () => {
  const usage = (text: number, audio: number, out: number) => ({
    promptTokensDetails: [
      { modality: "TEXT", tokenCount: text },
      { modality: "AUDIO", tokenCount: audio },
    ],
    responseTokensDetails: [{ modality: "AUDIO", tokenCount: out }],
  });

  it("bez ključa ne počinje, a ekran nikad ne dobija ključ", async () => {
    const { api } = await setup();
    expect(JSON.stringify([await api.settings(), await api.home(), await api.startConversation({ mode: "vodi" })])).not.toContain(KEY);
    await api.saveKey("");
    expect((await api.home()).has_key).toBe(false);
    await expect(api.startConversation({ mode: "vodi" })).rejects.toMatchObject({ code: "kljuc" });
  });

  it("neispravan ključ se ne čuva", async () => {
    const { api, google } = await setup();
    await api.saveKey("");
    google.error = new Error("nije ispravan");
    await expect(api.saveKey("los")).rejects.toThrow("nije ispravan");
    expect((await api.settings()).has_key).toBe(false);
  });

  it("tutor dobija situaciju, ulogu i moje potvrđene reči", async () => {
    const { api, last } = await setup();
    await api.save({ accented: "к*е*лья", pos: "izraz", translations: ["kelija"] });
    await api.save({ accented: "ещ*ё*", pos: "prilog", translations: ["još"], status: "predlog" });
    const started = await api.startConversation({ mode: "uloga", situation: "manastir-dolazak" });
    expect(started.title).toBe("Dolazak u manastir");
    expect(last().instruction).toContain("монах");
    expect(last().instruction).toContain("келья (kelija)");
    expect(last().instruction).not.toContain("još");
    expect(last().instruction).not.toContain("{plan}");
  });

  it("isti napredak poslat dva puta računa jednom", async () => {
    const { api } = await setup();
    const { id } = await api.startConversation({ mode: "vodi" });
    const first = { seconds: 20, turns: [{ seq: 0, role: "tutor" as const, text: "Привет" }], usage: [{ seq: 0, raw: usage(100, 1000, 200) }], ended: false };
    const second = { seconds: 10, turns: [{ seq: 0, role: "tutor" as const, text: "Привет!" }, { seq: 1, role: "ja" as const, text: "Я жить" }], usage: [], ended: true };
    const results = await Promise.all([api.saveProgress(id, first), api.saveProgress(id, first), api.saveProgress(id, second)]);
    const saved = await api.conversation(id);
    expect(saved.turns.map((turn) => turn.text)).toEqual(["Привет!", "Я жить"]);
    expect(saved.seconds).toBe(20);
    expect(results[2]!.cost_eur).toBeCloseTo(((100 * 0.75 + 1000 * 3 + 200 * 12) / 1e6) * 0.88, 10);
  });

  it("nastavlja sa oznakom, a bez nje sa krajem transkripta", async () => {
    const { api, last } = await setup();
    const { id } = await api.startConversation({ mode: "vodi" });
    await api.saveProgress(id, { ...EMPTY, turns: [{ seq: 0, role: "ja", text: "Я из Сербии" }] });
    await api.resumeConversation(id, "h1");
    expect(last().handle).toBe("h1");
    expect(last().instruction).not.toContain("Я из Сербии");
    await api.resumeConversation(id, null);
    expect(last().instruction).toContain("Ученик: Я из Сербии");
    expect(last().instruction).toContain("Upoznavanje"); // cilj časa preživljava prekid
  });

  it("vežbana situacija pomera plan tek posle tri minuta", async () => {
    const { api } = await setup();
    const { id } = await api.startConversation({ mode: "vodi" });
    await api.saveProgress(id, { ...EMPTY, seconds: 30 });
    expect((await api.home()).reason).toContain("Upoznavanje");
    await api.saveProgress(id, { ...EMPTY, seconds: 200 });
    expect((await api.home()).reason).toContain("Nisam razumeo");
  });

  it("dnevni i mesečni limit traže potvrdu", async () => {
    const { api } = await setup();
    await api.saveSettings({ daily_minutes: 1 });
    const { id } = await api.startConversation({ mode: "vodi" });
    await api.saveProgress(id, { ...EMPTY, seconds: 60 });
    await expect(api.startConversation({ mode: "vodi" })).rejects.toMatchObject({ code: "dnevni" });
    await expect(api.startConversation({ mode: "vodi", over_limit: true })).resolves.toBeDefined();
    await api.saveSettings({ daily_minutes: 30, monthly_eur: 0 });
    await expect(api.startConversation({ mode: "vodi" })).rejects.toMatchObject({ code: "mesečni" });
    await api.saveSettings({ paid: false });
    await expect(api.startConversation({ mode: "vodi" })).resolves.toBeDefined();
    await expect(api.saveSettings({ daily_minutes: Number.NaN })).rejects.toThrow("Nije sačuvano");
  });

  it("neuspeo početak ne ostavlja prazan razgovor", async () => {
    const { api, google, baza } = await setup();
    google.error = new Error("nema kredita");
    await expect(api.startConversation({ mode: "vodi" })).rejects.toThrow("nema kredita");
    expect(await baza.all("razgovori")).toEqual([]);
  });
});

describe("reči koje same ulaze u rečnik", () => {
  const talk = async ({ api }: Awaited<ReturnType<typeof setup>>, texts: string[], ended = true) => {
    const { id } = await api.startConversation({ mode: "slobodno" });
    await api.saveProgress(id, { ...EMPTY, ended, turns: texts.map((text, seq) => ({ seq, role: seq % 2 ? "ja" : "tutor", text })) });
    return `razgovor:${id}` as const;
  };
  const accents = (words: { accented: string }[]) => words.map((word) => word.accented).sort();

  it("iz razgovora ulaze osnovne reči, a dvosmislene i sitne ne", async () => {
    const app = await setup();
    const id = await talk(app, ["Что ты читаешь дома?", "Я читаю. Замок! И осень."]);
    const added = await app.api.collected(id);
    expect(accents(added)).toEqual(["*о*сень", "д*о*ма", "чит*а*ть"]);
    expect(added.find((word) => word.accented === "чит*а*ть")).toMatchObject({
      translations: ["read"],
      status: "potvrđeno",
      source: "razgovor",
      accent_status: "proveren",
    });
    expect(accents(await app.api.collected(id))).toEqual(accents(added)); // ponovno otvaranje ekrana
    expect(await app.api.words(new URLSearchParams())).toHaveLength(3);
  });

  it("čeka kraj razgovora, a prekinut razgovor pokupi pri sledećem pokretanju", async () => {
    const app = await setup();
    const id = await talk(app, ["Осень"], false);
    expect(await app.api.collected(id)).toEqual([]);
    await app.api.collectPending();
    expect(accents(await app.api.collected(id))).toEqual(["*о*сень"]);
  });

  it("moju reč ne dira, a obrisana se ne vraća ni posle vraćanja kopije", async () => {
    const app = await setup();
    await app.api.save(await app.fromSource("читать", { translations: ["čitati"] }));
    await app.api.collected(await talk(app, ["Осень. Читаю"]));
    expect((await app.api.word(1)).translations).toEqual(["čitati"]);
    await app.api.remove(2);
    expect(await app.api.collected(await talk(app, ["Осень"]))).toEqual([]);
    const fresh = await setup();
    await fresh.api.restore(await app.api.backup());
    expect(await fresh.api.collected(await talk(fresh, ["Осень"]))).toEqual([]);
  });

  it("bez interneta čeka, i ne ulazi pola reči", async () => {
    const app = await setup();
    const id = await talk(app, ["Осень"]);
    const offline = createApi(app.baza, new Izvor(() => Promise.reject(new Error("nema mreže"))));
    await expect(offline.collected(id)).rejects.toThrow("nema mreže");
    await expect(offline.collectPending()).resolves.toBeUndefined();
    await app.api.collectPending();
    expect(accents(await app.api.collected(id))).toEqual(["*о*сень"]);
  });

  it("lekcija donosi svoje srpske prevode, a tutor prvo dobija reči koje sam sâm upisao", async () => {
    const app = await setup();
    await app.api.save({ accented: "к*е*лья", pos: "izraz", translations: ["kelija"] });
    await app.api.markDone("lessons", "o-meni");
    const added = await app.api.collected("lessons:o-meni");
    expect(added.find((word) => word.accented === "чит*а*ть")!.translations).toEqual(["čitati"]);
    await app.api.startConversation({ mode: "slobodno" });
    expect(app.last().instruction).toContain("используй их: келья (kelija), ");
  });

  it("ime usred rečenice nije reč", () => {
    expect(pomenute("Меня зовут Лев. Лев читает.")).toEqual(["зовут", "читает"]);
  });
});

describe("rezervna kopija", () => {
  it("vraća sve u drugi telefon, a ključ nije u njoj", async () => {
    const [old, fresh] = [await setup(), await setup()];
    await old.api.addLesson({ title: "Čas 1", held_on: null });
    await old.api.save(await old.fromSource("читать", { lesson_id: 1 }));
    const { id } = await old.api.startConversation({ mode: "vodi" });
    await old.api.markDone("lessons", "upoznavanje");
    await old.api.markDone("lessons", "upoznavanje");
    const file = await old.api.backup();
    expect(file).not.toContain(KEY);
    expect(await fresh.api.restore(file)).toEqual({ words: 1 });
    expect((await fresh.api.word(1)).lesson?.title).toBe("Čas 1");
    expect((await fresh.api.conversation(id)).title).toBe("Upoznavanje");
    expect((await fresh.api.settings()).has_key).toBe(true);
    expect(await fresh.api.progress()).toEqual({ lessons: ["upoznavanje"], stories: [] });
    expect((await fresh.api.home()).next_lesson?.id).toBe("nerazumevanje");
  });

  it("prihvata kopiju iz prve verzije, bez napretka", async () => {
    const { api } = await setup();
    await api.restore('{"aplikacija":"ruski","verzija":1,"reci":[],"lekcije":[],"razgovori":[]}');
    expect(await api.progress()).toEqual({ lessons: [], stories: [] });
  });

  it.each(["nije json", "null", "{}", '{"aplikacija":"ruski","verzija":1,"reci":[{}],"lekcije":[],"razgovori":[]}'])(
    "pogrešan fajl ništa ne menja: %s",
    async (text) => {
      const { api, fromSource } = await setup();
      await api.save(await fromSource("читать"));
      await expect(api.restore(text)).rejects.toThrow("Ništa nije promenjeno");
      expect(await api.words(new URLSearchParams())).toHaveLength(1);
    },
  );
});
