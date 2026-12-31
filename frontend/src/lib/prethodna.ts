/** Sa koje strane smo došli. Strelica se tada vraća u istoriji, pa spisak ostaje gde je bio. */
let sada = "";
let pre = "";

export function zapamtiStranu(pathname: string) {
  if (pathname === sada) return;
  pre = sada;
  sada = pathname;
}

export const prethodnaStrana = () => pre;
