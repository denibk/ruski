import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError, api } from "../api/client.ts";
import type { StartRequest } from "../api/types.ts";
import { useLoad } from "../lib/useLoad.ts";
import { euros, minutes } from "../lib/words.ts";
import { conversation, useConversation } from "../voice/index.ts";

export function Pocetna() {
  const navigate = useNavigate();
  const { data: home, error } = useLoad("pocetna", api.home);
  const { phase } = useConversation();
  const [failure, setFailure] = useState<{ message: string; retry: StartRequest | null } | null>(null);
  const starting = phase === "povezivanje";

  // Poziva se pravo iz klika, jer iPhone samo tada dozvoljava zvuk.
  const start = async (request: StartRequest) => {
    setFailure(null);
    const error = await conversation.start(request);
    if (!error) return navigate("/razgovor");
    const limit = error instanceof ApiError && (error.code === "dnevni" || error.code === "mesečni");
    setFailure({ message: error.message, retry: limit ? { ...request, over_limit: true } : null });
  };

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
        {failure && (
          <div className="greska" role="alert">
            <p>{failure.message}</p>
            {failure.retry && (
              <button type="button" className="tiho" onClick={() => start(failure.retry!)}>
                Ipak počni razgovor
              </button>
            )}
          </div>
        )}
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
