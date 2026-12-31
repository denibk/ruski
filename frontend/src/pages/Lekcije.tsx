import { Link } from "react-router";
import { api } from "../api/client.ts";
import { Ikona } from "../components/Ikona.tsx";
import { Ruski } from "../components/Ruski.tsx";
import { Zaglavlje, Znak } from "../components/Zaglavlje.tsx";
import { LESSONS, next } from "../domain/gradivo.ts";
import { LINIJE } from "../domain/linije.ts";
import { useLoad } from "../lib/useLoad.ts";

export function Lekcije() {
  const { data: progress } = useLoad("napredak", api.progress);
  const done = LESSONS.filter(({ id }) => progress?.lessons.includes(id)).length;
  const current = progress && next(LESSONS, progress.lessons);
  return (
    <>
      <Zaglavlje>
        <h1>Lekcije</h1>
        <p>Svaka stanica te priprema za jedan razgovor sa tutorom.</p>
        <progress max={LESSONS.length} value={done} aria-label="Završene lekcije" />
        <p>{done === LESSONS.length ? "Završio si sve lekcije." : `Završeno ${done} od ${LESSONS.length}`}</p>
      </Zaglavlje>
      <div className="strana mapa">
        {LINIJE.map((linija) => (
          <section key={linija.broj} className={linija.klasa}>
            <h2>
              <Znak linija={linija} />
              {linija.naziv}
            </h2>
            <ol className="stanice">
              {linija.stanice.map(({ id, title, station }) => {
                const finished = progress?.lessons.includes(id);
                const ovde = current?.id === id;
                return (
                  <li key={id} className={ovde ? "ovde" : finished ? "gotova" : ""}>
                    <Link to={`/lekcije/${id}`} aria-current={ovde ? "step" : undefined}>
                      <span className="tacka">{finished && <Ikona ime="kvacica" />}</span>
                      <Ruski text={station} />
                      <span className="sporedno">{title}</span>
                      {finished && <span className="citac">Završeno</span>}
                      {ovde && <span className="sledeca">Sledeća</span>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}
