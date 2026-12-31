import { Link, useSearchParams } from "react-router";
import { api } from "../api/client.ts";
import { CONJUGATIONS, POS } from "../api/types.ts";
import { Ikona } from "../components/Ikona.tsx";
import { Ruski } from "../components/Ruski.tsx";
import { Zaglavlje } from "../components/Zaglavlje.tsx";
import { shareFile } from "../lib/shareFile.ts";
import { useLoad } from "../lib/useLoad.ts";
import { grammar } from "../lib/words.ts";

export function Recnik() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const { data: words, error } = useLoad(query, () => api.words(params), 150);
  const { data: lessons } = useLoad("lekcije", api.lessons);

  const setFilter = (name: string, value: string) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );

  return (
    <>
      <Zaglavlje>
        <div className="naslov-red">
          <h1>Rečnik</h1>
          <Link to="/recnik/nova" className="dugme">
            <Ikona ime="plus" />
            Dodaj reč
          </Link>
        </div>
        <label className="pretraga">
          <Ikona ime="lupa" />
          <span className="citac">Pretraga na srpskom ili ruskom</span>
          <input
            type="search"
            placeholder="Traži na srpskom ili ruskom"
            value={params.get("q") ?? ""}
            onChange={(e) => setFilter("q", e.target.value)}
          />
        </label>
      </Zaglavlje>

      <div className="strana">
        <div className="filteri">
          <select
            aria-label="Lekcija"
            value={params.get("lesson_id") ?? ""}
            onChange={(e) => setFilter("lesson_id", e.target.value)}
          >
            <option value="">Sve lekcije</option>
            {lessons?.map((lesson) => (
              <option key={lesson.id} value={lesson.id}>
                {lesson.title}
              </option>
            ))}
          </select>
          <select
            aria-label="Vrsta reči"
            value={params.get("pos") ?? ""}
            onChange={(e) => setFilter("pos", e.target.value)}
          >
            <option value="">Sve vrste reči</option>
            {POS.map((pos) => (
              <option key={pos}>{pos}</option>
            ))}
          </select>
          <select
            aria-label="Konjugacija"
            value={params.get("conjugation") ?? ""}
            onChange={(e) => setFilter("conjugation", e.target.value)}
          >
            <option value="">Sve konjugacije</option>
            {CONJUGATIONS.map((conjugation) => (
              <option key={conjugation}>{conjugation}</option>
            ))}
          </select>
          <label className="kvadratic">
            <input
              type="checkbox"
              checked={params.get("unverified") === "true"}
              onChange={(e) => setFilter("unverified", e.target.checked ? "true" : "")}
            />
            Samo neproverene
          </label>
        </div>

        {error && (
          <p className="greska" role="alert">
            {error}
          </p>
        )}

        {words && words.length > 0 && (
          <ul className="reci">
            {words.map((word) => (
              <li key={word.id}>
                <Link to={`/recnik/${word.id}`}>
                  <Ruski text={word.accented} />
                  <span>{word.translations.join(", ")}</span>
                  <span className="sporedno">{grammar(word) || word.pos}</span>
                  {(word.status === "predlog" || word.accent_status !== "proveren") && (
                    <span className="upozorenje">
                      {[
                        word.status === "predlog" && "predlog",
                        word.accent_status !== "proveren" && `akcenat ${word.accent_status}`,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {words?.length === 0 && (
          <p className="prazno">
            {query
              ? "Nijedna reč ne odgovara pretrazi. Promeni upit ili filtere."
              : "Rečnik je prazan. Reči same ulaze kad završiš lekciju, priču ili razgovor."}
          </p>
        )}

        {words && words.length > 0 && (
          <p className="podnozje">
            <button
              type="button"
              className="tiho"
              onClick={async () => shareFile("recnik.csv", await api.csv(), "text/csv")}
            >
              Izvezi rečnik za Excel
            </button>
          </p>
        )}
      </div>
    </>
  );
}
