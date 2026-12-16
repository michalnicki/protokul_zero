# PROTOKUL ZERO — jedyny operacyjny backlog v2

## Nadrzędna decyzja produkcyjna Michała — 16.12.2026
Ta decyzja zastępuje wcześniejsze cele czasu rozgrywki (20/15/10 h, 60–90 min) oraz obowiązek zatwierdzania małych etapów przed dalszą produkcją. Czas wynika z jakości i złożoności śledztwa; nawet 60 h u niedoświadczonego gracza jest akceptowalne. Nie sztucznie wydłużać. 80% wysiłku na zawartość, immersję i rozgrywkę, maksymalnie 20% na technikę. Pracować autonomicznie w dużych blokach do uzyskania grywalnego rezultatu, bez pytań o drobne decyzje, bez nadmiernej dokumentacji. Zachować bezpieczeństwo, możliwość rollbacku i końcowy test całości. Cel: kompletna, wymagająca, nieliniowa sprawa, którą tester może rozwiązać od początku do końca.
Priorytety: autorski, zróżnicowany świat społecznościowy (setki znacząco różniących się wpisów, bogate profile, komentarze, relacje, naturalne daty, dynamiczne zmiany i zapis stanu; nie mnożyć identycznych szablonów); liczne wiarygodne dowody i fotografie, dokumenty, monitoring, rozmowy i fałszywe tropy; logiczne alternatywne ścieżki dedukcji i konsekwencje; immersyjny interfejs. Zlikwidować powtarzalność obecnego feedu i limit widoku najstarszych 20 postów. Naprawić błąd DNS gotowości tunelu, bez uzależniania produkcji od hostingu. AI nadal odłożone, rozbudować dialogi autorskie. Nie publikować fabuły, klucza ani prywatnych danych w repo, logach lub odpowiedziach. Pracować na istniejącym prywatnym pakiecie server-data poza repo; zachować oryginał. Bez zakupów, zewnętrznego hostingu i publikacji bez osobnej zgody. Końcowy rezultat: faktycznie uruchamialna paczka i sprawdzona kompletna pętla gry; nie obiecywać terminu ani deklarować testu bez dowodu.

Aktualizacja 16.12.2026. Kolejność: ROADMAP.md. P0 = konieczne dla gry; P1 = jakość wydania; P2 = opcjonalne/po wydaniu. Statusy: TODO, IN PROGRESS, BLOCKED, WORKING, VERIFIED, ACCEPTED. VERIFIED wymaga konkretnego dowodu; ACCEPTED wymaga odbioru zakresu/bramki. Status dotyczy dokładnie opisanego zakresu, nie przyszłych funkcji. Aktualizować w każdej sesji, wraz z commitem i QA. Historyczne ID w Git na 2a050d80; nie kasować dorobku.
 
## Teraz — rebaseline i interfejs
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| ORG-01 | P0 | Oddzielne repo i backup | — | VERIFIED | Repo main 2a050d80, historyczny backup, CI #33 PASS |
| ORG-02 | P0 | Prywatny magazyn scenariusza | ORG-01 | VERIFIED | Historyczny audyt uprawnień w STATUS; sprawdzać przed każdym użyciem |
| ORG-03 | P0 | Rebaseline, plan, tracker | ORG-01 | VERIFIED | Dokumenty v2, README i AGENTS.md zapisane i odczytane z main; checkpoint 801a00c + b06fb3c |
| ORG-04 | P0 | Aktualny checkpoint, rollback i zasady CI | ORG-03 | VERIFIED | 2a050d80; QA #33 i deploy #5 PASS; QA #29 historyczny FAIL |
| UI-01 | P0 | Fotograficzne biuro, 7 hotspotów | ORG-04 | VERIFIED | Michał pozytywnie ocenił kadr S-031. Hotspoty sprawdzone w QA #33 |
| UI-02 | P0 | Zbliżenia do odrębnych mockupów i szybki powrót | UI-01 | WORKING | Mechanika zbliżeń działa. Michał nie zaakceptował oprawy mockupów CSS. PR #1 pozostaje bez scalenia |
| UI-03 | P0 | Fotorealistyczne statyczne urządzenia i narzędzia | UI-02 | WORKING | Kierunek laptopa zatwierdzony. 1f31ce4, 7 zdjęć i interaktywnych powierzchni, nawigacja poza nimi. QA lokalne PASS. Do odbioru przez Michała komplet scen na komputerze i telefonie |
| UI-04 | P1 | Spójne światło, dźwięk tła, dostępność | UI-03 | TODO | Odbiór wizualny, czytelność, klawiatura/dotyk |
| UI-05 | P0 | Filmowy ekran startowy, wejście solo/grupa/wznowienie | UI-03 | WORKING | QA #134: menu desktop/mobile i zdjęcia z Chromium; odbiór wizualny Michała otwarty |
| UI-06 | P0 | Chłodna współczesna oprawa: grafit, granat, akcent czerwieni | UI-03, UI-05 | WORKING | Nowy grading i typografia menu, narzędzi i zdjęć; zdjęcia zachowują oryginalne przedmioty; odbiór wizualny otwarty |
 
## Fundament silnika i współpraca
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| ENG-01 | P0 | Dotychczasowy backend neutralnego labu: pokoje, tokeny, zapis, reconnect | ORG-04 | VERIFIED | QA #33; Chromium/local, NIE fizyczne urządzenia |
| ENG-02 | P0 | Kontrakt API niezależny od klienta, wersjonowanie pakietów | ENG-01 | IN PROGRESS | ENGINE_V2, walidacja pakietu i poleceń, loader prywatnego JSON, klient API, idempotencja; CI #103 engine PASS; integracja UI i pełny schemat zasobów nadal otwarte |
| ENG-03 | P0 | Solo bez przełączania stanowisk (obecny prototyp) | ENG-01 | VERIFIED | QA #33; nie oznacza pełnej sprawy |
| ENG-04 | P0 | Kooperacja 1–8 bez narzuconych ról, wspólny dostęp | ENG-02 | IN PROGRESS | 8 klientów HTTP na PR #3; nowy klient: QA #134 PASS, dwa konteksty bez ról, 7+7 narzędzi, zaproszenie i wznowienie; fizyczne urządzenia i migracja starej gry otwarte |
| ENG-05 | P0 | Wspólna tablica/notatnik, prywatne notatki/zrzuty, publikowanie kopii | ENG-04 | IN PROGRESS | Notatki prywatne/wspólne, piny, hipotezy, wersjonowane kopie tekstowe, klient PNG; CI #103 engine PASS; nowy test dwóch kontekstów Chromium i PNG PASS #103; integracja UI otwarta |
| ENG-06 | P0 | Trwała baza i bezpieczny produkcyjny backend | ENG-02..05 | IN PROGRESS | SQLite WAL/FULL, zachowanie/import JSON, prywatny loader i restart; CI #103 engine PASS; hosting, HTTPS, backup produkcyjny i audyt otwarte |
| ENG-07 | P1 | Obecność, aktywność partnera, opcjonalne zadania/komentarze | ENG-05 | TODO | Bez wymuszonej roli; test wieloosobowy |
 
## Żywy świat
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| WORLD-01 | P0 | Autorytatywny zegar, pauza, kolejka zdarzeń, seed i replay | ENG-04 | IN PROGRESS | Seed, harmonogram, pełny replay nowej sesji, timer i lease PASS #103; integracja i balans czasu otwarte |
| WORLD-02 | P0 | NPC: wiedza, relacje, rutyny, reakcje | WORLD-01 | IN PROGRESS | Rutyny, relacja konfliktowa, dostępność NPC, ochrona i izolacja zmieniają współpracę; neutralny test #103 PASS; bogate cele i zachowania w pełnej sprawie otwarte |
| SOC-01 | P0 | Neutralny demonstrator 800 wpisów + 8 profili | ORG-04 | VERIFIED | Social-smoke QA #25/#33; szablony i lokalny zegar, nie finalna treść |
| SOC-02 | P0 | Integracja generatora, publikacji, moderacji i usuwania z serwerem | WORLD-01..02 | IN PROGRESS | Autorytatywne publikowanie, edycje, usuwanie, 800 neutralnych postów i 50 profili; #103 PASS; różnorodne docelowe treści otwarte |
| SOC-03 | P0 | Lokalny prototyp kopii i PNG po usunięciu | SOC-01 | VERIFIED | Social-smoke; lokalna kopia, nie pełne współdzielenie |
| SOC-04 | P0 | Serwerowe archiwum, prywatne/wspólne dowody i alternatywne ścieżki | SOC-02, ENG-05 | IN PROGRESS | Kopie wersjonowane, alternatywne odblokowanie, serwerowy zapis, prywatność; #103 PASS; PNG klient i test Chromium PASS #103; integracja właściwego biura otwarta |
| SOC-05 | P0 | Docelowo 500–1000+ różnorodnych wpisów, bogate profile | CASE-01, SOC-04 | TODO | 800 szablonowych postów w neutralnej próbce nie jest finalną zawartością; produkcja po CASE-01 |
 
## Narzędzia, przesłuchania, procedury
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| TOOL-01 | P0 | Neutralne dokumenty, wyszukiwarka, mapa, tablica, CCTV | ORG-04 | VERIFIED | QA #33; kontrolowany prototyp, nie docelowe dowody |
| TOOL-02 | P0 | Integracja narzędzi z silnikiem, chronologia i hipotezy | ENG-05, WORLD-02 | IN PROGRESS | 7 fotograficznych powierzchni i nowe API, QA #134 PASS: 2 konteksty, notatki, archiwum, procedury, wznowienie; monitoring szkoleniowy, promptowe pozycjonowanie tablicy, kompletność i UX otwarte |
| TOOL-03A | P0 | Operacyjna mapa Trójmiasta, współdzielone punkty i zdjęcia | TOOL-02 | WORKING | Leaflet, 57 lokalnych granic, podkład OSM, zapis i wersjonowanie pinezek, prywatność, miniatury; QA #146 w toku, realne kafle i odbiór otwarte |
| TOOL-03 | P1 | Laboratorium i raporty badań | TOOL-02 | TODO | Asynchroniczne zdarzenia w czasie gry, stan i historia |
| NPC-01 | P0 | Przesłuchania tekstowe z ograniczoną wiedzą i stanem NPC | WORLD-02 | IN PROGRESS | Autorskie dialogi i konfrontacje z dozwolonych faktów, historia; #103 PASS; model AI odłożony decyzją Michała |
| NPC-02 | P0 | Walidacja odpowiedzi AI, brak spoilerów, fallback, koszty | NPC-01 | BLOCKED | Wybór modelu/API odłożony przez Michała. Dotychczasowy fallback i redakcja danych pozostają; nie uruchamiać LLM ani płatności |
| NPC-03 | P2 | Głos i wideo przesłuchań | NPC-02, ART-02 | TODO | Spójność głosu/twarzy; dostępność i licencja |
| LAW-01 | P0 | Jurysdykcja gry i research procedur | ORG-03 | WORKING | Fikcyjna jurysdykcja, research ELI/gov.pl 16.12.2026 w ENGINE_V2; nie jest pełnym audytem aktualnego polskiego prawa |
| LAW-02 | P0 | Wnioski i niezależne decyzje sądu/prokuratury | LAW-01, TOOL-02 | IN PROGRESS | 9 rodzajów wniosków, organy, opóźnienie, ważność, ponowna ocena po nowym dowodzie; #103 PASS neutralny; reguły i UI do odbioru |
| LAW-03 | P0 | Czynności: zatrzymanie/areszt, przeszukanie, ochrona świadka, obserwacja, badania | LAW-02, WORLD-02 | IN PROGRESS | Zatrzymanie/areszt, wygaśnięcie i zwolnienie, ochrona, działania i pozyskanie dowodów; #103 PASS; część skutków zależy od pakietu sprawy |
| LAW-04 | P0 | Skargi, pozwy, obrona, media, kontrola, przełożeni | LAW-03 | IN PROGRESS | Skarga obrony, kontrola, wyjaśnienia, roszczenie, media i odwołanie jako stan/zdarzenia; #103 PASS; osobne interfejsy i bogatsze rozstrzygnięcia otwarte |
| LAW-05 | P0 | Sankcje, odsunięcie, przegrana i alternatywne finały | LAW-04 | IN PROGRESS | Odmowa bez kary, ograniczenie, powtórne naruszenie/odsunięcie, przekazanie hosta i porażka zespołu; #103 PASS w neutralnych testach; balans i pozostałe ścieżki otwarte |
| LAW-06 | P0 | Raport końcowy i ocena dowodów/procedury | TOOL-02, LAW-05 | IN PROGRESS | Wieloczęściowy raport z alternatywnymi grupami dowodów i śladem procedur; #103 PASS; bez semantycznej oceny wolnego tekstu, pełne epilogi otwarte |
 
## Vertical slice, sprawa 001, multimedia
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| RES-01 | P0 | Baza researchu Trójmiasta i źródła | ORG-01 | VERIFIED | SOURCES.md, historyczny audyt; prawa konkretnych assetów osobno |
| CASE-00 | P0 | Dotychczasowa krótsza prywatna sprawa i macierz | RES-01 | WORKING | Audyt papierowy starego zakresu; wymaga redesignu, NIE 20 h |
| SLICE-01 | P0 | Grywalna prywatna Alpha 0.1, cel 60–90 min, solo i grupa | UI-04, ENG-05, SOC-04, LAW-06 | WORKING | Prywatny pakiet: 6 NPC, 38 odpowiedzi, 27 dokumentów, dwie ścieżki poprawne i dwa niepowodzenia PASS; lokalny launcher/API PASS; Windows i ślepy test czasu otwarte, kooperacja między komputerami wymaga wdrożenia |
| CASE-01 | P0 | Prywatny redesign 10–20 h, chronologia, NPC, sieć dowodów | SLICE-01, CASE-00 | TODO | Audyt spójności i alternatyw, brak podziału ról, warunki zakończeń |
| CASE-02 | P0 | Produkcja pełnej sprawy, dokumentów, raportów, powiązań | CASE-01 | TODO | Komplet dowodów i testy, zero placeholderów |
| ART-01 | P1 | Syntetyczny klip CCTV z interakcjami | TOOL-01 | VERIFIED | Neutralne QA; NIE fotorealistyczne wideo |
| ART-02 | P1 | Docelowa fotorealistyczna oprawa, intro, CCTV, audio i wideo | UI-04, SLICE-01, CASE-01 | TODO | Ocenione próbki, spójność, prawa, napisy, wydajność |
| ART-03 | P2 | Rzeczywiste kamery wyłącznie jako kontekst | RES-01 | BLOCKED | Prawa/CORS/aktualność niezweryfikowane; kontrolowany fallback działa |
 
## Testy, desktop i dystrybucja
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| QA-01 | P0 | Bieżące automatyczne QA neutralnego prototypu | ORG-04 | VERIFIED | QA #33 PASS (kod bazowy), QA #29 FAIL historyczny |
| QA-02 | P0 | Fizyczne urządzenia i różne sieci 1/2/4/8 | ENG-06 | TODO | Rzeczywiści testerzy, utrata sieci/reconnect, prywatność |
| QA-03 | P0 | Ślepe testy sprawy, balans 20/15/10 h | CASE-02, SOC-05, ART-02 | TODO | Pomiar czasu, zero błędów blokujących, bez spoilerów |
| REL-01 | P1 | Porównanie Electron/Tauri i opcjonalny spike UE5 | SLICE-01 | TODO | Windows build/instalacja, koszt i przewaga; decyzja o kliencie |
| REL-02 | P0 | Produkcyjny hosting, bezpieczeństwo, koszty AI, audyt licencji | ENG-06, QA-03 | TODO | Akceptacja wydatków, audyt prywatnych danych i licencji; brak płatności bez zgody |
| REL-03 | P1 | Windows .exe, test dystrybucji i Steam beta | REL-01..02 | TODO | Rzeczywisty build i instalacja, zgoda na publikację |
| REL-04 | P2 | Edytor spraw, generator/walidator i następne kampanie | REL-03 | TODO | Druga niezależna sprawa bez zmian rdzenia; model komercyjny osobno |
 
Najbliższe: zweryfikować integration-v2 (UI-05, ENG-04/05 i TOOL-02), odbiór nowego menu i zbliżeń, potem neutralny SLICE-01. AI odłożone decyzją Michała. Zachować stare wersje i prywatną fabułę. Bez wdrożenia i scalenia do main przed odbiorem.
