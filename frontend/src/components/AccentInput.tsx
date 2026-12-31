import { build, isVowel, parse, retype, toggleMark } from "../lib/accent.ts";

interface Props {
  id: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
  invalid?: boolean;
  multiline?: boolean;
  autoFocus?: boolean;
}

/** Tekst se kuca bez oznaka, a akcenat se bira klikom na samoglasnik ispod. */
export function AccentInput({ id, value, onChange, describedBy, invalid, multiline, autoFocus }: Props) {
  const { plain, marks } = parse(value);
  const field = {
    id,
    lang: "ru",
    value: plain,
    autoComplete: "off",
    autoCapitalize: "off",
    spellCheck: false,
    autoFocus,
    "aria-invalid": invalid || undefined,
    "aria-describedby": describedBy,
  };
  const change = (typed: string) => onChange(retype(value, typed));

  return (
    <div className="akcenat-unos">
      {multiline ? (
        <textarea {...field} rows={2} onChange={(e) => change(e.target.value)} />
      ) : (
        <input {...field} onChange={(e) => change(e.target.value)} />
      )}
      {plain && (
        <div className="slova" lang="ru" role="group" aria-label="Klikni na naglašeni samoglasnik">
          {Array.from(plain, (letter, i) =>
            isVowel(letter) ? (
              <button
                key={i}
                type="button"
                className="slovo"
                aria-pressed={marks.has(i)}
                aria-label={`Naglasi ${letter}, ${i + 1}. slovo`}
                onClick={() => onChange(toggleMark(build({ plain, marks }), i))}
              >
                {letter}
              </button>
            ) : (
              <span key={i}>{letter}</span>
            ),
          )}
        </div>
      )}
    </div>
  );
}
