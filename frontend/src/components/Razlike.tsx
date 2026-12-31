import type { Difference } from "../api/types.ts";
import { slotsFor } from "../lib/words.ts";
import { Ruski, Varijante } from "./Ruski.tsx";

interface Props {
  differences: Difference[];
  onTake?: (difference: Difference) => void;
}

const LABELS = new Map([...slotsFor("glagol"), ...slotsFor("imenica")].map((slot) => [slot.key, slot]));

/** Moj zapis i zapis iz izvora, jedan pored drugog. */
export function Razlike({ differences, onTake }: Props) {
  if (differences.length === 0) return null;
  return (
    <section className="razlike" aria-label="Razlike u odnosu na izvor">
      <p>Tvoj zapis i izvor se ne slažu. I izvor ume da pogreši, pa ti odlučuješ.</p>
      <ul>
        {differences.map((difference) => {
          const slot = LABELS.get(difference.field);
          return (
            <li key={difference.field + difference.mine.join()}>
              <span className="sporedno">{slot ? slot.russian ? <Ruski text={slot.label} /> : slot.label : "osnovni oblik"}</span>
              <span>
                kod tebe: {difference.mine.length ? <Varijante texts={difference.mine} /> : "ne postoji"}
              </span>
              <span>
                u izvoru: {difference.source.length ? <Varijante texts={difference.source} /> : "ne postoji"}
              </span>
              {onTake && (
                <button type="button" className="tiho" onClick={() => onTake(difference)}>
                  Uzmi iz izvora
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
