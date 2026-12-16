# Status produkcji (bez spoilerów)

## Nadrzędna decyzja produkcyjna Michała — 16.12.2026
Ta decyzja zastępuje wcześniejsze cele czasu rozgrywki (20/15/10 h, 60–90 min) oraz obowiązek zatwierdzania małych etapów przed dalszą produkcją. Czas wynika z jakości i złożoności śledztwa; nawet 60 h u niedoświadczonego gracza jest akceptowalne. Nie sztucznie wydłużać. 80% wysiłku na zawartość, immersję i rozgrywkę, maksymalnie 20% na technikę. Pracować autonomicznie w dużych blokach do uzyskania grywalnego rezultatu, bez pytań o drobne decyzje, bez nadmiernej dokumentacji. Zachować bezpieczeństwo, możliwość rollbacku i końcowy test całości. Cel: kompletna, wymagająca, nieliniowa sprawa, którą tester może rozwiązać od początku do końca.
Priorytety: autorski, zróżnicowany świat społecznościowy (setki znacząco różniących się wpisów, bogate profile, komentarze, relacje, naturalne daty, dynamiczne zmiany i zapis stanu; nie mnożyć identycznych szablonów); liczne wiarygodne dowody i fotografie, dokumenty, monitoring, rozmowy i fałszywe tropy; logiczne alternatywne ścieżki dedukcji i konsekwencje; immersyjny interfejs. Zlikwidować powtarzalność obecnego feedu i limit widoku najstarszych 20 postów. Naprawić błąd DNS gotowości tunelu, bez uzależniania produkcji od hostingu. AI nadal odłożone, rozbudować dialogi autorskie. Nie publikować fabuły, klucza ani prywatnych danych w repo, logach lub odpowiedziach. Pracować na istniejącym prywatnym pakiecie server-data poza repo; zachować oryginał. Bez zakupów, zewnętrznego hostingu i publikacji bez osobnej zgody. Końcowy rezultat: faktycznie uruchamialna paczka i sprawdzona kompletna pętla gry; nie obiecywać terminu ani deklarować testu bez dowodu.


## Alpha 0.1 — prywatna paczka testowa, checkpoint 16.12.2026
- Kod 2a8ea6d, branch playable-alpha. Prywatna zawartość przygotowana poza GitHubem i połączona lokalnie z neutralnym artefaktem build #2 (49810661498, PASS). 27 kart dokumentów JPEG, autoryzowany dostęp tylko po ujawnieniu, bez klucza w projekcji. 6 NPC, 38 odpowiedzi/konfrontacji, 33 autorskie posty, 11 dalszych czynności. Bez LLM, bez produkcyjnego hostingu.
- Dwie poprawne ścieżki i dwa błędne/niepełne rozstrzygnięcia przeszły test prywatnego silnika; replay, dynamiczne wpisy i prywatność PASS. Launcher, SQLite i HTTP na dostępnym Linuxie PASS; załączniki ujawnione dostępne z tokenem, niezabezpieczone/nieujawnione niedostępne. ZIP Windows x64 z Node 22.16.0, START.cmd i instrukcją, około 40 MiB; Windows fizycznie nie testowany, lokalny Chromium zablokowany polityką środowiska. Neutralne testy CI #152 5/5 PASS; #153 odczyt 4 PASS, starszy browser-smoke w toku. Paczka do prywatnego ślepego testu solo; cel 60–90 min niezmierzony, brak połączenia między osobnymi PC bez hostingu. Nie publikować prywatnej paczki, nie kopiować rozwiązań do repo. Odbiór przez testera i realistyczne zdjęcia/wideo otwarte.


## Playable Alpha 0.1 — 16.12.2026
- Michał zatwierdził priorytet kompletnej, niezależnej sprawy demonstracyjnej (cel 60–90 min, nie gwarancja), bez LLM. Branch playable-alpha od bed5382 (QA #149 PASS 5/5). Prywatny pakiet poza repo, nie publikować odpowiedzi ani danych. Lokalna paczka dla testera, bez zmiany hostingu. Dopracowano odprawę, metadane dowodów, tematy autorskich rozmów i pozyskiwanie materiałów przez rozmowy. Odbiór i ślepy test nadal otwarte.


## Mapa operacyjna i oprawa chłodna — 16.12.2026
- Branch map-premium od integration-v2 ba0a0a5; kod 6d09eef, testy 54eb735. Bez zmian main, hostingu, AI ani właściwej fabuły.
- Leaflet 1.9.4 lokalnie, rzeczywiste uproszczone granice 57 dzielnic Gdańska i Gdyni (import #2 PASS), zewnętrzny podkład OpenStreetMap dla prototypu, zoom/pan, warstwy, filtr, pełny obszar pracy. Granice Sopotu niezweryfikowane, brak osobnej warstwy. W razie braku kafli lokalne granice i pinezki działają. Warunki dostawcy podkładu do ponownego audytu przed wydaniem; nie pobierać kafli masowo ani offline.
- Współdzielone/prywatne punkty, kategorie/statusy, opis i współrzędne, powiązania z ujawnionymi materiałami i osobami, notatkami i archiwum, miniatura JPEG do 33 KB; weryfikacja uprawnień, wersji i referencji serwerowo, zapis i replay. Limit 120 punktów na sesję. Nie jest to magazyn zdjęć w pełnej jakości.
- Chłodna paleta, bez zmiany fotografii źródłowych; grading CSS i nowe kroje interfejsu. Odbiór premium i ewentualna wymiana fizycznych rekwizytów pozostają otwarte. Testy #146 rozpoczęte, bez deklaracji PASS przed wynikiem.


## Integracja UI/Engine v2 — 16.12.2026 · WORKING
- Branch integration-v2 łączy historię PR #2 i #3; merge commit f5594ca. Stare branche i main 74eba90 zachowane. Nowy start: npm run start:integrated z PZ_ENGINE_DIR poza repo; localhost:8788. Stary npm start pozostaje niezmieniony.
- Nowy fotograficzny ekran tytułowy: menu solo/grupa/dołącz/wznów, bez starej grafiki motion comic. Wszystkie 7 zdjęć i animacje Codexa wykorzystane w nowym kliencie; stan pochodzi z v2 API. Wnioski, rozmowy, materiały, wyszukiwarka, zrzuty, notatki, hipotezy, mapa i raport mają interfejs. Próbki neutralne, nie właściwa sprawa.
- Pierwsze QA integracji #129 ujawniło brak reakcji na fragment zaproszenia przy nawigacji w tej samej stronie. Poprawka bab380b; nowszy QA #134 na 3e5a1f4: wszystkie 5 jobów PASS. PR #4 otwarty jako draft. Zrzuty: https://github.com/michalnicki/protokul_zero/actions/runs/49794827790/artifacts/16998561678. Obejrzano ekran desktop/mobile i 7 powierzchni. Ostatnie znane heads PR #2 i #3 miały zielone CI (#47 i #119).
- Odbiór menu i całości oprawy, pełne testy, UI dla bardziej zaawansowanej tablicy i procedur, docelowy monitoring i neutralny slice otwarte. Brak AI, zmiany hostingu, publikacji, kosztów i prywatnej fabuły. Nie scalać main przed odbiorem.

## Engine v2 — rozszerzenie P0 (16.12.2026)
- Branch engine-p0-foundation, PR #3. Kod/testy ba3bc50, dokumentacja ENGINE_V2.md aed5f90. Bez scalenia, zmian oprawy Codexa, publicznego wdrożenia, prywatnej sprawy, licencji i kosztów.
- Rozszerzenia: 9 fikcyjnych procedur, terminy i wygasanie, ponowny wniosek, zatrzymanie/areszt/zwolnienie, ochrona, udokumentowane wyniki czynności, skarga/kontrola/roszczenie/media, sankcje i transfer hosta; seed, 800 postów/50 profili tła, edycja, utrwalanie, rutyny i konflikt, hipotezy, alternatywne dowody, konfrontacje; SQLite i zachowanie JSON, klient API/PNG, wyszukiwarka, ścisły kontrakt, dziennik i replay, wieloczęściowy raport.
- CI #103 engine-smoke PASS wszystkie cztery testy: https://github.com/michalnicki/protokul_zero/actions/runs/49792428398/job/153403160267. Social-smoke i lab-smoke PASS; w tym nowy test klienta Chromium i PNG. Legacy browser-smoke: in_progress w momencie odczytu. Nie mylić neutralnej funkcjonalności z gotową grą. Szczegóły ENGINE_V2.md.
- AI celowo odłożone na decyzję Michała. Bez dostawcy/modelu/API; pozostaje deterministyczny dialog i konfrontacje. Procedury są fikcyjnym modelem gry, nie pełną implementacją prawa.
- Otwarte: integracja realnego UI po PR #2, docelowa treść i zachowania, semantyczna ocena raportu, bogatsze odwołania, realna infrastruktura/bezpieczeństwo, fizyczne urządzenia, neutralny vertical slice i pełna sprawa. Nie oznaczać całego P0 jako ukończone.


## Engine P0 — neutralny spike, osobny branch (16.12.2026)
- Base main 74eba90; branch engine-p0-foundation. Kod 5aaa835, kontrakt cbb0c81. Brak zmian istniejącego UI, uruchamiania gry, publicznego preview, licencji, hostingu i prywatnego scenariusza.
- Nowy rdzeń, lokalne API, neutralny pakiet i testy: 8 klientów HTTP, izolacja tokenów i pokoi, redakcja danych, prywatne/wspólne notatki i tekstowe kopie, wersjonowanie pinów, zegar, zdarzenia, rozmowy autorskie, uproszczone fikcyjne wnioski, odroczone odsunięcie, raport, zapis/restart. engine-smoke #58 PASS: https://github.com/michalnicki/protokul_zero/actions/runs/49789233319/job/153392210648. Nie jest pełną integracją gry, LLM ani symulacją polskiego prawa.
- Backlog P0 oznaczono IN PROGRESS tylko tam, gdzie istnieje ograniczony kod/kontrakt. Pozostałe wymagania, produkcja sprawy, licencje, bezpieczeństwo produkcyjne i playtesty otwarte. Szczegóły ENGINE_V1.md.
- Następne: zaakceptować UI Codexa, przegląd PR silnika, pełne schematy, migracja i integracja ENG-02/04/05, dopiero dalej WORLD. Nie scalać na ślepo dokumentacji z dwóch branchy. Nie obniżać testów.




## UI-03 — 16.12.2026 · WORKING · siedem przedmiotów

- Michał zaakceptował kierunek wizualny laptopa i zlecił pełny zakres UI-03. Do odbioru pozostaje zestaw siedmiu ujęć. UI-04 pozostaje w TODO.
- Branch `ui-03-monitor` kontynuuje próbę c6d39aa. Implementacja i testy w 1f31ce4. Zależne zmiany z UI-02 są częścią historii tego brancha, więc przed odbiorem nie scalać żadnego PR. Próbę można uruchomić osobno przez `git worktree add --detach ../monitor-review c6d39aa` i `PORT=8790 node backend/server.cjs` w nowym katalogu. Main 74eba90 zachowany.
- Po wybraniu „Zagraj solo” dostępne jest siedem stref. Zdjęcia S-032–S-038 obejmują laptop, teczkę, telefon, mapę, tablicę, notatnik i rewers odbitki na raport. Zewnętrzny pasek udostępnia powrót, notatnik i raport. Esc wraca do przedmiotu w biurze. Długie treści przewijają się na powierzchni przedmiotu.
- Ten sam mechanizm działa na serwerze i w statycznym podglądzie solo. Dotychczasowe uprawnienia kooperacji, dane, schemat zapisu, monitoring szkoleniowy i mechaniki pozostają bez rozszerzeń. Nie zmieniano licencji ani hostingu.
- Testy i ograniczenia w QA. Następny krok to ocena spójności ujęć, ruchu i czytelności na urządzeniach Michała.

## Historia UI-03 — 16.12.2026 · próba monitora

- Odbiór UI-02 jest częściowy. Michał pozytywnie ocenił główny kadr biura i potwierdził działanie zbliżeń. Oprawa mockupów CSS nie uzyskała akceptacji. [PR #1](https://github.com/michalnicki/protokul_zero/pull/1) pozostaje bez scalenia.
- Osobny lokalny branch `ui-03-monitor` od `ui-02-office` (1e5c12a). Kod i testy 12fd1c6. Powrót do poprzedniego wariantu przez `git switch ui-02-office` i restart serwera. Brak zmian publicznego podglądu i zapisów.
- Próbę otwiera kliknięcie laptopa w trybie solo. Aktywny obszar w S-031 ma przybliżony prostokąt (616, 426, 350, 200). W S-032 jest to (197, 73, 1276, 716). Wartości w pikselach oznaczają x, y, szerokość i wysokość. W `frontend/assets/office.js` obiekt `monitor` wiąże oba kadry. Przy podmianie zdjęcia należy ponownie zmierzyć matrycę i zaktualizować test. Obecne dopasowanie zakłada frontalny kadr.
- Przejście 840 ms synchronizuje przesunięcie i skalowanie dwóch zdjęć, następnie rozświetla warstwę interaktywną. Redukcja ruchu pomija animację. Monitoring zachowuje syntetyczny materiał szkoleniowy. Na wąskim ekranie przewijanie odbywa się w obrębie matrycy.
- Zmiana narzędzia z niezapisaną notatką wymaga potwierdzenia. Ponowne wybranie notatnika zachowuje tekst.
- Bramka otwarta. Michał oceni ciągłość ruchu, wygląd laptopa i czytelność. Bez rozpoczęcia pozostałych sześciu scen.

## Poprzedni checkpoint UI-02 — 16.12.2026 · WORKING
- Lokalny branch `ui-02-office`, kod i testy `7ab8a39`. Powrót do bazy przez `git switch main` (74eba90) i ponowne uruchomienie serwera. Bez publikacji, migracji zapisów i zmian uprawnień.
- Audyt wykazał dwa renderery biura, natychmiastową wymianę widoku oraz brak testów ruchu. Lab i statyczny podgląd korzystają teraz ze wspólnych plików office.js i office.css. Serwer udostępnia oba pliki pod konkretnymi ścieżkami. Przy kopiowaniu podglądu zachować katalog assets.
- Siedem zbliżeń solo z kadru S-031, szybki powrót przyciskiem lub Esc, przywracanie fokusu i przewijania. Dotychczasowe ograniczenia kooperacji pozostają. Lokalny Chromium PASS, szczegóły w QA.
- Następny krok to ocena płynności i czytelności UI-02 przez Michała na komputerze i telefonie. Oprawa urządzeń jest próbna. Docelowe grafiki należą do UI-03.

## Poprzedni checkpoint v2 — 16.12.2026
- Rebaseline zakresu: pełny fotorealizm, zbliżenia do mockupów, 1–8 graczy bez ról, wspólne i prywatne materiały, aktywna symulacja świata, przesłuchania, procedury oraz odpowiedzialność, docelowo 20/15/10 h. Wydanie Windows/Steam jako cel, nie zobowiązanie. DESIGN/ROADMAP/BACKLOG zastępują wcześniejszy zakres.
- Stan kodu przed zmianą dokumentacji: main 2a050d80a5cc44992370cc99775d783cd3aa0082. QA #33 https://github.com/michalnicki/protokul_zero/actions/runs/49768412624 PASS; publikacja #5 https://github.com/michalnicki/protokul_zero/actions/runs/49768412296 PASS. QA #29 FAIL (test oczekiwał #switch-seat), kolejne #32 i #33 PASS. Nie potwierdza nowych wymagań.
- Działa w neutralnych prototypach: jedno fotograficzne biuro solo, hotspoty, backend pokojów i zapisu/reconnect, narzędzia dowodowe, syntetyczny CCTV, social-lab 800 szablonowych wpisów, lokalne usuwanie i kopia PNG. Kooperacja nadal oparta na starym rozdziale ról; nowa architektura niezaimplementowana. Brak fizycznych testów urządzeń, docelowego wideo, pełnej sprawy, nowego silnika świata, AI przesłuchań i procedur.
- Dotychczasowy prywatny scenariusz i research zachowane; konieczny redesign po odbiorze nowego neutralnego vertical slice. Nie ujawniać fabuły ani prywatnych identyfikatorów.
- Następne: UI-02 zbliżenia do mockupów, UI-03 statyczne urządzenia, UI-04 odbiór; ograniczone projektowanie ENG-02 kontraktu API. Nie rozpoczynać produkcji głównej sprawy ani migracji UE5.
- Decyzja techniczna: zachowanie web/Node, preferowany test Electron po vertical slice, Tauri alternatywa, UE5 osobny spike tylko przy konkretnej korzyści 3D. Brak dostępu do lokalnego UE i GPU, żadnego builda Windows ani migracji. Hosting/płatności/licencje bez zmian.
- Commity dokumentacji: roadmap f34c74b, design d17baeb, backlog 4cdec68. To zmiany dokumentacji, nie implementacji.

## Historia checkpointów (stary zakres, zachowany jako dowód)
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

## Checkpoint po migracji — prototyp pionowego wycinka
- Nowe repo: CI #1 (49758201823) obydwa zadania PASS; API, pełne przejście neutralnego treningu w dwóch kontekstach Chromium, odzyskanie po utracie sieci i restarcie, solo z przełączaniem stanowisk i pojedynczym zatwierdzeniem. Nie jest to test fizycznych urządzeń ani pełnej sprawy.
- Branch vertical-slice od bb057f3ddd11537fe01c6020ab6933e742255aa7. Nowe intro treningowe (trzy autorskie sceny SVG, animacja, dźwięk proceduralny), mapa poglądowa Trójmiasta z odnośnikiem do OSM, tablica odczytanych materiałów, zoom/mono/stopklatka CCTV: 7a423e80de9ba3eec67d3109b7080b2ef04d6b5c. Testy: 149f1133a127059a77fbeae54e4a448690da9762. Podgląd statyczny: d04dbe6afbc4b7d29275e8453cbe69793123a0b2.
- Etap 3: mechaniki krytyczne potwierdzone dla neutralnego prototypu. Realne kamery nadal wymagają licencji/dostępu; na razie wyłączone, używamy kontrolowanej rekonstrukcji. Docelowy fotorealizm wideo i jakość ilustracji wymagają osobnej oceny. Etap 4 w toku jako ograniczony prototyp, nie zatwierdzony vertical slice. Długość 15–25 min niezmierzona, brak pełnego materiału treningowego i akceptacji stylistyki.
- Nowe QA #5 (49758862734) uruchomione. Nie scalać ani publikować przed potwierdzeniem wyników. GitHub Pages w nowym repo nadal wymaga potwierdzenia konfiguracji. Stary podgląd pozostaje dostępny.

## Checkpoint rozszerzonego ćwiczenia
- CI #5 (49758862734) obydwa zadania PASS po rozszerzeniu interfejsu. Baza zweryfikowana; bez testu fizycznych urządzeń.
- Nowa neutralna zawartość: 12 dokumentów (6+6) z datami i tabelami, 8 postów na 3 fikcyjnych profilach, wyszukiwanie pełnotekstowe po słowach i dacie, rozróżnienie publikacji/komentarza, dodatkowe wymagane źródła w obu bramkach. Serwer b302567, UI 114076b, QA 898b65b, statyczny adapter 59ecbcb, test statycznego przejścia 97d9802. Nowe pokoje schema 2; istniejące schema 1 zachowują dawną walidację, nie usuwać zapisów. Pełny test migracji starych zapisów jeszcze niewykonany.
- Najnowsze CI należy zweryfikować przed scaleniem. Nie uznawać wstępnej walidacji składni za test rozgrywki. Wciąż etap 4 w realizacji: motion comic to autorskie SVG, CCTV syntetyczne, czas treningu niezmierzony, brak akceptacji stylistyki. Nie rozpoczynać pełnej produkcji etapu 5 przed odbiorem. Brak zmian hostingu i portfolio.

## Żywa sieć — checkpoint 16.12.2026
- CI #10 i #11 rozszerzonego ćwiczenia: oba zadania PASS, łącznie z pełnym statycznym przejściem. Main przesunięty do zweryfikowanego checkpointu 858318f; bez zmian portfolio.
- Nowa decyzja Michała: 500–1000 wpisów w 5–10 funkcjonalnych profilach plus generowane konta tła i nowe treści; instrukcja o moderacji, usuwanie i utrwalanie wpisów. DESIGN.md 0530cac.
- Oddzielny neutralny social-lab.html, 24ee846: 800 wpisów z generatora szablonowego + wpis szkoleniowy, 8 profili, automatyczny zegar, nowe posty i konta tła, kontrolowane usunięcie, lokalne archiwum, eksport PNG rekonstrukcji karty, wyszukiwanie i stronicowanie. Grafiki zastępcze, nie fotografie. To test skali, nie finalna treść i nie integracja z główną sprawą; zegar i archiwum są lokalne, nie synchronizowane. Test social-smoke w CI od 650de93, wynik do sprawdzenia.
- Pages: pierwsza publikacja 49760971802 FAIL w configure-pages: brak włączonego serwisu. Michał musi ustawić Settings > Pages > Source: GitHub Actions. Nie zmieniono hostingu ani nie publikowano na grupach. Stary podgląd w portfolio zachowany.

- CI #25 (49761569678): wszystkie trzy zadania PASS, w tym 800-postowy demonstrator, usunięcie, zachowanie kopii, PNG, wyszukiwanie i mobilny podgląd. Michał potwierdził konfigurację Pages; ponowiono publikację 49761282043, wynik publicznego wdrożenia do sprawdzenia.

## Korekta UX solo i oprawy
- Wideo docelowe odłożone na późniejszą produkcję. Nowy priorytet: rzeczywisty fotograficzny kadr biura i klikalne przedmioty. W solo jedno biuro bez przełączania stanowisk, wszystkie odblokowane źródła dostępne z tego samego miejsca. Kooperacja zachowuje uprawnienia. Zachowano oba rejestry odczytów i starszą notatkę B.
- Asset frontend/assets/office.png, AI-generated dla projektu, 1536×1024, 2502291 B, blob 86e33ea8ce65a7e7b36712c614f3d2cd6a50b863. W kodzie siedem stref na fotografii, opcjonalne oznaczenia i dotykowa lista. Backend i statyczny adapter zmienione; testy zaktualizowane na photo-office. CI #49767878697 do weryfikacji. Nie scalono jeszcze.
