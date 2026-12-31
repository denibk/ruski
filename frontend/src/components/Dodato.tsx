import { Link } from "react-router";
import { api } from "../api/client.ts";
import { useLoad } from "../lib/useLoad.ts";
import type { Poreklo } from "../podaci/skupljac.ts";
import { Ruski } from "./Ruski.tsx";

/** Reči koje su same ušle u rečnik iz ove lekcije, priče ili razgovora. */
export function Dodato({ poreklo }: { poreklo: Poreklo }) {
  const { data: words, error } = useLoad(poreklo, () => api.collected(poreklo));
  if (error) return <p className="sporedno">Nove reči će ući u rečnik kad bude interneta.</p>;
  if (!words?.length) return null;
  const jedna = words.length % 10 === 1 && words.length % 100 !== 11;
  return (
    <details className="dodato">
      <summary>
        Novo u rečniku: {words.length} {jedna ? "reč" : "reči"}
      </summary>
      <ul className="reci">
        {words.map((word) => (
          <li key={word.id}>
            <Link to={`/recnik/${word.id}`}>
              <Ruski text={word.accented} />
              <span>{word.translations.join(", ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
