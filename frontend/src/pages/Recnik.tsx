import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "../api/client.ts";
import { CONJUGATIONS, POS } from "../api/types.ts";
import { Ruski } from "../components/Ruski.tsx";
import { shareFile } from "../lib/shareFile.ts";
import { useLoad } from "../lib/useLoad.ts";
import { grammar } from "../lib/words.ts";

export function Recnik() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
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
      <div className="alatke">
        <div className="polje pretraga">
          <label htmlFor="q">Pretraga na srpskom ili ruskom</label>
          <input id="q" type="search" value={params.get("q") ?? ""} onChange={(e) => setFilter("q", e.target.value)} />
        </div>
        <Link to="/recnik/nova" className="dugme">
          Dodaj reč
        </Link>
      </div>

      <div className="filteri">
        <select aria-label="Lekcija" value={params.get("lesson_id") ?? ""} onChange={(e) => setFilter("lesson_id", e.target.value)}>
          <option value="">Sve lekcije</option>
          {lessons?.map((lesson) => (
            <option key={lesson.id} value={lesson.id}>
              {lesson.title}
            </option>
          ))}
        </select>
        <select aria-label="Vrsta reči" value={params.get("pos") ?? ""} onChange={(e) => setFilter("pos", e.target.value)}>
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
        <table className="reci">
          <thead>
            <tr>
              <th scope="col">Reč</th>
              <th scope="col">Prevod</th>
              <th scope="col">Konjugacija ili rod</th>
              <th scope="col">Lekcija</th>
              <th scope="col">Akcenat</th>
            </tr>
          </thead>
          <tbody>
            {words.map((word) => (
              <tr key={word.id} onClick={() => navigate(`/recnik/${word.id}`)}>
                <td className="rec">
                  <Link to={`/recnik/${word.id}`} onClick={(e) => e.stopPropagation()}>
                    <Ruski text={word.accented} />
                  </Link>
                  {word.status === "predlog" && <span className="oznaka">predlog</span>}
                </td>
                <td>{word.translations.join(", ")}</td>
                <td className="sporedno">{grammar(word) || word.pos}</td>
                <td className="sporedno">{word.lesson?.title}</td>
                <td className={word.accent_status === "proveren" ? "sporedno" : "upozorenje"}>
                  {word.accent_status}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {words?.length === 0 && (
        <p className="prazno">
          {query ? "Nijedna reč ne odgovara pretrazi. Promeni upit ili filtere." : "Rečnik je prazan. Dodaj prvu reč sa časa."}
        </p>
      )}

      {words && words.length > 0 && (
        <p className="podnozje">
          <button type="button" className="tiho" onClick={async () => shareFile("recnik.csv", await api.csv(), "text/csv")}>
            Izvezi rečnik za Excel
          </button>
        </p>
      )}
    </>
  );
}
