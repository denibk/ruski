import { Ruski } from "./Ruski.tsx";

const SLOVA = "[А-Яа-яЁё*]+(?:-[А-Яа-яЁё*]+)*";
const WORD = new RegExp(`(${SLOVA})`);
/** Reč zajedno sa znacima uz nju, da navodnik ne ostane sam na kraju reda. */
const CELINA = new RegExp(`([«„(-]*${SLOVA}[»“.,!?:;)]*)`);

/** Tekst u kome je svaka ruska reč dugme, ako je zadat onWord. Srpski delovi ostaju običan tekst. */
export function KlikReci({ text, onWord }: { text: string; onWord?: (word: string) => void }) {
  const deo = (part: string, i: number) =>
    !WORD.test(part) ? (
      <span key={i}>{part}</span>
    ) : !onWord ? (
      <Ruski key={i} text={part} />
    ) : (
      <button key={i} type="button" className="rec-dugme" onClick={() => onWord(part.replaceAll("*", ""))}>
        <Ruski text={part} />
      </button>
    );
  return text.split(CELINA).map((part, i) =>
    !WORD.test(part) ? (
      deo(part, i)
    ) : (
      <span key={i} className="celina">
        {part.split(WORD).map(deo)}
      </span>
    ),
  );
}
