"""Pravi podatke za proveru akcenta iz projekta OpenRussian (CC BY-SA 4.0).

Pokretanje: python3 alati/napravi_izvor.py
Treba samo kad se menja izvor ili alati/ispravke.json. Rezultat su mali fajlovi
poređani po azbuci, pa telefon preuzima samo komad u kome je tražena reč.

  oblici: "чит*а*ю|4,ть"  svi akcenti oblika, pa osnovne reči
          (broj zajedničkih početnih slova + ostatak)
  reci:   JSON niz sa gramatikom osnovne reči
"""

import csv
import hashlib
import json
import os
import re
import shutil
import subprocess
from collections import defaultdict
from collections.abc import Iterator
from pathlib import Path

HERE = Path(__file__).parent
DOWNLOADED = HERE / "preuzeto"
OUT = HERE.parent / "frontend" / "public" / "izvor"
FORMS_PER_FILE, ENTRIES_PER_FILE = 1200, 150

# Tačno određena verzija i kontrolni zbirovi: podaci ne mogu da se promene neprimetno.
COMMIT = "50e210c4803237779cb562bc1abcea529066031c"
BASE_URL = f"https://raw.githubusercontent.com/Badestrand/russian-dictionary/{COMMIT}"
FILES = {
    "verbs.csv": "8659de6799b949fb35f080b08088fb7d347ed300490954ebb380a31642646e1d",
    "nouns.csv": "c388f9e6dde51932832be8d7e9afdbe9f0acee72fcf70677f0fe25ea61293c84",
    "adjectives.csv": "89ab5d10dcd2f21f6b485de704aef372f32251468e3aa96f18b21e259f26b80a",
    "others.csv": "9f22a16b17fc9a564298112168b667fced11aafb254ccebf5b7544fc37cdaa92",
}
POS = {"verbs.csv": "glagol", "nouns.csv": "imenica", "adjectives.csv": "pridev", "others.csv": "ostalo"}
NOT_FORMS = {
    "bare", "accented", "translations_en", "translations_de", "aspect", "partner", "gender",
    "animate", "indeclinable", "sg_only", "pl_only",
}  # fmt: skip
ASPECT = {"imperfective": "nesvršeni", "perfective": "svršeni", "both": "dvovidski"}
GENDER = {"m": "muški", "f": "ženski", "n": "srednji"}
SLOTS = {
    "glagol": ["sg1", "sg2", "sg3", "pl1", "pl2", "pl3", "past_m", "past_f", "past_n", "past_pl"],
    "imenica": ["sg_gen", "pl_nom"],
}
LICENSE = """Podaci u ovom folderu su izvedeni iz projekta OpenRussian (https://en.openrussian.org),
preuzetog sa https://github.com/Badestrand/russian-dictionary
Licenca: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/
Izmene: drugačiji zapis akcenta, izdvojeni oblici, nekoliko ispravljenih grešaka.
"""

VOWELS = "аеёиоуыэюяАЕЁИОУЫЭЮЯ"
WORD = re.compile(r"[А-Яа-яЁё]+(?:-[А-Яа-яЁё]+)*")
STRESSED = re.compile(rf"[^*]*\*[{VOWELS}]\*[^*]*")


def fold(text: str) -> str:
    """Isto što i fold u frontend/src/domain/provera.ts."""
    return text.replace("*", "").lower().replace("ё", "е").strip()


def convert(raw: str) -> str | None:
    """чита'ть -> чит*а*ть. Vraća None ako zapis u izvoru nije upotrebljiv."""
    text = re.sub(r"[*/()]", "", raw).strip()
    text = re.sub(rf"([{VOWELS}])'", r"*\1*", text).replace("'", "")
    words = []
    for word in text.split():
        if sum(letter in VOWELS for letter in word) <= 1:
            word = word.replace("*", "")
        elif "*" not in word:
            word = re.sub(r"([ёЁ])", r"*\1*", word, count=1)
        words.append(word)
    text = " ".join(words)
    if re.search(r"[A-Za-zČĆŠŽĐčćšžđ\u0300\u0301]", text):
        return None
    found = re.findall(r"[А-Яа-яЁё*]+(?:-[А-Яа-яЁё*]+)*", text)
    for word in found:
        long = sum(letter in VOWELS for letter in word) > 1
        if not WORD.fullmatch(word.replace("*", "")) or (long and not STRESSED.fullmatch(word)):
            return None
    return text if found else None


def variants(raw: str | None) -> list[str]:
    found = (convert(part) for part in re.split(r"[,;]", raw or ""))
    return list(dict.fromkeys(form for form in found if form))


def read_rows(path: Path) -> Iterator[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as file:
        yield from csv.DictReader(file, delimiter="\t", quoting=csv.QUOTE_NONE)


def parse_row(row: dict[str, str], pos: str, corrections: dict) -> tuple[dict, list[tuple[str, str]]] | None:
    lemma = variants(row["accented"] or row["bare"])
    if not lemma:
        return None
    fix = corrections.get(row["bare"], {}) if pos == "glagol" else {}
    missing = list(fix.get("missing", []))
    if row.get("sg_only") == "1":
        missing.append("pl_nom")
    if row.get("pl_only") == "1":
        missing.append("sg_gen")

    forms: list[tuple[str, str]] = [("lemma", text) for text in lemma]
    for column, value in row.items():
        slot = column.removeprefix("presfut_") if column else ""
        if not column or column in NOT_FORMS or slot in missing:
            continue
        if slot in fix.get("forms", {}):
            forms.append((slot, fix["forms"][slot]))
        else:
            forms += [(slot, text) for text in variants(value)]

    entry = {
        "norm": fold(lemma[0]),
        "accented": lemma[0],
        "pos": pos,
        "aspect": ASPECT.get(row.get("aspect") or ""),
        "partners": [p.strip() for p in (row.get("partner") or "").split(";") if p.strip()]
        if pos == "glagol"
        else [],
        "gender": "množina" if row.get("pl_only") == "1" else GENDER.get(row.get("gender") or ""),
        "translation_en": row.get("translations_en") or None,
        "missing_forms": missing,
    }
    return entry, forms


def download() -> None:
    DOWNLOADED.mkdir(exist_ok=True)
    for name, expected in FILES.items():
        path = DOWNLOADED / name
        if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == expected:
            continue
        content = subprocess.check_output(["curl", "-fsSL", "--max-time", "60", f"{BASE_URL}/{name}"])
        if hashlib.sha256(content).hexdigest() != expected:
            raise SystemExit(f"{name} se razlikuje od očekivane verzije.")
        path.write_bytes(content)


def load() -> tuple[dict[int, dict], list[tuple[int, str, str, str]]]:
    corrections = json.loads((HERE / "ispravke.json").read_text(encoding="utf-8"))
    entries, forms = {}, []
    for name, pos in POS.items():
        for row in read_rows(DOWNLOADED / name):
            if parsed := parse_row(row, pos, corrections):
                entry, entry_forms = parsed
                entry["id"] = len(entries) + 1
                entries[entry["id"]] = entry
                forms += [(entry["id"], slot, text, fold(text)) for slot, text in entry_forms]
    return entries, forms


def short(lemma: str, norm: str) -> str:
    shared = len(os.path.commonprefix([lemma, norm]))
    return f"{shared},{lemma[shared:]}"


def main() -> None:
    download()
    entries, forms = load()
    verbs = {}
    for row in entries.values():
        if row["pos"] == "glagol":
            verbs.setdefault(row["norm"], row["accented"])

    options, lemmas = defaultdict(dict), defaultdict(dict)
    slots = defaultdict(lambda: defaultdict(list))
    for entry_id, slot, text, norm in forms:
        options[norm][text.lower()] = True
        lemmas[norm][entries[entry_id]["norm"]] = True
        if slot == "lemma" or slot in SLOTS.get(entries[entry_id]["pos"], ()):
            slots[entry_id][slot].append(text)

    shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir(parents=True)
    index, digest = {}, hashlib.sha256()

    def write(name: str, extension: str, rows: list[tuple[str, str]], size: int) -> None:
        starts = []
        start = 0
        while start < len(rows):
            end = min(start + size, len(rows))
            # Ista reč (з*а*мок i зам*о*к) ne sme da se podeli u dva fajla.
            while end < len(rows) and rows[end][0] == rows[end - 1][0]:
                end += 1
            body = "\n".join(line for _, line in rows[start:end])
            digest.update(body.encode())
            (OUT / f"{name}{len(starts)}.{extension}").write_text(body, encoding="utf-8")
            starts.append(rows[start][0])
            start = end
        index[name] = starts

    write(
        "oblici",
        "txt",
        [
            (norm, "|".join([",".join(options[norm]), *(short(lemma, norm) for lemma in lemmas[norm])]))
            for norm in sorted(options)
        ],
        FORMS_PER_FILE,
    )
    rows = []
    for row in sorted(entries.values(), key=lambda r: (r["norm"], r["id"])):
        partners = row["partners"]
        own = slots[row["id"]]
        rows.append(
            (
                row["norm"],
                json.dumps(
                    [
                        row["norm"],
                        row["accented"],
                        row["pos"],
                        row["aspect"],
                        verbs.get(fold(partners[0])) if partners else None,
                        row["gender"],
                        row["translation_en"],
                        row["missing_forms"],
                        own,
                    ],
                    ensure_ascii=False,
                    separators=(",", ":"),
                ),
            )
        )
    write("reci", "txt", rows, ENTRIES_PER_FILE)
    index["verzija"] = digest.hexdigest()[:12]
    (OUT / "indeks.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT / "LICENCA.txt").write_text(LICENSE, encoding="utf-8")
    files = list(OUT.iterdir())
    print(len(files), "fajlova,", round(sum(f.stat().st_size for f in files) / 1e6, 1), "MB", index["verzija"])


main()
