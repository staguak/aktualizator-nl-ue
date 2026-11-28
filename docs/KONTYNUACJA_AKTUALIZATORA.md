# Kontynuacja publicznego aktualizatora NL i UE

## Punkt startu

- Repozytorium `staguak/aktualizator-nl-ue`, [gałąź robocza](https://github.com/staguak/aktualizator-nl-ue/tree/codex/verification-public-updater-20261119) i [roboczy PR #24](https://github.com/staguak/aktualizator-nl-ue/pull/24).
- PPP Rewizja `4f8aa520f42b2ebdc1fa4094de679024c98057c8` zawiera szybsze renderowanie grafik, komunikaty etapów i ograniczenie pamięci walidacji. Zaliczyły ukierunkowane testy Node, kontrola typów, GitHub Actions i SonarCloud. Ponowna walidacja zachowała wszystkie SHA-256 z BASE (3 105) i UPDATE (7 059). Pełna próba danych przeszła na rewizji `5f7d5a0`, naprawiającej indeksowane zapytania CELEX. [GitHub Actions](https://github.com/staguak/aktualizator-nl-ue/actions/runs/46070748973) · [SonarCloud](https://sonarcloud.io/dashboard?id=staguak_aktualizator-nl-ue&pullRequest=24)
- PPP Ostatnio odczytany produkcyjny `main` to `c1d52642047ca18de58f4bde3e855931e705bb40`, a `dane` to `824aca70944604b5499e47c0c27dcf0dd7bfe689`. Zmiany aplikacji były publikowane do roboczego PR.
- PPP Pełne BASE i UPDATE uzyskały COMPLETE dla NL i UE w tej samej lokalnej operacji `202611272055` i na tym samym SHA `5f7d5a0`. Główny proces zapisał oba wykazy i zakończył się kodem 0. BASE obejmuje 3 105 plików, a UPDATE 7 059.
- PPP Preflight potrafi potwierdzić bezpośrednie grafiki z audytowanego indeksu odpowiedzią 304 przy zweryfikowanych bajtach w cache. Dla katalogu BWB SRU 2.0 potrafi porównać SHA-256 krótkiej odpowiedzi 200 przy braku walidatorów. Jedno zastępstwo językowe po udokumentowanym 404 może przejść preflight przy zgodności obu zachowanych oryginałów. Grafiki pochodne i przypadki bez pełnego dowodu wracają do pełnego audytu.
- PPP Błędny adres lub niedozwolone nagłówki w dowodzie wcześniejszego żądania zwracają teraz `UNKNOWN` i przekazują przebieg do pełnego audytu. Sprawdzenie wstępne kończy się przed pierwszym żądaniem i bez zapisu `preflight.json`.
- PPP `7d67724` obsługuje potwierdzone ponowienie warunkowe XHTML CELLAR. Żądanie po powtarzającym słaby ETag HTTP 200 wymaga odpowiedzi 304 z odpowiadającym silnym ETag i tą samą datą. Na urzędowej próbce potwierdzono 728 unikatowych żądań źródłowych UE z zapisanej migawki.
- PPP Porównanie publikacyjne WTI pomija zmianę `technicalId`, który zależy od sumy pliku źródłowego. Próba na zapisanych wynikach zachowała wykrycie zmiany oficjalnych pól w `BWBR0001937` i pominęła cztery zmiany wyłącznie techniczne.

## Następne zadanie

Dokończ rozgrzaną próbę `202611281957` na `c0cb0ed`. Niezależny audyt BASE obejmujący grafiki zwrócił COMPLETE dla 23 aktów NL i 63 pozycji UE. Stan głównej walidacji i punkt przerwania podano w ostatnim wpisie dziennika.

Jeśli zachowany katalog jest dostępny, uruchom `bash /workspace/scratch/akt-accept-20261128-e4IUWx/resume.sh` w przyznanym bloku pracy i zapisz wyjście przez `tee`. Skrypt chroni rewizję, zakres i identyfikator operacji. Kolejny świeży przebieg uruchom na bieżącym SHA kodu z osobnym zapisem czasu etapów i pamięci. Do pełnego szybkiego `NO_CHANGE` wykorzystaj następnie zweryfikowaną migawkę z właściwego dnia.

PPP Na zamrożonych wynikach `5f7d5a0` zapisano i odczytano dwie lokalne migawki. Puste `dane` przyjęło jeden commit `46f6849` z 7 112 wpisami w wykazie plików. Kopia istniejącego `dane` przyjęła jeden commit `c055a0a` z 7 480 wpisami. Zachowano rozmiary obu folderów i zweryfikowano bajty historycznych plików Markdown. Szczegóły są w dzienniku.

**PPP Usunięto przyczynę timeoutów katalogu CELLAR.** Wyszukiwanie wiąże identyfikatory CELEX jako `xsd:string` i używa indeksowanych relacji aktów podstawowych, konsolidacji i spraw. Ten sam typ jest używany przy odczycie reprezentacji dokumentu (WEMI). Katalog produkcyjnego selektora odpowiedział dla 65/65 pozycji UE, z medianą 530 ms i maksimum 1 393 ms. Zawierał wszystkie 98 wystąpień dokumentów z opublikowanego manifestu `824aca7`. Porównanie dotyczy tożsamości dokumentów. Odbiór pełnej treści, źródeł, kwalifikacji czasowej i języków wymaga ukończonego audytu obu faz. Pomiary zachowano w `/workspace/scratch/akt-indexed-20261127-UEGcbX/comparison.log`.

**Zapisane wyniki próby.** Kopia `/workspace/scratch/akt-indexed-full-20261127-JuXawt/checkout` zawiera oba `verified.json` w `aktualizator-ph/.public-state/base` i `aktualizator-ph/.public-state/build`. `block3.log` zawiera wynik głównego procesu. Użyto rewizji `5f7d5a0`, operacji `202611272055`, BASE na 1.01.2025 oraz UPDATE do 27.11.2026.

1. Zapewnij czysty, izolowany checkout i zależności według sekcji lokalnego budowania w [README](../README.md). W `aktualizator-ph/` uruchom publiczne wejście `node --import tsx src/github-build.ts` w trybie `LAW_PUBLIC_INITIALIZE=true` po ustawieniu wymaganego interpretera i zależności XML. Proces ma działać bez tokenów GitHub i poświadczeń Drive. Zapisz SHA, zakres, log i ścieżkę do dowodów. Dla powtórki historycznego scenariusza zapisano BASE na 1.01.2025 i UPDATE na 19.11.2026. Przy bieżącej próbie odnotuj rzeczywiście użyte daty.
2. Wymagaj niezależnego PASS dla obu modułów w obu fazach. Zanotuj tożsamość wersji, kompletność historii i SHA-256. Połącz i odczytaj pełną migawkę w lokalnym Git z dokładną dzierżawą refa. Sprawdź osobne progi bajtów dla NL i UE przy aktualizacji istniejącej bazy. Awaria którejkolwiek fazy nie może przesunąć refa.
3. PPP Sprawdzono żywą ścieżkę jednego zastępstwa graficznego dla `01992L0058-20190726`. Publiczny tryb przyrostowy zapisał dowód źródłowego XHTML i grafiki FR. Oba żądania warunkowe potwierdziły zgodne bajty przez 304, a pierwotna grafika EN nadal zwracała 404. Sprawdzenie obejmuje jeden przypadek zastępstwa. Do odbioru pozostaje pełny `NO_CHANGE` na całej bazie.

## Po tych zadaniach

- Dokończyć szybkie sprawdzanie grafik pochodnych i pełny `NO_CHANGE` na świeżych urzędowych odpowiedziach. Przy dowiedzionym braku zmian sprawdzić identyczny HEAD i wyłączność `wait.md`. PPP Regresja granicy dnia sprawdza przejście do pełnego audytu bez dowodu `NO_CHANGE`.
- PPP Odpowiedzi 200 zatwierdzonych katalogów CELLAR mogą potwierdzić zgodność SHA-256. Dla XHTML `32003L0088` w EN problem z odpowiedzią 200 rozwiązano ponowieniem z silnym ETag, a przypadki bez zgodnego 304 nadal kierują do pełnego audytu. W świeżej próbie na migawce poprzedniego dnia BWB zwrócił nowe walidatory manifestu i WTI `BWBR0005290`. Do odbioru pełnego szybkiego `NO_CHANGE` potrzebna jest kompletna migawka z aktualnego dnia i zgodne urzędowe odpowiedzi obu modułów.
- Zweryfikować pełną matrycę terytorialną i przypadki dat z [§3–4 specyfikacji](SPECYFIKACJA_AKTUALIZATORA_NL_UE.md). `APPLICABILITY_UNKNOWN` zachowuje dokument i pozostaje odrębną miarą jakości.
- Domknąć porównanie 75 historycznych wyjątków językowych, zimny start, kompatybilność odbiorców i kontrolowany odbiór CI. Do migracji produkcyjnej mogą być potrzebne odrębne decyzje ze specyfikacji.

## Punkty w kodzie

| Obszar | Pliki w `aktualizator-ph/` |
|---|---|
| Fazy, wejście i publikacja | `src/github-build.ts`, `src/public-build-phases.ts`, `scripts/public_github.py`, `scripts/public_corpus.py` |
| Warunkowy dowód źródeł i grafik | `src/public-preflight.ts`, `src/source-cache.ts`, `src/sru.ts`, `src/official-image-source.ts`, `src/eu-image-resolver.ts` |
| Dobór i audyt prawa | `src/eu-provider.ts`, `src/eu-applicability.ts`, `src/eu-dates.ts`, `scripts/verify_official_output.py` |

Gdy zamkniesz punkt, popraw ten plik i dziennik. Szczegółowe kryteria C01–C11 i U01–U12 są w [specyfikacji](SPECYFIKACJA_AKTUALIZATORA_NL_UE.md).
