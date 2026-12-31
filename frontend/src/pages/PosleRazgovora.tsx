import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../api/client.ts";
import { Zaglavlje } from "../components/Zaglavlje.tsx";
import { Dodato } from "../components/Dodato.tsx";
import { Replike } from "../components/Replike.tsx";
import { useLoad } from "../lib/useLoad.ts";
import { euros, minutes } from "../lib/words.ts";
import { useConversation } from "../voice/index.ts";

export function PosleRazgovora() {
  const id = useParams().id!;
  const live = useConversation();
  // Trošak stiže sa poslednjim čuvanjem, pa se razgovor tada učita ponovo.
  const { data, error } = useLoad(`${id} ${live.costEur}`, () => api.conversation(Number(id)));
  const [accents, setAccents] = useState<Record<number, string>>({});
  const message = live.id === Number(id) ? live.message : null;

  useEffect(() => {
    let current = true;
    for (const turn of data?.turns ?? []) {
      if (!/[а-яё]/i.test(turn.text)) continue;
      api.accentText(turn.text).then(
        ({ text }) => current && setAccents((all) => ({ ...all, [turn.seq]: text })),
        () => {},
      );
    }
    return () => {
      current = false;
    };
  }, [data]);

  if (error)
    return (
      <p className="greska" role="alert">
        {error}
      </p>
    );
  if (!data) return null;

  return (
    <>
      <Zaglavlje nazad="/">
        <h1>{data.title}</h1>
        {data.seconds > 0 && (
          <p>
            Razgovor od {minutes(data.seconds)} min.
            {data.cost_eur !== null &&
              ` ${data.paid ? "Koštao je" : "Na plaćenom nivou bi koštao"} oko ${euros(data.cost_eur)}.`}
          </p>
        )}
      </Zaglavlje>
      <div className="strana">
        {message && <p className="upozorenje">{message}</p>}
        <Dodato poreklo={`razgovor:${data.id}`} />
        {data.turns.length > 0 ? (
          <Replike turns={data.turns.map((turn) => ({ ...turn, accented: accents[turn.seq] }))} />
        ) : (
          <p className="prazno">U ovom razgovoru ništa nije rečeno.</p>
        )}
        <div className="radnje">
          <Link to="/" className="dugme">
            Nazad na početnu
          </Link>
        </div>
      </div>
    </>
  );
}
