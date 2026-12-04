# Co zostało do zrobienia

**Stan sprawdzony 4 grudnia 2026.** [Produkcyjny UPDATE](https://github.com/staguak/aktualizator-nl-ue/actions/runs/47191126216) opublikował zakres 2025-01-01–2026-12-03. [Niezależny audyt](https://github.com/staguak/aktualizator-nl-ue/blob/1d3c924f02b65c0765f3e2246863e9651a59881a/VERIFICATION.json) potwierdził COMPLETE dla NL i UE oraz po zero nierozstrzygniętych źródeł. Na `dane` są `AKTUALNE/NL/` i `AKTUALNE/UE/`. Porównanie drzew Git przed i po UPDATE potwierdziło te same identyfikatory BASE/NL (`a43474610a9e6b80875e529b7ff26b78ab674ca1`) i BASE/UE (`4f92b78047440e2a6106580f6263880985eaeff4`).

## Pozostałe kryteria odbioru

1. [Próba NO_CHANGE](https://github.com/staguak/aktualizator-nl-ue/actions/runs/47323875306) zakończyła się PUBLISHED. HEAD zmienił się z `1d3c924` na `2892594`, brak artefaktu. Zmieniły się m.in. bajty manifestu BWB dla `BWBR0005290` i RDF CELLAR w katalogu `32009R0987`. Drzewa BASE i pliki grafik pozostały identyczne. Próba nie spełnia warunku niezmienionych źródeł. Sprawdź CI i scalenie obsługi SVG pochodnych w preflight. Następnie sprawdź pełny workflow na identycznych odpowiedziach, z tym samym HEAD i artefaktem `wait.md`; przy próbie na żywo uwzględnij zmianę dnia obserwacji.
2. Sprawdź odtworzenie z pustym cache oraz odczyt nowego układu przez odbiorców.
3. Domknij przypadki granicznych dat, stosowalności terytorialnej i porównanie 75 historycznych wyjątków językowych. Szczegóły pozostałych kryteriów i decyzji są w tabelach C01–C11 i U01–U12 w [§11 specyfikacji](SPECYFIKACJA_AKTUALIZATORA_NL_UE.md).
