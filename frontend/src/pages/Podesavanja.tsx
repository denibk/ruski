import { type ChangeEvent, type FormEvent, useState } from "react";
import { api } from "../api/client.ts";
import type { Settings } from "../api/types.ts";
import { Zaglavlje } from "../components/Zaglavlje.tsx";
import { shareFile } from "../lib/shareFile.ts";
import { izabranaTema, izaberiTemu, type Tema } from "../lib/tema.ts";
import { useLoad } from "../lib/useLoad.ts";
import { formatDate } from "../lib/words.ts";

interface Message {
  text: string;
  failed: boolean;
}

export function Podesavanja() {
  // Posle svake izmene se učitava ponovo, da ekran pokaže ono što je stvarno sačuvano.
  const [version, setVersion] = useState(0);
  const { data, error } = useLoad(`podesavanja ${version}`, api.settings);
  const reload = () => setVersion((n) => n + 1);
  if (error)
    return (
      <p className="greska" role="alert">
        {error}
      </p>
    );
  return (
    data && (
      <>
        <Zaglavlje nazad="/">
          <h1>Podešavanja</h1>
        </Zaglavlje>
        <div className="strana podesavanja">
          <Kljuc saved={data.has_key} reload={reload} />
          <Limiti initial={data} />
          <Kopija last={data.last_backup} reload={reload} />
          <Izgled />
          <section className="napomena">
            <h2>Privatnost</h2>
            <p>
              Reči, razgovori i ključ stoje samo u ovom telefonu. Tvoj glas ide pravo Google-u. Na besplatnom Gemini
              nivou Google može da koristi razgovore za poboljšanje svojih proizvoda, a mogu da ih pregledaju i ljudi.
              Ne govori lozinke, brojeve dokumenata i slične podatke.
            </p>
          </section>
        </div>
      </>
    )
  );
}

const TEME: [Tema, string][] = [
  ["telefon", "Kao telefon"],
  ["svetla", "Svetla"],
  ["tamna", "Tamna"],
];

function Izgled() {
  const [tema, setTema] = useState(izabranaTema);
  return (
    <fieldset className="izgled">
      <legend>Tema</legend>
      {TEME.map(([value, label]) => (
        <label key={value}>
          <input
            type="radio"
            name="tema"
            checked={tema === value}
            onChange={() => {
              izaberiTemu(value);
              setTema(value);
            }}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

/** Pokreće radnju i pamti poruku o ishodu. */
function useRadnja() {
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await action();
      if (text) setMessage({ text, failed: false });
    } catch (error) {
      setMessage({ text: (error as Error).message, failed: true });
    }
    setBusy(false);
  };
  const status = message && (
    <p className={message.failed ? "greska" : "sporedno"} role="status">
      {message.text}
    </p>
  );
  return { run, busy, status };
}

function Kljuc({ saved, reload }: { saved: boolean; reload: () => void }) {
  const [key, setKey] = useState("");
  const { run, busy, status } = useRadnja();

  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      if (!key.trim()) throw new Error("Nalepi ključ u polje.");
      await api.saveKey(key);
      // Molimo telefon da podatke ne briše kad mu ponestane mesta.
      void navigator.storage?.persist?.();
      setKey("");
      reload();
      return "Ključ radi i sačuvan je.";
    });
  };
  const remove = () => {
    if (!confirm("Obrisati ključ iz ovog telefona? Za razgovor ćeš morati ponovo da ga upišeš.")) return;
    void run(async () => {
      await api.saveKey("");
      reload();
      return "Ključ je obrisan.";
    });
  };

  return (
    <section className="forma">
      <h2>Gemini ključ</h2>
      {saved ? (
        <div className="radnje">
          <p>Ključ je sačuvan u ovom telefonu.</p>
          <button type="button" className="tiho opasno" disabled={busy} onClick={remove}>
            Obriši ključ
          </button>
        </div>
      ) : (
        <form className="polje" onSubmit={save}>
          <label htmlFor="kljuc">Ključ iz Google AI Studija</label>
          <input
            id="kljuc"
            type="password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={key}
            onChange={(e) => setKey(e.target.value)}
          />
          <p className="sporedno">Upisuješ ga samo jednom. Ostaje u ovom telefonu i šalje se samo Google-u.</p>
          <div className="radnje">
            <button type="submit" className="dugme" disabled={busy}>
              {busy ? "Proveravam ključ" : "Sačuvaj ključ"}
            </button>
          </div>
        </form>
      )}
      {status}
    </section>
  );
}

function Limiti({ initial }: { initial: Settings }) {
  const [daily, setDaily] = useState(String(initial.daily_minutes));
  const [monthly, setMonthly] = useState(String(initial.monthly_eur));
  const [paid, setPaid] = useState(initial.paid);
  const { run, busy, status } = useRadnja();

  const save = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      await api.saveSettings({ daily_minutes: Number(daily), monthly_eur: Number(monthly.replace(",", ".")), paid });
      return "Sačuvano.";
    });
  };

  return (
    <form className="forma" onSubmit={save} noValidate>
      <h2>Potrošnja</h2>
      <div className="polje">
        <label htmlFor="daily">Dnevni limit razgovora, u minutima</label>
        <input id="daily" inputMode="numeric" value={daily} onChange={(e) => setDaily(e.target.value)} />
        <p className="sporedno">Upozorenje stiže pet minuta pre kraja.</p>
      </div>
      <div className="polje">
        <label htmlFor="monthly">Mesečni limit, u evrima</label>
        <input id="monthly" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
        <p className="sporedno">Kad ga dostigneš, aplikacija pita pre svakog novog razgovora.</p>
      </div>
      <label className="kvadratic">
        <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
        Plaćam Gemini
      </label>
      <div className="radnje">
        <button type="submit" className="dugme" disabled={busy}>
          Sačuvaj limite
        </button>
      </div>
      {status}
    </form>
  );
}

function Kopija({ last, reload }: { last: string | null; reload: () => void }) {
  const { run, busy, status } = useRadnja();

  const save = () =>
    run(async () => {
      const today = new Date().toLocaleDateString("sv"); // 2026-12-31, po satu u telefonu
      if (!(await shareFile(`ruski-kopija-${today}.json`, await api.backup(), "application/json"))) return null;
      await api.saveSettings({ last_backup: today });
      reload();
      return "Kopija je napravljena.";
    });

  const restore = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // da isti fajl može da se izabere ponovo
    if (!file || !confirm("Vratiti kopiju? Zameniće sve reči i razgovore koji su sada u telefonu.")) return;
    void run(async () => {
      const { words } = await api.restore(await file.text());
      return `Kopija je vraćena. Broj reči u rečniku: ${words}.`;
    });
  };

  return (
    <section className="forma">
      <h2>Rezervna kopija</h2>
      <p>
        Ako obrišeš aplikaciju ili promeniš telefon, reči i razgovori nestaju. Zato povremeno sačuvaj kopiju. Ključ nije
        u njoj.
      </p>
      <p className="sporedno">{last ? `Poslednja kopija: ${formatDate(last)}` : "Još nemaš nijednu kopiju."}</p>
      <div className="radnje">
        <button type="button" className="dugme" disabled={busy} onClick={save}>
          Sačuvaj kopiju
        </button>
        <label className="tiho izbor-fajla">
          Vrati iz kopije
          <input type="file" accept=".json,application/json" disabled={busy} onChange={restore} />
        </label>
      </div>
      {status}
    </section>
  );
}
