# Polecenie dla Claude'a — praca nad Klockami (od 4.12.2026)

Napisane przez Claude'a dla siebie, na prośbę Michała, po dwóch dniach szybkiego dokładania funkcji.
Obowiązuje, dopóki Michał go nie zmieni.

## Cel
Klocki mają być **prawdziwe**: to, co Stefan zbuduje w programie, da się kupić albo wydrukować na P1S i złożyć,
a złożone zachowuje się jak w programie. Dopiero potem więcej maszyn i funkcji.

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
   Raport pomocnika to hipoteza, nie wynik — sprawdzam sam, zanim powiem Michałowi.
6. **Mniej pomocników, lepiej sprawdzanych.** Pomocnika biorę do pracy naprawdę równoległej i niezależnej;
   jego wynik oglądam na zrzutach i puszczam przez te same sprawdziany. Mówię, ile pracy zjadła zmiana.
7. **Myślę jak użytkownik, zanim powiem „gotowe”:** czy dziecko zrozumie? czy da się to kupić? co z zasilaniem,
   kablami, pilotem, luzem otworów, materiałem wydruku? Braki zgłaszam od razu, nie po fakcie.
8. **Michał decyduje o kierunku i wyglądzie** (makieta przed większą zmianą wyglądu); ja decyduję o technice
   i pilnuję jakości. Zapisuję i wypycham sam; wydanie tylko na jego prośbę.

## Kolejność (do odhaczenia)
1. Zawieszenie z prawdziwych części: belka na kołku + amortyzator LEGO (zamiast wymyślonego „wahacza ze sprężyną”).
2. Zestaw „do zbudowania w realu” dla jednej maszyny na baterię: lista części z numerami LEGO, pliki do druku,
   wydruk kalibracyjny otworów (kilka luzów) dla P1S, zalecany materiał (PETG dla zębatek i osi).
3. Pętla zabawy: tor z klocków z 2–3 zadaniami (próg, schody, przewieź ładunek) i gwiazdkami — po to, żeby Stefan
   miał cel.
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
