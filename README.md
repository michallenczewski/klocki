# Klocki

Program do składania pojazdów i mechanizmów z drukowanych części i klocków LEGO Technic. Wszystkie otwory są zgodne
z Technic, więc wydrukowane części łączą się kołkami i osiami z prawdziwymi klockami.

Stan: wersja 0.1 (niewydana). Budowanie z części drukowanych i klocków LEGO z pudła (osie, belki, zębatki), tryb „Pokręć”
do oglądania mechanizmów w ruchu, widok „Do druku” z zapisem 3MF i STL, „Losuj”, gotowe modele oraz zamawianie nowych
części i modeli słowami przez Claude API (własny klucz).

- Uruchomienie z kodu: `npm start` (albo Electron z folderu Modo, patrz `CLAUDE.md`).
- Wersja w przeglądarce do testów: `node scripts/serve.mjs` → http://localhost:8774
- Sprawdziany: `node scripts/sprawdzian-katalog.mjs` (katalog, składanie, bryły, mechanika, druk) i `node scripts/sprawdzian-program.mjs` (prawdziwy program)

Opis budowy programu: `ARCHITEKTURA.md`. Zakres i kolejność pracy: `WYTYCZNE-klocki.md`.

Na Macu program jest podpisany tylko „ad-hoc” (bez konta Apple Developer): przy pierwszym uruchomieniu kliknij
program z wciśniętym Ctrl, wybierz „Otwórz” i potwierdź.

Licencja MIT.
