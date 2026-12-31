# Ruski

Lična aplikacija za učenje ruskog: glasovni razgovor sa tutorom i rečnik sa proverom akcenta i konjugacije. Cela radi u telefonu, bez servera i bez prijave.

Adresa: https://denibk.github.io/ruski/

## Telefon

1. Otvori adresu (na iPhone-u u Safariju).
2. Klikni **Podeli**, pa **Dodaj na početni ekran**.
3. Otvori aplikaciju preko nove ikonice. Tek tamo u podešavanjima upiši Gemini ključ, jer ikonica i browser ne dele podatke.

Ključ, reči i razgovori stoje samo u tom telefonu. U podešavanjima povremeno sačuvaj rezervnu kopiju. Ključ nije u njoj.

## Razvoj

Treba ti Node 24.

```bash
make setup
make dev
make test
```

Svaki `git push` na granu `main` pokreće testove i objavljuje novu verziju.

Razgovor može da se proba i bez ključa, na lažnom serveru. Uputstvo je na vrhu fajla `alati/lazni_gemini.py`.

Kako radi: [docs/kako-radi.md](docs/kako-radi.md)

## Izvor za akcenat

Podaci su iz projekta [OpenRussian](https://en.openrussian.org), u verziji sa [GitHuba](https://github.com/Badestrand/russian-dictionary), pod licencom [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Pod istom licencom su i izvedeni fajlovi u `frontend/public/izvor`. Naše ispravke su u `alati/ispravke.json`.
