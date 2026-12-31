/** Teme su linije metroa: svaka ima broj i boju, a njene lekcije su stanice. */

import { type PlanSituation, SITUATIONS } from "./situacije.ts";

export interface Linija {
  broj: number;
  /** Klasa iz styles.css, daje boju linije. */
  klasa: string;
  naziv: string;
  stanice: PlanSituation[];
}

export const LINIJE: Linija[] = [...new Set(SITUATIONS.map(({ group }) => group))].map((naziv, i) => ({
  broj: i + 1,
  klasa: `l${i + 1}`,
  naziv,
  stanice: SITUATIONS.filter(({ group }) => group === naziv),
}));

export const linijaZa = (id: string): Linija =>
  LINIJE.find(({ stanice }) => stanice.some((stanica) => stanica.id === id))!;
export const stanicaZa = (id: string): PlanSituation => SITUATIONS.find((stanica) => stanica.id === id)!;
