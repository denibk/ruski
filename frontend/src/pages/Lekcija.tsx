import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { api } from "../api/client.ts";
import { KarticaReci } from "../components/KarticaReci.tsx";
import { KlikReci } from "../components/KlikReci.tsx";
import { usePocetak } from "../components/usePocetak.tsx";
import { LESSONS, type Lesson, type Pair } from "../domain/gradivo.ts";

export function LekcijaStrana() {
  const { id } = useParams();
  const lesson = LESSONS.find((item) => item.id === id);
  return lesson ? <Lekcija key={lesson.id} lesson={lesson} /> : <Navigate to="/lekcije" replace />;
}

function Lekcija({ lesson }: { lesson: Lesson }) {
  const [word, setWord] = useState<{ text: string; sr?: string } | null>(null);
  const { start, starting, problem } = usePocetak();
  const following = LESSONS[LESSONS.indexOf(lesson) + 1];
  const pairs = (items: Pair[], whole: boolean) => (
    <dl className="parovi">
      {items.map(([ru, sr]) => (
        <div key={ru}>
          <dt>
            {/* Reč iz spiska već ima prevod, pa ulazi u rečnik zajedno sa njim. */}
            <KlikReci text={ru} onWord={(text) => setWord(whole ? { text, sr } : { text })} />
          </dt>
          <dd>{sr}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <article className="gradivo">
      <header>
        <h1>{lesson.topic}</h1>
        <p className="sporedno">Lekcija: {lesson.title}. Klikni na rusku reč za značenje.</p>
      </header>
      <section>
        {lesson.text.map((text) => (
          <p key={text}>
            <KlikReci text={text} onWord={(clicked) => setWord({ text: clicked })} />
          </p>
        ))}
      </section>
      <section>
        <h2>Reči</h2>
        {pairs(lesson.words, true)}
      </section>
      <section>
        <h2>Primeri</h2>
        {pairs(lesson.examples, false)}
      </section>
      <Zadaci lesson={lesson} />
      <section>
        <h2>Sada to izgovori</h2>
        <p>Tutor igra ulogu iz ove lekcije i koristi iste reči.</p>
        <div className="radnje">
          <button
            type="button"
            className="dugme"
            disabled={starting}
            onClick={() => start({ mode: "uloga", situation: lesson.id })}
          >
            {starting ? "Povezujem se" : "Odigraj sa tutorom"}
          </button>
          {following && <Link to={`/lekcije/${following.id}`}>Sledeća lekcija</Link>}
        </div>
        {problem}
      </section>
      {word && (
        <KarticaReci key={word.text} word={word.text} sr={word.sr} source="lekcija" onClose={() => setWord(null)} />
      )}
    </article>
  );
}

const shuffle = <T,>(items: T[]): T[] =>
  items
    .map((item) => [Math.random(), item] as const)
    .sort(([a], [b]) => a - b)
    .map(([, item]) => item);

function Zadaci({ lesson }: { lesson: Lesson }) {
  const [round, setRound] = useState(() => lesson.quiz.map(({ options }) => shuffle(options)));
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const total = lesson.quiz.length;
  const right = lesson.quiz.filter(({ options }, i) => answers[i] === options[0]).length;
  const finished = Object.keys(answers).length === total;

  const answer = (number: number, option: string) => {
    const next = { ...answers, [number]: option };
    setAnswers(next);
    if (Object.keys(next).length === total) void api.markDone("lessons", lesson.id);
  };
  const again = () => {
    setRound(lesson.quiz.map(({ options }) => shuffle(options)));
    setAnswers({});
  };

  return (
    <section>
      <h2>Proveri se</h2>
      {lesson.quiz.map(({ question, options }, i) => {
        const chosen = answers[i];
        return (
          <fieldset key={question} className="zadatak">
            <legend>
              <KlikReci text={question} />
            </legend>
            <div>
              {round[i]!.map((option) => (
                <button
                  key={option}
                  type="button"
                  disabled={chosen !== undefined}
                  className={
                    chosen === undefined ? "" : option === options[0] ? "tacno" : option === chosen ? "netacno" : ""
                  }
                  onClick={() => answer(i, option)}
                >
                  <KlikReci text={option} />
                </button>
              ))}
            </div>
            <p role="status" className={chosen === options[0] ? "tacno" : "greska"}>
              {chosen !== undefined && (chosen === options[0] ? "Tačno." : "Nije. Tačan odgovor je obeležen.")}
            </p>
          </fieldset>
        );
      })}
      {finished && (
        <div className="radnje">
          <p>
            Tačno {right} od {total}. Lekcija je završena.
          </p>
          <button type="button" className="tiho" onClick={again}>
            Ponovi zadatke
          </button>
        </div>
      )}
    </section>
  );
}
