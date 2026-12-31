import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../api/client.ts";
import { Razlike } from "../components/Razlike.tsx";
import { Ruski, Varijante } from "../components/Ruski.tsx";
import { Zaglavlje } from "../components/Zaglavlje.tsx";
import { Tabela } from "../components/Tabela.tsx";
import { useLoad } from "../lib/useLoad.ts";
import { ACCENT_STATUS, formatDate, grammar, NOUN, PAST, PRESENT, presentTitle } from "../lib/words.ts";

export function Rec() {
  const id = useParams().id!;
  const navigate = useNavigate();
  const { data: word, error } = useLoad(id, () => api.word(Number(id)));
  const [removeError, setRemoveError] = useState<string | null>(null);

  if (error)
    return (
      <p className="greska" role="alert">
        {error}
      </p>
    );
  if (!word) return null;

  const remove = async () => {
    if (!confirm(`Obrisati „${word.lemma}“ iz rečnika? Ovo ne može da se vrati.`)) return;
    try {
      await api.remove(word.id);
      navigate("/recnik");
    } catch (e) {
      setRemoveError((e as Error).message);
    }
  };

  const facts = [word.pos, grammar(word), word.aspect && `${word.aspect} vid`].filter(Boolean).join(", ");

  return (
    <article>
      <Zaglavlje nazad="/recnik">
        <h1>
          <Varijante texts={[word.accented, ...word.accented_variants]} />
        </h1>
        <p className="prevod">{word.translations.join(", ")}</p>
        <p>
          {facts}
          {word.aspect_partner && (
            <>
              , parnjak <Ruski text={word.aspect_partner} />
            </>
          )}
        </p>
        <p className={word.accent_status === "proveren" ? undefined : "pazi"}>
          {ACCENT_STATUS[word.accent_status]}
          {word.status === "predlog" && ". Reč je još predlog i nije potvrđena."}
        </p>
      </Zaglavlje>
      <div className="strana detalj">
        <Razlike differences={word.differences} />

        {word.pos === "glagol" && (
          <div className="tabele">
            <Tabela
              title={presentTitle(word.aspect ?? "", word.accented)}
              slots={PRESENT}
              forms={word.forms}
              missing={word.missing_forms}
            />
            <Tabela title="Prošlo vreme" slots={PAST} forms={word.forms} missing={word.missing_forms} />
          </div>
        )}
        {word.pos === "imenica" && (
          <Tabela title="Oblici" slots={NOUN} forms={word.forms} missing={word.missing_forms} />
        )}

        {word.example_ru && (
          <blockquote>
            <Ruski text={word.example_ru} />
            {word.example_sr && <p>{word.example_sr}</p>}
          </blockquote>
        )}
        {word.note && <p className="napomena">{word.note}</p>}

        <p className="sporedno">
          {word.lesson ? `Lekcija: ${word.lesson.title}. ` : ""}
          {word.learned_on ? `Učeno ${formatDate(word.learned_on)}. ` : ""}
          Izvor: {word.source}.
        </p>

        {removeError && (
          <p className="greska" role="alert">
            {removeError}
          </p>
        )}
        <div className="radnje">
          <Link to={`/recnik/${word.id}/izmena`} className="dugme">
            Izmeni
          </Link>
          <button type="button" className="tiho opasno" onClick={remove}>
            Obriši reč
          </button>
        </div>
      </div>
    </article>
  );
}
