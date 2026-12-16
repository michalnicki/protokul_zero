# Architektura i ryzyka — 16.12.2026

## Obowiązujący kierunek v2
Poniższy wcześniejszy opis jest inwentaryzacją prototypu, nie docelowym kontraktem. Zastępujemy filtry A/B równorzędnymi uprawnieniami graczy 1–8, prywatnością osobistych materiałów i współdzielonym stanem; role techniczne hosta nie mogą ograniczać narzędzi śledczych. Silnik i API niezależne od renderera: wersjonowany stan świata, kolejka zdarzeń, autorytatywny zegar, kontrolowana losowość, niezależne instytucje, walidacja rozmów NPC. Pakiety spraw i odpowiedzi pozostają prywatne. Web/Node pozostaje podstawą; test Electron/Tauri jako klient Windows, UE5 tylko po odrębnej decyzji i neutralnym spike. Nie migrować automatycznie. Pełny fotorealizm zastępuje motion comic. Zob. DESIGN, ROADMAP i BACKLOG. Ograniczenia praw, hostingu i bezpieczeństwa poniżej nadal aktualne, jeśli nie zostały zweryfikowane później.

## UI-03 — mechanizm fotograficznych zbliżeń

Wspólne pliki dla `lab/index.html` oraz `frontend/lab-preview.html` znajdują się w `frontend/assets/`. Obie strony ładują `scenes.js` przed `office.js`. Kopiując podgląd statyczny, zachować cały katalog zasobów.

1. W `scenes.js` każdy wpis zawiera klucz narzędzia, etykiety, nazwę pliku oraz rodzaj powierzchni. `hit` opisuje pole kliknięcia w procentach. `source` wyznacza punkt startowy kamery w pikselach biura 1536 × 1024. `area` ogranicza interfejs do bezpiecznego prostokąta na zdjęciu 1672 × 941. Kolejność to x, y, szerokość, wysokość od lewego górnego rogu. Flaga `digital` zachowuje dotychczasowe filtrowanie narzędzi.
2. Przy dodawaniu przedmiotu przygotować równoległy do powierzchni kadr z pustym miejscem na treść. Dodać zdjęcie i wpis rejestru. Serwer `backend/office-assets.cjs` wylicza dozwolone zdjęcia z rejestru. Podłączyć treść narzędzia w obu rendererach, sprawdzić także jego uprawnienia i rozszerzyć test `checkOffice`.
3. `office.js` dekoduje ujęcie po wskazaniu, ustawieniu fokusu lub wyborze przedmiotu. Błąd pozostawia dostęp do aktualnej sceny. Podczas zbliżenia wspólny punkt obu zdjęć przemieszcza się przez 840 ms. Dla przedmiotów leżących na biurku skala kadru źródłowego jest jednolita. Dla laptopa i tablicy obie osie są dopasowane oddzielnie. To przejście dwóch ujęć 2D. Redukcja ruchu je pomija.
4. `office.css` przycina otoczenie, zachowuje proporcje fotografii i ogranicza przewijanie do interaktywnej powierzchni. W pionie tekst na papierze układa się od lewego marginesu. Przy nietypowych proporcjach rozmyty fragment fotografii wypełnia pozostałe tło. Nagłówek gry jest osobnym elementem poza zdjęciem.

## Integracja UI + Engine v2
Nowy klient engine/index.html, integration.css, integration.mjs wykorzystuje rejestr scenes.js, office.js, office.css i zdjęcia UI-03. Serwer engine/local-server.cjs serwuje allowlistę zasobów i API z jednego origin. Menu bez starej animacji wektorowej. Wszystkie narzędzia dostępne równorzędnie; formy bez nadpisywania edycji przez polling. Start opt-in npm run start:integrated; poprzedni lab bez zmian. [ENGINE_V2.md](ENGINE_V2.md) jest aktualnym kontraktem. Brak produkcyjnego hostingu i LLM.

## Historyczna architektura prototypu
Status: techniczny prototyp w branchu roboczym; nie wdrożony publicznie. Nie zawiera głównej fabuły.

## Zasada architektury
Frontend: przeglądarka, mobile/desktop, obiektowe biurko i animacje. Silnik i neutralne testy mogą pozostać w repozytorium publicznym na MIT. Główna biblia sprawy, macierz i odpowiedzi wyłącznie w prywatnym magazynie; przyszły backend zwraca jedynie odblokowane zasoby przypisane do stanowiska. Nie umieszczać przyszłych kluczy w publicznym bundle ani w logach QA. Dopuszczone wspólne obserwacje nie oznaczają dostępu do całej roli partnera.

## Multiplayer
Publiczny PeerJS w wersji 0.2 nadal jest zachowany. Oficjalne FAQ https://peerjs.com/client/faq wskazuje, że niektóre sieci NAT wymagają TURN. Do pełnej gry preferowany prostszy do kontroli, autorytatywny backend pokojów (REST polling na początek, później WebSocket/SSE jeśli potrzebne), nie polegać na wyłącznie bezpośrednim P2P.
Prototyp lab/server.cjs: dwie role, losowe identyfikatory i niezależne tokeny uprawnień, filtr dokumentów po roli i etapie, walidacja dowodów po stronie serwera, wspólny raport, rewizje, idempotencja eventów, kontrola konfliktu notatek, atomowy zapis plikowy i odczyt po restarcie. Backend lokalny, nie publiczny: potrzebne HTTPS, ograniczenie liczby żądań, retencja, usuwanie sesji, ochrona przed nadużyciami, trwała baza, backup, monitoring błędów, kontrola dostępu do assetów i test bezpieczeństwa przed publiczną ekspozycją. Produkcja: zaprojektować adapter bazy i odseparowany prywatny pakiet danych sprawy. Nie zapisywać prawdziwych danych osobowych.
Prototyp lab/index.html: sesja w sessionStorage, token zaproszenia we fragmencie URL, wymiana notatek, kolejka ponowień, obsługa statusu offline, synchronizacja etapów, filmowy szkic intro, obiektowe biurko, dokumenty, fikcyjna wyszukiwarka, interaktywny klip i raport.
QA lab/qa.cjs obejmuje test API, dwa niezależne konteksty Chromium, offline/online, restart, zapis i pełną neutralną ścieżkę. Wynik należy odczytać z CI, nie wnioskować z istnienia pliku.

## Multimedia
Wersja docelowa: oddzielne warstwy ilustracji motion comic (bez spoilerów w publicznym repo); generowane lub własne filmy CCTV, nagrania audio i kontrolowane nakładki. Niezweryfikowana dostępność generatora fotorealistycznego wideo i GPU użytkownika. Laboratorium generuje faktyczny syntetyczny klip w przeglądarce przez Canvas.captureStream i MediaRecorder; statycznie kontrolowana rekonstrukcja jest fallbackiem. Nie jest to fotorealistyczny film AI i nie zastępuje testu jakości pliku docelowego. Przy produkcji: image-to-video (lokalny ComfyUI, jeżeli dostępny) albo własne/objęte prawami nagrania, kluczowe szczegóły w warstwie kontrolowanej; FFmpeg do montażu, napisów, kompresji i klatek podglądu. Renderowane MP4/WebM zamiast generowania całego materiału na telefonie. Wymagać wersji lekkich, napisów, dźwięku za zgodą, przycisku skip/replay i redukcji ruchu.

## Kamera kontekstowa
Oficjalny katalog Gdyni: https://www.otwartedane.gdynia.pl/pl/dataset/lista-aktualnych-obrazow-z-kamer — dostawca ZDiZ, karta zbioru oznaczona Creative Commons Attribution. Zasób https://api.zdiz.gdynia.pl/ri/rest/camera_images zwrócił w web odczyt JSON z polami cameraId, imageUrl, insertTime; odpowiedź była archiwalnym snapshotem z 31.12.2025, NIE dowodem aktualnego obrazu. Próba bezpośrednia w środowisku lokalnym: brak DNS/sieci. CORS, częstotliwość odświeżania, aktualność i prawa do samych obrazów niepotwierdzone. Nie używać jako gotowej integracji. Brak zdjęć lub uprawnień → kontrolowana scena fikcyjna; rzeczywiste obrazy tylko kontekst, nie dowód sprawy, bez identyfikacji osób. Nie obchodzić ograniczeń operatorów. Gdańsk nie udostępnia obrazu monitoringu miejskiego bezpieczeństwa.
Przed integracją: potwierdzić dostęp i licencję obrazu, sprawdzić nagłówki CORS, stan kadru i datę, ograniczyć polling, podać źródło, nie zapisywać lub analizować danych osób postronnych. Wyraźny rozdział nagrania fikcyjnego i rzeczywistego obrazu.

## GitHub Pages — pojemność i koszt
Oficjalne limity: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits — maks. 1 GB opublikowanej strony, miękki limit transferu 100 GB/mies. GitHub Pages jest hostingiem statycznym, nie serwerem aplikacji.
Ostatnia zweryfikowana paczka Pages #314 (49752364920) całego portfolio ma 916M wg du -sh i 954035583 bajty skompresowanego artefaktu. Workflow portfolio już sprawdza próg 1073741824 bajtów. Przy zaokrąglonym du -sh zapas to ok. 100–110 MiB, nie dokładny pomiar rozmiaru. Nie dodawać pełnego zbioru filmów do tej paczki. Uprzedzono Michała przed migracją. Nie przeprowadzono migracji ani zakupów.
Propozycja techniczna: zachować GitHub jako repo kodu, w osobnej usłudze hostować tylko aplikację/asset CDN i backend, nie naruszać portfolio. Przed decyzją: porównać realne limity i koszty, zasady komercyjnego wykorzystania, lokalizację danych, backup, ruch i możliwość eksportu. Prototyp bezpłatny lokalnie/CI. Nie inicjować płatnych usług bez zgody.
Orientacyjny budżet pełnej sprawy, do pomiaru: start <3 MB bez wideo; pojedynczy klip 5–20 MB; obrazy/dokumenty ładowane na żądanie; łączny zestaw wideo i multimediów może przekroczyć dostępny zapas całej paczki. Częściowy streaming, cache wersjonowanych assetów, niezależny manifest źródeł i fallback.

## Wymagania przed przejściem do właściwej produkcji
- PASS techniczne laboratorium, nie tylko walidacja składni.
- Działający kontrolowany mechanizm CCTV i interakcji. Fotorealizm wymaga osobnego materiału referencyjnego.
- Potwierdzony lub wyłączony kandydat na realny moduł kamer. W żadnym wypadku nie jest krytyczny dla dedukcji.
- Rzeczywiste urządzenia i różne sieci dopiero w teście z testerami; oznaczać jako niezweryfikowane.
- Reprezentatywny 15–25-minutowy vertical slice po zatwierdzeniu ryzyk. Obecny neutralny lab to krótsza próbka techniczna, nie końcowy vertical slice.
