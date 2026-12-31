import { useLayoutEffect } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigationType } from "react-router";
import { Ikona, type ImeIkone } from "./components/Ikona.tsx";
import { zapamtiStranu } from "./lib/prethodna.ts";
import { LekcijaStrana } from "./pages/Lekcija.tsx";
import { Lekcije } from "./pages/Lekcije.tsx";
import { Pocetna } from "./pages/Pocetna.tsx";
import { Podesavanja } from "./pages/Podesavanja.tsx";
import { PricaStrana } from "./pages/Prica.tsx";
import { Price } from "./pages/Price.tsx";
import { PosleRazgovora } from "./pages/PosleRazgovora.tsx";
import { conversation, useConversation } from "./voice/index.ts";
import { Razgovor } from "./pages/Razgovor.tsx";
import { Recnik } from "./pages/Recnik.tsx";
import { Rec } from "./pages/Rec.tsx";
import { UnosReci } from "./pages/UnosReci.tsx";

const MENI: [put: string, ime: ImeIkone, naziv: string][] = [
  ["/", "pocetna", "Početna"],
  ["/lekcije", "lekcije", "Lekcije"],
  ["/price", "price", "Priče"],
  ["/recnik", "recnik", "Rečnik"],
];

export function App() {
  // Tokom razgovora nema menija, da ga slučajan dodir ne prekine.
  const { phase } = useConversation();
  const { pathname } = useLocation();
  const uRazgovoru = pathname === "/razgovor";

  // Nova strana počinje od vrha, a povratak ostaje gde je bio.
  const navigation = useNavigationType();
  useLayoutEffect(() => {
    zapamtiStranu(pathname);
    if (navigation !== "POP") scrollTo(0, 0);
  }, [pathname, navigation]);

  return (
    <>
      <main>
        <Routes>
          <Route path="/" element={<Pocetna />} />
          <Route path="/razgovor" element={<Razgovor />} />
          <Route path="/razgovori/:id" element={<PosleRazgovora />} />
          <Route path="/podesavanja" element={<Podesavanja />} />
          <Route path="/lekcije" element={<Lekcije />} />
          <Route path="/lekcije/:id" element={<LekcijaStrana />} />
          <Route path="/price" element={<Price />} />
          <Route path="/price/:id" element={<PricaStrana />} />
          <Route path="/recnik" element={<Recnik />} />
          <Route path="/recnik/nova" element={<UnosReci key="nova" />} />
          <Route path="/recnik/:id" element={<Rec />} />
          <Route path="/recnik/:id/izmena" element={<UnosReci key="izmena" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!uRazgovoru && (
        <div className="dole">
          {["slušam", "govorim", "prekid"].includes(phase) && (
            <div className="traje" role="status">
              <span>Razgovor još traje.</span>
              <Link to="/razgovor">Vrati se</Link>
              <button type="button" onClick={() => conversation.end()}>
                Završi
              </button>
            </div>
          )}
          <nav>
            {MENI.map(([put, ime, naziv]) => (
              <NavLink key={put} to={put} end={put === "/"}>
                <Ikona ime={ime} />
                {naziv}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}
