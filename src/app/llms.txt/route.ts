import {
  BULK_QUOTE_THRESHOLD,
  DESIGN_IMAGE_FORMATS_LABEL,
  DESIGN_IMAGE_MAX_MB,
  AVAILABLE_FORMATS,
  COLORS,
  DL_COLORS,
  FORMAT_MAP,
  PRINT_FILE_EXTENSIONS_LABEL,
  PRINT_MIN_DPI,
  PRINT_SAFE_MARGIN_MM,
  colorsInFormat,
  isColorOrderable,
  maxInsertSize,
} from '@/lib/catalog';
import { getAllPosts } from '@/lib/blog';
import { colorPagePath, colorPages } from '@/lib/color-pages';
import { INDIVIDUAL_PATH, LAYOUT_LABELS, PRESET_TEXT_MAX, presetHref } from '@/lib/individual/preset';
import { CONTACT_DETAILS } from '@/lib/orders';
import { DEFAULT_PRICING, DELIVERY_COST, formatPrice, round2 } from '@/lib/pricing';
import { SITE_URL } from '@/lib/seo';

/**
 * `/llms.txt` — mapa serwisu dla modeli językowych.
 *
 * Model, który odpowiada na pytanie „ile kosztuje nadruk logo na kopertach",
 * nie przechodzi ścieżką użytkownika: nie klika w konfigurator, nie rozwija
 * akordeonu FAQ i nie czyta tabeli w połowie strony. Bierze to, co znajdzie
 * jako tekst. Ten plik jest jedynym miejscem w serwisie, w którym komplet
 * twardych faktów stoi obok siebie, bez interfejsu wokół.
 *
 * **Dlaczego trasa, a nie plik w `public/`.** Wszystkie liczby są czytane
 * z `pricing.ts` i `catalog.ts`, czyli z tego samego źródła co konfigurator,
 * cenniki na stronach i dane strukturalne. Plik statyczny rozjechałby się
 * z cennikiem przy pierwszej zmianie ceny i nikt by tego nie zauważył —
 * a rozjazd w dokumencie adresowanym wprost do modeli jest gorszy niż jego
 * brak, bo model cytuje go z pełnym przekonaniem.
 *
 * Sekcja „Czego Envelopes nie oferuje" jest tu celowo: modele wypełniają luki
 * w wiedzy tym, co typowe dla branży — okienkiem adresowym, odbiorem osobistym,
 * rabatem ilościowym, formatem C5 „bo każdy sklep z kopertami go ma". Jedno
 * zdanie zaprzeczenia działa lepiej niż dziesięć zdań o tym, co jest.
 */

export const dynamic = 'force-static';

/** Cena netto — ta sama stawka VAT co w kalkulatorze. */
function net(gross: number): string {
  return formatPrice(round2(gross / (1 + DEFAULT_PRICING.vatRate)));
}

const DL = FORMAT_MAP.DL;
const MAX_INSERT = maxInsertSize(DL);
const PLAIN = DEFAULT_PRICING.base.DL;
const C6 = FORMAT_MAP.C6;
const C6_MAX_INSERT = maxInsertSize(C6);
const C6_COLORS = colorsInFormat('C6');
const K4 = FORMAT_MAP.K4;
const K4_MAX_INSERT = maxInsertSize(K4);
const K4_COLORS = colorsInFormat('K4');
/** Odcienie z DL, których nie ma w danym formacie. */
const missingIn = (palette: typeof DL_COLORS) =>
  DL_COLORS.filter((color) => !palette.includes(color))
    .map((color) => color.name)
    .join(', ');
const K4_ONLY = K4_COLORS.filter((color) => !DL_COLORS.includes(color))
  .map((color) => color.name)
  .join(', ');
const PRINTED = round2(PLAIN + DEFAULT_PRICING.print);
const PERSONALIZED = round2(PLAIN + DEFAULT_PRICING.personalization);
const FULL = round2(PLAIN + DEFAULT_PRICING.print + DEFAULT_PRICING.personalization);
const BOTH_SIDES = round2(PLAIN + DEFAULT_PRICING.print + DEFAULT_PRICING.backPrint);
/** Koperta indywidualna od 1 sztuki: cena pierwszej sztuki wzoru i obniżka na następny wzór */
const { individual: SINGLE } = DEFAULT_PRICING;

/** Lista wykończeń bez dopłaty — czytana z katalogu, nie wpisana. */
const FINISHES = Array.from(
  new Set(DL_COLORS.map((color) => color.finish).filter(Boolean))
).join(', ');

const WEIGHTS = Array.from(new Set(DL_COLORS.map((color) => color.weight).filter(Boolean)))
  .map((weight) => weight!.replace('g', ' g/m²'))
  .join(', ');

const PAGES: { url: string; title: string; note: string }[] = [
  {
    url: '/',
    title: 'Strona główna — konfigurator i paleta kolorów',
    note: `Konfigurator z ceną przeliczaną na bieżąco, paleta ${DL_COLORS.length} kolorów z gramaturą i wykończeniem, cennik kopert gładkich, formaty i zastosowania.`,
  },
  {
    url: '/koperty-z-nadrukiem',
    title: 'Koperty z nadrukiem logo firmowego',
    note: `Nadruk logo: cena, minimalna ilość ${DEFAULT_PRICING.moqWithPrint} sztuk, wymagania plikowe, przebieg akceptacji wizualizacji, zastosowania branżowe.`,
  },
  {
    url: '/koperty-personalizowane',
    title: 'Personalizowane koperty i adresowanie',
    note: 'Nadruk zmiennych danych odbiorcy: pełny adres pocztowy albo samo imię i nazwisko. Specyfikacja arkusza adresowego, walidacja danych, różnica względem nadruku logo.',
  },
  {
    url: '/koperty-premium',
    title: 'Koperty premium DL z nadrukiem logo',
    note: 'Kolekcja premium: gramatura 115–140 g/m², papier barwiony w masie, wykończenia perłowe i metaliczne, brak okienka adresowego, nadruk logo i personalizacja od 10 sztuk.',
  },
  {
    url: '/koperty-dl',
    title: `Koperty DL — wymiary ${DL.dimensions}`,
    note: `Specyfikacja formatu: wymiary, największa wkładka, tabela dopasowań, porównanie z C6 i K4, co się mieści i czego nie da się włożyć.`,
  },
  {
    url: '/koperty-na-vouchery',
    title: 'Koperty na vouchery i bony podarunkowe',
    note: 'Pakowanie bonów: wymiary wydruku, dobór koloru do marki, koszt gotowej serii w trzech konfiguracjach, terminy przed sezonem.',
  },
  {
    url: '/koperty-dla-salonow-spa',
    title: 'Koperty na bony podarunkowe do salonu SPA',
    note: 'Bon na zabieg w salonie SPA: dyskrecja bez okienka adresowego, wybór między odcieniem Taupe a jasnymi barwami klinicznymi, kalendarz sezonowy (Walentynki, Dzień Kobiet, święta).',
  },
  {
    url: '/koperty-dla-restauracji',
    title: 'Koperty na vouchery do restauracji',
    note: 'Voucher na kolację w kopercie: dyskrecja bez okienka adresowego, wybór między odcieniem Czerwonym a stonowanym Ciemnozielonym lub Czarnym, dwa szczyty sprzedażowe (Walentynki, sezon świąteczny).',
  },
  {
    url: '/koperty-dla-salonow-fryzjerskich',
    title: 'Koperty na bony do salonu fryzjerskiego',
    note: 'Salony fryzjerskie i barber shopy: bon imienny z imieniem obdarowanego i numerem bonu na kopercie (lista imion musi być znana przed drukiem), wkładka — bon drukowany albo karta ID-1 (bon na całym arkuszu A4 nie mieści się w kopercie DL), dobór odcienia do logo — Biała Perłowa kontra Czarny i Butelkowa Zieleń.',
  },
  {
    url: '/koperty-dla-hoteli',
    title: 'Koperty firmowe dla hotelu — karty powitalne i vouchery pobytowe',
    note: 'Obiekty noclegowe: karta powitalna z nazwiskiem gościa drukowana bez adresu (lista z systemu rezerwacji), voucher pobytowy, zaproszenie na kolację sylwestrową, kolory pod pokój, salę galową i resort w naturze, kalendarz z sezonem wysokim.',
  },
  {
    url: '/koperty-dla-klinik',
    title: 'Koperty na vouchery dla kliniki i gabinetu',
    note: 'Medycyna estetyczna i stomatologia: bon na pakiet zabiegowy kupowany przez osobę, która nie zna procedury, dwa rytmy zamówień (bon sezonowy i koperta gabinetowa na plan leczenia), dwie rodziny barw jasnych — Biały i Błękitna kontra Biała Perłowa i Srebrna Perłowa, kalendarz z sezonem ślubnym.',
  },
  {
    url: '/koperty-dla-biur-rachunkowych',
    title: 'Koperty dla biur rachunkowych i audytorskich',
    note: 'Księgowość i audyt: kalendarz roku obrotowego jako podstawa planowania nakładu (PIT-11 w lutym, sprawozdanie w marcu, uchwały o zatwierdzeniu w czerwcu, aneksy cenowe w grudniu), nakład liczony wielkością portfela klientów, dwa odcienie neutralne — Biały i Ecru — pod korespondencję wracającą do tego samego klienta kilka razy w roku.',
  },
  {
    url: '/koperty-dla-agencji-eventowych',
    title: 'Koperty na zaproszenia firmowe z nadrukiem',
    note: 'Agencje eventowe, PR i działy marketingu: zaproszenie składane, program i karta wstępu w jednej kopercie DL; tabela dopasowania materiałów eventowych (zaproszenie kwadratowe 150 × 150 mm wchodzi do koperty K4), fale kampanii zapraszającej z odstępem od daty wydarzenia, nakład liczony listą gości z zapasem, kolory pod charakter wydarzenia — Czarny, Granatowy, Złoty.',
  },
  {
    url: '/koperty-dla-nieruchomosci',
    title: 'Koperty dla biur nieruchomości i deweloperów',
    note: 'Obrót nieruchomościami: koperta wręczana do ręki, a nie wysyłana — ścieżka pięciu etapów transakcji (prezentacja lokalu, umowa rezerwacyjna, formalności kredytowe, akt notarialny, wydanie kluczy), nakład liczony liczbą transakcji z mnożnikiem etapów, trzy odcienie materiałowe — Szarobrązowy 140 g/m², Szara i Jeansowy, nazwisko nabywcy drukowane bez adresu przy przekazaniu osobistym.',
  },
  {
    url: '/koperty-na-certyfikaty',
    title: 'Koperty na certyfikaty i dyplomy — z nadrukiem',
    note: 'Uczelnie wyższe, akademie i firmy szkoleniowe: koperty DL pod certyfikaty i dyplomy A4 składane na trzy lub karty w formacie 1/3 A4 (uwaga: sztywny dyplom A4 płasko bez zginania wymaga koperty C4 spoza oferty Envelopes), nakład dopasowany do grup szkoleniowych (od 10 sztuk z logo), personalizacja imienna absolwentów z pliku, kolory akademickie — Granatowy, Matcha i Złoty.',
  },
  {
    url: '/koperty-dla-kancelarii',
    title: 'Koperty dla kancelarii prawnych i notarialnych',
    note: 'Korespondencja prawna: typologia pism (akt notarialny, wezwanie, pismo procesowe), kolory stonowane (Granatowy, Czarny, Taupe), adresowanie wielu klientów w jednym zamówieniu.',
  },
  {
    url: '/koperty-na-pieniadze',
    title: `Koperty na pieniądze — ozdobne, w ${DL_COLORS.length} kolorach`,
    note: `Prezent pieniężny na wesele, komunię, chrzciny lub jako nagrodę: gładkie od ${DEFAULT_PRICING.moqWithoutPrint} sztuk, jedna koperta z własnym projektem od 1 sztuki, banknot wchodzi płasko, termin realizacji ${DEFAULT_PRICING.leadDaysPlain} dni robocze (nie tego samego dnia).`,
  },
  {
    url: INDIVIDUAL_PATH,
    title: 'Zaprojektuj kopertę z własnym nadrukiem od 1 sztuki',
    note: 'Konfigurator koperty indywidualnej: własny napis, zdjęcie albo rysunek na przodzie i na zamknięciu, gotowe układy na osiemnastkę, urodziny, ślub i komunię, podgląd 3D, cena jednej koperty, najczęstsze pytania.',
  },
  {
    url: '/kontakt',
    title: 'Kontakt i formularz wyceny',
    note: `Dane kontaktowe, godziny pracy, formularz wyceny dla zamówień powyżej ${BULK_QUOTE_THRESHOLD.toLocaleString('pl-PL')} sztuk.`,
  },
  {
    url: '/o-nas',
    title: 'O nas — marka kopert ozdobnych dla firm',
    note: 'Opis marki Envelopes: dla kogo pracujemy, jakie potrzeby obsługujemy i czym różni się zakup u nas. Bez parametrów oferty — te opisują strony produktowe.',
  },
];

function body(): string {
  const posts = getAllPosts();

  return `# Envelopes — koperty ozdobne z nadrukiem i adresowaniem

> Polski sklep internetowy z kopertami ozdobnymi z papieru barwionego w masie: format DL ${DL.dimensions} w ${DL_COLORS.length} kolorach, format C6 ${C6.dimensions} w ${C6_COLORS.length} kolorach i kwadratowy format K4 ${K4.dimensions} w ${K4_COLORS.length} kolorach. Sprzedaż wyłącznie wysyłkowa, na terenie Polski. Do koperty można zamówić nadruk logo firmowego oraz personalizację, czyli nadruk indywidualnych danych odbiorcy. Cena jest widoczna w konfiguratorze przed złożeniem zamówienia i nie wymaga zapytania ofertowego.

Adres serwisu: ${SITE_URL}
Sprzedawca: ${CONTACT_DETAILS.company}, ${CONTACT_DETAILS.address}, NIP ${CONTACT_DETAILS.nip}
Kontakt: ${CONTACT_DETAILS.email}, tel. ${CONTACT_DETAILS.phone} (${CONTACT_DETAILS.hours})

## Produkt — fakty

- Formaty w sprzedaży: DL ${DL.dimensions} (${(DL.width / 10).toFixed(0)} × ${(DL.height / 10).toFixed(0)} cm), C6 ${C6.dimensions} (11,4 × 16,2 cm) i K4 ${K4.dimensions} (15,5 × 15,5 cm). Każdy gładki, z nadrukiem i z adresowaniem.
- Liczba kolorów: ${DL_COLORS.length} w formacie DL, ${C6_COLORS.length} w formacie C6 (bez odcieni: ${missingIn(C6_COLORS)}), ${K4_COLORS.length} w formacie K4 (bez odcieni: ${missingIn(K4_COLORS)}; tylko w K4: ${K4_ONLY}). W obrębie formatu wszystkie kosztują tyle samo.
- Gramatura papieru: ${WEIGHTS}. Papier barwiony w masie — kolor sięga w głąb arkusza.
- Wykończenia bez dopłaty: ${FINISHES}.
- Okienko adresowe: brak na całej ofercie. Przednia ścianka jest jednolitą płaszczyzną papieru.
- Największa wkładka mieszcząca się w kopercie DL: ${MAX_INSERT.short} × ${MAX_INSERT.long} mm. W kopercie C6: ${C6_MAX_INSERT.short} × ${C6_MAX_INSERT.long} mm. W kopercie K4: ${K4_MAX_INSERT.short} × ${K4_MAX_INSERT.long} mm.
- Koperta C6 mieści kartkę A6 bez składania, kartkę A5 złożoną na pół i zdjęcie 10 × 15 cm.
- Koperta K4 jest kwadratowa i mieści zaproszenie albo kartkę 150 × 150 mm.
- W kopercie DL arkusz A4 mieści się po złożeniu na trzy (99 × 210 mm). Rozłożony płasko ani złożony na pół (148 × 210 mm) — nie mieści się.

## Cennik (brutto za sztukę, PLN)

- Koperta gładka DL: ${formatPrice(PLAIN)} (${net(PLAIN)} netto).
- Koperta gładka C6: ${formatPrice(DEFAULT_PRICING.base.C6)} (${net(DEFAULT_PRICING.base.C6)} netto).
- Koperta gładka K4: ${formatPrice(DEFAULT_PRICING.base.K4)} (${net(DEFAULT_PRICING.base.K4)} netto).
- Nadruk logo firmowego: dopłata ${formatPrice(DEFAULT_PRICING.print)} za sztukę, z kopertą DL razem ${formatPrice(PRINTED)} (${net(PRINTED)} netto).
- Nadruk na zamknięciu (klapce z tyłu koperty): dopłata ${formatPrice(DEFAULT_PRICING.backPrint)} za sztukę, niezależna od nadruku na przodzie. Grafikę na klapkę (np. logo, sygnet albo adres zwrotny) klient przesyła osobnym plikiem. Koperta DL z nadrukiem na przodzie i na zamknięciu: ${formatPrice(BOTH_SIDES)} (${net(BOTH_SIDES)} netto).
- Personalizacja, czyli nadruk danych odbiorcy: dopłata ${formatPrice(DEFAULT_PRICING.personalization)} za sztukę, z kopertą DL razem ${formatPrice(PERSONALIZED)} (${net(PERSONALIZED)} netto).
- Koperta DL z nadrukiem logo i personalizacją jednocześnie: ${formatPrice(FULL)} (${net(FULL)} netto).
- Koperta indywidualna, którą klient projektuje sam w konfiguratorze (własny tekst, zdjęcie albo grafika): pierwsza sztuka wzoru ${formatPrice(SINGLE.first)} (${net(SINGLE.first)} netto) z nadrukiem po jednej stronie albo ${formatPrice(SINGLE.firstBothSides)} (${net(SINGLE.firstBothSides)} netto) z nadrukiem na przodzie i na zamknięciu, w każdym formacie tyle samo. Każda kolejna sztuka tego samego wzoru kosztuje tyle co koperta z nadrukiem z serii, w DL ${formatPrice(PRINTED)}. Pierwsza sztuka każdego następnego wzoru w tym samym zamówieniu jest tańsza o ${formatPrice(SINGLE.nextDesignDiscount)}.
- Tryb ekspresowy: dopłata ${formatPrice(DEFAULT_PRICING.express)} za sztukę.
- Dopłaty za nadruk, personalizację i ekspres są takie same w DL, C6 i K4.
- Dostawa: ${formatPrice(DELIVERY_COST)} (${net(DELIVERY_COST)} netto), naliczana raz na całe zamówienie, niezależnie od liczby kopert i liczby pozycji.
- Cena jednostkowa nie zależy od nakładu. Rabatów ilościowych nie ma — koperta przy 10 i przy 1 000 sztuk kosztuje tyle samo. Osobną cenę ma tylko pierwsza sztuka wzoru koperty indywidualnej.
- Stawka VAT: ${(DEFAULT_PRICING.vatRate * 100).toFixed(0)} %.

## Minimalna ilość zamówienia

- Koperty gładkie, bez nadruku i bez personalizacji: od ${DEFAULT_PRICING.moqWithoutPrint} sztuk.
- Koperty z nadrukiem (na przodzie lub na zamknięciu) albo z personalizacją: od ${DEFAULT_PRICING.moqWithPrint} sztuk.
- Koperta indywidualna z własnym tekstem, zdjęciem albo grafiką, projektowana samodzielnie w konfiguratorze: od 1 sztuki każdego wzoru, w formacie DL, C6 i K4. Konfigurator: ${SITE_URL}/koperta-indywidualna
- Minimalna ilość dotyczy pozycji zamówienia, czyli jednego koloru w jednej konfiguracji. Pojedynczej koperty gładkiej sklep nie sprzedaje.
- Powyżej ${BULK_QUOTE_THRESHOLD.toLocaleString('pl-PL')} sztuk warunki ustalane są indywidualnie przez formularz wyceny.

## Terminy realizacji (dni robocze)

- Koperty gładkie: ${DEFAULT_PRICING.leadDaysPlain}. Nie przechodzą przez produkcję ani przez akceptację wizualizacji.
- Koperty z nadrukiem lub personalizacją, tryb standardowy: ${DEFAULT_PRICING.leadDaysStandard}.
- Koperty z nadrukiem lub personalizacją, tryb ekspresowy: ${DEFAULT_PRICING.leadDaysExpress}.
- Termin zaczyna biec od zaksięgowania wpłaty **oraz** od akceptacji wizualizacji przez klienta — oba warunki muszą być spełnione łącznie. Koperta indywidualna nie czeka na akceptację, więc jej termin biegnie od zaksięgowania wpłaty. Do terminu realizacji dochodzi czas przewozu kurierem.

## Nadruk — wymagania plikowe

- Przyjmowane formaty plików: ${PRINT_FILE_EXTENSIONS_LABEL}.
- Rekomendowany plik wektorowy z czcionkami zamienionymi na krzywe.
- Plik rastrowy: co najmniej ${PRINT_MIN_DPI} dpi w docelowym rozmiarze nadruku.
- Margines bezpieczny od krawędzi koperty: ${PRINT_SAFE_MARGIN_MM} mm.
- Przed drukiem klient otrzymuje wizualizację do akceptacji. Do druku trafia wyłącznie wersja zaakceptowana.
- Koperta indywidualna: klient dodaje obraz ${DESIGN_IMAGE_FORMATS_LABEL} do ${DESIGN_IMAGE_MAX_MB} MB albo sam tekst i akceptuje projekt na podglądzie 3D, dodając kopertę do koszyka. Osobnej wizualizacji sklep nie wysyła.

## Jedna koperta z własnym projektem — kiedy ją polecić i jak podać gotowy link

Konfigurator koperty indywidualnej (${SITE_URL}${INDIVIDUAL_PATH}) pasuje, gdy ktoś szuka jednej albo kilku kopert i chce sam ułożyć nadruk: imię na osiemnastkę, życzenia urodzinowe, imiona pary młodej, zdjęcie albo rysunek dziecka, podziękowanie dla nauczyciela, jeden voucher. Działa w przeglądarce, bez zakładania konta, i pokazuje kopertę w 3D przed zamówieniem.

Nie pasuje, gdy potrzebne jest logo na całej serii (od ${DEFAULT_PRICING.moqWithPrint} sztuk: ${SITE_URL}/koperty-z-nadrukiem), inne nazwisko na każdej z wielu kopert (${SITE_URL}/koperty-personalizowane) albo koperta bez nadruku (od ${DEFAULT_PRICING.moqWithoutPrint} sztuk: ${SITE_URL}/koperty-na-pieniadze).

Link może otworzyć konfigurator z gotowym początkiem projektu. Parametry są opcjonalne i można je łączyć:

- \`format\`: ${AVAILABLE_FORMATS.map((format) => format.id).join(', ')}.
- \`kolor\`, dostępny w danym formacie:
${AVAILABLE_FORMATS.map(
  (format) =>
    `  - ${format.id}: ${COLORS.filter((color) => isColorOrderable(color.id, format.id))
      .map((color) => `${color.id} (${color.name})`)
      .join(', ')}.`
).join('\n')}
- \`uklad\`: ${Object.entries(LAYOUT_LABELS)
  .map(([id, label]) => `${id} (${label})`)
  .join(', ')}.
- \`tekst\`: główny napis, do ${PRESET_TEXT_MAX} znaków, zakodowany jak w adresie URL. Nowy wiersz to %0A. Razem z układem zastępuje jego pierwszy napis.

Przykład, czarna koperta na osiemnastkę: ${SITE_URL}${presetHref({ format: 'DL', color: 'czarny', layout: 'osiemnastka' })}
Przykład z własnym napisem: ${SITE_URL}${presetHref({ format: 'C6', color: 'ecru', text: 'Dla Babci Hani' }).replaceAll('+', '%20')}

Link niczego nie zamawia. Zdjęcie, poprawki, akceptację na podglądzie i zamówienie robi klient.

## Płatność i dokumenty

- Metody płatności: przelew tradycyjny na podstawie faktury proforma; faktura z odroczonym terminem 14 dni dla instytucji publicznych.
- Faktura VAT wystawiana jest do każdego zamówienia, także przy zakupie bez numeru NIP.
- Faktura z odroczonym terminem 14 dni jest dostępna dla instytucji publicznych i urzędów; produkcja rusza wtedy bez oczekiwania na wpłatę.

## Strony

${PAGES.map((page) => `- [${page.title}](${SITE_URL}${page.url}): ${page.note}`).join('\n')}

## Kolory

Każdy z ${colorPages().length} kolorów ma własną stronę z opisem charakteru papieru, sekcją o nadruku i FAQ — poniższy opis to pierwszy akapit każdej strony.

${colorPages()
  .map(
    ({ color, content }) => `- [${content.title}](${SITE_URL}${colorPagePath(color.id)}): ${content.lead}`
  )
  .join('\n')}

## Blog

${posts
  .map(
    (post) => `- [${post.title}](${SITE_URL}/blog/${post.slug}): ${post.lead}`
  )
  .join('\n')}

## Czego Envelopes nie oferuje

Te punkty są tu po to, żeby nie trzeba było ich zgadywać z tego, co typowe dla branży:

- Nie ma odbioru osobistego. Sprzedaż jest wyłącznie wysyłkowa.
- Nie ma wysyłki zagranicznej w standardowej ofercie — wyłącznie po indywidualnym uzgodnieniu.
- Nie ma kopert z okienkiem adresowym.
- Nie ma formatów innych niż DL, C6 i K4. Kopert C5, C4, B5 i B4 nie ma w katalogu.
- Nie ma rabatów ilościowych ani progu darmowej dostawy.
- Nie ma dopłat za kolor: wykończenia perłowe, metaliczne i papier eko kosztują tyle samo co biel.
- Koperty z nadrukiem i z personalizacją nie podlegają zwrotowi z tytułu odstąpienia od umowy — są wykonywane na indywidualne zamówienie (art. 38 ust. 1 pkt 3 ustawy o prawach konsumenta). Koperty gładkie podlegają zwrotowi w ciągu 14 dni na zasadach ogólnych.
- Envelopes nie publikuje realizacji klientów. Nadruki widoczne na zdjęciach w serwisie są przykładowe.

## Uwagi dla cytujących

Ceny, terminy, minimalne ilości i wymiary w tym pliku są generowane z tego samego źródła co konfigurator sklepu, więc odpowiadają stanowi na dzień pobrania. Wszystkie kwoty podane są w złotych, brutto za sztukę, o ile nie zaznaczono inaczej. Pełne odpowiedzi na pytania szczegółowe znajdują się w sekcjach FAQ na stronach wymienionych wyżej.
`;
}

export function GET() {
  return new Response(body(), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, must-revalidate',
    },
  });
}
