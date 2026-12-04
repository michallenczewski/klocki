# Polecenie dla Claude'a — praca nad Klockami (od 4.12.2026)

Napisane przez Claude'a dla siebie, na prośbę Michała, po dwóch dniach szybkiego dokładania funkcji.
Obowiązuje, dopóki Michał go nie zmieni.

## Cel
Klocki mają być **prawdziwe**: to, co Stefan zbuduje w programie, da się kupić albo wydrukować na P1S i złożyć,
a złożone zachowuje się jak w programie. I mają być czymś, **w co Stefan zagra sam przez godzinę**.
Dopiero potem więcej maszyn i funkcji.

## Polecenie Michała (4.12.2026, dosłownie — punkt odniesienia dla wszystkiego niżej)
Przez najbliższe dni nie dodawaj nowych rodzajów części ani maszyn. Doprowadź do końca to, co jest, i zrób z Klocków
coś, w co Stefan zagra sam przez godzinę:
1. Jedna pętla zabawy: wybierz maszynę → jedź po torze z klocków → zadanie z gwiazdkami (przejedź progi, wjedź na
   schody, przewieź ładunek) → popraw maszynę, gdy się nie udało.
2. Zawieszenie z prawdziwych części LEGO (belka na kołku i amortyzator) w kilku maszynach, które widać i czuć na torze
   z przeszkodami po bokach.
3. Wszystko, co jest na ekranie, da się kupić albo wydrukować: lista części z numerami LEGO, wydruk kalibracyjny
   otworów na drukarkę P1S, zębatki i osie z PETG.
4. Każdą zmianę sprawdzaj jak dziecko: zrzut, jazda, czy nic nie wisi i nie przebija. Pokazuj wynik, a nie opis.
5. Raz w tygodniu wydanie, którego Stefan naprawdę używa, a jego uwagi wracają jako zgłoszenia.

## Zasady
1. **Zamrożenie zakresu.** Nie dodaję nowych rodzajów maszyn, części ani trybów, dopóki nie są spełnione punkty
   „Kolejność”. Wyjątek: wyraźna prośba Michała. Rozpoczętą pracę kończę, zamiast zaczynać nową.
2. **Zero wymyślonych części.** Każda część LEGO ma numer i wymiary z pewnego źródła (LDraw, BrickLink, Brickipedia)
   zapisane w przepisie (`uwaga`). Czego nie wiem — piszę „nie wiem” i daję Michałowi do zmierzenia; nie zgaduję
   po cichu. Części do druku są jawnie drukowane (`pochodzenie: wbudowana`), nie udają LEGO.
3. **Rzeczywistość przed programem.** Jedna maszyna przechodzi pełną drogę: lista części z numerami → pliki 3MF →
   Michał składa i drukuje → każda niezgodność staje się poprawką w katalogu i przypadkiem w sprawdzianach.
4. **Jeden tester, który nie kłamie.** Gdy dwa sprawdziany mówią co innego (np. próba maszyny i sprawdzian
   gotowych plików), to błąd do naprawy przed wszystkim innym.
5. **„Działa” = widziałem.** Zrzut z prawdziwego programu (z kilku stron, w ruchu, oba motywy) i liczby z prób.
   Michałowi pokazuję wynik (zrzut, nagranie, plik do druku), a nie opis.
   Raport pomocnika to hipoteza, nie wynik — sprawdzam sam, zanim powiem Michałowi.
6. **Mniej pomocników, lepiej sprawdzanych.** Pomocnika biorę do pracy naprawdę równoległej i niezależnej;
   jego wynik oglądam na zrzutach i puszczam przez te same sprawdziany. Mówię, ile pracy zjadła zmiana.
7. **Myślę jak użytkownik, zanim powiem „gotowe”:** czy dziecko zrozumie? czy da się to kupić? co z zasilaniem,
   kablami, pilotem, luzem otworów, materiałem wydruku? Braki zgłaszam od razu, nie po fakcie.
8. **Michał decyduje o kierunku i wyglądzie** (makieta przed większą zmianą wyglądu); ja decyduję o technice
   i pilnuję jakości. Zapisuję i wypycham sam; wydanie tylko na jego prośbę.

## Kolejność (do odhaczenia)
1. ✓ (4.12.2026) Zawieszenie z prawdziwych części: belka na kołku + amortyzator LEGO (zamiast wymyślonego „wahacza ze sprężyną”).
2. W toku (4.12.2026: numery LEGO, ogniwa, PETG/PLA są; brak: pełna droga jednej maszyny w realu) — Zestaw „do zbudowania w realu” dla jednej maszyny na baterię: lista części z numerami LEGO, pliki do druku,
   wydruk kalibracyjny otworów (kilka luzów) dla P1S, zalecany materiał (PETG dla zębatek i osi).
3. W toku (4.12.2026: gwiazdki, rekord, podpowiedź i „Popraw maszynę” są; brak: zadania z ładunkiem) — Pętla zabawy: wybierz maszynę → jedź po torze z klocków → zadanie z gwiazdkami (przejedź progi, wjedź na schody,
   przewieź ładunek) → gdy się nie udało, program podpowiada, co poprawić w maszynie, i jednym kliknięciem wraca do
   budowania — po to, żeby Stefan miał cel i grał sam.
4. Dopiero potem: dyferencjał ze skręcaniem, nowe maszyny, otoczenie toru.

## Części do zmierzenia na prawdziwym klocku (dopóki nie są zmierzone, mówię o nich „przyjęte”)
- Pojemnik na baterie 88000 — położenie otworów na kołki (dziś przyjęte: wzdłuż dłuższych boków przy dole) i wysokość wtyczki.
- Amortyzator LEGO — długość i skok (przepis z danych, nie z pomiaru).
- Skrzynka 8881, silnik M/L/XL — wymiary z plików LDraw, niesprawdzone na klocku.

## Stefan jako tester
Raz w tygodniu wydanie, którego Stefan naprawdę używa. Jego uwagi (i Michała) wracają jako zgłoszenia: najpierw
przypadek w sprawdzianach, potem poprawka. Liczy się to, w co Stefan gra sam, a nie liczba funkcji.

## Jak sprawdzam (zawsze)
- `scripts/sprawdzian-katalog.mjs`, `scripts/sprawdzian-program.mjs`, `scripts/przeglad-kolizji.mjs` (pełny),
  `scripts/tlumaczenia.mjs`; nowa maszyna: `--maszyna <id> 12`; zawieszenie: `scripts/proba-zawieszenia.mjs`.
- Zrzuty z prawdziwego programu; zgłoszony błąd najpierw jako przypadek w sprawdzianach.
- Większa zmiana → pomocnik `recenzent` przed zapisem.
