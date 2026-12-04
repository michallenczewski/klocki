# Rano 4.12.2026 — co powstało w nocy

Pracowałem według polecenia `projekt/polecenie-dla-claude.md`: żadnych nowych rodzajów maszyn ani części, za to
doprowadzenie do końca tego, co jest. Wszystko zapisane i wypchnięte (`7b13f9d`, `bc50466`). Nowej wersji nie wydawałem.

## 1. Zawieszenie z prawdziwych części LEGO (punkt 1 polecenia — zrobiony)
Wymyślony „wahacz ze sprężyną” zniknął z półki. Zamiast niego jest to, co budują ludzie z Technic: **zwykła belka na
jednym kołku + amortyzator LEGO** (6,5 → 731c01, 9,5 → 2909c03; numery z BrickLink). Amortyzator jest na półce „Ruch”.
W jeździe belka naprawdę się ugina, a amortyzator nie pozwala jej wyjść poza swój skok.

Przebudowane maszyny (zrzuty w tym folderze):
- **monster truck** — każde koło osobno, belka L na osi napędowej, amortyzator poziomo nad łańcuchem (`monster-truck.png`),
- **czołg** — koło jezdne na zagiętej belce, amortyzator nad ścianą (`czolg.png`),
- **wózek na korbę** — belka w poprzek z dwoma pionowymi amortyzatorami (`wozek.png`),
- **auto** — wahliwa przednia oś z dwoma pionowymi amortyzatorami, skręca razem z kołami (`auto.png`),
- **ciągnik i kombajn** — wahliwa oś z dwoma amortyzatorami w kształcie litery Λ.

Wyniki prób (10 s jazdy po torze „Na boki”): monster truck 5,8 m, auto 5,6 m, ciągnik 1,8 m, wózek 1,2 m, czołg 0,4 m,
kombajn 0,4 m — żaden się nie przewraca, ugięcie belek od 1° do 5°. Przegląd: 303 maszyny bez kolizji.
Stare pliki z wahaczem dalej się otwierają.

## 2. Zestaw „do zbudowania w realu” (punkt 2 — w większości)
- W trybie **Do druku** pod każdym klockiem i łącznikiem jest **numer LEGO** (`druk-monster.png`). Numer niepewny ma „?”
  i dopisek „sprawdź przed zakupem”. Łańcuch liczony w ogniwach (3711): monster truck potrzebuje 76.
- **„Lista do kupienia”** kopiuje: numer, nazwę, liczbę sztuk — do wklejenia w BrickLink / Allegro.
- Wiersz **Materiał** mówi „PETG”, gdy drukujesz zębatki, osie albo kołki, inaczej „PLA”.
- Wydruk kalibracyjny otworów był już wcześniej (Próbka w ustawieniach).

## 3. Pętla zabawy (punkt 3 — pierwsza wersja)
W **Jedź** pod paskiem torów jest karta z **trzema gwiazdkami**: za 30 cm, 1 m i 2 m drogi, i z **rekordem** maszyny
na tym torze (`jedz-monster-boki.png`). Gdy maszyna się przewróci, utknie albo wpadnie w dziurę, karta mówi zwykłymi
słowami, co poprawić, i ma przycisk **„Popraw maszynę”** — wraca do budowania (`auto-szczelina.png`).
Progi dobrałem z pomiaru 32 maszyn: maszyny kroczące na przeszkodach przechodzą zwykle 15–45 cm, więc pierwsza
gwiazdka jest osiągalna dla każdej, a trzecia jest wyzwaniem.

To większa zmiana wyglądu zrobiona bez makiety (pozwoliłeś decydować samemu) — **do Twojej oceny**.

## Czego nie sprawdziłem / co jest przyjęte
- Skok amortyzatora (1 moduł) i jego długość po ściśnięciu — z danych, nie z pomiaru. **Do zmierzenia na klocku.**
- Liczba ogniw łańcucha — z rachunku (jedno ogniwo na ząb), nie z prawdziwego łańcucha.
- 14 części nie ma pewnego numeru LEGO (m.in. cienkie belki 2–4, łącznik kątowy, narożnik, bęben, koła — numery kół
  niepewne). Siłownik ma jeden numer dla wszystkich skoków — prawdopodobnie źle dla części z nich.
- Auto skręca teraz trochę mniej niż przed przebudową (koła ok. ±17° zamiast ±28°): blokują je koła o narożniki.
- Rekord dzielą wszystkie maszyny bez nazwy (wylosowane, niezapisane).
- W pomiarze kilka maszyn nie rusza z miejsca na żadnym torze (helikopter-potwór, łódź-pająk, koparka, dźwig,
  wiatrak, podnośnik). Większość to maszyny „pracujące w miejscu”, ale **dwunożny robot idzie tylko ok. 6 cm**
  na każdym torze — do sprawdzenia.

## Kierunki rozwoju — moja ocena (z researchu `projekt/research-technic-i-druk-2026-12.md`)
1. **Najpierw: pętla zabawy dla Stefana** — zadania na torach (przewieź ładunek, wjedź na schody), żeby miał cel.
   Dzieci w grach budowlanych potrzebują wyzwań; działający mechanizm to to, czego nie ma BrickLink Studio.
2. **Jedna maszyna przez pełną drogę w realu**: lista części → druk na P1S → złożenie → poprawki w katalogu.
   Proponuję monster trucka albo wózek na korbę (mało części, widać zawieszenie).
3. **Druk 3D jako uzupełnienie, nie główna rzecz**: zębatki o nietypowej liczbie zębów, koła, części, których brakuje
   w pudle — PETG, kalibracja luzu na P1S.
4. Dopiero potem: dyferencjał ze skrętem, nowe maszyny, otoczenie toru.

Pytanie na rano: czy karta z gwiazdkami ma zostać w tej formie, czy wolisz najpierw makietę innego wyglądu?
