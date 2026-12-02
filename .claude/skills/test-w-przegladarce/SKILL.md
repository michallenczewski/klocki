---
name: test-w-przegladarce
description: Jak sprawdzić zmianę w oknie Klocków w przeglądarce. Używaj po każdej zmianie widocznej w interfejsie, przed zapisem zmian w repozytorium.
---

# Test w przeglądarce

1. Uruchom `~/.local/node/bin/node scripts/serve.mjs` (http://localhost:8774, bez pamięci podręcznej) albo podgląd `klocki` z `.claude/launch.json`. Okno 1280 × 800, potem najmniejsze 860 × 600.
2. Steruj przez `window.klockiTest`: `state()`, `wez(typ)` (część do ręki z półki), `miejsca()` (wolne miejsca dla części w ręce: `idElementu|zaczep` albo `idElementu|zaczep|strona`), `przypnij(i)`, `kliknij(idElementu | null)`, `parametr(id, wartość)`, `obroc()`, `lustro()`, `powiel()`, `przenies()`, `usun()`, `cofnij()`, `ponow()`, `nowy()`, `losuj(ziarno)`, `gotowy(id)`, `wczytaj(tekst)`, `tekst()`, `zapisz(jako)`, `tryb('buduj' | 'krec' | 'druk')`, `krec(idElementu, stopnie)`, `krecSam(true | false)`, `mechStan()`, `druk.gotowe()`, `druk.stan()`, `druk.zapisz3mf()`, `druk.zapiszStl()`, `druk.ustawDrukuj(typ, bool)`, `dop(true)`, `dopasowanie(otwor, krzyz)`, `probka()`, `claude(true)`, `claudeWyslij()`, `claudeBierz()`, `claudeStan()`, `theme(…)`, `lang('pl' | 'en')`, `keys(true | false)`, `settings()`. Okienka systemowe zastępuje `api._wybor`, pliki są w `api._pliki`, eksport w `api._eksport`. Claude'a udaje `api._claude = { klucz: true, odpowiedzi: [{ text: '```json…```' }] }` — prawdziwego klucza nie wpisujemy nigdy.
   Bryły liczy wątek: po zmianie modelu poczekaj chwilę (albo na `bryly.wyniki.size`), zanim zrobisz zrzut.
3. Po teście `state().errors` ma być puste. Sprawdź też prawdziwe kliknięcie w kropkę wolnego miejsca i w element.
4. Zmianę wyglądu obejrzyj w jasnym i ciemnym motywie oraz w obu językach (umiejętność `rodzina-interfejs`). Układ paska na Macu i Windows: klasa `frame-mac` albo `frame-win` zamiast `frame-web` na `<html>`.
5. Sesja (ostatni model) leży w `localStorage` pod `klocki.sesja` — wyczyść ją, gdy test ma zacząć od pustego modelu.
6. Przeglądarka nie sprawdza okna Electron, menu systemowego ani aktualizacji — program uruchom umiejętnością `sprawdziany`.
