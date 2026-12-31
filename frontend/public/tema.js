// Pre prvog crtanja, da tamna tema ne zatreperi.
const tema = localStorage.getItem("tema");
if (tema) document.documentElement.dataset.tema = tema;
