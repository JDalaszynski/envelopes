# System treści Envelopes: rejestr, baza fraz, kolejka

Stan na 22.12.2026. Prowadzi agent `redaktor-tresci` (`.claude/agents/redaktor-tresci.md`). Wzorzec: systemy treści MałeNaklejki (`~/Desktop/malenaklejki/tresci/system.md`) i Wraca na miejsce (`~/Desktop/naswoimmiejscu/rozwoj/tresci.md`), dostosowane do sklepu z konfiguratorem na stronie głównej, 54 stronami treści i ręczną promocją wdrożeń.

Kierunki i kolejność prac: `tresci/strategia.md`. Fakty, ton, zakazy i szablony stron zostają w briefie `.claude/agents/seo-geo-strategist.md` (dalej: **brief**). Ten plik opisuje, **jak** treść powstaje, gdzie stoi każda fraza i jak mierzymy, czy strona prowadzi do konfiguratora.

## 1. Jak to działa

`tresci/rejestr.json` to jedno źródło prawdy o treściach. Każda strona sprzedażowa, strona koloru i każdy wpis ma w nim potrzebę, odbiorcę, frazę główną i wspierające, filar, CTA, daty i zgłoszenia. Z rejestru:

- **agent** bierze brief przy `/tresc <id>` i po pracy zmienia status, daty i zadanie,
- **panel** pokazuje opublikowane treści, kolejkę z gotowym promptem i bazę fraz (zakładka Envelopes, sekcja 10),
- **bramka** `npm run tresci:sprawdz` pilnuje, żeby rejestr, kod stron, daty i baza fraz się zgadzały.

Serwis **nie czyta** rejestru. Wpisy żyją w `src/lib/blog.ts`, kolory w `src/lib/color-pages.ts`, strony sprzedażowe w `src/app/<adres>/page.tsx`, a daty w `src/lib/page-updated.ts`. Rejestr to warstwa wiedzy nad nimi.

| Plik | Co | Kto zmienia | W gicie |
| :--- | :--- | :--- | :--- |
| `tresci/rejestr.json` | Treści, kolejka nowych stron i zadania poprawy | Agent | tak |
| `tresci/slowa-kluczowe.csv` | Baza fraz SEO, AEO i GEO z właścicielem każdej frazy (sekcja 11) | Agent, CRLF | tak |
| `tresci/frazy-zmiany.json` | Zmiany właściciela z panelu z decyzją agenta | Agent przy `/frazy` | tak |
| `tresci/dziennik.md` | Decyzje, publikacje, zgłoszenia, przeglądy | Agent | tak |
| `tresci/strategia.md` | Diagnoza, kierunki, decyzje do podjęcia | Agent przy `/przeglad-tresci` | tak |
| `tresci/dane-google.json` | GSC 90 dni według strony i zapytania, GA4 według strony wejścia | `npm run panel:dane-tresci -- --project envelopes` w panelu | **nie** |
| `tresci/frazy.json` | Wygenerowana baza: użycie fraz na stronach, braki, kolizje, liczby, sygnały, kandydaci | `npm run tresci:frazy` | **nie** |

Repozytorium `JDalaszynski/envelopes` jest **publiczne**. Liczby z GSC i GA4 według strony, zamówienia, marże i dane klientów zostają poza gitem. Same frazy, przedziały z Planera i wnioski opisowe mogą być w gicie.

**Dawne pliki.** `content-plan.md` i `keywords.md` to historia do 22.12.2026: tłumaczą, dlaczego strona wygląda tak, jak wygląda, i odsyłają do nich komentarze w kodzie. Nie dopisuje się do nich nowych pozycji ani fraz.

## 2. Pola rejestru

| Pole | Znaczenie |
| :--- | :--- |
| `id` | Stały identyfikator. Panel i prompt używają go w `/tresc <id>`. Nigdy się nie zmienia |
| `typ` | `landing` (strona sprzedażowa albo koloru) albo `wpis` (`/blog/<slug>`) |
| `sciezka`, `plik` | Adres i plik źródłowy: `src/lib/blog.ts`, `src/lib/color-pages.ts` albo `src/app/<adres>/page.tsx`. Adres po publikacji się nie zmienia |
| `tytul`, `nazwa` | `title` bez dopisku „ \| Envelopes” i krótka nazwa do panelu |
| `zajawka` | Do 200 znaków. Na opublikowanej stronie równa opisowi meta |
| `fraza`, `frazy` | Fraza główna i wspierające (do 6). Każda ma wiersz w CSV z `docelowy_url` równym `sciezka` |
| `pytania_ai` | Pytania zadawane asystentom AI. Każde dostaje akapit 40-60 słów, który odpowiada wprost |
| `intencja`, `etap` | `informacyjna` / `komercyjna` / `transakcyjna` oraz `TOFU` / `MOFU` / `BOFU` |
| `potrzeba`, `segment`, `odbiorca` | Czego szuka człowiek, segment z listy `segmenty`, jedno zdanie o konkretnej osobie |
| `filar` | Strona, do której treść linkuje w górę. Kolory: `/`. Wpisy: jeden z filarów z sekcji 3 |
| `kotwica` | Tekst linku, którym inne strony prowadzą do tej |
| `cta` | `href` do konfiguratora z ustawieniami (`/?format=DL&kolor=…&nadruk=1&personalizacja=1&zamkniecie=1#konfigurator`) i tekst zgodny z tematem |
| `roznica` | Granica wobec najbliższej strony. Bez tego zdania pozycja nie wchodzi do kolejki |
| `status` | `opublikowane`, `w_kolejce`, `wstrzymane` (z polem `warunek`) |
| `kolejnosc`, `teza`, `okno` | Tylko nowe strony: miejsce w kolejce, główny argument, okno publikacji treści sezonowej |
| `opublikowano`, `zmieniono` | Równe `date` i `updated` w `blog.ts` albo dacie w `PAGE_UPDATED` (bramka) |
| `zgloszenia` | `indexnow` (wpisuje `npm run tresci:zglos`) i `gsc` (data prośby o zindeksowanie) |
| `zadanie` | Zaplanowana poprawa opublikowanej strony: `rodzaj` (`ctr`, `poglebienie`, `frazy`, `konwersja`, `linki`, `odswiezenie`), `tytul`, `powod` (opisowo, bez liczb według strony), `teza`, `priorytet`, `kolejnosc`, `zrodlo`, `od`, `dodano`. Jedno zadanie na stronę. Po wykonaniu pole znika, a wpis zostaje w dzienniku |

**Strategie** (`strategie` na początku rejestru): `id`, `nazwa`, `dodano`, `plik`, `cel`, `wniosek`, listy `dane`, `droga`, `zasady`, `pominiete`, `mierniki`, `pozycje` (id z rejestru) i `decyzje` (`id`, `tytul`, `rekomendacja`). Panel pokazuje je nad kolejką.

**Kolejka** to nowe strony i zadania poprawy w jednej numeracji: `kolejnosc` i `zadanie.kolejnosc` nie mogą się powtarzać.

## 3. Filary i linki

| Filar | Obsługuje | Kiedy tam linkować |
| :--- | :--- | :--- |
| `/koperty-z-nadrukiem` | Logo, druk kopert, cena nadruku | Czytelnik ma firmę i logo |
| `/koperty-personalizowane` | Adresy, imiona, listy odbiorców | Każda koperta ma być inna |
| `/koperty-dl` | Wymiary DL i to, co się w nich mieści | Pytanie o format |
| `/koperty-na-vouchery` | Bony, vouchery, karty podarunkowe | Czytelnik sprzedaje bony |
| `/koperty-premium` | Papier, gramatura, odcienie szlachetne | Pytanie o materiał |
| `/koperty-na-pieniadze` | Prezent pieniężny i okazje rodzinne | Czytelnik wręcza kopertę |
| `/` | Koperty ozdobne, paleta kolorów | Strony kolorów i wszystko bez lepszego filaru |

| Miejsce | Jak powstaje | Zmiana |
| :--- | :--- | :--- |
| Menu i stopka | Ręcznie | Za zgodą właściciela |
| Strona główna | Ręcznie | Za zgodą właściciela |
| `/blog`, „Powiązane” pod wpisem | Same, z `blog.ts` | - |
| Wpis, w treści | Link do filaru w pierwszych dwóch sekcjach | Agent |
| Filar | 3-6 kart „Zanim zamówią Państwo” z wpisami | Agent |
| Inne strony | Link tam, gdzie akapit odpowiada na to samo pytanie, kotwicą z rejestru | Agent |

Nowa strona ma **co najmniej 3 linki przychodzące w dniu publikacji**, w tym link z filaru. Bramka sprawdza, czy linki wewnętrzne nie prowadzą donikąd.

## 4. Szablony

- **Wpis:** obiekt w `src/lib/blog.ts`. Pola i układ jak w ostatnim wpisie; opis w briefie, pkt 5.2. `faq` tylko z pytaniami, których nie zadaje żadna inna strona.
- **Strona sprzedażowa:** `src/app/<adres>/page.tsx`, wzór: `src/app/koperty-na-pieniadze/page.tsx`. Schemat `FAQPage`, `BreadcrumbList` i `Product` z ceną z `src/lib/pricing.ts`, wpis w `PAGE_UPDATED`, sitemapa dopisuje się według zasad z briefu.
- **Kolor:** wpis w `src/lib/color-pages.ts`. Paleta jest zamknięta (19 odcieni w DL i Granatowa Perłowa tylko w K4), nowych nie dodajesz bez zmiany w katalogu.
- **Zdjęcia:** ścieżka z briefu, pkt 5.6. Podpis nadruku na zdjęciu: „przykładowy nadruk”, nigdy „realizacja”.
- Zanim napiszesz kod Next.js, przeczytaj właściwy rozdział w `node_modules/next/dist/docs/` (AGENTS.md).

## 5. Standard treści: lista kontrolna

**Intencja i droga do konfiguratora**

- Pierwszy ekran odpowiada na `potrzeba` językiem osoby z `odbiorca`.
- TOFU: jeden przycisk w środku i jeden na końcu. MOFU: po tabeli i na końcu. BOFU: w pierwszym ekranie, po tabeli i na końcu.
- Link do konfiguratora ustawia kolor i usługę z tematu. CTA na DL, C6 (`?format=C6`) i K4 (`?format=K4`). W C6 jest 15 kolorów, w K4 17: lista z `colorsInFormat('C6')` i `colorsInFormat('K4')`, nie z pamięci.
- „Od 10 sztuk” pada przed przyciskiem. Gość z jednym prezentem dowiaduje się o minimum ze strony, nie z koszyka, i dostaje link do koperty indywidualnej od 1 sztuki (`/koperta-indywidualna`).
- Strona nie odpowiada na intencję innej strony. Wspólny temat oddaje linkiem.

**SEO**

- `title` do 66 znaków razem z „ | Envelopes”, fraza główna na początku, bez kwot. Opis 135-155 znaków, fraza w pierwszym zdaniu. Jeden H1.
- Każda fraza wspierająca w H2, H3 albo pytaniu FAQ. Sprawdza to `npm run tresci:frazy -- --sprawdz <ścieżka>` po buildzie.
- `title` i H1 nie zawierają frazy głównej innej strony.

**AEO: odpowiedzi w wyszukiwarce**

- Nagłówek jest pytaniem albo frazą, a pierwszy akapit pod nim (40-60 słów) odpowiada wprost i kompletnie.
- Tabela, gdy porównujemy co najmniej trzy rzeczy. Lista kroków, gdy kolejność ma znaczenie.
- Jedno pytanie FAQ ma jednego właściciela w całym serwisie. Szukaj go w `src/lib/faq.ts`, `blog.ts` i `color-pages.ts`.

**GEO: odpowiedzi modeli AI**

- Nazwy wprost: „Envelopes”, „koperta DL 110 × 220 mm”, „konfigurator”, zamiast „to”, „nasz produkt”.
- Co najmniej jeden fakt, którego nie ma w pierwszych wynikach: parametr z katalogu, tabela dopasowania, uczciwe „kiedy to się nie sprawdzi”.
- Liczby spoza sklepu mają nazwane źródło (norma ISO, zasady Poczty Polskiej), przeczytane w tej samej turze.
- `public/llms.txt` aktualizujesz, gdy zmienia się oferta, warunki albo lista stron.

**Ton i zakazy** (brief, pkt 4 i 10.1)

- Forma „Państwo”, zdania z konkretem, bez wykrzykników i emoji, bez słów z czarnej listy.
- Bez wymyślonych klientów, opinii, realizacji i statystyk. Bez słów z kuchni: „klaster”, „intencja”, „filar”, „B2B” nie mają prawa trafić na stronę.
- Faktura VAT to informacja, nie zaleta. Bez próbek, bez rabatów ilościowych, bez nazw miast.
- Wymiary, ceny i terminy bierzesz ze stałych (`src/lib/catalog.ts`, `src/lib/pricing.ts`), nie z pamięci.
- „Eko” to nazwa odcienia i papieru kraftowego. Nie piszesz, że koperty „są ekologiczne”: takie twierdzenie wymaga dowodu, którego nie mamy.

## 6. Procedura `/tresc <id>`

1. **Czytaj:** pozycję w rejestrze, ten plik, plik agenta, brief (pkt 2-5 i 10.1), wiersze frazy w CSV i `tresci/frazy.json`, filar i sąsiadów z pola `roznica`. W `tresci/dziennik.md` sprawdź zgłoszenia GSC do ponowienia.
2. **Kanibalizacja:** szukaj frazy głównej w rejestrze, w `frazy.json` (`kolizje`, `gscInne`) i w kodzie. Jeżeli inna strona już odpowiada na tę potrzebę, nie piszesz nowej: raport z propozycją zadania na tamtej stronie.
3. **Rozpoznanie:** 1-2 wyszukiwania frazy głównej, żeby wiedzieć, jakie strony są w wynikach. Data odczytu do dziennika. Bez porównywania się z konkurencją w tekście.
4. **Pisz** według sekcji 4 i 5. Fakty spoza katalogu sprawdzasz w źródle pierwotnym.
5. **Rejestr:** nowa strona - `status: opublikowane`, `opublikowano` i `zmieniono` = dziś, bez `kolejnosc`, `teza` i `okno`. Zadanie - pole `zadanie` usunięte, `zmieniono` = dziś tylko przy istotnej zmianie. Data w kodzie zmienia się razem z rejestrem.
6. **Sąsiedzi:** co najmniej 3 linki przychodzące, bez zmiany ich daty.
7. **Baza fraz:** `status_strony` = `istnieje` w wierszach strony.
8. **Sprawdź:** `npm run typecheck`, `npm run build`, `npm run tresci:frazy -- --sprawdz <ścieżka>`, `npm run tresci:sprawdz`, strona w przeglądarce przy 375 i 1280 px, dane strukturalne w źródle.
9. **Opublikuj** według sekcji 7: commit własnych plików, push na `master`, link do wdrożenia dla właściciela. Bez zgody w promptcie najpierw pytasz.
10. **Po promocji** na produkcję: `npm run tresci:zglos -- --czekaj [--nowa] --gsc <ścieżka>`, potem GSC według sekcji 8.
11. **Domknij:** daty zgłoszeń i dziennik, a w `~/Desktop/jdalaszynski`: `npm run panel:tresci -- --project envelopes` i `npm run panel:frazy -- --project envelopes`.
12. **Raport** w układzie z pliku agenta.

## 7. Publikacja

Push na `master` tworzy w Vercelu tylko podgląd. Adres envelopes.pl zmienia się dopiero po **„Promote to Production”**, a to kliknięcie właściciela. Dlatego:

- **Commit i push:** za zgodą właściciela. Prompt z panelu, który wkleił, zawiera ją („Możesz zrobić commit i push”) i obejmuje tylko tę pozycję. Bez takiego zdania pytasz raz, na końcu, z listą stron.
- **Promocja:** podajesz link do wdrożenia i jedno zdanie, co kliknąć. Nie promujesz sam.
- **Zgłoszenia do Google:** po sprawdzeniu produkcji, nigdy przed.
- **Pliki treści, rejestr, baza i dziennik** zmieniasz bez pytania. To, co lokalne, da się cofnąć.

**Osobna zgoda** (nie mieści się w „opublikuj”): strona główna, menu, stopka i pasek nad stroną, konfigurator, koszyk i kasa, ceny, dokumenty prawne, nowe obietnice, usunięcie strony, zmiana adresu, zmiana frazy głównej filaru.

## 8. IndexNow i GSC

| Zmiana | `zmieniono` | IndexNow | Prośba w GSC |
| :--- | :--- | :--- | :--- |
| Nowa strona | Data publikacji | Tak (`--nowa` dokłada `/blog`) | Tak |
| Nowa odpowiedź na początku, sekcja H2, FAQ, tabela | Tak | Tak | P0 i P1 |
| Sam `title` lub opis | Nie | Tak | Tak, inaczej Google długo pokazuje stary |
| Nowe linki, literówka | Nie | Nie | Nie |

**Limit GSC:** najwyżej 7 próśb dziennie i raz na adres w ciągu 7 dni. Co się nie zmieści, trafia do dziennika jako „GSC do zgłoszenia od <data>”. Narzędzie: Claude in Chrome, „Browser 1” na Macu, usługa `sc-domain:envelopes.pl`. Bez Chrome: adresy do raportu jako krok właściciela. Sitemapy nie wysyła się ponownie.

**Błąd na wielu stronach naraz** (np. 5xx po przerwie): najpierw sprawdź, że adresy odpowiadają kodem 200, potem w raporcie „Strony” otwórz przyczynę i użyj „Sprawdź poprawkę”. Google wraca wtedy do wszystkich adresów, bez zużywania limitu próśb. Jedno sprawdzanie na raz, wynik po około dwóch tygodniach.

## 9. Pomiar

Ruch, który nie dochodzi do konfiguratora, jest kosztem. Stronę oceniają trzy liczby z `tresci/frazy.json` (sekcja `strony`): wyświetlenia, CTR i pozycja z Search Console, sesje i dodania do koszyka z GA4 (tylko osoby ze zgodą, więc patrz na proporcję) oraz zapytania, na które Google pokazuje inną naszą stronę.

**Sygnały** (pole `uwagi`): `title` ponad 66 znaków, opis poza 120-160, brak wejścia do konfiguratora, mniej niż 600 słów, CTR poniżej połowy typowego dla pozycji przy co najmniej 150 wyświetleniach, spadek wyświetleń o ponad 40%, co najmniej 15 sesji i 0 dodań do koszyka, Google pokazujący inną stronę. Sygnał to powód do sprawdzenia, a decyzja zapada przy `/przeglad-tresci`.

**Przerwa sklepu.** Od 14.10 do 18.12.2026 sklep odpowiadał kodem 503. Porównania z tym okresem niczego nie mówią o treści. Pierwsze rzetelne okno 28 dni: 26.01.2027.

**Horyzonty:** `title` i opis - sygnał po 14 dniach, odczyt po 28. Nowa albo pogłębiona strona - 60-90 dni. Wcześniej „za wcześnie na ocenę”.

## 10. Panel

Zakładka Envelopes → **„Treści”**: następna pozycja z przyciskiem „Kopiuj prompt”, kolejka, karta strategii z pytaniami do Jakuba, opublikowane strony z datami, zgłoszeniami, liczbami i sygnałami. Zakładka Envelopes → **„Frazy”**: baza według stron w warstwach SEO, AEO i GEO, braki, kolizje, formularz „Dodaj frazę”.

Rejestr i bazę zmienia tylko agent. To, co Jakub decyduje w panelu, czeka obok:

- `tresci-zmiany:envelopes`: „teraz”, „wstrzymaj”, „usuń”, uwagi do pozycji, własne tematy i zlecenia, odpowiedzi na pytania ze strategii. Trafiają do agenta w skopiowanym promptcie, razem z identyfikatorami. Po wykonaniu publikujesz rejestr z `--obsluzone <id>,<id>`, a decyzja znika z listy.
- `frazy-zmiany:envelopes`: frazy dodane i usunięte. Obsługuje je `/frazy`.

Decyzja „usuń” znaczy też: nie proponuj tego ponownie bez nowych danych.

| Polecenie w `~/Desktop/jdalaszynski` | Co robi |
| :--- | :--- |
| `npm run panel:tresci -- --project envelopes [--obsluzone <id>]` | Publikuje rejestr do panelu, bez wdrażania panelu. `--check` tylko sprawdza |
| `npm run panel:frazy -- --project envelopes` | Publikuje bazę fraz. `--zmiany` wypisuje czekające zmiany, `--check` tylko sprawdza |
| `npm run panel:dane-tresci -- --project envelopes` | Pobiera GSC i GA4 do `tresci/dane-google.json` |
| `npm run panel:queue -- --all` | Czyta rekomendacje stratega SEO przyjęte przez właściciela |

Rekomendację stratega dotyczącą treści agent zamienia w `zadanie` albo nową pozycję przy `/przeglad-tresci`, z `zrodlo` = „strateg SEO (panel), <data>”.

## 11. Baza fraz SEO, AEO i GEO

Jedna baza, trzy warstwy. Warstwa wynika z danych wiersza, nie z osobnej kolumny:

| Warstwa | Które wiersze | Gdzie fraza ma stanąć |
| :--- | :--- | :--- |
| **SEO** | `kanal` = `google`, zwykła fraza | `title`, opis, H1, pierwszy akapit, nagłówki |
| **AEO** | `kanal` = `google`, fraza zaczyna się od pytania (jak, ile, czy, gdzie, co, jaki, kiedy, czym, dlaczego) | Nagłówek albo FAQ z odpowiedzią 40-60 słów |
| **GEO** | `kanal` = `ai`, pełne pytanie do asystenta | Akapit, który da się zacytować w całości |

**Kolumny:** `fraza`, `kanal`, `klaster` (id strony, `strona-glowna`, `na-pozniej` albo `poza-oferta`), `segment`, `intencja` (`info`, `kom`, `trans`, `nawig`), `etap`, `priorytet`, `wolumen` i `cpc` (przedział z Planera albo „brak danych”, nigdy zgadywane), `zrodlo`, `data_odczytu`, `oferta` (`teraz`, `później`, `poza`), `docelowy_url` (`brak` bez strony), `status_strony` (`istnieje`, `brak`, `później`).

**Role:** główna (jedna na stronę), wspierająca (do 6), wariant (reszta klastra), pytanie AI, bez strony.

| Miejsce | Główna | Wspierająca | Wariant i pytanie |
| :--- | :--- | :--- | :--- |
| Adres, H1 | Tak | - | - |
| `title` | Na początku | Jedna, jeżeli mieści się naturalnie | - |
| Opis meta | W pierwszym zdaniu | Jedna, jeżeli pasuje | - |
| Pierwszy akapit | W pierwszym zdaniu | - | - |
| H2, H3, FAQ | 1-2 razy | Każda co najmniej raz | Gdy to prawdziwe pytanie |
| Kotwica z innych stron | `kotwica` z rejestru | - | - |

Odmiana się liczy: skan porównuje początki słów. Fraza stoi tam, gdzie zdanie i tak by ją miało.

**Kanibalizacja**

- Jedna fraza ma jeden `docelowy_url` (bramka).
- Fraza strony A w `title` albo H1 strony B to kolizja. Wyjątek, który zostaje: strona branżowa ma w tytule frazę filaru z dopiskiem branży („Koperty na vouchery do restauracji”).
- `gscInne` przy frazie mówi, że Google pokazuje na nią inną naszą stronę. Przy przeglądzie wzmacniasz właściciela albo przenosisz frazę, z powodem w dzienniku.
- Najbliżsi sąsiedzi, których trzeba pilnować: cena nadruku (`/koperty-z-nadrukiem`) i koszt całego zamówienia (wpis), kolory jako paleta (`/`) i wybór odcienia (wpis), pieniądze na każdą okazję (`/koperty-na-pieniadze`) i ślub (wpis), druk adresów (`/koperty-personalizowane`) i wzór adresowania (wpis).

**Skan** `npm run tresci:frazy` czyta HTML z ostatniego buildu, liczy miejsca, braki i kolizje, dokłada liczby z `dane-google.json` i wypisuje kandydatów: zapytania z GSC, których nie ma w bazie.

**Skąd biorą się frazy**

- Search Console przez panel, bez logowania.
- Podpowiedzi Google: `npm run tresci:podpowiedzi -- "fraza"`. To sygnał, że ludzie tak pytają, a nie liczba wyszukiwań.
- Planer słów kluczowych: tylko odczyt, konto Google Ads „MałeNaklejki”, w Chrome właściciela. Innych kont i żadnych ustawień kampanii nie ruszasz.

## 12. Kolejka i planowanie

Rytm: **1-2 nowe strony i 3-4 realne aktualizacje miesięcznie**. Nowa strona wchodzi do kolejki, gdy:

1. fraza ma potwierdzony popyt (Planer, GSC albo podpowiedzi Google),
2. żadna strona nie odpowiada na tę potrzebę (zdanie `roznica`),
3. da się z niej dojść do konfiguratora,
4. oferta pokrywa obietnicę.

Kolejność: P0, potem poprawa stron z ruchem, potem nowe strony sprzedażowe, na końcu poradniki bez popytu. Okno sezonowe ma pierwszeństwo w swoim czasie, a strona sezonowa wychodzi co najmniej 8 tygodni przed szczytem.
