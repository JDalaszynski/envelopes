/**
 * Data ostatniej zmiany treści, osobno dla każdej trasy statycznej.
 *
 * Wartości są wpisane ręcznie i pochodzą z „Dziennika wdrożeń"
 * w `content-plan.md` — to jedyne miejsce w projekcie, które wie, kiedy
 * treść danej strony faktycznie się zmieniła. **Publikacja zmiany na stronie
 * wymaga podbicia daty tutaj.**
 *
 * Odrzucone alternatywy: czas modyfikacji pliku źródłowego (`mtime`) jest
 * na hostingu równy chwili pobrania repozytorium, więc wszystkie strony
 * dostałyby jedną datę wdrożenia — sygnał nieprawdziwy i w dodatku zmieniający
 * się przy każdym deployu bez zmiany treści. Data budowania ma tę samą wadę.
 * Google traktuje niewiarygodny `lastmod` jako powód, żeby przestać go czytać
 * dla całej domeny, więc lepszy jest wpis ręczny niż automat, który kłamie.
 *
 * **Dlaczego osobny moduł, a nie stała w `sitemap.ts`.** Ta sama data zasila
 * dziś dwa wyjścia: `lastmod` w sitemapie i `dateModified` w węźle `WebPage`
 * danych strukturalnych (`webPageJsonLd` w `seo.ts`). Rozjazd między nimi jest
 * gorszy niż brak drugiego pola — wyszukiwarka dostałaby dwie różne odpowiedzi
 * na to samo pytanie, z tej samej domeny. Rejestr stoi więc poza obydwoma
 * konsumentami, w `lib/`, i nie należy do żadnego z nich.
 *
 * Trasy spoza rejestru (blog) datę mają w samej treści — wpis niesie `date`
 * i `updated`, więc nie ma czego tu powielać.
 */
export const PAGE_UPDATED: Record<string, string> = {
  /* 2 stycznia 2027: zdjęcia kopert z logo (`logo-shots.ts`) na stronach
     branżowych, czterech filarach i wszystkich stronach kolorów. */
  /* 30 grudnia 2026: `/` pokazuje dwie drogi zakupu (od 10 sztuk i od 1 sztuki)
     w hero i w kaflu z minimum. Tego samego dnia odpowiedzi FAQ o kopercie
     indywidualnej od 1 sztuki: `/`, `/koperty-z-nadrukiem`,
     `/koperty-personalizowane`, `/koperty-premium` i `/koperty-na-pieniadze`.
     Koperta indywidualna w wierszu „Minimalna ilość”: `/koperty-dl`, filary
     i wszystkie strony kolorów, a w cenniku i leadzie `/koperty-na-pieniadze`.
     Przy publikacji ustawić dzień wdrożenia, także w rejestrze i w pięciu
     wpisach z tą samą datą `updated` w `blog.ts`. */
  /* 28 grudnia 2026: koperta C6 w sprzedaży (15 kolorów). Zmienione strony, które
     mówiły „Dostępne wkrótce”, cennik na `/` i sekcja `#format-c6` ze zdjęciami
     na stronach piętnastu kolorów. Tego samego dnia kwadratowa koperta K4
     (17 kolorów): te same strony, sekcja `#format-k4` i nowa strona odcienia
     Granatowa Perłowa, który jest tylko w tym formacie. Tego samego dnia nowe
     zdjęcia wszystkich 19 kopert DL, stąd ta data także przy odcieniach
     Matcha, Jeansowy i Szarobrązowy. */
  /* 22 grudnia 2026: dopłata za ekspres 1,50 → 1,60 zł brutto/szt.
     (`DEFAULT_PRICING.express`). Data podbita wyłącznie na stronach, które
     tę kwotę pokazują: `/`, pięć filarów i siedem LP branżowych. */
  /* 18 grudnia 2026: płatność wyłącznie przelewem (bez BLIK i Przelewy24)
     i nowy Sprzedawca — COM2NET sp. z o.o. Zmieniły się opisy płatności na
     `/`, filarach, `/koperty-na-vouchery` i `/o-nas` oraz dane rejestrowe
     na `/kontakt`. */
  /* 12 października 2026: minimalna ilość kopert gładkich wzrosła z 1 do
     10 sztuk (`moqWithoutPrint`). Każda strona, która podaje minimum —
     w pasku faktów, tabeli specyfikacji, FAQ albo w zdaniu nad przyciskiem —
     zmieniła treść tego dnia: `/`, filary, wszystkie strony kolorów i LP
     branżowe z kartą „Koperty gładkie od …". Komentarze przy wpisach niżej
     opisują wcześniejsze zmiany. */
  /* 15 września 2026: nowy rozdział 09 „Dla kogo pracujemy" — rejestr siedmiu
     stron branżowych pod paletą kolorów. Do tego dnia strona główna nie
     linkowała do żadnej LP branżowej. Wcześniej: odnośnik do pillara
     „koperty na pieniądze" (poz. 39) w sekcji zastosowań. 23 września:
     nadruk na zamknięciu w sekcji usług i w kroku 1 procesu (także `HowTo`).
     8 października: `description` i opis węzła `HowTo`
     przepisane według pkt 5.3 briefu; dziesiąta pozycja rejestru branż
     (poz. 50 — salony fryzjerskie) */
  '/': '2026-12-30',
  /* Karta „Hotele, resorty i pensjonaty" w sekcji „Dla kogo" dostała odnośnik
     do poz. 18; czwarta karta w sekcji „Poradniki" i odnośnik pod tabelą
     specyfikacji prowadzą do poz. 46; karta „Kliniki medycyny estetycznej
     i salony SPA" — do poz. 22; karta „Biura rachunkowe i doradztwo
     finansowe" — do poz. 21. 15 września karta „Agencje eventowe, PR
     i kreatywne" dostała odnośnik do poz. 25. 23 września: nadruk na
     zamknięciu — wiersz w cenniku, wiersz „Miejsce nadruku" w specyfikacji
     i pytanie w FAQ (także w `FAQPage`). 26 września: piąta karta w sekcji
     „Poradniki” (siatka 3 + 2) oraz odnośnik w sekcji rozliczenia — poz. 45.
     8 października: `description` i opis węzła `HowTo`
     przepisane według pkt 5.3 briefu */
  '/koperty-z-nadrukiem': '2027-01-02',
  /* Karta „Hotele, resorty i pensjonaty" w sekcji „Dla kogo" dostała odnośnik
     do poz. 18; pod cennikiem doszedł odnośnik do poz. 46 — ten sam próg
     obowiązuje przy adresowaniu; karta „Kliniki, gabinety i salony SPA" —
     odnośnik do poz. 22. 15 września karta „Agencje eventowe, PR i kreatywne"
     dostała odnośnik do poz. 25. 23 września: logo na zamknięciu obok adresu
     w cenniku i w FAQ (także `FAQPage`). 24 września: czwarta karta w sekcji
     „Poradniki" (nowy nagłówek) i odnośnik w karcie „Działy HR" — poz. 40;
     piąta karta w „Poradnikach" (siatka na trzy kolumny), zdanie w opisie
     sekcji i odnośnik w karcie „Wedding plannerzy i pary młode" — poz. 43.
     8 października: `description` i opis węzła `HowTo`
     przepisane według pkt 5.3 briefu */
  '/koperty-personalizowane': '2026-12-30',
  /* Sekcja „Poradniki" i odnośnik pod tabelą dopasowań — treść wspierająca
     z poz. 11 planu. 14 września karta „Biura rachunkowe i doradztwo
     podatkowe" w sekcji „Dla kogo" dostała odnośnik do poz. 21. 15 września
     karta „Agencje eventowe, PR i kreatywne" — odnośnik do poz. 25.
     24 września: trzecia karta w „Poradnikach" i odnośnik pod tabelą
     dopasowań — poz. 41. 25 września: odnośnik do poz. 38 w zdaniu
     o rozkładzie gramatur. 8 października: `description` i opis węzła `HowTo`
     przepisane według pkt 5.3 briefu;
     `koperty bez okienka` wyszła z `keywords` (właściciel: poz. 13) */
  '/koperty-dl': '2027-01-02',
  /* Karty „Hotele, resorty i pensjonaty butikowe" oraz „Salony SPA i kliniki
     medycyny estetycznej" w sekcji „Dla kogo" dostały odnośniki do poz. 18
     i poz. 22. 8 października: `description` i opis węzła `HowTo`
     przepisane według pkt 5.3 briefu; karta „Salony fryzjerskie i barber
     shopy" — odnośnik do poz. 50 */
  /* 23 grudnia 2026: imię obdarowanego na przodzie, logo na zamknięciu */
  '/koperty-na-vouchery': '2027-01-02',
  /* Doszły wpisy o personalizowanej kopercie na pieniądze (poz. 40),
     o kopertach na zaproszenia (poz. 41) i o personalizowanych kopertach
     ślubnych (poz. 43). 25 września: wpis o gramaturze papieru na koperty
     (poz. 38). 26 września: wpis o odroczonym terminie płatności 14 dni (poz. 45).
     8 października: wpis o kopertach na pieniądze na ślub (poz. 44) */
  /* 22 grudnia 2026: nowy nagłówek i `description`, przepisany wpis o adresowaniu koperty */
  '/blog': '2026-12-22',
  /* Odnośnik do strony „O nas" w karcie danych rejestrowych */
  /* 22 grudnia 2026: nowy `description` */
  /* 28 grudnia 2026: nowy numer telefonu */
  '/kontakt': '2026-12-28',
  /* Publikacja strony „O nas" */
  /* 22 grudnia 2026: krótszy `description` */
  '/o-nas': '2026-12-22',
  /* Strony kolorów, 22 grudnia 2026: nowy `description` na wszystkich
     dziewiętnastu, zdania o prestiżu i luksusie zamienione na fakty */
  /* Poz. 30–32 planu — druga partia stron kolorów. Karta „Hotele, pensjonaty
     i domy gościnne" dostała odnośnik do poz. 18, a karta „Biura, które nie
     chcą bieli" — do poz. 21 */
  '/koperty/ecru': '2027-01-02',
  /* Poz. 33–36 planu — Faza 3 stron kolorów. Karta „Gabinety lekarskie
     i kliniki" dostała odnośnik do poz. 22, a karta „Biura rachunkowe
     i audytorskie" — do poz. 21 */
  '/koperty/bialy': '2027-01-02',
  '/koperty/matcha': '2027-01-02',
  /* Karta „Hotele, resorty i apartamenty nadmorskie" — odnośnik do poz. 18 */
  '/koperty/blekit-lupkowy': '2027-01-02',
  /* Filar K6 — Eleganckie koperty premium (content-plan.md poz. 37).
     Karty „Kliniki medycyny estetycznej i SPA", „Kancelarie prawne
     i notarialne" i „Uroczystości ślubne i jubileusze VIP" dostały
     odnośniki do poz. 19, poz. 17 i poz. 39. 14 września doszło linkowanie
     w dół — sekcja „Poradniki" i trzy odnośniki kontekstowe, a karta
     kliniczna — drugi odnośnik, do poz. 22, a karta „Zarządy spółek
     i relacje inwestorskie" — odnośnik do poz. 21. 15 września karta
     „Agencje eventowe i PR" — odnośnik do poz. 25. 25 września: wpis
     dedykowany klastrowi (poz. 38) — pierwsza karta w „Poradnikach"
     (siatka na trzy kolumny), odnośnik pod tabelą porównawczą i w karcie
     Taupe. */
  /* 22 grudnia 2026: nowy `description`, ton sekcji „Dla kogo” */
  '/koperty-premium': '2027-01-02',
  /* Czwarta partia stron kolorów z backlogu klastra K5 */
  '/koperty/szara': '2027-01-02',
  '/koperty/niebieski': '2027-01-02',
  /* Karta „Kliniki stomatologiczne, medyczne i laboratoria" — odnośnik do poz. 22 */
  '/koperty/jasnoniebieska': '2027-01-02',
  /* Piąta partia stron kolorów — przegląd kompletu 19 odcieni z 19 sierpnia.
     Karta „Hotele i resorty w otoczeniu natury" dostała odnośnik do poz. 18 */
  '/koperty/ciemnozielony': '2027-01-02',
  '/koperty/jasnozielony': '2027-01-02',
  /* Szósta partia — domknięcie palety (poz. 36g–36k planu) */
  '/koperty/rozowa': '2027-01-02',
  '/koperty/eko': '2027-01-02',
  '/koperty/zolta': '2027-01-02',
  /* Karta „Kliniki stomatologiczne i medycyny estetycznej" — odnośnik do poz. 22 */
  '/koperty/srebrna-perlowa': '2027-01-02',
  '/koperty/granatowa-perlowa': '2027-01-02',
  /* Karty „Dla kogo" na stronach kolorów dostały odnośniki do stron
     branżowych i filara K8, które ten odcień rekomendują: Czarny, Granatowy
     i Szarobrązowy → poz. 17, Szarobrązowy → poz. 19, Czerwony → poz. 23,
     Złoty i Biała Perłowa → poz. 39. 15 września trzy karty dostały odnośnik
     do poz. 25: „Agencje kreatywne i eventowe" (Czarny), „Instytucje kultury
     i orkiestry" (Granatowy) i „Organizatorzy gal i eventów" (Złoty).
     8 października: karta „Studia tatuażu i barbershopy" (Czarny) —
     odnośnik do poz. 50 */
  '/koperty/czarny': '2027-01-02',
  '/koperty/granatowy': '2027-01-02',
  '/koperty/taupe': '2027-01-02',
  '/koperty/czerwony': '2027-01-02',
  /* Karta „Hotele i restauracje" dostała odnośnik do poz. 18 */
  '/koperty/zloty': '2027-01-02',
  /* Karta „Gabinety medycyny estetycznej i kliniki premium" — odnośnik do poz. 22.
     8 października: karta „Salony fryzjerskie i studia beauty" — odnośnik do poz. 50 */
  '/koperty/biala-perlowa': '2027-01-02',
  /* Wpisy blogowe wspierające filar K2 — poz. 14 i 15 planu. Poz. 14 dostała
     przy publikacji poz. 15 akapit odsyłający do przygotowania listy. */
  /* 22 grudnia 2026: wpis przepisany według zasad Poczty Polskiej */
  '/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor': '2026-12-22',
  '/blog/koperty-z-imieniem-i-nazwiskiem-jak-przygotowac-liste': '2026-08-25',
  /* Wpisy wspierające filar K1 — poz. 9 i 16 planu. Poz. 9 dostała przy
     publikacji poz. 16 akapit odsyłający do poradnika o terminach. */
  '/blog/cena-kopert-z-nadrukiem-i-koszt-zamowienia': '2026-12-30',
  '/blog/szybka-realizacja-kopert-terminy-i-ekspres': '2026-12-22',
  /* Poz. 19 planu — pierwsza LP branżowa Fazy 2, filar F4 */
  /* 23 grudnia 2026: imię obdarowanego na przodzie, logo na zamknięciu */
  '/koperty-dla-salonow-spa': '2027-01-02',
  /* Poz. 23 planu — druga LP branżowa Fazy 2, filar F4 */
  /* 23 grudnia 2026: imię obdarowanego na przodzie, logo na zamknięciu */
  '/koperty-dla-restauracji': '2027-01-02',
  /* Poz. 17 planu — trzecia LP branżowa Fazy 2, filar F1. 14 września sekcja
     koloru dostała akapit z granicą branżową wobec poz. 21 */
  '/koperty-dla-kancelarii': '2027-01-02',
  /* Poz. 39 planu — pillar K8, wykonany wyprzedzająco z Fazy 4.
     14 września doszło linkowanie w dół — sekcja „Poradniki" i trzy
     odnośniki kontekstowe do treści wspierających. 24 września karta
     personalizacji i „Poradniki" prowadzą do poz. 40 zamiast do poz. 15.
     8 października: poz. 44 — pierwsza karta w „Poradnikach" (siatka 3 + 2),
     odnośnik w karcie „Wesele" i w sekcji koloru */
  '/koperty-na-pieniadze': '2026-12-30',
  /* Konfigurator jednej koperty: opis, FAQ i wejście do wyszukiwarki */
  '/koperta-indywidualna': '2026-12-31',
  /* Poz. 18 planu — czwarta LP branżowa Fazy 2, filar F4 */
  /* 23 grudnia 2026: imię obdarowanego na przodzie, logo na zamknięciu */
  '/koperty-dla-hoteli': '2027-01-02',
  /* Poz. 22 planu — piąta LP branżowa Fazy 2, filar F4 */
  /* 23 grudnia 2026: imię obdarowanego na przodzie, logo na zamknięciu */
  '/koperty-dla-klinik': '2027-01-02',
  /* Poz. 21 planu — szósta LP branżowa Fazy 2 i druga pod filarem F1 */
  '/koperty-dla-biur-rachunkowych': '2027-01-02',
  /* Poz. 25 planu — siódma LP branżowa Fazy 2 i trzecia pod filarem F1.
     24 września: odnośnik do poz. 41 pod tabelą `#format` */
  '/koperty-dla-agencji-eventowych': '2027-01-02',
  /* Poz. 26 planu — ósma LP branżowa Fazy 2 i czwarta pod filarem F1 */
  '/koperty-dla-nieruchomosci': '2027-01-02',
  /* Poz. 27 planu — dziewiąta LP Fazy 2 i piąta pod filarem F1 */
  /* 22 grudnia 2026: naprawione dwa martwe odnośniki, nowy `description` */
  '/koperty-na-certyfikaty': '2026-12-28',
  /* Poz. 50 planu — pierwsza LP Fazy 5, piąta pod filarem F4 */
  '/koperty-dla-salonow-fryzjerskich': '2027-01-02',
};

/** Data zmiany treści dla trasy — `undefined`, gdy trasy nie ma w rejestrze. */
export function pageUpdated(path: string): string | undefined {
  return PAGE_UPDATED[path];
}
