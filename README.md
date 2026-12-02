# Klocki

Program do składania pojazdów i mechanizmów z drukowanych części i klocków LEGO Technic. Wszystkie otwory są zgodne
z Technic, więc wydrukowane części łączą się kołkami i osiami z prawdziwymi klockami.

Stan: szkielet (wersja 0.1) — kadłuby i koła na osiach, parametry, cofanie, zapis i otwieranie modeli `.klocki`.

- Uruchomienie z kodu: `npm start` (albo Electron z folderu Modo, patrz `CLAUDE.md`).
- Wersja w przeglądarce do testów: `node scripts/serve.mjs` → http://localhost:8774
- Sprawdziany: `node scripts/sprawdzian-katalog.mjs`

Opis budowy programu: `ARCHITEKTURA.md`. Zakres i kolejność pracy: `WYTYCZNE-klocki.md`.

Na Macu program jest podpisany tylko „ad-hoc” (bez konta Apple Developer): przy pierwszym uruchomieniu kliknij
program z wciśniętym Ctrl, wybierz „Otwórz” i potwierdź.

Licencja MIT.
