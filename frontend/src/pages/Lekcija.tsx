import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { api } from "../api/client.ts";
import { Dodato } from "../components/Dodato.tsx";
import { Ikona } from "../components/Ikona.tsx";
import { KarticaReci } from "../components/KarticaReci.tsx";
import { KlikReci } from "../components/KlikReci.tsx";
import { Ruski } from "../components/Ruski.tsx";
import { usePocetak } from "../components/usePocetak.tsx";
import { Zaglavlje, Znak } from "../components/Zaglavlje.tsx";
import { LESSONS, type Lesson, type Pair } from "../domain/gradivo.ts";
import { linijaZa, stanicaZa } from "../domain/linije.ts";

export function LekcijaStrana() {
  const { id } = useParams();
  const lesson = LESSONS.find((item) => item.id === id);
  return lesson ? <Lekcija key={lesson.id} lesson={lesson} /> : <Navigate to="/lekcije" replace />;
}

function Lekcija({ lesson }: { lesson: Lesson }) {
  const [word, setWord] = useState<{ text: string; sr?: string } | null>(null);
  const { start, starting, problem } = usePocetak();
  const following = LESSONS[LESSONS.indexOf(lesson) + 1];
  const linija = linijaZa(lesson.id);
  const pairs = (items: Pair[], whole: boolean) => (
    <dl className={whole ? "parovi" : "primeri"}>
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
    <article className={linija.klasa}>
      <Zaglavlje klasa={linija.klasa} nazad="/lekcije" radnja={<Znak linija={linija} />}>
        <h1>
          <Ruski text={stanicaZa(lesson.id).station} />
        </h1>
        <p>{lesson.title}</p>
      </Zaglavlje>
      <div className="strana gradivo">
        <section className="pravila">
          <h2>{lesson.topic}</h2>
          {lesson.text.map((text) => (
            <p key={text}>
              <KlikReci text={text} onWord={(clicked) => setWord({ text: clicked })} />
            </p>
          ))}
        </section>
        <section>
          <h2>Reči</h2>
          <p className="sporedno">Klikni na rusku reč za značenje i gramatiku.</p>
          {pairs(lesson.words, true)}
        </section>
        <section>
          <h2>Primeri</h2>
          {pairs(lesson.examples, false)}
        </section>
        <Zadaci lesson={lesson} />
        <section className={`poziv ${linija.klasa}`}>
          <h2>Sada to izgovori</h2>
          <p>Tutor igra ulogu iz ove lekcije i koristi iste reči.</p>
          <div className="radnje">
            <button
              type="button"
              className="dugme"
              disabled={starting}
              onClick={() => start({ mode: "uloga", situation: lesson.id })}
            >
              <Ikona ime="mikrofon" />
              {starting ? "Povezujem se" : "Odigraj sa tutorom"}
            </button>
            {following && (
              <Link to={`/lekcije/${following.id}`} className="tiho">
                Sledeća lekcija
              </Link>
            )}
          </div>
          {problem}
        </section>
        {word && (
          <KarticaReci key={word.text} word={word.text} sr={word.sr} source="lekcija" onClose={() => setWord(null)} />
        )}
      </div>
    </article>
  );
}

const shuffle = <T,>(items: T[]): T[] =>
  items
    .map((item) => [Math.random(), item] as const)
    .sort(([a], [b]) => a - b)
    .map(([, item]) => item);

/** Jedno pitanje na ekranu. Lekcija je završena kad se odgovori na sva. */
function Zadaci({ lesson }: { lesson: Lesson }) {
  const [round, setRound] = useState(() => lesson.quiz.map(({ options }) => shuffle(options)));
  const [answers, setAnswers] = useState<string[]>([]);
  const [number, setNumber] = useState(0);
  const [saved, setSaved] = useState(false);
  const total = lesson.quiz.length;
  const right = lesson.quiz.filter(({ options }, i) => answers[i] === options[0]).length;

  const answer = (option: string) => {
    const next = [...answers, option];
    setAnswers(next);
    if (next.length === total) void api.markDone("lessons", lesson.id).then(() => setSaved(true));
  };
  const again = () => {
    setRound(lesson.quiz.map(({ options }) => shuffle(options)));
    setAnswers([]);
    setNumber(0);
  };

  const quiz = lesson.quiz[number];
  const chosen = answers[number];
  return (
    <section className="proveri">
      <h2>Proveri se</h2>
      <ol className="koraci" aria-label={`Tačno ${right} od ${answers.length}`}>
        {lesson.quiz.map(({ question, options }, i) => (
          <li
            key={question}
            className={answers[i] === undefined ? "" : answers[i] === options[0] ? "tacno" : "netacno"}
          />
        ))}
      </ol>
      {quiz ? (
        <fieldset key={number} className="zadatak">
          <legend>
            <KlikReci text={quiz.question} />
          </legend>
          {round[number]!.map((option) => {
            const state =
              chosen === undefined
                ? ""
                : option === quiz.options[0]
                  ? "tacno"
                  : option === chosen
                    ? "netacno"
                    : "ostalo";
            return (
              <button
                key={option}
                type="button"
                disabled={chosen !== undefined}
                className={state}
                onClick={() => answer(option)}
              >
                <span>
                  <KlikReci text={option} />
                </span>
                {state === "tacno" && <Ikona ime="kvacica" />}
                {state === "netacno" && <Ikona ime="iks" />}
              </button>
            );
          })}
          <div className="ishod">
            <p role="status">
              {chosen !== undefined && (chosen === quiz.options[0] ? "Tačno." : "Nije. Tačan odgovor je obeležen.")}
            </p>
            {chosen !== undefined && (
              <button type="button" className="dugme" onClick={() => setNumber(number + 1)}>
                {number + 1 < total ? "Dalje" : "Završi"}
              </button>
            )}
          </div>
        </fieldset>
      ) : (
        <div className="ishod">
          <p>
            Tačno {right} od {total}. Lekcija je završena.
          </p>
          <button type="button" className="dugme drugo" onClick={again}>
            Ponovi zadatke
          </button>
        </div>
      )}
      {saved && !quiz && <Dodato poreklo={`lessons:${lesson.id}`} />}
    </section>
  );
}
