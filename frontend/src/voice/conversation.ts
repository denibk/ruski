import type { Progress, StartRequest, Started } from "../api/types.ts";
import type { AudioIO, Connection, ConnectVoice, VoiceClient, VoiceEvents } from "./types.ts";
import { addText, closeTurns, notes, type Turn } from "./transcript.ts";

export type Phase = "miruje" | "povezivanje" | "slušam" | "govorim" | "prekid" | "kraj";

export interface ConversationState {
  phase: Phase;
  id: number | null;
  title: string;
  reason: string;
  turns: Turn[];
  seconds: number;
  remaining: number;
  muted: boolean;
  /** Na plaćenom nivou se prikazuje stvarni trošak. */
  paid: boolean;
  costEur: number | null;
  /** Zašto je razgovor završen ili nije počeo. */
  message: string | null;
}

export interface Backend {
  start(request: StartRequest): Promise<Started>;
  resume(id: number, handle: string | null): Promise<Connection>;
  progress(id: number, progress: Progress): Promise<{ cost_eur: number | null }>;
  accents(text: string): Promise<string>;
}

export const COMMANDS = {
  sporije: "[Говори медленнее и проще. Повтори последнюю фразу медленно.]",
  ponovi: "[Повтори последнюю фразу слово в слово.]",
  objasni: "[Кратко объясни на сербском языке (ekavica) то, что ты только что сказал. Потом вернись к русскому.]",
  kako: (text: string) =>
    `[Как сказать по-русски: «${text}»? Скажи фразу медленно, попроси меня повторить и продолжай разговор.]`,
};

const OPENING = "[Начни разговор первым.]";
const CONTINUE = "[Связь восстановлена. Коротко продолжи разговор.]";
const SILENCE_SECONDS = 120;
export const WARNING_SECONDS = 300;
const RETRY_DELAYS = [500, 2000, 5000];
const SAVE_EVERY = 15;
const STALL_SECONDS = 4;
const REMEMBER_EVERY = 6; // replika

/** Greške koje ponovno povezivanje ne može da popravi. */
export function fatalReason(reason: string): string | null {
  // Pre provere za "billing", jer obe poruke pominju naplatu.
  if (/credits are depleted|prepayment/i.test(reason))
    return "Gemini projekat nema više kredita. Dopuni ga u Google AI Studiju ili upiši drugi ključ.";
  if (/free tier is not available|billing/i.test(reason))
    return "Google ne daje besplatan pristup ovom Gemini projektu. Proveri status projekta u Google AI Studiju.";
  if (/quota|rate limit|exhausted/i.test(reason))
    return "Gemini limit je potrošen. Razgovor je sačuvan, a rečnik i dalje radi.";
  if (/api key|credential|unauthenticated/i.test(reason)) return "Gemini ključ nije ispravan. Proveri ga u podešavanjima.";
  if (/not found|not supported/i.test(reason)) return "Glasovni model više nije dostupan.";
  return null;
}

const INITIAL: ConversationState = {
  phase: "miruje",
  id: null,
  title: "",
  reason: "",
  turns: [],
  seconds: 0,
  remaining: 0,
  muted: false,
  paid: false,
  costEur: null,
  message: null,
};

/** Vodi jedan razgovor. Ne zna ni za React ni za Gemini, pa se testira bez browsera. */
export class Conversation {
  private state = INITIAL;
  private listeners = new Set<() => void>();
  private client: VoiceClient | null = null;
  private handle: string | null = null;
  private attempt = 0;
  private remembered = 0;
  private quiet = 0;
  /** Tutorov odgovor još stiže. Pauza u mreži nije kraj rečenice. */
  private generating = false;
  private turnOpen = false;
  /** Posle dugmeta za prekid: ostatak ovog odgovora se ne pušta. */
  private skipping = false;
  /** Sekunde bez zvuka usred odgovora. */
  private stalled = 0;
  private saved = new Map<number, string>();
  private usage: { seq: number; raw: Record<string, unknown> }[] = [];
  private usageSeq = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** Menja se na svakom početku i kraju, da zakasneli odgovori ne ožive stari razgovor. */
  private run = 0;

  constructor(
    private backend: Backend,
    private connect: ConnectVoice,
    private audio: AudioIO,
  ) {}

  getState = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private set(changes: Partial<ConversationState>) {
    this.state = { ...this.state, ...changes };
    for (const listener of this.listeners) listener();
  }

  get active() {
    return !["miruje", "kraj"].includes(this.state.phase);
  }

  /** Vraća grešku ako razgovor nije mogao da počne. */
  async start(request: StartRequest): Promise<Error | null> {
    if (this.active) return null;
    const run = ++this.run;
    this.handle = null;
    this.attempt = 0;
    this.remembered = 0;
    this.quiet = 0;
    this.usageSeq = 0;
    this.usage = [];
    this.saved.clear();
    this.set({ ...INITIAL, phase: "povezivanje" });
    try {
      await this.audio.open((pcm) => {
        this.settle();
        // Telefon čuje tutora iz svog zvučnika, a Gemini bi pomislio da ja pričam.
        // Zato dok tutor govori ide tišina. Upada se dugmetom, a ne glasom.
        const closed = this.state.phase === "govorim" || this.audio.isPlaying();
        if (!this.state.muted) this.client?.sendAudio(closed ? new ArrayBuffer(pcm.byteLength) : pcm);
      });
      const started = await this.backend.start(request);
      if (run !== this.run) return null;
      this.set({
        id: started.id,
        title: started.title,
        reason: started.reason,
        remaining: started.remaining_seconds,
        paid: started.paid,
      });
      this.open(started.connection, OPENING);
      this.timer = setInterval(() => this.tick(), 1000);
      return null;
    } catch (error) {
      if (run !== this.run) return null;
      this.audio.close();
      this.set({ phase: "miruje", message: (error as Error).message });
      return error as Error;
    }
  }

  private open(connection: Connection, greeting: string | null) {
    const run = this.run;
    this.answerEnded();
    const guard =
      <A extends unknown[]>(handler: (...args: A) => void) =>
      (...args: A) => {
        if (run === this.run) handler(...args);
      };
    const events: VoiceEvents = {
      onReady: guard(() => {
        this.set({ phase: "slušam" });
        this.remember(true); // nova veza ima samo početno uputstvo
        if (greeting) this.client?.sendText(greeting);
      }),
      onAudio: guard((pcm) => {
        this.attempt = 0;
        this.turnOpen = true;
        if (this.skipping) return;
        this.generating = true;
        this.audio.play(pcm);
        if (this.state.phase !== "govorim") this.set({ phase: "govorim" });
      }),
      onText: guard((role, text) => {
        if (role === "ja") this.quiet = 0;
        this.set({ turns: addText(this.state.turns, role, text) });
      }),
      onInterrupted: guard(() => {
        this.answerEnded();
        this.audio.flush();
        this.finishTurns();
        this.set({ phase: "slušam" });
      }),
      onGenerated: guard(() => {
        this.generating = false;
        for (const turn of this.state.turns) if (!turn.done) void this.addAccents(turn);
      }),
      onTurnComplete: guard(() => {
        this.answerEnded();
        this.finishTurns();
      }),
      onUsage: guard((raw) => this.usage.push({ seq: this.usageSeq++, raw })),
      onHandle: guard((handle) => {
        this.handle = handle;
      }),
      onLost: guard((reason) => void this.reconnect(reason)),
    };
    this.client = this.connect(connection, events);
  }

  private answerEnded() {
    this.generating = false;
    this.turnOpen = false;
    this.skipping = false;
  }

  /** Tutor je završio tek kad je ceo odgovor stigao i odsviran. */
  private settle() {
    if (this.state.phase === "govorim" && !this.generating && !this.audio.isPlaying()) this.set({ phase: "slušam" });
  }

  /** Dugme za prekid: tutor odmah ućuti, a mikrofon se otvara. */
  interrupt() {
    if (this.state.phase !== "govorim") return;
    this.skipping = this.turnOpen;
    this.generating = false;
    this.quiet = 0;
    this.audio.flush();
    this.set({ phase: "slušam" });
  }

  private finishTurns() {
    const pending = this.state.turns.filter((turn) => !turn.done);
    if (pending.length === 0) return;
    this.set({ turns: closeTurns(this.state.turns) });
    this.remember();
    void this.save();
    for (const turn of pending) if (!turn.accented) void this.addAccents(turn);
  }

  private remember(force = false) {
    const { turns } = this.state;
    if (!force && turns.length - this.remembered < REMEMBER_EVERY) return;
    const text = notes(turns);
    if (text === null) return;
    this.remembered = turns.length;
    this.client?.remember(text);
  }

  private async addAccents({ text, role }: Turn) {
    if (!/[а-яё]/i.test(text)) return;
    const run = this.run;
    const accented = await this.backend.accents(text).catch(() => null);
    if (accented === null || run !== this.run) return;
    this.set({
      turns: this.state.turns.map((turn) => (turn.text === text && turn.role === role ? { ...turn, accented } : turn)),
    });
  }

  private async reconnect(reason: string) {
    const fatal = fatalReason(reason);
    if (fatal) return this.end(fatal);
    const run = this.run;
    this.client = null;
    this.audio.flush();
    this.finishTurns();
    this.set({ phase: "prekid" });
    while (this.attempt < RETRY_DELAYS.length) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS[this.attempt++]));
      if (run !== this.run) return;
      try {
        await this.save();
        const connection = await this.backend.resume(this.state.id!, this.handle);
        if (run !== this.run) return;
        // Stara oznaka možda više ne važi, pa sledeći pokušaj ide sa transkriptom.
        const greeting = this.handle ? null : CONTINUE;
        this.handle = null;
        this.open(connection, greeting);
        return;
      } catch {
        // sledeći pokušaj
      }
    }
    await this.end("Veza je pukla i nije uspelo ponovno povezivanje. Razgovor je sačuvan.");
  }

  private tick() {
    // Ako kraj odgovora nikad ne stigne, mikrofon ne sme da ostane zatvoren.
    this.stalled = this.state.phase === "govorim" && !this.audio.isPlaying() ? this.stalled + 1 : 0;
    if (this.stalled >= STALL_SECONDS) this.generating = false;
    this.settle();
    const { phase, seconds, remaining } = this.state;
    if (phase !== "slušam" && phase !== "govorim") return;
    this.quiet = phase === "govorim" ? 0 : this.quiet + 1;
    this.set({ seconds: seconds + 1, remaining: remaining - 1 });
    if (this.quiet >= SILENCE_SECONDS) void this.end("Razgovor je završen jer je dva minuta bila tišina.");
    else if (remaining - 1 <= 0) void this.end("Dostigao si dnevni limit. Možeš da ga promeniš u podešavanjima.");
    else if ((seconds + 1) % SAVE_EVERY === 0) void this.save();
  }

  private async save(ended = false): Promise<void> {
    const { id, turns, seconds } = this.state;
    if (id === null) return;
    const changed = turns.filter((turn) => this.saved.get(turn.seq) !== turn.role + turn.text);
    const usage = this.usage;
    this.usage = [];
    try {
      const result = await this.backend.progress(id, {
        seconds,
        turns: changed.map(({ seq, role, text }) => ({ seq, role, text })),
        usage,
        ended,
      });
      for (const turn of changed) this.saved.set(turn.seq, turn.role + turn.text);
      if (this.state.id === id) this.set({ costEur: result.cost_eur });
    } catch {
      this.usage = [...usage, ...this.usage]; // ništa se ne gubi, ide sa sledećim čuvanjem
    }
  }

  command(text: string) {
    this.audio.flush();
    this.quiet = 0;
    this.client?.sendText(text);
  }

  toggleMute() {
    const muted = !this.state.muted;
    this.audio.setMuted(muted);
    this.set({ muted });
  }

  async end(message: string | null = null) {
    if (!this.active) return;
    this.run++;
    if (this.timer) clearInterval(this.timer);
    this.client?.close();
    this.client = null;
    this.audio.close();
    this.set({ phase: "kraj", message, turns: closeTurns(this.state.turns) });
    await this.save(true);
  }
}
