import type { Connection } from "../voice/types.ts";

export const POS = [
  "glagol", "imenica", "pridev", "prilog", "zamenica", "broj",
  "predlog", "veznik", "rečca", "uzvik", "izraz",
] as const;
export type Pos = (typeof POS)[number];

export const CONJUGATIONS = ["I", "II", "mešovita"] as const;
export type Conjugation = (typeof CONJUGATIONS)[number];

export const ASPECTS = ["nesvršeni", "svršeni", "dvovidski"] as const;
export type Aspect = (typeof ASPECTS)[number];

export const GENDERS = ["muški", "ženski", "srednji", "množina"] as const;
export type Gender = (typeof GENDERS)[number];

export type AccentStatus = "proveren" | "razlikuje se" | "nije proveren";
export type Forms = Record<string, string[]>;

export interface Lesson {
  id: number;
  title: string;
  held_on: string | null;
}

export interface Difference {
  field: string;
  mine: string[];
  source: string[];
}

export interface WordSummary {
  id: number;
  accented: string;
  translations: string[];
  pos: Pos;
  conjugation: Conjugation | null;
  conjugation_special: boolean;
  gender: Gender | null;
  lesson: Lesson | null;
  status: "predlog" | "potvrđeno";
  accent_status: AccentStatus;
}

export interface Word extends WordSummary {
  lemma: string;
  accented_variants: string[];
  learned_on: string | null;
  source: "škola" | "razgovor" | "lekcija" | "priča" | "ručno";
  example_ru: string | null;
  example_sr: string | null;
  note: string | null;
  accent_exception: boolean;
  aspect: Aspect | null;
  aspect_partner: string | null;
  forms: Forms;
  missing_forms: string[];
  differences: Difference[];
}

export interface WordInput {
  accented: string;
  accented_variants: string[];
  translations: string[];
  pos: Pos;
  lesson_id: number | null;
  learned_on: string | null;
  source: Word["source"];
  example_ru: string | null;
  example_sr: string | null;
  note: string | null;
  status: Word["status"];
  accent_exception: boolean;
  conjugation: Conjugation | null;
  aspect: Aspect | null;
  aspect_partner: string | null;
  gender: Gender | null;
  forms: Forms;
  missing_forms: string[];
}

export interface Issue {
  field: string;
  code: string;
  message: string;
  can_confirm: boolean;
}

export interface Check {
  issues: Issue[];
  accent_status: AccentStatus;
  differences: Difference[];
  conjugation: Conjugation | null;
  conjugation_special: boolean;
}

export interface Suggestion {
  accented: string;
  accented_variants: string[];
  pos: Pos | null;
  aspect: Aspect | null;
  aspect_partner: string | null;
  gender: Gender | null;
  forms: Forms;
  missing_forms: string[];
  conjugation: Conjugation | null;
  conjugation_special: boolean;
  translation_en: string | null;
}

export interface AccentedText {
  text: string;
  unresolved: { word: string; options: string[] }[];
}

export interface Situation {
  id: string;
  title: string;
  /** Rusko ime stanice, sa akcentom. */
  station: string;
  group: string;
  goal: string;
  phrases: string[];
}

export interface StartRequest {
  mode: "vodi" | "slobodno" | "uloga" | "prica";
  situation?: string;
  story?: string;
  over_limit?: boolean;
}

export interface Started {
  id: number;
  title: string;
  reason: string;
  connection: Connection;
  remaining_seconds: number;
  paid: boolean;
}

export interface Progress {
  seconds: number;
  turns: { seq: number; role: "ja" | "tutor"; text: string }[];
  usage: { seq: number; raw: Record<string, unknown> }[];
  ended: boolean;
}

export interface Home {
  reason: string;
  /** Situacija koju danas vodi tutor. */
  situation: string;
  situations: Situation[];
  word_count: number;
  today_seconds: number;
  daily_minutes: number;
  month_eur: number;
  paid: boolean;
  has_key: boolean;
  last_conversation: number | null;
  /** Null kad je sve završeno. */
  next_lesson: { id: string; title: string } | null;
  next_story: { id: string; title: string } | null;
}

export interface SavedConversation {
  id: number;
  started_at: string;
  seconds: number;
  title: string;
  reason: string;
  turns: { seq: number; role: "ja" | "tutor"; text: string }[];
  paid: boolean;
  cost_eur: number | null;
}

export interface Settings {
  daily_minutes: number;
  monthly_eur: number;
  /** Na besplatnom nivou se trošak samo prikazuje. */
  paid: boolean;
  has_key: boolean;
  last_backup: string | null;
}

export interface Lookup {
  accented: string;
  word_id: number | null;
  translations: string[];
  translation_en: string | null;
  grammar: string;
  suggestion: Omit<Suggestion, "conjugation_special" | "translation_en"> | null;
}
