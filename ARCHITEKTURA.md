# Architektura Klocków

Stan na 3 grudnia 2026, wersja 0.1 (szkielet): okno w wyglądzie „Hala”, widok 3D, katalog (połączenia, kadłub, koło),
składanie kadłubów i kół na osiach, parametry, cofanie, zapis i otwieranie `.klocki`, ikony. Bez druku i eksportu (krok 3
briefu), bez kolizji i mechaniki.

## Z czego się składa

Electron i JavaScript w modułach, bez kroku budowania. Ta sama zawartość `renderer/` działa w przeglądarce.

| Plik | Co robi |
|---|---|
| `main.js` | okno, menu na Macu, pliki `.klocki` i okienka systemowe, ustawienia na dysku, aktualizacje |
| `preload.js` | most `window.api`; `renderer/web-api.js` to jego odpowiednik w przeglądarce (pliki w pamięci) |
| `renderer/app.js` | łączy całość: półka, część „w ręce”, zaznaczenie, panel parametrów, pliki, cofanie, sesja, motyw, język, ustawienia, skróty, `window.klockiTest` |
| `renderer/katalog.js` | wczytanie katalogu, kalkulator wyrażeń, bryła i zaczepy części z przepisu |
| `renderer/model.js` | model: elementy, położenia z zaczepów (`uklad`), wolne miejsca, dodawanie (kołki, para kół na osi), usuwanie, format pliku |
| `renderer/macierze.js` | macierze 4 × 4 (kolumnami, jak three.js), obroty, kierowanie wektora |
| `renderer/viewer.js` | scena three.js, stół warsztatowy, siatki elementów, znaki otworów, kropki wolnych miejsc, kamera i nawigacja |
| `renderer/ui.js` | reakcje przycisków, podpowiedzi, zakładki, menu, komunikat |
| `renderer/i18n.js`, `lang/en.js` | `_t`, `_ile` (liczebniki) i angielski słownik |
| `renderer/katalog/` | `polaczenia.json` (system Technic), `czesci/<id>.json` (przepisy), `czesci/spis.json` (kolejność na półce) |
| `scripts/` | `sprawdzian-katalog.mjs`, `tlumaczenia.mjs`, `serve.mjs` (przeglądarka, port 8774), `ikony.js` |
| `projekt/` | makiety „Hala” i logo (źródło ikon: `projekt/logo/klocki.svg`) |

Katalog leży w `renderer/katalog/` (a nie w `katalog/`, jak mówi brief), bo okno widzi tylko folder `renderer/`.

## Jednostki i osie

Model liczy w jednostkach LDraw: 1 = 0,4 mm, moduł Technic M = 20, luz LUZ = 2 (0,8 mm), MM = 2,5 (jednostek na milimetr).
Osie w programie: Z w górę (jak w widoku i w reszcie rodziny). LDraw ma Y w dół — przeliczenie zrobimy przy imporcie
części LDraw (wtedy sprawdzić też skrętność układu). Widok przelicza jednostki na milimetry skalą grupy (×0,4).

Część ma początek układu w środku podstawy (kadłub) albo w środku piasty (koło). Komórki rastra mają środki w
(i + 0,5)·M od brzegu; zaczepy gniazd leżą na płaszczyznach rastra (wielokrotności M), a powierzchnia bryły jest 0,4 mm
(LUZ/2) w środku — dzięki temu dwie części przypięte zaczepami stoją z luzem 0,8 mm i nie wypadają z rastra.

## Katalog i przepis części

`polaczenia.json`: rodzaje zaczepów (`okragly`, `krzyzowy`, `os`, `kolek`), łączniki (kołki, osie i ich standardowe długości)
i **pary**: co w co wchodzi, jak się ustawia (`wspolosiowo` — kierunki zgodne, `naprzeciw` — przeciwne) i jaką swobodę
ruchu daje (sztywno / obrót / obrót z tarciem). Swoboda jest zapisana, ale jeszcze nieużywana (mechanika, krok 6).

Część (`czesci/<id>.json`): `parametry` (typy `lista`, `moduly`, `mm` z `min`, `max`, `krok`), `zmienne` (wyrażenia),
`bryla` (prostopadłościan, walec, profil wyciągnięty wzdłuż osi, `powtorz` wokół osi; każdy z `gdy` i `rola`: korpus, opona,
felga, otwor), `zaczepy` (grupa, typ, rola `gniazdo` albo `podstawa`, zakresy `i`/`j`, położenie `p` jako wyrażenia i kierunek `n` jako
stałe liczby wzdłuż jednej osi, `przelotowy` z `dlugosc`), `mocowanie` (zaczepy, którymi część przypina się do rodzica; pierwszy wyznacza
położenie) i `ikona` (lista kształtów SVG). Nazwa zaczepu: grupa i numery, np. `gora:3:2`, `bok:5`, `piasta`.

Wyrażenia liczy własny kalkulator: liczby, napisy w apostrofach, nazwy z kontekstu, + − * / %, porównania, && ||, ?:,
funkcje min max floor ceil round abs sqrt sin cos (stopnie), `pi`. Nieznana nazwa albo znak to błąd — przepis nie może
niczego uruchomić. Otworów przepis nie modeluje: program rysuje ich znaki w miejscach zaczepów (prawdziwe otwory wytnie
bryła do druku, z Manifold — krok 3).

## Model i plik `.klocki`

```
{ format: 'klocki', wersja: 1, polaczenia: [],
  elementy: [{ id, typ, parametry, rodzic, zaczep, zaczepRodzica, obrot, lustro, kat, para?, nalezy? }] }
```

- Położenie elementu: `rodzic.m · przesuń(zaczep rodzica) · obrót wokół jego kierunku o (obrot·90° + kat) · obrót kierujący
  własny zaczep (zgodnie albo przeciwnie, według pary) · przesuń(−własny zaczep)`. Pierwszy element (bez rodzica) stoi w
  początku układu; widok stawia cały model najniższym punktem na stole.
- Kołki (`kolek-tarcie`) i osie (`os`) są elementami. Kołek wisi na otworze rodzica i `nalezy` do części, którą trzyma
  (znika razem z nią). Para kół: oś w otworze przelotowym kadłuba, dwa koła na jej zaczepach `poz:k` (co pół modułu);
  długość osi to najmniejsza standardowa ≥ szerokość kadłuba + 2 × szerokość koła. `para` łączy dwa koła: parametry
  zmieniają się razem. Usunięcie zabiera też to, co siedzi na elemencie, jego kołki i oś bez kół.
- Ostrzeżenia (`uklad()`): zaczep rodzica zniknął po zmianie wymiarów (element zostaje tam, gdzie liczy go wzór),
  zgubiony rodzic, para, której nie ma w `polaczenia.json`, drugi kołek poza otworem. Kolizji jeszcze nie sprawdzamy.
- `polaczenia` (pętle, np. drążek kierowniczy) — na razie puste.
- Sesja: model, plik i stan zapisu w `localStorage` (`klocki.sesja`); po starcie wraca ostatnia praca. Plik z sesji wolno
  dalej zapisywać tylko, gdy jest na liście ostatnich (`allow-recent` w `main.js`).
- Cofanie: migawki modelu (do 200); przeciągnięcie suwaka to jeden krok.
- Przepis ma granice, żeby nie zawiesić programu: `powtorz` do 256 razy (razem do 1024 brył), do 200 zaczepów w grupie
  na oś zakresu, walec 8–128 segmentów. Nazwy w wyrażeniach tylko własne (bez prototypu obiektu).

## Okno

Wygląd według `projekt/makiety/` („Hala”): widok na całe okno, pływające panele. Półka po lewej (ikony z katalogu,
nazwa w podpowiedzi), panel zaznaczonej części po prawej (parametry jako pasek segmentów albo zakładki, Usuń),
licznik elementów i łączników w prawym dolnym rogu. Pastylki „Buduj / Do druku” i „Losuj” jeszcze nie ma (kroki 3 i 8).
Część „w ręce”: przycisk półki pomarańczowy, dymek obok, na modelu pomarańczowe kropki wolnych miejsc; klik w kropkę
przypina, klik obok albo Esc odkłada. Kropki zasłonięte bryłą nie reagują, a otwory przykryte podstawą innej części nie są wolne. Fonty Geist i Geist Mono są w `renderer/vendor/geist/` (wersje zmienne, 100–900).

| Ruch | Działanie |
|---|---|
| kliknięcie | wybór elementu, przypięcie części z ręki |
| lewy albo środkowy przycisk (przeciąganie) | obrót |
| ⇧ + przeciąganie albo prawy przycisk | przesuwanie |
| kółko | przybliżanie do kursora |
| gładzik: dwa palce / z ⇧ / szczypanie | obrót / przesuwanie / przybliżanie |
| Z | pokaż wszystko |

Wartości z Modo przez Majstra: obrót 0,006 rad na piksel (gładzik ×0,6), przybliżanie 0,0018 na jednostkę kółka, 0,0072 przy szczypaniu.

## Ikona

Źródło: `projekt/logo/klocki.svg` (litera K z trzech belek, wybór Michała z 2 grudnia 2026). `scripts/ikony.js` robi
`build/icon-win.png` (tło 0–1023) i `build/icon.png` (tło 100–923) i mierzy zasięg tła. Znak w programie (łącznik):
`projekt/logo/klocki-znak*.svg`; odrzucone warianty w `projekt/logo/warianty/`.

## Aktualizacje

Kod z Kajetu przez Majstra: najnowsze wydanie `michallenczewski/klocki`, plik `Klocki-<wersja>-win-x64.exe` albo
`Klocki-<wersja>-mac-<arm64|x64>.dmg`, sprawdzenie rozmiaru i sumy. Wydań jeszcze nie ma.

## Skąd są gotowe części

| Część | Źródło | Licencja |
|---|---|---|
| `renderer/vendor/geist/` | Geist i Geist Mono v1.9.2 (`Geist-Variable.woff2`, `GeistMono-Variable.woff2` z `packages/next/dist/fonts/`), repozytorium vercel/geist-font, commit ef2597c, pobrane 3 grudnia 2026 | SIL OFL 1.1 (`OFL.txt`) |
| `renderer/vendor/three.*` | three.js r187, skopiowane z Modo | MIT (`three.LICENSE`) |
| `main.js`, `preload.js`, `web-api.js`, `ui.js`, `i18n.js`, nawigacja w `viewer.js`, `scripts/serve.mjs`, `tlumaczenia.mjs`, `ikony.js`, `build/adhoc.js` | Majster (który wziął szkielet z Kajetu) | MIT |
| reakcje przycisków, podpowiedzi, zakładki, menu ustawień | `rodzina/` (wzorzec i wytyczne) | Michał |
| wygląd | `projekt/makiety/` | MIT |
