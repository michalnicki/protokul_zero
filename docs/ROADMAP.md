# PROTOKUL ZERO — roadmap v2 (16.12.2026)

## Nadrzędna decyzja produkcyjna Michała — 16.12.2026
Ta decyzja zastępuje wcześniejsze cele czasu rozgrywki (20/15/10 h, 60–90 min) oraz obowiązek zatwierdzania małych etapów przed dalszą produkcją. Czas wynika z jakości i złożoności śledztwa; nawet 60 h u niedoświadczonego gracza jest akceptowalne. Nie sztucznie wydłużać. 80% wysiłku na zawartość, immersję i rozgrywkę, maksymalnie 20% na technikę. Pracować autonomicznie w dużych blokach do uzyskania grywalnego rezultatu, bez pytań o drobne decyzje, bez nadmiernej dokumentacji. Zachować bezpieczeństwo, możliwość rollbacku i końcowy test całości. Cel: kompletna, wymagająca, nieliniowa sprawa, którą tester może rozwiązać od początku do końca.
Priorytety: autorski, zróżnicowany świat społecznościowy (setki znacząco różniących się wpisów, bogate profile, komentarze, relacje, naturalne daty, dynamiczne zmiany i zapis stanu; nie mnożyć identycznych szablonów); liczne wiarygodne dowody i fotografie, dokumenty, monitoring, rozmowy i fałszywe tropy; logiczne alternatywne ścieżki dedukcji i konsekwencje; immersyjny interfejs. Zlikwidować powtarzalność obecnego feedu i limit widoku najstarszych 20 postów. Naprawić błąd DNS gotowości tunelu, bez uzależniania produkcji od hostingu. AI nadal odłożone, rozbudować dialogi autorskie. Nie publikować fabuły, klucza ani prywatnych danych w repo, logach lub odpowiedziach. Pracować na istniejącym prywatnym pakiecie server-data poza repo; zachować oryginał. Bez zakupów, zewnętrznego hostingu i publikacji bez osobnej zgody. Końcowy rezultat: faktycznie uruchamialna paczka i sprawdzona kompletna pętla gry; nie obiecywać terminu ani deklarować testu bez dowodu.

Status: nowy kierunek uzgodniony z Michałem. Ten plan zastępuje wcześniejszy zakres 3–5 h, podział A/B i motion comic. DESIGN.md = zasady produktu; BACKLOG.md = jedyny operacyjny tracker; STATUS.md = bieżący checkpoint; QA.md = dowody; CHANGELOG.md = historia. Nie ujawniać fabuły. Nie zmieniać zakresu bez wpisu decyzji.
 
## Cel produktu
Fotorealistyczny, nieliniowy symulator aktywnego śledztwa w fikcyjnym świecie osadzonym w realnym Trójmieście. Ta sama sprawa solo lub w kooperacji bez klas i przydzielonych stanowisk. Cel: 20 h solo, 15 h duet, 10 h sprawny większy zespół; orientacyjnie 1–8 graczy (limit do zweryfikowania), nie gwarancja czasu. Docelowo kolejne niezależne sprawy i możliwe wydanie Steam/Windows. Nie publikować rozwiązań ani prywatnych danych.
 
## Rygor produkcyjny
- Przed rozpoczęciem sesji: przeczytaj DESIGN, ROADMAP, BACKLOG, STATUS i najnowsze QA. Wybierz najwyżej 1–3 powiązane zadania jednego etapu. Nie dodawaj mechanik poza zakresem bez wpisu decyzji.
- Statusy: TODO; IN PROGRESS; BLOCKED (powód i warunek odblokowania); WORKING (implementacja istnieje, działa w konkretnym środowisku); VERIFIED (test z dowodem/commitem); ACCEPTED (odbiór produktu/bramki). Historyczne PASS nie potwierdza zmienionych wymagań. Weryfikuj ponownie po regresji. Prace koncepcyjne nie są działającym kodem.
- Każde zadanie ma ID, priorytet, zależność, status i mierzalne kryterium odbioru. Po zmianie wpisz commit, testy, zakres, blokady, następny krok do STATUS/QA i aktualizuj BACKLOG. Odbiór graficzny przez Michała bez spoilerów. Brak dowodu = brak VERIFIED.
- Pracuj na odseparowanym branchu, testuj przed scaleniem, zachowaj działający preview, stare zapisy i rollback. Nie modyfikuj portfolio. Nie obniżaj wymagań testu w celu uzyskania PASS.
- Prywatny pakiet sprawy, macierz i odpowiedzi poza publicznym repo; autorytatywny backend udostępnia tylko aktualnie dostępne dane. Neutralne testy, bez prawdziwych danych osobowych. Nie zdradzać Michałowi fabuły, kluczowych wniosków ani identyfikatorów prywatnych materiałów. Zmiana licencji, hosting, wydatki, płatne API i publikacja komercyjna wymagają osobnej decyzji.
- Każda nowa propozycja: wpis do backlogu, ocena zależności i dopiero potem realizacja; nie przeskakuj etapu tylko dla atrakcyjnego efektu.
 
## Kolejność i bramki
| Etap | Zakres | Bramka do kolejnego etapu |
|---|---|---|
| 0. Rebaseline (teraz) | Zaktualizować dokumentację, zinwentaryzować istniejące mechaniki i CI, zachować backup, oddzielić stary zakres od nowego | Spójny plan, tracker, stan źródłowy, znane blokady |
| 1. Fotorealistyczny interfejs | Jedno biuro, hotspoty, zbliżenia do osobnych mockupów, szybki powrót, monitor/telefon/teczki/mapa/tablica/notatnik, pełne statyczne grafiki, audio tła; bez produkcji wideo | Neutralna próbka, płynne interakcje i odbiór wizualny Michała; desktop/mobile |
| 2. Fundament silnika | Wersjonowane dane sprawy, neutralne API, tożsamość gracza, 1–8 graczy bez ról, autorytatywny stan, zapisy i reconnect; prywatne notatki/zrzuty + wspólna tablica/notatnik | Testy 1/2/4/8 klientów, konfliktów, izolacji, restartu i migracji zapisów; później fizyczne urządzenia |
| 3. Żywy świat | Zegar sesji i pauza między sesjami, kolejka zdarzeń, postacie i relacje, rutyny, reakcje na graczy, generator sociali, moderacja, archiwum, deterministyczne zdarzenia krytyczne | Ten sam stan dla graczy; powtarzalność z seedem, zapis/replay, brak przypadkowej utraty kluczowych dowodów |
| 4. Narzędzia dochodzeniowe | OSINT, mapa, monitoring, akta, notatki, chronologia, laboratorium, przesłuchania tekstowe z ograniczoną wiedzą NPC, dowody i konfrontacje | Każdy moduł przechodzi testy na neutralnych danych; AI nie dopisuje faktów, brak wycieku sekretów, fallback bez AI |
| 5. Procedury i konsekwencje | Wnioski, sąd/prokuratura, zatrzymanie/areszt, ochrona świadka, przeszukanie, nadzór, skargi, obrona, media, kontrola wewnętrzna, sankcje i zakończenia | Test neutralnego scenariusza z decyzją legalną, błędem uzasadnionym i naruszeniem; konsekwencje proporcjonalne, wyjaśnialne, bez losowej kary |
| 6. Pionowy wycinek | Jedna neutralna pełna pętla śledztwa 45–60 min: hipoteza, dynamiczne zdarzenie, przesłuchanie, czynność procesowa, raport, negatywne/pozytywne zakończenie, solo i grupa | Ślepy test bez spoilerów, zmierzony czas, akceptacja UX, jakości i logiki; decyzja o kliencie desktop/UE5 po prototypie |
| 7. Produkcja sprawy 001 | Prywatny redesign istniejącej krótszej sprawy do 10–20 h; niezależne ścieżki dedukcji i dowody potwierdzające/wykluczające; produkcja setek materiałów oraz filmów po odbiorze statycznej oprawy | Prywatny audyt chronologii, wiedzy NPC, macierzy, praw/licencji, pełnej rozgrywki i alternatywnych finałów; zero placeholderów na ścieżce głównej |
| 8. QA i balans | Ślepe testy solo, duet, większa grupa; urządzenia i różne sieci, obciążenie, bezpieczeństwo, dostępność, koszty AI, zapisy, awarie, legalność assetów | Brak P0 błędów; cel 20/15/10 h zweryfikowany pomiarem, nie sztucznym wydłużaniem |
| 9. Desktop/beta | Windows .exe (preferowany test Electron z obecnego frontendu; Tauri alternatywa), paczka i CI, instalacja/test na Windows, ewentualna integracja Steam, prywatny backend, licencje i dystrybucja | Działająca paczka, test Windows, realne koszty hostingu i AI, zgoda Michała na wydanie |
| 10. Dalsze sprawy | Edytor/generator i walidator pakietów, kolejne kampanie, ewentualne DLC | Pierwsza sprawa ukończona i zaakceptowana; model biznesowy osobno |
 
## Kluczowe warunki jakości
- Nie licz długości liczbą kliknięć. Cel wynika z wnioskowania, rozbieżności, rozmów, weryfikacji, decyzji i pracy grupy.
- Setki unikalnych treści: 500–1500 postów/komentarzy jako orientacyjny zakres, 50–100 profili (w tym 5–10 pogłębionych na pierwszym etapie), 15–30 istotnych świadków, 6–12 podejrzanych, 100–250 dokumentów, 20–50 kamer i 30–60 miejsc to hipotezy produkcyjne do walidacji, nie sztywne minima poza wcześniejszym celem 500–1000 pełnoprawnych wpisów. Nie każdy materiał jest tropem.
- Gracze oceniają dowody, nie dostają automatycznie prawdy. Prawidłowa tożsamość bez uzasadnienia to nie pełne rozwiązanie. Niewłaściwe postępowanie może skończyć się utratą wiarygodności, skargą, pozwem, odsunięciem lub porażką całej sprawy. Błędna hipoteza przy rzetelnej pracy nie jest przewinieniem.
- Realna geografia i kultura Trójmiasta, fikcyjne postacie i przestępstwa, weryfikowane źródła i prawa. Nie kierować gracza do prawdziwych osób ani nie wymagać fizycznego researchu. Kamery realne tylko jako opcjonalny kontekst, nigdy kluczowy dowód.
 
## Obecny następny krok
Po poleceniu Michała połączyć UI-03 i Engine v2 na branchu integration-v2, poprawić ekran startowy (UI-05), sprawdzić regresję i odebrać spójną wersję. AI odłożone, pełna sprawa dopiero po neutralnym SLICE-01. Nie scalać main ani nie zmieniać hostingu przed odbiorem.
 
## Decyzja techniczna (rekomendacja, nie zgoda na migrację)
Nie uzależniać .exe od UE5. Pozostać przy web/Node i wydzielić API oraz silnik. Electron/Tauri jako próba pakowania na Windows; UE5 ocenić na osobnym neutralnym prototypie tylko gdy 3D daje przewagę w rozgrywce. UE5 wymaga lokalnego edytora, toolchainu, assetów, kompilacji i testów; nie deklarować, że zostało uruchomione. Źródła: https://www.electronjs.org/docs/latest/tutorial/tutorial-packaging ; https://v2.tauri.app/distribute/windows-installer/ ; https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project . Nie zmieniać hostingu ani licencji bez decyzji.
 
## Historia
Poprzedni plan zachowany w historii Git: 2a050d80a5cc44992370cc99775d783cd3aa0082. Research, testy i prototypy zachowujemy; założenia o rolach, 3–5 h, motion comic i bramkach starej sprawy są zastąpione.
