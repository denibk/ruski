import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigationType } from "react-router";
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

type Tema = "svetla" | "tamna";

function trenutnaTema(): Tema {
  const saved = localStorage.getItem("tema");
  if (saved === "svetla" || saved === "tamna") return saved;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "tamna" : "svetla";
}

export function App() {
  const [tema, setTema] = useState(trenutnaTema);
  // Tokom razgovora nema menija, da ga slučajan dodir ne prekine.
  const { phase } = useConversation();
  const { pathname } = useLocation();
  const uRazgovoru = pathname === "/razgovor";

  // Nova strana počinje od vrha, a povratak ostaje gde je bio.
  const navigation = useNavigationType();
  useEffect(() => {
    if (navigation !== "POP") scrollTo(0, 0);
  }, [pathname, navigation]);

  useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => setTema(trenutnaTema());
    system.addEventListener("change", follow);
    return () => system.removeEventListener("change", follow);
  }, []);

  const promeniTemu = () => {
    const next: Tema = tema === "tamna" ? "svetla" : "tamna";
    document.documentElement.dataset.tema = next;
    localStorage.setItem("tema", next);
    setTema(next);
  };

  return (
    <>
      {!uRazgovoru && (
        <header className="vrh">
          <nav>
            <NavLink to="/" end>
              Početna
            </NavLink>
            <NavLink to="/lekcije">Lekcije</NavLink>
            <NavLink to="/price">Priče</NavLink>
            <NavLink to="/recnik">Rečnik</NavLink>
            <NavLink to="/podesavanja">Podešavanja</NavLink>
          </nav>
          <button type="button" className="tiho" onClick={promeniTemu}>
            {tema === "tamna" ? "Svetla tema" : "Tamna tema"}
          </button>
        </header>
      )}
      {!uRazgovoru && ["slušam", "govorim", "prekid"].includes(phase) && (
        <div className="traje" role="status">
          <span>Razgovor još traje.</span>
          <Link to="/razgovor">Vrati se</Link>
          <button type="button" className="tiho" onClick={() => conversation.end()}>
            Završi
          </button>
        </div>
      )}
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
    </>
  );
}
