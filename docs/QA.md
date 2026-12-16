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

## UI-02 — 16.12.2026 · lokalnie
Linux, Node 24.22.3, Playwright 1.58.2, Chromium Headless Shell 145.0.7632.6. Instalacja przez `npm install --no-package-lock` oraz `npx playwright install chromium --only-shell`. Serwer `npm start` odpowiada na GET / pod 127.0.0.1:8787.

| Próba | Wynik | Zakres |
|---|---|---|
| Baza 74eba90 | PASS | legacy-smoke, lab-smoke i social-smoke, trzy kody wyjścia 0 |
| Regresja UI-02 | PASS | Wszystkie trzy skrypty uruchomione osobno przez node tests/<nazwa>.cjs. Po ostatniej zmianie obsługi notatki ponowiono lab-smoke na 7ab8a39, kod 0 |
| checkOffice w tests/lab-smoke.cjs, 7ab8a39 | PASS | Lab 360×800 dotykowa lista, statyczny podgląd 390×844 i 1366×850 hotspoty. Po 7 widoków bez poziomego przepełnienia, Esc i fokus. Dla akt wykryto skalowanie i usunięcie warstwy, dla mapy Enter i brak animacji przy redukcji ruchu |
| Anulowanie powrotu z niezapisanym tekstem | PASS | Lab 360×800, Esc, odrzucenie potwierdzenia, zachowana wartość pola |
| Odbiór wizualny i sprzęt fizyczny | OTWARTE | Sprawdzić płynność, cel zbliżenia i czytelność. Test animacji nie mierzy FPS. Brak nowego CI i wdrożenia |

## 16.12.2026 — odbiór UI-02 i próba UI-03

Michał pozytywnie ocenił kadr biura i potwierdził działanie zbliżeń. Odrzucił wizualną formę mockupów CSS. Zgoda na próbę dotyczy tylko monitora. Pełny odbiór UI-02 i ocena nowej sceny pozostają otwarte.

| Próba na 12fd1c6 | Wynik | Dowód i ograniczenie |
|---|---|---|
| Regresja lokalna Chromium | PASS | `node tests/lab-smoke.cjs`, `node tests/legacy-smoke.cjs`, `node tests/social-smoke.cjs` zakończone kodem 0 |
| Geometria monitora | PASS | checkOffice, lab 360×800, statyczny 390×844 i 1366×850. Sprawdzono naturalną rozdzielczość obrazu, prostokąt matrycy, brak przepełnienia w poziomie i dopasowanie podczas animacji |
| Ruch i dostępność | PASS | Osobny pomiar 1366×850 w 0, 200, 300, 400, 510 i 830 ms. Różnice x, y oraz szerokości między zadanymi prostokątami poniżej 1 px CSS. Przy redukcji ruchu brak animacji. Nie mierzono FPS ani wizualnej zgodności otoczenia |
| Brak pliku monitora | PASS | Test blokuje pobranie PNG w statycznym podglądzie, sprawdza komunikat w biurze, a po odblokowaniu sprawdza wejście do sceny |
| Niezapisana notatka | PASS | Esc i anulowanie, ponowny wybór notatnika, anulowanie i potwierdzenie przejścia do raportu. Sprawdzono też powrót po zapisie |
| Prywatna ścieżka próbna | PASS | Chromium na serwerze podglądu, tryb solo, odtwarzanie bez pliku, stopklatka, przejście do notatnika i anulowanie przejścia do raportu. Porównano sumy SHA-256 HTML i PNG z kopią roboczą |
| Urządzenia fizyczne i odbiór wizualny | OTWARTE | Sprawdzić ciągłość ruchu, światło, podobieństwo obudowy do kadru biura, czytelność i przewijanie na małym ekranie |

## 16.12.2026 — pełne UI-03 · 1f31ce4

Michał zaakceptował kierunek laptopa. Odbiór całości pozostaje otwarty. Poniższe wyniki dotyczą uruchomienia lokalnego na Linux, Node 24.22.3 i Chromium z Playwright 1.58.2.

| Próba | Wynik | Zakres |
|---|---|---|
| `node tests/lab-smoke.cjs` | PASS, kod 0 | API, izolacja, zapis, ponowienie offline, restart, dwa konteksty, MediaRecorder, pełne przejście solo i statyczne, ochrona notatek |
| `node tests/legacy-smoke.cjs` | PASS, kod 0 | Starsza wersja i podgląd, zewnętrzne multimedia zastąpione w teście |
| `node tests/social-smoke.cjs` | PASS, kod 0 | Wyszukiwanie, stronicowanie, kopia, usuwanie i eksport |
| `checkOffice` w lab-smoke | PASS | Dla 7 przedmiotów potwierdzono poprawne zdjęcie 1672 × 941, położenie aktywnej powierzchni w kadrze poniżej nawigacji, powrót i fokus oraz redukcję ruchu. Lab 360 × 800 i statyczny podgląd 390 × 844 i 1366 × 850. Ponowienie po błędzie pliku monitora działa |
| Dodatkowy pomiar Playwright | PASS, 56/56 | Siedem narzędzi w 320 × 640, 360 × 800, 390 × 844, 768 × 1024, 844 × 390, 1024 × 768, 1366 × 850 i 1920 × 1080. Sprawdzono granice powierzchni, położenie względem paska i brak poziomego przepełnienia. Obejrzano zrzuty desktop i telefon |
| Prywatny serwer podglądu | PASS | Na porcie 3000 pod ścieżką /biuro/ wykonano 7 animowanych wejść i powrotów, odczyt dokumentu, wyszukiwanie, wybór miasta, sprawdzenie tablicy, zapis notatki i dostępność materiału w raporcie. Osobny kontekst otworzył zaproszenie pod tą samą ścieżką. Brak błędów JS i odpowiedzi HTTP ≥ 400 w przebiegu solo |
| Fizyczne urządzenia i odbiór | OTWARTE | Sprawdzić ciągłość ruchu, światło, czytelność pisma, przewijanie i obsługę dotykową. Pomiary geometrii nie mierzą FPS. W pionie zalecane sprawdzenie laptopa również po obrocie telefonu |


## Engine P0 — 16.12.2026
- engine-smoke, commit 5aaa835: PASS w CI #58, job https://github.com/michalnicki/protokul_zero/actions/runs/49789233319/job/153392210648. Test Node HTTP 8 klientów, limit, izolacja pokojów/tokenów, prywatność notatek/kopii, równoczesna edycja, idempotencja, deterministyczny tick, usunięcie postu i kopia, ograniczona wiedza NPC, odmowa/zgoda, sankcja i przekazanie hosta, restart, raport. Test używa jawnego advance zamiast czekania na timer; rzeczywisty automatyczny zegar, fizyczne urządzenia, bezpieczeństwo produkcyjne, PNG, LLM i pełna sprawa NIEPOTWIERDZONE. Social-smoke #58 PASS; pozostałe zadania przy odczycie jeszcze w toku. Nie uznawać całego workflow za zakończony bez odczytu.

## Engine v2 — 16.12.2026
- CI #103, commit ba3bc50, https://github.com/michalnicki/protokul_zero/actions/runs/49792428398/job/153403160267: PASS engine-smoke, engine-v2-smoke, engine-storage-smoke, engine-clock-smoke. Osiem klientów HTTP, zakres uprawnień, wnioski i sankcje, edycja/usunięcie postu, replay, raport, SQLite import/restart, wyszukiwanie, rzeczywisty timer i pauza po braku aktywności. Social-smoke PASS. Browser adapter i PNG mają nowy test w lab-smoke; w chwili tego wpisu job jeszcze w toku. Nie twierdzić, że cały workflow już PASS.
- Brak płatnego LLM, pełnej integracji biura, testów fizycznych urządzeń, audytu produkcji i pełnej sprawy.

- Potwierdzono lab-smoke #103 PASS (w tym nowy engine-browser-smoke, dwa niezależne konteksty Chromium, API, prywatność, rzeczywisty PNG, przypięcie i wyszukiwanie): https://github.com/michalnicki/protokul_zero/actions/runs/49792428398/job/153403160318. Browser-smoke legacy: in_progress.

## Integracja — 16.12.2026
- #129 https://github.com/michalnicki/protokul_zero/actions/runs/49794575787 — integration-smoke FAIL: formularz zaproszenia nie otwierał się przy samej zmianie hash. Naprawa bab380b (hashchange), bez osłabiania testu. Run #134 https://github.com/michalnicki/protokul_zero/actions/runs/49794827790 sprawdza poprawkę wraz z synchronizacją. Wynik do odczytu.
- Zrzuty z testów są artefaktami CI; neutralne dane, maskowanie zaproszenia od 3e5a1f4. Odbiór graficzny człowieka i fizyczne urządzenia otwarte.

- Potwierdzony QA #134 na 3e5a1f4: integration-smoke, engine-smoke, lab-smoke, browser-smoke, social-smoke — wszystkie PASS. https://github.com/michalnicki/protokul_zero/actions/runs/49794827790. Dwa konteksty (1366×850 i 390×844), 7+7 fotograficznych scen, wejście linkiem, prywatność notatki, udostępnianie, zrzut materiału, wniosek/zgoda/wykonanie i wznowienie. Integracja testowana z reduced motion; wcześniejsze testy UI-03 obejmują ruch. Obejrzano zrzuty desktop/mobile menu i siedmiu narzędzi; odbiór użytkownika otwarty. Brak testu 8 fizycznych urządzeń, docelowej treści i publicznego wdrożenia.

## Mapa i nowa oprawa — 16.12.2026
- Import dzielnic #2 PASS: https://github.com/michalnicki/protokul_zero/actions/runs/49801855425; 57 geometrii, Gdańsk/Gdynia. Granice uproszczone, nie stan prawny.
- QA #146: https://github.com/michalnicki/protokul_zero/actions/runs/49802357266; dodano test core prywatności/referencji/wersji/replay i browser dwóch kontekstów, zdjęć, edycji/filtrów. W teście browser kafle OSM blokowane celowo; nie potwierdza ich faktycznej dostępności ani ostatecznego wyglądu. Wyniki w toku przy tym wpisie.

- QA #149 (bed5382) PASS 5/5: https://github.com/michalnicki/protokul_zero/actions/runs/49804838569. Test mapy używał lokalnych granic i blokował kafle. Alpha wymaga osobnego testu prywatnego pakietu oraz ślepej rozgrywki.

- Alpha: QA #152 wszystkie 5 jobów PASS: https://github.com/michalnicki/protokul_zero/actions/runs/49809692993; build #2 PASS https://github.com/michalnicki/protokul_zero/actions/runs/49810661498; prywatny test lokalny (poza repo): dwie wygrywające ścieżki, dwa niepowodzenia, replay, dynamiczne posty, prywatny HTTP, dokument JPEG z autoryzacją i launcher/SQLite PASS na Linuxie. Chromium lokalny blokada administratora, Windows i ślepa rozgrywka niepotwierdzone. #153 aktualny odczyt 4/5 PASS, jeden job w toku: https://github.com/michalnicki/protokul_zero/actions/runs/49810660961.
