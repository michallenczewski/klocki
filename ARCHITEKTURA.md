# Architektura Klocków

Stan na 3 grudnia 2026, wersja 0.1 (niewydana): budowanie z części drukowanych i LEGO, prawdziwe bryły z otworami Technic,
mechanizmy z trybem „Pokręć”, widok „Do druku” z eksportem 3MF/STL, ostrzeżenia o kolizjach, „Losuj”, gotowe modele
i zamawianie części oraz modeli słowami przez Claude API. Silniki LEGO Power Functions M, L i XL (obroty 405, 390 i 220 na minutę) z pojemnikiem na baterie 88000, prosta fizyka jazdy po torze.

**Dwie bazy maszyn (3.12.2026):** „Na korbę” (bez silnika: korba, pokrętło, popchnięcie) i „Na baterię” (silnik i
pojemnik `bateria-aaa` na pokładzie). Silnik kręci tylko wtedy, gdy w modelu jest część z `zasila` w przepisie
(`Model.zasilany()`, `bezBaterii()`); bez niej silnik świeci na czerwono, Start jest wyszarzony, a w Jedź maszyna jest
zabawką. Maszyna z pliku w `renderer/maszyny/` deklaruje `zasilanie = 'bateria'` (mapa `ZASILANIE` w maszyny.js, pole
`zasilanie` w `katalog/modele/spis.json` i w `losowe.json`); reszta to baza „na korbę”. Pomocnik `naped` zostawia w
modelu tylko napęd ręczny (`opcje.dwaNapedy` — dawny zapis dwóch odmian, tylko dla sprawdzianów formatu); przełącznik
„Silnik” jest wyłączony, a stary plik z silnikiem w schowku i bez baterii otwiera się na korbę. Galeria ma zakładki baz
(`BAZY`, `baza` w ustawieniach okna), kostki losują z wybranej.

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

`polaczenia.json`: rodzaje zaczepów (`okragly`, `krzyzowy`, `os`, `kolek`, `prowadnica`, `suwak`), łączniki i **pary**: co
w co wchodzi, jak się ustawia (`wspolosiowo` — kierunki zgodne, `naprzeciw` — styk do styku) i jaką swobodę ruchu daje
(`sztywno`, `obrot`, `przesuw`). Oś w otworze okrągłym się obraca, w krzyżowym siedzi sztywno (czop korby, łącznik osi);
część z otworem krzyżowym kręci się z osią, z okrągłym — luźno; suwak jeździ w prowadnicy na długość jej skoku.

`czesci/spis.json`: **kategorie półki** (`id`, `nazwa`, `ikona`, `lego`, lista `czesci`). Kategoria z kilkoma częściami
wysuwa szufladę; części od Claude'a trafiają do kategorii „Moje części”.

Część (`czesci/<id>.json`): `parametry` (typy `lista`, `moduly`, `mm`, `liczba`; `min`, `max`, `krok` albo lista `wartosci`),
`zmienne` (wyrażenia), `bryla` (prostopadłościan, walec ze stożkiem `r2`, kula, profil wyciągnięty wzdłuż osi, `powtorz`
wokół osi, `szereg` — kopie przesuwane o `krok`; każda z `gdy` i `rola`), `zaczepy` (grupa, typ, rola `gniazdo` albo `podstawa`, zakresy `i`/`j`, `pomin`, `p`
jako wyrażenia, `n` jako kierunek wzdłuż osi, `przelotowy` z `dlugosc`), `mocowanie`, `druk.gora` (kierunek do góry na
stole), `ikona` (lista kształtów SVG). Pola dodatkowe: `pochodzenie` (`wbudowana`, `lego`, `claude`), `rola` (odcień:
`korpus`, `nadbudowa`, `dodatek`, `lego`), `kolek` (`kolek-bez-tarcia` = część obrotowa), `naOsi` (ile modułów osi zajmuje
część nasadzana na oś), `mozeSam` (może zaczynać model), `kolkiWszedzie` (belka: kołek w każdy trafiony otwór; przypięta
jednym otworem sama się obraca), `parami` (dodawana parą z osią, jak koła), `zebatka` (liczba zębów) z `zazebienie`
(`czolowa`, `stozkowa`, `podwojna`, `koronowa`, `slimak`) i `osZebow` (`z` dla zębatki leżącej płasko, np. obrotnicy),
`listwa` (`dlugosc`, `wysokosc` linii zębów). Bryła z rolą `otwor` jest wycinana. Nazwa zaczepu: grupa i numery, np. `gora:3:2`, `bok:5`, `piasta`.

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
{ format: 'klocki', wersja: 4, czesci?: [przepisy użytych części od Claude'a],
  polaczenia: [{ id, a, za, sa, b, zb, sb }],          // spięcia: otwór za (strona sa) części a z otworem zb części b
  elementy: [{ id, typ, parametry, rodzic, zaczep, zaczepRodzica, obrot, lustro, kat, strona?, para?, nalezy?, auto?,
               luz?, suw?, spina? }],
  naped?: { silnik: [id], reka: [id], schowek: [elementy], spiecia: [spięcia schowanych części] },
  pasy?: [{ id, rodzaj: 'lancuch'|'gumka'|'lina', a, b?, dl?, nawin? }] }
```
Wersja 2 dodała spięcia, `luz`, `suw`, `spina` i parametr osi `wysun`; wersja 3 — `naped`: maszyna ma dwie odmiany
napędu (silnik i ręka: korba, pokrętło albo korba przez przekładnię), w modelu jest jedna, druga leży w schowku
(`przelaczNaped`, przełącznik „Silnik” w oknie). Schowek jest sprawdzany przy wczytaniu tak samo jak model. Wersja 4 — `pasy`:
łańcuch i gumka opasują dwie części z polem `pas` w przepisie (promień biegu; zębatki czołowe mają go same: zęby × 1,25),
lina z hakiem nawija się na bęben wyciągarki (`dl` — długość, `nawin` — kąt nawinięcia bez zawijania). Pas sprawdza
`pasPasuje` (osie równoległe, części w jednej płaszczyźnie, nie za blisko); znika razem z opasaną częścią. Łańcuch,
gumka i lina są w katalogu „łącznikami” (`LACZNIKI` w `model.js`) — wybiera się je z półki i klika części. Pliki
w wersjach 1–3 otwierają się bez zmian.

- **Złącze** (`zlacze(e)`) to stałe, z których wynika położenie i swoboda elementu: `sztywno`, `obrot` (kąt `kat`) albo
  `przesuw` (`suw` wzdłuż osi złącza). Korzysta z nich też mechanika.
- **Luz**: część na kołkach stoi sztywno na dwóch kołkach z tarciem albo obraca się na jednym bez tarcia (`luz`;
  domyślnie według przepisu, a belka trzymana jednym kołkiem obraca się sama). Przełącza to `ustawLuz`.
- **Budowanie z samych klocków Technic**: model może zaczynać się od belki, ramy albo silnika. Belkę na kołkach można
  przypiąć dowolnym jej otworem (`zmienOtwor` — przesuwa się wzdłuż siebie); bez ustawienia sama jest sztywna, gdy trafiają
  dwa otwory, i luźna, gdy jeden. Belka z okrągłym otworem nasadzona na oś zwykle się obraca; ustawiona „na sztywno”
  (`luz: false`) stoi względem tego, w czym siedzi oś — tak powstaje **druga ściana** konstrukcji z zębatkami w środku.
- **Silnik** (`silnik: true` w przepisie): zaczep krzyżowy z `obrotowy: true` to wyjście. Silnik napędza tylko wtedy,
  gdy jego korpus jest przypięty do części (czołem, dwa kołki — `silnikCzolem`, `silnikNaOs`), a oś siedzi w jego wyjściu
  albo przez nie przechodzi (`osSilnika`). Silnik wiszący na samej osi kręciłby sobą — niczego nie napędza
  (`silnikBezRoboty` w losuj.js). Bez silnika nic nie kręci się samo: maszynę porusza się, chwytając korbę.
- **Spięcie** (`spnij`, `rozepnij`): dwa otwory różnych części połączone kołkiem bez tarcia — tak zamyka się pętlę
  z dźwigni. Kołek spięcia jest elementem (`spina` = id spięcia) w otworze drugiej części.
- **Oś w otworze krzyżowym** siedzi sztywno i domyślnie wystaje w jedną stronę; parametr `wysun` przesuwa oś w otworze
  (którym miejscem siedzi w jego środku).
- **Części idą za zmianą wymiarów rodzica** (`kotwice`, `zakotwicz`): część przy krawędzi zostaje przy krawędzi, ze
  środka — na środku, każda w najbliższym pasującym otworze; to, co siedzi na osi, przesuwa się z bokiem rodzica, a oś
  `auto` dostaje nową długość. Kolejne kroki suwaka liczą się od stanu sprzed pierwszej zmiany (bez dryfu).

- **Położenie** elementu wynika zawsze z rodzica: `rodzic.m · przesuń(styk rodzica) · obrót wokół jego kierunku o
  (obrot·90° + kat) · obrót kierujący własny zaczep · przesuń(−własny zaczep)`. Pierwszy element stoi w początku układu;
  widok stawia model najniższym punktem na stole.
- **Styk**: zwykły zaczep ma jeden; otwór przelotowy ma dwa — na swoich końcach (`strona` 1 albo −1). Część na kołkach
  przypina się stykiem do styku (`naprzeciw`), oś wchodzi w cały otwór (`wspolosiowo`), część nasadza się na miejsce osi.
- **Osie** (`os`) są samodzielnymi elementami o standardowych długościach LEGO. Miejsca na osi to `poz:k`, gdzie k to
  odległość od środka osi w połówkach modułu (zmiana długości osi nie przesuwa części). Wolne miejsca (`wolneNaOsi`):
  co pół modułu, bez nachodzenia na inne części i na otwór, w którym oś siedzi.
  `lustro` przy części na osi znaczy „nasadzona drugą stroną” (lewe koło felgą na zewnątrz).
- **Koła**: klik w otwór boku daje parę kół na osi dobranej na wymiar (`auto`: znika, gdy usunie się albo przeniesie
  z niej wszystko);
  klik w miejsce na istniejącej osi — jedno koło. `para` łączy dwie części: parametry zmieniają się razem. „Przenieś”
  na kole z pary przenosi całą oś do innego otworu (albo jedno koło na inne miejsce na osi).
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

**Wirnik** to element z ruchomym złączem razem ze wszystkim, co siedzi na nim sztywno: oś w okrągłym otworze, część luźno
na osi, część na jednym kołku bez tarcia (obrót) albo suwak w prowadnicy (przesuw). `przelicz()` po każdej zmianie modelu
buduje wirniki, zazębienia i pętle. Łańcuch i gumka są zazębieniem rodzaju `pas` (ta sama strona obrotu,
przełożenie ra/rb); lina zmienia przy kręceniu `nawin` i zatrzymuje bęben na końcach (`wGranicach`).
Zęby ustawia przejście po zazębieniach: przy czołowych i stożkowych ząb jednej zębatki trafia w punkt styku, a druga
dostaje tam lukę. Zębatka stożkowa ma zęby na stożku 45° z kołem podziałowym 2 mm przed środkiem, więc przy rozstawie
`STOZEK` pasują pary 12/12, 20/20 i 12/20.

**Zazębienia** wiążą dwa wirniki stałym przełożeniem (znak wynika z geometrii punktu styku):
- czołowe: osie równoległe, rozstaw = (z₁ + z₂)/2 mm (moduł 1); program ustawia też kąty tak, żeby ząb trafiał w lukę,
- stożkowe, podwójnie stożkowe i koronowe: osie przecinają się pod kątem prostym, środek każdej zębatki leży
  (zęby drugiej + 4)/2 mm od osi drugiej (12 → 1 moduł, 20 → 1,5, 28 → 2, 36 → 2,5),
- ślimak: osie skośne w odległości z/2 + 4 mm, przełożenie 1 : z; ślimak hamuje (`zaSlimakiem` — od strony zębatki nie
  da się kręcić),
- listwa: zębatka nad linią zębów listwy jadącej w prowadnicy, z/2 mm nad nią; obrót zamienia się na przesuw.

Przejście po grafie zazębień daje grupy i przełożenia. Dwie różne drogi o innym przełożeniu albo fazie między tymi samymi
wirnikami to **blokada**; za mały rozstaw to „wchodzą w siebie”.

**Pętle** (spięcia) wiążą grupy w zespół. Po każdym ruchu `rozwiaz()` szuka takich kątów i przesunięć pozostałych grup,
żeby spięte otwory dalej się pokrywały (Levenberg–Marquardt na szybkich położeniach liczonych ze stałych złączy, kroki
po 3°). Gdy się nie da — mechanizm doszedł do końca ruchu i `krec()` oddaje false (w „Kręć” ruch wtedy zawraca).
**Ruch staje na przeszkodzie**: `krec()` cofa krok, po którym pojawiłaby się nowa kolizja (`uwagi()`), więc ramię opiera
się o podwozie, a lufa wieżyczki o antenę; „Kręć” wtedy zawraca. Pierwsze domknięcie po spięciu próbuje kilku wychyleń; spięcie, które nie sięga, jest konfliktem `spiecie`. Suwak nie
wyjeżdża poza skok prowadnicy. Fizyki nie ma: żadnych sił, tarcia ani kolizji w ruchu.

## Maszyny i losowanie

`renderer/maszyny.js` buduje gotowe maszyny tymi samymi krokami co okno (`budowa(kat, r, { silnik })` z pomocniczymi `na`,
`naOsi`, `spnij`, `sciana`, `strona`, `ustaw`, `naped(silnik, reka)`, `napedNaOsi(os)`; słownik `MODELE`). Maszyny z klocków
Technic leżą w osobnych plikach `renderer/maszyny/<id>.js` (`nazwa`, `rodzaj`, `ikona`, `buduj`), zarejestrowanych
w `renderer/maszyny/spis.js`. Każda ma napęd w dwóch odmianach i losowane wymiary. Próba jednej maszyny:
`node scripts/przeglad-kolizji.mjs --maszyna <id> 12`. „Losuj” bierze maszyny z biblioteki `katalog/losowe.json`
(budowanej `--biblioteka`, każda po dokładnym przeglądzie), z podziałem na grupy galerii (`rodzaj`). `scripts/gotowe-modele.mjs` zapisuje je do `katalog/modele/`
i sprawdza. „Losuj” (`losuj.js`) w 7 przypadkach na 10 wybiera maszynę z klocków Technic i przekazuje jej generator
losowy — maszyna dobiera nim wymiary (`wybor`); inaczej składa pojazd z części drukowanych z mechanizmem na wierzchu.
Każdy wynik musi być `sprawna`: bez ostrzeżeń i blokad, a przez cały obrót napędu nic w nic nie wchodzi.
Zasada konstrukcji pilnowana przez `uwagi()`: oś nie może przechodzić przez bryłę części (tylko przez jej otwór), więc
oś kończy się równo z korbą, jeśli tuż za nią chodzi dźwignia.

## Okno

Wygląd „Hala” (`projekt/makiety/`): widok na całe okno, pływające panele, jeden akcent `#FF6B1A`, Geist i Geist Mono
(`renderer/vendor/geist/`). Górny pasek: ikony Maszyny (galeria jako nakładka, drugie kliknięcie albo Esc zamyka) /
Otwórz / Zapisz / Ustawienia. Pastylka na dole: **Buduj / Jedź / Do druku** (klawisze 1, 2, 3), główne działanie trybu
(Start–Stop tylko z silnikiem / Jedź / Popchnij / Zapisz 3MF), przełącznik „Silnik” i kostka Losuj.

- **Buduj**: półka po lewej to kategorie (drukowane, za kreską LEGO z pudła, „Moje części” tylko gdy jakieś są), a na
  końcu, za kreską, „Zamów część” (gwiazdka w kolorze akcentu). „Skonstruuj pojazd” jest w galerii maszyn obok „Losuj
  maszynę”; kostka w pasku na dole losuje nową maszynę w Buduj i w Jedź. W Jedź maszyna się nie zatrzymuje (mocowanie
  się z przeszkodą jest ciekawe, może się przewrócić); od nowa jedzie tylko po wypadnięciu z toru. Silniki kręcą się
  jedną stałą, wolną prędkością (`GAZ_STALY` w `app.js`, bez wyboru w oknie); kategoria
  wysuwa obok szufladę z częściami (`#szuflada`, wytyczne interakcji p. 7), kategoria z jedną częścią daje ją od razu.
  Panel zaznaczonej części po prawej: parametry jako pasek segmentów albo zakładki; czynności Obróć o 90° R, Lustro M,
  Powiel D, Przenieś G, Przesuń o otwór (strzałki w panelu i na klawiaturze: najbliższe wolne miejsce w stronę
  strzałki na ekranie), Niech się obraca / Zamocuj na sztywno O, Zepnij z inną częścią P (potem: kropka na własnym
  otworze, kropka na otworze drugiej części), Rozepnij, Usuń.
  Część „w ręce”: pomarańczowe kropki wolnych miejsc (tylko tych, w których część nie wchodzi w inne — sprawdzane ściśle,
  `bezKolizji`); najechanie na kropkę pokazuje półprzezroczysty podgląd części (`pokazDuch`); klik przypina, klik obok
  albo Esc odkłada. Kropki zasłonięte bryłą nie reagują.
- **Ruch w Buduj** (dawny tryb „Pokręć”): chwycony wirnik rusza się za kursorem (kąt wokół osi widzianej na ekranie), grupa świeci na pomarańczowo,
  panel mówi, co kręci się szybciej, wolniej i w którą stronę, ile milimetrów na obrót jedzie listwa i co „rusza się
  razem” przez dźwignie; Start / Stop (spacja) — tylko w maszynie z silnikiem — kręci silnikami i zawraca na końcu ruchu.
- **Jedź** (`jazda.js`): maszyna na torze z przeszkodami (Płasko, Garby, Schody, Na boki, Dziura). Prosta fizyka:
  cała maszyna to jedna bryła sztywna (położenie x–z, pochylenie i przechył na bok), mechanizm kręci się ze stałą
  prędkością, a punkty obrysów części wciśnięte w pudła toru dostają siłę sprężystą i tarcie. Pudło toru to
  `[x0, x1, z0, z1]` na całą szerokość albo `[x0, x1, z0, z1, y0, y1]` na część (przeszkody po lewej/prawej). Maszyna
  staje tuż nad torem; po wypadnięciu z toru jedzie od nowa, a utknięcie (12 s, `UTKNIECIE`) nie zatrzymuje jazdy.
  **Zawieszenie** (od 4.12.2026 z prawdziwych części): belka na jednym kołku (luźno) i amortyzator LEGO (731c01 / 2909c03,
  `sprezyna` w przepisie) od ramy do belki — zamknięta pętla. Swobodą jest obrotowy wirnik pętli bez sprężyny, na
  którym wisi najwięcej punktów (zwykle belka z kołem); kąt ze sprężyną i tłumieniem liczonymi niejawnie, moment z sił
  styku; sztywność dobrana do skoku amortyzatora (`zakres`: ciężar ugina belkę o połowę mniejszego zakresu ruchu), a
  ugięcie odczytane z mechanizmu (amortyzator na końcu skoku zatrzymuje belkę). Pętlę składa pomocnik
  `renderer/maszyny/amortyzator.js` (`amortyzuj`: przekładka na ramie, amortyzator, tłoczysko, spięcie; sprawdza skok
  i ruch w obie strony, inaczej cofa). Stary „wahacz ze sprężyną” (wymyślony) jest schowany z półki (`ukryte` w
  `spis.json`), wczytywany tylko dla starych plików; działa dalej jak dawniej. `mech.sprezynowy(w)` — zespół ze
  sprężyną (pomijany przy próbie sprawności, w przeglądzie wychylany o ±23°). Z zawieszeniem krok fizyki jest
  `KROK_ZAW` razy drobniejszy. **Zapadka** (`zapadka` w przepisie kółka): w jedną stronę prawie bez tarcia, w drugą pełne tarcie.
  Wahliwą oś składa pomocnik `renderer/maszyny/os-wahliwa.js` (ciągnik, kombajn, ładowarka). Wszystkie pojazdy
  jeżdżące na kołach mają amortyzatory (pełzak i pojazd na szprychach — bez zawieszenia): wywrotka — tylne koła na belkach L z pionowym amortyzatorem, trójkołowiec — przednie
  koło na jednostronnym wahaczu (własna kopia `amortyzuj` z celowaniem amortyzatora, plik maszyny). Maszyna z silnikiem jedzie tym, co
  silnik kręci; bez silnika jest zabawką: główny przycisk „Popchnij” ją popycha (`jakoZabawka`).
  **Pętla zabawy** (`app.js`, karta `#jWynik` 12 px pod paskiem torów): gwiazdki za drogę od startu (30 cm, 1 m, 2 m —
  `GWIAZDKI`), rekord maszyny na torze w pamięci (`rekordy`, klucz: plik albo nazwa gotowej maszyny + tor); po
  wywrotce, utknięciu albo wpadnięciu w dziurę jedna zwykła podpowiedź (`RADY`) i przycisk „Popraw maszynę” (do Buduj).
  W sprawdzianach: `klockiTest.wynik()`.
  **Tor z klocków** (`viewer.pokazTor`): pudła pocięte na płytki 8 × 8 wypustek w stałej siatce (160 jednostek; tor
  44,8 cm = 7 płytek w poprzek), pudła na część szerokości jako całe klocki. Wszystkie płytki to jedna siatka powielona
  (`InstancedMesh`, kolor na płytkę, szczelina 0,5 mm zamiast obrysu), wypustki druga (`ulozTor`, `ustawKafel`).
  Kawałki trzymane w `torKafle`; nowe wyrastają z dołu po kolei — opóźnienie rośnie z odległością od toru, który już
  stoi (`animujTor`). Ozdoby z klocków stoją przy brzegu (17,5 cm od środka; tylko dla oka). Kolory z prostego skrótu
  położenia (stałe dla miejsca).
- **Wydajność rysowania** (4.12.2026): `viewer.pokaz` zostawia grupę elementu między klatkami (`this.grupy`), dopóki ma
  ten sam kształt i stan — w ruchu zmienia się tylko macierz; pasy (`rysujPasy`) budują się od nowa tylko po zmianie
  położenia kół, ze stałymi materiałami (nowy materiał co klatkę = kompilacja programu karty graficznej co klatkę).
  `model.uwagi()` bierze z pamięci pudełka części, które się nie ruszyły (`_pudlaPam`), i wynik spiętych par
  (`_spietePam`), a pary o rozłącznych pudełkach całych części pomija. W ruchu (`viewer.ruch`, jazda i kręcenie
  silnikiem) `mierz` liczy czas klatki: gdy klatki są wolne (> 22 ms), rysuje w mniejszej rozdzielczości (×0,75 krok po
  kroku, najmniej połowa pełnej i nie mniej niż 0,75 piksela na piksel), jeśli to pomaga; po zatrzymaniu pełna ostrość.
  Fizyka jazdy (`Jazda.krok`) bierze tylko pudła toru w zasięgu maszyny i pomija punkty ponad najwyższym z nich (wynik
  ten sam); ugięcia zawieszenia ruszają mechanizm bez sprawdzania kolizji (`mech.krec(w, d, true)`), a `uwagi()`
  pamięta wyniki par części, które się nie ruszyły (`_paryPam`). Monster truck na torze „Na boki”: 13 → 60 klatek/s.
- **Do tyłu** (`#tylBtn` w pastylce, `przelaczTyl`): wszystkie silniki kręcą w drugą stronę (w Jedź od razu, w Buduj
  przy Start); zabawkę bez silnika popycha w drugą stronę. Widoczny, gdy jest silnik albo zabawka w Jedź.
- **Do druku**: płyta 256 × 256 mm z częściami w pozycji do druku, podglądy płyt, szacunek materiału (dwie ścianki + 15%
  wypełnienia; PETG, gdy drukujemy zębatki, osie, kołki albo łączniki — inaczej PLA), łączniki Kupię / Drukuj, części z
  pudła, STL osobno, 3MF (jedna płyta — jeden plik). Przy klockach LEGO i łącznikach numer BrickLink
  (`katalog/numery-lego.json`, `numerLego(kat, typ, par)`; „?” — numer niepewny); łańcuch liczony w ogniwach (3711,
  jedno ogniwo na ząb, z długości po kołach podziałowych). „Lista do kupienia” kopiuje numer, nazwę i liczbę sztuk.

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
