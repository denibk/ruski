import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Ruski } from "../components/Ruski.tsx";
import { applyOption, build, parse, retype, toggleMark } from "./accent.ts";

const html = (text: string) => renderToStaticMarkup(<Ruski text={text} />);

describe("Ruski", () => {
  it("podebljava samo naglašeni samoglasnik", () => {
    expect(html("чит*а*ть")).toBe('<span lang="ru" class="ruski">чит<b>а</b>ть</span>');
    expect(html("жив*ё*шь")).toContain("жив<b>ё</b>шь");
    expect(html("жить")).not.toContain("<b>");
  });
  it("nikad ne prikazuje zvezdice", () => {
    expect(html("чит*ать")).not.toContain("*");
  });
});

describe("unos akcenta", () => {
  it("čita i sklapa isti zapis", () => {
    expect(build(parse("Я жив*у* в Б*е*лграде"))).toBe("Я жив*у* в Б*е*лграде");
  });
  it("klik premešta oznaku unutar reči, a drugu reč ne dira", () => {
    expect(toggleMark("читать", 3)).toBe("чит*а*ть");
    expect(toggleMark("чит*а*ть кн*и*гу", 1)).toBe("ч*и*тать кн*и*гу");
    expect(toggleMark("чит*а*ть", 3)).toBe("читать");
    expect(toggleMark("читать", 0)).toBe("читать");
  });
  it("kucanje čuva oznake na nepromenjenom delu", () => {
    expect(retype("чит*а*т", "читать")).toBe("чит*а*ть");
    expect(retype("чит*а*ть", "прочитать")).toBe("прочит*а*ть");
    expect(retype("чит*а*ть", "")).toBe("");
    expect(retype("", "чит*а*ть")).toBe("чит*а*ть");
  });
  it("primenjuje izabranu varijantu i čuva veliko slovo", () => {
    expect(applyOption("Я дома", "дома", "д*о*ма")).toBe("Я д*о*ма");
    expect(applyOption("Дома", "Дома", "дом*а*")).toBe("Дом*а*");
  });
});
