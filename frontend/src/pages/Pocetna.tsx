import { Link } from "react-router";
import { api } from "../api/client.ts";
import { Ruski } from "../components/Ruski.tsx";
import { usePocetak } from "../components/usePocetak.tsx";
import { useLoad } from "../lib/useLoad.ts";
import { euros, minutes } from "../lib/words.ts";

export function Pocetna() {
  const { data: home, error } = useLoad("pocetna", api.home);
  const { start, starting, problem } = usePocetak();

  const naTelefonu = matchMedia("(pointer: coarse)").matches && !matchMedia("(display-mode: standalone)").matches;
  const groups = home ? [...new Set(home.situations.map((situation) => situation.group))] : [];

  return (
    <>
      {home && !home.has_key && (
        <section className="napomena pocetak">
          <h1>Za razgovor treba još Gemini ključ</h1>
          {naTelefonu && (
            <p>
              Prvo dodaj aplikaciju na početni ekran: klikni Podeli, pa Dodaj na početni ekran. Zatim je otvori preko nove
              ikonice i tamo upiši ključ, jer ikonica i browser ne dele podatke.
            </p>
          )}
          <Link to="/podesavanja" className="dugme">
            Upiši ključ
          </Link>
        </section>
      )}
      <section className="pocetak">
        <button
          type="button"
          className="dugme veliko"
          disabled={starting || !home?.has_key}
          onClick={() => start({ mode: "vodi" })}
        >
          {starting ? "Povezujem se" : "Počni razgovor"}
        </button>
        {home && <p>{home.reason}</p>}
        <button type="button" className="tiho" disabled={starting || !home?.has_key} onClick={() => start({ mode: "slobodno" })}>
          Slobodan razgovor, ja biram temu
        </button>
        {problem}
        {error && (
          <p className="greska" role="alert">
            {error}
          </p>
        )}
      </section>

      {home && (
        <>
          <p className="sporedno">
            Danas {minutes(home.today_seconds)} od {home.daily_minutes} min.{home.paid && ` Ovog meseca potrošeno oko ${euros(home.month_eur)}.`} U rečniku {home.word_count}{" "}
            {home.word_count % 10 === 1 && home.word_count % 100 !== 11 ? "reč" : "reči"}.{" "}
            {home.last_conversation && <Link to={`/razgovori/${home.last_conversation}`}>Poslednji razgovor</Link>}
          </p>

          {(home.next_lesson || home.next_story) && (
            <ul className="spisak">
              {home.next_lesson && (
                <li>
                  <Link to={`/lekcije/${home.next_lesson.id}`}>
                    <span>Sledeća lekcija</span>
                    <span className="sporedno">{home.next_lesson.title}</span>
                  </Link>
                </li>
              )}
              {home.next_story && (
                <li>
                  <Link to={`/price/${home.next_story.id}`}>
                    <span>Priča za čitanje</span>
                    <span className="sporedno">
                      <Ruski text={home.next_story.title} />
                    </span>
                  </Link>
                </li>
              )}
            </ul>
          )}

          <section className="uloge">
            <h2>Odigraj situaciju</h2>
            {groups.map((group) => (
              <div key={group}>
                <h3>{group}</h3>
                <ul>
                  {home.situations
                    .filter((situation) => situation.group === group)
                    .map((situation) => (
                      <li key={situation.id}>
                        <button
                          type="button"
                          disabled={starting || !home.has_key}
                          onClick={() => start({ mode: "uloga", situation: situation.id })}
                        >
                          <span>{situation.title}</span>
                          <span className="sporedno">{situation.goal}</span>
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </section>
        </>
      )}
    </>
  );
}
