# Backlog — wymagania → zadania → testy
P0 = niezbędne do ukończenia; P1 = jakość wydania; P2 = dodatki. Statusy: N (nie rozpoczęto), W (w toku), B (blokada), V (weryfikacja), A (zaakceptowane).
| ID | Priorytet | Zadanie | Zależność | Kryterium odbioru | Status |
|---|---|---|---|---|---|
| ORG-01 | P0 | Zatwierdzony plan, backup i branch | — | Odczyt refów i wyników CI | A |
| ORG-02 | P0 | Prywatny magazyn fabuły | ORG-01 | Uprawnienia tylko właściciela, brak publikacji spoilerów | A |
| ORG-03 | P0 | Dokumentacja/status/testy | ORG-01 | Rejestry i checkpoint | A |
| RES-01 | P0 | Geografia trzech miast, transport, daty | ORG-03 | Źródła i spójna topografia | A |
| RES-02 | P1 | Archiwa, mapy, fotografie | ORG-03 | Rejestr licencji i źródeł | A (baza; audyt assetów PROD-02) |
| RES-03 | P1 | Prawdziwe afery i wydarzenia, anonimizacja | ORG-03 | Weryfikacja, brak identyfikowalnych fikcyjnych zarzutów | A (baza kandydatów; finalna adaptacja NAR-01) |
| RES-04 | P1 | Lokalny humor, zamknięte lokale, kultura, literatura | ORG-03 | Udokumentowany kontekst i sensowne użycie | A (baza) |
| NAR-01 | P0 | Scenariusz, chronologia i role | RES-01..04 | Spójny prywatny dokument | A (projekt papierowy) |
| NAR-02 | P0 | Macierz dowodów, zależności, alternatywy, finał | NAR-01 | Przejście na papierze bez blokad | A (audyt strukturalny; playtest później) |
| TEC-01 | P0 | Kooperacja, pokoje, zapisy, backend | NAR-02 | Izolacja, reconnect, walidacja, test | V (API i oba tryby neutralnego labu PASS; urządzenia fizyczne później) |
| TEC-02 | P1 | CCTV, maski i odtwarzanie | NAR-02 | Kontrolowany materiał i interakcja | V (syntetyczny klip i interakcja PASS; docelowy fotorealizm niezweryfikowany) |
| TEC-03 | P1 | Kamery rzeczywiste + fallback | NAR-02 | Zgoda/warunki, osadzanie, niezależność krytycznej ścieżki | B (dostęp/prawa obrazu niezweryfikowane; fallback) |
| TEC-04 | P1 | Motion comic, audio, wideo | NAR-02 | Oceniona próbka i wykonalny pipeline | W (prototyp; brak fotorealistycznego wideo) |
| TEC-05 | P0 | Hosting, prawa, wydajność | NAR-02 | Architektura i limity; informacja przed migracją | W (architektura i limit zapisane; bez migracji) |
| SLICE-01 | P1 | Trening: intro, biuro, dokumenty, profile, mapa, monitoring | TEC-01..05 | Grywalny pełny cykl 15–25 min; akceptacja Michała | W (12 dokumentów, sieć, QA w toku; czas i styl nieodebrane) |
| PROD-01 | P0 | Komplet dowodów, zagadek i raportu | SLICE-01 | Brak placeholderów na ścieżce głównej | N |
| PROD-02 | P1 | Ilustracje, animacje, dźwięk, intro i epilog | SLICE-01 | Filmowa narracja, spójność i dostępność | N |
| PROD-03 | P1 | Świat social/OSINT, lokalne media i easter eggi | SLICE-01 | Wyszukiwarka i organiczne odniesienia | N |
| QA-01 | P0 | Test pełnej sprawy, urządzeń i awarii | PROD-01..03 | Zero blokujących błędów, brak utraty danych | N |
| QA-02 | P0 | Fizyczne urządzenia w różnych sieciach | QA-01 | Rzeczywista kooperacja, nie tylko symulacja | N |
| PLAY-01 | P0 | Ślepe testy par i balans | QA-01..02 | Więcej niż jedna para kończy, zmierzony czas | N |
| REL-01 | P1 | Publiczne wydanie i licencje | PLAY-01 | Zgoda Michała na wydanie | N |
| REL-02 | P2 | Komercjalizacja | REL-01 | Osobna decyzja o modelu | N |

| SOLO-01 | P0 | Adaptacja tej samej historii i macierzy do solo | NAR-01..02 | Bez skrócenia historii, wszystkie źródła dostępne i obowiązkowe | A (projekt prywatny) |
| SOLO-02 | P0 | Wybór solo/coop, uprawnienia, wspólny zapis, jedno biuro, jeden raport | TEC-01 | Test izolacji, progresu, pełnego przejścia i odtworzenia | V |
| SOLO-03 | P0 | Pełna sprawa i niezależny playtest solo | PROD-01..03, SOLO-02 | Ukończenie bez pomocy autora, zmierzony czas | N |

| SOC-01 | P0 | 500–1000 wpisów 5–10 funkcjonalnych profili, relacje, zdjęcia, komentarze | NAR-01..02, SLICE-01 | Różnorodna treść i spójna chronologia, test obciążenia | W (800 szablonowych w demonstratorze, nie finalna treść) |
| SOC-02 | P0 | Generator neutralnego tła i publikacja w czasie sesji | TEC-01 | Autorytatywny zegar, deterministyczne zdarzenia, brak realnych publikacji | W (lokalny demonstrator) |
| SOC-03 | P0 | Moderacja, usuwanie, zapis kopii i PNG, odzyskanie dowodu | SOC-02 | Kopia pozostaje po usunięciu, synchronizacja, alternatywna dedukcja | V (lokalny test; pełna integracja N) |

| ART-01 | P0 | Fotorealistyczne statyczne biuro i klikalne przedmioty | SLICE-01 | Odczyt zdjęcia, hotspoty, mobile/desktop, ocena Michała | V (pierwszy kadr i mechaniki; QA) |
