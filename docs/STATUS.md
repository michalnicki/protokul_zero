# Status produkcji (bez spoilerów)
2026-12-16 — etap 0: organizacja i ochrona.

- ROADMAP zatwierdzony przez Michała. Zmiana hostingu wymaga wcześniejszej informacji.
- Główna baza: commit 558fdeaf8c9c26fb72cdb1183a46745fe12ad8b4, backup protokol-zero-baseline-2026-12-16; branch roboczy protokol-zero-dev od 4d4f402c3c53bb0fa01cf734395e246fb0d127c0. Publiczna gra 0.2 i preview 0.3 zachowane.
- QA #5 (49752364969): sukces. Pages #314 (49752364920): sukces, także weryfikacja publicznego pliku.
- Prywatny folder produkcyjny w Google Drive, oznaczony SPOILERY. Metadata uprawnień: tylko właściciel; nie publikować ID ani zawartości w repo. Folder nie jest hostingiem gry. Przed każdym zapisem materiałów fabularnych sprawdzać uprawnienia.
- Następne: rejestr zadań, źródeł i decyzji; następnie research. Nie ujawniać wyboru afer związanych z rozwiązaniem.
- Otwarte: multiplayer na fizycznych urządzeniach, prawa/dostęp do kamer, generator wideo, przyszły backend, koszty, scenariusz i jego walidacja.

## Checkpoint etapu 1
- Etap 0 zaakceptowany: baseline QA #5 i deploy #314, odseparowany branch, backup, prywatny folder z uprawnieniami tylko właściciela, pięć rejestrów produkcyjnych.
- Research bazowy: 30 pozycji SOURCES.md (commit a6995dee45da702c04efbaa83fce7d8092aea396), prywatny dokument researchu z weryfikacją treści i uprawnień. Geografia trzech miast, SKM, archiwa, lokalne wydarzenia i rzeczywiste kontrowersje, literatura fair play.
- Odbiór etapu 1: baza wystarcza do projektowania sprawy. NIE oznacza zgody na wykorzystanie wszystkich materiałów. Dokładne assety, pełne licencje i datowane rozkłady wymagają dalszego audytu przy produkcji; brak rzeczywistych kamer nie może blokować gry.
- Następny etap: prywatny scenariusz i macierz dedukcji. Nie umieszczać w repo fabularnych powiązań i odpowiedzi.

## Checkpoint etapów 2–3
- Etap 2: prywatny dokument scenariusza i macierzy dowodowej zapisany, odczyt zweryfikowany; 5 aktów, 62 materiały (31+31), 4 bramki, 6 wniosków. Test strukturalny zależności i audyt na papierze wykonane; pełne przejście przez testerów niewykonane. Nie ujawniać fabuły ani identyfikatorów prywatnych plików.
- Etap 3: neutralne laboratorium w lab/ (serwer, UI, testy); izolacja ról i pokojów, walidacja dowodów, zapisy atomowe, ponowienie zdarzeń, konflikty notatek, syntetyczny klip z interakcją. Nie jest pełną sprawą ani publicznym wdrożeniem. API potwierdzone w CI #7 i #11; test przeglądarkowy #7 zatrzymał się na błędnej nawigacji testowej, poprawionej w 77a817a. Kolejne pełne testy przerwane przez nowe zmiany na branchu, status weryfikacja.
- Zachować równoległe zmiany dotyczące solo. Nie uznawać ich za zweryfikowane bez wyników CI.
- ARCHITECTURE.md: limit Pages, prywatne dane, backend, źródła obrazu i fallback. Ostatni udany produkcyjny deploy: 916 MiB katalogu, artefakt 954035583 B. Limit ok. 1 GiB; przybliżony zapas ok. 108 MiB (nie pomiar dokładny). Michał poinformowany przed ewentualną migracją; brak migracji i zakupów.
- Następne: potwierdzenie pełnego CI aktualnego kodu, weryfikacja technologii/assetów, przygotowanie kompletnego neutralnego treningu 15–25 min. Dopiero po odbiorze treningu właściwa produkcja treści. Kamery rzeczywiste i generator fotorealistycznego wideo nadal niezweryfikowane.

## Migracja — 16.12.2026
- Samodzielne repozytorium michalnicki/protokul_zero, publiczne, osobny main. Import aktualnej gry, neutralnego prototypu solo/coop, dokumentacji i testów; stary publiczny adres pozostaje jako fallback. Prywatne materiały fabularne nie są kopiowane.
- Źródłowy QA #22: legacy PASS, pełna kooperacja przeglądarkowa PASS, solo zatrzymane na dwuznacznym selektorze notatnika. Poprawiono selektor podczas importu; nowe CI do weryfikacji.
- Źródłowa publikacja preview #317 PASS. Nowe Pages wymagają niezależnej konfiguracji. Nie usuwać portfolio ani nie przenosić automatycznie zapisów z przeglądarki.
- Aktualny etap 3, przed odbiorem pionowego wycinka. Tryb solo P0. Docelowy motion comic i fotorealistyczny monitoring nie są gotowe.
