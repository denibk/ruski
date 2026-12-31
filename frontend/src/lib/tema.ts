export type Tema = "telefon" | "svetla" | "tamna";

const sistem = matchMedia("(prefers-color-scheme: dark)");

export function izabranaTema(): Tema {
  const saved = localStorage.getItem("tema");
  return saved === "svetla" || saved === "tamna" ? saved : "telefon";
}

/** Pre prvog crtanja isto radi public/tema.js. */
function primeni() {
  const tema = izabranaTema();
  document.documentElement.dataset.tema = tema === "telefon" ? (sistem.matches ? "tamna" : "svetla") : tema;
  dispatchEvent(new Event("tema"));
}

export function izaberiTemu(tema: Tema) {
  if (tema === "telefon") localStorage.removeItem("tema");
  else localStorage.setItem("tema", tema);
  primeni();
}

sistem.addEventListener("change", primeni);
