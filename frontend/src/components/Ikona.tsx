const PUTANJE = {
  pocetna: "M4 11.5 12 4l8 7.5V20h-5.5v-5h-5v5H4z",
  lekcije: "M6 4v16M6 5.5h0M6 12h0M6 18.5h0M11 5.5h9M11 12h9M11 18.5h6",
  price: "M12 6.5C10 5 7 4.5 3.5 4.5v13.5c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5zM12 6.5V20",
  recnik: "M6 20.5V5a2 2 0 0 1 2-2h11v14.5H8a2 2 0 0 0-2 2 1.5 1.5 0 0 0 1.5 1.5H19M9.5 13l3-7 3 7M10.5 11h4",
  podesavanja: "M4 7h9M18 7h2M4 17h2M11 17h9M15.5 4.5v5M8.5 14.5v5",
  nazad: "M14.5 5 7.5 12l7 7",
  mikrofon: "M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3",
  utisan: "M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M4 4l16 16",
  tekst: "M4 6h16M4 11h16M4 16h9",
  kvacica: "M5 12.5 10 17.5 19.5 7",
  iks: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  lupa: "M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 20.5 20.5",
} as const;

export type ImeIkone = keyof typeof PUTANJE;

export function Ikona({ ime }: { ime: ImeIkone }) {
  return (
    <svg className="ikona" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PUTANJE[ime]} />
    </svg>
  );
}

/** Slovo Я kao deo mape metroa: krug je stanica, a crte su linije. */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M22.5 4.5v23M16 20l-7 7.5" />
      <circle cx="15.5" cy="12" r="7" />
    </svg>
  );
}
