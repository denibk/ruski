import { Link } from "react-router";
import { api } from "../api/client.ts";
import { Ikona, Logo } from "../components/Ikona.tsx";
import { Korice } from "../components/Korice.tsx";
import { Ruski } from "../components/Ruski.tsx";
import { usePocetak } from "../components/usePocetak.tsx";
import { Zaglavlje, Znak } from "../components/Zaglavlje.tsx";
import { LINIJE, linijaZa, stanicaZa } from "../domain/linije.ts";
import { useLoad } from "../lib/useLoad.ts";
import { euros, minutes } from "../lib/words.ts";

export function Pocetna() {
  const { data: home, error } = useLoad("pocetna", api.home);
  const { start, starting, problem } = usePocetak();
  const naTelefonu = matchMedia("(pointer: coarse)").matches && !matchMedia("(display-mode: standalone)").matches;

  if (!home)
    return error ? (
      <p className="greska strana" role="alert">
        {error}
      </p>
    ) : null;

  const danas = stanicaZa(home.situation);
  const linija = linijaZa(danas.id);

  return (
    <>
      <Zaglavlje
        klasa={`peron ${linija.klasa}`}
        radnja={
          <>
            <Logo />
            <Link to="/podesavanja" className="krug" aria-label="Podešavanja">
              <Ikona ime="podesavanja" />
            </Link>
          </>
        }
      >
        <p>
          <Ruski text="Сл*е*дующая ст*а*нция" />
        </p>
        <h1>
          <Ruski text={danas.station} />
        </h1>
        <ol className="pruga" aria-hidden="true">
          {linija.stanice.map(({ id }) => (
            <li key={id} className={id === danas.id ? "ovde" : ""} />
          ))}
        </ol>
        {home.has_key ? (
          <>
            <p>{home.reason}</p>
            <button type="button" className="dugme" disabled={starting} onClick={() => start({ mode: "vodi" })}>
              <Ikona ime="mikrofon" />
              {starting ? "Povezujem se" : "Počni razgovor"}
            </button>
            <button type="button" className="tiho" disabled={starting} onClick={() => start({ mode: "slobodno" })}>
              Slobodan razgovor, ja biram temu
            </button>
          </>
        ) : (
          <>
            <p>Za razgovor sa tutorom treba još Gemini ključ. Lekcije i priče rade i bez njega.</p>
            {naTelefonu && (
              <p>
                Prvo dodaj aplikaciju na početni ekran: klikni Podeli, pa Dodaj na početni ekran. Otvori je preko nove
                ikonice i tamo upiši ključ, jer ikonica i browser ne dele podatke.
              </p>
            )}
            <Link to="/podesavanja" className="dugme">
              Upiši ključ
            </Link>
          </>
        )}
      </Zaglavlje>

      <div className="strana">
        {problem}

        {(home.next_lesson || home.next_story) && (
          <section className="nastavi">
            <h2>Nastavi</h2>
            <div className="par">
              {home.next_lesson && (
                <Link
                  to={`/lekcije/${home.next_lesson.id}`}
                  className={`plakat ${linijaZa(home.next_lesson.id).klasa}`}
                >
                  <span className="plakat-slika">
                    <Znak linija={linijaZa(home.next_lesson.id)} />
                    <Ruski text={stanicaZa(home.next_lesson.id).station} />
                  </span>
                  <span>Lekcija</span>
                  <span className="sporedno">{home.next_lesson.title}</span>
                </Link>
              )}
              {home.next_story && (
                <Link to={`/price/${home.next_story.id}`} className="plakat">
                  <Korice id={home.next_story.id} />
                  <span>Priča</span>
                  <span className="sporedno">
                    <Ruski text={home.next_story.title} />
                  </span>
                </Link>
              )}
            </div>
          </section>
        )}

        <section className="danas">
          <h2>Danas</h2>
          <p>
            {minutes(home.today_seconds)} od {home.daily_minutes} min razgovora
          </p>
          <progress max={home.daily_minutes * 60} value={home.today_seconds} aria-label="Dnevni limit razgovora" />
          <p className="sporedno">
            U rečniku {home.word_count} {home.word_count % 10 === 1 && home.word_count % 100 !== 11 ? "reč" : "reči"}.
            {home.paid && ` Ovog meseca potrošeno oko ${euros(home.month_eur)}.`}
          </p>
          {home.last_conversation && <Link to={`/razgovori/${home.last_conversation}`}>Poslednji razgovor</Link>}
        </section>

        <section className="uloge">
          <h2>Odigraj situaciju</h2>
          {LINIJE.map((red) => (
            <div key={red.broj} className={red.klasa}>
              <h3>
                <Znak linija={red} />
                {red.naziv}
              </h3>
              <ul>
                {red.stanice.map(({ id, title, station }) => (
                  <li key={id}>
                    <button
                      type="button"
                      disabled={starting || !home.has_key}
                      onClick={() => start({ mode: "uloga", situation: id })}
                    >
                      <Ruski text={station} />
                      <span>{title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
