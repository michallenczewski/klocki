# Raport z nocy 2/3 grudnia 2026

Michał zlecił wprowadzenie całej omówionej funkcjonalności i samodzielne decyzje. Poniżej: co powstało, jak to sprawdzono,
jakie decyzje zapadły bez pytania i czego nie dało się zrobić bez Michała.

## Co działa

| Krok briefu | Co jest w programie |
|---|---|
| 3. Druk | Prawdziwe bryły z wyciętymi otworami Technic (kołnierz, krzyż, kropla dla otworów poziomych). Tryb „Do druku”: płyty 256 × 256 mm, podglądy płyt, szacunek materiału, łączniki Kupię / Drukuj, lista do kupienia, zapis 3MF i STL. Dopasowanie otworów w ustawieniach i próbka Technic. |
| 4. Części | Kabina, wieżyczka, skrzydła, antena, śmigło, chwytak, płetwa, korba. Czynności: Obróć o 90° (R), Lustro (M), Powiel (D), Przenieś (G), Usuń. Cofanie. |
| 5. LEGO z pudła | Oś (standardowe długości), belka, zębatki 8 / 16 / 24 / 40 — jako własne przepisy, bez biblioteki LDraw. Części nasadza się na miejsca osi i przypina kołkami do końców otworów. |
| 6. Mechanizmy | Tryb „Pokręć”: złapane koło, zębatka albo korba obraca się za kursorem razem ze wszystkim, co jest zazębione; panel mówi, co kręci się szybciej, wolniej i w którą stronę; Kręć / Stop. Zęby trafiają w luki, sprzeczne przełożenia świecą na czerwono jako blokada. |
| 7. Ostrzeżenia | Część wchodząca w inną albo za duża na stół świeci na czerwono z wyjaśnieniem. Niczego nie blokuje. |
| 8. Losuj i gotowe modele | „Losuj” w pastylce; w menu pliku Łazik, Latający czołg, Helikopter-potwór, Rakieta wyścigowa, Łódź-pająk. |
| 9. Claude | Okienko „Zamów u Claude'a”: nowa część albo cały model z opisu słowami. Klucz API wpisuje Michał; leży zaszyfrowany przez system i nie wraca do okna. |

## Jak to sprawdzono

- `scripts/sprawdzian-katalog.mjs`: 667 sprawdzianów (kalkulator, każda część przy każdej wartości suwaków, prawdziwe bryły,
  składanie, mechanika, kolizje, Losuj na 60 pojazdach, gotowe modele, druk, sprawdzian przepisu, rozmowa z Claude'em na
  udawanych odpowiedziach, przypadki z recenzji).
- `scripts/sprawdzian-program.mjs`: prawdziwy program w Electronie na tymczasowych ustawieniach (adres `klocki://`, wątek
  brył pod CSP, mechanizm, druk, fonty, Claude bez klucza).
- Przeglądarka: przebiegi poleceniami testowymi i prawdziwe kliknięcia (przypięcie części, przeciągnięcie koła w „Pokręć”),
  jasny i ciemny motyw, polski i angielski, najmniejsze okno 860 × 600.
- Recenzent przeczytał całość dwa razy. Druga recenzja znalazła 15 błędów; wszystkie poza dwoma drobnymi (niżej) są
  naprawione i mają sprawdziany.

## Czego nikt jeszcze nie sprawdził

- **Żaden wydruk.** Wymiary otworów (4,9 mm; krzyż 4,95 × 1,95 mm) są z pamięci plus zapas na druk. Pierwsza rzecz do
  zrobienia: Ustawienia → Dopasowanie otworów → Zapisz próbkę Technic, wydruk, przymiarka prawdziwym kołkiem i osią.
- **Plik 3MF w Bambu Studio.** Powstaje poprawne archiwum, ale nikt go tam nie otworzył.
- **Prawdziwe zapytanie do Claude'a.** Rozmowa, poprawki i przyjmowanie części działają na udawanych odpowiedziach;
  jakość części, które naprawdę zaprojektuje Claude, wyjdzie dopiero z kluczem.
- **Windows.** Wszystko uruchamiano na Macu.
- **Drukowane kołki i osie** („Drukuj” przy łącznikach) to pierwsza przymiarka kształtu, bez próby.

## Decyzje podjęte bez pytania

1. **Trzeci tryb „Pokręć”** w pastylce (makieta miała dwa). Główny przycisk zmienia się z trybem: Losuj / Kręć / Zapisz 3MF.
2. **Kadłub**: otwory od spodu tylko dwa (do stania na kołkach), a dwa środkowe otwory w boku nie istnieją — inaczej
   otwory pionowe i poziome przecinałyby się w tej samej ściance.
3. **Części LEGO jako własne przepisy**, bez pobierania biblioteki LDraw (jej licencji nie sprawdzaliśmy). Zębatki są
   tylko „z pudła”, nie do druku.
4. **Koła mają płaski spód** (felga wystaje tylko na zewnątrz), żeby drukowały się na boku bez podpór.
5. **Części w trzech odcieniach szarości** (kadłub, nadbudowa, dodatki) i osobny odcień dla LEGO — inaczej pojazd zlewał
   się w jedną bryłę.
6. **Oficjalna biblioteka Anthropic** (`@anthropic-ai/sdk`, Apache 2.0) jako zależność npm procesu głównego, model
   `claude-opus-5-5`. To pierwsza zależność npm w rodzinie poza Electronem.
7. **Model niesie przepisy użytych części od Claude'a**, żeby plik otwierał się i na Macu, i na Windows.
8. **Skróty**: 1 / 2 / 3 tryby, R / M / D / G czynności części, spacja Kręć–Stop, ⌘E / Ctrl+E zapis 3MF.
9. **„Lista do kupienia”** kopiuje tekst do schowka; „Materiał” to szacunek dla PLA (dwie ścianki i 15% wypełnienia).

## Znane braki

- Napęd, silniki i sterowanie (krok 10) — nieruszone, zgodnie z briefem.
- Pętle mechaniczne (drążek kierowniczy, dźwignie) — format ma na nie miejsce, mechanika jeszcze ich nie liczy.
- Belka luźno na osi nie obraca się w „Pokręć” jako ramię; kręcą się tylko osie z tym, co na nich siedzi na sztywno,
  oraz wieżyczka i śmigło.
- Oś przechodząca przez bryłę innej części nie daje ostrzeżenia (kolizje liczą tylko części, nie łączniki).
- Błędy sprawdzianu części od Claude'a są w okienku tylko po polsku, także w angielskim interfejsie.
- Kolizje liczone są z pudełek prostych brył — przy częściach obróconych o dowolny kąt (na wieżyczce) mogą się mylić.
- Losuj nie używa części LEGO ani mechanizmów.
- Tabela programów w `rodzina/claude/CLAUDE.md` nie ma jeszcze Klocków — to plik Michała; propozycja wiersza:
  `| Klocki | pojazdy i mechanizmy z drukowanych części i LEGO Technic | Claude/klocki, michallenczewski/klocki | Claude Code |`
