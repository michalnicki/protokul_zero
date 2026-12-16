# PROTOKUL ZERO — jedyny operacyjny backlog v2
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
| UI-03 | P0 | Fotorealistyczne statyczne urządzenia i narzędzia | UI-02 | IN PROGRESS | Wyjątek po częściowym odbiorze UI-02 obejmuje tylko monitor. 12fd1c6, lokalne QA PASS. Do oceny zgodność z biurem, ruch i osadzenie UI na matrycy. Pozostałe sześć widoków poza próbą |
| UI-04 | P1 | Spójne światło, dźwięk tła, dostępność | UI-03 | TODO | Odbiór wizualny, czytelność, klawiatura/dotyk |
 
## Fundament silnika i współpraca
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| ENG-01 | P0 | Dotychczasowy backend neutralnego labu: pokoje, tokeny, zapis, reconnect | ORG-04 | VERIFIED | QA #33; Chromium/local, NIE fizyczne urządzenia |
| ENG-02 | P0 | Kontrakt API niezależny od klienta, wersjonowanie pakietów | ENG-01 | TODO | Schemat, walidacja, odseparowana prywatna prawda |
| ENG-03 | P0 | Solo bez przełączania stanowisk (obecny prototyp) | ENG-01 | VERIFIED | QA #33; nie oznacza pełnej sprawy |
| ENG-04 | P0 | Kooperacja 1–8 bez narzuconych ról, wspólny dostęp | ENG-02 | TODO | 1/2/4/8 klientów; brak filtrów A/B; autoryzacja, reconnect, migracja starych zapisów |
| ENG-05 | P0 | Wspólna tablica/notatnik, prywatne notatki/zrzuty, publikowanie kopii | ENG-04 | TODO | Konflikty, autorstwo, prywatność, równoczesna praca i restart |
| ENG-06 | P0 | Trwała baza i bezpieczny produkcyjny backend | ENG-02..05 | TODO | HTTPS, backup, retencja, izolacja sesji, limity, kontrola danych i kosztów |
| ENG-07 | P1 | Obecność, aktywność partnera, opcjonalne zadania/komentarze | ENG-05 | TODO | Bez wymuszonej roli; test wieloosobowy |
 
## Żywy świat
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| WORLD-01 | P0 | Autorytatywny zegar, pauza, kolejka zdarzeń, seed i replay | ENG-04 | TODO | Tożsamość stanu, brak upływu poza sesją, restart |
| WORLD-02 | P0 | NPC: wiedza, relacje, rutyny, reakcje | WORLD-01 | TODO | Deterministyczne skutki, żadnej zmiany faktów wstecz |
| SOC-01 | P0 | Neutralny demonstrator 800 wpisów + 8 profili | ORG-04 | VERIFIED | Social-smoke QA #25/#33; szablony i lokalny zegar, nie finalna treść |
| SOC-02 | P0 | Integracja generatora, publikacji, moderacji i usuwania z serwerem | WORLD-01..02 | TODO | Synchronizacja, ponawianie, deterministyczne zdarzenia |
| SOC-03 | P0 | Lokalny prototyp kopii i PNG po usunięciu | SOC-01 | VERIFIED | Social-smoke; lokalna kopia, nie pełne współdzielenie |
| SOC-04 | P0 | Serwerowe archiwum, prywatne/wspólne dowody i alternatywne ścieżki | SOC-02, ENG-05 | TODO | Kopia trwała, czas/źródło/wersja, brak wycieku, ukończenie bez pojedynczego postu |
| SOC-05 | P0 | Docelowo 500–1000+ różnorodnych wpisów, bogate profile | CASE-01, SOC-04 | TODO | Chronologia, różnorodność, wyszukiwanie, test obciążenia; nie liczyć duplikatów |
 
## Narzędzia, przesłuchania, procedury
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| TOOL-01 | P0 | Neutralne dokumenty, wyszukiwarka, mapa, tablica, CCTV | ORG-04 | VERIFIED | QA #33; kontrolowany prototyp, nie docelowe dowody |
| TOOL-02 | P0 | Integracja narzędzi z silnikiem, chronologia i hipotezy | ENG-05, WORLD-02 | TODO | Wspólna dedukcja, wyszukiwanie i źródła, ślad czynności |
| TOOL-03 | P1 | Laboratorium i raporty badań | TOOL-02 | TODO | Asynchroniczne zdarzenia w czasie gry, stan i historia |
| NPC-01 | P0 | Przesłuchania tekstowe z ograniczoną wiedzą i stanem NPC | WORLD-02 | TODO | Swobodne pytania, konfrontacje, zeznania i historia |
| NPC-02 | P0 | Walidacja odpowiedzi AI, brak spoilerów, fallback, koszty | NPC-01 | TODO | Testy sprzeczności, prompt injection, zakres wiedzy, awaria usługi |
| NPC-03 | P2 | Głos i wideo przesłuchań | NPC-02, ART-02 | TODO | Spójność głosu/twarzy; dostępność i licencja |
| LAW-01 | P0 | Jurysdykcja gry i research procedur | ORG-03 | TODO | Spójne reguły, rozróżnienie fikcji od realnego prawa |
| LAW-02 | P0 | Wnioski i niezależne decyzje sądu/prokuratury | LAW-01, TOOL-02 | TODO | Zgoda/odmowa, uzasadnienie, stan, dostęp do dowodów |
| LAW-03 | P0 | Czynności: zatrzymanie/areszt, przeszukanie, ochrona świadka, obserwacja, badania | LAW-02, WORLD-02 | TODO | Konsekwencje i zmiany świata, brak automatycznego sukcesu |
| LAW-04 | P0 | Skargi, pozwy, obrona, media, kontrola, przełożeni | LAW-03 | TODO | Naruszenia vs rzetelne błędy; skutki proporcjonalne, wyjaśnialne, odroczone |
| LAW-05 | P0 | Sankcje, odsunięcie, przegrana i alternatywne finały | LAW-04 | TODO | Uzasadnione i bezpodstawne działania, test solo/grupy, brak arbitralnego game over |
| LAW-06 | P0 | Raport końcowy i ocena dowodów/procedury | TOOL-02, LAW-05 | TODO | Pełne/częściowe rozwiązanie, brak dowodów i błędne zakończenie |
 
## Vertical slice, sprawa 001, multimedia
| ID | P | Zadanie | Zależność | Status | Kryterium odbioru / dowód |
|---|---|---|---|---|---|
| RES-01 | P0 | Baza researchu Trójmiasta i źródła | ORG-01 | VERIFIED | SOURCES.md, historyczny audyt; prawa konkretnych assetów osobno |
| CASE-00 | P0 | Dotychczasowa krótsza prywatna sprawa i macierz | RES-01 | WORKING | Audyt papierowy starego zakresu; wymaga redesignu, NIE 20 h |
| SLICE-01 | P0 | Neutralny pełny wycinek 45–60 min, solo i grupa | UI-04, ENG-05, SOC-04, NPC-02, LAW-06 | TODO | Ślepy test, zmierzony czas, akceptacja bez spoilerów |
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
 
Najbliższe zadanie to ocena próby monitora. Nie rozszerzać UI-03 ani nie scalać PR #1 przed akceptacją wizualną. ENG-02 można projektować równolegle jako ograniczony kontrakt API. Nie implementować nowych spraw przed SLICE-01. Nie ujawniać fabuły.
