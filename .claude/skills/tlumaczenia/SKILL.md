---
name: tlumaczenia
description: Jak dodać napis do Klocków, żeby działał po polsku i po angielsku. Używaj przy każdym nowym albo zmienionym napisie, także w katalogu części.
---

# Tłumaczenia

1. W kodzie: `_t('Polski tekst')` (polski tekst jest kluczem). W HTML: `data-t` dla napisu, `data-tip` dla podpowiedzi, skrót osobno w `data-key`. Liczebniki: `_ile(n, 'element', 'elementy', 'elementów')`.
2. Nazwy części, parametrów i opcji z katalogu też tłumaczy `_t` — dopisz je do słownika.
3. Dopisz krótkie, naturalne tłumaczenie do `renderer/lang/en.js`.
4. Język zmienia się bez ponownego uruchamiania, więc napisów nie zapamiętuj w stałych — twórz je przy pokazywaniu.
5. Uruchom `~/.local/node/bin/node scripts/tlumaczenia.mjs`. Wynik ma zaczynać się od „W porządku”.
6. Skróty zapisuj jako `mod+shift+S` — `keyText` pokaże ⇧⌘S na Macu i Ctrl+Shift+S na Windows.
