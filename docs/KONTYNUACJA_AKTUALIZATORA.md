# Co zostało do zrobienia

**Stan sprawdzony 3 grudnia 2026.** Produkcyjny przebieg na `eca25a8` zapisał na gałęzi `dane` oba BASE dla początku zakresu 2025-01-01. Data utworzenia obu to 2026-12-03. Audyt UPDATE zakończył się wynikiem `OUTPUT_INCOMPLETE` na etapie `INDEPENDENT_AUDIT`. Brakuje katalogu `AKTUALNE/`. [Przebieg 47058061636](https://github.com/staguak/aktualizator-nl-ue/actions/runs/47058061636)

## Do ukończenia publikacji

1. Ustal z końcowego raportu UPDATE, którego modułu i źródła dotyczy brak. Sprawdź przyczynę w selektorze, pobieraniu lub audycie wskazanego źródła. Zachowaj warunek kompletności publikacji.
2. Po usunięciu przyczyny ponów przebieg w Actions dla tego samego początku zakresu. Aktualizator powinien użyć zapisanych BASE, odtworzyć z nich cache i wykonać UPDATE.
3. Potwierdź niezależny wynik COMPLETE dla NL i UE, końcową datę zakresu i obecność `AKTUALNE/NL/` oraz `AKTUALNE/UE/` na `dane`. Porównaj identyfikatory drzew Git obu katalogów BASE sprzed i po UPDATE.

## Pozostałe kryteria odbioru

- Sprawdź odtworzenie z pustym cache oraz odczyt nowego układu przez odbiorców.
- Potwierdź pełny `NO_CHANGE` dla tego samego zakresu i niezmienionych źródeł, także dla grafik pochodnych. Oczekiwany wynik to ten sam HEAD gałęzi `dane` i artefakt `wait.md`.
- Domknij przypadki granicznych dat, stosowalności terytorialnej i porównanie 75 historycznych wyjątków językowych. Szczegóły pozostałych kryteriów i decyzji są w tabelach C01–C11 i U01–U12 w [§11 specyfikacji](SPECYFIKACJA_AKTUALIZATORA_NL_UE.md).
