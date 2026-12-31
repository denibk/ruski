import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Progress } from "../api/types.ts";
import { type Backend, Conversation, fatalReason } from "./conversation.ts";
import { addText, closeTurns, type Turn } from "./transcript.ts";
import type { AudioIO, VoiceEvents } from "./types.ts";

const connection = { provider: "lažni", url: "ws://x", setup: {} };
const pcm = new Int16Array(10);

function setup(remaining = 1800) {
  const sessions: { events: VoiceEvents; sent: string[]; notes: string[]; closed: boolean }[] = [];
  const saved: Progress[] = [];
  let playing = false;
  let microphone = (_pcm: ArrayBuffer) => {};
  const heard: number[] = [];
  const audio = {
    open: vi.fn(async (onChunk: (pcm: ArrayBuffer) => void) => void (microphone = onChunk)),
    play: vi.fn(() => void (playing = true)),
    flush: vi.fn(() => void (playing = false)),
    isPlaying: () => playing,
    setMuted: vi.fn(),
    close: vi.fn(),
  } satisfies AudioIO;
  const backend = {
    start: vi.fn(async () => ({ id: 7, title: "Čas", reason: "zato", connection, remaining_seconds: remaining, paid: true })),
    resume: vi.fn(async (_id: number, _handle: string | null) => connection),
    progress: vi.fn(async (_id: number, progress: Progress) => {
      saved.push(progress);
      return { cost_eur: 0.01 };
    }),
    accents: vi.fn(async (text: string) => text.replace("Привет", "Прив*е*т")),
  } satisfies Backend;
  const conversation = new Conversation(
    backend,
    (_connection, events) => {
      const session = { events, sent: [] as string[], notes: [] as string[], closed: false };
      sessions.push(session);
      return {
        sendAudio: (pcm) => void heard.push(new Int16Array(pcm)[0]!),
        sendText: (text) => void session.sent.push(text),
        remember: (text) => void session.notes.push(text),
        close: () => void (session.closed = true),
      };
    },
    audio,
  );
  /** Šta je od glasnog zvuka iz mikrofona stiglo do modela. */
  const speak = () => {
    microphone(new Int16Array([900]).buffer);
    return heard.at(-1);
  };
  return { speak, conversation, sessions, saved, audio, backend, stopPlaying: () => void (playing = false) };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("razgovor", () => {
  it("tutor počinje prvi, a stanje prati ko govori", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    expect(t.conversation.getState().phase).toBe("povezivanje");
    t.sessions[0]!.events.onReady();
    expect(t.sessions[0]!.sent).toHaveLength(1);
    t.sessions[0]!.events.onAudio(pcm);
    expect(t.conversation.getState().phase).toBe("govorim");
    t.stopPlaying();
    t.sessions[0]!.events.onGenerated();
    await vi.advanceTimersByTimeAsync(1000);
    expect(t.conversation.getState().phase).toBe("slušam");
  });

  it("dok tutor govori mikrofon šalje tišinu, a otvara se čim završi", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    const { events } = t.sessions[0]!;
    events.onReady();
    expect(t.speak()).toBe(900);
    events.onAudio(pcm);
    expect(t.speak()).toBe(0);
    t.stopPlaying(); // pauza u mreži, odgovor još nije ceo
    expect(t.speak()).toBe(0);
    events.onGenerated();
    expect(t.speak()).toBe(900);
    expect(t.conversation.getState().phase).toBe("slušam");
  });

  it("dugme prekida tutora, a ostatak tog odgovora se ne pušta", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    const { events } = t.sessions[0]!;
    events.onReady();
    events.onAudio(pcm);
    t.conversation.interrupt();
    expect(t.audio.flush).toHaveBeenCalled();
    events.onAudio(pcm);
    expect(t.audio.play).toHaveBeenCalledTimes(1);
    expect(t.speak()).toBe(900);
    events.onInterrupted(); // Gemini čuje mene
    events.onAudio(pcm);
    expect(t.audio.play).toHaveBeenCalledTimes(2);
    events.onTurnComplete();
    t.conversation.interrupt(); // odgovor je već ceo, pa sledeći mora da se čuje
    events.onAudio(pcm);
    expect(t.audio.play).toHaveBeenCalledTimes(3);
  });

  it("mikrofon ne ostaje zatvoren ako kraj odgovora ne stigne", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    t.sessions[0]!.events.onReady();
    t.sessions[0]!.events.onAudio(pcm);
    t.stopPlaying();
    await vi.advanceTimersByTimeAsync(4000);
    expect(t.speak()).toBe(900);
  });

  it("prekid koji javi Gemini odmah gasi zvuk", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    t.sessions[0]!.events.onReady();
    t.sessions[0]!.events.onAudio(pcm);
    t.sessions[0]!.events.onInterrupted();
    expect(t.audio.flush).toHaveBeenCalled();
    expect(t.conversation.getState().phase).toBe("slušam");
  });

  it("čuva replike i tokene i naknadno dodaje akcente", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    const { events } = t.sessions[0]!;
    events.onReady();
    events.onText("tutor", "Привет");
    events.onGenerated();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.conversation.getState().turns[0]).toMatchObject({ accented: "Прив*е*т", done: false });
    events.onUsage({ promptTokenCount: 5 });
    events.onTurnComplete();
    await vi.advanceTimersByTimeAsync(0);
    expect(t.saved[0]!.turns).toEqual([{ seq: 0, role: "tutor", text: "Привет" }]);
    expect(t.saved[0]!.usage).toHaveLength(1);
    expect(t.conversation.getState().turns[0]!.accented).toBe("Прив*е*т");
  });

  it("posle prekida nastavlja istu sesiju bez novog pozdrava", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    t.sessions[0]!.events.onReady();
    t.sessions[0]!.events.onHandle("h1");
    t.sessions[0]!.events.onLost("goAway");
    expect(t.conversation.getState().phase).toBe("prekid");
    await vi.advanceTimersByTimeAsync(600);
    expect(t.backend.resume).toHaveBeenCalledWith(7, "h1");
    t.sessions[1]!.events.onReady();
    expect(t.sessions[1]!.sent).toEqual([]);
    expect(t.conversation.getState().phase).toBe("slušam");
  });

  it("stariji deo razgovora pamti kao tekst, i posle prekida", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    const { events } = t.sessions[0]!;
    events.onReady();
    for (let i = 0; i < 3; i++) {
      events.onText("ja", `Меня зовут Иван ${i}`);
      events.onText("tutor", "Хорошо");
      events.onTurnComplete();
    }
    expect(t.sessions[0]!.notes).toHaveLength(1);
    expect(t.sessions[0]!.notes[0]).toContain("Ученик: Меня зовут Иван 0");
    expect(t.sessions[0]!.notes[0]).not.toContain("Иван 1"); // još je u zvuku
    events.onHandle("h1");
    events.onLost("goAway");
    await vi.advanceTimersByTimeAsync(600);
    t.sessions[1]!.events.onReady();
    expect(t.sessions[1]!.notes[0]).toContain("Иван 0");
    await t.conversation.end();
  });

  it("odustaje posle tri pokušaja, a razgovor ostaje sačuvan", async () => {
    const t = setup();
    t.backend.resume.mockRejectedValue(new Error("nema mreže"));
    await t.conversation.start({ mode: "vodi" });
    t.sessions[0]!.events.onReady();
    t.sessions[0]!.events.onLost("");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.backend.resume).toHaveBeenCalledTimes(3);
    expect(t.conversation.getState().phase).toBe("kraj");
    expect(t.saved.at(-1)!.ended).toBe(true);
  });

  it("ne pokušava ponovo kad je limit potrošen", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    t.sessions[0]!.events.onLost("You exceeded your current quota");
    expect(t.conversation.getState().message).toContain("limit je potrošen");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(t.backend.resume).not.toHaveBeenCalled();
  });

  it("prekida posle dva minuta tišine i na dnevnom limitu", async () => {
    const quiet = setup();
    await quiet.conversation.start({ mode: "vodi" });
    quiet.sessions[0]!.events.onReady();
    await vi.advanceTimersByTimeAsync(119_000);
    expect(quiet.conversation.getState().phase).toBe("slušam");
    await vi.advanceTimersByTimeAsync(1000);
    expect(quiet.conversation.getState().message).toContain("tišina");

    const limited = setup(10);
    await limited.conversation.start({ mode: "vodi" });
    limited.sessions[0]!.events.onReady();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(limited.conversation.getState().message).toContain("dnevni limit");
    expect(limited.sessions[0]!.closed).toBe(true);
  });

  it("ako čuvanje ne uspe, podaci idu sledeći put", async () => {
    const t = setup();
    await t.conversation.start({ mode: "vodi" });
    t.sessions[0]!.events.onReady();
    t.backend.progress.mockRejectedValueOnce(new Error("pad"));
    t.sessions[0]!.events.onUsage({ a: 1 });
    t.sessions[0]!.events.onText("ja", "Да");
    t.sessions[0]!.events.onTurnComplete();
    await vi.advanceTimersByTimeAsync(0);
    await t.conversation.end();
    expect(t.saved[0]).toMatchObject({ usage: [{ seq: 0 }], turns: [{ text: "Да" }], ended: true });
  });

  it("bez mikrofona razgovor ne počinje", async () => {
    const t = setup();
    t.audio.open.mockRejectedValueOnce(new Error("Mikrofon nije dozvoljen."));
    expect((await t.conversation.start({ mode: "vodi" }))?.message).toContain("Mikrofon");
    expect(t.backend.start).not.toHaveBeenCalled();
    expect(t.conversation.getState().phase).toBe("miruje");
  });
});

describe("transkript", () => {
  it("moj tekst koji zakasni ide ispred odgovora", () => {
    let turns: Turn[] = addText([], "tutor", "Как дела?");
    turns = closeTurns(turns);
    turns = addText(turns, "tutor", "Отлично");
    turns = addText(turns, "ja", " Хорошо");
    turns = addText(turns, "ja", " всё");
    expect(turns.map((t) => [t.seq, t.role, t.text])).toEqual([
      [0, "tutor", "Как дела?"],
      [1, "ja", "Хорошо всё"],
      [2, "tutor", "Отлично"],
    ]);
  });
});

it("prepoznaje poruku o nedostupnom besplatnom nivou", () => {
  expect(fatalReason("The Gemini API free tier is not available for this project.")).toContain("besplatan pristup");
  expect(fatalReason("Your prepayment credits are depleted. Please go to AI Studio")).toContain("nema više kredita");
  expect(fatalReason("Internal error")).toBeNull();
});
