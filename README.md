# PROTOKÓŁ ZERO

Interaktywny thriller detektywistyczny osadzony w Trójmieście. Docelowo pełna sprawa w trybie solo i dla dwóch osób. Obecnie rozwój, nie wersja 1.0.

## Podgląd bez spoilerów
Dotychczasowy działający podgląd: https://michalnicki.github.io/portfolio/protokol-zero/lab-preview.html
Nowe repozytorium jest niezależne od portfolio. Adres nowego Pages będzie potwierdzony po konfiguracji i wdrożeniu. Nie publikować scenariusza głównej sprawy, rozwiązań ani prywatnych materiałów. Historyczna alfa jest publiczna od wcześniejszej wersji i zawiera odpowiedzi w źródłach; nie przeglądać kodu/testów przed grą.

## Struktura
- frontend/ — dotychczasowa alfa, zapowiedź Trójmiasta i lokalny podgląd neutralnego ćwiczenia.
- backend/ — eksperymentalny serwer sesji, nie produkcyjny hosting.
- lab/ — neutralny interfejs do testowania obu trybów.
- tests/ — testy regresji.
- docs/ — DESIGN, ROADMAP, STATUS, BACKLOG, SOURCES, ARCHITECTURE, QA, CHANGELOG.
- assets/ — rejestr produkcji; brak nowych licencjonowanych assetów.

## Uruchomienie lokalne
Node.js 22: `npm start` (http://127.0.0.1:8787). To ćwiczenie, nie pełna gra. Serwer wiąże tylko localhost domyślnie. Dane lokalne nie trafiają do repozytorium.
Statyczny podgląd: `npm run preview` (Python 3, http://localhost:8000/lab-preview.html).
Testy: `npm install`, `npx playwright install chromium --only-shell`, `npm test`.

## Licencje i prywatność
Zachowano MIT dotychczasowych plików gry. Materiały zewnętrzne mają niezależne licencje. Prywatny scenariusz i macierz dedukcji pozostają poza repozytorium. Nie wpisywać danych osobowych do testów. Publikacja właściwej sprawy wymaga odrębnej decyzji i QA.
