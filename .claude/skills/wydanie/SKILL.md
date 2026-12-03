---
name: wydanie
description: Wydanie nowej wersji Klocków z instalatorami. Tylko na wyraźną prośbę Michała.
---

# Wydanie

Wydajemy **tylko wtedy, gdy Michał o to poprosi**. Zwykłe poprawki commitujemy i wypychamy bez wydania.

1. Upewnij się, że przechodzą: `node scripts/sprawdzian-katalog.mjs`, `node scripts/sprawdzian-program.mjs`, `node scripts/przeglad-kolizji.mjs` i `node scripts/tlumaczenia.mjs` (umiejętność `sprawdziany`).
2. Podbij `version` w `package.json` (poprawki: ostatnia cyfra, nowe funkcje: środkowa) i ten sam numer w `package-lock.json` (dwa miejsca: na górze pliku i w `packages[""]`), np. `npm version <wersja> --no-git-tag-version`, a bez sieci ręcznie albo skryptem. Commit „Klocki <wersja>”, push. Gdy zmieniają się zależności, odśwież plik blokady workflowem `package-lock.json` (`gh api repos/michallenczewski/klocki/actions/workflows/lockfile.yml/dispatches -f ref=main`).
3. Uruchom budowanie:
   `gh api repos/michallenczewski/klocki/actions/workflows/build.yml/dispatches -f ref=main -f 'inputs[os]=oba'`
   (`win` albo `mac`, jeśli Michał potrzebuje tylko jednego systemu).
4. Poczekaj na koniec (`gh run list -R michallenczewski/klocki -L 1`). Workflow tworzy wydanie „Klocki <wersja>” z plikami `Klocki-<wersja>-win-x64.exe` i `Klocki-<wersja>-mac-<arm64|x64>.dmg`. Nie zmieniaj tych nazw i nie oznaczaj wydania jako szkic ani wersja wstępna, bo program przestanie znajdować aktualizacje.
5. Jeśli Michał chce instalator od razu: pobierz plik z wydania przez `gh api -H "Accept: application/octet-stream" repos/michallenczewski/klocki/releases/assets/<id>`, wyślij go w rozmowie, a na komputer z Windows zapisz do `Pobrane`.

Uwaga: wydanie dostaje oznaczenie „latest” (programy widzą je przy sprawdzaniu aktualizacji) dopiero wtedy, gdy są w nim instalatory dla Windows i obu Maców. Przy budowaniu jednego systemu (`os=mac` albo `os=win`) nowa wersja zostaje niewidoczna dla programów, dopóki nie zbuduje się drugi system.
