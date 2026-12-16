# PROTOKÓŁ ZERO — plan realizacji 0.3–1.0

Status: ZATWIERDZONY przez Michała, 16.12.2026. Realizować samodzielnie wszystkie etapy nie wymagające jego ingerencji.
DESIGN.md określa tożsamość projektu; ten dokument określa kolejność wykonania i warunki odbioru. Późniejsze uzgodnione zmiany należy odnotować w obu dokumentach, jeśli zmieniają założenia.

## Cel
Jedna kompletna, samodzielna sprawa w całym Trójmieście: współczesne fikcyjne dochodzenie dla dwóch współpracujących graczy, z docelową długością 3–5 godzin (hipoteza do weryfikacji w playtestach). Autentyczna geografia i lokalna kultura, filmowa animowana narracja, realistyczne dowody, społecznościowy OSINT, mapa, monitoring i archiwa. Nie rozbudowywać liczby spraw przed ukończeniem pierwszej. Nie obiecywać funkcji, które nie przeszły testów.

## Zasady wykonawcze
1. W każdej sesji przeczytać DESIGN.md, ROADMAP.md i bieżący STATUS.md (po jego utworzeniu); ustalić aktualny etap i konkretny cel. Nie rozpoczynać kolejnego etapu przed spełnieniem bramki poprzedniego, chyba że chodzi o wyraźnie oznaczone, ograniczone badanie ryzyka.
2. Utrzymywać jedną listę zadań z ID, priorytetem P0/P1/P2, zależnościami, kryterium odbioru, statusem i powiązanym commitem. P0 = wymagane do ukończenia sprawy; P1 = wymagane do docelowej immersji i jakości wydania; P2 = opcjonalne dodatki, nie blokują gry. Stan: nie rozpoczęto / w toku / zablokowane / weryfikacja / zaakceptowane. Weryfikacja to nie akceptacja.
3. Po każdej rzeczywistej zmianie zapisać rezultat, commit, wyniki testów, otwarte problemy i najbliższy krok w STATUS.md. Nie używać ogólnych deklaracji typu „gotowe” bez potwierdzenia. Oddzielać testy symulowane od rzeczywistych.
4. Zachować bazę 0.2 oraz działający podgląd 0.3. Rozwijać na odseparowanym branchu/środowisku gry; nie zmieniać portfolio, jego licencji ani innych projektów. Przed scaleniem zapewnić możliwość rollbacku i zachować dotychczasowe zapisy.
5. Scenariusz, klucze odpowiedzi, powiązania dowodowe, rozwiązania i zwroty akcji nie trafiają do publicznych dokumentów planistycznych ani raportów dla Michała. Przed tworzeniem pełnej sprawy ustalić faktycznie dostępne, trwałe, prywatne miejsce na te materiały. Nie publikować nowego scenariusza w publicznym GitHubie. Prywatne źródło nie gwarantuje ukrycia danych przesyłanych do przeglądarki; weryfikację odpowiedzi i przyszłe odblokowania docelowo obsługiwać po stronie serwera.
6. Rzeczywiste lokalne afery traktować jako materiał źródłowy, nie tylko losową inspirację. Zachować możliwie rozpoznawalny mechanizm, kontekst społeczny, charakter dyskusji i lokalny humor; anonimizować osoby i podmioty oraz zmieniać identyfikujące okoliczności, gdy samo zastąpienie nazw nie wystarcza. Nie przypisywać rzeczywistym osobom nowych fikcyjnych przestępstw. Odróżniać zweryfikowany fakt, zarzut i fikcję. Nie kierować graczy do prawdziwych osób ani do fizycznych dowodów.
7. Decyzje estetyczne, fabularne i techniczne muszą wynikać z historii i testów. Nie zastępować rozgrywki pokazem slajdów, formularzami ani zbędnymi efektami. Nie usuwać uzgodnionej funkcji bez wpisu do rejestru zmian i uzasadnienia.
8. Nie kupować usług, nie uruchamiać płatnych API, nie zmieniać licencji, nie udostępniać danych ani nie publikować na grupach bez odrębnej decyzji użytkownika. Nie obiecywać pracy w tle. Przed zmianą hostingu lub migracją z GitHuba poinformować Michała o powodzie, ograniczeniach, kosztach i planie migracji.

## Etap 0 — organizacja i ochrona projektu
Zadania: potwierdzić stan 0.2/0.3 oraz QA i publikacji; zabezpieczyć punkt powrotu; przygotować odseparowane środowisko developerskie; wybrać trwałe prywatne miejsce dla scenariusza i macierzy dowodów, zaplanować izolację kodu, multimediów, zapisów i danych sprawy; utworzyć STATUS.md, rejestr zadań i decyzji.
Bramka: znany stan wyjściowy, dostęp do odpowiedniego miejsca prywatnego, plan rollbacku, jasna granica gry i portfolio. Brak zmian fabuły przed tą bramką.

## Etap 1 — research Trójmiasta i materiał źródłowy
Zadania: rzeczywista topografia, czas przejazdów, transport, dzielnice, miejsca publiczne; historia, archiwa i lokalne media; rzeczywiste skandale, zamknięcia miejsc, lokalne żarty, wydarzenia i miejskie legendy; materiały literackie jako inspiracja struktury, nie kopiowanie fabuł. Zweryfikować daty, źródła, status zarzutów i licencje.
Rejestr zasobów: ID, źródło/URL, autor, data, licencja, wymagane zgody/atrybucja, fakty vs interpretacja, dozwolone użycie komercyjne, plan zastępczy, status.
Bramka: wiarygodna baza lokalna wszystkich trzech miast, materiały przypisane do możliwych funkcji, znane ograniczenia prawne/techniczne. Nie zdradzać Michałowi wyboru afer powiązanych z rozwiązaniem.

## Etap 2 — kompletna sprawa i projekt rozgrywki (prywatnie)
Zadania: ustalić zdarzenie wyjściowe, datę świata gry, chronologię, postacie, relacje, motywy, nieścisłości, etapy śledztwa, nowe materiały pojawiające się w toku gry, finał i epilog. Rozrysować zależności między dowodami, lokalizacjami, profilami, zagadkami oraz odblokowaniami. Każdy istotny wniosek uzasadniony materiałem, bez arbitralnych kodów i bez wymagania znajomości miasta. Przygotować rozdział informacji między graczami A/B, alternatywne ścieżki rozumowania, system podpowiedzi i walidację raportu.
Bramka: przejście śledztwa na papierze od intro do finału, bez pętli, sprzeczności, ślepych uliczek blokujących grę lub przymusu zgadywania. Rzeczywiste miasto istotne dla rozumowania. Obie role aktywne. Bezspoilerowy raport: struktura, liczba etapów i pokrycie mechanik, nie treść.

## Etap 3 — testy ryzyka i architektura
Zadania: niezależny neutralny scenariusz szkoleniowy; sprawdzić obraz→animacja/wideo, realistyczny CCTV z deterministyczną nakładką, rzeczywistą kamerę z dozwolonym osadzaniem i fallbackiem; sprawdzić źródła i CORS, stabilność kadrów oraz prawa. Zaprojektować multiplayer dla dwóch graczy, pokoje, zapisy, ponawianie, izolację sesji, sprawdzanie odpowiedzi, migrację zapisów i minimalizację danych. Wybrać hosting multimediów, backend i pipeline produkcji; koszty przed decyzją, bez samodzielnych zakupów.
Bramka: udokumentowane dowody działania krytycznych mechanik lub zaakceptowane alternatywy. Kamerę na żywo można odłączyć bez blokowania gry. Nie uznawać wideo AI za dostępne bez wygenerowanej i ocenionej próbki; w razie braku dostępu użyć kontrolowanej animacji/klipu. Test dwóch niezależnych kontekstów przeglądarki nie zastępuje testu fizycznych urządzeń.

## Etap 4 — pionowy wycinek (vertical slice)
Zadania: wyprodukować reprezentatywny 15–25-minutowy fragment/trening bez spoilerów: motion-comic z konkretnym zdarzeniem i przydziałem sprawy, interaktywne biuro i przedmioty, teczka, telefon/laptop, symulowane profile i wyszukiwarka, mapa, realistyczny monitoring z interaktywnym elementem, tablica, jeden pełny cykl współpracy i weryfikacji. Filmowy styl, a nie dashboard. Napisy, dźwięk, pomijanie i replay. Test na telefonie i desktopie.
Bramka: Michał akceptuje styl, sterowanie, czytelność, tempo i charakter dowodów bez poznawania głównej fabuły. Działająca, spójna próbka, a nie zbiór ekranów. Dopiero po akceptacji produkcja pełnych materiałów.

## Etap 5 — produkcja pełnej sprawy
Zadania: komplet materiałów na podstawie macierzy dowodowej, intro 90–150 s (orientacyjnie), animowane sceny przełomów, realistyczne zdjęcia, dokumenty, nagrania, głosy i dźwięk, cyfrowe urządzenia, autentyczne mapy/archiwa. Rozbudować fikcyjne profile, historię wpisów, komentarze, grupy, portale i lokalne wydarzenia; umieścić zweryfikowane i bezpiecznie zanonimizowane nawiązania oraz easter eggi. Wprowadzać po rozdziałach, nie chaotycznie. Weryfikować zgodność twarzy, dat, miejsc, języka, zdjęć i nazw.
Bramka: wszystkie wymagane materiały istnieją, mają źródło/licencję, funkcję i test; nie ma placeholderów na ścieżce głównej. Krytyczne wskazówki nie zależą od znikającej witryny, kamery ani losowego modelu AI. Zawartość pobiera się etapami, nie cała na starcie.

## Etap 6 — pełna integracja i QA
Zadania: testy automatyczne bramek i raportu, dowodów i wyszukiwania, ścieżek obu ról, opóźnionych i powtórzonych wiadomości, zerwania połączenia, odświeżenia, ponownego dołączenia, konfliktów zapisów, linków zaproszenia, izolacji pokoi, zewnętrznych usług niedostępnych, dostępności, klawiatury, responsywności i wydajności. Sprawdzić realne telefony Android/iOS oraz komputer, w różnych sieciach; jeśli brak urządzenia/testera, oznaczyć blokadę. Sprawdzić publiczny adres po wdrożeniu i zgodność artefaktu. Zmierzyć rzeczywistą długość gry w ślepych testach.
Bramka: zero błędów blokujących ukończenie lub powodujących utratę zapisu; wszystkie P0/P1 obowiązujące dla wydania zaakceptowane; raport QA z rzeczywistymi wynikami, ograniczeniami i wersją. Nie publikować jako pełna gra bez sprawdzenia co-op na fizycznych urządzeniach.

## Etap 7 — zamknięte testy i balans
Zadania: zaprosić za zgodą Michała kilka niezależnych dwuosobowych ekip, w tym mieszkańców Trójmiasta i osoby spoza niego. Bez podawania rozwiązania; zbierać czas, miejsca utknięcia, użycie podpowiedzi, rozkład aktywności, czytelność, rozpoznawalność odniesień i feedback o wiarygodności. Nie zbierać zbędnych danych osobowych. Poprawić błędy i powtórzyć testy.
Bramka: więcej niż jedna niezależna para kończy sprawę bez pomocy autora poza wbudowanymi podpowiedziami; obie role aktywne; długość, trudność i lokalna autentyczność ocenione na podstawie feedbacku. 3–5 h to cel, nie gwarancja.

## Etap 8 — publiczna alfa/beta i ewentualna komercjalizacja
Zadania: oddzielna strona gry, instrukcja, zasady prywatności, oznaczenie fikcji, źródła/licencje, zgłaszanie błędów, kontrola hostingu i kosztów, materiały promocyjne bez spoilerów. Model silnik open source vs scenariusze i zasoby komercyjne do osobnej decyzji, bez zmieniania istniejącej licencji MIT. Dopuszczalne wydanie beta z jawnie opisanymi nieblokującymi ograniczeniami.
Bramka: Michał zatwierdza gotowość do dystrybucji; publikacja na grupach i ewentualna monetyzacja tylko za jego decyzją.

## Równoległy rejestr stałych wymagań
Każdy etap sprawdza pokrycie: fabuła i dedukcja; prawdziwe Trójmiasto; realne zanonimizowane skandale; OSINT/social media; lokalny humor/easter eggi; motion comic; realistyczne dowody; CCTV/aktualne kamery i fallback; dwie role i synchronizacja; mobile/desktop; zapis; prawa i prywatność; brak spoilerów; QA i rollback. Prowadzić śledzenie wymaganie → zadanie → test → status, a nie tylko listę ekranów.

## Zasada odbioru
Raport dla Michała: wykonane, zweryfikowane, otwarte blokady, następny krok. Nie ujawniać fabuły, treści macierzy dowodów, odpowiedzi ani kodów. Zgoda na plan nie oznacza zgody na płatne usługi, publikację społeczną lub zmianę zakresu. Plan zatwierdzony; realizacja rozpoczęta od etapu 0.

## Zmiana zakresu zatwierdzona 16.12.2026 — pełny tryb solo
Wszystkie etapy obejmują tę samą historię dla jednej osoby lub dwojga. Solo ma jedno biuro i dostęp do wszystkich odblokowanych źródeł; kooperacja nadal wymaga oddzielnych ról. Bramka etapu 2: macierz dowodów pozwala na oba tryby bez zmiany faktów fabularnych. Etap 3: osobny model autoryzacji solo, wspólne postępy, brak zaproszeń, zachowane warunki dowodowe; jedna akceptacja raportu. Etap 4: grywalna próbka w obu trybach. Etapy 5–7: pełne przejście i ślepy test solo, obok testów par; mierzyć czas oddzielnie. Etap 8: nie oznaczać wydania jako pełne, jeśli którykolwiek tryb nie został zweryfikowany. Hosting bez zmian do momentu wskazania rzeczywistych ograniczeń i wcześniejszej informacji Michałowi.

## Rozszerzenie social media 16.12.2026
Etap 4: osobny demonstrator skali, wyszukiwania, generatora tła, usuwania i zapisu kopii z PNG. Etap 5: minimum 500–1000 różnorodnych wpisów w 5–10 funkcjonalnych profilach, plus neutralne profile i posty generowane podczas gry. Publikacja i moderacja istotnych zdarzeń pod kontrolą autorytatywnego zegara; zachować ścieżki zastępcze dla krytycznych dowodów. Etap 6: test synchronizacji usunięcia i przechwycenia, odzyskiwania zapisu, obciążenia, filtrowania, dostępności zdjęć i ukończenia mimo utraconego wpisu. Szczegóły w DESIGN.md. Prototyp szablonowy nie spełnia jeszcze bramki jakościowej.

## Korekta kolejności produkcji 16.12.2026
Najpierw statyczne środowisko fotograficzne, klikalne przedmioty i jednolite solo. Docelowe nagrania i animacje filmowe produkujemy po odbiorze oprawy statycznej. Nie uznawać wideo za wykonane; pozostaje wymogiem pełnej gry. Testować dostęp z jednego biura, zachowanie dawnych zapisów i rozdział ról w coop.
