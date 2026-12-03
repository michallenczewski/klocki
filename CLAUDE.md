# Klocki — wskazówki dla asystenta

Klocki to piaskownica LEGO Technic z katalogiem części do druku 3D i własnymi częściami projektowanymi przez Claude'a:
Stefan (z Michałem) buduje w niej maszyny i mechanizmy, a brakujące części drukuje na Bambu P1S. Tu są tylko zasady. Procedury krok po kroku są w umiejętnościach
(`.claude/skills/`), stali pomocnicy w `.claude/agents/`, budowa programu w `ARCHITEKTURA.md` — wczytuj je, gdy zadanie
ich dotyczy. Zasady wspólne dla programów Michała są w `../rodzina/claude/CLAUDE.md`. Zakres, kierunek i kolejność pracy:
`WYTYCZNE-klocki.md` (brief, uzgodniony 2 grudnia 2026).

## Współpraca

- Program nazywa się Klocki (wcześniej roboczo „Pojazdy”, „Blocki”). Pliki modeli mają rozszerzenie `.klocki`, repozytorium to `michallenczewski/klocki`.
- Kierunek (3.12.2026): Technic jest podstawą konstrukcji, części drukowane dodatkiem, mechanizmy mają być złożone. Miarą jest to, co ludzie naprawdę budują z Technic. Wygląd „Hala” (`projekt/makiety/`) jest kierunkiem, nie sztywnym projektem; większe odstępstwo najpierw pokaż Michałowi.
- Interfejs ma być zrozumiały dla bystrego dziecka, które czyta, i wyglądać dorośle: mało napisów, zwykłe słowa („oś”, „zębatka”), bez żargonu.
- Zakres: nie modeler (Modo), nie slicer (Bambu Studio), bez swobodnego rzeźbienia. Fizyka tylko prosta, do jazdy po torze.

## Jak pracujemy

- Zmiana w oknie: `test-w-przegladarce`, a wygląd także `rodzina-interfejs`.
- Zmiana w katalogu części, w składaniu, mechanice, brylach, druku, rozmowie z Claude'em, w plikach albo w procesie głównym: `sprawdziany`.
- Zgłoszony błąd najpierw staje się przypadkiem w sprawdzianach, potem go naprawiamy.
- Nowy napis (także nazwa w katalogu): `tlumaczenia`.
- Większą zmianę daj przed zapisem pomocnikowi `recenzent`.

## Zasady kodu

- **Wszystko jest LEGO Technic.** Program liczy w jednostkach LDraw (1 = 0,4 mm, moduł M = 20); zaczepy leżą w rastrze co pół modułu. Ściana z otworem ma grubość modułu, wymiar zewnętrzny to wielokrotność modułu minus luz 0,8 mm.
- **Przepis części to dane, nigdy kod.** Wyrażenia liczy własny kalkulator (`katalog.js`); żadnego `eval`, `Function` ani wstawiania HTML z katalogu (ikony budujemy sami z listy dozwolonych kształtów). Dotyczy to szczególnie części od Claude'a.
- **Element jest niezależny.** Jego parametry dotyczą tylko jego samego; położenie wynika zawsze z zaczepu rodzica — w pliku nie ma liczb bezwzględnych. Kołki i osie są zwykłymi elementami modelu.
- **Program ostrzega, nie zabrania.** Zmiana, która psuje dopasowanie, zostaje, a element świeci na czerwono z wyjaśnieniem.
- Zmieniasz format `.klocki`? Podnieś `WERSJA` w `model.js` i zadbaj o stare pliki.
- Program nie gubi pracy: nie porzuca niezapisanych zmian ani nie nadpisuje plików bez pytania.
- Widok 3D: milimetry, oś Z w górę; rysuje tylko po zmianie (`viewer.redraw()`). Nawigacja jak w Modo (tabela w `ARCHITEKTURA.md`).
- Dostęp do systemu ma tylko `main.js`; okno używa `window.api` z `preload.js`. Każda funkcja mostu ma odpowiednik w `renderer/web-api.js`.
- Domyślny język to polski; każdy napis przechodzi przez `_t`. Każda funkcja, którą da się sprawdzić bez myszy, ma polecenie w `window.klockiTest`.
- Nie pokazujemy przycisków, które jeszcze nic nie robią.
- **Klucz API Claude** wpisuje wyłącznie Michał. Żyje tylko w procesie głównym (zaszyfrowany przez system) i nie wraca do okna; nie loguj go i nie wysyłaj nigdzie poza API Anthropic. Zapytania idą oficjalną biblioteką `@anthropic-ai/sdk`.
- Mechanizm liczymy z połączeń (wirniki, zazębienia, pętle z dźwigni), bez sił. Kręcenie nie jest krokiem cofania.
- Bryły liczy wątek (Manifold); okno najpierw pokazuje podgląd. Zgodę CSP na WebAssembly ma tylko wątek.
- Gotowe modele powstają skryptem `scripts/gotowe-modele.mjs` — po zmianie katalogu albo formatu uruchom go ponownie.

## Biblioteki i licencje

- Klocki mają licencję MIT. Kod można brać z Majstra, Gapy, Blata i Kajetu (MIT); z Modo i Rysia (GPL) tylko biblioteki zewnętrzne zgodnie z ich licencjami. **Bez OpenSCAD.**
- Zewnętrzne: three.js (MIT), Manifold (Apache 2.0), fflate (MIT), fonty Geist (OFL) w `renderer/vendor/`; `@anthropic-ai/sdk` (Apache 2.0) jako zależność npm procesu głównego. Biblioteki LDraw jeszcze nie używamy — przed użyciem sprawdzić licencję.
- Node.js na Macu Michała jest w `~/.local/node/bin`. Electron: `../modo/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron`.
