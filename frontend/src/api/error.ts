import type { Issue } from "./types.ts";

/** Greška sa porukom koju korisnik može da razume. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly issues: Issue[] = [],
    readonly wordId: number | null = null,
    readonly code: string | null = null,
  ) {
    super(message);
  }
}
