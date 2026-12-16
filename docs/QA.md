# QA — wyniki, nie deklaracje
| Test | Wynik | Dowód |
|---|---|---|
| Automatyczny browser-smoke 0.2 i preview | PASS | https://github.com/michalnicki/portfolio/actions/runs/49752364969 |
| Publikacja i weryfikacja publicznego pliku | PASS | https://github.com/michalnicki/portfolio/actions/runs/49752364920 |
| Prawdziwe urządzenia i różne sieci | NIE WYKONANO | Wymaga testerów |
| Prawdziwe kamery, prawa i CORS | NIE WYKONANO | Etap 3 |
| Nowa sprawa, jej dedukcja i długość | NIE WYKONANO | Etapy 2, 6, 7 |
| Generowanie wideo i jakość CCTV | NIE WYKONANO | Etap 3 |

Testy preview używają zamockowanych zewnętrznych zasobów. Sukces CI nie potwierdza działania rzeczywistych zdjęć/map/kamer ani multiplayera na żywo.

## Checkpoint etapu 3
| Test | Wynik | Dowód |
|---|---|---|
| Macierz zależności 62 materiałów, 4 bramek i 6 wniosków | PASS strukturalny | Prywatny dokument produkcyjny, audyt na papierze; nie publikować |
| API: role, pokoje, dane etapów, dowody, idempotencja, konflikty notatek, restart | PASS | https://github.com/michalnicki/portfolio/actions/runs/49755437641 — log lab-smoke przed anulowaniem |
| Neutralny browser QA #7 | FAIL — nawigacja skryptu testowego | https://github.com/michalnicki/portfolio/actions/runs/49755063447 ; poprawka 77a817a |
| Pełny przebieg QA #11 po poprawkach | ANULOWANY przez kolejne zmiany | https://github.com/michalnicki/portfolio/actions/runs/49755437641 |
| Rzeczywista kamera, aktualność, CORS i prawa | NIEPOTWIERDZONE | Katalog danych i archiwalna próbka JSON nie potwierdzają transmisji |
| Fotorealistyczny film AI | NIE WYKONANO | Syntetyczny klip Canvas/MediaRecorder to prototyp, nie materiał finalny |

Nie traktować przerwanego CI jako zaliczonej bramki. Ponowić na aktualnym kodzie, zachowując zmiany solo.

## Migracja
- Źródłowe QA #22: legacy browser-smoke PASS, API PASS, dwa konteksty przeglądarki w coop PASS; solo FAIL z powodu dwuznacznego selektora notatnika. https://github.com/michalnicki/portfolio/actions/runs/49757257340. Selektor zawężony do header w nowym repo, bez zmiany kryteriów.
- Źródłowy deploy #317: PASS z weryfikacją publiczną. https://github.com/michalnicki/portfolio/actions/runs/49757352866.
- Nowa infrastruktura: testy do potwierdzenia po imporcie; fizyczny multiplayer i pełna sprawa wciąż niezweryfikowane.

- CI #1 nowego repo PASS: https://github.com/michalnicki/protokul_zero/actions/runs/49758201823. CI #5 PASS po rozszerzeniu interfejsu: https://github.com/michalnicki/protokul_zero/actions/runs/49758862734. Wyniki dotyczą kontrolowanej próbki Chromium, nie fizycznych urządzeń.
- Nowa zawartość schema 2: rozszerzone wymagania dowodowe, test odrzucenia poprzedniego niekompletnego zestawu, pełne przejście obu trybów, wyszukiwanie z wynikiem i bez wyniku, osobny pełny test statycznego podglądu i odtworzenia sesji. CI po zmianach do odczytu. Nie deklarować wyniku przed logami.

## Rebaseline v2 — 16.12.2026
- QA #29 https://github.com/michalnicki/protokul_zero/actions/runs/49767810150 FAIL: lab-smoke timeout oczekiwania na #switch-seat. Social i legacy PASS. Następne #32 https://github.com/michalnicki/protokul_zero/actions/runs/49768302021 oraz #33 https://github.com/michalnicki/protokul_zero/actions/runs/49768412624 PASS; publikacja #5 https://github.com/michalnicki/protokul_zero/actions/runs/49768412296 PASS. Kod bazowy main 2a050d80.
- Wymagania v2 (1–8 równorzędnych graczy, żywy świat, prywatne/wspólne materiały, przesłuchania, konsekwencje) NIE TESTOWANO; nie istnieją jako kompletne implementacje. Testy starych ról nie wystarczają. Nie obniżać testów, aby uzyskać zielone CI.

## Engine P0 — 16.12.2026
- engine-smoke, commit 5aaa835: PASS w CI #58, job https://github.com/michalnicki/protokul_zero/actions/runs/49789233319/job/153392210648. Test Node HTTP 8 klientów, limit, izolacja pokojów/tokenów, prywatność notatek/kopii, równoczesna edycja, idempotencja, deterministyczny tick, usunięcie postu i kopia, ograniczona wiedza NPC, odmowa/zgoda, sankcja i przekazanie hosta, restart, raport. Test używa jawnego advance zamiast czekania na timer; rzeczywisty automatyczny zegar, fizyczne urządzenia, bezpieczeństwo produkcyjne, PNG, LLM i pełna sprawa NIEPOTWIERDZONE. Social-smoke #58 PASS; pozostałe zadania przy odczycie jeszcze w toku. Nie uznawać całego workflow za zakończony bez odczytu.

## Engine v2 — 16.12.2026
- CI #103, commit ba3bc50, https://github.com/michalnicki/protokul_zero/actions/runs/49792428398/job/153403160267: PASS engine-smoke, engine-v2-smoke, engine-storage-smoke, engine-clock-smoke. Osiem klientów HTTP, zakres uprawnień, wnioski i sankcje, edycja/usunięcie postu, replay, raport, SQLite import/restart, wyszukiwanie, rzeczywisty timer i pauza po braku aktywności. Social-smoke PASS. Browser adapter i PNG mają nowy test w lab-smoke; w chwili tego wpisu job jeszcze w toku. Nie twierdzić, że cały workflow już PASS.
- Brak płatnego LLM, pełnej integracji biura, testów fizycznych urządzeń, audytu produkcji i pełnej sprawy.

- Potwierdzono lab-smoke #103 PASS (w tym nowy engine-browser-smoke, dwa niezależne konteksty Chromium, API, prywatność, rzeczywisty PNG, przypięcie i wyszukiwanie): https://github.com/michalnicki/protokul_zero/actions/runs/49792428398/job/153403160318. Browser-smoke legacy: in_progress.
