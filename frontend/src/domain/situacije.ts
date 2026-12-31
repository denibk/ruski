import type { Situation } from "../api/types.ts";
import data from "./situacije.json";

export interface PlanSituation extends Situation {
  /** Uloga tutora, na ruskom, samo za uputstvo. */
  role: string;
}

export const SITUATIONS: PlanSituation[] = data;
