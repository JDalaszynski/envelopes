import {
  BULK_QUOTE_THRESHOLD,
  DL_COLORS,
  FORMAT_MAP,
  INSERT_CLEARANCE_MM,
  PERSONALIZATION_REQUIRED_COLUMNS,
  PERSONALIZATION_SHEET_EXTENSIONS_LABEL,
  PRINT_FILE_EXTENSIONS_LABEL,
  PRINT_FILE_MAX_BYTES,
  PRINT_FILE_MAX_COUNT,
  PRINT_MIN_DPI,
  PRINT_SAFE_MARGIN_MM,
  colorsInFormat,
  fitsInFormat,
  maxInsertSize,
} from './catalog';
import { DEFAULT_PRICING, DELIVERY_COST, calculatePrice, formatPrice, round2 } from './pricing';

export interface FaqItem {
  question: string;
  answer: string;
}

/** Cena netto pojedynczej pozycji — ta sama stawka VAT co w kalkulatorze. */
function net(gross: number): number {
  return round2(gross / (1 + DEFAULT_PRICING.vatRate));
}

const PLAIN_DL = DEFAULT_PRICING.base.DL;

/** Koperta indywidualna DL: pierwsza sztuka wzoru i każda kolejna, nadruk po jednej stronie */
const INDIVIDUAL_FIRST = DEFAULT_PRICING.individual.first;
const INDIVIDUAL_NEXT_DL = round2(PLAIN_DL + DEFAULT_PRICING.print);
/** Nazwa z menu, żeby odpowiedź mówiła, gdzie zacząć. FAQ nie obsługuje odnośników. */
const INDIVIDUAL_CONFIGURATOR = 'w konfiguratorze koperty indywidualnej („Zaprojektuj własną” w menu)';

/** Liczba kolorów w C6 i K4 — paleta zależy od formatu (`unavailableIn` w katalogu). */
const C6_COLOR_COUNT = colorsInFormat('C6').length;
const K4_COLOR_COUNT = colorsInFormat('K4').length;

/**
 * FAQ ze strony głównej — jedno źródło dla akordeonu i danych
 * strukturalnych FAQPage (pkt 6.1 i 8.3).
 *
 * Zakres tematyczny jest celowo rozdzielony z `PRINT_FAQ_ITEMS`
 * (`/koperty-z-nadrukiem`): tutaj odpowiadamy na pytania o kopertę ozdobną
 * jako produkt — czym jest, ile kosztuje, jakie formaty i kolory są dostępne,
 * jak wygląda rozliczenie. Pytania czysto drukarskie (pliki, marginesy, cena
 * nadruku) należą do filara i nie powielamy ich tutaj, żeby dwa adresy nie
 * konkurowały o ten sam wynik rozszerzony.
 *
 * Wszystkie liczby liczone są z `pricing.ts` i `catalog.ts` — zmiana cennika
 * przepisuje treść FAQ i JSON-LD bez ręcznej korekty.
 */
export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Czym są koperty ozdobne?',
    answer: `Koperty ozdobne to koperty z papieru barwionego w masie, używane zamiast standardowej białej koperty pocztowej wtedy, gdy przesyłka ma budować wizerunek nadawcy. W Envelopes koperta ozdobna ma format DL ${FORMAT_MAP.DL.dimensions}, C6 ${FORMAT_MAP.C6.dimensions} albo K4 ${FORMAT_MAP.K4.dimensions}, gramaturę 115–140 g/m² i nie ma okienka adresowego. Do wyboru jest ${DL_COLORS.length} kolorów w DL, ${C6_COLOR_COUNT} w C6 i ${K4_COLOR_COUNT} w K4, w tym wykończenia perłowe, metaliczne i papier eko.`,
  },
  {
    question: 'Ile kosztuje koperta ozdobna?',
    answer: `Koperta ozdobna DL ${FORMAT_MAP.DL.dimensions} kosztuje ${formatPrice(PLAIN_DL)} brutto (${formatPrice(net(PLAIN_DL))} netto) za sztukę, C6 ${FORMAT_MAP.C6.dimensions} ${formatPrice(DEFAULT_PRICING.base.C6)} brutto (${formatPrice(net(DEFAULT_PRICING.base.C6))} netto), a K4 ${FORMAT_MAP.K4.dimensions} ${formatPrice(DEFAULT_PRICING.base.K4)} brutto (${formatPrice(net(DEFAULT_PRICING.base.K4))} netto). W obrębie formatu każdy kolor kosztuje tyle samo — za wykończenie perłowe, metaliczne i papier eko nie ma dopłaty. Rabatów ilościowych nie stosujemy, więc cena jednostkowa przy 10 i przy 1 000 sztuk jest taka sama.`,
  },
  {
    question: 'Od ilu sztuk można zamówić koperty?',
    answer: `Od 1 sztuki, jeśli projektują Państwo kopertę samodzielnie ${INDIVIDUAL_CONFIGURATOR}. Pierwsza koperta DL z własnym tekstem lub zdjęciem po jednej stronie kosztuje ${formatPrice(INDIVIDUAL_FIRST)} brutto, a każda kolejna z tym samym projektem ${formatPrice(INDIVIDUAL_NEXT_DL)}. Koperty gładkie zamawia się od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, a koperty z nadrukiem logo z przesłanego pliku lub z personalizacją od ${DEFAULT_PRICING.moqWithPrint} sztuk. Każdy kolor jest osobną pozycją zamówienia.`,
  },
  {
    question: 'Jakie formaty kopert są dostępne w Envelopes?',
    answer: `W sprzedaży są trzy formaty: koperta DL ${FORMAT_MAP.DL.dimensions} w ${DL_COLORS.length} kolorach, koperta C6 ${FORMAT_MAP.C6.dimensions} w ${C6_COLOR_COUNT} kolorach i kwadratowa koperta K4 ${FORMAT_MAP.K4.dimensions} w ${K4_COLOR_COUNT} kolorach. Każdą zamówią Państwo gładką, z nadrukiem i z adresowaniem. DL mieści kartkę A4 złożoną na trzy, czyli 99 × 210 mm, oraz voucher w tym samym wymiarze. C6 mieści kartkę A6 bez składania i kartkę A5 złożoną na pół. K4 mieści kwadratowe zaproszenie i kartkę 150 × 150 mm.`,
  },
  {
    question: 'Ile trwa realizacja zamówienia?',
    answer: `Koperty gładkie wysyłamy w ${DEFAULT_PRICING.leadDaysPlain} dni robocze — nie przechodzą przez produkcję, więc nie ma za co dopłacać. Zamówienia z nadrukiem lub personalizacją realizujemy w ${DEFAULT_PRICING.leadDaysStandard} dni roboczych, a w trybie ekspresowym w ${DEFAULT_PRICING.leadDaysExpress} dni robocze za dopłatą ${formatPrice(DEFAULT_PRICING.express)} brutto od sztuki. Termin liczymy od zaksięgowania wpłaty, a przy nadruku dodatkowo od akceptacji wizualizacji. Koperta indywidualna, zaprojektowana samodzielnie, nie czeka na akceptację.`,
  },
  {
    question: 'Jak wygląda akceptacja projektu z nadrukiem?',
    answer:
      'Po złożeniu zamówienia z nadrukiem lub personalizacją nasz grafik przygotowuje wizualizację produktu i przesyła ją e-mailem. Zamówienie otrzymuje status „Czeka na akceptację". Po zatwierdzeniu projektu kierujemy zamówienie do druku; jeśli mają Państwo uwagi, grafik przygotuje kolejną wersję. Zamówienia bez nadruku i personalizacji pomijają ten krok całkowicie. Kopertę indywidualną, zamawianą od 1 sztuki, akceptują Państwo sami na podglądzie, dodając ją do koszyka, więc osobnej wizualizacji nie wysyłamy.',
  },
  {
    question: 'Ile kosztuje dostawa kopert?',
    answer: `Dostawa kurierem kosztuje ${formatPrice(DELIVERY_COST)} brutto (${formatPrice(net(DELIVERY_COST))} netto) i jest naliczana raz na zamówienie, niezależnie od liczby kopert. Nie prowadzimy odbioru osobistego — Envelopes sprzedaje wyłącznie wysyłkowo, na terenie Polski.`,
  },
  {
    question: 'Czy wystawiacie faktury VAT i fakturę z odroczonym terminem?',
    answer:
      'Do każdego zamówienia wystawiamy fakturę VAT, także przy zakupie bez numeru NIP. Płatność fakturą z odroczonym terminem 14 dni jest dostępna dla instytucji publicznych i urzędów, których obieg zakupowy nie przewiduje przedpłaty — produkcja rusza wtedy bez oczekiwania na wpłatę. Pozostali klienci płacą z góry przelewem na podstawie faktury proforma.',
  },
  {
    question: 'Mam zamówienie na dużą ilość — jak je wycenić?',
    answer: `Cena jednostkowa jest stała niezależnie od wielkości zamówienia, więc koszt sprawdzą Państwo w konfiguratorze dla dowolnej ilości. Przy zamówieniach powyżej ${BULK_QUOTE_THRESHOLD.toLocaleString('pl-PL')} sztuk prosimy o kontakt przez formularz wyceny — ustalimy harmonogram dostaw i sposób rozliczenia.`,
  },
];

/* ── FAQ filara „Koperty z nadrukiem" (/koperty-z-nadrukiem) ──────────── */

/** Koperta DL z nadrukiem — jedna sztuka, tryb standardowy. */
const PRINTED_DL = calculatePrice({
  format: 'DL',
  color: '',
  quantity: 1,
  print: true,
  printFiles: [],
  personalization: false,
  shippingSpeed: 'standard',
});

/** Koperta DL z nadrukiem na przodzie i na zamknięciu — jedna sztuka. */
const PRINTED_BOTH_SIDES_DL = calculatePrice({
  format: 'DL',
  color: '',
  quantity: 1,
  print: true,
  printFiles: [],
  backPrint: true,
  personalization: false,
  shippingSpeed: 'standard',
});

/** Jak wyżej, z adresowaniem odbiorcy — wszystkie trzy usługi naraz. */
const PRINTED_BOTH_SIDES_PERSONALIZED_DL = calculatePrice({
  format: 'DL',
  color: '',
  quantity: 1,
  print: true,
  printFiles: [],
  backPrint: true,
  personalization: true,
  shippingSpeed: 'standard',
});

const PRINT_FILE_MAX_MB = Math.round(PRINT_FILE_MAX_BYTES / (1024 * 1024));

/**
 * Pytania zadawane modelom językowym wprost („ile kosztuje nadruk logo na
 * kopertach", „ile trwa druk kopert z logo") — sekcja „Luki" w keywords.md.
 * Odpowiedzi są samowystarczalne: każda ma sens wyrwana z kontekstu strony,
 * bo dokładnie tak trafia do odpowiedzi generatywnej.
 *
 * Liczby pochodzą z `pricing.ts` i `catalog.ts` — zmiana cennika przepisuje
 * treść FAQ i dane strukturalne FAQPage bez ręcznej korekty.
 */
export const PRINT_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Ile kosztuje nadruk logo na kopertach?',
    answer: `Nadruk logo kosztuje ${formatPrice(DEFAULT_PRICING.print)} brutto za sztukę i doliczamy go do ceny koperty. Koperta DL ${FORMAT_MAP.DL.dimensions} kosztuje ${formatPrice(DEFAULT_PRICING.base.DL)} brutto, więc koperta DL z nadrukiem to ${formatPrice(PRINTED_DL.unitTotal)} brutto (${formatPrice(PRINTED_DL.net)} netto) za sztukę. Koperta C6 z nadrukiem kosztuje ${formatPrice(round2(DEFAULT_PRICING.base.C6 + DEFAULT_PRICING.print))} brutto, a K4 ${formatPrice(round2(DEFAULT_PRICING.base.K4 + DEFAULT_PRICING.print))} brutto. Kolor nie zmienia ceny — nadruk na czarnej kopercie kosztuje tyle samo, co na białej. Taką samą dopłatę liczymy osobno za nadruk na zamknięciu, czyli na klapce z tyłu koperty.`,
  },
  {
    question: 'Czy można nadrukować logo na zamknięciu koperty?',
    answer: `Tak. Nadruk na zamknięciu, czyli na klapce z tyłu koperty, kosztuje ${formatPrice(DEFAULT_PRICING.backPrint)} brutto za sztukę — tyle samo, co nadruk na przodzie — i wybiera się go w konfiguratorze niezależnie od przodu. Koperta DL z nadrukiem na przodzie i na zamknięciu kosztuje ${formatPrice(PRINTED_BOTH_SIDES_DL.unitTotal)} brutto za sztukę, a z dodatkowym adresowaniem odbiorcy ${formatPrice(PRINTED_BOTH_SIDES_PERSONALIZED_DL.unitTotal)}. Grafikę na klapkę — logo, sygnet, monogram albo adres zwrotny — przesyłają Państwo w konfiguratorze osobnym plikiem, tak samo jak grafikę na przód. Minimalna ilość to ${DEFAULT_PRICING.moqWithPrint} sztuk, a projekt obu stron zatwierdzają Państwo na jednej wizualizacji przed drukiem. Pojedynczą kopertę z nadrukiem na zamknięciu zaprojektują Państwo ${INDIVIDUAL_CONFIGURATOR}.`,
  },
  {
    question: 'Ile kopert z nadrukiem trzeba zamówić minimalnie?',
    answer: `Minimalna ilość przy nadruku to ${DEFAULT_PRICING.moqWithPrint} sztuk. Próg wynika z kosztu przygotowania druku, który jest taki sam dla 5 i dla 500 kopert. Koperty gładkie, bez nadruku, zamawiają Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk. Wyjątkiem jest koperta indywidualna od 1 sztuki, którą projektują Państwo samodzielnie ${INDIVIDUAL_CONFIGURATOR}: pierwsza kosztuje ${formatPrice(INDIVIDUAL_FIRST)} brutto, a każda kolejna DL z tym samym projektem ${formatPrice(INDIVIDUAL_NEXT_DL)}.`,
  },
  {
    question: 'Ile trwa druk kopert z logo?',
    answer: `Koperty z nadrukiem wysyłamy w ${DEFAULT_PRICING.leadDaysStandard} dni roboczych w trybie standardowym albo w ${DEFAULT_PRICING.leadDaysExpress} dni roboczych w trybie ekspresowym za dopłatą ${formatPrice(DEFAULT_PRICING.express)} brutto od sztuki. Termin liczymy od zaksięgowania wpłaty oraz od akceptacji wizualizacji przez Państwa — to dwa warunki, które muszą być spełnione łącznie.`,
  },
  {
    question: 'Jakie pliki przyjmujemy do nadruku na kopertach?',
    answer: `Przyjmujemy pliki ${PRINT_FILE_EXTENSIONS_LABEL} — do ${PRINT_FILE_MAX_MB} MB każdy, maksymalnie ${PRINT_FILE_MAX_COUNT} załączniki na zamówienie. Rekomendujemy plik wektorowy z czcionkami zamienionymi na krzywe. Plik rastrowy powinien mieć co najmniej ${PRINT_MIN_DPI} dpi w docelowym rozmiarze nadruku, a grafika — ${PRINT_SAFE_MARGIN_MM} mm marginesu od krawędzi koperty.`,
  },
  {
    question: 'Czy zobaczę projekt przed drukiem kopert?',
    answer:
      'Tak. Po złożeniu zamówienia z nadrukiem nasz grafik przygotowuje wizualizację koperty i przesyła ją e-mailem. Zamówienie czeka w statusie „Czeka na akceptację" do momentu, aż zatwierdzą Państwo projekt. Uwagi zgłaszają Państwo w tym samym widoku, a grafik przygotowuje kolejną wersję — do druku trafia wyłącznie wersja zaakceptowana. Kopertę indywidualną od 1 sztuki widzą Państwo w 3D już podczas projektowania i akceptują, dodając ją do koszyka.',
  },
  {
    question: 'Czy nadruk jest dostępny na formatach C6 i K4?',
    answer: `Tak. Nadruk na przodzie, nadruk na zamknięciu i adresowanie wykonujemy na kopertach DL ${FORMAT_MAP.DL.dimensions}, C6 ${FORMAT_MAP.C6.dimensions} i K4 ${FORMAT_MAP.K4.dimensions}. Dopłata za każdą z tych usług jest w trzech formatach taka sama, a minimalna ilość to ${DEFAULT_PRICING.moqWithPrint} sztuk. Kopertę indywidualną od 1 sztuki także projektuje się w każdym z tych formatów.`,
  },
];

/* ── FAQ filara „Koperty DL" (/koperty-dl) ────────────────────────────── */

const DL_FORMAT = FORMAT_MAP.DL;
const DL_MAX_INSERT = maxInsertSize(DL_FORMAT);

/** Arkusz A4 złożony na trzy — 297 mm / 3 = 99 mm, stąd 99 × 210 mm. */
const A4_IN_THREE = { width: 99, height: 210 };
const A4_IN_THREE_FIT = fitsInFormat(A4_IN_THREE, DL_FORMAT);

/** Różnica wymiarów DL względem C6 — liczona, nie wpisana ręcznie. */
const DL_VS_C6 = {
  longer: DL_FORMAT.height - FORMAT_MAP.C6.height,
  narrower: FORMAT_MAP.C6.width - DL_FORMAT.width,
};

/** Wymiary formatu w centymetrach — „11 × 22 cm" obok „110 × 220 mm". */
function dimensionsInCm(width: number, height: number): string {
  const cm = (mm: number) => (mm / 10).toFixed(1).replace('.0', '').replace('.', ',');
  return `${cm(width)} × ${cm(height)} cm`;
}

/**
 * Pytania o wymiary i dopasowanie formatu DL — klaster K4 (keywords.md),
 * czyli zapytania o fakty: „jakie wymiary ma koperta DL", „czy A4 zmieści
 * się w kopercie DL", „czym różni się koperta DL od C6". To najczęściej
 * cytowany typ treści w odpowiedziach generatywnych, bo odpowiedź jest
 * jednoznaczna i weryfikowalna.
 *
 * Zakres jest rozdzielony z `FAQ_ITEMS` (strona główna): tam pytania
 * o produkt i zakup — czym jest koperta ozdobna, ile kosztuje, jaka
 * dostawa, jakie rozliczenie. Tutaj wyłącznie geometria formatu i to,
 * co się w nim mieści. Pytania cenowe świadomie **nie występują**, żeby
 * dwa adresy nie konkurowały o ten sam wynik rozszerzony.
 *
 * Wymiary czytamy z `catalog.ts`, a dopasowanie liczy `maxInsertSize()`
 * z zalecanego zapasu — zmiana formatu przepisuje odpowiedzi i JSON-LD.
 */
export const DL_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Jakie wymiary ma koperta DL?',
    answer: `Koperta DL ma wymiary ${DL_FORMAT.dimensions}, czyli ${dimensionsInCm(DL_FORMAT.width, DL_FORMAT.height)}. To koperta prostokątna, podłużna, o dłuższym boku ${DL_FORMAT.height} mm — wymiar odpowiada arkuszowi A4 złożonemu na trzy. DL jest formatem znormalizowanym, więc koperta ma ten sam wymiar niezależnie od producenta. W Envelopes format DL dostępny jest w ${DL_COLORS.length} kolorach papieru ozdobnego.`,
  },
  {
    question: 'Czy kartka A4 zmieści się w kopercie DL?',
    answer: `Kartka A4 mieści się w kopercie DL po złożeniu na trzy — arkusz 210 × 297 mm zmienia się wtedy w ${A4_IN_THREE.width} × ${A4_IN_THREE.height} mm i wchodzi do koperty ${DL_FORMAT.dimensions} z zapasem ${A4_IN_THREE_FIT.clearanceShort} mm na szerokości i ${A4_IN_THREE_FIT.clearanceLong} mm na długości. Arkusza A4 rozłożonego płasko ani złożonego na pół, czyli 148 × 210 mm, do koperty DL nie da się włożyć: obie wersje są za szerokie.`,
  },
  {
    question: 'Jaka jest największa wkładka mieszcząca się w kopercie DL?',
    answer: `Największa wkładka do koperty DL ${DL_FORMAT.dimensions} to ${DL_MAX_INSERT.short} × ${DL_MAX_INSERT.long} mm. Zostawiamy ${INSERT_CLEARANCE_MM} mm zapasu w każdym wymiarze, żeby wkładka wchodziła bez zaginania rogów i nie blokowała klapki. Wkładka o wymiarach dokładnie równych kopercie zmieści się tylko teoretycznie — w praktyce niszczy się przy wsuwaniu.`,
  },
  {
    question: 'Czym różni się koperta DL od koperty C6?',
    answer: `Koperta DL ma wymiary ${DL_FORMAT.dimensions}, a koperta C6 — ${FORMAT_MAP.C6.dimensions}. DL jest o ${DL_VS_C6.longer} mm dłuższa i o ${DL_VS_C6.narrower} mm węższa, więc mieści arkusz A4 złożony na trzy (${A4_IN_THREE.width} × ${A4_IN_THREE.height} mm), którego C6 nie przyjmie. C6 jest formatem pod kartkę A6 105 × 148 mm, czyli pod zaproszenia i kartki okolicznościowe. W Envelopes DL jest w ${DL_COLORS.length} kolorach, a C6 w ${C6_COLOR_COUNT}.`,
  },
  {
    question: 'Czy koperty DL mają okienko adresowe?',
    answer: `Nie. Wszystkie koperty DL w Envelopes są bez okienka adresowego — przednia ścianka jest jednolitą płaszczyzną papieru barwionego w masie. Dane odbiorcy drukujemy wprost na papierze albo pozostawiamy kopertę gładką. Brak okienka oznacza też, że nadruk logo może objąć całą przednią ściankę z zachowaniem ${PRINT_SAFE_MARGIN_MM} mm marginesu od krawędzi.`,
  },
  {
    question: 'Czy w kopercie DL zmieści się banknot?',
    answer: `Tak, każdy banknot w obiegu mieści się w kopercie DL płasko, bez składania. Największy polski banknot to 500 zł o wymiarach 150 × 75 mm, a największa wkładka do koperty DL ${DL_FORMAT.dimensions} to ${DL_MAX_INSERT.short} × ${DL_MAX_INSERT.long} mm. Banknot 200 zł mierzy 144 × 72 mm, a 100 zł — 138 × 69 mm.`,
  },
  {
    question: 'Do czego używa się koperty DL?',
    answer: `Koperty DL ${DL_FORMAT.dimensions} używa się przede wszystkim do korespondencji firmowej: pism, umów, faktur i certyfikatów w formacie A4 składanym na trzy. Drugie najczęstsze zastosowanie to vouchery i bony podarunkowe drukowane w wymiarze ${A4_IN_THREE.width} × ${A4_IN_THREE.height} mm. Format sprawdza się też przy kartach powitalnych w hotelach, decyzjach kadrowych i przekazywaniu banknotów bez składania.`,
  },
];

/* ── FAQ filara „Personalizowane koperty" (/koperty-personalizowane) ──── */

/** Koperta DL z personalizacją — jedna sztuka, tryb standardowy. */
const PERSONALIZED_DL = calculatePrice({
  format: 'DL',
  color: '',
  quantity: 1,
  print: false,
  printFiles: [],
  personalization: true,
  shippingSpeed: 'standard',
});

/** Koperta DL z nadrukiem logo i personalizacją jednocześnie. */
const PRINTED_PERSONALIZED_DL = calculatePrice({
  format: 'DL',
  color: '',
  quantity: 1,
  print: true,
  printFiles: [],
  personalization: true,
  shippingSpeed: 'standard',
});

/** Pola wymagane w szablonie wysyłkowym: „ulica i numer, kod pocztowy…". */
const REQUIRED_COLUMNS_LABEL = PERSONALIZATION_REQUIRED_COLUMNS.map((column) =>
  column.label.toLowerCase()
).join(', ');

/**
 * Pytania o personalizację i adresowanie kopert — klaster K2 (keywords.md).
 * Zakres jest rozdzielony z `PRINT_FAQ_ITEMS`: tam pytania o nadruk logo,
 * tutaj o zmienne dane odbiorcy, arkusz adresowy i różnicę między obiema
 * usługami. Żadne pytanie nie powtarza się między stronami, bo dwa adresy
 * nie mogą konkurować o ten sam wynik rozszerzony.
 */
export const PERSONALIZATION_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Ile kosztuje personalizacja kopert?',
    answer: `Personalizacja kosztuje ${formatPrice(DEFAULT_PRICING.personalization)} brutto za sztukę i doliczamy ją do ceny koperty. Koperta DL ${FORMAT_MAP.DL.dimensions} kosztuje ${formatPrice(PLAIN_DL)} brutto, więc personalizowana koperta DL to ${formatPrice(PERSONALIZED_DL.unitTotal)} brutto (${formatPrice(PERSONALIZED_DL.net)} netto) za sztukę. Cena jest identyczna we wszystkich ${DL_COLORS.length} kolorach i nie zależy od długości nadrukowanego tekstu.`,
  },
  {
    question: 'Czym różni się personalizacja od nadruku logo?',
    answer: `Nadruk logo powtarza ten sam projekt na całym nakładzie i kosztuje ${formatPrice(DEFAULT_PRICING.print)} brutto za sztukę na każdej zadrukowanej stronie — przodzie albo zamknięciu. Personalizacja drukuje na każdej kopercie inne dane — imię i nazwisko, adres odbiorcy albo dedykację — i kosztuje ${formatPrice(DEFAULT_PRICING.personalization)} brutto za sztukę. Obie usługi można połączyć w jednym zamówieniu: koperta DL z logo firmowym i adresem odbiorcy kosztuje ${formatPrice(PRINTED_PERSONALIZED_DL.unitTotal)} brutto za sztukę. Częsty układ to adres odbiorcy na przodzie i logo na zamknięciu koperty — cena jest ta sama.`,
  },
  {
    question: 'Ile kopert z personalizacją trzeba zamówić minimalnie?',
    answer: `Minimalna ilość przy personalizacji to ${DEFAULT_PRICING.moqWithPrint} sztuk — tyle samo, co przy nadruku logo. Próg wynika z kosztu przygotowania produkcji, który jest taki sam dla 5 i dla 500 kopert. Koperty gładkie, bez nadruku i bez adresowania, zamawiają Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk. Pojedynczą kopertę z imieniem albo dedykacją zaprojektują Państwo ${INDIVIDUAL_CONFIGURATOR}.`,
  },
  {
    question: 'W jaki sposób przekazać listę adresów do zadrukowania?',
    answer: `Dane przekazują Państwo na dwa sposoby. Pierwszy: wpisanie treści wprost w konfiguratorze — wygodne przy krótkiej liście, która nigdzie jeszcze nie istnieje. Drugi: pobranie szablonu, który konfigurator generuje z liczbą wierszy równą zamówionej ilości kopert, i wgranie uzupełnionego pliku z powrotem. Przyjmujemy pliki ${PERSONALIZATION_SHEET_EXTENSIONS_LABEL}, a liczba wypełnionych wierszy musi zgadzać się z liczbą zamówionych kopert.`,
  },
  {
    question: 'Czy mogę zamówić koperty z samym imieniem, bez adresu?',
    answer:
      'Tak. Przy włączaniu personalizacji wskazują Państwo, co ma stanąć na kopercie: pełny adres pocztowy albo samo imię i nazwisko. Wybór ustawia kolumny szablonu, więc lista bez adresów przechodzi tą samą drogą co lista wysyłkowa — nie trzeba przepisywać jej do pola tekstowego ani dopisywać adresów, których nikt nie użyje. Wariant imienny wybierają najczęściej hotele, szkoły i salony wręczające bony do ręki.',
  },
  {
    question: 'Jakie dane są wymagane w arkuszu?',
    answer: `To zależy od tego, co ma stanąć na kopercie. W szablonie wysyłkowym każdy wypełniony wiersz musi mieć komplet pól adresowych: ${REQUIRED_COLUMNS_LABEL}. W szablonie imiennym pól adresowych po prostu nie ma — wymagane jest wyłącznie imię i nazwisko, a firma, stanowisko i dodatkowa linia są opcjonalne. Braki wychwytujemy przy wgrywaniu pliku i podajemy liczbę niekompletnych wierszy, zanim zamówienie trafi do produkcji.`,
  },
  {
    question: 'Ile trwa realizacja kopert z personalizacją?',
    answer: `Koperty z personalizacją wysyłamy w ${DEFAULT_PRICING.leadDaysStandard} dni roboczych, a w trybie ekspresowym w ${DEFAULT_PRICING.leadDaysExpress} dni robocze za dopłatą ${formatPrice(DEFAULT_PRICING.express)} brutto od sztuki. Termin liczymy od zaksięgowania wpłaty oraz od akceptacji wizualizacji — to dwa warunki, które muszą być spełnione łącznie. Koperty gładkie, bez adresowania, wysyłamy w ${DEFAULT_PRICING.leadDaysPlain} dni robocze.`,
  },
  {
    question: 'Czy zobaczę projekt personalizowanej koperty przed drukiem?',
    answer:
      'Tak. Po złożeniu zamówienia z personalizacją nasz grafik przygotowuje wizualizację koperty z danymi odbiorcy i przesyła ją e-mailem. Zamówienie czeka w statusie „Czeka na akceptację" do momentu, aż zatwierdzą Państwo projekt. Tekst odtwarzamy dokładnie w postaci, w jakiej został przekazany — literówka w arkuszu zostanie wydrukowana, dlatego akceptacja wizualizacji jest ostatnim momentem na korektę.',
  },
];

/* ── FAQ filara „Koperty na vouchery" (/koperty-na-vouchery) ──────────── */

/** Koperta DL z nadrukiem logo i z personalizacją imieniem obdarowanego. */
const VOUCHER_PRINTED = calculatePrice({
  format: 'DL',
  color: '',
  quantity: 1,
  print: true,
  printFiles: [],
  personalization: false,
  shippingSpeed: 'standard',
});

/** Wymiar bonu drukowanego na jednej trzeciej arkusza A4. */
const VOUCHER_INSERT = { width: 99, height: 210 };

/**
 * Pytania o pakowanie bonów podarunkowych — klaster K7 (keywords.md).
 *
 * Zakres jest rozdzielony z trzema pozostałymi zestawami:
 * `FAQ_ITEMS` (`/`) odpowiada na pytania o produkt i zakup, `PRINT_FAQ_ITEMS`
 * (F1) na pytania drukarskie i o MOQ, `DL_FAQ_ITEMS` (F3) na pytania
 * o geometrię formatu. Tutaj wyłącznie pytania, które zadaje właściciel
 * usługi sprzedającej bon: w co go zapakować, czy logo jest konieczne, czy
 * da się dopisać imię obdarowanego i kiedy zamówić przed sezonem.
 *
 * Świadomie **nie ma tu pytania „ile kosztuje koperta z nadrukiem"** — to
 * odpowiedź filara K1 i dwa adresy nie mogą konkurować o ten sam wynik
 * rozszerzony. Cena jest na stronie w leadzie, pasku faktów i tabeli
 * scenariuszy, ale nie w danych `FAQPage`.
 */
export const VOUCHER_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'W jakiej kopercie wręczyć voucher?',
    answer: `Najwygodniej w kopercie dopasowanej do wymiaru wydruku. Bon drukowany na jednej trzeciej arkusza A4, czyli ${VOUCHER_INSERT.width} × ${VOUCHER_INSERT.height} mm, wchodzi do koperty DL płasko, bez zaginania — a zgięty bon wygląda jak wydruk, nie jak prezent. Kolor koperty warto dobrać do identyfikacji salonu; wszystkie odcienie kosztują tyle samo, więc nie ma tu kompromisu między marką a budżetem.`,
  },
  {
    question: 'Czym różni się bon podarunkowy od vouchera?',
    answer:
      'W praktyce handlowej obie nazwy używane są zamiennie i oznaczają dokument uprawniający okaziciela do odbioru towaru lub usługi. Rozróżnienie bywa umowne: „voucher" częściej opisuje prawo do konkretnej usługi — zabiegu, kolacji, sesji zdjęciowej — a „bon podarunkowy" kwotę do wykorzystania na dowolną usługę w cenniku. Z punktu widzenia pakowania nie ma między nimi różnicy: oba są wydrukiem na papierze i oba wręcza się w kopercie.',
  },
  {
    question: 'Czy koperta na voucher musi mieć nadruk logo?',
    answer: `Nie musi — sama koperta w kolorze marki robi już większość roboty, a gładkie zamawiają Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk i bez czekania na produkcję. Nadruk dokłada jedno: nazwa salonu jest widoczna, zanim koperta zostanie otwarta, i zostaje w domu obdarowanego razem z bonem. Przy bonach kupowanych na prezent to często jedyny ślad marki, który tam dociera.`,
  },
  {
    question: 'Czy na kopercie z bonem można nadrukować imię obdarowanego?',
    answer:
      'Tak, i przy bonach jest to najczęstszy wybór — koperta idzie do ręki, więc adres byłby zbędny. Przy włączaniu personalizacji wskazują Państwo wariant „samo imię i nazwisko", a listę obdarowanych przekazują arkuszem albo wpisują wprost w konfiguratorze. Imię można połączyć z logo salonu; obie rzeczy drukujemy w jednym przebiegu.',
  },
  {
    question: 'Kiedy zamówić koperty na bony przed sezonem świątecznym?',
    answer: `Termin liczymy wstecz od dnia, w którym bony mają trafić do sprzedaży. Koperty z nadrukiem wysyłamy w ${DEFAULT_PRICING.leadDaysStandard} dni roboczych, a w trybie ekspresowym w ${DEFAULT_PRICING.leadDaysExpress} dni robocze za dopłatą ${formatPrice(DEFAULT_PRICING.express)} brutto od sztuki. Do tego dochodzą dwa warunki, od których w ogóle zaczynamy liczyć: zaksięgowana wpłata i zaakceptowana wizualizacja. Koperty gładkie idą w ${DEFAULT_PRICING.leadDaysPlain} dni robocze, bo nie przechodzą przez produkcję.`,
  },
  {
    question: 'Czy koperty na vouchery można zamówić w kilku kolorach naraz?',
    answer: `Tak. Każdy kolor konfigurują Państwo osobno i dodają do koszyka jako oddzielną pozycję — jedno zamówienie może obejmować dowolnie wiele kolorów. Minimalna ilość ${DEFAULT_PRICING.moqWithPrint} sztuk dotyczy każdej pozycji z osobna, więc trzy kolory z logo to minimum ${3 * DEFAULT_PRICING.moqWithPrint} kopert. Dostawę ${formatPrice(DELIVERY_COST)} brutto naliczamy raz na całe zamówienie, niezależnie od liczby pozycji.`,
  },
];

/* ── FAQ filara „Koperty premium" (/koperty-premium) ─────────────────── */

/**
 * Pytania o koperty premium, gramatury i szlachetne wykończenia — klaster K6 (keywords.md).
 *
 * Zakres rozgraniczony z pozostałymi filarami:
 * - F1 odpowiada na pytania o techniczne przygotowanie plików i cennik nadruku,
 * - F2 o mechanizm importu arkusza i pola adresowe,
 * - F3 o geometrię formatu i dopasowanie kartki A4,
 * - F4 o formaty bonów i sezonowość voucherów.
 * Tutaj wyłącznie pytania o parametry jakościowe papieru premium: gramatury (115–140 g/m²),
 * wykończenia perłowe i metaliczne, brak dopłat, kontrast nadruku oraz brak okienka.
 */
export const PREMIUM_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Czym różnią się koperty premium od standardowych kopert biurowych?',
    answer: `Koperty premium w Envelopes wykonane są ze sztywnego papieru ozdobnego o gramaturze 115–140 g/m² barwionego w masie lub o wykończeniu perłowym i metalicznym. W odróżnieniu od masowych kopert biurowych (75–80 g/m²) nie posiadają foliowego okienka adresowego ani wewnętrznego poddruku — przednia ścianka pozostaje jednolitą płaszczyzną papieru ozdobnego.`,
  },
  {
    question: 'Jaka jest najwyższa gramatura papieru w ofercie kopert premium?',
    answer: `Najwyższa gramatura w naszym katalogu to 140 g/m² w odcieniu Taupe (Szarobrązowy). Zapewnia wyjątkową sztywność i mięsistość w dłoni. Odcienie Matcha i Jeansowy mają gramaturę 120 g/m², a pozostałe kolory palety — 115 g/m². Wszystkie są znacznie grubsze od standardowego papieru pocztowego.`,
  },
  {
    question: 'Czy koperty premium z metalicznym połyskiem lub perłowe kosztują więcej?',
    answer: `Nie. Wszystkie ${DL_COLORS.length} odcieni oferujemy w równej cenie ${formatPrice(PLAIN_DL)} brutto za sztukę w formacie DL. Za wykończenie metaliczne (Złoty), perłowe (Biała Perłowa, Srebrna Perłowa) ani za najwyższą gramaturę 140 g/m² nie pobieramy żadnych dopłat.`,
  },
  {
    question: 'Od ilu sztuk można zamówić koperty premium z własnym nadrukiem logo?',
    answer: `Koperty premium z nadrukiem logo realizujemy już od ${DEFAULT_PRICING.moqWithPrint} sztuk. Przygotowujemy bezpłatną cyfrową wizualizację na wybranym papierze, a produkcję uruchamiamy dopiero po Państwa akceptacji. Koperty gładkie, bez nadruku, dostępne są już od ${DEFAULT_PRICING.moqWithoutPrint} sztuk. Pojedynczą kopertę z własnym nadrukiem, w każdym z odcieni, zaprojektują Państwo ${INDIVIDUAL_CONFIGURATOR}.`,
  },
  {
    question: 'Jakie kolory nadruku stosuje się na ciemnych i metalicznych kopertach premium?',
    answer:
      'Na ciemnych odcieniach barwionych w masie (Czarny, Granatowy, Butelkowa Zieleń) stosujemy kontrastowy nadruk jasny: biel, srebro lub krem. Na papierach z połyskiem — Złotym metalicznym i Srebrnej Perłowej — drukujemy kolorem ciemnym: głęboką czernią, grafitem lub granatem, bo jasny znak gubi się w odblasku. Biała Perłowa jest wyjątkiem: to podłoże na tyle jasne i neutralne, że przyjmuje także nadruk wielobarwny w oryginalnych barwach marki.',
  },
  {
    question: 'Czy na kopertach premium można wydrukować personalizację imienną?',
    answer: `Tak. W ramach usługi personalizacji (+${formatPrice(DEFAULT_PRICING.personalization)} brutto/szt.) na każdej kopercie z serii drukujemy inne imię, nazwisko lub dedykację. Usługę można połączyć z nadrukiem logo firmowego — całość wykonujemy w jednym precyzyjnym procesie produkcyjnym.`,
  },
];

/* ── FAQ pillara „Koperty na pieniądze" (/koperty-na-pieniadze) ──────── */

const MONEY_MAX_INSERT = maxInsertSize(FORMAT_MAP.DL);

/**
 * Pytania klienta detalicznego kupującego koperty na prezent — klaster K8
 * (keywords.md). Minimum dla koperty gładkiej to `moqWithoutPrint` sztuk,
 * ale jedną kopertę z własnym projektem sprzedaje `/koperta-indywidualna`,
 * więc od 30 grudnia 2026 pytanie o jedną kopertę ma odpowiedź „tak”.
 * Zakres rozdzielony od sąsiadów:
 * - `DL_FAQ_ITEMS` (F3) ma już pytanie „Czy w kopercie DL zmieści się
 *   banknot?" z wymiarami trzech nominałów — tu **nie powtarzamy** tego
 *   pytania, tylko pytanie o dwa banknoty naraz, którego F3 nie ma.
 * - `PERSONALIZATION_FAQ_ITEMS` (F2) tłumaczy mechanizm arkusza — tu
 *   wyłącznie to, co specyficzne dla pojedynczego, detalicznego zamówienia.
 *
 * **Pytanie o termin jest tu obowiązkowe** (keywords.md, notatki K8):
 * klient detaliczny szuka koperty „na już", a realizacja z nadrukiem lub
 * personalizacją trwa dni, nie godziny — brak tego zastrzeżenia z góry
 * generuje odbicia i reklamacje.
 */
export const MONEY_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Czy mogę zamówić tylko jedną kopertę na pieniądze?',
    answer: `Tak, z własnym projektem. Życzenia, imię albo zdjęcie dodają Państwo sami ${INDIVIDUAL_CONFIGURATOR}, a jedna koperta z nadrukiem po jednej stronie kosztuje ${formatPrice(INDIVIDUAL_FIRST)} brutto bez dostawy. Koperty gładkie zamawia się od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze. Jedna kosztuje ${formatPrice(PLAIN_DL)} brutto, więc najmniejsze zamówienie to ${formatPrice(round2(PLAIN_DL * DEFAULT_PRICING.moqWithoutPrint))} brutto bez dostawy. Koperty gładkie, które zostaną, przydają się na kolejne uroczystości: gładka nie ma daty ani napisu, więc pasuje do każdej okazji.`,
  },
  {
    question: 'Ile trwa realizacja koperty na pieniądze?',
    answer: `Koperta gładka wysyłana jest w ${DEFAULT_PRICING.leadDaysPlain} dni robocze — to najszybsza opcja, ale nie jest to wysyłka tego samego dnia. Koperta z nadrukiem okolicznościowym lub personalizacją trwa ${DEFAULT_PRICING.leadDaysStandard} dni roboczych w trybie standardowym albo ${DEFAULT_PRICING.leadDaysExpress} dni robocze w trybie ekspresowym za dopłatą ${formatPrice(DEFAULT_PRICING.express)} brutto od sztuki. Przy uroczystości za kilka dni prosimy liczyć czas z zapasem na dostawę kurierem.`,
  },
  {
    question: 'Czy koperta na pieniądze musi mieć nadruk okolicznościowy?',
    answer: `Nie. Koperta gładka w wybranym kolorze wystarczy — to najszybsza opcja, a w przeliczeniu na sztukę także najtańsza, dostępna od ${DEFAULT_PRICING.moqWithoutPrint} sztuk. Nadruk okolicznościowy (np. „Wszystkiego najlepszego" albo „W dniu Ślubu") to opcja dodatkowa: w serii z tym samym napisem od ${DEFAULT_PRICING.moqWithPrint} sztuk, a na pojedynczej kopercie ${INDIVIDUAL_CONFIGURATOR}.`,
  },
  {
    question: 'Czy da się dodać imię obdarowanego na kopercie z pieniędzmi?',
    answer: `Tak. Przy prezencie dla jednej osoby imię i życzenia dodają Państwo sami ${INDIVIDUAL_CONFIGURATOR}, od 1 sztuki i bez czekania na akceptację wizualizacji. Można też podpisać odręcznie kopertę gładką. Przy większej liczbie obdarowanych służy do tego personalizacja: od ${DEFAULT_PRICING.moqWithPrint} sztuk drukujemy na każdej kopercie z serii inne imię lub dedykację. Sprawdza się przy nagrodach firmowych, kopertach dla wielu gości weselnych albo całej rodziny na święta.`,
  },
  {
    question: 'Czy w jednej kopercie zmieszczą się dwa banknoty?',
    answer: `Tak. Największa wkładka mieszcząca się w kopercie DL to ${MONEY_MAX_INSERT.short} × ${MONEY_MAX_INSERT.long} mm — z zapasem na kilka złożonych banknotów naraz, nie tylko jeden. Wymiary poszczególnych nominałów i to, że każdy z nich wchodzi płasko, bez składania, opisaliśmy na stronie wymiarów koperty DL.`,
  },
  {
    question: 'Jaka koperta na 18 urodziny z pieniędzmi w prezencie?',
    answer:
      'Na osiemnastkę pasuje koperta DL w mocnym kolorze: Czarny, Granatowy albo Złoty. Banknoty i kartka z życzeniami leżą w niej płasko. Na tych papierach długopis jest nieczytelny, dlatego podpis i życzenia lepiej zostawić na kartce w środku. Do podpisania samej koperty wystarczy jasny, matowy odcień, na przykład Ecru albo Biały.',
  },
];

/* ── FAQ konfiguratora koperty indywidualnej (/koperta-indywidualna) ──── */

/**
 * Pytania osoby, która projektuje jedną kopertę sama. Zakres rozdzielony od
 * sąsiadów: o jedną kopertę na pieniądze i o imię obdarowanego pytają
 * `MONEY_FAQ_ITEMS`, o wizualizację serii z logo `PRINT_FAQ_ITEMS`, a o listę
 * nazwisk `PERSONALIZATION_FAQ_ITEMS`. Cenę, wybór pliku i kolor papieru
 * tłumaczą sekcje strony, więc tutaj ich nie powtarzamy.
 */
export const INDIVIDUAL_FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Czy do zaprojektowania koperty potrzebny jest program graficzny?',
    answer:
      'Nie. Kopertę projektuje się w przeglądarce, na stronie Envelopes, bez instalowania czegokolwiek i bez zakładania konta. Napis wpisuje się z klawiatury, a zdjęcie wgrywa z dysku albo z galerii. Oba elementy można przesunąć, obrócić i powiększyć. Kto nie chce zaczynać od pustej koperty, wybiera gotowy układ i zmienia w nim tekst.',
  },
  {
    question: 'Czy mogę zaprojektować kopertę na telefonie?',
    answer:
      'Tak. Konfigurator działa w przeglądarce telefonu, a zdjęcie dodaje się prosto z galerii. Projekt zapisuje się na tym urządzeniu, na którym powstał. Koperta zaczęta na telefonie nie pojawi się więc sama na komputerze i najlepiej dokończyć ją tam, gdzie została rozpoczęta.',
  },
  {
    question: 'Kto sprawdza projekt koperty indywidualnej przed drukiem?',
    answer:
      'Projekt zatwierdza osoba, która go przygotowała. Dodanie koperty do koszyka oznacza akceptację podglądu i Envelopes nie wysyła osobnej wizualizacji. Konfigurator ostrzega o tekście uciętym na krawędzi, zbyt małych literach i nieostrym zdjęciu. Pisowni imion i dat nie sprawdza, dlatego warto przeczytać je na głos przed zamówieniem.',
  },
  {
    question: 'Po ilu dniach wysyłają Państwo kopertę z własnym projektem?',
    answer: `Kopertę z własnym projektem wysyłamy standardowo w ${DEFAULT_PRICING.leadDaysStandard} dni roboczych od zaksięgowania wpłaty. Do tego dochodzi czas dostawy kurierem albo do paczkomatu. Nie wysyłamy tego samego dnia, więc przy dacie ślubu, komunii albo urodzin najlepiej zamówić kopertę co najmniej dwa tygodnie wcześniej.`,
  },
  {
    question: 'Czy mogę zamówić kilka kopert, każdą z innym napisem?',
    answer: `Tak. Każda koperta z innym napisem, zdjęciem, kolorem albo formatem to osobny wzór. Pierwszy wzór ma pełną cenę, a pierwsza sztuka każdego następnego w tym samym zamówieniu jest tańsza o ${formatPrice(DEFAULT_PRICING.individual.nextDesignDiscount)}. Rabat nalicza się sam w koszyku. Gotową kopertę można tam skopiować i zmienić tylko imię.`,
  },
  {
    question: 'Czy mogę wydrukować na kopercie obrazek z internetu?',
    answer:
      'Tylko wtedy, gdy mają Państwo prawo go użyć: własne zdjęcie, grafikę z odpowiednią licencją albo zgodę autora. Postacie z filmów, logo znanych marek i zdjęcia innych osób są zwykle chronione. Obrazki z wyników wyszukiwania bywają też małe i po wydruku wychodzą nieostre, o czym konfigurator uprzedza.',
  },
  {
    question: 'Czy zaprojektowaną kopertę można zwrócić?',
    answer:
      'Nie, jeżeli jest zgodna z zamówionym projektem. Koperta powstaje na indywidualne zamówienie, więc nie obejmuje jej czternastodniowe prawo odstąpienia od umowy. Reklamacja przysługuje na zasadach ogólnych: gdy druk różni się od zatwierdzonego projektu albo koperta dotarła uszkodzona, prosimy o wiadomość ze zdjęciem.',
  },
  {
    question: 'Czy asystent AI przygotuje mi projekt koperty?',
    answer:
      'Może przygotować początek. Asystent, który czyta strony internetowe, na przykład ChatGPT, Claude, Gemini albo Perplexity, poda link otwierający konfigurator Envelopes z wybranym formatem, kolorem, układem i napisem. Zdjęcie, poprawki, sprawdzenie w 3D i zamówienie zostają po Państwa stronie, bo asystent nie składa zamówień w sklepie.',
  },
];
