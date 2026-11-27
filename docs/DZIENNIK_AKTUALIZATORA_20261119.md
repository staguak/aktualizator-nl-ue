# Dziennik naprawy publicznego aktualizatora NL i UE

## 19.11.2026 · Punkt odniesienia

- Lokalny checkout startował z `cc33a70`. GitHub wskazał nowszy `main` `c1d52642047ca18de58f4bde3e855931e705bb40`; jego sześć dodatkowych plików dotyczy archiwizacji i uzgadniania raportów. Prace lokalne oparto na nowszym SHA.
- `dane` `824aca70944604b5499e47c0c27dcf0dd7bfe689` zawiera 404 regularne pliki. NL ma 53 pliki (40 330 538 B), UE 348 (51 267 452 B), trzy pliki są w katalogu głównym. Największy plik to `NL/15_BWBR0001827.sources.zip` (10 924 746 B).
- PR #16 i #18 są otwarte. Sprawdzenia `verify` i `SonarCloud Code Analysis` na zastanym `main` zakończyły się sukcesem.
- Narzędzia pracy to Code Work, Git, odczyty przez GitHub CLI i lokalne testy Node/Python. SonarCloud i Actions służą do sprawdzenia odpowiadającego im SHA. Odbiór danych wymaga osobnego audytu.
- Kolejność prac obejmuje walidatory i cache, dwufazową inicjalizację, niepewność terytorium i języków, przygotowanie i audyt migracji oraz test atomowego zapisu na lokalnym repozytorium bare. Publikacja produkcyjnego `dane` wymaga odrębnej zgody i audytu zgodnie z §2.4.
- Pierwsze `npm ci` nie mogło zapisać domyślnego cache w katalogu domowym. Powtórzono instalację z cache w `/tmp` bez zmian w lockfile.

## 19.11.2026 · Walidatory i cache

- Z PR #16 zastosowano strażniki pięciu audytorów, które odrzucają interpreter z wyłączonymi asercjami, wraz z regresją dla `python -O`. Zmiany pakowania dystrybucyjnego z PR #16 pominięto.
- Z PR #18 zastosowano zmiany kodu, workflow i testów usuwające własne przycinanie cache. Osiem shardów oraz podpisy zawartości pozostały w przepływie.

## 19.11.2026 · Inicjalizacja, publikacja i kontrola źródeł

- Publiczny kontroler uruchamia BASE na `rangeFrom` i UPDATE na `rangeTo`, gdy brak zweryfikowanej bazy. Aktualizacja istniejącej bazy korzysta z jednej fazy. Osobne katalogi faz i potwierdzenia audytu chronią przed publikacją półbazy.
- Na prawdziwym XML NL odtworzono błąd art. 6a BWBR0002638 w kroku BASE. Dobór zakresu według wersji źródłowej pozwolił przejść przez wszystkie 23 akty NL. W kontrolowanej próbie jednego aktu NL faza UPDATE znalazła art. 6a i pięć stanów aktu.
- Publiczny przepływ używa plików źródłowych według SHA-256, niezależnego audytu plików i weryfikacji oryginalnych ZIP Formex. Próba na prawdziwych źródłach ujawniła brak obsługi strumieniowego odczytu RDF w adapterze plikowym. Po dodaniu tej ścieżki audyt zaliczył BASE i UPDATE dla pary BWBR0002638 i 32003L0088.
- Z wyników tej pary przygotowano 101 plików w lokalnym repozytorium bare. Commit `958340c6f8ffd589c7e7d039cf9d75d77c6f0cb2` przeszedł płytkie odtworzenie. Po porównaniu z aktualnym zbiorem zmian prawnych było zero. Historia obu modułów była dostępna przez indeksy.
- Zweryfikowano 596 członków 88 historycznych paczek ze zdalnego `dane` o SHA `824aca7`. Przeniesione do oddzielnych obiektów źródłowych bajty przeszły kontrolę SHA-256. Teksty wynikowe odtworzyły się bajtowo. Gdy kod przygotowuje migawkę, łączy indeksy historyczne i porównuje rozmiary folderów przed atomową publikacją.
- Publiczne języki UE zależą od aktywnych modułów. Niejednoznaczna stosowalność pozostaje oznaczona `APPLICABILITY_UNKNOWN`. Oficjalne dane CELLAR dla przykładów 32026D1108, 32025D2591 i 32009D0459 potwierdziły różne predykaty i formaty adresatów. Zakres skutków prawnych poza adresatami wymaga osobnych dowodów.
- Powłoka była chwilowo niedostępna. Po odzyskaniu połączenia log potwierdził zbudowanie fazy BASE dla 23 aktów NL i 63 pozycji UE. Dwie pozostałe pozycje konfiguracji UE miały daty dokumentów późniejsze niż data BASE. Wynik z modułów jest wcześniejszy niż niezależny audyt pary.
- Profil CPU pełnego przebiegu wykazał powtarzany parsing HTML przy normalizacji i kontroli linków. Zmieniono ścieżkę identycznych bajtów i ograniczono powielone parsowanie. Jednorazowy pomiar na 32 rzeczywistych częściach TFUE dał 2 565 ms przed zmianą i 114 ms po zmianie, z dokładnie identycznym tekstem wyjściowym.
- Dostępna kontrola GitHub wykazała widoczność głównego adresu konta `public`. Dane o Secret scanning i Push protection nie były dostępne przez API. Ustawienia konta nie były zmieniane.
- Pełna migawka fazy BASE przeszła niezależny audyt po skorygowaniu weryfikacji klucza grafiki. Klucz uwzględnia teraz identyfikator dokumentu, język, wersję, locator i sumę SHA-256 dowodu źródłowego przy urzędowym fallbacku. Liczby z audytu BASE to 23 akty NL (98 źródeł), 63 pozycje UE (481 źródeł) i 0 niedostępnych grafik.
- Dla `32006L0054` urzędowy indeks CELLAR potwierdził zachowanie oryginału z 2006 r. i wersji `02006L0054-20060726` po obu stronach granicy. Selektor dodaje `02006L0054-20260619` od 19.06.2026 i zachowuje `32024L1500` oraz cztery sprostowania.
- Próba pełnego UPDATE odsłoniła brak oficjalnych XSD Formex 05.01 i 05.20. Dodano oryginalne, niespakowane schematy, ich sumy i regresje na przechwyconych XML. Dwa odrzucone wcześniej kontenery Formex 05.20 zaliczyły walidację wszystkich swoich 9 XML. Uzgodnienie procesu Node/Python sprawdza rzeczywisty hash katalogu i liczbę 35 schematów. Źródła: https://formex.publications.europa.eu/schema/formex-05.01-20091201.xd i https://formex.publications.europa.eu/schema/formex-05.20-20100601.xd .
- Oryginał `32006L0025` został odrzucony we wszystkich trzech językach na dokładnym placeholderze `javascript:void(0);`. Regresja zachowuje tekst oraz wartość jako nieaktywny atrybut i nadal odrzuca dowolny inny skrypt w odnośniku. Powtórzone pobranie tego aktu przez aktualny loader dało 7 części EN, potwierdzony element WEMI, oryginalne XHTML/RDF/Formex i zero problemów w raporcie źródeł.

## 19.11.2026 · Stan kryteriów odbioru

| Obszar | Dowód i pozostały zakres |
|---|---|
| C01–C02 | Testy lokalne odrzucają zoptymalizowanego Pythona dla pięciu audytorów. Workflow używa ośmiu shardów i podpisów, bez kroków przycinania. |
| C03, C09–C10 | Sprawdzono odtworzenie poprzednich plików i źródeł z `dane`. Lokalny ref przyjął dane bez ZIP. Bramki rozmiaru odrzucają spadek osobno dla NL i UE. Migracja istniejącego ref pozostaje zależna od potwierdzonej zmiany prawa albo osobnej decyzji. |
| C04–C06 | Testy lokalnego ref wykazały jeden commit po sukcesie, zero zapisów po błędzie drugiej fazy i ten sam SHA po NO_CHANGE. Szybki preflight jest ograniczony do potwierdzonych odpowiedzi 304 dla zgodnego zakresu i zweryfikowanych obiektów. Inne przypadki trafiają do pełnej kontroli. |
| C07–C08 | Scope UE obsługuje EN/FR oraz EN/FR/NL i sprawdzane wykluczenia językowe. Potwierdzenie adresata NL i brak dowodów terytorialnych są raportowane oddzielnie. Typowane obserwacje dat zachowują oryginalne wyniki zapytań głównych i spraw sądowych. Pełne ustalenie skutków na poziomie jednostki i wyłączności terytorialnej pozostaje otwarte. |
| C11 | Obie fazy przeszły na rzeczywistych urzędowych źródłach dla jednej pary NL+UE i trafiły do odizolowanego Git. Test regresji sprawdza awarię drugiej fazy i pojedynczy UPDATE przy poprawnej bazie. |
| GitHub i SonarCloud | Zielone kontrole autora repozytorium dotyczą odczytanego SHA istniejącego `main`. Zmiany robocze zweryfikowano lokalnie. |

## 19.11.2026 · Wyniki lokalne i rozmiar

- Wykonano `npm run typecheck`, `npm run typecheck:tools`, `npm run parser:selftest`, `npm test` (441 zaliczonych), pełny zestaw Python (162 zaliczone) i `npm run test:xml` (18 integracji Node i 36 testów Python). Przejściowy timeout startu Pythona podczas równoległych testów sprawdzono osobnym przebiegiem. Zestaw XML zaliczył również po dodaniu schematów 05.01 i 05.20.
- Niezależny audyt NL po pełnym UPDATE zwrócił COMPLETE dla 23 aktów, 146 źródeł i 4 965 plików. Pomiar po lokalnym połączeniu z historycznym NL dał wzrost z 40 330 538 B do 540 997 303 B. W tej próbie było 5 021 plików, największy miał 35 293 882 B. Plików powyżej 50 MiB było zero. Wzrost wynika z pełnych wersji, indeksów i oddzielnych dowodów źródłowych.
- Jedna migawka z rzeczywistej pary testowej została wypchnięta wyłącznie na lokalny Git bare. Zdalne `main` i `dane` mają nadal odczytane na początku SHA. Testy nie włączyły harmonogramu ani nie używały prywatnego repozytorium.
- Powtórzony pełny UPDATE zbudował 23 akty NL (4 965 plików) i 65 pozycji UE (1 914 plików). Odrzucone w nim dwa pakiety Formex 05.55 zawierały sześć XML. Wszystkie sześć zaliczyło audyt z dokładnym oficjalnym schematem 05.55 pobranym po rozpoczęciu próby. Checkpoint z odrzuconą reprezentacją wymaga teraz ponownej próby pobrania i walidacji tego aktu. [Formex 05.55](https://formex.publications.europa.eu/schema/formex-05.55-20141201.xd)
- Audyt tej próby wykazał NL COMPLETE, UE PARTIAL, 0 niedostępnych grafik i dokładnie 2 nierozstrzygnięte źródła. Były to Formex dla `32016R0589` i `32016R0679`. Walidacja 36 przypiętych schematów oraz regresja wznowienia przeszły lokalnie. Po tych zmianach zaliczono 442 testy Node, 163 testy Python, 18 integracji XML Node i 37 testów XML Python.
- Próba pełnej fuzji na dysku z zachowanym wynikiem diagnostycznym potwierdziła indeksy i hashe historyczne. NL wzrósł z 40 330 538 do 545 729 809 B, UE z 51 267 452 do 189 068 483 B. Drzewo zawierało 7 465 plików, zero ZIP i największy plik 35 246 131 B. Kandydat tej próby miał status PARTIAL, więc służył wyłącznie do weryfikacji modelu przechowywania.

## 19.11.2026 · Weryfikacja na GitHub

- Oddzielna gałąź weryfikacyjna i roboczy PR #24 uruchomiły testy Actions i SonarCloud dla kodu naprawy. Pierwszy `verify` zaliczył. SonarCloud odrzucił trzy użycia MD5 w nowych katalogach i jedno sortowanie bez jawnego komparatora. Nowe katalogi i zachowane w nich dowody mają identyfikację SHA-256. Odczyt historycznych deklaracji MD5 pozostał zgodny. Sortowanie metadanych używa jawnej kolejności. [PR #24](https://github.com/staguak/aktualizator-nl-ue/pull/24)

## Wznowienie po przerwie środowiska

- Odtworzono lokalną gałąź `work` z `cc33a70` do zapisanej rewizji PR #24 `b49f12d`. Dawny katalog w `/tmp` i skrypt wznowienia checkpointów były niedostępne. Pełny przebieg na tej rewizji wymaga nowego izolowanego uruchomienia lub odzyskania checkpointów.
- Dodano warunkowy preflight bezpośrednich grafik z zatwierdzonego indeksu obrazu. Wspólna konstrukcja żądania zachowuje ten sam `Accept`, normalizację HTTPS oraz ograniczenie przekierowań do hosta obrazu. Warunek 304 wymaga lokalnego oryginału zgodnego z SHA-256. Nowy 200 oznacza konieczność dalszego sprawdzenia, brak dowodu kieruje do pełnego audytu. Grafiki zastępcze, pochodne i niedostępne nadal wymagają pełnego audytu.
- Zaliczyło 47 testów ukierunkowanych na preflight i grafiki oraz kontrola typów. Regresja obejmuje odpowiedź 304, zmienioną grafikę, obce przekierowanie i grafikę zastępczą. Uaktualniono opis użytkowy w README.

## Kolejne wznowienie · pełna BASE i grafiki zastępcze

- PPP Na `7408a7d` uruchomiono pełne wejście BASE→UPDATE w izolacji, z zakresami BASE 1.01.2025 i UPDATE 27.11.2026. NL zweryfikował 23 akty. EU zatrzymała BASE na braku zweryfikowanego katalogu CELLAR, więc UPDATE się nie rozpoczął. Kod wyjścia 1. Zachowano log i pliki próby w `/workspace/scratch/akt-full-20261127-zAmvng`.
- PPP BASE zapisuje teraz dowód diagnostyczny niepełnego katalogu CELLAR oraz podaje CELEX w błędzie. Rozpoznanie problemu nie zwalnia z audytu.
- PPP Dodano preflight jednego udokumentowanego zastępstwa językowego po HTTP 404. Zapisano dokładne wstępne żądanie dokumentu zastępczego. Preflight wymaga powtórnego 404 pierwotnej grafiki, 304 dokumentu zastępczego i 304 grafiki zastępczej z poprawnymi lokalnymi hashami. Ponowna dostępność oryginału albo zmieniona grafika uruchamia pełną ścieżkę. Starsze dowody bez tych pól, kolejne próby językowe i grafiki pochodne trafiają do pełnego audytu.
- PPP Zaliczyło 37 ukierunkowanych testów Node, 7 testów Python grafik, 10 testów Python publikacji i kontrola typów. Żywa próba pełnego no-op ze świeżo wytworzonym dowodem i migracja pozostają otwarte. Sama zmiana metadanych dowodowych nie jest powodem do zapisu produkcyjnego.

- PPP Powtórka na `cb5fdf5` ponownie zweryfikowała 23 akty NL i zatrzymała BASE UE. Diagnostyka zachowała `REQUEST_FAILED` dla czterech aktów, z pierwszym raportowanym `32003L0088`. Brak dowodu pełnej BASE i fazy UPDATE. GitHub Actions i SonarCloud zaliczyły dla tego SHA. [GitHub Actions](https://github.com/staguak/aktualizator-nl-ue/actions/runs/46056387130)
- PPP Rozdzielono przyczynę powolnej kwerendy CELLAR. Globalne wyszukiwanie po `STR` lub prefiksie nie zwróciło odpowiedzi w limitach prób. Jawny typ CELEX `xsd:string` i indeksowana relacja konsolidacji zadziałały na urzędowych danych. Pełniejsze zapytanie prototypowe odpowiedziało dla 65/65 pozycji z głównym CELEX i liczbą wierszy poniżej limitu, mediana 487 ms. Prototyp pozostaje próbą pomiarową. Wymagane jest porównanie kompletności przed wdrożeniem do selektora.
- PPP Przed zakończeniem bloku porównano prototyp z publicznym `UE/manifest.json` na `824aca7`. Wszystkie 98 wystąpień z wcześniejszej migawki znalazły się w odpowiednich rodzinach prototypu. Porównanie obejmuje tożsamości dokumentów. Do odbioru pozostają kompletność bieżącego doboru, języki, treść, daty i audyt pełnych faz.

## 27.11.2026 · Naprawa zapytań CELLAR

- PPP Przepisano trzy zapytania CELEX. Katalog najpierw wiąże znane literały `xsd:string`, rozpoznaje konsolidacje po urzędowych relacjach CDM, a następnie pobiera dotychczasowy zestaw metadanych i języków. Odczyt WEMI wyszukuje reprezentację po dokładnym literałowym CELEX. Katalog spraw wiąże tak samo sprawy początkowe i nadal rozpoznaje dokładny wcześniejszy URL w zachowanych dowodach źródłowych.
- PPP Urzędowa próba implementacji odpowiedziała dla 65/65 pozycji katalogu UE. Mediana wyniosła 530 ms, maksimum 1 393 ms i 932 wiersze przy limicie 10 000. Wszystkie 98 wystąpień ze starej publikacji oraz 446 wystąpień z prototypu znaleziono w tych samych rodzinach. Odpowiedzi zawierały wszystkie 70 dokumentów przypiętych w konfiguracji. Dla `32006L0054` obejmują obie konsolidacje, akt zmieniający `32024L1500` i cztery sprostowania. Pomiary zapisano w `/workspace/scratch/akt-indexed-20261127-UEGcbX/comparison.log`.
- PPP WEMI odpowiedział dla czterech wcześniej problematycznych pozycji i wersji `02006L0054-20260619` w 205–347 ms. Indeksowany katalog trzech spraw zwrócił w 871 ms taki sam zestaw 304 wierszy jak poprzednia forma w 10 704 ms. Jedna oddzielna próba starszej formy przekroczyła limit 18 s. Zapis prób jest w `/workspace/scratch/akt-indexed-20261127-UEGcbX/wemi-and-cases.log`.
- PPP Kod `5f7d5a042fad1b249b81d447eacb62d13ea31c8d` przeszedł 446 testów Node, 164 testy Python, kontrolę typów i kontrole zdalne. [PR #24](https://github.com/staguak/aktualizator-nl-ue/pull/24) · [GitHub Actions](https://github.com/staguak/aktualizator-nl-ue/actions/runs/46059800762) · [SonarCloud](https://sonarcloud.io/dashboard?id=staguak_aktualizator-nl-ue&pullRequest=24)
- PPP Dla `01992L0058-20190726` oparto 62 wystąpienia grafiki na jednym zatwierdzonym źródle FR. W trybie `LAW_PUBLIC_INCREMENTAL=1` świeży dowód XHTML i grafiki FR ponownie sprawdzono przez dwa HTTP 304. Pierwotna grafika EN ponownie zwróciła 404. W publicznym cache testował to `verifyUnchangedSources`. Próba pojedynczego wariantu kończy się bez niedostępnych grafik. Pełny preflight korpusu nadal wymaga odbioru. Zapis jest w `/workspace/scratch/akt-image-20261127-K6K0Wx/public-check.log`.
- PPP Niezależny audyt Python wyników NL przed finalizacją grafik potwierdził komplet 23 aktów i 101 urzędowych źródeł w BASE. Walidator odczytał też 23 checkpointy NL i pierwsze 35 checkpointów UE bez odrzucenia. Oba sprawdzenia są pośrednie. Pełny audyt pary NL+UE obejmuje również finalizację grafik, której te próby jeszcze nie potwierdzają.
- PPP Do końca bloku próba `202611272055` zapisała checkpointy 23/23 NL i 52/63 UE w BASE. Przeszła cztery pozycje blokujące wcześniejsze uruchomienia. Limit przerwał próbę o 21:03 czasu warszawskiego, kod 124. Do dokończenia jest 11 pozycji UE, finalizacja i audyt BASE oraz UPDATE. Stan i log są w `/workspace/scratch/akt-indexed-full-20261127-JuXawt`.
