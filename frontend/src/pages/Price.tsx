import { Link } from "react-router";
import { api } from "../api/client.ts";
import { Ruski } from "../components/Ruski.tsx";
import { STORIES } from "../domain/gradivo.ts";
import { useLoad } from "../lib/useLoad.ts";

export function Price() {
  const { data: progress } = useLoad("napredak", api.progress);
  return (
    <>
      <header>
        <h1>Priče</h1>
        <p className="sporedno">Kratke priče za čitanje. Klikni na reč koju ne znaš.</p>
      </header>
      {[...new Set(STORIES.map((story) => story.level))].map((level) => (
        <section key={level}>
          <h3>{level}</h3>
          <ul className="spisak">
            {STORIES.filter((story) => story.level === level).map((story) => (
              <li key={story.id}>
                <Link to={`/price/${story.id}`}>
                  <Ruski text={story.title} />
                  <span className="sporedno">{story.title_sr}</span>
                  {progress?.stories.includes(story.id) && <span className="stanje-stavke">Pročitano</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
