export interface Turn {
  seq: number;
  role: "ja" | "tutor";
  text: string;
  /** Tekst sa akcentima stiže naknadno i ne usporava zvuk. */
  accented?: string;
  done: boolean;
}

/** Dodaje komad transkripta. Moj tekst ume da stigne posle početka odgovora,
 *  pa tada ide ispred tutorove replike koja je u toku. */
export function addText(turns: Turn[], role: Turn["role"], text: string): Turn[] {
  const open = turns.findLastIndex((turn) => turn.role === role && !turn.done);
  if (open >= 0) return turns.with(open, { ...turns[open]!, text: turns[open]!.text + text, accented: undefined });

  const trimmed = text.trimStart();
  if (!trimmed) return turns;
  const seq = turns.reduce((max, turn) => Math.max(max, turn.seq), -1) + 1;
  const turn: Turn = { seq, role, text: trimmed, done: false };
  const answer = turns.findIndex((other) => other.role === "tutor" && !other.done);
  if (role === "tutor" || answer < 0) return [...turns, turn];
  // Zameni redne brojeve, da i sačuvani razgovor ima isti redosled.
  const tutor = turns[answer]!;
  return [...turns.slice(0, answer), { ...turn, seq: tutor.seq }, { ...tutor, seq }];
}

const RECENT = 4; // ovo model još pamti kao zvuk
const FIRST = 4; // ime i predstavljanje su skoro uvek na početku
const LAST = 20;

/** Zapisnik starijih replika, ili null dok je razgovor kratak. */
export function notes(turns: Turn[]): string | null {
  const old = turns.filter((turn) => turn.done).slice(0, -RECENT);
  if (old.length === 0) return null;
  const kept = old.length > FIRST + LAST ? [...old.slice(0, FIRST), ...old.slice(-LAST)] : old;
  const lines = kept.map((turn) => `${turn.role === "ja" ? "Ученик" : "Ты"}: ${turn.text.slice(0, 200)}`);
  return `Раньше в этом разговоре (помни это, не начинай заново):\n${lines.join("\n")}`;
}

export const closeTurns = (turns: Turn[]): Turn[] =>
  turns.some((turn) => !turn.done) ? turns.map((turn) => (turn.done ? turn : { ...turn, done: true })) : turns;
