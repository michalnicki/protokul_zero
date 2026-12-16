# PROTOKUL ZERO — obowiązujące założenia projektowe v2

## Nadrzędna decyzja produkcyjna Michała — 16.12.2026
Ta decyzja zastępuje wcześniejsze cele czasu rozgrywki (20/15/10 h, 60–90 min) oraz obowiązek zatwierdzania małych etapów przed dalszą produkcją. Czas wynika z jakości i złożoności śledztwa; nawet 60 h u niedoświadczonego gracza jest akceptowalne. Nie sztucznie wydłużać. 80% wysiłku na zawartość, immersję i rozgrywkę, maksymalnie 20% na technikę. Pracować autonomicznie w dużych blokach do uzyskania grywalnego rezultatu, bez pytań o drobne decyzje, bez nadmiernej dokumentacji. Zachować bezpieczeństwo, możliwość rollbacku i końcowy test całości. Cel: kompletna, wymagająca, nieliniowa sprawa, którą tester może rozwiązać od początku do końca.
Priorytety: autorski, zróżnicowany świat społecznościowy (setki znacząco różniących się wpisów, bogate profile, komentarze, relacje, naturalne daty, dynamiczne zmiany i zapis stanu; nie mnożyć identycznych szablonów); liczne wiarygodne dowody i fotografie, dokumenty, monitoring, rozmowy i fałszywe tropy; logiczne alternatywne ścieżki dedukcji i konsekwencje; immersyjny interfejs. Zlikwidować powtarzalność obecnego feedu i limit widoku najstarszych 20 postów. Naprawić błąd DNS gotowości tunelu, bez uzależniania produkcji od hostingu. AI nadal odłożone, rozbudować dialogi autorskie. Nie publikować fabuły, klucza ani prywatnych danych w repo, logach lub odpowiedziach. Pracować na istniejącym prywatnym pakiecie server-data poza repo; zachować oryginał. Bez zakupów, zewnętrznego hostingu i publikacji bez osobnej zgody. Końcowy rezultat: faktycznie uruchamialna paczka i sprawdzona kompletna pętla gry; nie obiecywać terminu ani deklarować testu bez dowodu.

16.12.2026. Późniejsze uzgodnienia zastępują wcześniejsze. Wyłącznie bez spoilerów. ROADMAP.md i BACKLOG.md są źródłem kolejności i statusów.
 
## Tożsamość
Pełnoprawny symulator aktywnego śledztwa, thriller kryminalny z elementami ARG, nie liniowa zagadka. Fikcyjna sprawa w realnym Trójmieście. Ta sama kampania solo i kooperacja bez klas/stanowisk; orientacyjnie 1–8 graczy, 20 h solo, 15 h duet, 10 h sprawna grupa (do pomiaru). Gracze sami dzielą zadania i pomagają sobie. Kolejne niezależne sprawy po ukończeniu pierwszej; potencjalnie Steam. Nie ujawniać Michałowi rozwiązania, sprawcy, kluczowych zależności, twistów, kodów ani prywatnych danych.
 
## Oprawa i UX
Pełny fotorealizm filmowy, także intro; nie mieszać kreskówki z realistycznymi dowodami. Najpierw statyczne fotograficzne biuro, klikalne przedmioty i osobne realistyczne mockupy, płynne zbliżenie kamery i szybki powrót. Komputer, telefon, akta, notatnik, mapa, tablica, monitoring. Bez dashboardu w roli głównego widoku; szybka alternatywna nawigacja, dostępność, napisy, pomijanie/replay, redukcja ruchu. Wideo docelowe i animacje dopiero po odbiorze statycznej oprawy. 3D opcjonalne, nie warunek wydania .exe.
 
### Ustalenie po ocenie UI-02
Każdy docelowy przedmiot wymaga własnego fotorealistycznego kadru zgodnego z biurem pod względem wyglądu, materiału, perspektywy, światła i otoczenia. Fizyczna obudowa i tło należą do obrazu. CSS nie może zastępować ich imitacją. Interaktywna treść musi mieścić się na aktywnej powierzchni przedmiotu. W trakcie ruchu kamery położenie tej powierzchni w obu kadrach powinno się pokrywać. Po akceptacji kierunku wizualnego laptopa zakres UI-03 obejmuje siedem przedmiotów. Nawigacja gry pozostaje poza aktywną powierzchnią. Akceptacja kierunku nie zamyka odbioru kompletu.

### Ustalenie wizualne i mapa operacyjna
Współczesny thriller, chłodny granat/grafit/stal z przygaszoną czerwienią, niemal monochromatyczny grading; bez retro-sepii. Mapa funkcjonalna, z realnym podkładem i granicami, zoom/pan, pinezki, kategorie/statusy, fotografie i powiązania. Dane sprawy wyłącznie w silniku; podkład zewnętrzny nie otrzymuje tekstów/dowodów. Zachować czytelność i fizyczne fotografie. Nie deklarować jakości premium bez odbioru.

## Współpraca
Każdy gracz ma identyczny zakres uprawnień dochodzeniowych, własny widok i może samodzielnie korzystać z każdego aktualnie dostępnego narzędzia. Żadnego przypisania informacji według A/B, wymuszonych miejsc ani obligatoryjnego zatwierdzania przez konkretną liczbę osób. Wspólne: świat, sociale, monitoring, akta, tablica, notatnik zespołu, chronologia i historia czynności. Prywatne: notatki osobiste, zrzuty, nawigacja; świadome udostępnianie materiałów na wspólną tablicę. Współbieżna edycja, autorstwo i wersjonowanie, reconnect, zapis trwały, izolacja pokoi. Wskaźnik aktywności partnerów opcjonalnie. Jedna mechanika solo/grupa; jeden raport zespołu.
 
## Żywy świat
Serwerowy zegar działa podczas aktywnej sesji, pauza między sesjami, jawne zasady pauzy i powrotu. NPC mają wiedzę, relacje, rutyny, cele i stan; publikują, edytują/usuwają posty, kontaktują się i reagują na decyzje zespołu. Zdarzenia krytyczne deterministyczne, zapisane i audytowalne; losowość kontrolowana seedem. AI nie zmienia faktów sprawy. Gracz utrwala treści PNG z czasem, źródłem, wersją; może zachować prywatnie lub udostępnić. Krytyczna informacja ma alternatywną ścieżkę, ale błędna decyzja może doprowadzić do porażki. 500–1000 pełnoprawnych wpisów minimum produkcyjne, dodatkowe treści tła i nowe publikacje; skala docelowa do playtestu. Nie generować losowych fałszywych kluczowych tropów. Nie publikować do prawdziwego internetu.
 
## Dedukcja i przesłuchania
Wiele niezależnych źródeł, niespójne zeznania, potwierdzanie i wykluczanie hipotez, rekonstrukcja chronologii, udowodnienie winy zamiast odgadnięcia nazwiska. Gracz swobodnie pyta NPC (tekst najpierw), konfrontuje z dowodem, wraca do rozmów. NPC odpowiada zgodnie z ograniczoną wiedzą, pamięcią, charakterem, zaufaniem, relacjami i historią; może kłamać tylko zgodnie z ustalonym stanem fabularnym. Model językowy realizuje dialog, nie jest źródłem prawdy; ograniczone dane wejściowe, walidacja odpowiedzi, historia, fallback i budżet. Nie ujawniać pełnego scenariusza klientowi ani modelowi rozmówcy.
 
## Czynności, instytucje i odpowiedzialność
Wnioski o zatrzymanie/areszt, przeszukanie, zabezpieczenie urządzeń, dostęp do fikcyjnych danych, obserwację, ochronę świadka, badania i konfrontacje. Decyzje prokuratury/sądu na podstawie udokumentowanego uzasadnienia, nie wiedzy autora. Instytucje niezależne: obrona, sąd, prokuratura, przełożeni, kontrola wewnętrzna, media. NPC reagują na działania, np. zmieniają zachowanie po zatrzymaniu innej osoby. Konsekwencje mogą być odroczone: skarga, pozew, kontrola, podważenie dowodów, zmiana współpracy świadków, utrata uprawnień, odsunięcie konkretnego gracza/zespół od sprawy, zawieszenie, game over. Nie uproszczone punkty reputacji: widoczne uzasadnienia i faktyczne skutki. Rozróżniać rzetelną błędną hipotezę od nadużycia. Ustalić spójną jurysdykcję gry i przeprowadzić research procedur przed implementacją; przykłady nie są twierdzeniami o polskim prawie. Chronić prywatność; wszystkie czynności wyłącznie w fikcyjnym środowisku.
 
## Zakończenie
Końcowy raport: odpowiedzialność, motyw, przebieg, dowody, odrzucenie alternatyw, weryfikacja procesowa. Możliwe: pełne rozwiązanie, częściowe, brak dowodów, błędna identyfikacja, uniewinnienie, umorzenie, odsunięcie/grupowa porażka. Nie gwarantować wygranej. Długość wynika z rozumowania i konsekwencji, nie monotonii.
 
## Lokalność i zasoby
Realne Gdańsk/Sopot/Gdynia, topografia, transport, archiwa, lokalne wydarzenia, kultura i humor. Autentyczne źródła z audytem praw, dat i licencji; fikcyjne postacie/przestępstwa, anonimizacja rzeczywistych inspiracji, bez przypisywania prawdziwym osobom nowych zarzutów. Nie kontaktować prawdziwych osób ani wymagać fizycznych wizyt. Realne kamery tylko licencjonowany opcjonalny kontekst, nigdy kluczowy dowód; kontrolowane fikcyjne CCTV i stabilny fallback, bez identyfikacji postronnych. Wyszukiwarka po danych, profilach, miejscach, datach, komentarzach; pełnotekstowa, stronicowanie i lazy load. CCTV przewijanie/stopklatka/zoom; krytyczne szczegóły kontrolowane deterministycznie.
 
## Technika i wydanie
Serwerowy engine niezależny od klienta, wersjonowane schematy spraw, API, trwały stan i prywatne odpowiedzi; testy neutralne. Zachować stare wersje i licencję MIT dotychczasowych plików, nowe komercyjne treści/licencje osobno. Publiczny Git nie może zawierać głównego pakietu sprawy. Nie obiecywać działania bez testów. Desktop .exe możliwy bez UE5, decyzja po próbce; nie zmieniać hostingu ani wydawać pieniędzy bez zgody. Zachować portfolio i historyczne preview.
 
## Historia
Poprzedni DESIGN (w tym szczegółowe zasady źródeł, researchu i CCTV) zachowany w Git na 2a050d80a5cc44992370cc99775d783cd3aa0082; zachować jego niesprzeczne wymagania i rejestr SOURCES. Podział ról, 3–5 h, kreska/motion comic nie obowiązują.

## Decyzja Alpha 0.1
Pierwsza niezależna kompletna sprawa o orientacyjnym celu 60–90 min. Dialogi autorskie, AI nie jest bramką tej wersji. Prywatna paczka dla kolegi do ślepego testu; główna kampania pozostaje oddzielna. Bez publikowania fabuły i rozwiązań.
