/** Trošak iz stvarno prijavljenih tokena, nikad iz minuta. */

import config from "../model.json";

const KINDS = ["input_text", "input_audio", "output_text", "output_audio", "cached_text", "cached_audio"] as const;
export type Tokens = Record<(typeof KINDS)[number], number>;

interface Meta {
  promptTokenCount?: number;
  promptTokensDetails?: Detail[];
  responseTokenCount?: number;
  responseTokensDetails?: Detail[];
  cachedContentTokenCount?: number;
  cacheTokensDetails?: Detail[];
  thoughtsTokenCount?: number;
}
type Detail = { modality?: string; tokenCount?: number };

/** Što nije razvrstano po vrsti računa kao skuplji zvuk. */
function split(details: Detail[] = [], total = 0) {
  const sum = (audio: boolean) =>
    details.filter((d) => (d.modality === "AUDIO") === audio).reduce((n, d) => n + (d.tokenCount ?? 0), 0);
  const text = sum(false);
  return { text, audio: Math.max(sum(true), total - text) };
}

export function parseGemini(raw: Record<string, unknown>): Tokens {
  const meta = raw as Meta;
  const input = split(meta.promptTokensDetails, meta.promptTokenCount);
  const output = split(meta.responseTokensDetails, meta.responseTokenCount);
  const cached = split(meta.cacheTokensDetails, meta.cachedContentTokenCount);
  return {
    // Ukupan ulaz već sadrži ponovljeni deo sa popustom, pa se ovde razdvaja.
    input_text: Math.max(0, input.text - cached.text),
    input_audio: Math.max(0, input.audio - cached.audio),
    output_text: output.text + (meta.thoughtsTokenCount ?? 0),
    output_audio: output.audio,
    cached_text: cached.text,
    cached_audio: cached.audio,
  };
}

/** U evrima. Null kad za model nema cene, umesto da prikaže pogrešnu nulu. */
export function cost(usage: Tokens[], model: string): number | null {
  const prices = (config.cene as Record<string, Tokens>)[model];
  if (!prices) return null;
  const dollars = usage.reduce((sum, tokens) => sum + KINDS.reduce((n, kind) => n + tokens[kind] * prices[kind], 0), 0);
  return (dollars / 1e6) * config.eur_za_usd;
}
