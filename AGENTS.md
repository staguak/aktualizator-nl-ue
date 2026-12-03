# Publiczny aktualizator NL i UE

Przy poleceniu „kontynuuj” otwórz [stan i następny krok](docs/KONTYNUACJA_AKTUALIZATORA.md). Przy konkretnym zadaniu przejdź wprost do właściwego modułu. Specyfikację przeszukuj według zagadnienia. Zachowuj bieżącą gałąź i zmiany zastane w checkoutcie; nie twórz worktree ani nie zmieniaj gałęzi bez polecenia.

- Używaj przygotowanego środowiska; odświeżanie zależności opisano w [konfiguracji Codex](docs/CODEX_ENVIRONMENT.md). Nie uruchamiaj testów jako kontroli gotowości.
- Testuj lokalnie wyłącznie obszary dotknięte zmianą; dla zmian TypeScript uruchom odpowiedni typecheck (`npm run typecheck`, dla narzędzi `npm run typecheck:tools`), dla CLI `npm run plan`. Ogranicz logi sukcesu, zachowaj kod zakończenia i pełną diagnostykę błędów; zacznij od ostatnich 50 linii, rozszerz odczyt, jeśli potrzeba.
- Po udanych testach wykonaj commit i push, jeśli pozwalają na to uprawnienia i zakres zadania. Pełny zestaw lokalny tylko na polecenie lub przy weryfikacji wydania; pełne testy CI pozostają bez zmian. Nie uruchamiaj produkcji automatycznie. Zakończ bez oczekiwania na CI.
- Proces budowania działa bez poświadczeń GitHub i Drive. Testy zapisu kieruj do lokalnego repozytorium bare. Produkcyjny zapis, harmonogram i prywatny Drive wymagają dyspozycji użytkownika.
- Po zmianie stanu zastąp wykonany krok w pliku wznowienia następnym. Logi i dane produkcyjne pozostaw poza commitem kodu.
