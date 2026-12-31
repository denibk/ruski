import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { api } from "../api/client.ts";
import { KarticaReci } from "../components/KarticaReci.tsx";
import { KlikReci } from "../components/KlikReci.tsx";
import { usePocetak } from "../components/usePocetak.tsx";
import { Ruski } from "../components/Ruski.tsx";
import { STORIES, type Story } from "../domain/gradivo.ts";
import { useLoad } from "../lib/useLoad.ts";

export function PricaStrana() {
  const { id } = useParams();
  const story = STORIES.find((item) => item.id === id);
  return story ? <Prica key={story.id} story={story} /> : <Navigate to="/price" replace />;
}

function Prica({ story }: { story: Story }) {
  const { data: progress } = useLoad("napredak", api.progress);
  const [translated, setTranslated] = useState(false);
  const [marked, setMarked] = useState(false);
  const [word, setWord] = useState<string | null>(null);
  const { start, starting, problem } = usePocetak();
  const read = marked || progress?.stories.includes(story.id);
  const following = STORIES[STORIES.indexOf(story) + 1];

  const mark = async () => {
    await api.markDone("stories", story.id);
    setMarked(true);
  };

  return (
    <article className="gradivo">
      <header>
        <h1>
          <Ruski text={story.title} />
        </h1>
        <p className="sporedno">
          {story.title_sr}. {story.author === "AI" ? "Priču je napisao AI." : `Pisac: ${story.author}.`}
        </p>
      </header>
      <div className="radnje">
        <button type="button" className="tiho" aria-pressed={translated} onClick={() => setTranslated(!translated)}>
          {translated ? "Sakrij prevod" : "Prikaži prevod"}
        </button>
      </div>
      <section className="prica">
        {story.text.map(([ru, sr]) => (
          <div key={ru}>
            <p>
              <KlikReci text={ru} onWord={setWord} />
            </p>
            {translated && <p className="sporedno">{sr}</p>}
          </div>
        ))}
      </section>
      <div className="radnje">
        {read ? (
          <p>Pročitano.</p>
        ) : (
          <button type="button" className="dugme" onClick={mark}>
            Pročitao sam
          </button>
        )}
        <button
          type="button"
          className={read ? "dugme" : "tiho"}
          disabled={starting}
          onClick={() => start({ mode: "prica", story: story.id })}
        >
          {starting ? "Povezujem se" : "Pričaj o priči sa tutorom"}
        </button>
        {read && following && <Link to={`/price/${following.id}`}>Sledeća priča</Link>}
      </div>
      {problem}
      {word && <KarticaReci key={word} word={word} source="priča" onClose={() => setWord(null)} />}
    </article>
  );
}
