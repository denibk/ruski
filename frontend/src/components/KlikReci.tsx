import { Ruski } from "./Ruski.tsx";

const WORD = /([А-Яа-яЁё*]+(?:-[А-Яа-яЁё*]+)*)/;

/** Tekst razgovora u kome je svaka ruska reč dugme. Srpski delovi ostaju običan tekst. */
export function KlikReci({ text, onWord }: { text: string; onWord: (word: string) => void }) {
  return text.split(WORD).map((part, i) =>
    WORD.test(part) ? (
      <button key={i} type="button" className="rec-dugme" onClick={() => onWord(part.replaceAll("*", ""))}>
        <Ruski text={part} />
      </button>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}
