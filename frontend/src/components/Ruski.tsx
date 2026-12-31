import { toParts } from "../lib/accent.ts";

interface Props {
  text: string;
  className?: string;
}

/** Jedino mesto gde se ruski prikazuje: zvezdice postaju podebljan samoglasnik. */
export function Ruski({ text, className }: Props) {
  return (
    <span lang="ru" className={className ? `ruski ${className}` : "ruski"}>
      {toParts(text).map((part, i) => (part.stressed ? <b key={i}>{part.text}</b> : part.text.replaceAll("*", "")))}
    </span>
  );
}

/** Ravnopravne varijante istog oblika: ж*и*ло ili жил*о*. */
export function Varijante({ texts }: { texts: string[] }) {
  return texts.map((text, i) => (
    <span key={text}>
      {i > 0 && <span className="ili"> ili </span>}
      <Ruski text={text} />
    </span>
  ));
}
