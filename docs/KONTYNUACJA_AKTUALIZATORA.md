# Kontynuacja publicznego aktualizatora NL i UE

## Punkt startu

- Repozytorium `staguak/aktualizator-nl-ue`, [gałąź robocza](https://github.com/staguak/aktualizator-nl-ue/tree/codex/verification-public-updater-20261119) i [roboczy PR #24](https://github.com/staguak/aktualizator-nl-ue/pull/24).
- PPP Ostatni zweryfikowany commit kodu aplikacji to `5a43645181fb08a9ffd47afb60895eedcfab01f1`. Weryfikuje urzędowe katalogi CELLAR bez walidatora HTTP. Zaliczyło 16 ukierunkowanych testów Node, 90 testów Python, kontrola typów, GitHub Actions i SonarCloud. Próba pełnych danych zachowuje rewizję `5f7d5a0`, naprawiającą indeksowane zapytania CELEX. Wynik jest w dzienniku. [GitHub Actions](https://github.com/staguak/aktualizator-nl-ue/actions/runs/46063609577) · [SonarCloud](https://sonarcloud.io/dashboard?id=staguak_aktualizator-nl-ue&pullRequest=24)
- PPP Ostatnio odczytany produkcyjny `main` to `c1d52642047ca18de58f4bde3e855931e705bb40`, a `dane` to `824aca70944604b5499e47c0c27dcf0dd7bfe689`. Zmiany aplikacji były publikowane do roboczego PR.
- PPP Pełne BASE i UPDATE przeszły niezależne audyty w osobnych próbach. Połączone pełne wyniki pozwoliły zapisać i odczytać jedną lokalną migawkę przy pustym `dane`. Osobno pełna migracja z istniejącego `dane` przeszła lokalny odczyt. Pełny przebieg obu faz na jednym SHA pozostaje otwarty.
- PPP Preflight potrafi potwierdzić bezpośrednie grafiki z audytowanego indeksu odpowiedzią 304 przy zweryfikowanych bajtach w cache. Dla katalogu BWB SRU 2.0 potrafi porównać SHA-256 krótkiej odpowiedzi 200 przy braku walidatorów. Jedno zastępstwo językowe po udokumentowanym 404 może przejść preflight przy zgodności obu zachowanych oryginałów. Grafiki pochodne i przypadki bez pełnego dowodu wracają do pełnego audytu.
- PPP Błędny adres lub niedozwolone nagłówki w dowodzie wcześniejszego żądania zwracają teraz `UNKNOWN` i przekazują przebieg do pełnego audytu. Sprawdzenie wstępne kończy się przed pierwszym żądaniem i bez zapisu `preflight.json`.

## Następne zadanie

Dokończ próbę **pełnego BASE→UPDATE w izolacji na jednym SHA**. Wcześniejszy przebieg `202611191547` na `b49f12d` zakończył się na limicie czasu w BASE. Zapisano 23/23 aktów NL i 58/63 pozycji UE, ale po przywróceniu środowiska dawnych checkpointów w `/tmp` nie znaleziono. Jeżeli nie ma kompletnych, zgodnych checkpointów danej rewizji i konfiguracji, zacznij od nowego lokalnego przebiegu. Nie przyjmuj historycznej migawki za PASS na innym SHA. Nowa próba `202611272016` na `7408a7d` zakończyła się w BASE. NL zaliczył 23 akty. Brak zweryfikowanego katalogu CELLAR przerwał UE przed UPDATE. Lokalny log znajduje się w `/workspace/scratch/akt-full-20261127-zAmvng/build.log`, jeżeli katalog nadal jest dostępny. Powtórka na `cb5fdf5` zapisała `REQUEST_FAILED` dla `32003L0088`, `32008L0104`, `32019L1152` i `32024L2831`. NL ponownie zweryfikował 23 akty. Diagnostyka jest w `/workspace/scratch/akt-full-retry-20261127-KRKmMd/aktualizator-ph/.public-state/source-diagnostics/`, jeśli katalog nadal jest dostępny.

**PPP Usunięto przyczynę timeoutów katalogu CELLAR.** Wyszukiwanie wiąże identyfikatory CELEX jako `xsd:string` i używa indeksowanych relacji aktów podstawowych, konsolidacji i spraw. Ten sam typ jest używany przy odczycie reprezentacji dokumentu (WEMI). Katalog produkcyjnego selektora odpowiedział dla 65/65 pozycji UE, z medianą 530 ms i maksimum 1 393 ms. Zawierał wszystkie 98 wystąpień dokumentów z opublikowanego manifestu `824aca7`. Porównanie dotyczy tożsamości dokumentów. Odbiór pełnej treści, źródeł, kwalifikacji czasowej i języków wymaga ukończonego audytu obu faz. Pomiary zachowano w `/workspace/scratch/akt-indexed-20261127-UEGcbX/comparison.log`.

**Wznowienie bieżącej próby.** Dostępne są wszystkie checkpointy BASE, 23/23 NL i 63/63 UE. Niezależny audyt wyników BASE z grafikami zwrócił PASS dla obu modułów i potwierdził łącznie 3 105 plików. Stan zamrożenia fazy przez główny proces podano w ostatnim wpisie dziennika. Jeśli trwała kopia lokalna istnieje, po poleceniu kontynuacji uruchom `bash /workspace/scratch/akt-indexed-full-20261127-JuXawt/resume.sh`. Skrypt chroni rewizję `5f7d5a042fad1b249b81d447eacb62d13ea31c8d`, identyfikator `GITHUB_RUN_ID=202611272055`, lokalne `.public-state` i `.source-cache` oraz daty `LAW_RANGE_FROM=2025-01-01`, `LAW_RANGE_TO=2026-11-27`, `LAW_OBSERVED_ON=2026-11-27`. Punkt wejścia ponownie sprawdza katalog BASE i weryfikuje zgodne checkpointy przed ich użyciem. W nowym środowisku zacznij od izolowanej próby na tej samej rewizji, jeśli nie ma zgodnych checkpointów.

1. Zapewnij czysty, izolowany checkout i zależności według sekcji lokalnego budowania w [README](../README.md). W `aktualizator-ph/` uruchom publiczne wejście `node --import tsx src/github-build.ts` w trybie `LAW_PUBLIC_INITIALIZE=true` po ustawieniu wymaganego interpretera i zależności XML. Proces ma działać bez tokenów GitHub i poświadczeń Drive. Zapisz SHA, zakres, log i ścieżkę do dowodów. Dla powtórki historycznego scenariusza zapisano BASE na 1.01.2025 i UPDATE na 19.11.2026. Przy bieżącej próbie odnotuj rzeczywiście użyte daty.
2. Wymagaj niezależnego PASS dla obu modułów w obu fazach. Zanotuj tożsamość wersji, kompletność historii i SHA-256. Połącz i odczytaj pełną migawkę w lokalnym Git z dokładną dzierżawą refa. Sprawdź osobne progi bajtów dla NL i UE przy aktualizacji istniejącej bazy. Awaria którejkolwiek fazy nie może przesunąć refa.
3. PPP Sprawdzono żywą ścieżkę jednego zastępstwa graficznego dla `01992L0058-20190726`. Publiczny tryb przyrostowy zapisał dowód źródłowego XHTML i grafiki FR. Oba żądania warunkowe potwierdziły zgodne bajty przez 304, a pierwotna grafika EN nadal zwracała 404. Sprawdzenie obejmuje jeden przypadek zastępstwa. Do odbioru pozostaje pełny `NO_CHANGE` na całej bazie.

## Po tych zadaniach

- Dokończyć szybkie sprawdzanie grafik pochodnych, granicy dnia i pełny `NO_CHANGE` na świeżych urzędowych odpowiedziach. Przy dowiedzionym braku zmian sprawdzić identyczny HEAD i wyłączność `wait.md`.
- PPP Odpowiedzi 200 zatwierdzonych katalogów CELLAR mogą teraz potwierdzić zgodność SHA-256. Na ścieżce szybkiej pozostaje osobna przeszkoda dla `32000L0043R(01)` w NL. Zachowany XHTML EUR-Lex nie udostępnia ETag ani Last-Modified. Reprezentacja wskazana przez WEMI ma oba nagłówki oraz różni się wynikiem normalizacji. Pełny audyt jest nadal wymagany, gdy brakuje dowodu dla zaakceptowanego XHTML.
- Zweryfikować pełną matrycę terytorialną i przypadki dat z [§3–4 specyfikacji](SPECYFIKACJA_AKTUALIZATORA_NL_UE.md). `APPLICABILITY_UNKNOWN` zachowuje dokument i pozostaje odrębną miarą jakości.
- Domknąć porównanie 75 historycznych wyjątków językowych, zimny start, kompatybilność odbiorców i kontrolowany odbiór CI. Do migracji produkcyjnej mogą być potrzebne odrębne decyzje ze specyfikacji.

## Punkty w kodzie

| Obszar | Pliki w `aktualizator-ph/` |
|---|---|
| Fazy, wejście i publikacja | `src/github-build.ts`, `src/public-build-phases.ts`, `scripts/public_github.py`, `scripts/public_corpus.py` |
| Warunkowy dowód źródeł i grafik | `src/public-preflight.ts`, `src/source-cache.ts`, `src/sru.ts`, `src/official-image-source.ts`, `src/eu-image-resolver.ts` |
| Dobór i audyt prawa | `src/eu-provider.ts`, `src/eu-applicability.ts`, `src/eu-dates.ts`, `scripts/verify_official_output.py` |

Gdy zamkniesz punkt, popraw ten plik i dziennik. Szczegółowe kryteria C01–C11 i U01–U12 są w [specyfikacji](SPECYFIKACJA_AKTUALIZATORA_NL_UE.md).
