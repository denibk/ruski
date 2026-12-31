import { type FormEvent, useEffect, useRef, useState } from "react";
import { Navigate } from "react-router";
import { Ikona } from "../components/Ikona.tsx";
import { useTraka } from "../components/Zaglavlje.tsx";
import { Replike } from "../components/Replike.tsx";
import { clock, euros } from "../lib/words.ts";
import { COMMANDS, type Phase, WARNING_SECONDS } from "../voice/conversation.ts";
import { conversation, useConversation } from "../voice/index.ts";

const STANJE: Record<Phase, string> = {
  miruje: "",
  povezivanje: "Povezujem se",
  slušam: "Slušam te",
  govorim: "Tutor govori",
  prekid: "Veza je pukla, nastavljam razgovor",
  kraj: "Kraj razgovora",
};

/** Dok traje razgovor telefon ne sme da zaspi, jer bi ugasio mikrofon. */
function useBudanEkran() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      const next = await navigator.wakeLock?.request("screen").catch(() => null);
      if (gone) void next?.release();
      else lock = next ?? null;
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);
}

export function Razgovor() {
  const state = useConversation();
  const [hidden, setHidden] = useState(false);
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const ekran = useRef<HTMLDivElement>(null);
  useBudanEkran();
  useTraka(ekran);

  useEffect(() => {
    // Zagrade su bitne: noviji browseri ovde vraćaju Promise.
    bottom.current?.scrollIntoView({ block: "end" });
  }, [state.turns, hidden]);

  if (state.phase === "miruje") return <Navigate to="/" replace />;
  if (state.phase === "kraj") return <Navigate to={`/razgovori/${state.id}`} replace />;

  const ready = state.phase === "slušam" || state.phase === "govorim";
  const stanje = state.muted && state.phase === "slušam" ? "Mikrofon je isključen" : STANJE[state.phase];

  const ask = (event: FormEvent) => {
    event.preventDefault();
    if (question.trim()) conversation.command(COMMANDS.kako(question.trim()));
    setQuestion("");
    setAsking(false);
  };

  return (
    <div ref={ekran} className="razgovor">
      <header>
        <div>
          <h1>{state.title}</h1>
          <p className={`stanje ${state.muted && state.phase === "slušam" ? "utisan" : state.phase}`} role="status">
            <span className="talas" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            {stanje}
          </p>
        </div>
        <time>
          {clock(state.seconds)}
          {state.paid && state.costEur !== null && <span> {euros(state.costEur)}</span>}
        </time>
      </header>

      <div className="tok">
        {hidden ? <p className="prazno">Tekst je sakriven. Samo slušaj.</p> : <Replike turns={state.turns} />}
        <div ref={bottom} />
      </div>

      <footer>
        {state.remaining <= WARNING_SECONDS && (
          <p className="upozorenje">Do dnevnog limita ostaje {clock(Math.max(0, state.remaining))}.</p>
        )}
        <button
          type="button"
          className="dugme prekini"
          disabled={state.phase !== "govorim"}
          onClick={() => conversation.interrupt()}
        >
          Prekini tutora
        </button>
        {asking ? (
          <form className="pitanje" onSubmit={ask}>
            <input
              aria-label="Šta želiš da kažeš, na srpskom"
              placeholder="Napiši na srpskom"
              autoFocus
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button type="submit" className="dugme">
              Pitaj
            </button>
            <button type="button" className="tiho" onClick={() => setAsking(false)}>
              Odustani
            </button>
          </form>
        ) : (
          <div className="pomoc">
            <button type="button" disabled={!ready} onClick={() => conversation.command(COMMANDS.sporije)}>
              Sporije
            </button>
            <button type="button" disabled={!ready} onClick={() => conversation.command(COMMANDS.ponovi)}>
              Ponovi
            </button>
            <button type="button" disabled={!ready} onClick={() => conversation.command(COMMANDS.objasni)}>
              Objasni na srpskom
            </button>
            <button type="button" disabled={!ready} onClick={() => setAsking(true)}>
              Kako se kaže...
            </button>
          </div>
        )}
        <div className="glavne">
          <button type="button" onClick={() => conversation.toggleMute()} aria-pressed={state.muted}>
            <Ikona ime={state.muted ? "utisan" : "mikrofon"} />
            {state.muted ? "Uključi mikrofon" : "Isključi mikrofon"}
          </button>
          <button type="button" onClick={() => setHidden(!hidden)}>
            <Ikona ime="tekst" />
            {hidden ? "Prikaži tekst" : "Sakrij tekst"}
          </button>
          <button type="button" className="zavrsi" onClick={() => conversation.end()}>
            <Ikona ime="iks" />
            Završi
          </button>
        </div>
      </footer>
    </div>
  );
}
