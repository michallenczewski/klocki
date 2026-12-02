# Architektura Klocków

Stan na 3 grudnia 2026, wersja 0.1 (niewydana): budowanie z części drukowanych i LEGO, prawdziwe bryły z otworami Technic,
mechanizmy z trybem „Pokręć”, widok „Do druku” z eksportem 3MF/STL, ostrzeżenia o kolizjach, „Losuj”, gotowe modele
i zamawianie części oraz modeli słowami przez Claude API. Bez fizyki, bez silników i sterowania (brief: „później”).

## Z czego się składa

Electron i JavaScript w modułach, bez kroku budowania. Ta sama zawartość `renderer/` działa w przeglądarce.

| Plik | Co robi |
|---|---|
| `main.js` | okno, menu na Macu, pliki `.klocki`, eksport, ustawienia na dysku, klucz i zapytania Claude, własne części, aktualizacje |
| `preload.js` | most `window.api`; `renderer/web-api.js` to jego odpowiednik w przeglądarce (pliki w pamięci, udawany Claude do testów) |
| `renderer/app.js` | łączy całość: półka, część „w ręce”, zaznaczenie i czynności, tryby, pliki, cofanie, sesja, okienka, `window.klockiTest` |
| `renderer/katalog.js` | wczytanie katalogu, kalkulator wyrażeń, bryła i zaczepy z przepisu, pudełka, sprawdzian przepisu |
| `renderer/model.js` | model: elementy, położenia z zaczepów, styki, wolne miejsca, osie, kołki, obrót, lustro, przenoszenie, uwagi (kolizje), plik |
| `renderer/mechanika.js` | wirniki, zazębienia zębatek, przełożenia, ustawianie zębów, blokada, kręcenie |
| `renderer/bryly.js` | prawdziwe bryły (Manifold): łączenie brył, wycinanie otworów Technic, drukowane łączniki, próbka Technic |
| `renderer/bryly-watek.js`, `bryly-klient.js` | wątek liczący bryły i jego pamięć wyników po stronie okna |
| `renderer/druk.js`, `druk-okno.js` | pozycja do druku, układanie na płytach, 3MF i STL; tryb „Do druku” w oknie |
| `renderer/losuj.js`, `budowa.js` | losowy pojazd; budowa modelu z planu kroków (dla Claude'a) |
| `renderer/claude.js` | opisy formatów dla Claude'a, rozmowa z poprawkami, przyjmowanie części i modeli |
| `renderer/viewer.js` | scena three.js: stół, elementy, kropki wolnych miejsc, płyta drukarki, kamera, chwytanie wirników |
| `renderer/ui.js`, `i18n.js`, `lang/en.js` | reakcje przycisków, podpowiedzi, zakładki, menu; `_t`, `_ile` i angielski słownik |
| `renderer/macierze.js` | macierze 4 × 4 (kolumnami, jak three.js) |
| `renderer/katalog/` | `polaczenia.json`, `czesci/<id>.json` + `spis.json` (kolejność na półce), `modele/<id>.klocki` + `spis.json` |
| `scripts/` | sprawdziany (`sprawdzian-katalog.mjs`, `sprawdzian-program.mjs`), `gotowe-modele.mjs`, `tlumaczenia.mjs`, `serve.mjs`, `ikony.js` |
| `projekt/` | makiety „Hala” i logo (źródło ikon: `projekt/logo/klocki.svg`) |

Katalog leży w `renderer/katalog/` (a nie w `katalog/`, jak mówił pierwszy brief), bo okno widzi tylko folder `renderer/`.

## Jednostki i osie

Model liczy w jednostkach LDraw: 1 = 0,4 mm, moduł Technic M = 20, luz LUZ = 2 (0,8 mm), MM = 2,5 (jednostek na milimetr).
Osie w programie: Z w górę. LDraw ma Y w dół — przeliczenie zrobimy przy imporcie części LDraw (sprawdzić też skrętność).
Widok przelicza jednostki na milimetry skalą grupy (×0,4); druk i eksport są w milimetrach.

Zaczepy leżą na płaszczyznach rastra (wielokrotności M albo pół modułu), a powierzchnia bryły jest 0,4 mm (LUZ/2) w głąb —
dzięki temu dwie części przypięte zaczepami stoją z luzem 0,8 mm i nie wypadają z rastra.

## Katalog i przepis części

`polaczenia.json`: rodzaje zaczepów (`okragly`, `krzyzowy`, `os`, `kolek`), łączniki i **pary**: co w co wchodzi, jak się
ustawia (`wspolosiowo` — kierunki zgodne, `naprzeciw` — styk do styku) i jaką swobodę ruchu daje (`sztywno`, `obrot`).

Część (`czesci/<id>.json`): `parametry` (typy `lista`, `moduly`, `mm`, `liczba`; `min`, `max`, `krok` albo lista `wartosci`),
`zmienne` (wyrażenia), `bryla` (prostopadłościan, walec ze stożkiem `r2`, kula, profil wyciągnięty wzdłuż osi, `powtorz`
wokół osi; każda z `gdy` i `rola`), `zaczepy` (grupa, typ, rola `gniazdo` albo `podstawa`, zakresy `i`/`j`, `pomin`, `p`
jako wyrażenia, `n` jako kierunek wzdłuż osi, `przelotowy` z `dlugosc`), `mocowanie`, `druk.gora` (kierunek do góry na
stole), `ikona` (lista kształtów SVG). Pola dodatkowe: `pochodzenie` (`wbudowana`, `lego`, `claude`), `rola` (odcień:
`korpus`, `nadbudowa`, `dodatek`, `lego`), `kolek` (`kolek-bez-tarcia` = część obrotowa), `naOsi` (ile modułów osi zajmuje
część nasadzana na oś), `mozeSam` (może zaczynać model), `kolkiWszedzie` (belka: kołek w każdy trafiony otwór), `zebatka`
(liczba zębów). Bryła z rolą `otwor` jest wycinana. Nazwa zaczepu: grupa i numery, np. `gora:3:2`, `bok:5`, `piasta`.

Wyrażenia liczy własny kalkulator (bez `eval`): liczby, napisy w apostrofach, nazwy z kontekstu (tylko własne, bez
prototypu), + − * / %, porównania, && ||, ?:, funkcje min max floor ceil round abs sqrt sin cos, `pi`. Granice: `powtorz`
do 256 razy, razem najwyżej 1024 bryły, do 200 zaczepów na oś zakresu, walec 8–128 segmentów; dodawać i odejmować
można tylko liczby. Krok parametru liczy się od `min`.

**Sprawdzian przepisu** (`sprawdzPrzepis`): przepis z zewnątrz (Claude, plik własnej części) jest obcymi danymi. Program
bierze z niego tylko znane pola o znanych kształtach, liczy go przy wartościach domyślnych, skrajnych, każdej opcji list
i każdej wartości każdego suwaka
(bryła niepusta, wymiary dodatnie, zaczepy w rastrze, mocowanie istnieje, rozmiar do 250 mm) i oddaje oczyszczoną kopię
albo listę błędów zwykłymi słowami. Wbudowane części też go przechodzą (sprawdzian).

Części na start: kadłub, koło, kabina, wieżyczka, skrzydła, antena, śmigło, chwytak, płetwa, korba (drukowane) oraz belka
i zębatka (LEGO z pudła). Oś i kołki opisuje program (`LACZNIKI` w `model.js`), nie przepis; ich nazw część z katalogu
mieć nie może. Przepis, którego przy jakichś wymiarach nie da się policzyć, nie wykłada modelu: część dostaje ostrzeżenie.

## Model i plik `.klocki`

```
{ format: 'klocki', wersja: 1, polaczenia: [], czesci?: [przepisy użytych części od Claude'a],
  elementy: [{ id, typ, parametry, rodzic, zaczep, zaczepRodzica, obrot, lustro, kat, strona?, para?, nalezy?, auto? }] }
```

- **Położenie** elementu wynika zawsze z rodzica: `rodzic.m · przesuń(styk rodzica) · obrót wokół jego kierunku o
  (obrot·90° + kat) · obrót kierujący własny zaczep · przesuń(−własny zaczep)`. Pierwszy element stoi w początku układu;
  widok stawia model najniższym punktem na stole.
- **Styk**: zwykły zaczep ma jeden; otwór przelotowy ma dwa — na swoich końcach (`strona` 1 albo −1). Część na kołkach
  przypina się stykiem do styku (`naprzeciw`), oś wchodzi w cały otwór (`wspolosiowo`), część nasadza się na miejsce osi.
- **Osie** (`os`) są samodzielnymi elementami o standardowych długościach LEGO. Miejsca na osi to `poz:k`, gdzie k to
  odległość od środka osi w połówkach modułu (zmiana długości osi nie przesuwa części). Wolne miejsca (`wolneNaOsi`):
  boki części na granicach modułów licząc od boku rodzica, bez nachodzenia na inne części i na otwór, w którym oś siedzi.
  `lustro` przy części na osi znaczy „nasadzona drugą stroną” (lewe koło felgą na zewnątrz).
- **Koła**: klik w otwór boku daje parę kół na osi dobranej na wymiar (`auto`: znika, gdy usunie się albo przeniesie
  z niej wszystko);
  klik w miejsce na istniejącej osi — jedno koło. `para` łączy dwie części: parametry zmieniają się razem.
- **Kołki** wiszą na styku rodzica i należą (`nalezy`) do części, którą trzymają; powstają od nowa przy przypięciu,
  obrocie, przeniesieniu i zmianie wymiarów (pierwszy otwór mocowania i najdalszy trafiony; nie w otwór z osią ani cudzym
  kołkiem). Lustro działa tylko dla części, które po drugiej stronie stają jak w lustrze (mocowanie na środku).
- **Wolne miejsca** (`miejsca`): gniazda niezajęte i niezasłonięte bryłą innej części (pudełka prostych brył).
- **Uwagi** (`uwagi`): kolizje z pudełek prostych brył (walec wzdłuż osi świata liczony jako koło; rodzic z dzieckiem
  i zębatki między sobą nie są kolizją) oraz część za duża na stół. **Ostrzeżenia** (`uklad`): zgubione miejsce, oś za
  krótka, kołek poza otworem. Program tylko ostrzega: element świeci na czerwono, wyjaśnienie jest w panelu.
- Sesja: model, plik i stan zapisu w `localStorage` (`klocki.sesja`), zapisywane przy każdej zmianie. Po starcie wraca
  ostatnia praca, a plik z dwukliku otwiera się dopiero potem, przez pytanie o zapis.
- Cofanie: migawki modelu (do 200); przeciągnięcie suwaka to jeden krok. Kręcenie mechanizmem nie jest krokiem cofania.

## Bryły

Okno pokazuje najpierw szybki podgląd z prostych kształtów three.js, a wątek (`bryly-watek.js`) liczy Manifoldem prawdziwą
bryłę: łączy bryły każdej roli, wycina bryły `otwor` i otwory Technic w zaczepach (okrągły z kołnierzem, krzyżowy; otwór
leżący poziomo przy druku ma kształt kropli). Ścianki wycięć wracają osobno (ciemne w widoku). Ten sam wynik (`calosc`)
idzie do druku. Wymiary otworów (`DOPASOWANIE`) ustawia się w ustawieniach po wydrukowaniu **próbki Technic** (listewka
z siedmioma otworami 4,80–5,10 mm pionowo i poziomo oraz czterema krzyżami, liczone od ściętego rogu).
Wątek dostaje w nagłówku osobny CSP (`'wasm-unsafe-eval' 'unsafe-eval'` — klej Manifolda buduje funkcje dynamicznie);
okno ma CSP bez tych zgód.

## Mechanika

Wirnik to oś z tym, co siedzi na niej sztywno, albo część na kołku bez tarcia. Zębatki na równoległych osiach zazębiają
się, gdy rozstaw osi = (z₁ + z₂)/2 mm (moduł 1). `przelicz()` po każdej zmianie modelu buduje wirniki i zazębienia, liczy
przełożenia przejściem po grafie i ustawia kąty osi tak, żeby ząb trafiał w lukę. Dwie różne drogi o innym przełożeniu
albo fazie między tymi samymi osiami to **blokada**; za mały rozstaw to „wchodzą w siebie”. `krec(wirnik, kąt)` obraca
całą grupę proporcjonalnie. Część luźna na osi (okrągły otwór, np. belka) nie kręci się z osią. Pętli z drążków
(`polaczenia`) jeszcze nie ma.

## Okno

Wygląd „Hala” (`projekt/makiety/`): widok na całe okno, pływające panele, jeden akcent `#FF6B1A`, Geist i Geist Mono
(`renderer/vendor/geist/`). Pastylka na dole: **Buduj / Pokręć / Do druku** (klawisze 1, 2, 3) i główne działanie trybu
(Losuj / Kręć–Stop / Zapisz 3MF).

- **Buduj**: półka po lewej (drukowane, za kreską LEGO z pudła, na końcu „Zamów u Claude'a”), panel zaznaczonej części po
  prawej (parametry jako pasek segmentów albo zakładki; czynności Obróć o 90° R, Lustro M, Powiel D, Przenieś G, Usuń).
  Część „w ręce”: pomarańczowe kropki wolnych miejsc; klik przypina, klik obok albo Esc odkłada. Kropki zasłonięte bryłą
  nie reagują.
- **Pokręć**: chwycony wirnik obraca się za kursorem (kąt wokół osi widzianej na ekranie), grupa świeci na pomarańczowo,
  panel mówi, co kręci się szybciej, wolniej i w którą stronę; Kręć / Stop (spacja) kręci samo.
- **Do druku**: płyta 256 × 256 mm z częściami w pozycji do druku, podglądy płyt, szacunek materiału (dwie ścianki + 15%
  wypełnienia, PLA), łączniki Kupię / Drukuj, części z pudła, STL osobno, lista do kupienia, 3MF (jedna płyta — jeden plik).

| Ruch | Działanie |
|---|---|
| kliknięcie | wybór elementu, przypięcie części z ręki |
| lewy albo środkowy przycisk (przeciąganie) | obrót widoku; w „Pokręć” na wirniku — kręcenie |
| ⇧ + przeciąganie albo prawy przycisk | przesuwanie |
| kółko | przybliżanie do kursora |
| gładzik: dwa palce / z ⇧ / szczypanie | obrót / przesuwanie / przybliżanie |
| Z | pokaż wszystko |

Wartości nawigacji z Modo przez Majstra: obrót 0,006 rad na piksel (gładzik ×0,6), przybliżanie 0,0018 / 0,0072.

## Claude

Klucz API wpisuje użytkownik w okienku; trafia prosto do procesu głównego, leży zaszyfrowany przez system (`safeStorage`,
plik `klucz-claude.bin` w danych programu) i nigdy nie wraca do okna. Zapytania wysyła `main.js` biblioteką
`@anthropic-ai/sdk`: model `claude-opus-5-5`, wysiłek `high`, opis formatu jako stały `system` z pamięcią podręczną,
`fallbacks: "default"` (beta `server-side-fallback-2026-07-01`) na wypadek odmowy zabezpieczeń.

Claude oddaje wyłącznie dane w bloku JSON: **przepis części** albo **plan budowy** (`budowa.js`: kroki „ta część, na tej
części, w tym miejscu”). Program sprawdza je (sprawdzian przepisu, prawdziwa bryła w jednym kawałku; plan — te same
miejsca i kolizje co w oknie) i odsyła błędy zwykłymi słowami do poprawki, najwyżej trzy próby. Część trafia na półkę
dopiero po decyzji człowieka; leży w `czesci/<id>.json` w danych programu i przy starcie przechodzi sprawdzian od nowa.
Plik modelu niesie przepisy użytych części od Claude'a (`czesci`), więc otwiera się na każdym komputerze; przepisy z pliku
przechodzą sprawdzian i trafiają na półkę. Gdy mimo to jakiejś części nie da się wczytać, model otwiera się bez niej jako
niezapisany i odpięty od pliku. „Losuj” też odpina otwarty plik (po pytaniu o zapis).
Prawdziwego zapytania jeszcze nikt nie wysłał — rozmowę sprawdzają sprawdziany na udawanych odpowiedziach.

## Ikona, aktualizacje

Źródło ikony: `projekt/logo/klocki.svg`; `scripts/ikony.js` robi `build/icon-win.png` (tło 0–1023) i `build/icon.png` (tło
100–923) i mierzy zasięg tła. Aktualizacje (kod z Kajetu przez Majstra): najnowsze wydanie `michallenczewski/klocki`,
pliki `Klocki-<wersja>-win-x64.exe` i `Klocki-<wersja>-mac-<arm64|x64>.dmg`. Wydań jeszcze nie ma.

## Skąd są gotowe części

| Część | Źródło | Licencja |
|---|---|---|
| `renderer/vendor/three.*` | three.js r187, skopiowane z Modo | MIT (`three.LICENSE`) |
| `renderer/vendor/manifold/` | Manifold, commit 8c41f36 z 21.11.2026 (`manifold.js`, `manifold.wasm`), skopiowane z Modo — tam opis pochodzenia | Apache 2.0 (`LICENSE`) |
| `renderer/vendor/fflate/` | fflate (ZIP do 3MF), skompilowany w Modo, z atrapą wątków `node-worker.js` | MIT (`LICENSE`) |
| `renderer/vendor/geist/` | Geist i Geist Mono v1.9.2 (`Geist-Variable.woff2`, `GeistMono-Variable.woff2` z `packages/next/dist/fonts/`), repozytorium vercel/geist-font, commit ef2597c, pobrane 3 grudnia 2026 | SIL OFL 1.1 (`OFL.txt`) |
| `@anthropic-ai/sdk` (zależność npm, tylko proces główny) | oficjalna biblioteka Anthropic, wersja z `package-lock.json` | Apache 2.0 |
| `main.js`, `preload.js`, `web-api.js`, `ui.js`, `i18n.js`, nawigacja w `viewer.js`, zapis 3MF i STL, `scripts/serve.mjs`, `tlumaczenia.mjs`, `ikony.js`, `build/adhoc.js` | Majster (który wziął szkielet z Kajetu) | MIT |
| reakcje przycisków, podpowiedzi, zakładki, menu ustawień | `rodzina/` (wzorzec i wytyczne) | Michał |
| wygląd | `projekt/makiety/` | MIT |
