# Po Drodze • lokalny generator M04.6

Otwórz PowerShell w katalogu z START_M04.cmd. Polecenia dotyczą prywatnego wydania Windows. W repozytorium z Node.js 22.16 lub nowszym zamiast `.\runtime\node.exe` użyj `node`.

## Próba

Uruchom Ollamę z dostępnym lokalnie modelem. Nazwę po `--model=` dopasuj do swojej instalacji. Program nie instaluje modeli. Próba wykonuje rzeczywiste zapytania do wybranego dostawcy na tymczasowej kopii bazy. Obejmuje biogramy nowych mieszkańców oraz 40 wpisów.

```powershell
.\runtime\node.exe scripts/generate_social_10k.mjs --provider=ollama --base-url=http://127.0.0.1:11434 --model=qwen2.5:14b --target=40 --dry-run
```

## Wypełnienie bazy

Przed pierwszym pełnym przebiegiem zachowaj kopię folderu server-data. Ustawienie 10000 oznacza tyle **nowych** wpisów. Udział 30% dotyczy tej nowej puli. Przy braku pamięci GPU zmniejsz równoległość do 1. Generator zapisuje w tej kopii gry, z której został uruchomiony.

```powershell
.\runtime\node.exe scripts/generate_social_10k.mjs --provider=ollama --model=qwen2.5:14b --target=10000 --case-ratio=0.30 --concurrency=2
```

Po przerwaniu powtórz pełne polecenie z dopisanym `--resume`. Zachowaj pierwotny cel i proporcję. Postęp jest w server-data/social_gen_progress.json. W razie niezgodności program odtwarza go z transakcji SQLite. Przed ponowną grą uruchom START_M04.cmd z tego samego katalogu.

## Kontrola

```powershell
.\runtime\node.exe scripts/audit_social_db.mjs
```

Raport rozróżnia publikacje kalendarzowe i reakcje zależne od zdarzeń. Pokazuje zagregowane dane. Skan słownikowy może przeoczyć parafrazy i wymaga oceny treści przed dystrybucją. Dodatkowe zakazane frazy można przekazać obu skryptom przez `--blacklist=plik.txt`, jedna fraza na linię UTF-8. Opcja `--json` w audycie daje raport maszynowy.

## Konfiguracja

Dla generatora dostępne są `SOCIAL_PROVIDER`, `SOCIAL_BASE_URL`, `SOCIAL_MODEL`, `SOCIAL_BLACKLIST` w pliku .env obok START_M04.cmd. Opcje CLI mają pierwszeństwo. Alternatywnie użyj `--provider=openai --base-url=https://host.example/v1 --model=nazwa` oraz `OPENAI_API_KEY` w .env. Wybór serwera zewnętrznego wysyła mu skrócone wskazówki redakcyjne, motywy i dane miejsc. Taki serwer może naliczyć opłatę także w trybie próbnym. Wyłącznie lokalny serwer z lokalnym modelem pozwala pracować bez internetu. Nie udostępniaj .env, prywatnej bazy ani zapisów kampanii.
