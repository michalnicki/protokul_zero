# Engine v1 — neutralny kontrakt i granice prototypu

**Uwaga:** rozszerzenia v2 i aktualne ograniczenia są w [ENGINE_V2.md](ENGINE_V2.md). Ten dokument pozostaje historią wcześniejszej wersji.
16.12.2026 · ENG-02, spike ENG-04/05, WORLD, SOC, TOOL, NPC i LAW. Branch engine-p0-foundation. Nie jest pełną grą ani produkcyjnym API. Nie zawiera fabuły właściwej sprawy. Bez zmiany UI lub hostingu.
 
## Architektura
- engine/core.cjs: czyste funkcje validatePackage, createState, addPlayer, tick, command, project. Stan i prywatny pakiet oddzielone; mutacje zwracają kopię. Klient nie przesyła prawdy, czasu, roli, wyniku ani stanu świata.
- engine/local-server.cjs: osobny lokalny serwer Node, prywatny katalog danych, jeden proces. Nie zastępuje backend/server.cjs ani starego zapisu. Brak automatycznej migracji. Serwer wiąże tylko loopback.
- engine/neutral-case.cjs: wyłącznie sztuczne dane do testów, nie scenariusz produkcyjny. Prywatne pakiety spraw dostarczane oddzielnie, nie kopiować do Git.
- tests/engine-smoke.cjs: testy czystego modelu oraz rzeczywiste HTTP na localhost. CI job engine-smoke obok istniejących testów.
 
## Kontrakt transportowy (REST v1, wersja robocza)
POST /api/v1/rooms z caseId -> roomId, playerId, token, invite (201).
POST /api/v1/rooms/:roomId/join z invite -> roomId, playerId, token (201).
GET /api/v1/rooms/:roomId/state -> projekcja dla gracza, Authorization: Bearer token.
POST /api/v1/rooms/:roomId/commands -> polecenie z unikalnym id i type + parametry, Bearer token; zwraca projekcję.
Błędy: 400 błędny format/nieznane polecenie; 403 brak uprawnienia; 404 niedostępny materiał; 409 konflikt rewizji, idempotencji, pojemności, zakończenie sprawy, otwarta kontrola; 413 limit ciała.
Identyfikacja z tokenu, nie z payloadu. Retry identycznego polecenia z tym samym id nie wykonuje ponownie efektu. Konflikt edycji notatki/pina wymaga ponownego pobrania stanu. Nie przesyłać tokenów w URL/logach. Zaproszenie wielokrotnego użytku w prototypie; w produkcji wygasanie/rotacja/odwołanie i rate limits.
 
## Pakiet i stan
Pakiet schemaVersion=1, id, version, title, facts, npcs (knowledge, authored replies), posts, evidence, events, initialEvidence, rubric. Walidacja referencji, unikalnych ID i zakresu wiedzy; pełne schematy, integralność zasobów, migracje i podpis wersji nadal do wykonania.
Stan ma revision, caseId/version, minute, paused, players, notes, captures, pins, timeline, revealed, posts, npcStatus, conversations, requests, reviews, sanctions, report, finished, processed, eventLog, executed. W projekcji nie wysyłać całego stanu: brak przyszłych zdarzeń, odpowiedzi, tajnych faktów, credentiali i logu poleceń; materiały prywatne tylko właścicielowi. Gracze mają te same narzędzia; host zarządza zegarem i technicznym dołączaniem, nie ma przewagi śledczej.
 
## Polecenia prototypu
clock.resume/pause (host); note.create/edit/share (wersja i widoczność); capture.post/share (niezmienna kopia tekstowa, nie PNG); pin.add/move (wspólne i wersjonowane); timeline.add; npc.ask (autorskie odpowiedzi w ograniczonym zakresie, bez LLM); legal.request/execute (uproszczone reguły ćwiczenia); legal.violate_training (jawnie potwierdzony przykład czynności mimo odmowy, odroczona kontrola); report.submit (neutralna rubryka).
Zegar: server tick, deterministyczna kolejność czasu i ID, kontrola aktywności przez lease, restart wymusza pauzę; brak nadrabiania czasu poza sesją. Brak klientowego tick endpointu. Test może wywołać advance bezpośrednio. Dalsze: jawna semantyka pauzy, seed i replay z pełnego logu, relacje/rutyny/cel NPC, niezawodna obsługa zdarzeń i kolejność konkurencyjnych akcji.
 
## Instytucje i konsekwencje — projekt
Wniosek nie jest akcją. W przyszłości osobne stany draft/submitted/review/approved/denied/expired/executed/appealed; decyzje przypisane do właściwej instytucji i obowiązującego zakresu, dokumentują źródła, podstawę i uzasadnienie. Weryfikacja przesłanek na podstawie wiedzy dostępnej w chwili decyzji, nie klucza sprawy. Nie karać za uczciwy błąd lub samą odmowę. Odmowa i zignorowanie odmowy to odrębne zdarzenia. NPC, obrona, media i przełożeni reagują na rzeczywiste skutki i informacje, które poznali. Kontrola: zgłoszenie -> wyjaśnienia -> decyzja -> ewentualne zaskarżenie; ograniczenie uprawnień, odsunięcie, przeniesienie administracyjnej funkcji hosta, porażka zespołu tylko w uzasadnionych warunkach. Pozwy/roszczenia osobnym wątkiem. Zabezpieczyć ciągłość dowodów, dokumentację i alternatywne drogi śledztwa.
Obecny kod jest celowo prostym przykładem fikcyjnej mechaniki: tag materiału przypisany do podmiotu, trzy rodzaje wniosków, odmowa/zgoda, jedno szkoleniowe naruszenie i odroczona sankcja. Nie odwzorowuje polskiego prawa i nie jest ostatecznym balansem. Nie używać tej reguły w pełnej sprawie.
 
## LAW-01 — wstępna baza źródeł (nie pełny audyt)
Rekomendacja: fikcyjna procedura inspirowana polskim systemem, osadzona w fikcyjnym zespole, odrębne zatwierdzenie modelu jurysdykcji przed produkcją.
- Kodeks postępowania karnego, tekst jednolity Dz.U. 2026 poz. 490: https://eli.gov.pl/eli/DU/2026/490/ogl — karta wskazuje późniejsze nowelizacje; przed implementacją sprawdzić aktualną wersję i datę świata gry. Rozdzielić zatrzymanie od tymczasowego aresztowania, kompetencje, kontrolę sądową, przeszukanie, obronę, odszkodowanie i zadośćuczynienie. Nie sprowadzać realnych przesłanek do jednego tagu dowodowego.
- Ustawa o ochronie i pomocy dla pokrzywdzonego i świadka, Dz.U. 2026 poz. 1306: https://eli.gov.pl/eli/DU/2026/1306/ogl
- Prokuratura Okręgowa w Warszawie, informacje dla świadka: https://www.gov.pl/web/po-warszawa/jestem-swiadkiem
- Ministerstwo Sprawiedliwości, poradnik pokrzywdzonego: https://www.gov.pl/web/sprawiedliwosc/poradnik-osoby-pokrzywdzonej
Źródła sprawdzone 16.12.2026 jako punkt wyjścia. Pełne przypisanie przepisów, aktualizacja nowelizacji, konsultacja prawna i uzgodnienie reguł gry nadal otwarte. Nie traktować jako porady prawnej.
 
## Następne kroki i blokady
1. Odbiór UI-03/04 na osobnym branchu; potem integracja transportu z klientem bez zmiany wyglądu.
2. ENG-02: pełne schematy JSON/OpenAPI, odseparowany loader pakietów, kontrakt błędów, migracja zapisów. ENG-04/05: przegląd prywatności, testy 1/2/4/8 oraz fizycznych klientów, UI tablicy, notatek i zrzutów PNG.
3. ENG-06: trwała baza, transakcje, backup, retencja, HTTPS, audyt, ograniczenie żądań, monitoring, koszty, mechanizm rotacji zaproszeń. Lokalny JSON nie jest produkcyjną bazą.
4. WORLD: generator zdarzeń i rutyn, graf relacji, konsekwencje, kontrolowany seed, replay. SOC: integracja 800-postowego demonstratora, wersje/edycja/moderacja, archiwum PNG, wyszukiwarka i alternatywne drogi dowodowe.
5. NPC: interfejs providera LLM, minimalny kontekst wyłącznie dozwolonych faktów, odpowiedź strukturalna i walidacja względem świata, ograniczenia budżetowe, timeout i fallback; nie uruchomiono płatnego API. Samo dopasowanie fraz nie jest AI.
6. LAW: pełne reguły, procedury, niezależne instytucje, odwołania, kontrola konsekwencji, wielowymiarowy raport; poprawić treningowy uproszczony wynik przed integracją.
7. SLICE-01: dopiero po integracji kompletna neutralna pętla 45–60 min i ślepy test; produkcja pełnej sprawy, social content, testy fizyczne oraz hosting pozostają zależne od odbioru.
 
## Uruchomienie lokalne
Node >=22. node tests/engine-smoke.cjs. Serwer: PZ_ENGINE_DIR=/prywatny/katalog node engine/local-server.cjs (port 8788; tylko lokalnie). Nie używać do publicznego wdrożenia. Nie publikować katalogu zapisów.
