// Pre prvog crtanja, da tamna tema ne zatreperi. Kasnije promene vodi src/lib/tema.ts.
const tema = localStorage.getItem("tema");
document.documentElement.dataset.tema =
  tema || (matchMedia("(prefers-color-scheme: dark)").matches ? "tamna" : "svetla");
