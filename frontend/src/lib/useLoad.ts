import { useEffect, useState } from "react";

interface Loaded<T> {
  data: T | null;
  error: string | null;
}

/** Učitava podatke kad se promeni ključ. Zastareli odgovori se odbacuju. */
export function useLoad<T>(key: string | null, load: () => Promise<T>, delay = 0): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ data: null, error: null });

  useEffect(() => {
    if (key === null) {
      setState({ data: null, error: null });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      load().then(
        (data) => !controller.signal.aborted && setState({ data, error: null }),
        (error: Error) =>
          !controller.signal.aborted && setState((previous) => ({ data: previous.data, error: error.message })),
      );
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // Ključ opisuje ceo zahtev, pa funkcija ne mora da bude stabilna.
  }, [key, delay]);

  return state;
}
