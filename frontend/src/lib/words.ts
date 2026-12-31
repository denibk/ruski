import type { AccentStatus, Pos, WordSummary } from "../api/types.ts";

export interface Slot {
  key: string;
  label: string;
  /** Oznaka je ruska zamenica, pa se prikazuje sa akcentom. */
  russian?: boolean;
}

export const PRESENT: Slot[] = [
  { key: "sg1", label: "я", russian: true },
  { key: "sg2", label: "ты", russian: true },
  { key: "sg3", label: "он, он*а*, он*о*", russian: true },
  { key: "pl1", label: "мы", russian: true },
  { key: "pl2", label: "вы", russian: true },
  { key: "pl3", label: "он*и*", russian: true },
];

export const PAST: Slot[] = [
  { key: "past_m", label: "muški rod" },
  { key: "past_f", label: "ženski rod" },
  { key: "past_n", label: "srednji rod" },
  { key: "past_pl", label: "množina" },
];

export const NOUN: Slot[] = [
  { key: "sg_gen", label: "genitiv jednine" },
  { key: "pl_nom", label: "nominativ množine" },
];

export const slotsFor = (pos: Pos | ""): Slot[] =>
  pos === "glagol" ? [...PRESENT, ...PAST] : pos === "imenica" ? NOUN : [];

export const presentTitle = (aspect: string, accented: string) => {
  if (accented === "быть") return "Buduće vreme"; // jedini glagol sa posebnim budućim oblicima
  return aspect === "svršeni" ? "Prosto buduće vreme" : "Sadašnje vreme";
};

export const ACCENT_STATUS: Record<AccentStatus, string> = {
  proveren: "Akcenat proveren",
  "razlikuje se": "Razlikuje se od izvora",
  "nije proveren": "Akcenat nije proveren",
};

export function grammar(word: Pick<WordSummary, "conjugation" | "conjugation_special" | "gender">): string {
  if (word.conjugation) {
    const name = word.conjugation === "mešovita" ? "mešovita konjugacija" : `${word.conjugation} konjugacija`;
    return word.conjugation_special ? `${name}, poseban obrazac` : name;
  }
  if (word.gender === "množina") return "samo množina";
  return word.gender ? `${word.gender} rod` : "";
}

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("sr-Latn", { day: "numeric", month: "long", year: "numeric" });

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const minutes = (seconds: number) => (seconds > 0 && seconds < 60 ? "manje od 1" : String(Math.floor(seconds / 60)));

export const euros = (amount: number) =>
  `${amount.toLocaleString("sr-Latn", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
