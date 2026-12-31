# Kako radi

## Bez servera

Aplikacija je skup običnih fajlova koje GitHub Pages samo isporuči. Sve ostalo se dešava u telefonu:

- **Podaci** su u bazi koju ima svaki browser (IndexedDB). Čitaju se i pišu samo kroz `frontend/src/podaci/baza.ts`.
- **Ključ** je u istoj bazi. Ekrani dobijaju samo podatak da ključ postoji. Google ga dobija u zaglavlju zahteva, nikad u adresi.
- **Ekrani** ne znaju gde su podaci: zovu `api` iz `frontend/src/api/client.ts`. Zato je prelazak sa servera na telefon promenio taj sloj, a ne ekrane.

Stranica ima zabranu (Content-Security-Policy, u `vite.config.ts`) da priča sa bilo kim osim sebe i Gemini servisa. Sve stranice na istoj adresi `denibk.github.io` ipak dele bazu browsera, pa na taj nalog ne treba stavljati tuđ kod.

Rezervna kopija je jedan JSON fajl sa rečima, lekcijama i razgovorima, bez ključa. Vraćanje ili uspe celo ili ništa ne menja.

## Faza 1: rečnik

### Akcenat je podatak, a ne ukras

U bazi stoji `чит*а*ть`. Zvezdice se nigde ne prikazuju: komponenta `<Ruski />` ih pretvara u podebljan samoglasnik. Ona je jedino mesto koje to radi, pa pravilo o prikazu ne može da se razlikuje od ekrana do ekrana.

Kad kucaš u formi, tekst se rastavlja na dve stvari: čista slova i skup pozicija koje su naglašene. Kad dodaš slovo na početak, pozicije se pomere zajedno sa rečju (`retype` u `frontend/src/lib/accent.ts`).

### Validator ne zna za bazu

`frontend/src/domain/provera.ts` prima tekst i vraća spisak problema. Nema baze ni mreže, pa su testovi trenutni.

Svaki problem ima oznaku `can_confirm`. Neke stvari su prave greške (dva akcenta u jednoj reči), a neke su retki izuzeci koje smeš da potvrdiš, na primer `н*е* было`.

### Konjugacija se čita iz oblika

`detectConjugation` gleda nastavke za "ты" i "они":

| ты | они | rezultat |
|---|---|---|
| -ешь, -ёшь | -ут, -ют | I |
| -ишь | -ат, -ят | II |
| ne slažu se | | mešovita |

Zato je `смотр*е*ть` II iako se završava na -еть. Kad oblika nema dovoljno, funkcija vraća "ne znam" umesto da nagađa.

### Izvor je svedok, a ne sudija

OpenRussian podaci se ne mešaju sa tvojim rečnikom. Aplikacija poredi tvoj zapis sa njima i prikaže obe varijante ako se razlikuju. Ne ispravlja te sama, jer i izvor greši: za `побед*и*ть` navodi oblik za "я" koji ne postoji. Takve greške ispravljamo u `alati/ispravke.json`.

Izvor ima 561.000 oblika, previše da se preuzme odjednom. `alati/napravi_izvor.py` ih zato poređa po azbuci i podeli u 840 malih fajlova. `indeks.json` pamti kojom rečju svaki počinje, pa telefon za jednu reč preuzme samo jedan komad od oko 5 KB i zapamti ga.

### Reči same ulaze u rečnik

Kad završiš lekciju, priču ili razgovor, reči iz njih same uđu u rečnik (`skupljac.ts`). Ulazi osnovna reč (`читаешь` postaje `чит*а*ть`), sa oblicima i engleskim prevodom iz izvora. Reči sa spiska u lekciji imaju srpski prevod.

- Preskaču se zamenice, predlozi i slične sitne reči, lična imena, i oblici za koje se ne zna koja su reč. Pravila su u `src/domain/pominjanje.ts`.
- Reč koju već imaš se ne menja, a reč koju obrišeš se ne vraća.
- Šta treba pokupiti prvo se zapiše. Bez interneta čeka sledeće pokretanje.
- Kad reči nešto fali, na primer rod, ulazi kao predlog. Tutor koristi samo potvrđene, i to prvo one koje si sam upisao.

### Pretraga

Poredi se pojednostavljen tekst: ruski malim slovima i sa ё kao е, srpski bez kvačica. Tako "еще" nalazi `ещ*ё*`, "sta" nalazi "šta", a "смотришь" nalazi `смотр*е*ть`.

## Razgovor

### Put zvuka

Telefon se povezuje pravo na Gemini:

1. Klikneš "Počni razgovor". Aplikacija sastavi uputstvo za tutora i ključem od Gemini servisa traži token koji važi za jednu sesiju.
2. Tim tokenom otvara WebSocket vezu. Adresa veze ume da ostane u zapisima, pa u njoj sme da bude samo token, a ne ključ.
3. `frontend/public/mikrofon.js` spušta zvuk na 16 kHz i šalje komade od 100 ms.
4. Odgovor stiže kao zvuk od 24 kHz i komadi se nižu jedan za drugim. Kad Gemini javi `interrupted`, sve što čeka se baca.

### Zašto tutora prekidaš dugmetom

Telefon čuje tutora iz svog zvučnika. Gemini bi to shvatio kao tvoj govor, prekinuo sam sebe i ispisao reči koje nisi rekao. Zato dok tutor govori, i još trećinu sekunde posle, mikrofon šalje tišinu. Šalje je, umesto da stane, jer Gemini bez zvuka ne ume da odredi kraj replike.

Dugme "Prekini tutora" gasi zvuk, preskače ostatak tog odgovora i otvara mikrofon. Kad odgovor stigne do pola pa mreža stane, mikrofon se otvara posle četiri sekunde. Osetljivost na početak govora je smanjena (`token.ts`), da šum u sobi ne postane replika.

### Ko šta zna

`frontend/src/voice/conversation.ts` vodi razgovor: stanja, tajmer, limit, tišinu i ponovno povezivanje. Ne zna ni za React ni za Gemini, pa testovi rade bez browsera i mreže. Gemini protokol je samo u `gemini.ts` i `token.ts`. Za drugi model pišu se samo ta dva dela.

### Plan časa je običan kod

`makePlan` u `src/domain/plan.ts` bira situaciju koju si najmanje vežbao i reči iz tvog rečnika. Model dobija gotov plan i odlučuje samo kako da ga uklopi u razgovor. Situacija se računa kao vežbana posle tri minuta razgovora.

### Šta se dešava kad veza pukne

Gemini povremeno šalje oznaku sesije. Posle prekida se šalje ta oznaka i model se seća svega. Ako oznaka ne važi, novo uputstvo sadrži poslednjih 12 replika. Plan je deo uputstva, pa se nikad ne gubi.

Replike i tokeni imaju redni broj. Zato isti podatak sme da se sačuva dva puta, a u bazi ostaje jednom.

### Trošak

Pri svakoj replici model ponovo čita ceo razgovor koji pamti, i to se naplaćuje. Zato dug razgovor poskupljuje. Tri stvari to drže nisko:

- Kad pamćenje pređe 3.000 tokena, najstariji zvuk se zaboravlja (`src/model.json`).
- Umesto njega, posle svakih šest replika model dobija kratak zapisnik u tekstu (`notes` u `transcript.ts`). Tekst je mnogo kraći od zvuka i jeftiniji, pa tutor i dalje zna kako se zoveš.
- Tišina se ne naplaćuje, a tutor govori kratko.

Token zato zaključava model i podešavanja, ali ne i uputstvo. Google bi inače prekinuo vezu kad stigne zapisnik.

Trošak se računa iz tokena koje Gemini prijavi, puta cene iz `src/model.json`. Kurs evra je u istom fajlu i upisan je ručno.

## Izgled

Aplikacija liči na moskovski metro i pravi se samo za telefon. Svaka tema je linija sa brojem i bojom (`frontend/src/domain/linije.ts`), a svaka lekcija je stanica. Rusko ime stanice je polje `station` u `situacije.json`. Boja uvek kaže na kojoj si liniji, a sve ostalo je tamnoplavo ili belo. Nova tema traži novu klasu `.l5` u `styles.css`.

Traka iza sata u telefonu uzima boju table sa vrha ekrana (`useTraka` u `Zaglavlje.tsx`). Razgovor je uvek taman. Tema se bira u podešavanjima.

Korice priča su crteži u kodu, u `frontend/src/components/Korice.tsx`, bez slika sa strane. Nova priča mora da dobije svoj crtež, inače test pada.

## Lekcije i priče

Sadržaj je u `frontend/src/domain/lekcije.json` i `price.json`. Lekcija ima isti `id` kao situacija koju priprema, pa posle nje tutor igra baš tu ulogu i dobija reči iz lekcije. Prvi odgovor u zadatku je tačan, a ekran ih meša.

Priča ide tutoru cela, kao tekst u uputstvu, kad klikneš "Pričaj o priči sa tutorom".

Test poredi svaku rusku reč sa izvorom akcenata. Reč koje nema u izvoru mora ručno da se pregleda i upiše u spisak `REVIEWED` u `domain.test.ts`. Pogrešni odgovori u zadacima se ne proveravaju, jer su namerno pogrešni.

Šta je završeno čuva `napredak.ts`, a ulazi i u rezervnu kopiju.
