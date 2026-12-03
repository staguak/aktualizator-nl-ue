# Co zostało do zrobienia

**Stan sprawdzony 3 grudnia 2026.** [Przebieg UPDATE](https://github.com/staguak/aktualizator-nl-ue/actions/runs/47180016830) dla zakresu 2025-01-01–2026-12-03 zakończył się wynikiem COMPLETE dla NL i PARTIAL dla UE. Oba wpisy `FORMEX_REJECTED` dotyczą dokumentów `02004R0883-20261101` i `02009R0987-20261101`. Odtworzono błąd `SCHEMA_REQUIRED`: oba pakiety deklarują Formex 6.02.4 z 2026-07-21. Po dodaniu oficjalnego schematu wszystkie cztery pliki XML przeszły walidację offline.

## Do ukończenia publikacji

1. Sprawdź CI poprawki katalogu schematów i jej obecność na `main`.
2. Po scaleniu i uzgodnieniu produkcyjnego uruchomienia ponów UPDATE dla zakresu 2025-01-01–2026-12-03. Identyfikatory drzew na `dane` sprzed UPDATE to `a43474610a9e6b80875e529b7ff26b78ab674ca1` (BASE/NL) i `4f92b78047440e2a6106580f6263880985eaeff4` (BASE/UE).
3. Potwierdź niezależny wynik COMPLETE dla NL i UE, końcową datę zakresu i obecność `AKTUALNE/NL/` oraz `AKTUALNE/UE/` na `dane`. Porównaj identyfikatory drzew Git obu katalogów BASE sprzed i po UPDATE.

## Pozostałe kryteria odbioru

- Sprawdź odtworzenie z pustym cache oraz odczyt nowego układu przez odbiorców.
- Potwierdź pełny `NO_CHANGE` dla tego samego zakresu i niezmienionych źródeł, także dla grafik pochodnych. Oczekiwany wynik to ten sam HEAD gałęzi `dane` i artefakt `wait.md`.
- Domknij przypadki granicznych dat, stosowalności terytorialnej i porównanie 75 historycznych wyjątków językowych. Szczegóły pozostałych kryteriów i decyzji są w tabelach C01–C11 i U01–U12 w [§11 specyfikacji](SPECYFIKACJA_AKTUALIZATORA_NL_UE.md).
