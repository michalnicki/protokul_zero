# Historia zmian
- 2026-12-16: baza 0.2 z działającą pierwszą sprawą, prywatne ręczne zapisy, opcjonalny PeerJS; 0.3 niezależny podgląd oprawy.
- QA #5 i deploy #314 potwierdzone. Utworzono backup protokol-zero-baseline-2026-12-16 i branch protokol-zero-dev.
- Zatwierdzono ROADMAP (4d4f402c3c53bb0fa01cf734395e246fb0d127c0), dodano zasadę powiadomienia przed migracją; utworzono prywatny folder dokumentacji produkcyjnej, bez zmiany hostingu.

- Research bazowy wszystkich miast i rejestr 30 źródeł (a6995dee45da702c04efbaa83fce7d8092aea396); szczegółowy bank afer i materiałów pozostaje prywatny. Dwa źródła fotografii preview sprawdzone ponownie: CC BY-SA 3.0 PL i CC BY 3.0. Gdynia TRISTAR: karta danych CC Attribution; integracja niezweryfikowana.

- 2026-12-16: Michał zatwierdził rozszerzenie o pełny tryb solo tej samej historii. Backend prototypu c46caebe86c102488e8778adb7f24e0e04ea7f3c, interfejs bb2c3f1a2a853ff01a6161d602a56fb9dc94e77d, test solo fb510ca88331205d1d9be4958a0a0383a7a015a5. Bez migracji hostingu. CI do weryfikacji.

- Etap 2: prywatny scenariusz i macierz dedukcji zapisane i sprawdzone strukturalnie, bez publikacji szczegółów.
- Etap 3: neutralny serwer 8833b82, UI da6546d, QA 316fe81, poprawka nawigacji 77a817a i stanu interfejsu f70a640; ARCHITECTURE.md 7ce573d. API PASS; pełny browser CI niepotwierdzony z powodu anulowania po równoległych zmianach. Bez wdrożenia do main.

- 2026-12-16: wydzielono samodzielne repozytorium michalnicki/protokul_zero. Import snapshotu z main i protokol-zero-dev; ścieżki serwera i testów dopasowane do nowej struktury. Stare repo pozostawiono jako backup/fallback; nie przeniesiono historii commitów ani prywatnych danych. Naprawiono dwuznaczny selektor notatnika w QA solo.

- Branch vertical-slice: CI #5 PASS dla mapy, intro, tablicy i narzędzi CCTV; następnie rozszerzono neutralny trening do 12 dokumentów i 8 postów na 3 profilach; nowa walidacja źródeł dla schema 2, zachowanie dawnych reguł dla istniejących sesji. Dodano oddzielny test statycznego preview. Bez publikacji, bez zmian prywatnej fabuły.

- 2026-12-16: jedno fotograficzne biuro zamiast kafelków, 7 hotspotów solo, jednoczesny dostęp do odblokowanych dokumentów, bez przełączania ról; kooperacja zachowuje rozdział. Docelowe wideo przesunięte na później. Branch photo-office, a1377a3, testy 2c54bbc.

- 2026-12-16: rebaseline v2. Fotorealizm zamiast motion comic, 1–8 graczy bez ról, docelowe 20/15/10 h, żywy świat, przesłuchania, czynności i konsekwencje procesowe, samodzielny klient Windows/Steam jako cel. Zastąpiono DESIGN/ROADMAP/BACKLOG, zaktualizowano checkpoint i opis architektury. Bez implementacji mechanik, migracji UE5, wydatków, zmian prywatnej fabuły lub licencji. Kod bazowy 2a050d80, QA #33 PASS.

- 2026-12-16: UI-02, 7ab8a39. Wspólne zbliżenia i powrót do biura w labie i podglądzie, redukcja ruchu, testy Chromium. Odbiór otwarty.

- 16.12.2026 — częściowy odbiór UI-02. Ograniczona próba UI-03 w 12fd1c6 obejmuje osobny obraz laptopa S-032, powiązanie ruchu obu kadrów i sterowanie monitoringiem w obrębie matrycy. Poprawiono ochronę notatki przy zmianie narzędzia. PR #1 bez scalenia.

- 16.12.2026 — po akceptacji kierunku laptopa dodano sześć ujęć S-033–S-038 i wspólny rejestr siedmiu przedmiotów. Nawigację przeniesiono poza zdjęcia. Kod i testy 1f31ce4. Pełne UI-03 czeka na odbiór.

- 2026-12-16: niezależny neutralny spike engine-p0-foundation, kod 5aaa835, kontrakt cbb0c81, test engine-smoke #58 PASS. Bez zmiany UI lub publicznego wdrożenia. Model fikcyjnych procedur jest przykładem, nie gotowym systemem prawnym.
- 2026-12-16: engine v2 na PR #3, kod/testy ba3bc50, ENGINE_V2.md aed5f90. 9 fikcyjnych procedur i kontrola, żywy świat, replay, SQLite, klient API i PNG, wyszukiwarka i rozszerzony raport. CI #103 engine PASS. AI wstrzymane na decyzję Michała. Bez wdrożenia i ingerencji w UI.
- 2026-12-16: integration-v2 łączy oprawę i silnik; fotograficzne menu, 7 narzędzi API, rozgrywka solo/grupa i wznowienie; poprawka hashchange zaproszenia. Bez wdrożenia.

- 2026-12-16: map-premium — Leaflet, lokalne granice Gdańska i Gdyni, współdzielone/prywatne punkty i miniatury, chłodny grading i typografia. QA #146. Bez wdrożenia.

- 2026-12-16: playable-alpha, odprawa, metadane, autorskie tematy rozmów, pozyskanie materiałów, ocena raportu; neutralny workflow paczki, bez fabuły w Git.

- 2026-12-16: Alpha 0.1 — autoryzowany viewer dokumentów, trwałe wznowienie solo, prywatny pakiet i lokalny launcher Windows; dane fabularne nie w Git. Testy prywatnego silnika PASS, odbiór testera otwarty.
