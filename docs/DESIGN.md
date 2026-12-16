# PROTOKÓŁ ZERO — założenia projektowe

Dokument nadrzędny dla dalszego rozwoju gry (16.12.2026). Zawiera wyłącznie założenia bez spoilerów. Późniejsze świadome decyzje projektowe zastępują wcześniejsze. Nie umieszczać tutaj rozwiązania sprawy, kodów, ukrytych zależności ani zwrotów akcji.

## 1. Tożsamość
- Pełnoprawny interaktywny thriller kryminalny / gra detektywistyczna z elementami ARG, dostępna w przeglądarce, na telefonach i komputerach.
- Dwie współpracujące osoby, odrębne stanowiska i komplementarne informacje. Rozgrywka ma trwać kilka godzin dzięki głębi śledztwa, nie sztucznemu wydłużaniu.
- Współczesny fikcyjny zespół dochodzeniowy prowadzący świeżą, aktywną sprawę. Nie archiwum nierozwiązanych spraw. Wydarzenia mogą mieć historyczne korzenie, a w trakcie śledztwa mogą dochodzić nowe materiały.
- Gracze samodzielnie formułują hipotezy, konfrontują sprzeczne źródła, prowadzą research i uzasadniają raport. Zagadki trudne, lecz logiczne i uczciwe. Podpowiedzi opcjonalne.
- Użytkownik projektu sam zamierza zagrać: nie ujawniać mu treści rozwiązania, sprawcy, kodów ani twistów. Do omawiania i testowania używać neutralnych przykładów lub odrębnych scenariuszy treningowych.

## 2. Trójmiasto jako integralna część sprawy
- Całe Trójmiasto (Gdańsk, Sopot, Gdynia), nie tylko Stocznia Gdańska. Lokalizacje muszą wynikać z wiarygodnej historii, relacji i topografii.
- Realna geografia, ulice, dzielnice, infrastruktura, transport, architektura, porty, miejsca publiczne, autentyczne mapy i licencjonowane archiwa.
- Autentyczne zdjęcia i dokumenty historyczne, zestawianie różnych okresów, lokalne nazewnictwo i realne zmiany przestrzenne. Research historyczny powinien mieć znaczenie dla rozgrywki, nie być wyłącznie dekoracją.
- Historia kryminalna, osoby, zarzuty, dowody i powiązania sprawy są fikcyjne. Nie przypisywać rzeczywistym osobom ani firmom zmyślonych przestępstw.
- Nie wymagać fizycznego odwiedzania miejsca ani kontaktowania się z osobami postronnymi.

## 3. Lokalna kultura i autentyczność
- Cel: mieszkaniec Trójmiasta ma rozpoznawać własne miasto i czasem uśmiechnąć się do lokalnego odniesienia.
- Organicznie wprowadzać zweryfikowane wydarzenia, np. zamknięcia charakterystycznych lokali, zmiany w komunikacji i zabudowie, lokalne wydarzenia kulturalne, pogodę, codzienny rytm miasta, lokalne powiedzonka i rozpoznawalne dyskusje.
- Easter eggi, drobne żarty, historyczne aluzje i detale, które nie wymagają od przyjezdnych znajomości lokalnych memów do rozwiązania sprawy.
- Głośne kontrowersje mogą inspirować fikcyjne, zanonimizowane i dostatecznie przekształcone wątki tła. Nie kopiować rozpoznawalnych szczegółów umożliwiających przypisanie fikcyjnego zarzutu konkretnej osobie. Fakt historyczny odróżniać od fikcji.
- Przed użyciem realnego wydarzenia sprawdzać źródło, datę, kontekst i prawa do materiału. Preferować źródła oficjalne i lokalne media. Prowadzić rejestr pochodzenia i licencji; nie powielać chronionych artykułów w całości.
- Odniesienia mają budować świat, nie być przypadkowymi nazwami wrzuconymi do tekstu.

## 4. Internet, OSINT i social media
- Symulowana sieć z funkcjonalną wyszukiwarką oraz fikcyjnymi profilami społecznościowymi postaci: historia postów, komentarze, zdjęcia, daty publikacji, relacje, oznaczenia, wiadomości i powiązania między profilami.
- Gracz sam wybiera zapytania i tropy; wyszukuje po nazwisku, pseudonimie, miejscu, wydarzeniu i innych informacjach uzyskanych z materiałów.
- Przykładowe mechaniki neutralne fabularnie: zestawianie czasu publikacji z innym dokumentem, rozpoznawanie lokalizacji na zdjęciu, konfrontowanie deklaracji z publicznym wpisem, analiza kontekstu wydarzenia.
- Prawdziwy internet może służyć do researchu miejsc, historii, map, publicznych wydarzeń oraz archiwów. Krytyczna ścieżka rozgrywki musi pozostać możliwa do ukończenia nawet po zniknięciu strony zewnętrznej: zapewnić stabilny, legalny odpowiednik informacji w grze.
- Profile podejrzanych i świadków pozostają fikcyjne, najlepiej w kontrolowanej sieci gry, bez podszywania się pod rzeczywistych użytkowników platform. Nie zachęcać do kontaktu, śledzenia lub identyfikowania prawdziwych osób.

## 5. Filmowa narracja i styl
- Właściwe intro opowiada początek konkretnej sprawy, a nie ogólną historię miasta. Gracz ma zrozumieć: co się wydarzyło, jakie są wstępne ustalenia, dlaczego otrzymuje sprawę i jakie jest jego zadanie.
- Orientacyjnie 90–150 sekund; sekwencja zdarzenie → pierwsze ustalenia → kontekst → przydzielenie sprawy → płynne wejście do biura. Tempo podporządkowane dramaturgii.
- Motion comic / graphic novel noir, lekka realistyczna kreska, malarskie światło, animacja 2.5D, oddzielone plany, ruch kamery, odbicia, deszcz, typografia, narracja i dźwięk. Nie zwykły pokaz slajdów. W toku gry możliwe dodatkowe sekwencje przy przełomach.
- Narracja ilustrowana; właściwe dowody i urządzenia fotorealistyczne. Interfejs podporządkowany światu: interaktywne biurko, fizyczne teczki, zdjęcia, koperty, telefon, laptop, mapa, tablica śledcza. UI komputerowe głównie wewnątrz urządzeń.
- Dostępność: napisy do narracji, regulacja dźwięku, możliwość pominięcia/powtórzenia sekwencji, ograniczenie ruchu, mobilna czytelność.

## 6. Monitoring i multimedia
- Fikcyjne dowody CCTV: kontrolowane, wygenerowane lub nagrane materiały ze stałej kamery; realistyczne daty, kompresja, zakłócenia, tryb nocny, przewijanie, stopklatki i przybliżanie. Istotne szczegóły wstawiane deterministycznie, nie powierzane losowemu generatorowi.
- Rzeczywiste publiczne kamery jako osobny, jasno rozróżniony moduł bieżącego obrazu. Osadzanie i nakładanie elementów tylko przy odpowiednich prawach i możliwościach technicznych operatora. CORS, dostęp do klatek, zmienność kadrów i dostępność kamer wymagają weryfikacji.
- Interaktywne maski, fikcyjne przedmioty (np. plecak), warstwy perspektywy, cienie i oświetlenie. Kluczowe zagadki na kontrolowanych scenach lub niezależnym materiale zastępczym; nigdy zależne wyłącznie od aktualnej transmisji.
- Nie przedstawiać rzeczywistych przechodniów jako uczestników fikcyjnych przestępstw; nie kierować gracza do realnych obiektów w poszukiwaniu fikcyjnych przedmiotów.
- Możliwa produkcja za pomocą generatorów obrazów, motion graphics, FFmpeg, GSAP/Three.js oraz lokalnego ComfyUI (np. modele image-to-video dobrane do sprzętu). Zewnętrzny generator wideo i rzeczywiste uruchomienie lokalnego GPU wymagają odrębnego dostępu i testów.

## 7. Technika, rozwój i jakość
- Zachować działającą bazę 0.2 (logika, zapis, wymiana postępów, QA); 0.3 stanowi niezależny podgląd kierunku i nie jest jeszcze pełną nową sprawą.
- Projektować nową sprawę od scenariusza i macierzy dowodów, następnie listę potrzebnych zdjęć, nagrań, dokumentów i mechanik. Nie dopisywać przypadkowych efektów bez związku z historią.
- Dwa urządzenia, synchronizacja, ponawianie połączenia, odporność na utratę sieci i zapisu. Testować na dwóch fizycznych urządzeniach, w różnych sieciach; nie traktować testu symulowanego jako potwierdzenia połączenia na żywo.
- Rozważyć wydzielenie gry z portfolio, osobny backend, magazyn multimediów/CDN i oddzielenie kodu silnika od zawartości spraw oraz weryfikacji odpowiedzi. Obecne publiczne źródła zawierają odpowiedzi, więc nie obiecywać ochrony przed spoilerami.
- Zachować licencję MIT dotychczasowych plików gry i niezależne licencje zasobów. Dla przyszłych spraw i ewentualnej dystrybucji komercyjnej ustalić model licencyjny przed publikacją nowych treści.
- Publikacja po testach, bez nadpisywania działającej gry ani modyfikowania samego portfolio. Nie przedstawiać prototypu oprawy jako kompletnej gry.

## Kryterium kierunku
Prawdziwe miasto, wymyślona sprawa, wiarygodna praca dochodzeniowa. Każdy materiał ma wspierać historię, immersję lub rozumowanie gracza. Najwyższa wartość: poczucie, że śledztwo mogłoby wydarzyć się tutaj, a nie że gracz klika w aplikację z dekoracjami.

## 8. Tryb solo — decyzja 16.12.2026
- Ta sama pełna historia dostępna w dwóch równorzędnych trybach: solo oraz kooperacja. Nie tworzyć osobnej skróconej fabuły ani automatycznego partnera rozwiązującego zagadki.
- Solo: jedno biuro i bezpośredni dostęp do wszystkich aktualnie odblokowanych materiałów, bez przełączania stanowisk. Wspólny zapis, notatnik, chronologia i dowody. Wewnętrzny podział źródeł nie jest ograniczeniem UX w solo; odblokowanie wymaga tych samych wniosków i dowodów. Nie wyświetlać klucza odpowiedzi ani przyszłych materiałów. Jeden gracz zatwierdza finał po spełnieniu wszystkich wymagań.
- Kooperacja zachowuje rozdział informacji, oddzielne uprawnienia, komunikację i dwa zatwierdzenia. Wybór trybu przy rozpoczęciu; odrębne sesje, bez przypadkowego połączenia zapisów. Zmiana trybu aktywnej sesji nie jest wymagana do pierwszego wydania.
- Testować i balansować samodzielne przejście oraz dwie role w kooperacji. Czas solo może różnić się od czasu gry w parze, mierzyć osobno. Tryb solo nie jest dodatkiem P2, lecz wymaganiem P0.

## 9. Żywa sieć społecznościowa — decyzja Michała 16.12.2026
- Minimum produkcyjne: 500–1000 pełnoprawnych wpisów w 5–10 funkcjonalnych profilach, PLUS generowane profile tła i nowe treści. Liczby oznaczają treść do przeszukiwania, nie tylko liczbę kart lub duplikaty. Dbać o osobowość, relacje, chronologię, różnorodność form, komentarze, zdjęcia, historię kont i autentyczność lokalną. Nie każdy post jest wskazówką.
- Generator kontrolowany przez silnik świata: publikuje nowe neutralne posty oraz tworzy profile tła w miarę postępu lub upływu czasu sesji. Zdarzenia istotne fabularnie są deterministyczne, zapisane i wspólne dla obu graczy. Losowy generator nie zmienia faktów sprawy ani kluczowych dowodów. Nie wysyła nic do realnych platform.
- Moderacja i usuwanie: fikcyjne posty/komentarze mogą znikać lub być edytowane w trakcie śledztwa. Intro/instrukcja ostrzega, aby utrwalać istotne informacje. Wbudowany zrzut karty/wpisu (PNG), archiwum dowodowe z czasem przechwycenia, źródłem, wersją i treścią. W kooperacji synchronizowane obserwacje zgodnie z uprawnieniami; w solo wspólny zapis. Nie nazywać zrzutu rzeczywistym poświadczeniem dowodu.
- Usuwanie ma budować nawyk dokumentowania, nie uniemożliwiać ukończenia: krytyczne informacje posiadają niezależny trop/archiwalną kopię albo kontrolowany mechanizm odzyskania. Nie tracić postępów przez wyjście z gry, zmianę strefy czasu lub awarię połączenia. W razie pominięcia wpisu gracz nadal może logicznie ukończyć sprawę.
- Profile generowane na bieżąco są fikcyjne, zwyczajne (podróże, rodzina, hobby, codzienność), bez realnych danych osób i bez losowych fałszywych wskazówek. Zdjęcia autorskie/generowane lub licencjonowane, oznaczenie fikcji, brak podszywania się. Pełne przeszukiwanie, stronicowanie/wirtualizacja, ładowanie zdjęć na żądanie. Docelowy backend jest autorytatywny dla zegara, wpisów i archiwum.
- Odbiór: policzyć unikalne wpisy i profile; ocenić różnorodność i brak sztucznego powtarzania; test publikacji, moderacji, zrzutu PNG, odtworzenia archiwum i ukończenia mimo utraty wpisu. Prototyp generatora z szablonów to test skali, nie finalna treść.

## 10. Fotograficzne biuro i jednolite solo — korekta kierunku 16.12.2026
Biuro to fotorealistyczna statyczna scena z klikalnymi fizycznymi przedmiotami, nie dashboard ani imitacja przedmiotów z CSS. Używać tej samej sceny dla obu trybów, z ograniczeniami dostępu wyłącznie w kooperacji. Dokumenty, monitor, telefon, mapa, tablica i notatnik otwierają odpowiednie narzędzia. Podpowiedzi hotspotów opcjonalne, alternatywna nawigacja dotykowa. Solo bez wyboru stanowiska; jeden notatnik, wszystkie odblokowane źródła, jeden raport. Zachować stare zapisy. Priorytet: fotografie i komplet statycznego środowiska; docelowa produkcja wideo i filmowego intro później, bez usuwania z zakresu. Wideo nie blokuje odbioru statycznej oprawy.
