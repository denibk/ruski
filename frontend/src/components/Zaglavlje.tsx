import { type ReactNode, type RefObject, useLayoutEffect, useRef } from "react";
import { Link, useNavigate } from "react-router";
import type { Linija } from "../domain/linije.ts";
import { prethodnaStrana } from "../lib/prethodna.ts";
import { Ikona } from "./Ikona.tsx";

/** Traka iza sata u telefonu dobija boju onoga što je na vrhu ekrana. */
export function useTraka(vrh: RefObject<HTMLElement | null>, kad: unknown = null) {
  useLayoutEffect(() => {
    const oboji = () => {
      if (!vrh.current) return;
      const boja = getComputedStyle(vrh.current).backgroundColor;
      document.documentElement.style.setProperty("--traka", boja);
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", boja);
    };
    oboji();
    addEventListener("tema", oboji); // šalje lib/tema.ts
    return () => removeEventListener("tema", oboji);
  }, [vrh, kad]);
}

interface Props {
  /** Boja linije. Bez nje je zaglavlje tamnoplavo. */
  klasa?: string;
  /** Spisak na koji vraća strelica. */
  nazad?: string;
  radnja?: ReactNode;
  children: ReactNode;
}

/** Tabla na vrhu svakog ekrana. */
export function Zaglavlje({ klasa = "", nazad, radnja, children }: Props) {
  const tabla = useRef<HTMLElement>(null);
  const navigate = useNavigate();

  useTraka(tabla, klasa);

  return (
    <header ref={tabla} className={`tabla ${klasa}`}>
      {(nazad || radnja) && (
        <div className="tabla-red">
          {nazad && (
            <Link
              to={nazad}
              className="krug"
              aria-label="Nazad"
              onClick={(event) => {
                if (prethodnaStrana() !== nazad) return;
                event.preventDefault();
                navigate(-1);
              }}
            >
              <Ikona ime="nazad" />
            </Link>
          )}
          {radnja}
        </div>
      )}
      {children}
    </header>
  );
}

/** Broj linije u krugu, kao na mapi metroa. */
export function Znak({ linija }: { linija: Linija }) {
  return (
    <span className={`znak ${linija.klasa}`} aria-hidden="true">
      {linija.broj}
    </span>
  );
}
