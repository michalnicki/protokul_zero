# PROTOKÓŁ ZERO

Darmowa, przeglądarkowa gra detektywistyczna dla dwóch osób. **Otwarta alfa 0.2**, język polski. Pierwsza sprawa: *Martwy obieg*.

## Zagraj
https://michalnicki.github.io/portfolio/protokol-zero/

1. Otwórz grę na dwóch urządzeniach. Wybierz stanowisko A (śledczy) lub B (analityk).
2. Jeden gracz otwiera POKÓJ i wybiera „Utwórz pokój i zaproś partnera”. Przesyła link drugiej osobie. Partner otwiera go i rozpoczyna grę na przypisanym stanowisku.
3. Jeżeli połączenie na żywo nie działa, użyj ręcznej wymiany kodów postępu w zakładce POKÓJ. Można również grać na jednym urządzeniu, zmieniając stanowiska.
4. Samodzielnie analizuj dokumenty, szukaj informacji w lokalnej sieci, odblokowuj zasoby i wymieniaj ustalenia. Nie obowiązuje limit czasu.

## Funkcje
- 40 materiałów dowodowych, 20 przypisanych każdej roli.
- 6 zabezpieczonych zasobów, 6 fikcyjnych witryn, monitoring rekonstrukcyjny i mapa fikcyjnego miasta.
- Wyszukiwanie w dostępnych aktach, powiększanie tekstu dokumentów, porównywanie zapisanych dowodów, wspólna tablica hipotez i chronologii.
- Lokalny zapis, opcjonalne połączenie na żywo (PeerJS), ręczna wymiana postępów.

## Uruchomienie lokalne
Nie potrzeba procesu budowania. W katalogu gry uruchom:
```sh
python3 -m http.server 8000
```
Otwórz http://localhost:8000. Gra działa również statycznie; funkcje połączenia i schowka mogą wymagać HTTPS lub localhost.

## Testy
```sh
npm install --no-save playwright@1.58.2
npx playwright install chromium --only-shell
node smoke-test.cjs
```
Testy sprawdzają rozgrywkę, zapis, wymianę ręczną i interfejs. Publiczny serwer PeerJS i działanie połączenia przez różne sieci wymagają odrębnych testów.

## Zgłaszanie błędów
https://github.com/michalnicki/portfolio/issues/new

Podaj urządzenie, przeglądarkę, stanowisko, wersję gry oraz opis kroków. Nie zamieszczaj rozwiązania sprawy w tytule zgłoszenia. Zawartość kodu i testów zdradza rozwiązania.

## Status i prywatność
To otwarta alfa, nie ukończona produkcja. Wszystkie osoby, firmy i zdarzenia są fikcyjne. Treść zawiera opisy śmierci i przemocy. Dokumenty stanowią symulację, nie autentyczne akta. Dane postępu są zapisywane lokalnie; połączenie na żywo wykorzystuje publiczny broker sygnalizacyjny PeerJS, który może widzieć metadane połączenia. Nie używaj prawdziwych danych osobowych w notatkach. Kod pokoju udostępniaj tylko partnerowi. Nie ma kont, centralnej bazy postępów ani serwerowej ochrony przed spoilerami.

## Licencja
MIT, wyłącznie pliki w katalogu `protokol-zero/`. Pozostała część repozytorium portfolio nie jest objęta tą licencją. Zewnętrzna biblioteka PeerJS ma własną licencję MIT.