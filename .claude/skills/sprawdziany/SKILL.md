---
name: sprawdziany
description: Sprawdziany Klocków — katalog, składanie, pliki i prawdziwy program. Używaj po zmianie w katalogu części, w model.js, katalog.js, macierze.js, main.js albo preload.js oraz gdy naprawiasz zgłoszony błąd.
---

# Sprawdziany

1. Zgłoszony błąd najpierw dopisz jako przypadek w `scripts/sprawdzian-katalog.mjs`, a dopiero potem go napraw. Oczekiwany wynik opisuje to, jak powinno być w LEGO Technic, a nie to, co program robi dziś.
2. `~/.local/node/bin/node scripts/sprawdzian-katalog.mjs` — wynik ma brzmieć „W porządku”. Sprawdza kalkulator wyrażeń (także odrzucanie obcego kodu), każdą część przy wartościach domyślnych, najmniejszych i największych (przepis, prawdziwa bryła w jednym kawałku, zaczepy w rastrze), składanie (osie, koła, kołki, obrót, lustro, przenoszenie), mechanikę (przełożenia, zęby w lukach, blokada), kolizje, Losuj i gotowe modele, druk (płyty, 3MF, STL), sprawdzian przepisu i rozmowę z Claude'em na udawanych odpowiedziach.
3. Nowa część w katalogu: dopisz ją do `renderer/katalog/czesci/spis.json`; sprawdzian obejmie ją sam.
4. Prawdziwy program: `~/.local/node/bin/node scripts/sprawdzian-program.mjs` — uruchamia Electron na osobnych, tymczasowych ustawieniach (`KLOCKI_DANE`), bez sieci, i przez port narzędzi programisty wykonuje scenariusz: adres `klocki://`, wątek brył pod CSP, mechanizm, druk, fonty, Claude bez klucza. Nie dotyka okna ani ustawień Michała.
   Po zmianie katalogu albo formatu: `~/.local/node/bin/node scripts/gotowe-modele.mjs` (gotowe modele od nowa, bez ostrzeżeń).
5. Ikony po zmianie `projekt/logo/klocki.svg`: `../modo/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron scripts/ikony.js` — oba pliki muszą być „zgodnie z wytycznymi”.

## Przegląd kolizji na prawdziwych bryłach

Po zmianie w mechanice, w maszynach (`renderer/maszyny.js`), w losowaniu albo w przepisach części uruchom
`~/.local/node/bin/node scripts/przeglad-kolizji.mjs 60` (15 gotowych maszyn i 60 losowań; każdy ruchomy zespół kręcony
osobno przez pełny obrót; kolizja to ponad 12 mm³ wspólnej objętości brył policzonych Manifoldem). Ma kończyć się
„Bez kolizji”. Zaczyna od próby kontrolnej (koło wsunięte w kadłub) — gdy jej nie widzi, przegląd jest zepsuty.

Po zmianie w sprawdzaniu kolizji (`uwagi`, `bezKolizji`), w miejscach dla części (`miejsca`) albo w przepisach części:
`node scripts/przeglad-kolizji.mjs --dodawanie [typ…]` — na każdej gotowej maszynie stawia każdą część z półki w każdym
miejscu, które okno pokazuje, i sprawdza ją na prawdziwych bryłach. Ma kończyć się „z kolizją: 0”.
Nowa albo przebudowana maszyna: `--maszyna <id> 12` (odmiany, oba napędy, kolizje, jazda, zamiana napędu).
