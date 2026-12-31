import { useState } from "react";
import { KarticaReci } from "./KarticaReci.tsx";
import { KlikReci } from "./KlikReci.tsx";

interface Props {
  turns: { seq: number; role: "ja" | "tutor"; text: string; accented?: string }[];
}

/** Razgovor kao u svesci: ko govori levo od margine, šta kaže desno. */
export function Replike({ turns }: Props) {
  const [word, setWord] = useState<string | null>(null);
  return (
    <>
      <ol className="replike">
        {turns.map((turn) => (
          <li key={turn.seq} className={turn.role}>
            <span className="ko">{turn.role === "ja" ? "ja" : "tutor"}</span>
            <p>
              <KlikReci text={turn.accented ?? turn.text} onWord={setWord} />
            </p>
          </li>
        ))}
      </ol>
      {word && <KarticaReci key={word} word={word} source="razgovor" onClose={() => setWord(null)} />}
    </>
  );
}
