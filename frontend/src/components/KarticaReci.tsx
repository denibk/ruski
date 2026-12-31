import { useEffect, useRef, useState } from "react";
import { api } from "../api/client.ts";
import type { Lookup } from "../api/types.ts";
import { useLoad } from "../lib/useLoad.ts";
import { Ruski } from "./Ruski.tsx";

/** Prevod i gramatika za kliknutu reč. Razgovor za to vreme teče dalje. */
export function KarticaReci({ word, onClose }: { word: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { data, error } = useLoad(word, () => api.lookup(word));
  const [added, setAdded] = useState<string[]>([]);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const add = async (item: Lookup) => {
    try {
      // Uvek kao predlog: u rečnik ulazi tek kad upišem prevod i potvrdim.
      await api.save({
        ...item.suggestion,
        pos: item.suggestion?.pos ?? "izraz",
        status: "predlog",
        source: "razgovor",
        note: item.translation_en ? `Engleski: ${item.translation_en}`.slice(0, 900) : null,
      });
      setAdded((all) => [...all, item.accented]);
    } catch (e) {
      setFailure((e as Error).message);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="kartica"
      aria-label="Značenje reči"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div>
        {data?.map((item, i) => (
          <section key={i}>
            <p className="kartica-rec">
              <Ruski text={item.accented} />
            </p>
            {item.translations.length > 0 && <p>{item.translations.join(", ")}</p>}
            {item.translation_en && <p>Na engleskom: {item.translation_en}</p>}
            {item.grammar && <p className="sporedno">{item.grammar}</p>}
            {item.word_id ? (
              <p className="sporedno">Već je u rečniku.</p>
            ) : added.includes(item.accented) ? (
              <p className="sporedno">Dodato kao predlog. Prevod upiši posle razgovora.</p>
            ) : (
              <button type="button" className="dugme" onClick={() => add(item)}>
                Dodaj u rečnik
              </button>
            )}
          </section>
        ))}
        {data?.length === 0 && (
          <p>
            Reč <Ruski text={word} /> nije u izvoru.
          </p>
        )}
        {(error ?? failure) && <p className="greska">{error ?? failure}</p>}
        <button type="button" className="tiho" onClick={() => dialog.current?.close()}>
          Zatvori
        </button>
      </div>
    </dialog>
  );
}
