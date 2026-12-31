import { Link } from "react-router";
import { api } from "../api/client.ts";
import { Ikona } from "../components/Ikona.tsx";
import { Korice } from "../components/Korice.tsx";
import { Ruski } from "../components/Ruski.tsx";
import { Zaglavlje } from "../components/Zaglavlje.tsx";
import { STORIES } from "../domain/gradivo.ts";
import { useLoad } from "../lib/useLoad.ts";

export function Price() {
  const { data: progress } = useLoad("napredak", api.progress);
  const read = STORIES.filter(({ id }) => progress?.stories.includes(id)).length;
  return (
    <>
      <Zaglavlje>
        <h1>Priče</h1>
        <p>Klikni na reč koju ne znaš i odmah vidiš značenje.</p>
        <progress max={STORIES.length} value={read} aria-label="Pročitane priče" />
        <p>
          Pročitano {read} od {STORIES.length}
        </p>
      </Zaglavlje>
      <div className="strana">
        {[...new Set(STORIES.map((story) => story.level))].map((level) => (
          <section key={level} className="polica">
            <h2>{level}</h2>
            <ul className="par">
              {STORIES.filter((story) => story.level === level).map((story) => (
                <li key={story.id}>
                  <Link to={`/price/${story.id}`} className="plakat">
                    <Korice id={story.id} />
                    {progress?.stories.includes(story.id) && (
                      <span className="procitano">
                        <Ikona ime="kvacica" />
                        <span className="citac">Pročitano</span>
                      </span>
                    )}
                    <Ruski text={story.title} className="knjiga" />
                    <span className="sporedno">{story.title_sr}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
