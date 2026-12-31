import type { Forms } from "../api/types.ts";
import type { Slot } from "../lib/words.ts";
import { Ruski, Varijante } from "./Ruski.tsx";

interface Props {
  title: string;
  slots: Slot[];
  forms: Forms;
  missing: string[];
}

/** Oblici kao u svesci: oznake levo od margine, oblici desno. */
export function Tabela({ title, slots, forms, missing }: Props) {
  return (
    <table className="sveska">
      <caption>{title}</caption>
      <tbody>
        {slots.map(({ key, label, russian }) => (
          <tr key={key}>
            <th scope="row">{russian ? <Ruski text={label} /> : label}</th>
            <td>
              {forms[key] ? (
                <Varijante texts={forms[key]} />
              ) : (
                <span className="sporedno">{missing.includes(key) ? "ne postoji" : "nije unet"}</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
