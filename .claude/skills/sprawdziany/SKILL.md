---
name: sprawdziany
description: Sprawdziany Klocków — katalog, składanie, pliki i prawdziwy program. Używaj po zmianie w katalogu części, w model.js, katalog.js, macierze.js, main.js albo preload.js oraz gdy naprawiasz zgłoszony błąd.
---

# Sprawdziany

1. Zgłoszony błąd najpierw dopisz jako przypadek w `scripts/sprawdzian-katalog.mjs`, a dopiero potem go napraw. Oczekiwany wynik opisuje to, jak powinno być w LEGO Technic, a nie to, co program robi dziś.
2. `~/.local/node/bin/node scripts/sprawdzian-katalog.mjs` — wynik ma brzmieć „W porządku”. Sprawdza kalkulator wyrażeń (także odrzucanie obcego kodu), każdą część przy wartościach domyślnych, najmniejszych i największych (bryła, zaczepy w rastrze, kierunki), składanie (koła na osi, kadłub na kadłubie, kołki), ostrzeżenia, zapis i odczyt, usuwanie.
3. Nowa część w katalogu: dopisz ją do `renderer/katalog/czesci/spis.json`; sprawdzian obejmie ją sam.
4. Prawdziwy program: `../modo/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron .` z `KLOCKI_SPRAWDZIAN=1` (bez sprawdzania aktualizacji). Nie zamykaj okna Michała z niezapisaną pracą.
5. Ikony po zmianie `projekt/logo/klocki.svg`: `../modo/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron scripts/ikony.js` — oba pliki muszą być „zgodnie z wytycznymi”.
