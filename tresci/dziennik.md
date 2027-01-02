# Dziennik treści Envelopes

Prowadzi agent `redaktor-tresci`. Najnowsze wpisy na górze. Każdy wpis: data, co się zmieniło (adresy), dlaczego, zgłoszenia, kiedy ocenić. Bez liczb z GSC i GA4 według strony: repozytorium jest publiczne. Starsza historia: `content-plan.md`, „Dziennik wdrożeń”.

## 2027-01-02 - Nowe koperty w hero strony głównej

**Zlecenie właściciela:** zdjęcia kopert w hero na `/` zastąpić renderami wysokiej jakości, bez zmiany układu.

**Co się zmieniło:** dwa obrazy w `public/images/hero/` (tył z zamknięciem i przód z logo) z generatora `scripts/koperty-hero/`, w prawdziwych proporcjach DL. Teksty alternatywne mówiły o czarnej kopercie, a koperta jest niebieska. Treść strony bez zmian, więc bez zgłoszeń do IndexNow i GSC.

## 2027-01-02 - Zdjęcia kopert z logo

**Zlecenie właściciela:** wstawić na strony 75 nowych zdjęć kopert z przykładowym logo (DL, C6 i K4) i przygotować je pod Grafikę Google.

**Gdzie:**
- 9 stron branżowych: nowa sekcja pod nagłówkiem, sześć zdjęć z logo wymyślonej firmy z tej branży,
- `/koperty-z-nadrukiem`: nowa sekcja o tym, jak kolorowe logo wygląda na białej, kolorowej i czarnej kopercie (15 zdjęć),
- `/koperty-premium` i `/koperty-na-vouchery` po 6 zdjęć, `/koperty-dl` 3 zdjęcia,
- 20 stron kolorów: od 1 do 9 zdjęć w danym odcieniu,
- wpisy `paleta-19-kolorow-jak-wybrac-odcien` (12 zdjęć) i `jak-przygotowac-pliki-do-druku-na-kopertach` (3 zdjęcia).

**Zasady zdjęć:** logo zawsze na przodzie, na zamknięciu w połowie ujęć. Podpis „przykładowy nadruk”, firmy są wymyślone. Każde zdjęcie otwiera konfigurator z tym formatem, kolorem i stroną nadruku. Lista i opisy: `src/lib/logo-shots.ts`. Ta sama lista zasila stronę, mapę witryny i dane `ImageObject`.

**Poprawiony fakt:** wpis o palecie mówił o nadruku „metalicznie złotym/srebrnym”. Złoty kolor powstaje z farb CMYK i jest matowy, folii nie ma w ofercie. Pod grafiką na kolorowym i ciemnym papierze drukujemy białą warstwę, więc kolory są o ton jaśniejsze (informacja od właściciela).

**Vouchery bez K4 (uwaga właściciela):** koperta na voucher to DL, ewentualnie C6 na kartę A6. Na `/koperty-na-vouchery`, `/koperty-dla-klinik`, `/koperty-dla-restauracji`, `/koperty-dla-salonow-spa` i `/koperty-dla-salonow-fryzjerskich` zdjęcia K4 zastąpiły koperty DL. Zdania o bonie kwadratowym w K4 zniknęły z `/koperty-na-vouchery` i z wpisu `koperta-ozdobna-na-voucher-jaki-format-i-kolor`.

**Bez zmian:** strona główna.

**Ocena:** Grafika Google po 60-90 dniach.

## 2026-12-31 - `/koperta-indywidualna` jako strona dla wyszukiwarki i asystentów AI

**Zlecenie właściciela:** przygotować stronę pod SEO, GEO i AEO, żeby konfigurator pojawiał się w odpowiedziach na pytania zadawane asystentom AI.

**Fraza główna:** „zaprojektuj kopertę”. Żadna strona jej nie miała, a opisuje dokładnie to, co robi konfigurator. Frazy o serii (koperty z własnym nadrukiem, druk kopert), o personalizacji z listy i o kopertach na pieniądze zostają u swoich właścicieli. Wolumenów z Planera nie odczytano, źródłem są podpowiedzi Google.

**Strona:** konfigurator zostaje na górze. Pod nim odpowiedzi na pytania, 8 pomysłów na okazje, wymagania dla zdjęć, cennik, porównanie z serią i 8 pytań. Bez `noindex`, w sitemapie z 9 obrazami, z danymi `Product`, `HowTo`, `FAQPage`, `BreadcrumbList`. Ekspresu strona nie wspomina (decyzja właściciela).

**Linki z gotowym układem:** `?format=DL&kolor=czarny&uklad=osiemnastka&tekst=…`. Używają ich karty z pomysłami i `llms.txt`, gdzie jest opis dla asystentów AI. Doszły 4 układy startowe: osiemnastka, komunia lub chrzest, podziękowanie, voucher.

**Obrazy:** 9 renderów w `public/images/projekty/`, każdy pokazuje przód koperty i tył z zamknięciem (wybór właściciela: kaskada, wachlarz i skos na zmianę, cienie delikatne, na jasnym papierze najsłabsze). Cel to Grafika Google, dlatego:
- nazwa pliku mówi, co to za koperta i na jaką okazję, a tekst alternatywny opisuje obie strony,
- w `src`, w mapie witryny i w danych strukturalnych stoi ten sam plik 1600 px, telefon pobiera mniejszy,
- `Product.image` ma dla każdego zdjęcia nazwę, opis, wymiary i autora, a główne zdjęcie strony to błękitna koperta „Sto lat!”,
- strona ma `max-image-preview:large`, czyli zgodę na duży podgląd w wynikach.

Po zmianie układu w `starters.ts` zdjęcia trzeba zrobić od nowa: `scripts/koperty-projekty/`.

**Linki do strony:** nowy w `/blog/jak-podpisac-koperte`, pozostałe z 30.12.2026.

**Stan:** niewdrożone. Daty 30.12.2026 i 31.12.2026 podmienić na dzień wdrożenia. Po promocji: IndexNow i prośba w Search Console dla `/koperta-indywidualna` przed pozostałymi stronami z listy. Ocena po 90 dniach od wdrożenia.

## 2026-12-31 - Prośby o zindeksowanie w Search Console

**Zlecenie właściciela:** zgłosić strony, których brakuje w indeksie i które mają największy potencjał. Wybór: strony nieobecne na liście zindeksowanych (raport z 28.12.2026), według popytu na frazy z Planera i wcześniejszej widoczności. Treści bez zmian.

**Prośby przyjęte 31.12.2026 (7 z 7):** `/blog/wymiary-kopert`, `/koperty/zloty`, `/koperty/jasnozielony`, `/koperty/rozowa`, `/koperty/czerwony`, `/koperty/eko`, `/koperty/ciemnozielony`. Wpis o wymiarach miał status „wykryta, niezindeksowana”, `/koperty/eko` było Google nieznane, a pozostałe pięć stron miało „Błąd serwera (5xx)” z czasu przerwy. Przed zgłoszeniem wszystkie adresy z sitemapy odpowiadały kodem 200.

**Stan:** „Sprawdź poprawkę” dla błędów 5xx z 22.12.2026 nadal trwa.

**GSC do zgłoszenia od 1.01.2027** (zastępuje listy z 28.12.2026):

1. Brakujące w indeksie: `/koperty/ecru`, `/koperty/biala-perlowa`, `/koperty-dla-agencji-eventowych`, `/blog/adresowanie-kopert-z-arkusza-czy-recznie`, `/blog/personalizowane-koperty-slubne-adresy-gosci`, `/koperty/jasnoniebieska`, `/koperty/zolta`. Przed prośbą sprawdzić, czy strona nie weszła już sama.
2. Od 3.01.2027, jeśli nadal jej nie ma: `/blog/cena-kopert-z-nadrukiem-i-koszt-zamowienia` (poprzednia prośba 27.12.2026).
3. Dopiero po promocji zmian z 30.12.2026, bo te strony są już w indeksie: `/koperty-z-nadrukiem`, `/koperty-na-vouchery`, `/koperty-na-pieniadze`.

## 2026-12-30 - Koperta indywidualna od 1 sztuki w treściach

**Decyzja właściciela z 30.12.2026:** pojedynczą kopertę z własnym projektem sprzedaje `/koperta-indywidualna`. Minimum kopert gładkich, serii z logo i personalizacji z listy zostaje: 10 sztuk. Zasada nr 4 w pliku agenta uzupełniona.

**Zmienione:** `/koperty-na-pieniadze` (lead, pasek faktów, sekcja o nadruku, cennik, opis), wiersz „Minimalna ilość” na `/koperty-dl`, `/koperty-z-nadrukiem`, `/koperty-personalizowane` i 20 stronach kolorów, strona główna (opis, cennik, paleta), `llms.txt`. Wpisy: `dlaczego-koperty-z-nadrukiem-od-10-sztuk`, `personalizowana-koperta-na-pieniadze-kiedy-warto`, `personalizowane-koperty-slubne-adresy-gosci`, `koperty-na-pieniadze-na-slub-format-i-kolor`, `cena-kopert-z-nadrukiem-i-koszt-zamowienia`.

**Bez zmian:** „od 10 sztuk” przy serii z logo na stronach branżowych i w tytułach. To nadal prawda i najmocniejszy argument wobec drukarń.

**Stan:** niewdrożone. Daty 30.12.2026 podmienić na dzień wdrożenia. Tego dnia `/koperta-indywidualna` miała jeszcze `noindex`. Zmiana jest we wpisie z 31.12.2026.

## 2026-12-28 - Nowe zdjęcia kopert DL

**Decyzja właściciela z 28.12.2026:** koperty DL mają wyglądać tak samo jak C6 i K4. Zmieniły się tylko zdjęcia. Kolory (19) i cena bez zmian.

**Zdjęcia:** 76 kadrów (19 kolorów × 4 konfiguracje) w trzech szerokościach ze skryptu `scripts/koperty-c6/` (`--format DL`), w proporcji 110 × 220 mm. Wykrój klapki i szew zmierzone na zdjęciach prawdziwych kopert DL. Matcha, Jeansowy i Szarobrązowy mają własne zdjęcia papieru, pozostałe kolory biorą papier z tych samych zdjęć co C6 i K4. Nazwy plików i alty bez zmian.

**Obrazy do udostępniania:** 15 kart zbudowanych na zdjęciach DL i siatka na karcie strony głównej, z tymi samymi tekstami.

**Skala w konfiguratorze:** `IMAGE_PX_PER_MM` w `src/lib/catalog.ts` policzone od nowa dla trzech formatów.

**Do sprawdzenia przy następnej poprawce:** opis Srebrnej Perłowej mówi o „chłodnej szarości”, a na nowym zdjęciu, zrobionym z papieru dostawcy, srebro jest neutralne, bez niebieskiego odcienia.

**Promocja i zgłoszenia:** wdrożenie `13e7523` sprawdzone na envelopes.pl 28.12.2026: 64 adresy z sitemapy, wszystkie zdjęcia zgodne z repozytorium, cena DL bez zmian. IndexNow: 25 adresów, odpowiedź 200. Search Console, prośby przyjęte 28.12.2026: `/`, `/koperty-dl`, `/koperty-personalizowane`. Potem „Przekroczono limit”.

**GSC do zgłoszenia od 29.12.2026** (zastępuje listę z wpisu o K4): `/blog/wymiary-kopert` (Google jej jeszcze nie ma w indeksie), `/koperty-dla-agencji-eventowych`, `/blog/jaki-format-koperty-wybrac-do-wkladki`, `/koperty-z-nadrukiem`, `/koperty-na-vouchery`, potem strony kolorów P1.

**Kiedy ocenić:** razem z C6 i K4, po 28.03.2027.

## 2026-12-28 - Koperta kwadratowa K4 w sprzedaży

**Decyzja właściciela z 28.12.2026:** kwadratowa koperta K4 155 × 155 mm wchodzi do sprzedaży po 2,45 zł brutto za sztukę, gładka, z nadrukiem na przodzie i na zamknięciu oraz z adresowaniem. Zasada nr 3 w pliku agenta zmieniona. W sprzedaży są już wszystkie trzy formaty z katalogu.

**Kolory:** 17. Bez Jeansowego, Matcha i Szarobrązowego (decyzja właściciela). Srebrna Perłowa jest w DL i K4. Nowy kolor **Granatowa Perłowa** istnieje tylko w K4: papier jest ciemny, a w miejscu odblasku błyszczy metalicznym błękitem, jak na zdjęciu dostawcy. Gramatury nie znamy, więc jej nie podajemy.

**Zdjęcia:** 68 kadrów (17 kolorów × 4 konfiguracje) w trzech szerokościach, z tego samego skryptu co C6 (`scripts/koperty-c6/`, `--format K4`), w proporcji 155 × 155 mm.

**Co się zmieniło na stronach:**

- Nowa strona `/koperty/granatowa-perlowa` („Granatowe perłowe koperty kwadratowe K4”) z własnym obrazem do udostępniania.
- 16 stron kolorów: sekcja „… koperty K4 155 × 155 mm” ze zdjęciami, cena i wymiary trzeciego formatu, osobny `Product` w danych strukturalnych. H1, tytuły i opisy bez zmian.
- `/`, `/koperty-z-nadrukiem`, `/koperty-personalizowane`, `/koperty-dl`, `/koperty-na-vouchery`, `/koperty-na-certyfikaty`, `/koperty-dla-agencji-eventowych`: zdania „K4 wkrótce” zastąpione ofertą, cennik na `/` z ceną K4.
- Wpisy o wymiarach kopert, o formacie do wkładki, o zaproszeniach, o kopertach ślubnych, o voucherach i o pieniądzach na ślub: kwadratowa karta prowadzi do koperty K4.
- `/feed.xml`: 17 pozycji `ENV-K4-…` z adresem `?format=K4`. `/llms.txt`: trzy formaty.
- Teksty o DL liczą kolory z `DL_COLORS` (19), bo `COLORS` ma od dziś 20 pozycji.

**Poprawki tego samego dnia (uwagi właściciela):**

- Zdjęcia Granatowej Perłowej policzone od nowa: ciemniejszy papier, mocniejsze ziarno i plama światła jak na zdjęciu dostawcy. Poprawiony też opis i obraz do udostępniania.
- Krok 2 konfiguratora pokazuje tylko kolory z oferty wybranego formatu. Wcześniej odcienie spoza formatu były wyszarzone.
- Zdjęcia kopert w konfiguratorze i przy koszyku na stronie koloru mają wspólną skalę (`formatImageScale()` w `src/lib/catalog.ts`): C6 i K4 są mniejsze od DL tyle, ile w rzeczywistości.

**Promocja i zgłoszenia:** wdrożenie `ed8835e` sprawdzone na envelopes.pl 28.12.2026: 64 adresy z sitemapy, 205 plików zdjęć, cena 2,45 zł, 17 pozycji K4 w feedzie. IndexNow: 30 adresów, odpowiedź 200. Search Console: prośba o `/koperty/granatowa-perlowa` przyjęta 28.12.2026.

**GSC do zgłoszenia od 29.12.2026** (najwyżej 7 dziennie): `/`, `/koperty-dl`, `/koperty-personalizowane`, `/blog/wymiary-kopert`, `/koperty-dla-agencji-eventowych`, `/blog/jaki-format-koperty-wybrac-do-wkladki`, `/koperty-z-nadrukiem`, `/koperty-na-vouchery`, potem strony kolorów P1.

**Kiedy ocenić:** po 28.03.2027.

## 2026-12-28 - Koperta C6 w sprzedaży

**Decyzja właściciela z 28.12.2026:** koperta C6 114 × 162 mm wchodzi do sprzedaży po 2,20 zł brutto za sztukę, gładka, z nadrukiem na przodzie i na zamknięciu oraz z adresowaniem. Zasada nr 3 w pliku agenta zmieniona. K4 zostaje „Dostępne wkrótce”.

**Kolory:** 15 z 19. Jeansowy, Matcha, Szarobrązowy i Srebrna Perłowa są tylko w DL, bo nie ma zdjęć tych papierów w C6. Rozstrzyga `unavailableIn` w `src/lib/catalog.ts`.

**Zdjęcia:** 60 kadrów (15 kolorów × 4 konfiguracje) w trzech szerokościach, wyrenderowanych skryptem `scripts/koperty-c6/` w proporcji 114 × 162 mm, z kolorem i fakturą ze zdjęć prawdziwych kopert. Nazwy plików według wzoru DL, alty z `buildImageAlt()`, wszystkie w sitemapie stron kolorów.

**Co się zmieniło na stronach:**

- 15 stron kolorów: sekcja „… koperty C6 114 × 162 mm” ze zdjęciami, wymiary i cena obu formatów, wybór formatu przy koszyku, osobny `Product` w danych strukturalnych. H1, tytuły i opisy bez zmian: trzymają frazę z DL.
- `/`, `/koperty-z-nadrukiem`, `/koperty-personalizowane`, `/koperty-dl`, `/koperty-na-vouchery`, `/koperty-dla-agencji-eventowych`: zdania „C6 wkrótce” zastąpione ofertą, cennik na `/` z ceną C6.
- Wpisy o wymiarach kopert, o formacie do wkładki, o zaproszeniach, o kopertach ślubnych i o pieniądzach na ślub: karta A6 prowadzi teraz do koperty C6.
- `/feed.xml`: 15 pozycji `ENV-C6-…` z adresem `?format=C6`. `/llms.txt`: oba formaty.

**Do decyzji:** strona sprzedażowa `/koperty-c6`. Frazy „koperty c6” i „koperty c6 kolorowe” mają w bazie status „na później”.

**Promocja i zgłoszenia:** wdrożenie `7c230b2` wypromowane 28.12.2026. Sprawdzone na envelopes.pl: 63 adresy z sitemapy, 180 plików zdjęć C6, sekcja C6 na 15 stronach kolorów, 15 pozycji C6 w feedzie. IndexNow: 26 adresów, odpowiedź 200.

**Search Console:** prośby jeszcze niewysłane. Te same strony zmienią się przy wejściu formatu K4, a prośbę wolno ponowić dopiero po 7 dniach, więc idą po promocji K4.

**Kiedy ocenić:** po 28.03.2027.

**Poprawka zdjęć (28.12.2026):** cień przedniej koperty sięgał prawego górnego rogu tylnej. Wszystkie 60 ujęć C6 policzone od nowa z tym samym wygaszaniem cienia co K4 (`cienTylu` w `scripts/koperty-c6/scena.mjs`). Nazwy plików, kolory i proporcje bez zmian.

## 2026-12-27 - Nowy wpis: wymiary kopert

**Adres:** `/blog/wymiary-kopert`, druga pozycja z kolejki (K2, pytania o kopertę).

**Co jest na stronie:** dziewięć formatów z normy ISO 269 w milimetrach i centymetrach, osobne odpowiedzi na C6, C5 oraz C4, B5 i B4, dobór koperty do kartki A4, A5 i A6 z zapasem na bokach, znaczenie liter w nazwach, formaty listów S, M i L oraz cztery pytania FAQ. Jeden link do konfiguratora w środku i przycisk na końcu, przed każdym minimum 10 sztuk.

**Decyzje:**

- ISO 269 jest wycofana i strona mówi to wprost. Daty wycofania nie podajemy, bo źródła podają różne (2009 i 2019).
- C6 i K4: strona mówi, że nie da się ich dziś zamówić, bez terminu i bez przycisku. Zapisu na powiadomienie nie ma w sklepie, więc wpis go nie obiecuje.
- Dodana odpowiedź na „koperta A4” i „koperta A5”: podpowiedzi Google pokazują te pytania, a takich formatów kopert norma nie zna. Dwie frazy dopisane do bazy.
- Na `/koperty-dl` poradniki stoją teraz w siatce 2 + 2, bo doszła czwarta karta.

**Źródła, odczyt 27.12.2026:** ISO 269:1985, tabela 2 i pkt 6 (podgląd normy w katalogu iTeh), status „withdrawn” w katalogu ISO (z wyników wyszukiwania, strona iso.org blokuje automaty), wymiary listów ze strony Poczty Polskiej „List zwykły krajowy”. Wyszukiwanie frazy głównej pokazało głównie zagraniczne tabele formatów.

**Do sprawdzenia:** formaty S, M i L po 1.01.2027, gdy wejdzie nowy cennik Poczty Polskiej.

**Linki przychodzące:** `/koperty-dl` (porównanie formatów i poradniki) oraz wpisy o formacie do wkładki, o zaproszeniach i o liczbie kartek w kopercie DL. Daty tych stron bez zmian.

**Zgłoszenia:** po promocji na produkcję `npm run tresci:zglos -- --czekaj --nowa --gsc /blog/wymiary-kopert`. 27.12 poszło już 6 z 7 próśb w Search Console.

**Kiedy ocenić:** po 27.03.2027.

## 2026-12-23 - Nadruk na zamknięciu na stronach o bonach

**Adresy:** `/koperty-na-vouchery`, `/koperty-dla-salonow-spa`, `/koperty-dla-restauracji`, `/koperty-dla-klinik`, `/koperty-dla-hoteli`. Zadanie z kolejki (konwersja), dawna pozycja 54.

**Co się zmieniło:** na każdej stronie jedno zdanie o układzie „imię obdarowanego na przodzie, logo lokalu na zamknięciu” i link do konfiguratora z personalizacją samym imieniem i nadrukiem na zamknięciu (`/?format=DL&personalizacja=1&zakres=imiona&zamkniecie=1#konfigurator`). Zdania są różne, na stronie klinik z argumentem dyskrecji: koperta leżąca przodem do góry nie pokazuje, z jakiego gabinetu jest bon.

**Dlaczego:** strony opisywały tylko logo z przodu, a nadruk na zamknięciu jest w sprzedaży od 23 września.

**Decyzje:**

- Cena i zasady usługi zostają na `/koperty-z-nadrukiem`, na stronach o bonach ich nie ma. Główne przyciski bez zmian.
- `ConfigureLink` nie zna parametru `zamkniecie`, a jest komponentem wspólnym, więc nowe linki są zwykłym adresem.
- Na `/koperty-na-vouchery` nagłówek „Karta podarunkowa ID-1” brzmi teraz „Koperta na kartę podarunkową ID-1”. Fraza „koperty na karty podarunkowe” nie stała w żadnym nagłówku.
- Z dawnej pozycji 62 zostały nieruszone: `/koperty-dl`, `/koperty-premium`, `/koperty-na-pieniadze` oraz wpisy o kopertach bez okienka, o kolorze koperty na voucher i o wręczaniu bonu. Zlecenie obejmowało tylko strony o bonach.

**Promocja i zgłoszenia:** wdrożenie `cc6e324` sprawdzone na envelopes.pl 27.12.2026 na wszystkich pięciu stronach. IndexNow tego samego dnia: 5 adresów, odpowiedź 200. Prośba w Search Console: `/koperty-dla-salonow-spa`, przyjęta 27.12.2026 (strony nie było w indeksie, przyczyna „Błąd serwera (5xx)” z czasu przerwy). `/koperty-na-vouchery` do zgłoszenia od 29.12.2026 (poprzednia prośba 22.12.2026, zasada 7 dni). Restauracje, kliniki i hotele (P2) bez prośby.

**Kiedy ocenić:** po 23.03.2027, dodania do koszyka z nadrukiem na zamknięciu w GA4.

## 2026-12-22 - Nowy wpis: jak podpisać kopertę

**Adres:** `/blog/jak-podpisac-koperte`, pierwsza pozycja z kolejki (K2, pytania o kopertę).

**Co jest na stronie:** tabela wzorów na dziesięć okazji, osobne odpowiedzi na komunię, chrzest, urodziny, dla księdza i na pogrzeb, trzy miejsca podpisu, dobór pisaka do 19 kolorów, odmiana nazwisk i pięć pytań FAQ. Wejście do konfiguratora z kolorem Ecru, minimum 10 sztuk przed przyciskiem.

**Decyzje:**

- Tytuł roboczy „Jak podpisać kopertę: wzory na komunię, chrzest i urodziny” miał 70 znaków z dopiskiem marki przy progu 66. Zostało „Jak podpisać kopertę na komunię, chrzest i urodziny”, a słowo „wzory” stoi w opisie i w pierwszym nagłówku.
- Formuły są nazwane na stronie propozycjami. Nie znaleźliśmy źródła, które podawałoby obowiązujący wzór.
- Okładką jest zdjęcie katalogowe Ecru, bo kadry z napisami pokazują nadruk, a nie pismo odręczne. Zdjęcie z chrztem w kadrze 16:9 ma ucięty napis.
- Odcienie pośrednie (Jeansowy, Matcha, Szarobrązowy, Eko) dostały radę o próbie pod klapką: strony tych kolorów nie mówią, czym na nich pisać. Do uzupełnienia, gdy ktoś to sprawdzi na papierze.

**Źródła, odczyt 22.12.2026:** odmiana nazwisk - Narodowe Centrum Kultury („Zapraszamy Państwa Nowaków”) i poradnia językowa PWN, kropka w skrócie „śp.” - poradnia PWN, dobrowolność ofiary na kolędę - Gazeta Prawna. Wyszukiwanie frazy głównej pokazało głównie artykuły o kwotach, bez gotowych wzorów podpisu.

**Linki przychodzące:** `/koperty-na-pieniadze` (karta „Komunia” i poradniki) oraz wpisy o pieniądzach na ślub, o adresowaniu i o personalizowanej kopercie na pieniądze. Daty tych stron bez zmian.

**Zgłoszenia:** po promocji na produkcję `npm run tresci:zglos -- --czekaj --nowa --gsc /blog/jak-podpisac-koperte`. Limit 7 próśb w Search Console z 22.12 jest wyczerpany, więc prośba najwcześniej 23.12.2026, jako pierwsza z listy.

**Kiedy ocenić:** po 22.03.2027.

## 2026-12-22 - Nowy system treści, baza fraz i audyt całego serwisu

**Zlecenie właściciela:** nowy agent na wzór MałeNaklejki i Wraca na miejsce, baza fraz SEO, GEO i AEO, przegląd serwisu pod kątem kanibalizacji i błędów, zakładka w panelu, zgłoszenia do Google.

**System:** agent `redaktor-tresci`, komendy `/tresc`, `/frazy`, `/przeglad-tresci`, rejestr 54 stron, kolejka i zadania, baza 537 pozycji z jednym właścicielem na frazę, bramka `tresci:sprawdz` i skan `tresci:frazy`. Dotychczasowy strateg został briefem.

**Naprawione błędy:**

- Dwa linki na `/koperty-na-certyfikaty` prowadziły donikąd. Poprawione, a oba martwe adresy i pięć dawnych adresów wpisów mają stałe przekierowania.
- Wpis o adresowaniu koperty zawierał błędy (zapis numeru mieszkania, wielkość liter w nazwie miasta). Napisany od nowa na podstawie dokumentu Poczty Polskiej „Zasady poprawnego adresowania i oznakowania przesyłek listowych”.
- Na `/koperty-na-pieniadze` stały zwroty z wewnętrznego planu („w klastrze”, „zastosowanie B2B”). Karty okazji napisane od nowa, z poradą o kolorze i podpisie.
- Zdjęcia z przykładowym nadrukiem były opisane jako „realizacja” na sześciu stronach kolorów. Teraz: „przykładowy nadruk”.
- `/koperty/eko`: usunięte zdanie, że koperta „potwierdza deklarację” ekologiczną, dodane pytanie wyjaśniające, że Eko to nazwa papieru.

**Kanibalizacja:** frazy o cenie i cenniku kopert z nadrukiem wróciły do `/koperty-z-nadrukiem`, a wpis mówi o koszcie całego zamówienia z dostawą. Wpis o palecie odpowiada na „jaki kolor koperty wybrać”, a „koperty kolorowe” należą do strony głównej.

**Tytuły i opisy:** 19 stron kolorów, 14 wpisów, `/koperty-premium`, `/koperty-na-certyfikaty`, `/kontakt`, `/o-nas`, `/blog`. Powód: dużo wyświetleń przy małej klikalności i opisy, które nie mówiły, co jest na stronie.

**Skan po zmianach:** wszystkie strony mają opis i tytuł w normie, zostały braki fraz wspierających z małym popytem i pięć kolizji między filarami a stronami branżowymi (świadome, `tresci/system.md`, sekcja 11).

**Przeniesione z `content-plan.md`:** poz. 42, 55, 57, 59, 65 i R1 do kolejki, 54, 58, 62 i 66 jako zadania, 51-53, 56, 60, 63, 64, 67-69 wstrzymane z warunkiem powrotu, 70 i 71 wykonane w tym audycie.

**Wpisy:** przy zmienionych wpisach strona pokazuje obok daty publikacji także datę aktualizacji.

**Zgłoszenia:** 22.12.2026 w Search Console ruszyło „Sprawdź poprawkę” dla błędu serwera (5xx) z czasu przerwy: 83 adresy, wszystkie odpowiadają już kodem 200. Sprawdzanie obejmuje je zbiorczo i nie zużywa limitu 7 próśb. Wpis `/blog/szybka-realizacja-kopert-terminy-i-ekspres` jest w indeksie, prośba niepotrzebna.

**Promocja i zgłoszenia:** wdrożenie `bda1677` wypromowane na produkcję 22.12.2026. Sprawdzone na envelopes.pl: 61 adresów z sitemapy, 7 przekierowań w jednym kroku, nowe treści. Prośby o zindeksowanie z grupy 1 wysłane i przyjęte tego samego dnia (7 z 7). Sitemapa w Search Console: „Sukces”, odczyt 22.12.2026, 61 stron.

**GSC do zgłoszenia od 23.12.2026** (najwyżej 7 dziennie, przed każdą prośbą sprawdzić, czy produkcja pokazuje nową treść):

1. **Zgłoszone 22.12.2026:** `/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor`, `/koperty-na-pieniadze`, `/koperty-z-nadrukiem`, `/koperty-na-vouchery`, `/blog/koperty-na-zaproszenia-jak-dobrac-koperte-dl`, `/blog/gramatura-papieru-na-koperty`, `/blog/koperta-ozdobna-na-voucher-jaki-format-i-kolor`
2. **Zgłoszone 27.12.2026:** `/koperty/czarny`, `/koperty-premium`, `/koperty-na-certyfikaty`, `/blog/cena-kopert-z-nadrukiem-i-koszt-zamowienia`, `/blog/odroczony-termin-platnosci-przy-zamowieniu-kopert`. Prośba niepotrzebna: `/blog/jak-podpisac-koperte` (w indeksie, bez zmian od publikacji) i `/blog/koperty-na-pieniadze-na-slub-format-i-kolor` (w indeksie, Google pobrał stronę 27.12.2026, już po zmianie). Razem z `/koperty-dla-salonow-spa` to 6 próśb tego dnia.
3. Od 25.12.2026: `/koperty-dl` (poprzednia prośba 18.12.2026, zasada 7 dni). `/koperty-z-nadrukiem` i `/koperty-na-vouchery` dostały 22.12 drugą prośbę po 4 dniach, bo zmieniła się treść. Następna najwcześniej 29.12.2026.
4. Pozostałe zmienione wpisy i strony kolorów, od tych z największą liczbą wyświetleń w panelu.

**IndexNow:** 22.12.2026 wysłane 52 zmienione adresy, odpowiedź 200.

**Kiedy ocenić:** opisy i tytuły po 26.01.2027, pozycje po 22.03.2027.
