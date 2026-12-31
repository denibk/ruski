/** Razgovori, limiti i trošak. Sve se čuva u telefonu. */

import { ApiError } from "../api/error.ts";
import type { Home, Lesson, Progress, SavedConversation, Settings, StartRequest, Started } from "../api/types.ts";
import { LESSONS, next, STORIES } from "../domain/gradivo.ts";
import { instruction, type KnownWord, makePlan } from "../domain/plan.ts";
import { SITUATIONS } from "../domain/situacije.ts";
import { cost, parseGemini, type Tokens } from "../domain/trosak.ts";
import config from "../model.json";
import type { connectionFor } from "../voice/token.ts";
import type { Connection } from "../voice/types.ts";
import type { Baza } from "./baza.ts";
import { readProgress } from "./napredak.ts";
import type { Recnik } from "./recnik.ts";

export interface ConversationRow {
  id: number;
  started_at: string;
  ended_at: string | null;
  seconds: number;
  mode: StartRequest["mode"];
  situation: string | null;
  /** Stariji razgovori nemaju sačuvan naslov. */
  title?: string;
  reason: string;
  model: string;
  instruction: string;
  turns: Progress["turns"];
  usage: (Tokens & { seq: number })[];
}

interface State extends Omit<Settings, "has_key"> {
  id: 1;
  key: string;
}

const DEFAULT: State = { id: 1, daily_minutes: 30, monthly_eur: 4, paid: true, last_backup: null, key: "" };
const PRACTISED_AFTER = 180; // kraći razgovor ne računamo kao vežbanje situacije
const RECAP_TURNS = 12;
const TITLES = { vodi: "Vođeni čas", slobodno: "Slobodan razgovor", uloga: "Uloga", prica: "Priča" };

export class Razgovori {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private baza: Baza,
    private recnik: Recnik,
    private connect: typeof connectionFor,
  ) {}

  private state = async (): Promise<State> => ({ ...DEFAULT, ...(await this.baza.get<State>("stanje", 1)) });
  private rows = () => this.baza.all<ConversationRow>("razgovori");

  /** Ključ se nikad ne vraća ekranu, samo podatak da postoji. */
  async settings(): Promise<Settings> {
    const { key, id: _, ...rest } = await this.state();
    return { ...rest, has_key: key !== "" };
  }

  async saveSettings(changes: Partial<Omit<Settings, "has_key">>): Promise<void> {
    const next = { ...(await this.state()), ...changes };
    const between = (value: number, low: number, high: number) => value >= low && value <= high;
    if (!between(next.daily_minutes, 1, 600) || !between(next.monthly_eur, 0, 1000))
      throw new ApiError("Nije sačuvano. Upiši od 1 do 600 minuta i od 0 do 1000 evra.");
    await this.baza.put("stanje", next);
  }

  /** Proverava ključ kod Google-a, pa ga čuva. Prazan ključ briše sačuvani. */
  async saveKey(key: string): Promise<void> {
    if (key.trim()) await this.connect(key.trim());
    await this.baza.put("stanje", { ...(await this.state()), key: key.trim() });
  }

  private async plan(request: StartRequest) {
    const lessons = new Map((await this.baza.all<Lesson>("lekcije")).map((lesson) => [lesson.id, lesson]));
    const known: KnownWord[] = (await this.recnik.rows())
      .filter((word) => word.status === "potvrđeno")
      // Reči koje sam sam upisao idu ispred onih koje su same ušle.
      .sort((a, b) => Number(!!a.poreklo) - Number(!!b.poreklo) || b.created_at.localeCompare(a.created_at) || b.id - a.id)
      .map((word) => ({
        accented: word.accented,
        translation: word.translations[0]!,
        lesson: lessons.get(word.lesson_id ?? -1) ?? null,
      }));
    const practised = new Map<string, number>();
    for (const { situation, seconds } of await this.rows())
      if (situation && seconds >= PRACTISED_AFTER) practised.set(situation, (practised.get(situation) ?? 0) + 1);
    return { ...makePlan(request, known, practised, await readProgress(this.baza)), wordCount: known.length };
  }

  private async spent() {
    const rows = await this.rows();
    const now = new Date();
    const since = (date: Date) => rows.filter((row) => new Date(row.started_at) >= date);
    return {
      today: since(new Date(now.getFullYear(), now.getMonth(), now.getDate())).reduce((sum, row) => sum + row.seconds, 0),
      month: since(new Date(now.getFullYear(), now.getMonth())).reduce((sum, r) => sum + (cost(r.usage, r.model) ?? 0), 0),
      last: rows.findLast((row) => row.turns.length > 0)?.id ?? null,
    };
  }

  async home(): Promise<Home> {
    const [{ today, month, last }, plan, settings, done] = await Promise.all([
      this.spent(),
      this.plan({ mode: "vodi" }),
      this.settings(),
      readProgress(this.baza),
    ]);
    return {
      reason: plan.reason,
      situation: plan.situation!.id,
      situations: SITUATIONS,
      word_count: plan.wordCount,
      today_seconds: today,
      daily_minutes: settings.daily_minutes,
      month_eur: month,
      paid: settings.paid,
      has_key: settings.has_key,
      last_conversation: last,
      next_lesson: next(LESSONS, done.lessons),
      next_story: next(STORIES, done.stories),
    };
  }

  async start(request: StartRequest): Promise<Started> {
    const state = await this.state();
    if (!state.key) throw new ApiError("Prvo upiši Gemini ključ.", [], null, "kljuc");
    const { today, month } = await this.spent();
    const limit = state.daily_minutes * 60;
    if (!request.over_limit) {
      if (today >= limit)
        throw new ApiError(`Danas si već pričao ${state.daily_minutes} minuta, koliki ti je dnevni limit.`, [], null, "dnevni");
      if (state.paid && month >= state.monthly_eur)
        throw new ApiError(`Mesečni limit od ${state.monthly_eur} € je dostignut.`, [], null, "mesečni");
    }
    const plan = await this.plan(request);
    const text = instruction(plan, request.mode);
    const connection = await this.connect(state.key, text); // pre upisa, da neuspeh ne ostavi prazan razgovor
    const id = await this.baza.put("razgovori", {
      started_at: new Date().toISOString(),
      ended_at: null,
      seconds: 0,
      mode: request.mode,
      situation: plan.situation?.id ?? null,
      title: plan.title,
      reason: plan.reason,
      model: config.model,
      instruction: text,
      turns: [],
      usage: [],
    } satisfies Omit<ConversationRow, "id">);
    return {
      id,
      reason: plan.reason,
      title: plan.title,
      connection,
      remaining_seconds: today < limit ? limit - today : limit,
      paid: state.paid,
    };
  }

  private async row(id: number): Promise<ConversationRow> {
    const row = await this.baza.get<ConversationRow>("razgovori", id);
    if (!row) throw new ApiError("Ovaj razgovor ne postoji.");
    return row;
  }

  /** Sa oznakom sesije model pamti sve. Bez nje dobija kraj transkripta. */
  async resume(id: number, handle: string | null): Promise<Connection> {
    const row = await this.row(id);
    let text = row.instruction;
    if (!handle && row.turns.length) {
      const recap = row.turns.slice(-RECAP_TURNS).map((turn) => `${turn.role === "ja" ? "Ученик" : "Ты"}: ${turn.text}`);
      text += `\n\nСвязь прервалась. Не здоровайся снова, продолжи этот разговор:\n${recap.join("\n")}`;
    }
    return this.connect((await this.state()).key, text, handle);
  }

  /** Jedno po jedno, da dva čuvanja u isto vreme ne pregaze jedno drugo. */
  progress(id: number, data: Progress): Promise<{ cost_eur: number | null }> {
    const next = this.queue.then(async () => {
      const row = await this.row(id);
      const turns = new Map(row.turns.map((turn) => [turn.seq, turn]));
      for (const turn of data.turns) turns.set(turn.seq, turn);
      row.turns = [...turns.values()].sort((a, b) => a.seq - b.seq);
      const known = new Set(row.usage.map(({ seq }) => seq));
      row.usage.push(...data.usage.filter(({ seq }) => !known.has(seq)).map(({ seq, raw }) => ({ seq, ...parseGemini(raw) })));
      row.seconds = Math.max(row.seconds, data.seconds);
      if (data.ended) row.ended_at ??= new Date().toISOString();
      await this.baza.put("razgovori", row);
      return { cost_eur: cost(row.usage, row.model) };
    });
    this.queue = next.catch(() => {});
    return next;
  }

  /** Replike za rečnik, ili null dok razgovor još traje. */
  async replike(id: number, pokretanje: boolean): Promise<string[] | null> {
    await this.queue; // poslednje čuvanje možda još nije gotovo
    const row = await this.baza.get<ConversationRow>("razgovori", id);
    return row && !row.ended_at && !pokretanje ? null : (row?.turns ?? []).map((turn) => turn.text);
  }

  async conversation(id: number): Promise<SavedConversation> {
    const row = await this.row(id);
    return {
      id,
      started_at: row.started_at,
      seconds: row.seconds,
      title: row.title ?? SITUATIONS.find((situation) => situation.id === row.situation)?.title ?? TITLES[row.mode],
      reason: row.reason,
      turns: row.turns,
      paid: (await this.state()).paid,
      cost_eur: cost(row.usage, row.model),
    };
  }
}
