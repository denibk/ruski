import "@fontsource-variable/geologica";
import "@fontsource-variable/literata";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router";
import { api } from "./api/client.ts";
import { App } from "./App.tsx";
import { Osigurac } from "./components/Osigurac.tsx";

// Reči koje prošli put nisu stigle da uđu u rečnik.
void api.collectPending().catch(() => {});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <Osigurac>
        <App />
      </Osigurac>
    </HashRouter>
  </StrictMode>,
);
