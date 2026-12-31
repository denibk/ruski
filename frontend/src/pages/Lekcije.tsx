import { Link } from "react-router";
import { api } from "../api/client.ts";
import { LESSONS, next } from "../domain/gradivo.ts";
import { useLoad } from "../lib/useLoad.ts";

export function Lekcije() {
  const { data: progress } = useLoad("napredak", api.progress);
  const current = progress && next(LESSONS, progress.lessons);
  return (
    <>
      <header>
        <h1>Lekcije</h1>
        {progress && (
          <p className="sporedno">
            {current ? `Završeno ${progress.lessons.length} od ${LESSONS.length}. ` : "Završio si sve lekcije. "}
            Svaka te priprema za jedan razgovor sa tutorom.
          </p>
        )}
      </header>
      <ol className="spisak">
        {LESSONS.map((lesson) => (
          <li key={lesson.id}>
            <Link to={`/lekcije/${lesson.id}`} aria-current={lesson === current ? "step" : undefined}>
              <span>{lesson.title}</span>
              <span className="sporedno">{lesson.topic}</span>
              {progress?.lessons.includes(lesson.id) && <span className="stanje-stavke">Završeno</span>}
              {lesson === current && <span className="stanje-stavke sledeca">Sledeća</span>}
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}
