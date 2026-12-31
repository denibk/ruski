import type { ReactNode } from "react";

/** Ilustracije za priče: ravne boje i prosti oblici, kao na šibicama. Tlo ide preko ivica, da radi i kao široka slika. */

const TEGET = "#12173d";
const BELA = "#ffffff";
const CRVENA = "#d8232f";
const PLAVA = "#2468d8";
const ZUTA = "#ffc42e";
const NARANDZASTA = "#ee6a1f";
const LJUBICASTA = "#7b2d91";
const NEBO = "#bcd6ff";
const ROZE = "#ffc4cb";
const BRAON = "#8a4524";

const tlo = (y: number, boja: string) => <rect x="-200" y={y} width="520" height="200" fill={boja} />;
const linija = (d: string, boja: string, debljina = 3) => (
  <path d={d} fill="none" stroke={boja} strokeWidth={debljina} strokeLinecap="round" strokeLinejoin="round" />
);
const krug = (cx: number, cy: number, r: number, fill: string) => <circle cx={cx} cy={cy} r={r} fill={fill} />;

const SLIKE: Record<string, [podloga: string, crtez: ReactNode]> = {
  kot: [
    ZUTA,
    <>
      <path d="M32 78V34l16 13h24l16-13v44a28 28 0 0 1-56 0z" fill={TEGET} />
      <ellipse cx="49" cy="66" rx="6" ry="8" fill={BELA} />
      <ellipse cx="71" cy="66" rx="6" ry="8" fill={BELA} />
      {krug(50, 68, 3, TEGET)}
      {krug(70, 68, 3, TEGET)}
      <path d="M56 79h8l-4 5z" fill={ROZE} />
      {linija("M42 82l-18-3M42 87l-17 4M78 82l18-3M78 87l17 4", BELA, 1.5)}
      {tlo(106, CRVENA)}
    </>,
  ],
  kesa: [
    NEBO,
    <>
      <path d="M66 20l16 6-10 34-16-5z" fill={ZUTA} />
      {krug(48, 45, 10, NARANDZASTA)}
      {linija("M46 50c0-22 28-22 28 0", TEGET, 4)}
      <path d="M32 48h56l5 56H27z" fill={BELA} />
      {linija("M46 62c0 20 28 20 28 0", CRVENA, 4)}
      {tlo(104, TEGET)}
    </>,
  ],
  telefon: [
    LJUBICASTA,
    <>
      <g transform="rotate(-12 60 60)">
        <rect x="40" y="22" width="40" height="76" rx="7" fill={TEGET} />
        <rect x="44" y="30" width="32" height="56" fill={NEBO} />
        {linija("M53 50c0-10 14-10 14 0 0 6-7 6-7 13", TEGET, 4)}
        {krug(60, 72, 2.8, TEGET)}
      </g>
      {linija("M94 34c9 9 9 27 0 36M103 26c14 14 14 38 0 52M26 50c-9 9-9 27 0 36M17 42c-14 14-14 38 0 52", ZUTA, 4)}
    </>,
  ],
  sneg: [
    PLAVA,
    <>
      {tlo(94, BELA)}
      {krug(60, 80, 24, BELA)}
      {krug(60, 46, 17, BELA)}
      <path d="M46 31h28v4H46zM51 14h18v18H51z" fill={TEGET} />
      {krug(54, 44, 2.2, TEGET)}
      {krug(66, 44, 2.2, TEGET)}
      <path d="M60 48l20 4-20 3z" fill={NARANDZASTA} />
      <path d="M46 59c9 6 19 6 28 0l2 6c-10 6-22 6-32 0zM70 64l8 16-7 2-6-17z" fill={CRVENA} />
      {[
        [18, 24],
        [98, 30],
        [28, 58],
        [104, 62],
        [90, 12],
        [12, 84],
      ].map(([x, y]) => (
        <g key={x}>{krug(x!, y!, 2.8, BELA)}</g>
      ))}
    </>,
  ],
  stolica: [
    NARANDZASTA,
    <>
      {tlo(96, TEGET)}
      <path d="M50 52h62v7H50zM56 59h6v37h-6zM100 59h6v37h-6z" fill={BELA} />
      <path d="M12 34h6v62h-6zM12 66h30v6H12zM36 72h6v24h-6zM18 38h2v24h-2z" fill={ZUTA} />
      <path d="M72 38h16v8a8 8 0 0 1-16 0zM88 40h5v6h-5z" fill={TEGET} />
      {linija("M77 32c-3-4 3-6 0-10M84 32c-3-4 3-6 0-10", BELA, 2)}
    </>,
  ],
  stanica: [
    NEBO,
    <>
      <path d="M96 20l18 34H78zM96 40l22 40H74zM20 14l18 36H2zM20 36l22 44H-2z" fill={PLAVA} />
      {tlo(80, TEGET)}
      <path d="M34 98V48a14 14 0 0 1 14-14h24a14 14 0 0 1 14 14v50z" fill={CRVENA} />
      <path d="M42 48h36v22H42z" fill={BELA} />
      {linija("M60 48v22", CRVENA, 3)}
      {krug(44, 84, 4.5, ZUTA)}
      {krug(76, 84, 4.5, ZUTA)}
      {linija("M44 98l-14 22M76 98l14 22M40 108h40", BELA, 3)}
    </>,
  ],
  supa: [
    ZUTA,
    <>
      {linija("M46 40c-7-8 7-12 0-21M60 40c-7-8 7-12 0-21M74 40c-7-8 7-12 0-21", BELA, 5)}
      <path d="M26 56h68v26a18 18 0 0 1-18 18H44a18 18 0 0 1-18-18z" fill={CRVENA} />
      <path d="M22 50h76v8H22z" fill={TEGET} />
      <path d="M12 62h14v8H12zM94 62h14v8H94z" fill={TEGET} />
      {krug(46, 79, 6, BELA)}
      {krug(74, 79, 6, BELA)}
      {krug(60, 79, 6, BELA)}
      {tlo(100, NARANDZASTA)}
    </>,
  ],
  more: [
    ROZE,
    <>
      {krug(60, 40, 22, CRVENA)}
      {tlo(50, PLAVA)}
      {linija("M-30 60q8-6 16 0t16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0", NEBO, 2.5)}
      {tlo(94, TEGET)}
      <path d="M38 66h40v12a16 16 0 0 1-16 16h-8a16 16 0 0 1-16-16z" fill={BELA} />
      {linija("M78 71c13-3 13 14-2 14", BELA, 4)}
      <path d="M30 94h56v4H30z" fill={ZUTA} />
      {linija("M52 58c-4-5 4-7 0-12M64 58c-4-5 4-7 0-12", BELA, 2.5)}
    </>,
  ],
  jabuke: [
    NEBO,
    <>
      {tlo(98, ZUTA)}
      <path d="M54 60h12l3 40H51z" fill={BRAON} />
      {krug(60, 42, 30, PLAVA)}
      {krug(36, 54, 18, PLAVA)}
      {krug(84, 54, 18, PLAVA)}
      {[
        [44, 34],
        [62, 24],
        [76, 40],
        [58, 50],
        [34, 56],
        [86, 60],
        [92, 98],
        [30, 100],
      ].map(([x, y]) => (
        <g key={x}>{krug(x!, y!, 5.5, CRVENA)}</g>
      ))}
    </>,
  ],
  kisobran: [
    PLAVA,
    <>
      {linija(
        "M20 14l-4 10M44 8l-4 10M84 10l-4 10M106 20l-4 10M12 64l-4 10M110 66l-4 10M22 92l-4 10M98 94l-4 10",
        NEBO,
        3,
      )}
      <path d="M18 62a42 42 0 0 1 84 0q-7-7-14 0-7-7-14 0-7-7-14 0-7-7-14 0-7-7-14 0-7-7-14 0z" fill={CRVENA} />
      <path d="M46 62q0-30 14-42 14 12 14 42-7-7-14 0-7-7-14 0z" fill={BELA} />
      {linija("M60 20v-6M60 60v36c0 10 14 10 14 0", TEGET, 4)}
    </>,
  ],
  autobus: [
    ZUTA,
    <>
      {tlo(94, TEGET)}
      <path d="M12 38a8 8 0 0 1 8-8h78a10 10 0 0 1 10 10v50H12z" fill={CRVENA} />
      <path d="M18 40h16v18H18zM38 40h16v18H38zM58 40h16v18H58zM80 40h22v26H80z" fill={BELA} />
      <path d="M12 68h64v5H12z" fill={BELA} />
      {krug(34, 92, 10, TEGET)}
      {krug(34, 92, 4, BELA)}
      {krug(88, 92, 10, TEGET)}
      {krug(88, 92, 4, BELA)}
      <path d="M58 14h22v14H58z" fill={TEGET} />
      {linija("M72 17c-5 1-6 7-3 8 4 1 5-5 0-4", BELA, 1.8)}
    </>,
  ],
  poklon: [
    ROZE,
    <>
      {tlo(100, LJUBICASTA)}
      <path d="M30 56h60v46H30z" fill={CRVENA} />
      <path d="M24 44h72v14H24z" fill={TEGET} />
      <path d="M53 44h14v58H53z" fill={ZUTA} />
      {linija("M60 43C46 14 26 28 38 38c6 5 16 5 22 5 6 0 16 0 22-5 12-10-8-24-22 5z", ZUTA, 6)}
    </>,
  ],
  pas: [
    CRVENA,
    <>
      {tlo(108, TEGET)}
      <path d="M34 44a26 22 0 0 1 52 0v30a26 28 0 0 1-52 0z" fill={BELA} />
      <path d="M36 30C18 26 14 50 20 70c10 4 16-8 18-24zM84 30c18-4 22 20 16 40-10 4-16-8-18-24z" fill={TEGET} />
      <path d="M66 30c12-3 22 8 20 28-8 6-20 2-20-10z" fill={ZUTA} />
      {krug(48, 56, 4, TEGET)}
      {krug(74, 56, 4, TEGET)}
      <ellipse cx="60" cy="72" rx="8" ry="5.5" fill={TEGET} />
      {linija("M60 77v6M60 83c-4 5-10 4-12 0M60 83c4 5 10 4 12 0", TEGET, 2.5)}
      <path d="M55 86h10v9a5 5 0 0 1-10 0z" fill={NARANDZASTA} />
    </>,
  ],
  pismo: [
    PLAVA,
    <>
      <g transform="rotate(-7 60 60)">
        <path d="M16 34h88v56H16z" fill={BELA} />
        {linija("M16 34l44 34 44-34", TEGET, 3)}
        <path d="M80 70h16v14H80z" fill={ZUTA} />
        {krug(60, 68, 9, CRVENA)}
        {linija("M24 76h20M24 82h13", NEBO, 3)}
      </g>
    </>,
  ],
  fotografija: [
    LJUBICASTA,
    <>
      <g transform="rotate(5 60 60)">
        <path d="M12 18h96v84H12z" fill={BELA} />
        <path d="M18 24h84v62H18z" fill={ZUTA} />
        <path d="M18 78h84v8H18z" fill={NARANDZASTA} />
        <g fill="none" stroke={TEGET} strokeWidth="3">
          <circle cx="40" cy="66" r="13" />
          <circle cx="80" cy="66" r="13" />
        </g>
        {linija("M40 66l12-22h20l8 22M52 44l8 22 12-22M40 66h20M72 44l-2-8h8M47 42h10", CRVENA, 3)}
      </g>
    </>,
  ],
  violina: [
    TEGET,
    <>
      <g transform="rotate(28 60 60)">
        <path d="M56 4h8v44h-8z" fill={BRAON} />
        <path
          d="M44 52c4-8 28-8 32 0 4 7-6 10-4 16 2 7 12 8 10 20-3 16-41 16-44 0-2-12 8-13 10-20 2-6-8-9-4-16z"
          fill={NARANDZASTA}
        />
        <path d="M57 40h6v32h-6z" fill={TEGET} />
        <path d="M53 84h14v4H53z" fill={ZUTA} />
        {linija("M50 70c-3 4 3 6 0 10M70 70c3 4-3 6 0 10", TEGET, 2)}
        {linija("M58.5 10v74M61.5 10v74", BELA, 0.8)}
      </g>
      {linija("M96 14L30 112", ZUTA, 3)}
      {linija("M99 16L33 114", BELA, 1)}
    </>,
  ],
  zvono: [
    LJUBICASTA,
    <>
      <path d="M-200 0h520v14H-200z" fill={TEGET} />
      {linija("M60 14v12", BELA, 4)}
      {krug(60, 96, 8, CRVENA)}
      <path d="M60 24c20 0 24 18 25 36 1 14 5 22 13 30H22c8-8 12-16 13-30 1-18 5-36 25-36z" fill={ZUTA} />
      <path d="M22 88h76v6H22zM36 58h48v5H36z" fill={NARANDZASTA} />
      {linija("M14 50c-6 10-6 22 0 32M4 44c-9 14-9 30 0 44M106 50c6 10 6 22 0 32M116 44c9 14 9 30 0 44", ROZE, 3)}
    </>,
  ],
  "nocni-voz": [
    TEGET,
    <>
      {krug(92, 26, 13, ZUTA)}
      {krug(86, 22, 12, TEGET)}
      {[
        [18, 18],
        [44, 30],
        [62, 12],
        [10, 44],
        [112, 48],
      ].map(([x, y]) => (
        <g key={x}>{krug(x!, y!, 1.6, BELA)}</g>
      ))}
      <path d="M-200 56h284c16 0 28 16 32 38H-200z" fill={CRVENA} />
      <path d="M-4 64h18v14H-4zM20 64h18v14H20zM44 64h18v14H44zM68 64h14c9 0 15 7 18 14H68z" fill={ZUTA} />
      <path d="M-200 84h312l2 4H-200z" fill={BELA} />
      {tlo(98, PLAVA)}
      <path d="M-200 98h520v4H-200z" fill={BELA} />
    </>,
  ],
  mrav: [
    ROZE,
    <>
      {tlo(76, PLAVA)}
      {linija("M-30 96q8-6 16 0t16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0 16 0", NEBO, 2.5)}
      {linija("M8 82l100-10M88 74l12-16M98 73l14-8", BRAON, 5)}
      <ellipse cx="38" cy="58" rx="15" ry="11" fill={TEGET} />
      {krug(60, 58, 8, TEGET)}
      {krug(77, 52, 9, TEGET)}
      {krug(80, 50, 2, BELA)}
      {linija("M56 64l-8 14M61 65v12M66 63l7 11M79 44l6-14M83 46l12-9", TEGET, 2.5)}
      <path d="M14 18c10-6 16 0 18 6 6-8 16-6 20-2-8 2-10 14-22 14-10 0-14-8-22-8 4-2 6-6 6-10z" fill={BELA} />
    </>,
  ],
  lav: [
    ZUTA,
    <>
      {tlo(104, CRVENA)}
      {krug(56, 58, 40, NARANDZASTA)}
      {krug(33, 37, 8, BRAON)}
      {krug(79, 37, 8, BRAON)}
      {krug(56, 60, 27, ZUTA)}
      {linija("M42 54c2 3 7 3 9 0M61 54c2 3 7 3 9 0", TEGET, 3)}
      <path d="M49 64h14l-7 7z" fill={TEGET} />
      {linija("M56 71v4M56 75c-4 5-9 4-11 0M56 75c4 5 9 4 11 0", TEGET, 2.5)}
      <path d="M88 104c0-12 8-18 16-18s12 8 12 18z" fill={TEGET} />
      {krug(94, 86, 5.5, TEGET)}
      {krug(94, 86, 2.5, ROZE)}
      {krug(93, 96, 1.4, BELA)}
      {linija("M116 102c8 0 6-10 14-10", TEGET, 2)}
    </>,
  ],
};

export function Korice({ id }: { id: string }) {
  const [podloga, crtez] = SLIKE[id] ?? [PLAVA, null];
  return (
    <span className="korice" style={{ background: podloga }}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {crtez}
      </svg>
    </span>
  );
}

/** Za test: svaka priča mora da ima ilustraciju. */
export const imaKorice = (id: string) => id in SLIKE;
