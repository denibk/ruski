/** Zapis akcenta: naglašeni samoglasnik stoji između zvezdica (чит*а*ть). */

const VOWELS = new Set("аеёиоуыэюяАЕЁИОУЫЭЮЯ");
const MARK = /\*([аеёиоуыэюя])\*/gi;

export interface Marked {
  plain: string;
  /** Pozicije naglašenih samoglasnika u tekstu bez zvezdica. */
  marks: ReadonlySet<number>;
}

export interface Part {
  text: string;
  stressed: boolean;
}

export const isVowel = (letter: string) => VOWELS.has(letter);

export function toParts(text: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const match of text.matchAll(MARK)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), stressed: false });
    parts.push({ text: match[1]!, stressed: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), stressed: false });
  return parts;
}

export function parse(text: string): Marked {
  const marks = new Set<number>();
  let plain = "";
  for (const part of toParts(text)) {
    if (part.stressed) marks.add(plain.length);
    plain += part.text.replaceAll("*", "");
  }
  return { plain, marks };
}

export function build({ plain, marks }: Marked): string {
  return Array.from({ length: plain.length }, (_, i) => (marks.has(i) ? `*${plain[i]}*` : plain[i])).join("");
}

/** Klik na samoglasnik: označava ga i skida staru oznaku iz iste reči. */
export function toggleMark(text: string, position: number): string {
  const { plain, marks } = parse(text);
  if (!isVowel(plain[position] ?? "")) return text;
  const isLetter = (i: number) => /[а-яё-]/i.test(plain[i] ?? "");
  let start = position;
  let end = position;
  while (isLetter(start - 1)) start--;
  while (isLetter(end + 1)) end++;
  const next = new Set([...marks].filter((i) => i < start || i > end));
  if (!marks.has(position)) next.add(position);
  return build({ plain, marks: next });
}

/** Kucanje menja tekst, a oznake ostaju na delu koji nije promenjen. */
export function retype(old: string, typed: string): string {
  if (typed.match(MARK)) return typed; // nalepljen tekst koji već ima oznake
  const before = parse(old);
  const plain = typed.replaceAll("*", "");
  const shorter = Math.min(before.plain.length, plain.length);
  let prefix = 0;
  while (prefix < shorter && before.plain[prefix] === plain[prefix]) prefix++;
  let suffix = 0;
  while (suffix < shorter - prefix && before.plain.at(-1 - suffix) === plain.at(-1 - suffix)) suffix++;
  const shift = plain.length - before.plain.length;
  const marks = new Set<number>();
  for (const i of before.marks) {
    if (i < prefix) marks.add(i);
    else if (i >= before.plain.length - suffix) marks.add(i + shift);
  }
  return build({ plain, marks });
}

/** Zamenjuje prvo neoznačeno pojavljivanje reči izabranom varijantom. */
export function applyOption(text: string, word: string, option: string): string {
  let done = false;
  return text.replace(/[а-яё*]+(?:-[а-яё*]+)*/gi, (token) => {
    if (done || token !== word) return token;
    done = true;
    if (word[0] === word[0]!.toLowerCase()) return option;
    const first = option.startsWith("*") ? 1 : 0;
    return option.slice(0, first) + option[first]!.toUpperCase() + option.slice(first + 1);
  });
}
