# Środowisko programistyczne Codex

W checkoutcie `/workspace/aktualizator-nl-ue` używaj Node zgodnego z `aktualizator-ph/.node-version` oraz CPython 3.12 (Linux x86_64). Zapewnienie runtime należy do konfiguracji środowiska. Nie usuwaj istniejących kroków, które instalują lub aktywują właściwe wersje.

## Setup i odświeżanie

Po zapewnieniu runtime zastąp dotychczasowe polecenia instalujące zależności oraz pełne testy gotowości poniższym poleceniem. Użyj go także w maintenance, jeśli ten mechanizm jest dostępny w Twoim typie środowiska. Nie odwołuj się do skryptu, zanim znajdzie się na gałęzi używanej przez setup.

```bash
bash /workspace/aktualizator-nl-ue/aktualizator-ph/scripts/codex-deps.sh
```

Skrypt oddzielnie sprawdza Node i Python, stan zależności oraz SHA-256 manifestów i wersje runtime. Przy zgodności nie reinstaluje pakietów. Przy zmianie odtwarza tylko odpowiedni zestaw, korzystając z cache npm/pip w `/workspace/.cache` (można zmienić przez `CODEX_DEPS_CACHE`). Instalacje zachowują blokadę npm, hashe pip i wymagania CI; obejmują również PyYAML. Nie wykonuje testów projektu, publikacji ani pełnego budowania. Nie edytuje plików śledzonych. Zapisuje znaczniki wyłącznie w ignorowanych katalogach zależności. Błąd instalacji pozostawia brak znacznika i niezerowy kod wyjścia.

Przy poleceniach wywołujących Python bezpośrednio lub pośrednio zapewnij `.venv/bin` w PATH; np. `. .venv/bin/activate` w katalogu `aktualizator-ph`. Eksport w osobnym setupie nie musi przejść do powłoki agenta.

## Testy

Lokalnie wykonuj testy dotkniętych modułów. Pełny zestaw bez powtórnego uruchamiania testów XML Python (jeżeli wymagany), w aktywowanym środowisku:

```bash
set -e
npm run typecheck
npm run typecheck:tools
npm run parser:selftest
npm test
node --import tsx --test src/xml-validation.integration.ts
python3 -m unittest discover -s tests
npm run plan
```

Workflow [verify-code.yml](../.github/workflows/verify-code.yml) zachowuje pełne kontrole CI. Nie traktuj zielonych testów kodu jako potwierdzenia aktualności opublikowanej bazy. Pełne budowanie korpusu jest oddzielne od setupu i wymaga dostępu do urzędowych źródeł; nie przekazuj mu poświadczeń produkcyjnych.

Dokumentacja: [Codex Cloud (Legacy)](https://learn.chatgpt.com/docs/environments/cloud-environment), [bieżące środowiska chmurowe](https://learn.chatgpt.com/docs/environments/cloud-environments).
