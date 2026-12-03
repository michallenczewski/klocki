# Klocki — wytyczne programu

Brief programu. Nazwa ustalona przez Michała: **Klocki**. Kierunek zmieniony przez Michała **3 grudnia 2026**
(wcześniejszy, z drukowanym kadłubem w centrum, jest nieaktualny — fragmenty niżej, które go opisują, mają
znaczenie tylko historyczne).

## Czym są Klocki

**Klocki = piaskownica LEGO Technic + katalog części do druku 3D + własne części projektowane przez Claude'a.**

1. **Piaskownica Technic.** Buduje się z belek, ram, osi, kołków, zębatek, łączników i silników — tak jak
   z prawdziwych klocków, otwór w otwór. Model może zaczynać się od dowolnej belki, ramy albo silnika.
   Miarą jest to, co ludzie naprawdę budują z Technic: wieże przełożeń, maszyny kroczące, pojazdy pokonujące
   przeszkody, chwytaki, silniki tłokowe. Mechanizmy mają być złożone i mieć wiele ruchomych części.
2. **Katalog części do druku.** Wszystko, czego w pudle z LEGO nie ma: kadłuby i karoserie, koła i opony
   w wielu wariantach, ramiona, łyżki, pługi, kabiny, uchwyty. Każda kategoria ma warianty. Części drukowane
   są dodatkiem do konstrukcji z Technic, nie jej podstawą; pasują do otworów Technic.
3. **Części od Claude'a.** Nową część (albo cały model) zamawia się zwykłymi słowami; Claude oddaje przepis,
   program go sprawdza i dokłada na półkę.

Dla kogo: Stefan czyta, jest bystry, składa zestawy LEGO o ok. 3 lata powyżej swojej kategorii wiekowej
i fascynuje go, jak działają mechanizmy. Używa programu razem z Michałem, ale interfejs ma być zrozumiały
także dla niego samego. W domu jest kilka tysięcy klocków LEGO.

## Zasady kierunku

- **Ruch jest sercem programu.** „Pokręć” rusza od razu; każdą ruchomą część da się złapać; program mówi
  prostymi słowami, co się dzieje (przełożenia, co rusza się razem, co się blokuje). Maszynę można też puścić
  po torze z przeszkodami.
- **Podstawy obsługi muszą być oczywiste:** zaznacz, zmień, przesuń o otwór, przepnij, usuń — bez szukania.
  Części idą za zmianą wymiarów tego, do czego są przypięte.
- **Gotowe maszyny są na wierzchu** i pokazują, co da się zbudować; „Losuj” daje pojazd z mechanizmem.
- **Program rośnie razem ze Stefanem:** składanie i oglądanie, mechanizmy, napęd, potem sterowanie
  i programowanie ruchu.
- **Program ostrzega, nie zabrania** (kolizje, blokady, części poza stołem drukarki).

## Jak się programu używa (decyzje z 3.12.2026)

Odpowiedzi Michała: to **symulator do zabawy i druku brakujących części** (nie plan budowy z prawdziwych klocków);
Stefan ma **brać gotowe maszyny, przerabiać je i drukować części**; silników w domu jeszcze nie ma.

- **Zaczyna się od galerii** gotowych maszyn z miniaturami (jeżdżą / chodzą / pracują w miejscu) albo od „Losuj”.
  Budowanie od zera jest możliwe, ale nie jest główną drogą.
- **Przerabianie ma być łatwe:** zamień część na inną w tym samym miejscu, zmień wymiary, przesuń o otwór, dołóż
  dodatek, wydrukuj to, czego brakuje („Mam / Drukuj” przy każdym klocku).
- **Trzy tryby:** Buduj (z ruchem: ruchomą część łapie się i kręci, „Start” puszcza napęd), Jedź (tor z przeszkodami),
  Do druku. Osobnego trybu do kręcenia nie ma.
- **Silnik można dołożyć w dowolnej chwili.** Maszyna zawsze działa „z ręki”; silnik tylko zastępuje rękę. Żadnej
  wymuszonej kolejności etapów. Maszyny i pojazdy nie są osobnymi kategoriami — pojazd to maszyna z kołami;
  podział jest tylko w galerii.
- **Na półce nie ma atrap:** część, która wygląda, ale nie działa (np. dyferencjał bez różnicowania), czeka, aż zadziała.
- **Odłożone:** przebudowa środka programu tak, żeby część mogła trzymać się kilku sąsiadów naraz (dziś ma jednego
  „rodzica”, stąd polecenia „Zepnij” i „Niech się obraca”). Przy przerabianiu gotowych maszyn nie jest warta kosztu;
  wróci, gdy budowanie od zera stanie się ważne.
- **Napęd do kupienia** (research 3.12.2026): najtaniej i najłatwiej w Polsce — zestaw zgodny z Power Functions
  (Mould King, CaDA): akumulator z pilotem, dwa silniki L i serwo za ok. 120–200 zł; te same otwory co LEGO.
  Droga LEGO (Technic Hub + silnik L Powered Up) to ok. 500 zł i znikające zapasy.

## Czego się nauczyliśmy z próby w OpenSCAD (i czego nie powtarzać)

Pierwsza wersja była jednym plikiem `.scad` z ~80 parametrami w Majstrze. Nie działało, bo:
- parametry zależały od siebie (gniazdo dodatku zależało od rastra, wysokość kadłuba od kół, śmigło od chwytaka…);
- dodatki stały w numerowanych gniazdach, a nie tam, gdzie się kliknie;
- program **blokował** model przy każdej kolizji — dla dziecka to ściana błędów zamiast zabawy;
- długie listy suwaków zamiast oglądania i klikania w model.

Zasady, które z tego wynikają:
1. **Element jest niezależny.** Jego parametry dotyczą tylko jego samego (3–5 suwaków). Żaden parametr
   jednego elementu nie zmienia innego.
2. **Dodawanie, nie konfigurowanie.** Model to lista elementów. Dodajesz element z półki i przypinasz go
   do innego elementu. Liczba elementów jest dowolna (6 kół, 3 kabiny — proszę bardzo).
3. **Jedno połączenie dla wszystkiego: LEGO Technic.** Wszystkie otwory są zgodne z Technic, a łączą je kołki
   i osie Technic — kupione (zamienniki) albo drukowane z programu jako zapas. Dzięki temu nic się nie wyklucza.
   Szczegóły: rozdziały „Podstawy” i „Połączenia Technic”.
4. **Program ostrzega, nie zabrania.** Kolizja albo część za duża na stół → element świeci na czerwono
   z krótkim dymkiem. Nigdy nie blokuje.

## Podstawy — maksymalna zgodność z LEGO Technic

Ustalone przed pierwszą linijką kodu, bo później ich zmiana oznaczałaby przerabianie wszystkiego.

1. **Miary jak w LEGO.** Program liczy w jednostkach LDraw (1 jednostka = 0,4 mm; moduł Technic 8 mm = 20 jednostek).
   Wszystkie pozycje w pliku to liczby całkowite — bez zaokrągleń. Dzięki tym jednostkom pliki da się przenosić
   do programów LEGO (LDraw, Studio) i mieszać nasze części z prawdziwymi. Osie w programie: Z w górę jak w reszcie
   rodziny; przeliczenie na osie LDraw (Y w dół) przy imporcie i eksporcie.
2. **Części zbudowane jak belki Technic**, nie tylko „z otworami Technic”:
   - ściana z otworem ma grubość jednego modułu (kołek łączy dwie warstwy po jednym module; w cieńszej jest luźny);
   - zewnętrzny wymiar części to wielokrotność 8 mm minus 0,8 mm luzu (jak belka 7,2 mm);
   - osie otworów leżą w tej samej siatce co w LEGO — prawdziwa belka czy zębatka przypięta do naszej części
     staje równo, a nie „prawie”.
3. **Każde połączenie mówi, jak może się ruszać.** Połączenie ma typ, miejsce, kierunek osi i swobodę ruchu:
   - oś krzyżowa w otworze krzyżowym — sztywno;
   - oś w okrągłym otworze — obraca się;
   - kołek bez tarcia — obraca się swobodnie;
   - kołek z tarciem — obraca się, ale trzyma ustawiony kąt.
   Plik zapamiętuje kąt każdego przegubu. Z tego wyrastają skręcane koła, ramiona, wieżyczki i tryb „pokręć”.
4. **Kołki i osie są w pliku pełnoprawnymi częściami.** Program dalej dokłada je sam, ale zapisuje je w modelu.
   Przy napędzie to oś niesie ruch: silnik kręci osią, na osi siedzi zębatka, zębatka kręci kołem.
5. **Model to drzewo plus dodatkowe połączenia.** Każdy element ma jednego „rodzica”, do którego jest przypięty
   (z tego wynika jego położenie). Do tego lista dodatkowych połączeń zamykających pętle — drążek kierowniczy
   łączący dwa koła, zębatka zazębiona z drugą. Na start pusta, ale format jest na nią gotowy.

Czego na razie nie robimy: symulacji fizyki, silników, zębatek — tylko zostawiamy na nie miejsce.

## Elementy drukowane (pierwsza lista z 2.12.2026; kadłub nie jest już podstawą modelu)

| Element | Parametry (proste) | Ma zaczepy dla innych |
|---|---|---|
| Kadłub | kształt (skrzynia, klin, łódź, owal), długość, szerokość, wysokość (wymiary w modułach co 8 mm) | tak: siatka otworów Technic co 8 mm na górze i bokach, otwory na osie |
| Koło | średnica, szerokość, opona (gładka, terenowa, kolce, balonowa), felga (pełna, dziurki, szprychy) | nie; w piaście otwór krzyżowy na oś Technic |
| Kabina | kształt (kostka, kopuła, wieża), rozmiar, wysokość | tak: otwory na górze |
| Wieżyczka | średnica, liczba luf (1–2), długość lufy | nie (obraca się na jednym kołku bez tarcia) |
| Skrzydła | kształt (proste, strzała, okrągłe), rozpiętość, głębokość | tak: gniazda na spodzie/końcach |
| Antena | wysokość, czubek (kulka, talerz, gwiazdka) | nie |
| Śmigło | łopaty (2–6), długość łopaty, maszt (wysokość, 0 = bez) | nie |
| Chwytak | rodzaj (szczypce, widły, hak), długość | nie |
| Płetwa | wysokość, długość | nie |

Każdy element to osobny opis w katalogu (parametry, bryła, zaczepy, ułożenie do druku) — nowe łatwo dopisać.

**Prawdziwe części LEGO Technic** (z biblioteki LDraw) dochodzą na półkę wcześnie: belki, osie, kołki, zębatki,
potem silniki. Na liście części mają oznaczenie „z pudła” — nie idą na płytę do druku. Przed użyciem sprawdzić
licencję biblioteki LDraw i źródła opisu połączeń (z pamięci: biblioteka jest otwarta — do potwierdzenia).

## Jak to działa w oknie

- **Półka** z elementami (miniaturki), drukowanymi i z LEGO. Klikasz albo przeciągasz element — jest „w ręce”.
  Program podświetla tylko zaczepy, do których ta część pasuje. Klik w zaczep — część przyskakuje. Kołki i osie
  program dopisuje sam.
- Zaznaczoną część można przeciągnąć do innego zaczepu; wszystko, co na niej siedzi, jedzie razem z nią.
- **Zaznaczony element**: obok kilka suwaków i list jego parametrów, obrót o 90°, „lustro” (para po drugiej
  stronie), usuń, powiel.
- Koła dodaje się parami na oś (jedno kliknięcie w otwór osi kadłuba).
- Widok 3D: obracanie jak w Modo, siatka stołu, podłoga. Pojazd stoi na kołach.
- **Pokręć** — tryb ruchu mechanizmu (rozdział „Kierunek”, punkt 3).
- **Losuj** — dziwny pojazd jednym przyciskiem.
- **Do druku**: widok płyty — wszystkie drukowane części ułożone automatycznie na stole 256 × 256 mm, każda
  obrócona tak, żeby drukowała się bez podpór. Gdy nie mieszczą się — kilka płyt (podglądy płyt po lewej).
  Panel: materiał, łączniki z przełącznikiem „Kupię / Drukuj”, zapis STL osobno, lista do kupienia.
- **Eksport 3MF** z osobnymi obiektami (Bambu Studio widzi każdą część osobno) i STL dla każdej części.
- Mało napisów, a te, które są — zwykłymi słowami („oś”, „zębatka”, „kręci się wolniej”), bez żargonu.
  Cofanie (⌘Z / Ctrl+Z) bez ograniczeń. Program ma wyglądać dorośle — to „prawdziwe narzędzie”.

## Wygląd: „Hala”

Michał wybrał kierunek „Hala” (makiety w `projekt/makiety/`: `makieta-hala-ciemny.html`, `makieta-hala-jasny.html`,
`makieta-hala-do-druku.html`). To kierunek, nie sztywny projekt. Świadome odejście od wyglądu rodziny;
zachowujemy za to język interakcji rodziny (ruch, reakcje przycisków, podpowiedzi po najechaniu, jeden przycisk
ustawień w prawym górnym rogu — `rodzina/WYTYCZNE_INTERAKCJE.md`).

- Model stoi na całym oknie, na siatce jak na stole warsztatowym. Wszystko inne pływa nad widokiem:
  pasek części po lewej (same ikony, nazwa w podpowiedzi), panel zaznaczonej części po prawej, na dole jedna
  pastylka z „Buduj / Do druku” i głównym działaniem trybu („Losuj” przy budowaniu, „Zapisz 3MF” przy druku).
- Krój: **Geist** do tekstu, **Geist Mono** do liczb, wymiarów i skrótów (licencja OFL — pliki fontów
  w `renderer/vendor/`, bez pobierania z sieci).
- Jeden akcent: pomarańczowy `#FF6B1A` (zaznaczenie, główne działanie, wybrana część). Ostrzeżenia na czerwono.
- Suwaki parametrów jako pasek segmentów, wartość w Geist Mono.
- **Dwa motywy, oba równorzędne**: ciemny (tło `#111113`, panele `#1A1A1D`) i jasny (tło `#F3F3F1`, panele białe
  z delikatnym cieniem); w ustawieniach jasny / ciemny / jak w systemie.

**Logo** (folder `projekt/logo/`):
- ikona programu — litera K z trzech pomarańczowych belek z małymi otworami na ciemnym kaflu `#1A1A1D`
  (jedno źródło `klocki.svg`; ikony dla Windows i Maca robi z niego `scripts/ikony.js` według
  `rodzina/ikony/WYTYCZNE_IKONY.md`);
- znak w programie (O programie, ekran startowy, wersja przeglądarkowa) — łącznik z otworem okrągłym
  i krzyżowym (`klocki-znak.svg`, `klocki-znak-bez-tla.svg`).
- Tło ikony nie może być pomarańczowe — pomarańczowy kafel ma Blat.

## Katalog — baza połączeń, części i modeli

Serce programu. Zwykłe pliki JSON w folderze `renderer/katalog/` repozytorium (widać historię każdej zmiany);
części i modele użytkownika w folderze danych programu, w tym samym formacie.

1. **Połączenia** (`katalog/polaczenia.json`) — opis systemu: otwór na kołek, okrągły otwór na oś, krzyżowy
   otwór na oś; ich wymiary, co do czego pasuje, **jaką swobodę ruchu daje para** (sztywno / obrót / obrót
   z tarciem) i które prawdziwe części Technic je łączą (kołek z tarciem, kołek bez tarcia, osie o standardowych
   długościach). Później: zazębienie zębatek, przegub kulowy. Zmienia się rzadko i ostrożnie.
2. **Części** (`katalog/czesci/<nazwa>.json`) — jeden plik na część: nazwa, ikona, parametry (3–5), przepis
   na bryłę, zaczepy (pozycja w jednostkach LDraw, kierunek osi, typ połączenia), ułożenie do druku, pochodzenie
   (wbudowana / własna / od Claude'a / LEGO z LDraw). Każda część — bez względu na pochodzenie — działa tak samo.
3. **Modele** (`katalog/modele/`) — gotowe przykłady i modele Stefana.

**Przepis na bryłę** to dane, nie kod: parametry, proste bryły (prostopadłościan, walec, klin, kula, wyciągnięty
profil), łączenie i wycinanie, wyrażenia na parametrach. Otworów Technic przepis nie modeluje — wskazuje tylko
zaczepy, a dokładny otwór wstawia program. Każdy przepis przechodzi te same sprawdziany: bryła szczelna,
zaczepy w siatce Technic, ściana przy otworze grubości modułu, mieści się na stole, leży bez podpór.

## Nowe części z Claude

- W ustawieniach pole na klucz API Claude — wpisuje go Michał sam (zasada rodziny).
- „Nowa część”: opis zwykłymi słowami („koparka z łyżką”, „skrzydło jak u nietoperza”) → Claude dostaje opis
  formatu przepisu i `polaczenia.json` i oddaje **przepis** (JSON), nigdy kod do uruchomienia.
- Program sprawdza przepis tymi samymi sprawdzianami co wbudowane części; błędy wracają do Claude'a do poprawki
  (kilka prób). Michał widzi podgląd i decyduje, czy część trafia na półkę.
- Drugi tryb: „zbuduj mi łódź-pająka” — Claude układa model z części, które już są na półce (drukowanych i LEGO).
- Każde zapytanie jest płatne według cennika Anthropic — program mówi o tym przy pierwszym użyciu.

## Połączenia Technic

- **Otwór na kołek:** Ø4,8 mm, przy wejściu poszerzenie Ø6,2 mm na głębokość 0,8 mm (na kołnierz kołka).
  Rozstaw otworów zawsze co 8 mm.
- **Kołek łączy dwa elementy:** element nie ma wystających bolców, tylko otwory. Kołek Technic (2 × 8 mm)
  wchodzi połową w zaczep rodzica i połową w element i zaskakuje na klik.
- **Element, który ma stać prosto**, ma w podstawie dwa otwory co 8 mm (dwa kołki). Obrót o 90° działa, bo
  siatka zaczepów jest kwadratowa. Element, który ma się obracać (wieżyczka), ma jeden otwór i kołek bez tarcia.
- **Koła:** oś Technic z krzyżakiem. W piaście koła otwór krzyżowy (koło kręci się razem z osią), w kadłubie
  okrągły otwór Ø4,8, w którym oś obraca się swobodnie. Długość osi dobiera program (standardowe długości Technic).
- **Zębatki** (etap mechanizmów): moduł 1 jak w Technic — np. 8 i 24 zęby stoją co 2 moduły (16 mm).
- **Kupione albo drukowane:** na liście kołki i osie są „Kupię / Drukuj”. Domyślnie zakładamy kupione
  zamienniki (albo z pudła); program umie też dołożyć na płytę drukowany kołek i drukowaną oś jako zapas.
- Wymiary Technic powyżej są z pamięci — ostatecznie potwierdza je próbka.

## Druk

- Każdy element sam wie, jak leży na stole (np. skrzydła do góry nogami, koło na boku, kabina na podstawie).
- Otwory poziome w kształcie kropli (spiczasty daszek), nawisy ≤ 45° — żadnych podpór. Cienkie elementy dostają
  pod otworami lokalne pogrubienie do grubości modułu.
- W ustawieniach programu: średnica otworu na kołek, otworu na oś i krzyżaka w piaście (korekty względem 4,8 mm).
- Pierwsza rzecz do wydrukowania: **próbka Technic** — listewka z otworami pionowymi i poziomymi o kilku
  średnicach (np. 4,8–5,1 mm co 0,05) i kilka krzyżaków. Sprawdzamy z prawdziwymi kołkami, osiami i belkami:
  kołek ma klikać, dziecko ma dać radę go wyjąć, a prawdziwa belka ma stanąć równo. Dopiero po niej ustalamy
  wartości domyślne.

## Napęd i sterowanie (później)

- Silniki LEGO Powered Up albo ich tańsze zamienniki — mają mocowania Technic, więc pasują od razu.
- Programowanie: **Pybricks** (darmowe, otwarte oprogramowanie dla kostek LEGO) — najpierw jazda z pilota
  albo telefonu, potem programowanie klockami, dla starszego Stefana Python. Klocki wie, który silnik kręci
  którą osią i który skręca, więc może przygotować gotowy program jazdy.
- Tańsza droga na później: własna elektronika (np. ESP32 i serwa w drukowanych uchwytach Technic).

## Technika (według zasad rodziny)

- Electron + czysty JavaScript w modułach, bez kroku budowania; wersja przeglądarkowa z tych samych plików.
- Widok 3D: three.js (jak w Modo i Majstrze). Nawigacja, siatka stołu, widok płyty — wziąć z Majstra (MIT).
- Bryły: proste kształty three.js; do łączenia i wycinania otworów biblioteka brył typu manifold-3d
  (Apache 2.0) jako gotowy plik w `renderer/vendor/`. **Bez OpenSCAD** — nie ma problemu z GPL.
- Eksport 3MF i STL — z Majstra.
- Plik modelu: JSON z rozszerzeniem `.klocki` i polem `format`:
  `{ format, wersja, elementy: [{ id, typ, parametry, rodzic, zaczep, zaczepRodzica, obrot, lustro, kat }],
  polaczenia: [] }`.
  Pozycja elementu zawsze względem zaczepu rodzica, nigdy w liczbach bezwzględnych; zaczepy w jednostkach LDraw.
  Kołki i osie są zwykłymi elementami listy. `kat` to kąt przegubu (gdy połączenie pozwala na obrót).
  `polaczenia` — dodatkowe połączenia zamykające pętle (na start puste).
- Interfejs dwujęzyczny (`_t`), jasny i ciemny motyw, wygląd według rozdziału „Wygląd: Hala”, interakcje według
  `rodzina/WYTYCZNE_INTERAKCJE.md`.
- Licencja MIT, nowe repozytorium `michallenczewski/klocki`; dopisać program do tabeli w `rodzina/claude/CLAUDE.md`
  (to plik Michała — zaproponować zmianę).

## Kolejność pracy (od 3.12.2026)

1. Piaskownica Technic: budowanie od belek, druga ściana, silnik, łączniki w trzech kierunkach, komplet klocków.
2. Złożone mechanizmy i gotowe maszyny (przełożenia wielostopniowe, nogi kroczące, szprychy, siłowniki).
3. Jazda po torze z przeszkodami.
4. Katalog części do druku z wariantami i części od Claude'a — rozwijane równolegle.
5. Napęd i sterowanie prawdziwym modelem (Pybricks) — później.

### Kolejność pierwszej wersji (historyczna, do 3.12.2026)


1. **Makiety** — zrobione: „Hala” (Buduj) i „Do druku”; logo wybrane.
Stan 3 grudnia 2026: kroki 2–9 są zrobione w pierwszej wersji (szczegóły i ograniczenia: `ARCHITEKTURA.md`,
`projekt/RAPORT-NOC.md`). Zostają: krok 10, próbka Technic na prawdziwej drukarce, pierwsze prawdziwe zapytanie do Claude'a,
biblioteka LDraw i pętle z drążków.

2. Szkielet (wersja 0.1, 3 grudnia 2026 — zrobiony): okno, widok 3D, katalog (połączenia + kadłub + koło), kadłub + koła, zapis i otwieranie pliku,
   ikony programu (PNG/ICO z `logo/`).
3. Płyta do druku i eksport 3MF/STL; próbka Technic do pierwszego wydruku.
4. Reszta elementów, lustro, powielanie, cofanie.
5. Prawdziwe części LEGO na półce (LDraw: belki, osie, kołki, zębatki).
6. Mechanizmy: przeguby, zębatki, tryb „pokręć”.
7. Ostrzeżenia o kolizjach i o rozmiarze stołu.
8. „Losuj” i kilka gotowych modeli (Łazik, Latający czołg, Helikopter-potwór, Rakieta wyścigowa, Łódź-pająk).
9. Nowe części z Claude (najpierw „zbuduj mi” z istniejących części, potem nowe przepisy).
10. Napęd i sterowanie.

## Czego nie robimy

- Nie jest to modeler (od tego Modo) ani slicer (od tego Bambu Studio).
- Nie ma swobodnego rzeźbienia, edycji wierzchołków ani własnych brył — tylko elementy z półki
  (i nowe przepisy od Claude'a, sprawdzane tak samo jak wbudowane).
- Nie ma blokowania modelu za kolizje.
- Fizyka jest prosta i służy zabawie: jazda po torze w widoku z boku (grawitacja, tarcie, podparcie). Nie liczymy
  wytrzymałości, luzów ani sił w mechanizmie.
