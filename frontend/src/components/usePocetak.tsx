import { useState } from "react";
import { useNavigate } from "react-router";
import { ApiError } from "../api/client.ts";
import type { StartRequest } from "../api/types.ts";
import { conversation, useConversation } from "../voice/index.ts";

/** Počinje razgovor sa bilo kog ekrana. `problem` ide ispod dugmeta. */
export function usePocetak() {
  const navigate = useNavigate();
  const { phase } = useConversation();
  const [failure, setFailure] = useState<{ message: string; code: string | null; retry: StartRequest | null } | null>(null);

  // Poziva se pravo iz klika, jer iPhone samo tada dozvoljava zvuk.
  const start = async (request: StartRequest) => {
    setFailure(null);
    const error = await conversation.start(request);
    if (!error) return navigate("/razgovor");
    const code = error instanceof ApiError ? error.code : null;
    const limit = code === "dnevni" || code === "mesečni";
    setFailure({ message: error.message, code, retry: limit ? { ...request, over_limit: true } : null });
  };

  const problem = failure && (
    <div className="greska" role="alert">
      <p>{failure.message}</p>
      {failure.retry && (
        <button type="button" className="tiho" onClick={() => start(failure.retry!)}>
          Ipak počni razgovor
        </button>
      )}
      {failure.code === "kljuc" && (
        <button type="button" className="tiho" onClick={() => navigate("/podesavanja")}>
          Otvori podešavanja
        </button>
      )}
    </div>
  );
  return { start, starting: phase === "povezivanje", problem };
}
