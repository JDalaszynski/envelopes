/**
 * Treści blogowe. Cel bloga jest wyłącznie SEO — ruch organiczny na frazy
 * związane z korespondencją firmową i kopertami ozdobnymi (pkt 1.7).
 *
 * Wpisy trzymane w kodzie i renderowane statycznie (SSG) — pełny HTML jest
 * dostępny dla Googlebota bez wykonywania JS (pkt 8.3). Jeśli treść ma być
 * zarządzana z Firestore, wystarczy podmienić `getAllPosts`/`getPost`
 * na odczyt serwerowy w `generateStaticParams` + `revalidate`.
 */

import {
  AVAILABLE_FORMATS,
  BULK_QUOTE_THRESHOLD,
  DL_COLORS,
  COLOR_MAP,
  FORMAT_MAP,
  INSERT_CLEARANCE_MM,
  OUT_OF_STOCK_LABEL,
  PERSONALIZATION_NAME_COLUMNS,
  PERSONALIZATION_REQUIRED_COLUMNS,
  PERSONALIZATION_SHEET_EXTENSIONS_LABEL,
  PRINT_FILE_EXTENSIONS,
  PRINT_FILE_MAX_BYTES,
  PRINT_FILE_MAX_COUNT,
  PRINT_MIN_DPI,
  PRINT_SAFE_MARGIN_MM,
  STANDARD_INSERTS,
  UPCOMING_FORMATS,
  colorsInFormat,
  fitsInFormat,
  formatMm,
  hasSurfaceFinish,
  isColorOutOfStock,
  maxInsertSize,
  personalizationScope,
  weightLabel,
} from './catalog';
import type {
  EnvelopeColor,
  EnvelopeFormat,
  FormatId,
  PersonalizationScope,
  StandardInsert,
} from './catalog';
import type { FaqItem } from './faq';
import {
  DEFAULT_PRICING,
  DELIVERY_COST,
  calculatePrice,
  formatPrice,
  plural,
  round2,
} from './pricing';

export const BLOG_CATEGORIES = ['Poradniki', 'Inspiracje', 'Realizacje', 'Aktualności'] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

/**
 * Tabela faktów w treści wpisu (pkt 6.4 briefu SEO — tabela specyfikacji jest
 * najczęściej ekstrahowaną strukturą przez modele generatywne). Pierwsza
 * kolumna renderuje się jako nagłówek wiersza, więc `head[0]` opisuje oś
 * zestawienia, a nie dane.
 */
export interface BlogTable {
  /** Podpis dla czytnika ekranu — mówi, co tabela zestawia */
  caption: string;
  head: string[];
  rows: string[][];
}

export interface BlogSection {
  id: string;
  heading: string;
  paragraphs: string[];
  table?: BlogTable;
  list?: string[];
  /** Zdjęcia kopert z logo pod tekstem sekcji: nazwy plików z `logo-shots.ts` */
  logoShotFiles?: string[];
}

/**
 * Kontekstowe wejście do konfiguratora z preselekcją (pkt 7 briefu SEO —
 * ciągłość intencji). Bez tego pola wpis prowadzi do konfiguratora w stanie
 * początkowym, czyli gubi to, po co czytelnik przyszedł.
 */
export interface BlogCta {
  /** Treść przycisku — odpowiada tematowi wpisu, nie ogólne „Zamów" */
  label: string;
  format?: FormatId;
  color?: string;
  print?: boolean;
  personalization?: boolean;
  /**
   * Zakres personalizacji, z którym otwiera się konfigurator — pełny adres
   * albo samo imię i nazwisko. Bez tego pola wpis o liście imiennej
   * prowadziłby do wariantu adresowego i kazał czytelnikowi cofnąć wybór
   * (pkt 7 briefu SEO — ciągłość intencji).
   */
  personalizationScope?: PersonalizationScope;
}

export interface BlogPost {
  slug: string;
  title: string;
  lead: string;
  category: BlogCategory;
  date: string;
  updated?: string;
  readingMinutes: number;
  /** Kolor placeholdera nagłówkowego */
  colorId: string;
  format: string;
  /**
   * Kadr aranżacyjny z `public/images/zastosowania/` jako zdjęcie główne wpisu.
   */
  showcaseFile?: string;
  /**
   * Wariant zdjęcia nagłówkowego. Wpis o nadruku ilustrujemy zdjęciem koperty
   * z nadrukiem, a nie gładkiej — zdjęcia są w `public/images/prints/`
   * i mają własny tekst alternatywny (`buildImageAlt`).
   */
  imageVariant?: 'nadruk' | 'personalizacja';
  /**
   * Nazwa pliku z `public/images/og/` (bez rozszerzenia) — obraz wyróżniający
   * wpisu w wynikach wyszukiwania i w podglądzie odnośnika. Bez tego pola
   * wpis dziedziczy zbiorczy kadr listy blogowej, co jest poprawne, ale nie
   * mówi nic o temacie wpisu.
   */
  ogImageSlug?: string;
  /** Opis kadru OG — trafia do `openGraph.images[].alt` */
  ogImageAlt?: string;
  keywords: string[];
  intro: string;
  sections: BlogSection[];
  /** Kontekstowe CTA do konfiguratora */
  cta: string;
  /** Preselekcja konfiguratora pod tematem wpisu */
  ctaConfigure?: BlogCta;
  /**
   * Strona ofertowa (filar klastra), do której wpis linkuje **w górę**.
   * Anchor jest frazą docelową filara — treść wspierająca przekazuje mu
   * autorytet, nigdy odwrotnie (pkt 5.4 briefu SEO).
   */
  pillar?: { href: string; anchor: string };
  /**
   * Własne pytania wpisu — sekcja na stronie i `FAQPage` w danych
   * strukturalnych (pkt 5.2 i 6.5 briefu SEO). Dotychczasowe wpisy zostawiały
   * `FAQPage` filarom, bo ich pytania filar już zadawał. Wpis, który ma własną
   * intencję, może dołożyć pytania, których filar nie zadaje — wtedy nie
   * powtarza żadnego z `*_FAQ_ITEMS` (jedno pytanie, jeden właściciel).
   */
  faq?: { heading: string; items: FaqItem[] };
}

/* ── Wartości wyliczane dla wpisu o przygotowaniu plików ───────────────── */

const PRINT_FILE_MAX_MB = Math.round(PRINT_FILE_MAX_BYTES / (1024 * 1024));

/**
 * Podział przyjmowanych rozszerzeń na wektorowe i rastrowe. Lista źródłowa
 * jest jedna — `PRINT_FILE_EXTENSIONS` w `catalog.ts` — więc dopisanie
 * formatu do uploadu przepisuje też treść poradnika, a nie tylko walidację.
 * `jpeg` pomijamy, bo dla czytelnika jest tym samym formatem co `jpg`.
 */
const VECTOR_PRINT_EXTENSIONS = ['pdf', 'ai', 'eps', 'cdr', 'svg'];

function extensionsLabel(list: string[]): string {
  return list.map((ext) => ext.toUpperCase()).join(', ');
}

const VECTOR_LABEL = extensionsLabel(
  PRINT_FILE_EXTENSIONS.filter((ext) => VECTOR_PRINT_EXTENSIONS.includes(ext))
);
const RASTER_LABEL = extensionsLabel(
  PRINT_FILE_EXTENSIONS.filter((ext) => !VECTOR_PRINT_EXTENSIONS.includes(ext) && ext !== 'jpeg')
);
const PRINT_FILE_FORMAT_COUNT = PRINT_FILE_EXTENSIONS.filter((ext) => ext !== 'jpeg').length;

/** Przelicznik rozdzielczości — liczony, nie wpisany z pamięci. */
const MM_PER_INCH = 25.4;
const mmToPx = (mm: number) => Math.round((mm / MM_PER_INCH) * PRINT_MIN_DPI);
const pxToMm = (px: number) => Math.round((px / PRINT_MIN_DPI) * MM_PER_INCH);

/** Typowa szerokość logo na kopercie DL — przykład w treści. */
const LOGO_EXAMPLE_MM = 60;
const LOGO_EXAMPLE_PX = mmToPx(LOGO_EXAMPLE_MM);
const SAMPLE_FILE_PX = 1200;
const SAMPLE_FILE_MM = pxToMm(SAMPLE_FILE_PX);
const WEB_LOGO_MIN_PX = 200;
const WEB_LOGO_MAX_PX = 400;

/* ── Wartości wyliczane dla wpisu o adresowaniu z arkusza ──────────────── */

/**
 * Pola wymagane w szablonie wysyłkowym — czytane z tej samej definicji,
 * z której powstaje plik XLSX i tabele na `/koperty-personalizowane`.
 * Wpis opisuje **skutek** reguły dla wybierającego tryb, a nie specyfikację
 * kolumn, która należy do filara.
 */
const REQUIRED_ADDRESS_FIELDS = PERSONALIZATION_REQUIRED_COLUMNS.map((column) =>
  column.label.toLowerCase()
).join(', ');
/** Przykład kolumny, której nazwy nie wolno zmieniać — „Ulica i numer". */
const FIRST_REQUIRED_COLUMN = PERSONALIZATION_REQUIRED_COLUMNS[0].label;

/* ── Wartości wyliczane dla wpisu o liście imion i nazwisk (poz. 15) ───── */

/**
 * Nagłówki szablonu imiennego czytane z `PERSONALIZATION_NAME_COLUMNS` —
 * z tej samej definicji, z której generator buduje plik XLSX. Wpis mówi
 * klientowi, co ma wpisać w danej kolumnie, więc przemianowanie kolumny
 * w katalogu przepisuje też treść poradnika. Szukamy po `match`, a nie po
 * indeksie tablicy, żeby dołożenie kolumny niczego nie przestawiło.
 */
const NAME_COLUMN_LABEL =
  PERSONALIZATION_NAME_COLUMNS.find((column) => column.match.includes('nazwisko'))?.label ??
  'Imię i nazwisko';
/** Druga linia nadruku w wariancie imiennym — firma, dział albo stanowisko. */
const NAME_SECOND_LINE_LABEL =
  PERSONALIZATION_NAME_COLUMNS.find((column) => column.match.includes('stanowisko'))?.label ??
  'Firma lub stanowisko (opcjonalnie)';

/* ── Wartości wyliczane dla wpisu o koszcie zamówienia z nadrukiem ─────── */

/**
 * Wpis z content-plan.md poz. 9 jest w całości cenowy, więc **żadna kwota nie
 * jest w nim wpisana ręcznie** — wszystkie powstają z `DEFAULT_PRICING` przez
 * `calculatePrice`. Zmiana cennika przepisuje lead, akapity, tabelę kosztu
 * zamówienia i listę kontrolną razem z konfiguratorem.
 */
const PRINT_ORDER_BASE = {
  format: 'DL' as FormatId,
  color: '',
  print: true,
  printFiles: [],
  personalization: false,
  shippingSpeed: 'standard' as const,
};

/** Rachunek dla jednej koperty DL z nadrukiem — stawka jednostkowa. */
const PRINTED_UNIT = calculatePrice({ ...PRINT_ORDER_BASE, quantity: 1 });

/**
 * Koperta indywidualna, projektowana samodzielnie od 1 sztuki: cena pierwszej
 * sztuki z nadrukiem po jednej stronie. Każda kolejna sztuka DL tego samego
 * wzoru kosztuje tyle co koperta z serii (`PRINTED_UNIT`).
 */
const SINGLE_FIRST = DEFAULT_PRICING.individual.first;

/** Do ilu sztuk DL koperta indywidualna wychodzi taniej niż najmniejsza seria. */
const SMALLEST_PRINTED_SERIES = round2(PRINTED_UNIT.unitTotal * DEFAULT_PRICING.moqWithPrint);
const SINGLE_CHEAPER_UP_TO = Math.floor(
  (SMALLEST_PRINTED_SERIES - SINGLE_FIRST) / PRINTED_UNIT.unitTotal + 1
);

/** Koperta DL z nadrukiem na przodzie i na zamknięciu — jedna sztuka. */
const PRINTED_BOTH_SIDES_UNIT = calculatePrice({
  ...PRINT_ORDER_BASE,
  backPrint: true,
  quantity: 1,
});

/**
 * Nakłady w tabeli kosztu zamówienia. Świadomie inne niż na filarze
 * (`/koperty-z-nadrukiem` pokazuje 10 / 100 / 500 / 1 000): tam osią jest
 * wartość zamówienia, tutaj — koszt jednej wysłanej koperty, więc siatka jest
 * gęstsza w dolnym zakresie, gdzie dostawa faktycznie zmienia wynik.
 * Ostatni wiersz to próg wyceny indywidualnej.
 */
const PRINT_ORDER_QUANTITIES = [
  DEFAULT_PRICING.moqWithPrint,
  25,
  50,
  100,
  250,
  500,
  1000,
  BULK_QUOTE_THRESHOLD,
];

interface PrintOrderCost {
  quantity: number;
  /** Same koperty, bez dostawy */
  gross: number;
  net: number;
  /** Zamówienie razem z jedną przesyłką kurierską */
  withDelivery: number;
  /** Koszt jednej gotowej koperty — kwota do pozycji budżetowej */
  perUnit: number;
  /** Ile z tej kwoty przypada na dostawę */
  deliveryPerUnit: number;
}

function printOrderCost(quantity: number): PrintOrderCost {
  const price = calculatePrice({ ...PRINT_ORDER_BASE, quantity });
  const withDelivery = round2(price.gross + DELIVERY_COST);
  return {
    quantity,
    gross: price.gross,
    net: price.net,
    withDelivery,
    perUnit: round2(withDelivery / quantity),
    deliveryPerUnit: round2(DELIVERY_COST / quantity),
  };
}

const PRINT_ORDER_COSTS = PRINT_ORDER_QUANTITIES.map(printOrderCost);

/** Nakład referencyjny wpisu — ten sam, który stoi w tytule i w leadzie. */
const REFERENCE_ORDER = printOrderCost(100);
const SMALLEST_ORDER = PRINT_ORDER_COSTS[0];
const MID_ORDER = printOrderCost(500);
const VAT_PERCENT = Math.round(DEFAULT_PRICING.vatRate * 100);
const DELIVERY_NET = round2(DELIVERY_COST / (1 + DEFAULT_PRICING.vatRate));
const BULK_QUOTE_LABEL = BULK_QUOTE_THRESHOLD.toLocaleString('pl-PL');

/* ── Wartości wyliczane dla wpisu o doborze formatu do wkładki ─────────── */

/**
 * Wpis z content-plan.md poz. 10 robi **odwrotne mapowanie**: filar
 * `/koperty-dl` odpowiada „czy ta wkładka mieści się w kopercie DL", ten wpis —
 * „który format przyjmie moją wkładkę". Wszystkie werdykty liczy
 * `fitsInFormat()` z wymiarów katalogowych, więc uruchomienie formatów C6 i K4
 * przepisze tabelę razem z konfiguratorem, bez dotykania treści.
 */
const DL_FORMAT = FORMAT_MAP.DL;
const DL_MAX_INSERT = maxInsertSize(DL_FORMAT);

/**
 * Wkładka z `STANDARD_INSERTS` po fragmencie etykiety. Rzucamy wyjątkiem
 * zamiast cichego `undefined`: wpis opiera na tych pozycjach całe akapity,
 * więc usunięcie wkładki z katalogu ma zatrzymać budowanie, a nie wypuścić
 * na stronę zdanie z „undefined mm".
 */
function insertByLabel(fragment: string): StandardInsert {
  const found = STANDARD_INSERTS.find((insert) =>
    insert.label.toLowerCase().includes(fragment.toLowerCase())
  );
  if (!found) {
    throw new Error(
      `STANDARD_INSERTS nie zawiera wkładki „${fragment}" — wpis o doborze formatu opiera na niej treść`
    );
  }
  return found;
}

const A4_THIRDS = insertByLabel('A4 złożona na trzy');
const A4_HALF = insertByLabel('A4 złożona na pół');
const A4_FLAT = insertByLabel('Dyplom A4');
const A6_SHEET = insertByLabel('A5 złożona na pół');
const SQUARE_INVITE = insertByLabel('Zaproszenie kwadratowe');
const BANKNOTE = insertByLabel('Banknot');
const BUSINESS_CARD = insertByLabel('Wizytówka');

/** Wymiary wkładki zapisane po polsku — jedna funkcja dla tabeli i dla prozy. */
function insertMm(insert: { width: number; height: number }): string {
  return `${formatMm(insert.width)} × ${formatMm(insert.height)} mm`;
}

/** O ile krótszy bok wkładki przekracza wnętrze koperty DL. */
const A4_HALF_OVERHANG = Math.round(Math.min(A4_HALF.width, A4_HALF.height) - DL_MAX_INSERT.short);

/** Zapas, jaki zostawia kartka A6 — dolna granica dopasowania w tabelach. */
const A6_CLEARANCE = fitsInFormat(A6_SHEET, DL_FORMAT).clearanceShort;

interface InsertVerdict {
  insert: StandardInsert;
  /** Najmniejszy format, który wkładkę przyjmie — najpierw sprzedawany */
  format?: EnvelopeFormat;
  available: boolean;
}

/**
 * Format dla wkładki. Najpierw formaty, które da się dziś kupić, dopiero potem
 * zapowiedziane (brief pkt 4.2). Wśród sprzedawanych wygrywa mniejszy, bo tak
 * brzmi zasada z wpisu: w mniejszej kopercie wkładka mniej się przesuwa.
 */
function verdictForInsert(insert: StandardInsert): InsertVerdict {
  const sellable = [...AVAILABLE_FORMATS]
    .sort((a, b) => a.width * a.height - b.width * b.height)
    .find((format) => fitsInFormat(insert, format).fits);
  if (sellable) return { insert, format: sellable, available: true };
  const upcoming = UPCOMING_FORMATS.find((format) => fitsInFormat(insert, format).fits);
  return { insert, format: upcoming, available: false };
}

const INSERT_VERDICTS = STANDARD_INSERTS.map(verdictForInsert);
/** Ile z tych wkładek wchodzi do DL — nie to samo, co „mieści się w którymś formacie”. */
const DL_INSERT_COUNT = STANDARD_INSERTS.filter((insert) => fitsInFormat(insert, DL_FORMAT).fits).length;

/** Stosunek dłuższego boku do krótszego — „2" dla DL, „1" dla K4. */
function sideRatio(format: EnvelopeFormat): string {
  const ratio = Math.max(format.width, format.height) / Math.min(format.width, format.height);
  return ratio
    .toFixed(2)
    .replace(/[.,]?0+$/, '')
    .replace('.', ',');
}

/**
 * Kształt wkładki, pod który zrobiony jest każdy format. To jedyna kolumna
 * tabeli, której nie da się policzyć z katalogu — wymiary, status i proporcje
 * pochodzą z `FORMATS`.
 */
const FORMAT_SHAPES: Record<FormatId, string> = {
  DL: 'Podłużna — arkusz złożony na trzy, voucher, bilet, banknot',
  C6: `Kompaktowa — kartka A6 ${insertMm(A6_SHEET)}, zdjęcie, klasyczne zaproszenie`,
  K4: `Kwadratowa i szeroka — zaproszenie ${insertMm(SQUARE_INVITE)}`,
};

/* ── Wartości wyliczane dla wpisu o liczbie kartek i składaniu A4 ─────── */

const A4_SHEET_MM = { width: 210, height: 297 };
const A4_FOLDED_MM = { width: 210, height: Math.round(297 / 3) }; // 210 × 99 mm
const DL_LONG_CLEARANCE_MM = Math.max(DL_FORMAT.width, DL_FORMAT.height) - A4_FOLDED_MM.width; // 10 mm (220 - 210)
const DL_SHORT_CLEARANCE_MM = Math.min(DL_FORMAT.width, DL_FORMAT.height) - A4_FOLDED_MM.height; // 11 mm (110 - 99)

/* ── Wartości wyliczane dla wpisu o realizacji ekspresowej (poz. 16) ──── */

/**
 * Ile dni roboczych kupuje dopłata ekspresowa — różnica dwóch terminów
 * z cennika, a nie liczba wpisana z pamięci. Zmiana `leadDaysStandard`
 * albo `leadDaysExpress` przepisuje treść wpisu razem z koszykiem.
 */
const EXPRESS_SAVED_DAYS = DEFAULT_PRICING.leadDaysStandard - DEFAULT_PRICING.leadDaysExpress;
const EXPRESS_SAVED_DAYS_LABEL = `${EXPRESS_SAVED_DAYS} ${plural(
  EXPRESS_SAVED_DAYS,
  'dzień roboczy',
  'dni robocze',
  'dni roboczych'
)}`;

/**
 * Dopłata ekspresowa dla trzech nakładów. Trzecia kolumna tabeli przelicza
 * ją na jeden zyskany dzień roboczy — to jedyna postać tej kwoty, która
 * odpowiada na pytanie „czy się zwraca", a nie „ile kosztuje".
 */
const EXPRESS_SURCHARGE_ROWS = [DEFAULT_PRICING.moqWithPrint, 100, 500].map((quantity) => ({
  quantity,
  total: round2(DEFAULT_PRICING.express * quantity),
  perDay: round2((DEFAULT_PRICING.express * quantity) / EXPRESS_SAVED_DAYS),
}));

/* ── Wartości wyliczane dla wpisu o personalizowanej kopercie na pieniądze ─ */

/**
 * Wpis z content-plan.md poz. 40 odpowiada na pytanie „czy imię na kopercie
 * się opłaca", więc liczy dopłatę dla **całej serii**, a nie rozbicie ceny
 * jednostkowej — to należy do filara F2 (`#cena`). Żadna kwota nie jest
 * wpisana ręcznie: zmiana cennika przepisze obie tabele razem z konfiguratorem.
 */
const MONEY_BASE = {
  format: 'DL' as FormatId,
  color: '',
  print: false,
  printFiles: [],
  personalization: false,
  shippingSpeed: 'standard' as const,
};

/** Koperta z imieniem w czterech układach — kolumna cenowa tabeli „co stoi na kopercie". */
const MONEY_NAMED = calculatePrice({ ...MONEY_BASE, personalization: true, quantity: 1 });
const MONEY_NAMED_FRONT_PRINT = calculatePrice({
  ...MONEY_BASE,
  personalization: true,
  print: true,
  quantity: 1,
});
const MONEY_NAMED_FLAP_PRINT = calculatePrice({
  ...MONEY_BASE,
  personalization: true,
  backPrint: true,
  quantity: 1,
});
const MONEY_NAMED_BOTH_PRINTS = calculatePrice({
  ...MONEY_BASE,
  personalization: true,
  print: true,
  backPrint: true,
  quantity: 1,
});

/**
 * Serie w tabeli dopłaty: minimum oraz dwie typowe listy — zespół albo
 * rodzina z kopertami na dwie okazje (20) i cały dział czy rocznik (50).
 * Świadomie bez dostawy: ta jest stała dla zamówienia i nie zmienia różnicy
 * między wariantem gładkim a imiennym, o którą w tabeli chodzi.
 */
const MONEY_SERIES_ROWS = [DEFAULT_PRICING.moqWithPrint, 20, 50].map((quantity) => {
  const plain = calculatePrice({ ...MONEY_BASE, quantity });
  const named = calculatePrice({ ...MONEY_BASE, personalization: true, quantity });
  return {
    quantity,
    plain: plain.gross,
    named: named.gross,
    surcharge: round2(named.gross - plain.gross),
  };
});

/**
 * Kolumna szablonu imiennego na tekst inny dla każdej koperty — dedykację
 * przy nagrodzie. Czytana z katalogu, żeby przemianowanie kolumny
 * przepisało też poradnik.
 */
const DEDICATION_COLUMN_LABEL =
  PERSONALIZATION_NAME_COLUMNS.find((column) => column.match.includes('dedykacj'))?.label ??
  'Dodatkowa linia (opcjonalnie)';

function workingDaysLabel(days: number): string {
  return `${days} ${plural(days, 'dzień roboczy', 'dni robocze', 'dni roboczych')}`;
}

/* ── Wartości wyliczane dla wpisu o kopertach na zaproszenia (poz. 41) ─── */

/**
 * Wpis z content-plan.md poz. 41 zaczyna od zaproszenia, które klient ma
 * w ręku albo w projekcie, i odpowiada na pytanie, jak ta karta leży
 * w kopercie DL. Tabela nie powtarza ani dopasowań z filara (wkładki
 * wszelkiego rodzaju ze `STANDARD_INSERTS`), ani materiałów eventowych
 * z poz. 25: wiersze to wymiary, w jakich zaproszenia zamawia się
 * w drukarniach — w centymetrach, jak w cennikach — a kolumna luzu pokazuje
 * to, czego tamte tabele nie mówią: czy karta wypełnia kopertę, czy się
 * w niej przesuwa. Każdy werdykt liczy `fitsInFormat()` z wymiarów
 * katalogowych, więc tabela nie rozjedzie się z konfiguratorem.
 */

/** Zaproszenie w formacie DL z cenników drukarni — 10 × 21 cm. */
const INVITE_DL = { width: 100, height: 210 };
/** Składanka, która po złożeniu na pół daje zaproszenie w formacie DL. */
const INVITE_DL_OPEN = { width: INVITE_DL.width * 2, height: INVITE_DL.height };
const INVITE_POSTCARD = { width: 100, height: 150 };
const INVITE_SQUARE = { width: 140, height: 140 };

/** Wymiar zaproszenia w centymetrach — tak, jak podają go drukarnie. */
function insertCm(insert: { width: number; height: number }): string {
  return `${formatMm(insert.width / 10)} × ${formatMm(insert.height / 10)} cm`;
}

const DL_MAX_INSERT_CM = insertCm({ width: DL_MAX_INSERT.short, height: DL_MAX_INSERT.long });
const INVITE_DL_FIT = fitsInFormat(INVITE_DL, DL_FORMAT);
const A6_IN_DL = fitsInFormat(A6_SHEET, DL_FORMAT);
/** O ile karta jest szersza od koperty DL — liczone od krawędzi koperty, jak na poz. 25. */
const SQUARE_OVERHANG = -fitsInFormat(INVITE_SQUARE, DL_FORMAT).clearanceShort;
const A5_OVERHANG = -fitsInFormat(A4_HALF, DL_FORMAT).clearanceShort;

/**
 * Luz na długości, jaki zostawia w kopercie DL arkusz A4 złożony na trzy —
 * wkładka, pod którą format powstał. Zaproszenie z większym luzem nie
 * wypełnia koperty, tylko się w niej przesuwa. Progu nie wpisujemy ręcznie,
 * bo wynika z geometrii formatu.
 */
const DL_LETTER_LONG_SLACK = fitsInFormat(A4_THIRDS, DL_FORMAT).clearanceLong;

interface InvitationSize {
  label: string;
  width: number;
  height: number;
}

const INVITATION_SIZES: InvitationSize[] = [
  { label: 'Zaproszenie w formacie DL', ...INVITE_DL },
  {
    label: 'Największe zaproszenie do koperty DL',
    width: DL_MAX_INSERT.short,
    height: DL_MAX_INSERT.long,
  },
  { label: 'Zaproszenie w wymiarze samej koperty', width: DL_FORMAT.width, height: DL_FORMAT.height },
  { label: 'Zaproszenie A6', width: A6_SHEET.width, height: A6_SHEET.height },
  { label: 'Zaproszenie pocztówkowe', ...INVITE_POSTCARD },
  { label: 'Zaproszenie kwadratowe', ...INVITE_SQUARE },
  { label: 'Zaproszenie A5', width: A4_HALF.width, height: A4_HALF.height },
];

/** Luz wokół karty zapisany zdaniem — jedna funkcja dla tabeli i dla prozy. */
function slackLabel(fit: { clearanceShort: number; clearanceLong: number }): string {
  return fit.clearanceShort === fit.clearanceLong
    ? `po ${formatMm(fit.clearanceShort)} mm na szerokości i długości`
    : `${formatMm(fit.clearanceShort)} mm na szerokości, ${formatMm(fit.clearanceLong)} mm na długości`;
}

/**
 * Jak zaproszenie leży w kopercie DL. Kolejność warunków jest ważna:
 * karta A6 wchodzi na granicy zapasu na szerokości, ale dla klienta
 * rozstrzyga to, że przesuwa się na długości.
 */
function invitationVerdict(size: InvitationSize, wider = 'szersze'): string {
  const fit = fitsInFormat(size, DL_FORMAT);
  if (!fit.fits) {
    /* `wider` zgadza się z rodzajem nazwy w wierszu: „zaproszenie … szersze”,
       ale „kartka … szersza” (poz. 44). */
    return fit.clearanceShort < 0
      ? `Nie wejdzie — jest o ${formatMm(-fit.clearanceShort)} mm ${wider} niż koperta`
      : 'Nie wejdzie — nie zostaje zapas na wsunięcie';
  }
  if (fit.clearanceLong > DL_LETTER_LONG_SLACK) return 'Wejdzie, ale przesuwa się wzdłuż koperty';
  if (fit.clearanceShort === INSERT_CLEARANCE_MM || fit.clearanceLong === INSERT_CLEARANCE_MM) {
    return 'Wypełnia kopertę, wchodzi na granicy zapasu';
  }
  return 'Wypełnia kopertę jak list złożony na trzy';
}

/* ── Wartości wyliczane dla wpisu o personalizowanych kopertach ślubnych (poz. 43) ─ */

/**
 * Wpis z content-plan.md poz. 43 odpowiada na pytanie „co para młoda zyskuje,
 * gdy adresy gości są drukowane, a nie wypisywane", więc liczy koszt dla
 * **całej listy zaproszeń** w dwóch układach — sam adres i adres z monogramem
 * na zamknięciu. Rozbicie ceny jednej koperty należy do filara F2 (`#cena`),
 * a próg opłacalności do poz. 40. Żadna kwota nie jest wpisana ręcznie.
 */
const WEDDING_BASE = {
  format: 'DL' as FormatId,
  color: '',
  print: false,
  printFiles: [],
  personalization: false,
  shippingSpeed: 'standard' as const,
};

/**
 * Cztery przykładowe listy — liczba **kopert**, nie gości: para albo rodzina
 * dostaje jedno zaproszenie. Bez wartości w rodzaju „typowe wesele ma X
 * osób", której nie potwierdza żadne źródło w repozytorium; wiersze są
 * przykładami do przeliczenia, a nie statystyką.
 */
const WEDDING_SERIES_ROWS = [30, 60, 100, 150].map((quantity) => {
  const plain = calculatePrice({ ...WEDDING_BASE, quantity });
  const addressed = calculatePrice({ ...WEDDING_BASE, personalization: true, quantity });
  const withMonogram = calculatePrice({
    ...WEDDING_BASE,
    personalization: true,
    backPrint: true,
    quantity,
  });
  return {
    quantity,
    plain: plain.gross,
    addressed: addressed.gross,
    withMonogram: withMonogram.gross,
  };
});

/** Etykiety wariantów szablonu — czytane z katalogu, jak nagłówki kolumn. */
const WEDDING_SCOPE_ADDRESS = personalizationScope('adres');
const WEDDING_SCOPE_NAMES = personalizationScope('imiona');

/* ── Wartości wyliczane dla wpisu o gramaturze papieru (poz. 38) ───────── */

/**
 * Wpis z content-plan.md poz. 38 odpowiada na pytanie „którą gramaturę
 * wybrać i co ona zmienia", więc podział palety nie jest w nim wpisany
 * ręcznie: grupujemy `COLORS` po polu `weight`, a liczby odcieni, nazwy,
 * różnice procentowe i wnioski o wykończeniu powstają z tego grupowania.
 * Zmiana gramatury odcienia w `catalog.ts` przepisuje więc tytuł, lead,
 * tabele i listę kontrolną razem z konfiguratorem.
 *
 * Tabela na `/` podaje ten sam podział skrótem („115 g/m² — 16 kolorów"),
 * a `PREMIUM_FAQ_ITEMS` odpowiada na pytanie o najwyższą gramaturę. Wpis
 * dokłada to, czego tamte miejsca nie mówią: nazwy odcieni w każdej
 * gramaturze, różnicę w ilości papieru, wniosek dla wybierającego i to, czego
 * gramatura nie zmienia.
 *
 * Proza jest pisana dla trzech gramatur z tytułu (`WEIGHT_BASE`, `WEIGHT_MID`,
 * `WEIGHT_TOP`). Czwarta gramatura w katalogu trafi do tabel sama, ale zdania
 * o niej trzeba będzie dopisać — i o to chodzi, bo wpis wymaga wtedy
 * przeglądu.
 */

interface WeightGroup {
  /** Gramatura w g/m² jako liczba — do arytmetyki */
  grams: number;
  /** Etykieta z jednostką: `115 g/m²` */
  label: string;
  colors: EnvelopeColor[];
}

const WEIGHT_GROUPS: WeightGroup[] = Object.values(
  DL_COLORS.reduce<Record<number, WeightGroup>>((groups, color) => {
    if (!color.weight) return groups;
    const grams = parseInt(color.weight, 10);
    groups[grams] ??= { grams, label: weightLabel(color.weight), colors: [] };
    groups[grams].colors.push(color);
    return groups;
  }, {})
).sort((a, b) => a.grams - b.grams);

const WEIGHT_BASE = WEIGHT_GROUPS[0];
const WEIGHT_MID = WEIGHT_GROUPS[1];
const WEIGHT_TOP = WEIGHT_GROUPS[WEIGHT_GROUPS.length - 1];

/** „115, 120 i 140" — do tytułu i leadu. */
function listLabel(items: string[]): string {
  return items.length > 1
    ? `${items.slice(0, -1).join(', ')} i ${items[items.length - 1]}`
    : (items[0] ?? '');
}

/** Ta sama lista ze spójnikiem „lub" — do zdań o wyborze. */
function alternativeLabel(items: string[]): string {
  return items.length > 1
    ? `${items.slice(0, -1).join(', ')} lub ${items[items.length - 1]}`
    : (items[0] ?? '');
}

const WEIGHT_NUMBERS_LABEL = listLabel(WEIGHT_GROUPS.map((group) => String(group.grams)));

/**
 * Nazwa odcienia ze statusem z katalogu. Cała paleta jest w DL,
 * więc to on rozstrzyga o dostępności; wpis nie obiecuje odcienia, którego
 * chwilowo nie ma w magazynie.
 */
function weightColorLabel(color: EnvelopeColor): string {
  return isColorOutOfStock(color.id, 'DL')
    ? `${color.name} (${OUT_OF_STOCK_LABEL.toLowerCase()})`
    : color.name;
}

const weightNames = (group: WeightGroup) => group.colors.map((color) => color.name);
const WEIGHT_MID_NAMES = listLabel(weightNames(WEIGHT_MID));
const WEIGHT_MID_NAMES_ALT = alternativeLabel(weightNames(WEIGHT_MID));
const WEIGHT_TOP_NAMES = listLabel(weightNames(WEIGHT_TOP));
const WEIGHT_HIGHER_COUNT = WEIGHT_MID.colors.length + WEIGHT_TOP.colors.length;
const WEIGHT_HIGHER_COUNT_LABEL = `${WEIGHT_HIGHER_COUNT} ${plural(
  WEIGHT_HIGHER_COUNT,
  'odcień',
  'odcienie',
  'odcieni'
)}`;

/**
 * Odcienie z połyskiem — perłowe i metaliczne. Warunek czyta
 * `hasSurfaceFinish()`, a nie samo `finish`: papier eko ma wpisane
 * wykończenie, ale jest barwiony w masie, jak odcienie matowe.
 */
const WEIGHT_GLOSS_COLORS = DL_COLORS.filter((color) => hasSurfaceFinish(color.finish));
const WEIGHT_GLOSS_NAMES = listLabel(WEIGHT_GLOSS_COLORS.map((color) => color.name));
const WEIGHT_GLOSS_LABELS = [
  ...new Set(WEIGHT_GLOSS_COLORS.map((color) => weightLabel(color.weight ?? ''))),
];
const WEIGHT_GLOSS_LABEL = listLabel(WEIGHT_GLOSS_LABELS);
/** Czy połysk występuje wyłącznie w najniższej gramaturze — warunek jednego zdania. */
const WEIGHT_GLOSS_ONLY_BASE =
  WEIGHT_GLOSS_LABELS.length === 1 && WEIGHT_GLOSS_LABELS[0] === WEIGHT_BASE.label;
/** Odcienie matowe i eko w najniższej gramaturze, czyli barwione w masie. */
const WEIGHT_BASE_DYED_COUNT = WEIGHT_BASE.colors.filter(
  (color) => !hasSurfaceFinish(color.finish)
).length;

/** Zdanie o statusie z katalogu — tylko wtedy, gdy któryś odcień go ma. */
const WEIGHT_STOCK_NOTE = DL_COLORS.some((color) => isColorOutOfStock(color.id, 'DL'))
  ? 'Przy odcieniu, którego chwilowo nie ma w magazynie, tabela podaje status z katalogu.'
  : '';

/** Odcień z zdjęcia otwierającego wpis — gramatura czytana z katalogu. */
const WEIGHT_COVER_WEIGHT = weightLabel(COLOR_MAP['matcha']?.weight ?? '');

/**
 * Ścieżka strony koloru — ta sama konwencja co `colorPagePath()`, ale bez
 * importu `color-pages.ts`: `blog.ts` trafia do bundla klienckiego przez
 * `BlogList`, a lista stron kolorów to kilkaset linii treści, których lista
 * wpisów nie potrzebuje.
 */
const colorPath = (colorId: string) => `/koperty/${colorId}`;

const percentMore = (grams: number, base: number) => Math.round(((grams - base) / base) * 100);

/**
 * Koperta biurowa do porównania — przedział z tabeli na `/koperty-premium`
 * i z `PREMIUM_FAQ_ITEMS`. To jedyna liczba w tym wpisie, której nie czyta się
 * z katalogu: katalog opisuje wyłącznie nasze koperty.
 */
const OFFICE_ENVELOPE_GSM = { min: 75, max: 80 };

/**
 * Zamówienie próbne: minimum kopert gładkich w odcieniu z każdej gramatury,
 * w jednym koszyku. Każdy odcień to osobna pozycja z własnym minimum.
 */
const WEIGHT_TRIAL_QUANTITY = WEIGHT_GROUPS.length * DEFAULT_PRICING.moqWithoutPrint;
const WEIGHT_TRIAL = calculatePrice({
  format: 'DL' as FormatId,
  color: '',
  print: false,
  printFiles: [],
  personalization: false,
  shippingSpeed: 'standard' as const,
  quantity: WEIGHT_TRIAL_QUANTITY,
});
const WEIGHT_TRIAL_WITH_DELIVERY = round2(WEIGHT_TRIAL.gross + DELIVERY_COST);


/* ── Wartości wyliczane dla wpisu o kopertach na pieniądze na ślub (poz. 44) ─ */

/**
 * Wpis z content-plan.md poz. 44 odpowiada gościowi weselnemu na pytanie „jaka
 * koperta na pieniądze będzie odpowiednia na ślub — format i kolor". Pillar K8
 * sprzedaje kopertę na prezent pieniężny na dowolną okazję (cena sztuki, termin,
 * trzy odcienie), a poz. 40 usługę imienia; ten wpis dokłada to, co wynika
 * z samego ślubu: kartkę z życzeniami obok banknotów, odcień dobrany do
 * zaproszenia, podpis na kopercie wrzucanej do skrzynki i koszt jednej koperty
 * z dostawą. Żadna kwota ani werdykt dopasowania nie jest wpisana ręcznie.
 */

/** Wkładki, które gość wkłada do koperty obok gotówki — kartka z życzeniami. */
const WEDDING_WISH_CARDS: InvitationSize[] = [
  { label: 'Kartka z życzeniami w formacie DL', ...INVITE_DL },
  { label: 'Kartka z życzeniami A6', width: A6_SHEET.width, height: A6_SHEET.height },
  { label: 'Kartka kwadratowa', ...INVITE_SQUARE },
  { label: 'Kartka z życzeniami A5', width: A4_HALF.width, height: A4_HALF.height },
];

/** Banknot leży w kopercie DL płasko, jeśli mieści się z zapasem — werdykt z geometrii. */
const BANKNOTE_VERDICT = fitsInFormat(BANKNOTE, DL_FORMAT).fits
  ? 'Leży płasko, bez składania'
  : 'Nie wejdzie płasko';

/** Odcień z katalogu po `id`. Rzucamy wyjątkiem, bo tabela opiera na nim cały wiersz. */
function weddingColor(colorId: string): EnvelopeColor {
  const color = COLOR_MAP[colorId];
  if (!color) {
    throw new Error(
      `COLOR_MAP nie zawiera odcienia „${colorId}" — wpis o kopertach na pieniądze na ślub opiera na nim tabelę`
    );
  }
  return color;
}

/** Wykończenie papieru słowami z katalogu — jak wiersz „Papier" na stronach kolorów. */
function weddingFinishLabel(color: EnvelopeColor): string {
  if (color.finish === 'perłowe') return 'Perłowe';
  if (color.finish === 'metaliczne') return 'Metaliczne';
  return 'Matowe, barwione w masie';
}

/**
 * Czy da się na kopercie podpisać. Reguła ta sama co w poz. 40 („na perłowym
 * i metalicznym tusz schnie wolniej i łatwo go rozmazać") i w karcie Złotego
 * na `/koperty/zloty`; ciemny papier dochodzi z pola `dark` katalogu.
 */
function weddingSignatureLabel(color: EnvelopeColor): string {
  if (hasSurfaceFinish(color.finish)) return 'Tusz schnie wolniej i łatwo go rozmazać';
  if (color.dark) return 'Pismo widać tylko jasnym pisakiem';
  return 'Pismo jest czytelne';
}

/**
 * Osiem odcieni pod ślub — jasne i stonowane na czele, potem dwa akcenty
 * i ciemny granat na wesele wieczorne. Dobór jest propozycją stylu, nie regułą,
 * więc ostatnia kolumna mówi „do jakiego wesela", a nie „jaki odcień jest
 * właściwy". Nazwy, wykończenie, podpis i status czyta się z katalogu.
 */
const WEDDING_COLOR_ROWS = [
  {
    id: 'biala-perlowa',
    style: 'Wesele klasyczne i uroczyste, zaproszenie w bieli lub kremie',
  },
  { id: 'bialy', style: 'Wesele w prostej, minimalistycznej oprawie' },
  { id: 'ecru', style: 'Wesele rustykalne albo w ciepłej palecie, zaproszenie w kremie' },
  {
    id: 'srebrna-perlowa',
    style: 'Wesele wieczorne w chłodnej palecie: srebro, szarość, granat',
  },
  { id: 'zloty', style: 'Wesele ze złotymi dodatkami w dekoracji lub na zaproszeniu' },
  { id: 'rozowa', style: 'Wesele w pudrowych kolorach, zaproszenie w różu' },
  { id: 'matcha', style: 'Wesele w ogrodzie albo w zieleniach, zaproszenie z motywem roślinnym' },
  { id: 'granatowy', style: 'Wesele wieczorne i eleganckie, zaproszenie w granacie' },
].map((row) => ({ ...row, color: weddingColor(row.id) }));

/** Trzy odcienie jasne z pierwszego akapitu o kolorze — bez tych, których chwilowo brak. */
const WEDDING_SAFE_COLORS = ['biala-perlowa', 'ecru', 'bialy']
  .map(weddingColor)
  .filter((color) => !isColorOutOfStock(color.id, 'DL'));
const WEDDING_SAFE_LABEL = alternativeLabel(WEDDING_SAFE_COLORS.map((color) => color.name));

/** Odcień ze zdjęcia otwierającego wpis i z konfiguratora pod przyciskiem. */
const WEDDING_COVER_COLOR = weddingColor('biala-perlowa');

/** Zdanie o statusie z katalogu — tylko wtedy, gdy któryś odcień z tabeli go ma. */
const WEDDING_OUT_OF_STOCK_NAMES = WEDDING_COLOR_ROWS.filter((row) =>
  isColorOutOfStock(row.id, 'DL')
).map((row) => row.color.name);
const WEDDING_STOCK_NOTE =
  WEDDING_OUT_OF_STOCK_NAMES.length > 0
    ? `${WEDDING_OUT_OF_STOCK_NAMES.length > 1 ? 'Odcienie' : 'Odcień'} ${listLabel(WEDDING_OUT_OF_STOCK_NAMES)} ${
        WEDDING_OUT_OF_STOCK_NAMES.length > 1 ? 'mają' : 'ma'
      } w katalogu status „${OUT_OF_STOCK_LABEL}” i nie da się ${
        WEDDING_OUT_OF_STOCK_NAMES.length > 1 ? 'ich' : 'go'
      } dziś zamówić. Tabela podaje ${
        WEDDING_OUT_OF_STOCK_NAMES.length > 1 ? 'je' : 'go'
      } dla porównania.`
    : '';

/**
 * Trzy typowe zamówienia gościa: minimum w jednym odcieniu oraz dwa i trzy
 * odcienie, każdy jako osobna pozycja z własnym minimum. Do 12 października
 * 2026 tabela liczyła 1, 3 i 5 kopert — koperta gładka nie miała wtedy progu.
 * Kwoty brutto: same koperty i razem z dostawą.
 */
const WEDDING_MONEY_ORDERS = [1, 2, 3].map((shades) => {
  const quantity = shades * DEFAULT_PRICING.moqWithoutPrint;
  const plain = calculatePrice({ ...MONEY_BASE, quantity });
  return {
    shades,
    quantity,
    envelopes: plain.gross,
    total: round2(plain.gross + DELIVERY_COST),
  };
});

/** Cena jednej koperty gładkiej — stawka jednostkowa, niezależna od nakładu. */
const WEDDING_UNIT_PRICE = calculatePrice({
  ...MONEY_BASE,
  quantity: DEFAULT_PRICING.moqWithoutPrint,
}).unitTotal;

/* ── Wartości wyliczane dla wpisu o podpisywaniu koperty ───────────────── */

/**
 * Czym da się pisać na papierach z katalogu. Wpis nie dodaje nowych twierdzeń:
 * grupy powtarzają to, co mówią strony kolorów (`color-pages.ts`).
 * - Jasne i matowe: strony tych odcieni potwierdzają długopis.
 * - Ciemne: pole `dark` katalogu, a na stronach długopis jest nieczytelny.
 * - Z połyskiem: `hasSurfaceFinish()`, rada o cienkopisie alkoholowym pochodzi
 *   ze strony Srebrnej Perłowej.
 * - Reszta to odcienie pośrednie: strony kolorów nie mówią o pisaniu, więc
 *   wpis nie obiecuje efektu, tylko każe zrobić próbę.
 */
const SIGN_PEN_IDS = ['ecru', 'bialy', 'jasnoniebieska', 'rozowa', 'zolta', 'jasnozielony', 'szara'];
const SIGN_PEN_COLORS = SIGN_PEN_IDS.map(weddingColor);
const SIGN_DARK_COLORS = DL_COLORS.filter((color) => color.dark);
const SIGN_MID_COLORS = DL_COLORS.filter(
  (color) => !SIGN_PEN_IDS.includes(color.id) && !color.dark && !hasSurfaceFinish(color.finish)
);
const signNames = (colors: EnvelopeColor[]) => listLabel(colors.map((color) => color.name));

/* ── Wartości wyliczane dla wpisu o wymiarach kopert ───────────────────── */

/**
 * Komplet formatów z tabeli 2 normy ISO 269:1985 („Correspondence envelopes —
 * Designation and sizes"), odczyt 27.12.2026. DL i C6 idą z katalogu, żeby wpis
 * nie rozjechał się z konfiguratorem. Kolumna `holds` podaje arkusze ISO 216,
 * a dopasowanie pilnuje `sheetRow()` niżej.
 */
interface IsoEnvelope {
  name: string;
  width: number;
  height: number;
  holds: string;
}

const ISO_ENVELOPES: IsoEnvelope[] = [
  {
    name: 'DL',
    width: DL_FORMAT.width,
    height: DL_FORMAT.height,
    holds: 'A4 złożona na trzy',
  },
  {
    name: 'C6',
    width: FORMAT_MAP.C6.width,
    height: FORMAT_MAP.C6.height,
    holds: 'A6 płasko, A5 na pół, A4 na cztery',
  },
  { name: 'B6', width: 125, height: 176, holds: 'A6 z grubszym wkładem, koperta C6' },
  { name: 'C5', width: 162, height: 229, holds: 'A5 płasko, A4 złożona na pół' },
  { name: 'B5', width: 176, height: 250, holds: 'A5 z grubszym wkładem, koperta C5' },
  { name: 'B6/C4', width: 125, height: 324, holds: 'A4 złożona na pół wzdłuż' },
  { name: 'C4', width: 229, height: 324, holds: 'A4 płasko, A3 złożona na pół' },
  { name: 'B4', width: 250, height: 353, holds: 'Plik kartek A4 płasko, koperta C4' },
  { name: 'C3', width: 324, height: 458, holds: 'A3 płasko' },
];

/** Brak formatu ma zatrzymać budowanie, tak jak w `insertByLabel()`. */
function isoEnvelope(name: string): IsoEnvelope {
  const found = ISO_ENVELOPES.find((envelope) => envelope.name === name);
  if (!found) throw new Error(`ISO_ENVELOPES nie zawiera koperty ${name}`);
  return found;
}

const C5_ENVELOPE = isoEnvelope('C5');
const C4_ENVELOPE = isoEnvelope('C4');
const B5_ENVELOPE = isoEnvelope('B5');
const B4_ENVELOPE = isoEnvelope('B4');

/** Kartka po złożeniu i koperta, która ją przyjmie z zapasem na obu bokach. */
function sheetRow(label: string, width: number, height: number, envelopeName: string): string[] {
  const envelope = isoEnvelope(envelopeName);
  const short = Math.min(envelope.width, envelope.height) - Math.min(width, height);
  const long = Math.max(envelope.width, envelope.height) - Math.max(width, height);
  if (short < INSERT_CLEARANCE_MM || long < INSERT_CLEARANCE_MM) {
    throw new Error(`„${label}" nie mieści się w kopercie ${envelopeName} z zapasem`);
  }
  return [label, insertMm({ width, height }), envelopeName, `${short} i ${long} mm`];
}

/**
 * Formaty listów krajowych Poczty Polskiej (poczta-polska.pl, „List zwykły
 * krajowy", odczyt 27.12.2026): S do 230 × 160 mm, M do 325 × 230 mm, oba do
 * 20 mm grubości, L do 900 mm sumy wymiarów i 600 mm długości. Tolerancja 2 mm
 * rozstrzyga o kopercie C5, szerszej od limitu S dokładnie o 2 mm.
 */
const POST_TOLERANCE_MM = 2;
const POST_S = { width: 160, height: 230 };
const POST_M = { width: 230, height: 325 };

function postFormat(envelope: IsoEnvelope): 'S' | 'M' | 'L' {
  const within = (limit: { width: number; height: number }) =>
    envelope.width <= limit.width + POST_TOLERANCE_MM &&
    envelope.height <= limit.height + POST_TOLERANCE_MM;
  if (within(POST_S)) return 'S';
  return within(POST_M) ? 'M' : 'L';
}

const postEnvelopes = (format: 'S' | 'M' | 'L') =>
  listLabel(ISO_ENVELOPES.filter((e) => postFormat(e) === format).map((e) => e.name));

const POSTS: BlogPost[] = [
  {
    /* content-plan.md poz. 11 — treść wspierająca filar K4 (`/koperty-dl`),
       cel GEO. Fraza główna: `kartka do koperty dl`.

       Rozgraniczenie z filarem i poz. 10. Filar `/koperty-dl` rozstrzyga
       dopasowanie w dwóch wymiarach (tabela wkładek w mm), poz. 10 mapuje
       wkładkę na format. Ten wpis odpowiada na trzeci wymiar: grubość wkładu,
       pojemność w arkuszach per gramatura, dwa sposoby składania A4 (litera C
       i litera Z) oraz przyczyny blokowania się pliku o poprawnych wymiarach
       (sprężynowanie grzbietu, brak bigowania, zszywki).

       Świadomie nieobecne: cennik i koszty nadruku (poz. 9 i F1), nietypowe
       wkładki (poz. 10), argumenty o braku okienka (poz. 13). Wpis nie ma
       własnego `FAQPage` — dane strukturalne pytań zostają na filarze. */
    slug: 'ile-kartek-miesci-koperta-dl-i-jak-je-zlozyc',
    title: 'Ile kartek mieści koperta DL i jak je złożyć',
    lead: 'Ile kartek A4 mieści koperta DL, jak złożyć arkusz na trzy, żeby wszedł płasko, i kiedy wkład robi się za gruby. Tabela z liczbą kartek i grubością.',
    category: 'Poradniki',
    date: '2026-08-18',
    /* 22 grudnia 2026: nowy opis i ton */
    updated: '2026-12-22',
    readingMinutes: 6,
    colorId: 'granatowy',
    format: 'DL',
    showcaseFile: 'granatowa-koperta-dl-nadruk-logo-kancelarii',
    ogImageSlug: 'blog-ile-kartek-koperta-dl',
    ogImageAlt:
      'Dwie granatowe koperty DL na drewnianym stole, z widoczną klapką i polem na wkład',
    keywords: [
      'kartka do koperty dl',
      'ile kartek do koperty dl',
      'jak złożyć kartkę a4 do koperty dl',
      'składanie a4 do koperty dl',
      'grubość wkładu koperty dl',
    ],
    intro: `Standardowa koperta ozdobna DL ${DL_FORMAT.dimensions} przyjmuje wkładki o wymiarach do ${DL_MAX_INSERT.short} × ${DL_MAX_INSERT.long} mm, ale o dopasowaniu decyduje również trzeci wymiar: grubość wkładu. Jeden arkusz A4 złożony na trzy ma grubość ułamka milimetra i wchodzi swobodnie. Plik kilku arkuszy tworzy na krawędzi zgięcia sprężynujący grzbiet, który wypycha ścianki koperty i utrudnia domknięcie klapki. Poniżej zestawiamy dopuszczalną liczbę kartek dla różnych gramatur papieru, instrukcję dwóch sposobów składania oraz przyczyny, dla których arkusze o poprawnych wymiarach blokują się przy wkładaniu.`,
    sections: [
      {
        id: 'pojemnosc-a-gramatura',
        heading: 'Ile kartek A4 mieści koperta DL w zależności od gramatury',
        paragraphs: [
          'Standardowa koperta DL mieści bezpiecznie do 5 arkuszy papieru biurowego 80 g/m² złożonych na trzy. Taki plik tworzy 15 warstw papieru o łącznej grubości około 1,5 mm i wsuwa się do środka bez oporu. Przy 6–8 arkuszach wkładka nadal wchodzi, ale wymaga mocniejszego wygładzenia grzbietu i dociśnięcia paska klejowego przy zamykaniu. Powyżej 8 arkuszy koperta ulega wybrzuszeniu, a klapka napręża się i grozi rozszczelnieniem w transporcie.',
          'Wraz ze wzrostem gramatury papieru dopuszczalna liczba kartek maleje. Papier firmowy 90–100 g/m² pozwala na komfortowe zamknięcie 3–4 arkuszy. Papiery kredowe i ozdobne 120–135 g/m² mieszczą 1–3 arkusze. W przypadku kartonów i zaproszeń o gramaturze 200–250 g/m² zaleca się pojedynczy arkusz (np. bigowany folder), a dla sztywnych kart 300–350 g/m² — wyłącznie jedną płaską kartę.',
          'Tabela poniżej podaje orientacyjną grubość arkusza, bezpieczną liczbę kartek oraz zachowanie koperty przy różnych gramaturach papieru.',
        ],
        table: {
          caption:
            'Dopuszczalna liczba arkuszy A4 złożonych na trzy w kopercie DL dla wybranych gramatur',
          head: [
            'Gramatura papieru',
            'Grubość 1 arkusza',
            'Bezpieczna liczba arkuszy A4',
            'Liczba warstw po złożeniu',
            'Uwagi użytkowe',
          ],
          rows: [
            [
              '80 g/m² (standard biurowy)',
              '~0,10 mm',
              '1–5 arkuszy',
              '3–15 warstw',
              'Optymalna pojemność; 6–8 arkuszy to limit maksymalny',
            ],
            [
              '90–100 g/m² (papier firmowy / preprint)',
              '~0,12 mm',
              '1–4 arkusze',
              '3–12 warstw',
              'Elegancki układ korespondencji zarządczej i umów',
            ],
            [
              '120–135 g/m² (ulotki / kreda)',
              '~0,15 mm',
              '1–3 arkusze',
              '3–9 warstw',
              'Wymaga mocnego docisku zgięcia przy 3 arkuszach',
            ],
            [
              '200–250 g/m² (zaproszenia / vouchery)',
              '~0,25–0,30 mm',
              '1 arkusz',
              '1–3 warstwy (przy bigowaniu)',
              'Składanie wyłącznie z fabrycznym bigowaniem',
            ],
            [
              '300–350 g/m² (karton ozdobny / karta)',
              '~0,35–0,45 mm',
              '1 wkładka płaska',
              '1 warstwa',
              'Bez składania — pojedyncza karta 99 × 210 mm',
            ],
          ],
        },
      },
      {
        id: 'grubosc-wkladu',
        heading: 'Dlaczego koperta płaska ma limit 3–4 mm grubości',
        paragraphs: [
          'Koperty ozdobne DL w ofercie Envelopes — o gramaturach 115 g/m², 120 g/m² oraz 140 g/m² — to koperty płaskie. Przednia i tylna ścianka są sklejone bezpośrednio na bocznych krawędziach, bez poszerzanego boku ani dna harmonijkowego.',
          'Gdy do środka trafia wkład o grubości powyżej 3 mm, przednia ścianka wybrzusza się, przyciągając krawędzie boczne do środka. W efekcie użytkowa szerokość i wysokość wnętrza koperty ulegają pozornemu skróceniu o około 2–4 mm. Jeśli wkładka miała maksymalny wymiar graniczny, przy grubym pliku zaczyna napierać na boczne zgrzewy koperty.',
          'Dlatego przy wielostronicowych dokumentach (np. powyżej 8 kartek A4) bezpieczniejszym rozwiązaniem jest rozbicie przesyłki na dwie koperty lub zastosowanie większego formatu. Który przyjmie arkusz A4 bez składania albo złożony na pół, pokazuje tabela [wymiary kopert](/blog/wymiary-kopert).',
        ],
      },
      {
        id: 'skladanie-litera-c',
        heading: 'Jak złożyć arkusz A4 do koperty DL: składanie listowe (w literę C)',
        paragraphs: [
          'Składanie w literę C (tzw. standardowe składanie listowe lub kopertowe) to najpopularniejsza i najbardziej elegancka metoda przygotowania dokumentu A4 do wysyłki.',
          'Procedura składania w trzech krokach:',
        ],
        list: [
          'Krok 1: Kładziemy arkusz A4 (210 × 297 mm) tekstem do góry, w orientacji pionowej.',
          'Krok 2: Dolną jedną trzecią arkusza (dokładnie 99 mm od dołu) zaginamy do góry, zakrywając środkową część pisma.',
          'Krok 3: Górną jedną trzecią arkusza (99 mm od góry) zaginamy w dół na wierzch, przykrywając dolne zagięcie.',
        ],
      },
      {
        id: 'zalety-litery-c',
        heading: 'Dlaczego składanie w literę C jest standardem w biurze',
        paragraphs: [
          `Złożony w ten sposób arkusz ma wymiary ${A4_FOLDED_MM.height} × ${A4_FOLDED_MM.width} mm. W kopercie DL ${DL_FORMAT.dimensions} pozostawia to ${DL_SHORT_CLEARANCE_MM} mm zapasu na wysokości i ${DL_LONG_CLEARANCE_MM} mm zapasu na szerokości — wkładka wsuwa się gładko i leży stabilnie.`,
          'Największą zaletą składania w literę C jest ergonomia otwarcia: po rozcięciu koperty i wyjęciu arkusza adresat widzi od razu nagłówek dokumentu, logo firmy oraz dane nadawcy, podczas gdy treść właściwa pisma jest chroniona wewnątrz zagięcia.',
        ],
      },
      {
        id: 'skladanie-litera-z',
        heading: 'Składanie harmonijkowe (w literę Z) — kiedy je stosować',
        paragraphs: [
          'Składanie w literę Z (harmonijkowe, tzw. zig-zag) polega na zagięciu dolnej jednej trzeciej arkusza do tyłu, a górnej jednej trzeciej do przodu. Arkusz oglądany z boku tworzy kształt litery Z.',
          'To układ stosowany przede wszystkim przy ulotkach potrójnych, voucherach rozkładanych, programach konferencji i pismach z grafiką. Dokument rozkłada się jednym pociągnięciem, bez konieczności odchylania dwóch osobnych skrzydełek.',
          'Tabela poniżej zestawia różnice między oboma typami zagięć.',
        ],
        table: {
          caption: 'Porównanie składania arkusza A4 w literę C oraz w literę Z',
          head: [
            'Cecha',
            'Składanie listowe (litera C)',
            'Składanie harmonijkowe (litera Z)',
          ],
          rows: [
            [
              'Kierunek zagięć',
              'Dolna 1/3 do góry, górna 1/3 w dół (oba do wewnątrz)',
              'Dolna 1/3 do tyłu, górna 1/3 do przodu (naprzemiennie)',
            ],
            [
              'Wymiar po złożeniu',
              '99 × 210 mm',
              '99 × 210 mm',
            ],
            [
              'Widok po wyjęciu',
              'Nagłówek pisma i dane nadawcy',
              'Pierwsza strona / okładka wkładki',
            ],
            [
              'Ochrona treści poufnych',
              'Wysoka — treść zamknięta wewnątrz',
              'Umiarkowana — jedna strona pozostaje na zewnątrz',
            ],
            [
              'Zastosowanie',
              'Pisma urzędowe, umowy, faktury, oficjalne listy',
              'Vouchery, ulotki informacyjne, programy eventów',
            ],
          ],
        },
      },
      {
        id: 'dlaczego-sie-nie-miesci',
        heading: 'Dlaczego plik kartek nie mieści się mimo poprawnych wymiarów',
        paragraphs: [
          'Zdarza się, że wkładka ma przepisowy wymiar 99 × 210 mm, a mimo to stawia opór przy wsuwaniu do koperty. Odpowiadają za to trzy zjawiska fizyczne:',
          '1. Sprężynowanie grzbietu (efekt klina). Gdy zginamy kilka kartek naraz, arkusze wewnętrzne są wypychane przez promień zgięcia. Grzbiet zyskuje zaokrągloną, sprężystą krawędź o grubości większej niż suma grubości papieru. Rozwiązaniem jest mocne dociśnięcie linii zagięcia krawędzią dłoni lub kostką introligatorską.',
          '2. Pękanie papieru bez bigowania. Papier o gramaturze powyżej 150 g/m² zaginany ręcznie łamie się na włóknach celulozy, tworząc poszarpaną, pogrubioną krawędź. Grube wkładki wymagają wcześniejszego maszynowego zrobienia rowka (bigi).',
          '3. Zszywki i spinacze. Metalowa zszywka w rogu dokumentu tworzy punktowe zgrubienie o grubości do 2 mm. Podczas wsuwania do wąskiej koperty DL może zahaczyć o krawędź lub rozciąć papier koperty od środka. Zszywkę należy umieszczać z zapasem minimum 10 mm od brzegu.',
        ],
      },
      {
        id: 'pakowanie-reczne',
        heading: 'Pakowanie ręczne a automatyczne kopertowanie',
        paragraphs: [
          'Wszystkie koperty ozdobne Envelopes wykonane są z papieru barwionego w masie o gramaturze 115–140 g/m².',
          'Koperty te są zoptymalizowane pod pakowanie ręczne: sztywny arkusz trzyma kształt przy wkładaniu wkładki i nie faluje pod palcami. Nie są to koperty do maszynowych automatów pakujących (kopertówek), które wymagają cienkiego papieru 75–80 g/m².',
          'Do korespondencji firmowej, pism zarządczych, voucherów i zaproszeń pakowanie ręczne gwarantuje nienaganny stan każdego egzemplarza.',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Lista kontrolna przed pakowaniem korespondencji do koperty DL',
        paragraphs: [
          'Siedem punktów wystarczy, aby korespondencja weszła do koperty gładko i bezpiecznie dotarła do odbiorcy:',
        ],
        list: [
          'Liczba arkuszy: do 5 kartek A4 80 g/m² w jednym pliku',
          'Wymiary po złożeniu: dokładnie 99 × 210 mm przy złożeniu A4 na trzy',
          'Zapas bezpieczeństwa: zachowane minimum 10 mm luzu na szerokości i 11 mm na wysokości koperty',
          'Sposób składania: litera C dla pism poufnych i umów, litera Z dla materiałów informacyjnych i voucherów',
          'Wygładzenie grzbietu: mocne dociśnięcie linii zgięcia przed wsunięciem do koperty',
          'Zszywki: zagięte płasko i odsunięte od zewnętrznych krawędzi wkładu',
          'Zamknięcie: równomierny docisk klapki na całej długości po włożeniu wkładki',
        ],
      },
    ],
    cta: 'Koperta DL mieści do 5 arkuszy A4 złożonych na trzy — konfigurator otworzy się z tym formatem.',
    ctaConfigure: { label: 'Wybierz kolor koperty DL', format: 'DL' },
    pillar: { href: '/koperty-dl', anchor: 'wymiary koperty DL' },
  },
  {
    /* content-plan.md poz. 10 — treść wspierająca filar K4 (`/koperty-dl`),
       cel GEO. Fraza główna: `format do koperty dl`.

       Rozgraniczenie z filarem. `/koperty-dl` odpowiada na pytanie o **wymiary
       koperty**: podaje tabelę formatów i tabelę dopasowań dziesięciu wkładek
       w milimetrach. Ten wpis odwraca kierunek pytania — wychodzi od tego, co
       klient trzyma w ręku, i prowadzi do formatu. Stąd inna oś tabeli
       (wkładka → format, nie wkładka → mieści się w DL) i cała metoda doboru,
       której filar nie opisuje: pomiar po złożeniu, zapas, kształt, granica.

       Świadomie nieobecne: pytanie „Czym różni się koperta DL od C6" (należy
       do `DL_FAQ_ITEMS` na filarze i **nie może** tu wrócić), grubość wkładu
       i sposób równego składania A4 (poz. 11), decyzja o braku okienka
       (poz. 13), dobór koperty do zaproszeń (poz. 41 — od 24 września
       odesłanie w sekcji `poza-formatem`). Zero kwot, zero MOQ,
       zero terminów — należą do `/`, F1 i poz. 9. Wpis nie ma własnego
       `FAQPage`: dane strukturalne pytań zostają na filarze (zasada z poz. 7).

       C6 jest w sprzedaży od 28 grudnia 2026 i ma w tekście odnośnik do
       konfiguratora, a od uruchomienia K4 także do K4. Dawniej: `disabled: true`
       (brief pkt 4.2). */
    slug: 'jaki-format-koperty-wybrac-do-wkladki',
    title: 'Jaki format koperty wybrać do wkładki',
    /* Lead zasila `description`. Metoda, nie parametr — parametry stoją
       w tabeli niżej i w specyfikacji na filarze. */
    lead: 'Jaki format koperty wybrać do wkładki: zmierzyć złożony wkład, dodać 5 mm zapasu i porównać z tabelą. Przykłady dla A4, A5, voucherów i zaproszeń.',
    category: 'Poradniki',
    date: '2026-08-17',
    /* Akapit o dyplomach i certyfikatach — odsyła do LP poz. 27.
       24 września: odesłanie do wpisu o kopertach na zaproszenia (poz. 41). */
    /* 22 grudnia 2026: nowy opis */
    updated: '2026-12-28',
    readingMinutes: 6,
    colorId: 'taupe',
    format: 'DL',
    showcaseFile: 'taupe-koperta-dl-nadruk-logo-salonu-spa',
    ogImageSlug: 'blog-format-do-wkladki',
    ogImageAlt:
      'Koperta ozdobna DL w kolorze Szarobrązowy od strony klapki, za nią druga koperta tego samego formatu',
    keywords: [
      'format do koperty dl',
      'jaki format koperty',
      'jaka koperta do wkładki',
      'dobór formatu koperty',
    ],
    intro: `Format koperty dobiera się od wkładki, a nie odwrotnie. Mierzą Państwo wkład w tej postaci, w jakiej trafi do środka — już złożony — dokładają ${INSERT_CLEARANCE_MM} mm zapasu do każdego z dwóch wymiarów i wybierają najmniejszą kopertę, która obu tym wymiarom sprosta. Koperta DL ${DL_FORMAT.dimensions} przyjmuje wkładki do ${DL_MAX_INSERT.short} × ${DL_MAX_INSERT.long} mm, czyli ${DL_INSERT_COUNT} z ${STANDARD_INSERTS.length} wkładek, o które pytają Państwo najczęściej. Koperta C6 ${FORMAT_MAP.C6.dimensions} jest krótsza i lepiej trzyma kartkę A6, zdjęcie i małe karty, a kwadratowa K4 ${FORMAT_MAP.K4.dimensions} mieści zaproszenie ${insertMm(SQUARE_INVITE)}. Poniżej rozpisujemy tę metodę i mówimy, co zrobić z wkładką, która się w tych formatach nie mieści.`,
    sections: [
      {
        id: 'od-wkladki-do-formatu',
        heading: 'Jak dobrać format koperty do wkładki',
        paragraphs: [
          `Wybór zaczyna się od zmierzenia wkładki, nie od przejrzenia katalogu kopert. Do zmierzonych wymiarów dokładają Państwo ${INSERT_CLEARANCE_MM} mm zapasu w każdym kierunku i szukają koperty, która ten powiększony prostokąt przyjmie. Jeśli pasuje więcej niż jedna, wygrywa mniejsza — w niej wkładka mniej się przesuwa.`,
          `Wymiary porównuje się bok w bok: krótszy bok wkładki z krótszym bokiem koperty, dłuższy z dłuższym. Kolejność zapisu nie ma znaczenia, bo wkładkę wsuwa się w tę stronę, w którą wchodzi. Banknot opisywany jako ${insertMm(BANKNOTE)} leży w kopercie DL płasko, bez składania, mimo że jego „szerokość" jest większa od szerokości koperty.`,
          `Tabela poniżej przechodzi przez ${STANDARD_INSERTS.length} wkładek, o które pytają Państwo najczęściej, i przy każdej podaje format, który ją przyjmie. Trzecia kolumna odpowiada na pytanie o geometrię, czwarta — na pytanie, co z tego wynika dla zamówienia składanego dzisiaj. Formaty spoza naszego katalogu, od C5 po B4, zestawia tabela [wymiary kopert](/blog/wymiary-kopert).`,
        ],
        table: {
          caption:
            'Standardowe wkładki i format koperty, który je przyjmuje przy zachowanym zapasie',
          head: ['Wkładka', 'Wymiary', 'Format, który ją przyjmie', 'Co to znaczy dziś'],
          rows: INSERT_VERDICTS.map(({ insert, format, available }) => [
            insert.label,
            insertMm(insert),
            format ? `Koperta ${format.id} ${format.dimensions}` : 'Żaden format z katalogu',
            available
              ? 'Do zamówienia od ręki'
              : format
                ? 'Format ma status „Dostępne wkrótce"'
                : 'Trzeba złożyć wkładkę inaczej albo sięgnąć po kopertę spoza tej oferty',
          ]),
        },
      },
      {
        id: 'zapas',
        heading: 'Skąd bierze się zapas między wkładką a kopertą',
        paragraphs: [
          `Zapas ${INSERT_CLEARANCE_MM} mm w każdym wymiarze jest po to, żeby wkładkę dało się wsunąć jednym ruchem i wyjąć bez szarpania. Wkładka dopasowana co do milimetra teoretycznie wchodzi, w praktyce zahacza rogiem o brzeg i zagina się przy wkładaniu.`,
          'Przy jednej kopercie to drobiazg. Przy serii kilkuset ten sam luz decyduje o tym, ile trwa pakowanie i ile sztuk trzeba odłożyć, bo wkładka poszła krzywo albo róg się załamał.',
          `Granicę traktujemy dosłownie. Kartka A6 ${insertMm(A6_SHEET)} zostawia w kopercie DL dokładnie ${formatMm(A6_CLEARANCE)} mm na krótszym boku i to jest dolna granica, przy której uznajemy wkładkę za dopasowaną. Wszystko poniżej opisujemy jako niemieszczące się, nawet jeśli fizycznie da się to wcisnąć.`,
          `Zbyt duży luz też ma swoją cenę, choć mniejszą. Wizytówka ${insertMm(BUSINESS_CARD)} przesuwa się i w kopercie DL, i w mniejszej C6, a po otwarciu bywa nie tam, gdzie ją włożono — dlatego drobne wkładki wysyła się zwykle razem z listem, który wypełnia kopertę.`,
        ],
      },
      {
        id: 'jak-zmierzyc',
        heading: 'Jak zmierzyć wkładkę, zanim wybiorą Państwo format',
        paragraphs: [
          'Mierzą Państwo wkładkę w postaci gotowej do włożenia: złożoną, spiętą, razem z tym, co ma pojechać obok. Arkusz przed złożeniem ma inny wymiar niż ten sam arkusz po złożeniu, a o formacie decyduje wymiar drugi.',
          'W komplecie mierzy się element największy. Jeżeli do pisma dołączają Państwo kartę podarunkową i wizytówkę, format wybiera arkusz — reszta wchodzi razem z nim i nie zmienia obrysu przesyłki.',
          'Wymiar z pliku graficznego warto sprawdzić po przycięciu. Projekt przygotowany ze spadem jest w programie większy niż gotowy wydruk, więc do doboru koperty bierze się wymiar netto, ten po cięciu.',
        ],
      },
      {
        id: 'skladanie',
        heading: 'Złożenie zmienia wymiar wkładki, więc zmienia też format',
        paragraphs: [
          `Ten sam arkusz A4 wymaga dwóch różnych kopert, zależnie od tego, jak go Państwo złożą. Złożony na trzy ma ${insertMm(A4_THIRDS)} i wchodzi do koperty DL. Złożony na pół ma ${insertMm(A4_HALF)} — jego krótszy bok przekracza wtedy dopuszczalną szerokość wkładki dla koperty DL o ${A4_HALF_OVERHANG} mm i żadne dosuwanie tego nie zmieni.`,
          'Stąd pierwsze pytanie przy wkładce, która się nie mieści: czy wolno ją złożyć inaczej. Pismo, umowa, faktura, zaświadczenie i większość certyfikatów znoszą złożenie na trzy bez straty dla dokumentu. To jest złożenie, pod które format DL został zaprojektowany.',
          'Są wkładki, których nie składa się wcale. Dyplom wręczany na uroczystości, odbitka fotograficzna i karta plastikowa mają zostać płaskie — przy nich sposób złożenia nie jest zmienną i format musi wynikać wprost z wymiaru. Dla instytucji edukacyjnych i firm szkoleniowych zasady doboru koperty do dokumentów zebraliśmy na stronie [koperty na certyfikaty](/koperty-na-certyfikaty).',
          'Liczba kartek nie zmienia wymiaru wkładki. Trzy arkusze złożone razem na trzy mają ten sam obrys co jeden: rośnie grubość pliku, a nie jego szerokość ani wysokość.',
        ],
      },
      {
        id: 'ksztalt',
        heading: 'Kształt wkładki decyduje tak samo jak jej wymiar',
        paragraphs: [
          `Dwie wkładki o zbliżonej powierzchni potrafią wymagać dwóch różnych kopert. Zaproszenie kwadratowe ${insertMm(SQUARE_INVITE)} i arkusz A4 złożony na trzy zajmują niemal tyle samo papieru, a mieszczą się w innych formatach — różni je proporcja boków, nie powierzchnia.`,
          `Koperta DL jest formatem podłużnym: jej dłuższy bok jest ${sideRatio(DL_FORMAT)} razy dłuższy od krótszego. Wkładka o zbliżonych proporcjach wypełnia ją równo. Wkładka zbliżona do kwadratu zostawia w niej puste pole na jednym końcu, a częściej po prostu nie mieści się na szerokości.`,
          'Zestawienie poniżej pokazuje, pod jaki kształt wkładki zrobiony jest każdy z trzech formatów w katalogu Envelopes. Każdy z nich da się dziś zamówić, a wkładkę o kształcie z trzeciej kolumny przyjmie bez składania.',
        ],
        table: {
          caption: 'Kształt wkładki, pod który zaprojektowany jest każdy format koperty',
          head: ['Format', 'Wymiary', 'Kształt wkładki', 'Status w Envelopes'],
          rows: [...AVAILABLE_FORMATS, ...UPCOMING_FORMATS].map((format) => [
            `Koperta ${format.id}`,
            format.dimensions,
            FORMAT_SHAPES[format.id],
            format.disabled ? 'Dostępne wkrótce' : 'W sprzedaży',
          ]),
        },
      },
      {
        id: 'poza-formatem',
        heading: 'Co zrobić, gdy wkładka nie mieści się w kopercie DL ani C6',
        paragraphs: [
          `Dwie wkładki z tabeli nie wchodzą do żadnej koperty z naszego katalogu: arkusz A4 złożony na pół ${insertMm(A4_HALF)} i arkusz A4 bez składania ${insertMm(A4_FLAT)}. Drogi wyjścia są trzy i warto je rozważyć w tej kolejności.`,
          'Pierwsza to inne złożenie. Arkusz złożony na trzy zamiast na pół rozwiązuje sprawę w większości korespondencji firmowej, nie wymaga zmiany po naszej stronie i nie przesuwa terminu wysyłki.',
          `Druga to inny format. Kartkę A6 i zdjęcie, które w DL się przesuwają, przyjmie [koperta C6](/?format=C6#konfigurator). Zaproszenie kwadratowe pasuje do kwadratowej [koperty K4](/?format=K4#konfigurator) ${FORMAT_MAP.K4.dimensions}. Jak w kopercie DL leżą zaproszenia o innych wymiarach — i które z nich się w niej przesuwają — pokazujemy w poradniku [koperty na zaproszenia](/blog/koperty-na-zaproszenia-jak-dobrac-koperte-dl).`,
          'Trzecia to koperta spoza naszej oferty. Dyplomu A4, który nie może być zginany, nie zmieści żaden format z tego katalogu i mówimy to wprost, zamiast proponować złożenie, które zniszczy dokument.',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Lista kontrolna przed wyborem formatu',
        paragraphs: [
          'Siedem punktów wystarczy, żeby wybrany format zgadzał się z tym, co faktycznie trafi do środka.',
        ],
        list: [
          'Wymiar wkładki mierzony po złożeniu, nie przed',
          'Największy element kompletu — to on wybiera format, reszta wchodzi razem z nim',
          `Zapas ${INSERT_CLEARANCE_MM} mm w obu wymiarach; poniżej tej granicy wkładka zagina się przy wsuwaniu`,
          'Wymiar netto z pliku graficznego, po przycięciu, bez spadów',
          'Sprawdzone, czy wkładkę wolno złożyć inaczej, jeśli nie mieści się na szerokości',
          'Kształt wkładki, a nie sama jej powierzchnia — kwadrat wymaga innej koperty niż prostokąt',
          `Format DL ${DL_FORMAT.dimensions} na arkusz złożony na trzy, C6 ${FORMAT_MAP.C6.dimensions} na kartkę A6 i zdjęcie`,
        ],
      },
    ],
    cta: `Wkładkę do ${DL_MAX_INSERT.short} × ${DL_MAX_INSERT.long} mm przyjmie koperta DL — konfigurator otworzy się z tym formatem.`,
    ctaConfigure: { label: 'Wybierz kolor koperty DL', format: 'DL' },
    pillar: { href: '/koperty-dl', anchor: 'wymiary koperty DL' },
  },
  {
    /* content-plan.md poz. 9 — treść wspierająca filar K1, cel GEO.

       Rozgraniczenie z filarem `/koperty-z-nadrukiem` (decyzja z 17 sierpnia
       2026). Filar zostaje właścicielem frazy usługowej `koperty z nadrukiem`
       i całej warstwy transakcyjnej; ten wpis przesuwa jednostkę rozliczenia
       ze **sztuki** na **całe zamówienie**: dostawa rozłożona na sztuki oraz tabela pozycji,
       których nie doliczamy. Filar nadal ma sekcję `#cena` i pytanie „Ile
       kosztuje nadruk logo na kopertach?" w `PRINT_FAQ_ITEMS` — to sekcja
       strony sprzedażowej, nie osobny adres konkurujący o tę frazę.

       22 grudnia 2026: frazy `koperty z nadrukiem cena` i `cennik` wróciły
       do filara. Google i tak pokazywał na nie filar, a dwa tytuły o cenie
       odbierały sobie kliknięcia. Wpis trzyma frazę o koszcie całego
       zamówienia; slug zostaje, żeby nie tracić adresu.

       Świadomie nieobecne: uzasadnienie minimum 10 sztuk (poz. 46), terminy
       realizacji i moment, od którego biegną (poz. 16 i filar), specyfikacja
       plików (poz. 7). `FAQPage` zostaje wyłącznie na filarze. */
    slug: 'cena-kopert-z-nadrukiem-i-koszt-zamowienia',
    /* Tytuł bez kwoty i bez liczby — decyzja właściciela z 17 sierpnia 2026.
       Kwota należy do tabeli cennika, nie do nagłówka wyniku wyszukiwania. */
    title: 'Koszt zamówienia kopert z nadrukiem i dostawą',
    /* Lead zasila `description`. Jedna kwota, nie trzy: koszt jednej wysłanej
       koperty jest liczbą, której nie ma nigdzie indziej w serwisie. */
    lead: 'Koszt zamówienia kopert z nadrukiem razem z dostawą dla czterech nakładów, lista pozycji, których nie doliczamy, i prosty wzór na własne wyliczenie.',
    category: 'Poradniki',
    date: '2026-08-17',
    /* Doszły odesłania do poradnika o terminach (poz. 16) i do poradnika
       o minimalnym nakładzie (poz. 46). 23 września: dopłata za nadruk
       na zamknięciu w pierwszej sekcji */
    /* Minimum kopert gładkich: 10 sztuk zamiast 1 (12 października) */
    /* 22 grudnia 2026: ekspres 1,60 zł zamiast 1,50 zł */
    /* 30 grudnia: akapit o kopercie indywidualnej od 1 sztuki */
    updated: '2026-12-30',
    readingMinutes: 6,
    colorId: 'eko',
    format: 'DL',
    /* Kadr z nadrukiem — /images/zastosowania/eko-koperta-dl-nadruk-logo-palarni-kawy-1024.webp */
    showcaseFile: 'eko-koperta-dl-nadruk-logo-palarni-kawy',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-koszt-zamowienia-z-nadrukiem',
    ogImageAlt:
      'Dwie koperty DL z papieru Eko na ciemnym drewnianym blacie — widok klapki i przedniej ścianki',
    keywords: [
      'koszt zamówienia kopert z nadrukiem',
      'ile kosztuje zamówienie kopert',
      'koszt dostawy kopert',
    ],
    intro: `Zamówienie stu kopert DL z nadrukiem logo kosztuje ${formatPrice(REFERENCE_ORDER.withDelivery)} brutto: ${formatPrice(REFERENCE_ORDER.gross)} za koperty i ${formatPrice(DELIVERY_COST)} za jedną przesyłkę kurierską. Jedna gotowa koperta wychodzi więc ${formatPrice(REFERENCE_ORDER.perUnit)}. Poniżej rozpisujemy tę kwotę na czynniki, pokazujemy, jak zmienia się przy innym nakładzie, i wymieniamy pozycje, których do zamówienia nie doliczamy.`,
    sections: [
      {
        id: 'koszt-zamowienia',
        heading: 'Ile kosztuje zamówienie kopert z nadrukiem',
        paragraphs: [
          `Zamówienie kopert z nadrukiem kosztuje tyle, ile wynosi stawka jednostkowa razy liczba kopert, plus jedna przesyłka kurierska. Koperta DL z nadrukiem logo to ${formatPrice(PRINTED_UNIT.unitTotal)} brutto za sztukę — składają się na to sama koperta (${formatPrice(DEFAULT_PRICING.base.DL)}) i nadruk (${formatPrice(DEFAULT_PRICING.print)}). Kuriera liczymy raz, niezależnie od liczby kopert w paczce.`,
          `Nadruk na zamknięciu, czyli na klapce z tyłu koperty, to osobna dopłata w tej samej wysokości — ${formatPrice(DEFAULT_PRICING.backPrint)} brutto za sztukę. Koperta DL z nadrukiem na przodzie i na zamknięciu kosztuje ${formatPrice(PRINTED_BOTH_SIDES_UNIT.unitTotal)} brutto za sztukę. Tabela poniżej liczy wariant z nadrukiem na jednej stronie.`,
          'Stawka za sztukę nie zależy od nakładu. Sto kopert i tysiąc kopert rozliczamy tą samą kwotą jednostkową, bo rabatów ilościowych nie stosujemy. Zmienia się wyłącznie to, jak jednorazowy koszt dostawy rozkłada się na sztuki.',
          'Tabela poniżej pokazuje tę zależność. Ostatnie dwie kolumny wchodzą wprost do pozycji budżetowej: koszt jednej wysłanej koperty i część tej kwoty, która przypada na kuriera.',
        ],
        table: {
          caption:
            'Koszt zamówienia kopert DL z nadrukiem logo razem z dostawą, dla wybranych nakładów',
          head: ['Nakład', 'Zamówienie z dostawą', 'Koszt jednej koperty', 'W tym dostawa'],
          rows: PRINT_ORDER_COSTS.map((cost) => [
            `${cost.quantity.toLocaleString('pl-PL')} szt.`,
            formatPrice(cost.withDelivery),
            formatPrice(cost.perUnit),
            formatPrice(cost.deliveryPerUnit),
          ]),
        },
      },
      {
        id: 'czego-nie-doliczamy',
        heading: 'Czego nie doliczamy do zamówienia z nadrukiem',
        paragraphs: [
          'Do zamówienia z nadrukiem nie doliczamy opłaty przygotowawczej, kosztu matrycy, kosztu wizualizacji ani dopłaty za papier perłowy, metaliczny czy eko. Na fakturze stoją wyłącznie pozycje zamówienia i osobny wiersz z kosztem dostawy.',
          'Ta lista bierze się z pytań, które dostajemy przed pierwszym zamówieniem. Najczęstsze brzmi „co jeszcze dojdzie do tej kwoty” — więc odpowiadamy na nie wprost, pozycja po pozycji.',
          'Dwa wiersze wymagają komentarza. Wizualizację przygotowuje nasz grafik z Państwa pliku i przesyła ją do akceptacji przed drukiem; kolejne wersje po Państwa uwagach też są bez dopłaty. Logo natomiast drukujemy, a nie projektujemy — plik przygotowują Państwo po swojej stronie.',
        ],
        table: {
          caption: 'Pozycje, o które pytają Państwo przed zamówieniem kopert z nadrukiem',
          head: ['Pozycja', 'Czy doliczamy', 'Co to znaczy'],
          rows: [
            [
              'Opłata przygotowawcza, matryca, przygotowanie druku',
              'Nie doliczamy',
              'Koszt przygotowania druku jest już w stawce za nadruk',
            ],
            [
              'Wizualizacja koperty przed drukiem',
              'Nie doliczamy',
              'Grafik przygotowuje ją z Państwa pliku i przesyła e-mailem',
            ],
            [
              'Kolejne wersje wizualizacji po uwagach',
              'Nie doliczamy',
              'Cennik nie przewiduje opłaty za poprawkę',
            ],
            [
              'Papier perłowy, metaliczny albo eko',
              'Nie doliczamy',
              `Wszystkie ${DL_COLORS.length} kolorów kosztuje tyle samo`,
            ],
            [
              'Nadruk na ciemnym papierze',
              'Nie doliczamy',
              'Druk na czarnej kopercie kosztuje tyle samo, co na białej',
            ],
            [
              'Minimalna wartość zamówienia',
              'Nie ma takiego progu',
              'Ograniczeniem jest liczba kopert, nie kwota zamówienia',
            ],
            [
              'Rabat ilościowy',
              'Nie stosujemy',
              'Stawka jednostkowa nie spada wraz z nakładem',
            ],
            [
              'Projekt logo od zera',
              'Nie wykonujemy',
              'Drukujemy plik, który Państwo przesyłają',
            ],
          ],
        },
      },
      {
        id: 'dostawa',
        heading: 'Dostawa to jedyna pozycja, której nie liczymy od sztuki',
        paragraphs: [
          `Dostawa kurierem kosztuje ${formatPrice(DELIVERY_COST)} brutto i naliczamy ją raz na zamówienie, niezależnie od liczby kopert w paczce. Progu darmowej dostawy nie ma, odbioru osobistego również — Envelopes sprzedaje wyłącznie wysyłkowo, na terenie Polski.`,
          `Dla budżetu ma to jedną konsekwencję. Przy zamówieniu minimalnym przesyłka dokłada do każdej koperty ${formatPrice(SMALLEST_ORDER.deliveryPerUnit)}, przy pięciuset sztukach — ${formatPrice(MID_ORDER.deliveryPerUnit)}. Im mniejszy nakład, tym mocniej kurier podbija koszt pojedynczej sztuki.`,
          'Stąd praktyczny wniosek dla korespondencji cyklicznej. Jeżeli koperty na dwa kwartały mogą pojechać w jednej przesyłce, płacą Państwo za kuriera raz zamiast dwa razy. Stawka za samą kopertę na tym nie zyskuje, ale koszt całej pozycji — tak.',
          'Odwrotnie działa to przy zamówieniach dzielonych na kilka adresów dostawy. Każdy adres to osobne zamówienie, więc również osobna przesyłka i osobna kwota za kuriera.',
        ],
      },
      {
        id: 'netto-brutto',
        heading: 'Którą kwotę wpisać do budżetu: netto czy brutto',
        paragraphs: [
          `Do budżetu wchodzi kwota netto, jeżeli Państwa firma odlicza VAT. Sto kopert DL z nadrukiem to ${formatPrice(REFERENCE_ORDER.net)} netto, dostawa — ${formatPrice(DELIVERY_NET)} netto. Ceny w cenniku i w konfiguratorze podajemy brutto, ze stawką ${VAT_PERCENT} procent, a podsumowanie zamówienia pokazuje obie kwoty.`,
          'Fakturę VAT wystawiamy do każdego zamówienia, również przy zakupie bez numeru NIP. Płatność z odroczonym terminem 14 dni jest dostępna dla instytucji publicznych i urzędów, których obieg zakupowy nie przewiduje przedpłaty. Pozostali klienci, w tym firmy komercyjne, płacą z góry przelewem na podstawie faktury proforma.',
          'Przy przelewie tradycyjnym warto doliczyć czas księgowania. Termin realizacji zaczynamy liczyć od zaksięgowania wpłaty, a przy nadruku dodatkowo od akceptacji wizualizacji — oba warunki muszą być spełnione łącznie.',
        ],
      },
      {
        id: 'co-zmienia-kwote',
        heading: 'Co jeszcze może zmienić kwotę zamówienia',
        paragraphs: [
          'Stawkę jednostkową podnoszą dwie opcje: personalizacja i tryb ekspresowy. Obie włączają Państwo w konfiguratorze i obie widać w podsumowaniu, zanim zamówienie trafi do koszyka. Poza nimi kwota wynika wyłącznie z liczby kopert.',
          /* Odnośnik w bok do poz. 16 — ten wpis podaje wpływ ekspresu na
             kwotę, tamten rozstrzyga, czy dopłata w ogóle coś kupuje. */
          'Tryb ekspresowy jest jedyną z tych opcji, której nie wybiera się dla samego produktu — kupują Państwo nim wyłącznie czas. Czy ta zamiana się opłaca, rozstrzygamy w poradniku o [szybkiej realizacji kopert](/blog/szybka-realizacja-kopert-terminy-i-ekspres).',
          'Personalizacja bywa mylona z nadrukiem, więc warto rozdzielić te dwie usługi. Nadruk powtarza ten sam projekt na całym nakładzie i mieści się w stawce z tabeli wyżej. Personalizacja daje każdej kopercie inną treść — imię, nazwisko albo adres odbiorcy — i jest liczona osobno.',
          `Powyżej ${BULK_QUOTE_LABEL} sztuk kwota przestaje wynikać wprost z cennika. Zamówienia tej wielkości wyceniamy indywidualnie przez formularz; ustalamy wtedy również harmonogram dostaw i sposób rozliczenia.`,
        ],
        table: {
          caption: 'Opcje, które zmieniają koszt zamówienia kopert z nadrukiem',
          head: ['Opcja', 'Wpływ na kwotę', 'Kiedy wchodzi w grę'],
          rows: [
            [
              'Personalizacja danymi odbiorcy',
              `+${formatPrice(DEFAULT_PRICING.personalization)} brutto za sztukę`,
              'Gdy każda koperta ma nieść inne imię, nazwisko albo adres',
            ],
            [
              'Tryb ekspresowy',
              `+${formatPrice(DEFAULT_PRICING.express)} brutto za sztukę`,
              'Gdy koperty mają wyjść szybciej niż w trybie standardowym',
            ],
            [
              `Nakład powyżej ${BULK_QUOTE_LABEL} sztuk`,
              'Wycena indywidualna',
              'Kwotę i harmonogram dostaw ustalamy przez formularz wyceny',
            ],
            [
              'Zmiana koloru albo gramatury papieru',
              'Bez wpływu',
              'Cena zależy wyłącznie od formatu i wybranych usług',
            ],
          ],
        },
      },
      {
        id: 'jak-policzyc',
        heading: 'Jak policzyć koszt własnego nakładu',
        paragraphs: [
          'Koszt dowolnego zamówienia liczy się jednym działaniem: stawka jednostkowa razy liczba kopert, plus jedna dostawa. Stawka jest stała, więc jedyną zmienną w tym rachunku jest nakład.',
          /* Próg pada tu jako fakt do rachunku — uzasadnienie i wyjścia dla
             mniejszego nakładu należą do poz. 46, więc wpis kosztowy do niej
             odsyła zamiast powtarzać jej treść. */
          `Jeden próg trzeba sprawdzić przed liczeniem. Każda pozycja zamówienia zaczyna się od ${DEFAULT_PRICING.moqWithPrint} sztuk przy nadruku i od ${DEFAULT_PRICING.moqWithoutPrint} sztuk bez nadruku. Skąd bierze się ten próg, tłumaczymy w poradniku [dlaczego koperty z nadrukiem są od ${DEFAULT_PRICING.moqWithPrint} sztuk](/blog/dlaczego-koperty-z-nadrukiem-od-10-sztuk).`,
          `Osobno liczy się [kopertę indywidualną](/koperta-indywidualna), którą projektują Państwo sami od 1 sztuki. Pierwsza koperta DL z nadrukiem po jednej stronie kosztuje ${formatPrice(SINGLE_FIRST)} brutto, a każda kolejna z tym samym projektem ${formatPrice(PRINTED_UNIT.unitTotal)}. Dostawa także jest jedna.`,
          'Konfigurator na stronie głównej wykonuje to działanie na bieżąco. Po wpisaniu ilości i włączeniu nadruku podsumowanie pokazuje kwotę brutto, netto oraz koszt dostawy — zanim cokolwiek trafi do koszyka i zanim podadzą Państwo jakiekolwiek dane.',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Lista kontrolna przed zatwierdzeniem budżetu',
        paragraphs: [
          'Poniższe punkty wystarczą, żeby kwota z wyceny zgadzała się z kwotą na fakturze.',
        ],
        list: [
          'Liczba kopert — stawka jednostkowa jest ta sama przy każdym nakładzie, więc to jedyna zmienna rachunku',
          'Jedna dostawa na zamówienie — dwa adresy dostawy oznaczają dwa zamówienia i dwie przesyłki',
          'Nadruk czy personalizacja — druga usługa jest liczona osobno i podnosi stawkę za sztukę',
          'Tryb realizacji — ekspres podnosi stawkę jednostkową, tryb standardowy jej nie zmienia',
          'Kwota netto do pozycji budżetowej, kwota brutto do płatności',
          `Nakład powyżej ${BULK_QUOTE_LABEL} sztuk — zamiast konfiguratora formularz wyceny`,
          'Termin płatności — odroczone 14 dni dotyczy instytucji publicznych i urzędów',
        ],
      },
    ],
    cta: 'Koszt swojego nakładu policzą Państwo w konfiguratorze — kwota przelicza się przy każdej zmianie ilości.',
    ctaConfigure: { label: 'Policz koszt swojego nakładu', format: 'DL', print: true },
    pillar: { href: '/koperty-z-nadrukiem', anchor: 'koperty z nadrukiem' },
  },
  {
    /* content-plan.md poz. 8 — treść wspierająca filar K2. Wpis startowy
       `adresowanie-kopert-recznie-czy-z-arkusza` usunięto 15 sierpnia 2026
       razem z pozostałymi treściami sprzed strategii; ta wersja powstała
       od zera pod jedną intencję: „który tryb przekazania danych wybrać".

       Slug niesie frazę długiego ogona `adresowanie kopert z arkusza`.
       Sama fraza `adresowanie kopert` należy do filara
       /koperty-personalizowane i wpis jej nie przejmuje — nie ma jej
       w `keywords`, a w treści występuje wyłącznie w odmianie opisowej.

       Świadomie nieobecne: ceny, MOQ, progi ilościowe i specyfikacja
       kolumn arkusza. Tabela porównawcza dwóch trybów według skali stoi
       na filarze; ten wpis prowadzi przez decyzję. */
    slug: 'adresowanie-kopert-z-arkusza-czy-recznie',
    title: 'Adresowanie kopert z arkusza czy ręcznie',
    /* Lead zasila `description` wpisu, więc otwiera go fraza główna, ale nie
       powtarza tytułu słowo w słowo — pod kartą na `/blog`, `/` i na filarze
       stoi bezpośrednio pod nagłówkiem o tej samej treści. */
    lead: 'Adresowanie kopert z arkusza czy wpisane w formularzu: o wyborze decyduje treść nadruku i to, gdzie leży lista odbiorców. Dwa pytania i lista kontrolna.',
    category: 'Poradniki',
    date: '2026-08-16',
    /* Akapit odsyłający do poz. 15 — przygotowanie listy po eksporcie */
    /* 22 grudnia 2026: nowy opis, odpowiedź o druku adresów na własnej drukarce */
    updated: '2026-12-22',
    readingMinutes: 6,
    colorId: 'granatowy',
    format: 'DL',
    /* Kadr z personalizacją — /images/zastosowania/biala-perlowa-koperta-dl-adresowanie-odbiorcy-1024.webp */
    showcaseFile: 'biala-perlowa-koperta-dl-adresowanie-odbiorcy',
    imageVariant: 'personalizacja',
    ogImageSlug: 'blog-adresowanie-z-arkusza',
    ogImageAlt:
      'Biała perłowa koperta DL z nadrukowanym adresem odbiorcy, leżąca na drewnianym blacie',
    keywords: [
      'adresowanie kopert z arkusza',
      'adresowanie kopert ręcznie',
      'arkusz z listą odbiorców',
      'lista adresów do nadruku',
    ],
    intro: `Adresowanie kopert z arkusza wybierają Państwo wtedy, gdy lista odbiorców gdzieś już istnieje — w CRM, w systemie rezerwacji, w pliku od innego działu. Tryb ręczny, czyli wpisanie treści wprost w konfiguratorze, jest szybszy przy liście, która powstaje dopiero w chwili zamawiania. Oba tryby kończą się tym samym wydrukiem i tą samą wizualizacją do akceptacji, więc wybór dotyczy wyłącznie Państwa wygody.`,
    sections: [
      {
        id: 'dwa-tryby',
        heading: 'Adresowanie kopert z arkusza a tryb ręczny — czym się różnią',
        paragraphs: [
          'Oba tryby różni jedno: droga, którą dane docierają do produkcji. W trybie ręcznym wpisują Państwo treść w polu tekstowym konfiguratora. W trybie arkusza pobierają Państwo szablon, uzupełniają go i wgrywają z powrotem. Na kopercie wychodzi w obu przypadkach to samo — ten sam druk, ten sam krój pisma.',
          'Tryb przekazania danych wybierają Państwo w trzecim kroku konfiguratora, zaraz po włączeniu personalizacji. Wybór dotyczy jednej pozycji zamówienia, więc dwie różne wysyłki mogą korzystać z dwóch różnych trybów.',
          'Skala wysyłki jest oczywistym kryterium i przy typowych listach rozstrzyga sama — zestawienie obu trybów według liczby adresów stoi na stronie oferty. Ten poradnik odpowiada na pytanie, co zrobić, gdy sama liczba kopert niczego nie przesądza. Decydują wtedy dwie inne rzeczy: co ma stanąć na kopercie i gdzie te dane już są.',
        ],
      },
      {
        id: 'recznie-to-nie-odrecznie',
        heading: 'Tryb ręczny to nie pismo odręczne',
        paragraphs: [
          'Słowo „ręcznie” oznacza w konfiguratorze Envelopes wpisanie treści z klawiatury, a nie wypisywanie kopert długopisem. Wszystkie dane drukujemy maszynowo, niezależnie od wybranego trybu. Koperta z listy wpisanej ręcznie i koperta z arkusza wychodzą z produkcji nieodróżnialne.',
          'Rozróżnienie ma znaczenie przy korespondencji, która ma wyglądać jednolicie. Odręczne wypisywanie daje tyle wariantów pisma, ile osób siedziało nad stosem kopert, i nie da się go powtórzyć przy kolejnej turze. Nadruk wygląda za każdym razem tak samo — również za pół roku, przy następnej wysyłce.',
        ],
      },
      {
        id: 'co-ma-stanac-na-kopercie',
        heading: 'Pierwsze pytanie: pełny adres czy samo imię',
        paragraphs: [
          'Zanim wybiorą Państwo tryb, konfigurator pyta o coś innego: co ma stanąć na kopercie. Pełny adres, jeśli przesyłka idzie pocztą albo kurierem. Samo imię i nazwisko, jeśli koperty wręczają Państwo do ręki — karty powitalne w hotelu, dyplomy dla grupy szkoleniowej, bony z imieniem obdarowanego. Odpowiedź ustawia kolumny szablonu, więc lista bez adresów nie musi udawać listy wysyłkowej.',
          `To rozróżnienie ma jedną praktyczną konsekwencję. W wariancie wysyłkowym każdy wypełniony wiersz musi nieść komplet pól — ${REQUIRED_ADDRESS_FIELDS} — bo koperta bez kodu pocztowego nigdzie nie dojedzie. (Zasady rozmieszczenia tych pól opisujemy we wpisie o [poprawnym adresowaniu koperty firmowej](/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor)). W wariancie imiennym wymagane jest tylko nazwisko, a pozostałe kolumny są opcjonalne.`,
          'Wysyłka mieszana, w której część kopert ma adres, a część samo imię, wymaga decyzji z góry: jedna pozycja zamówienia to jeden wariant. Prościej rozbić ją na dwie pozycje niż dopisywać adresy tam, gdzie nie są do niczego potrzebne.',
        ],
        table: {
          caption: 'Treść nadruku a wariant szablonu przy adresowaniu kopert',
          head: ['Co ma stanąć na kopercie', 'Wariant', 'Co jest wymagane'],
          rows: [
            [
              'Pełny adres pocztowy odbiorcy',
              'Pełny adres pocztowy',
              'Komplet pól adresowych w każdym wypełnionym wierszu',
            ],
            [
              'Nazwa firmy razem z adresem siedziby',
              'Pełny adres pocztowy',
              'Ten sam komplet co przy adresie osoby prywatnej',
            ],
            [
              'Imię i nazwisko bez adresu',
              'Samo imię i nazwisko',
              'Wyłącznie nazwisko — pól adresowych w tym szablonie nie ma',
            ],
            [
              'Nazwisko i stanowisko albo dział',
              'Samo imię i nazwisko',
              'Nazwisko wymagane, druga linia opcjonalna',
            ],
            [
              'Jedna dedykacja albo nazwa wydarzenia',
              'Dowolny — w trybie ręcznym',
              'Krótki tekst wpisany z klawiatury, bez pobierania szablonu',
            ],
          ],
        },
      },
      {
        id: 'skad-pochodza-dane',
        heading: 'Drugie pytanie: gdzie te dane już są',
        paragraphs: [
          'Jeżeli lista odbiorców istnieje już w formie cyfrowej — w CRM, w systemie rezerwacji, w programie kadrowym albo w pliku przysłanym przez inny dział — wybierają Państwo arkusz. Eksport wystarczy przenieść do szablonu. Przepisywanie tych samych danych do pola tekstowego dokłada wyłącznie jedno: okazję do literówki, której w źródle nie było.',
          'Jedna zasada rozstrzyga przypadki wątpliwe. Jeśli w trakcie wpisywania danych zaczynają Państwo kopiować je z innego pliku, decyzja już zapadła — te dane są cyfrowe i należą do arkusza.',
          'Sam eksport rzadko nadaje się do wgrania bez przeglądu: imię i nazwisko bywają w dwóch kolumnach, zapis w wersalikach, a ta sama osoba wraca w dwóch wierszach. Co zrobić z danymi między eksportem a wgraniem pliku, rozpisujemy w poradniku o [kopertach z imieniem i nazwiskiem](/blog/koperty-z-imieniem-i-nazwiskiem-jak-przygotowac-liste).',
          'Odwrotnie działa lista, która powstaje dopiero w chwili zamawiania: trzy nazwiska z wiadomości od przełożonego, gość dopisany w ostatniej chwili, imię na bon kupiony przez telefon. Otwieranie Excela po to, żeby wpisać do niego dane, których nigdzie jeszcze nie ma, wydłuża zamówienie bez żadnego zysku.',
        ],
        table: {
          caption: 'Źródło listy odbiorców a tryb przekazania danych',
          head: ['Skąd pochodzi lista', 'Tryb', 'Uwaga'],
          rows: [
            [
              'Eksport z CRM lub systemu sprzedaży',
              'Arkusz',
              'Dane są już rozpisane na kolumny — przepisywanie ich tworzy drugą wersję tej samej listy',
            ],
            [
              'System rezerwacji albo formularz zapisów',
              'Arkusz',
              'Lista zmienia się do ostatniej chwili; plik aktualizują Państwo bez przepisywania całości',
            ],
            [
              'Plik przysłany przez klienta lub inny dział',
              'Arkusz',
              'Dane przechodzą przez jedną parę rąk mniej, więc nie zmienia się ich zapis',
            ],
            [
              'Kilka nazwisk z wiadomości e-mail',
              'Tryb ręczny',
              'Krótka lista, której nikt nie utrzymuje w żadnym systemie',
            ],
            [
              'Dane dyktowane przez telefon lub zbierane na bieżąco',
              'Tryb ręczny',
              'Arkusz powstałby wyłącznie na potrzeby jednego zamówienia',
            ],
            [
              'Jedna dedykacja na jedną kopertę',
              'Tryb ręczny',
              'Nie ma listy, którą trzeba by przekazać w pliku',
            ],
          ],
        },
      },
      {
        id: 'co-zatrzymuje-arkusz',
        heading: 'Co zatrzymuje wgranie arkusza',
        paragraphs: [
          `Wgrany arkusz sprawdzamy od razu, jeszcze przed dodaniem pozycji do koszyka. Wgrywanie zatrzymuje brak pola wymaganego w wybranym wariancie, liczba wypełnionych wierszy inna niż liczba zamówionych kopert, arkusz bez ani jednego wypełnionego wiersza oraz rozszerzenie pliku spoza listy ${PERSONALIZATION_SHEET_EXTENSIONS_LABEL}. Komunikat podaje wtedy, ile wierszy wymaga poprawki.`,
          `Dwie rzeczy nie wynikają wprost z samego szablonu. Czytamy pierwszy arkusz w skoroszycie, więc lista umieszczona na drugiej zakładce nie zostanie znaleziona. Nagłówki rozpoznajemy po słowach kluczowych — kolumna przemianowana z „${FIRST_REQUIRED_COLUMN}” na „Adres” przestaje być rozpoznawana i wszystkie wiersze wychodzą jako niekompletne.`,
          'Osobno warto pamiętać o filtrach. Filtr w Excelu ukrywa wiersze, ale ich nie usuwa. Arkusz przefiltrowany do części pozycji nadal zawiera wszystkie pozostałe i tyle właśnie wierszy policzymy przy wgraniu. Przed zapisaniem pliku prosimy usunąć zbędne wiersze, a nie tylko je odfiltrować.',
        ],
        table: {
          caption: 'Co zatrzymuje wgranie arkusza adresowego i jak to naprawić',
          head: ['Sytuacja w pliku', 'Co się dzieje przy wgraniu', 'Jak to naprawić'],
          rows: [
            [
              'Wiersz z nazwiskiem, ale bez adresu, w szablonie wysyłkowym',
              'Plik odrzucony; podajemy liczbę niekompletnych wierszy',
              'Uzupełnić adres albo pobrać szablon dla wariantu imiennego',
            ],
            [
              'Liczba wypełnionych wierszy inna niż liczba kopert',
              'Plik odrzucony; podajemy obie liczby',
              'Wyrównać liczbę wierszy albo skorygować ilość w konfiguratorze',
            ],
            [
              'Lista na drugiej zakładce skoroszytu',
              'Czytamy pierwszy arkusz w pliku, więc tych danych nie widzimy',
              'Przenieść listę na pierwszą zakładkę',
            ],
            [
              'Zmieniona nazwa kolumny w nagłówku',
              'Pole nie zostaje rozpoznane, a wiersz liczy się jako niekompletny',
              'Zostawić nagłówki z pobranego szablonu bez zmian',
            ],
            [
              'Wiersze ukryte filtrem',
              'Liczymy je razem z widocznymi',
              'Usunąć zbędne wiersze przed zapisaniem pliku',
            ],
            [
              `Rozszerzenie spoza listy ${PERSONALIZATION_SHEET_EXTENSIONS_LABEL}`,
              'Pliku nie przyjmujemy',
              'Zapisać arkusz w jednym z obsługiwanych formatów',
            ],
          ],
        },
      },
      {
        id: 'kto-sprawdza-liste',
        heading: 'Kto sprawdza listę, zanim ruszy druk',
        paragraphs: [
          'Arkusz zostawia po sobie plik, a tryb ręczny nie zostawia nic poza samym zamówieniem. Jeżeli listę odbiorców ma zatwierdzić przełożony, dział prawny albo osoba prowadząca projekt, arkusz jest jedynym trybem, w którym da się to zrobić przed złożeniem zamówienia. Plik krąży po firmie tak samo jak każdy inny załącznik.',
          'Oba tryby kończą się wizualizacją do akceptacji. Nasz grafik przygotowuje podgląd koperty z danymi odbiorcy i wysyła go e-mailem, a zamówienie czeka w statusie „Czeka na akceptację”. Do druku kierujemy wyłącznie wersję zatwierdzoną przez Państwa.',
          'Wizualizacja pokazuje układ nadruku, ale nie poprawia treści. Tekst odtwarzamy dokładnie w postaci, w jakiej został przekazany — literówka w nazwisku wejdzie na wydruk razem z resztą danych. Termin realizacji zaczyna biec od akceptacji wizualizacji, a przy przelewie tradycyjnym także od zaksięgowania wpłaty, więc każda kolejna wersja przesuwa datę wysyłki.',
          'Liczbę pozycji porównujemy z nakładem w obu trybach, ale inaczej. W arkuszu rozbieżność zatrzymuje wgranie pliku. W trybie ręcznym konfigurator liczy wypełnione wiersze na bieżąco i sygnalizuje różnicę pod polem tekstowym — nie blokuje jednak zamówienia, bo czasem ta sama treść ma stanąć na wszystkich kopertach.',
        ],
      },
      {
        id: 'czy-lista-wroci',
        heading: 'Czy ta lista wróci przy kolejnej wysyłce',
        paragraphs: [
          'Arkusz jest jedynym trybem, który zostawia dane w postaci nadającej się do ponownego użycia. Przy korespondencji cyklicznej — kwartalnych pismach do klientów, zaproszeniach na kolejną edycję wydarzenia, corocznych podziękowaniach — następne zamówienie zaczyna się od aktualizacji istniejącego pliku, a nie od zbierania listy od zera.',
          'Tryb ręczny takiego pliku nie tworzy. Wpisana treść zostaje przy zamówieniu i widzą ją Państwo w panelu zamówienia, ale przy kolejnej wysyłce trzeba ją wpisać jeszcze raz.',
          'Przy wysyłkach powtarzalnych to argument za arkuszem nawet wtedy, gdy pierwsza tura byłaby wygodniejsza w trybie ręcznym. Nakład pracy ponoszą Państwo raz, a uporządkowana lista obsłuży też każde następne zamówienie.',
        ],
      },
      {
        id: 'wlasna-drukarka',
        heading: 'Drukowanie na kopertach: jak wydrukować adres na własnej drukarce',
        paragraphs: [
          'Przy kilku kopertach wystarczy Word: karta Korespondencja, przycisk Koperty, format DL 110 × 220 mm w opcjach wydruku. Koperty podaje się pojedynczo, przez podajnik ręczny, bo złożony papier ma podwójną grubość i z głównej kasety łatwo się zacina. Pierwszy wydruk warto zrobić na zwykłej kartce przyciętej do wymiaru koperty.',
          'Drukarka biurowa ma dwa ograniczenia. Nie drukuje bielą, więc na czarnej, granatowej czy zielonej kopercie adres będzie niewidoczny. I nie każda przyjmuje papier 115–140 g/m² złożony we dwoje, a limit gramatury podaje jej instrukcja. Przy ciemnym papierze i przy większej liście adresy lepiej zlecić razem z kopertami, od 10 sztuk.',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Lista kontrolna: który tryb wybrać',
        paragraphs: [
          'Poniższe sześć pytań rozstrzyga wybór. Żadne z nich nie jest wiążące — oba tryby prowadzą do tego samego wydruku, więc chodzi wyłącznie o to, która droga będzie krótsza przy Państwa liście.',
        ],
        list: [
          'Czy na kopercie ma stanąć pełny adres? To pytanie o wariant szablonu, nie o tryb — imienną listę też wgrywają Państwo plikiem',
          'Czy lista istnieje już w systemie albo w pliku? Jeśli tak — arkusz',
          'Czy dane powstają dopiero w chwili zamawiania? Jeśli tak — tryb ręczny',
          'Czy listę ma sprawdzić druga osoba przed złożeniem zamówienia? Jeśli tak — arkusz',
          'Czy ta sama wysyłka powtórzy się w kolejnym kwartale? Jeśli tak — arkusz',
          'Czy zaczynają Państwo kopiować dane z innego pliku do pola tekstowego? Wtedy decyzja już zapadła — arkusz',
        ],
      },
    ],
    cta: 'Tryb przekazania danych wybierają Państwo w trzecim kroku konfiguratora, zaraz po włączeniu personalizacji.',
    ctaConfigure: { label: 'Wybierz tryb i wyceń adresowanie', format: 'DL', personalization: true },
    pillar: { href: '/koperty-personalizowane', anchor: 'adresowanie kopert' },
  },
  {
    /* Slug przepisany 15 sierpnia 2026 (content-plan.md poz. 7). Poprzedni
       — `koperty-firmowe-z-nadrukiem-co-przygotowac-przed-zamowieniem` —
       niósł w adresie frazę wspierającą klastra K1, której właścicielem jest
       filar /koperty-z-nadrukiem. Stary adres przekierowuje `next.config.mjs`. */
    slug: 'jak-przygotowac-pliki-do-druku-na-kopertach',
    title: 'Jak przygotować pliki do druku na kopertach',
    lead: 'Jak przygotować plik z logo do druku na kopertach: format wektorowy, krzywe zamiast czcionek, 300 dpi przy grafice i margines od krawędzi koperty.',
    category: 'Poradniki',
    date: '2026-06-28',
    /* 23 września: akapit o grafice na zamknięcie w sekcji o marginesach */
    /* 22 grudnia 2026: nowy opis */
    updated: '2027-01-02',
    readingMinutes: 6,
    colorId: 'bialy',
    format: 'DL',
    /* Kadr z polem nadruku — /images/zastosowania/ciemnozielona-koperta-dl-miejsce-na-logo-1024.webp */
    showcaseFile: 'ciemnozielona-koperta-dl-miejsce-na-logo',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-pliki-do-druku',
    ogImageAlt:
      'Koperta DL w kolorze Butelkowa Zieleń z zaznaczonym polem, w którym drukowane jest logo klienta',
    /* Frazy `koperty z nadrukiem` i `koperty firmowe z nadrukiem` należą do
       filara /koperty-z-nadrukiem. Ten wpis obsługuje wyłącznie intencję
       procesową: jak przygotować plik, żeby przeszedł akceptację za
       pierwszym razem. Zero cen, zero MOQ — to materiał filara oraz
       pozycji 9 i 46 planu. */
    keywords: [
      'pliki do druku na kopertach',
      'przygotowanie logo do druku',
      'logo w krzywych',
      'plik wektorowy do nadruku',
    ],
    intro: `Plik do druku na kopertach przygotowują Państwo w formacie wektorowym — ${VECTOR_LABEL} — o wadze do ${PRINT_FILE_MAX_MB} MB, z czcionkami zamienionymi na krzywe i marginesem ${PRINT_SAFE_MARGIN_MM} mm od krawędzi koperty. Grafikę rastrową przyjmujemy przy ${PRINT_MIN_DPI} dpi w docelowym rozmiarze nadruku. Poniżej rozpisujemy każdy z tych warunków — od rozdzielczości po uwagi dla grafika.`,
    sections: [
      {
        id: 'wektor-czy-raster',
        heading: 'Wektor czy raster — który plik nadaje się do nadruku',
        paragraphs: [
          `Do nadruku na kopertach nadaje się przede wszystkim plik wektorowy: ${VECTOR_LABEL}. Wektor opisuje logo krzywymi, więc ten sam plik zadziała przy nadruku o szerokości 20 mm i przy nadruku na całej szerokości koperty DL ${FORMAT_MAP.DL.dimensions}. Grafikę rastrową — ${RASTER_LABEL} — również przyjmujemy, ale ma ona stałą liczbę pikseli i przy powiększeniu miękną w niej litery oraz cienkie linie.`,
          `Limit techniczny jest wspólny dla obu rodzajów: przyjmujemy do ${PRINT_FILE_MAX_COUNT} plików na zamówienie, każdy o wadze do ${PRINT_FILE_MAX_MB} MB. Plik CDR prosimy przesyłać razem z jego eksportem do PDF — mamy wtedy pewność, że projekt otworzył się u nas dokładnie tak, jak u Państwa grafika.`,
        ],
        list: [
          `Wektory: ${VECTOR_LABEL} — rekomendowane, skalują się bez utraty jakości`,
          `Rastry: ${RASTER_LABEL} — przyjmowane przy ${PRINT_MIN_DPI} dpi w docelowym rozmiarze nadruku`,
          `Limit: ${PRINT_FILE_MAX_COUNT} pliki na zamówienie, do ${PRINT_FILE_MAX_MB} MB każdy`,
          'Logo pobrane ze strony internetowej albo wycięte z sygnatury e-mail zwykle nie spełnia tych warunków',
        ],
      },
      {
        id: 'rozdzielczosc',
        heading: 'Ile pikseli musi mieć logo rastrowe',
        paragraphs: [
          `Grafika rastrowa musi mieć ${PRINT_MIN_DPI} dpi w docelowym rozmiarze nadruku. Przelicznik jest jeden: szerokość nadruku w milimetrach dzielimy przez ${MM_PER_INCH.toString().replace('.', ',')} i mnożymy przez ${PRINT_MIN_DPI}. Logo o szerokości ${LOGO_EXAMPLE_MM} mm wymaga więc pliku o szerokości co najmniej ${LOGO_EXAMPLE_PX} pikseli.`,
          `Liczy się liczba pikseli, a nie wartość „dpi” zapisana w metadanych pliku. Plik o szerokości ${SAMPLE_FILE_PX} pikseli wystarcza na nadruk szeroki na ${SAMPLE_FILE_MM} mm niezależnie od tego, czy opisano go jako 72, czy jako ${PRINT_MIN_DPI} dpi. Przeskalowanie takiego pliku w programie graficznym nie dokłada mu detalu — dokłada piksele wyliczone z sąsiednich.`,
          `Logo pobrane ze strony internetowej ma zwykle ${WEB_LOGO_MIN_PX}–${WEB_LOGO_MAX_PX} pikseli szerokości, co odpowiada nadrukowi o szerokości ${pxToMm(WEB_LOGO_MIN_PX)}–${pxToMm(WEB_LOGO_MAX_PX)} mm. Do niewielkiego znaku w rogu koperty to wystarczy. Do nadruku przez całą szerokość koperty DL — nie.`,
        ],
      },
      {
        id: 'przestrzen-barw',
        logoShotFiles: [
          'biala-koperta-c6-z-logo-kancelarii',
          'blekitna-koperta-c6-z-logo-kliniki',
          'niebieska-koperta-c6-z-logo-biura-rachunkowego',
        ],
        heading: 'Przestrzeń barw: CMYK albo numer Pantone',
        paragraphs: [
          'Plik do druku zapisują Państwo w CMYK albo podają numer koloru Pantone. Logotypy przygotowane pod ekran są zapisane w RGB i przed drukiem trzeba je przeliczyć na CMYK. Część barw RGB nie ma odpowiednika w druku, więc najbardziej nasycone błękity, fiolety i zielenie wychodzą ciemniejsze niż na monitorze.',
          'Jeśli kolor marki jest opisany numerem Pantone, prosimy podać go razem z plikiem. Grafik dobierze wtedy najbliższy odpowiednik i pokaże go na wizualizacji, zanim zamówienie trafi do druku.',
          'Kolor papieru również zmienia odbiór nadruku, bo koperty Envelopes są barwione w masie, a nie powlekane. Na kopertach ciemnych — Czarnej, Granatowej, Butelkowej Zieleni — czytelny jest nadruk jasny, na jasnych odwrotnie. O czytelności logo decyduje kontrast, a nie sam odcień papieru.',
        ],
      },
      {
        id: 'krzywe-i-tlo',
        heading: 'Czcionki na krzywe, logo bez białego tła',
        paragraphs: [
          'Czcionki w pliku wektorowym zamieniają Państwo na krzywe przed wysłaniem. Bez tego plik otworzy się z podmienionym krojem pisma wszędzie tam, gdzie danej czcionki nie ma zainstalowanej. Nazwa firmy zmienia wtedy szerokość i odstępy, a różnicę widać dopiero na wizualizacji.',
          'Logo rastrowe prosimy przesyłać z przezroczystym tłem, czyli w PNG albo WEBP. Plik JPG nie przechowuje przezroczystości i zawsze niesie tło — najczęściej białe. Na kopercie Ecru albo Granatowej biały prostokąt wokół logo będzie widoczny na wydruku.',
          `Jeśli logo ma wersję jednokolorową, warto dołączyć ją jako drugi plik — limit ${PRINT_FILE_MAX_COUNT} plików na zamówienie to przewiduje. Na ciemnym papierze wersja pełnokolorowa z cieniem i gradientem bywa nieczytelna, a wersja jednokolorowa w bieli wygląda na kopercie dokładnie tak, jak na wizualizacji.`,
        ],
      },
      {
        id: 'marginesy',
        heading: `Margines ${PRINT_SAFE_MARGIN_MM} mm i miejsca, w których nie drukujemy`,
        paragraphs: [
          `Nadruk zachowuje minimum ${PRINT_SAFE_MARGIN_MM} mm odstępu od każdej krawędzi koperty. Omijamy też dwa miejsca: linię klejenia i zagięcie klapki. Papier jest tam podwójny albo załamany, więc element przechodzący przez zagięcie deformuje się przy zamykaniu koperty.`,
          'Cała przednia ścianka jest dostępna pod nadruk, bo koperty Envelopes nie mają okienka adresowego. Jeżeli koperta ma być później zaadresowana, prosimy zostawić wolne pole na dane odbiorcy i napisać o tym w uwagach dla grafika.',
          'Logo można też umieścić na zamknięciu, czyli na klapce z tyłu koperty — wtedy przód zostaje w całości na adres. Grafikę na zamknięcie wgrywa się w konfiguratorze osobnym plikiem, z własnymi uwagami dla grafika, a układ obu stron widać na jednej wizualizacji przed drukiem.',
          'Warto sprawdzić, czy plik nie ma własnego marginesu. Logo wyeksportowane z prezentacji albo z dokumentu bywa otoczone pustym obszarem, który liczy się do wymiaru pliku — nadruk wychodzi wtedy mniejszy, niż wynikałoby z podanej szerokości.',
        ],
      },
      {
        id: 'uwagi-dla-grafika',
        heading: 'Co wpisać w polu „Uwagi dla grafika”',
        paragraphs: [
          'Pole „Uwagi dla grafika” otwiera się w trzecim kroku konfiguratora, razem z wgrywaniem plików. To miejsce na decyzje, których nie widać w samym pliku: kolor nadruku, jego położenie na kopercie i szerokość w milimetrach.',
          'Uwagi zapisujemy przy zamówieniu — widzą je Państwo w panelu zamówienia razem z plikiem, a grafik dostaje je w komplecie z konfiguracją. Im konkretniejszy opis, tym mniej wersji wizualizacji trzeba odrzucić.',
        ],
        list: [
          'Kolor nadruku — na przykład „logo w bieli” albo numer Pantone',
          'Położenie — „lewy górny róg przedniej ścianki”, „wyśrodkowane w poziomie”',
          `Szerokość nadruku w milimetrach — na przykład „logo ${LOGO_EXAMPLE_MM} mm szerokości”`,
          'Elementy z pliku, których nie drukujemy — hasło reklamowe, ramka, adres strony',
          'Numer wcześniejszego zamówienia, jeśli nadruk ma wyglądać identycznie jak poprzednio',
        ],
      },
      {
        id: 'akceptacja',
        heading: 'Wizualizacja to ostatni moment na korektę',
        paragraphs: [
          'Po złożeniu zamówienia z nadrukiem grafik Envelopes przygotowuje wizualizację koperty z Państwa logo i przesyła ją e-mailem. Zamówienie czeka w statusie „Czeka na akceptację”, a do druku kierujemy wyłącznie wersję zatwierdzoną. Uwagi zgłaszają Państwo w tym samym widoku, a grafik przygotowuje kolejną wersję.',
          'Termin realizacji zaczyna biec od akceptacji wizualizacji — a przy płatności przelewem także od zaksięgowania wpłaty. Plik przygotowany według powyższych zasad przechodzi ten etap w jednej wersji. Plik wymagający poprawek nie wydłuża samego druku, tylko czas wymiany korespondencji przed drukiem.',
        ],
      },
      {
        id: 'checklista',
        heading: 'Lista kontrolna przed wgraniem pliku',
        paragraphs: [
          'Przed wgraniem pliku do konfiguratora warto sprawdzić osiem punktów. Komplet z tej listy oznacza, że wizualizacja wróci do Państwa do akceptacji bez pytań uzupełniających.',
        ],
        list: [
          `Plik wektorowy (${VECTOR_LABEL}) albo raster ${RASTER_LABEL} w ${PRINT_MIN_DPI} dpi w docelowym rozmiarze`,
          `Waga do ${PRINT_FILE_MAX_MB} MB, maksymalnie ${PRINT_FILE_MAX_COUNT} pliki na zamówienie`,
          'Czcionki zamienione na krzywe',
          'Kolory w CMYK albo podany numer Pantone',
          'Przezroczyste tło przy logo rastrowym — PNG lub WEBP, nie JPG',
          `Zapas ${PRINT_SAFE_MARGIN_MM} mm od każdej krawędzi koperty`,
          'Wersja jednokolorowa logo, jeśli koperta jest ciemna',
          'Uwagi dla grafika: kolor nadruku, położenie i szerokość w milimetrach',
        ],
      },
    ],
    cta: 'Plik z logo wgrywają Państwo w trzecim kroku konfiguratora, razem z uwagami dla grafika.',
    ctaConfigure: { label: 'Wgraj plik i wyceń nadruk', format: 'DL', print: true },
    pillar: { href: '/koperty-z-nadrukiem', anchor: 'koperty z nadrukiem' },
  },
  {
    /* content-plan.md poz. 12 — treść wspierająca filar F5 (`/`), cel RUCH.
       Fraza główna: `kolory kopert`. Zmiana formatu na Supporting article
       obsługujący dobór odcienia do marki i identyfikacji wizualnej.

       Rozgraniczenie: Filar `/` (strona główna) prezentuje fizyczną paletę
       kolorów, tabelę gramatur oraz obsługuje zapytanie "koperty kolorowe"
       i "koperty ozdobne". Strony kolorów z Fazy 3 obsługują precyzyjne frazy
       (np. "czarne koperty z logo"). Ten wpis odpowiada na pytania decyzyjne
       dotyczące tego, jaki kolor pasuje do wizerunku firmy i czy nadruk
       będzie na nim czytelny. */
    slug: 'paleta-19-kolorow-jak-wybrac-odcien',
    title: 'Jaki kolor koperty wybrać do logo i okazji',
    lead: 'Jaki kolor koperty wybrać do logo i okazji: 19 odcieni w sześciu rodzinach, ciemne i jasne tło pod nadruk, mat albo perła i pięć pytań na koniec.',
    category: 'Poradniki',
    date: '2026-08-20',
    /* Odnośnik do poz. 20 w sekcji o odcieniach jasnych */
    /* 22 grudnia 2026: nowy tytuł i opis, sekcja o kolorach mocnych i ziemistych, linki do ośmiu odcieni */
    updated: '2027-01-02',
    readingMinutes: 5,
    colorId: 'czarny',
    format: 'DL',
    showcaseFile: 'czarna-koperta-dl-nadruk-zaproszenie',
    ogImageSlug: 'blog-paleta-19-kolorow',
    ogImageAlt: 'Czarna koperta DL z białym nadrukiem zaproszenia obok czarnej klapki innej koperty',
    keywords: [
      'jaki kolor koperty wybrać',
      'kolory kopert',
      'jak wybrać kolor koperty',
      'kolor koperty do logo',
    ],
    intro: `Kolor koperty to decyzja o tle, na którym wydrukowane zostanie Państwa logo. W ofercie Envelopes znajduje się 19 odcieni papieru ozdobnego o gramaturze od 115 do 140 g/m². Ponieważ każda koperta DL z naszej palety kosztuje dokładnie tyle samo — 2,58 zł brutto za sztukę — o kolorze decydują dwie rzeczy: logo i okazja. Jasny papier przyjmie znak wielobarwny, na ciemnym lepiej wygląda jeden jasny kolor. Poniżej jest podział palety i podpowiedzi dla branż oraz uroczystości.`,
    sections: [
      {
        id: 'podzial-palety',
        heading: 'Jak podzielona jest paleta 19 kolorów kopert ozdobnych',
        paragraphs: [
          'Paleta ma 19 odcieni w sześciu rodzinach. Najpierw wybiera się rodzinę pasującą do logo, potem jeden z dwóch do pięciu odcieni w jej obrębie.',
          'Większość oferty to papiery całkowicie matowe, barwione w masie — oznacza to, że barwnik znajduje się w całej grubości arkusza, a nie tylko na jego powierzchni. Dzięki temu krawędzie koperty nie są białe, co jest charakterystyczne dla masowego druku offsetowego.',
          'Poza matami paleta obejmuje trzy odcienie z wykończeniem powierzchniowym: Złoty z połyskiem metalicznym oraz Srebrną Perłową i Białą Perłową o delikatnym, chłodnym połysku.',
        ],
        table: {
          caption: 'Podział palety 19 kolorów kopert ozdobnych w ofercie Envelopes',
          head: ['Rodzina kolorów', 'Odcienie w ofercie', 'Charakter i najczęstsze zastosowania'],
          rows: [
            ['Szarości i Czernie', 'Czarny, Szara', 'Nowoczesny minimalizm, technologia, motoryzacja, kancelarie'],
            ['Niebieskie', 'Granatowy, Niebieski, Jeansowy, Błękitna', 'Biznes korporacyjny, edukacja, prawo, finanse i doradztwo'],
            ['Zielenie', 'Butelkowa Zieleń, Matcha, Zielony', 'Ekologia, rolnictwo, hotele w naturze, branża beauty i spa'],
            ['Róże i Czerwienie', 'Czerwony, Różowa', 'Moda, kosmetyka, florystyka, restauracje, hotele i święta'],
            ['Żółte i Ziemiste', 'Żółta, Szarobrązowy (Taupe), Eko', 'Agencje kreatywne, nieruchomości, budownictwo, palarnie kawy'],
            ['Perłowe i Jasne', 'Złoty, Srebrna Perłowa, Biała Perłowa, Ecru, Biały', 'Śluby, uroczystości, medycyna estetyczna, jubilerzy i detal'],
          ],
        },
      },
      {
        id: 'ciemne-kolory',
        logoShotFiles: [
          'granatowa-koperta-dl-z-logo-kancelarii',
          'ciemnozielona-koperta-dl-z-logo-fotografa',
          'czarna-koperta-dl-ze-zlotym-logo-agencji-eventowej',
        ],
        heading: 'Ciemne koperty z jasnym nadrukiem',
        paragraphs: [
          'Wybór ciemnej koperty — takiej jak [Czarny](/koperty/czarny), [Granatowy](/koperty/granatowy) czy [Butelkowa Zieleń](/koperty/ciemnozielony) — dobrze znosi transport, bo nie widać na niej drobnych zabrudzeń, i odróżnia się od białej poczty na biurku odbiorcy.',
          'Decyzja o ciemnej kopercie wymusza jednak określoną technikę znakowania. Farby CMYK położone wprost na ciemnym papierze znikają, dlatego pod grafiką drukujemy białą warstwę. Logo może być wtedy białe, złote albo kolorowe, tylko o ton jaśniejsze niż na białej kopercie. Złoty kolor powstaje z farb CMYK i jest matowy.',
          'To rozwiązanie idealne dla marek z ustabilizowaną, minimalistyczną identyfikacją wizualną, dla których wyrazisty kontrast bieli na ciemnym tle jest przedłużeniem logotypu.',
        ],
      },
      {
        id: 'jasne-kolory',
        logoShotFiles: [
          'biala-koperta-dl-z-logo-biura-rachunkowego',
          'ecru-koperta-c6-z-logo-hotelu',
          'rozowa-koperta-c6-z-logo-salonu-spa',
        ],
        heading: 'Jasne i pastelowe koperty ozdobne — kiedy liczy się wielobarwność',
        paragraphs: [
          'Jeśli logotyp Państwa firmy składa się z kilku kolorów, które muszą zostać precyzyjnie odwzorowane na wydruku, najbezpieczniejszym wyborem są odcienie jasne. [Biały](/koperty/bialy), [Ecru](/koperty/ecru) czy [Biała Perłowa](/koperty/biala-perlowa) przyjmują nadruk w pełnym kolorze bez wpływu na odcień pigmentu.',
          'Papiery pastelowe — takie jak [Błękitna](/koperty/jasnoniebieska), [Różowa](/koperty/rozowa), [Matcha](/koperty/matcha) czy [Jasnozielony](/koperty/jasnozielony) — stanowią kompromis. Dodają do przesyłki unikalny kolor marki, a jednocześnie pozostają na tyle jasne, że czarny lub bardzo ciemny nadruk firmowy jest na nich doskonale czytelny.',
          'Taka paleta sprawdza się znakomicie w branży medycznej, edukacyjnej, w salonach kosmetycznych oraz przy wysyłce zaproszeń i bonów podarunkowych. Dobór odcienia pod konkretny bon — do branży i do okazji — rozpisujemy w poradniku [koperta ozdobna na voucher](/blog/koperta-ozdobna-na-voucher-jaki-format-i-kolor).',
        ],
      },
      {
        id: 'mocne-i-ziemiste',
        logoShotFiles: [
          'zolta-koperta-dl-z-logo-biura-nieruchomosci',
          'eko-koperta-dl-z-logo-salonu-fryzjerskiego',
          'czerwona-koperta-dl-z-logo-restauracji',
        ],
        heading: 'Kolory mocne i ziemiste: czerwień, żółć, szarość, brąz',
        paragraphs: [
          'Kolory nasycone wybiera się dla okazji. [Czerwone koperty](/koperty/czerwony) pasują do życzeń świątecznych i voucherów do restauracji, [żółte](/koperty/zolta) do wysyłek, które mają wyjść na wierzch stosu, a [niebieskie](/koperty/niebieski) do firm, które mają ten kolor w znaku.',
          'Odcienie ziemiste są spokojniejsze i nie konkurują z logo. [Koperty eko](/koperty/eko) z brązowego papieru kraftowego pokazują surowiec, [szare](/koperty/szara) pasują do technologii i architektury, a [taupe](/koperty/taupe) ma najgrubszy papier w palecie, 140 g/m².',
          'Na żółtym, szarym i kraftowym papierze najczytelniejszy jest czarny znak. Na czerwonym działa i czerń, i biel, więc o wyborze decyduje okazja: czerń wygląda technicznie, biel świątecznie.',
        ],
      },
      {
        id: 'kolory-perlowe',
        logoShotFiles: [
          'zlota-koperta-c6-z-logo-salonu-spa',
          'srebrna-perlowa-koperta-dl-z-logo-biura-nieruchomosci',
          'biala-perlowa-koperta-k4-z-logo-salonu-spa',
        ],
        heading: 'Wykończenie perłowe a matowe barwienie w masie',
        paragraphs: [
          'Trzy z naszych 19 odcieni — [Złoty](/koperty/zloty), [Srebrna Perłowa](/koperty/srebrna-perlowa) i Biała Perłowa — posiadają wykończenie powierzchniowe, które odbija światło. To papiery, które „pracują" pod kątem i dodają projektowi trójwymiarowości.',
          'Matowe papiery barwione w masie absorbują światło i sprawiają wrażenie bardziej surowych, namacalnych i organicznych w dotyku. Wybór między perłą a matem jest pytaniem o to, czy przesyłka ma kojarzyć się z elegancją klasyczną, czy z nowoczesnym minimalizmem.',
          'Wykończenie koperty nie wpływa na koszty. Wszystkie 19 kolorów objęte jest jednolitą stawką 2,58 zł brutto za kopertę DL.',
        ],
      },
      {
        id: 'podsumowanie',
        heading: 'Lista kontrolna przy wyborze koloru koperty ozdobnej',
        paragraphs: [
          'Poniższe pięć pytań pozwoli błyskawicznie zawęzić paletę 19 kolorów do tego jednego, właściwego odcienia.',
        ],
        list: [
          'Czy nadruk ma być jednokolorowy (biały/czarny), czy pełnokolorowy?',
          'Czy kolorystyka przesyłki ma współgrać z kolorami w księdze znaku marki?',
          'Czy koperta ma się odróżniać od reszty poczty (tło ciemne albo nasycone), czy pasować do papieru firmowego (jasne)?',
          'Czy papier ma posiadać połysk (perła/metalik), czy być całkowicie matowy?',
          'Czy nadruk zdoła przebić się kontrastem, jeśli wybiorą Państwo papier pastelowy?',
        ],
      },
    ],
    cta: 'Pełną paletę 19 odcieni mogą Państwo sprawdzić w naszym konfiguratorze. Zaczynamy od klasycznej czerni.',
    ctaConfigure: { label: 'Sprawdź czarne koperty DL', format: 'DL', color: 'czarny' },
    pillar: { href: '/', anchor: 'koperty ozdobne' },
  },
  {
    /* content-plan.md poz. 13 — treść wspierająca filar K4 (`/koperty-dl`), cel GEO. 
       Rozgraniczenie z filarem F3: ten wpis obsługuje intencję decyzyjną dotyczącą wyboru między oknem a jego brakiem, podczas gdy filar po prostu podaje fakt, że cała oferta jest bez okienka. */
    slug: 'koperty-bez-okienka-kiedy-je-wybrac',
    title: 'Koperty bez okienka — kiedy je wybrać',
    lead: 'Koperty bez okienka: kiedy zostawiają więcej miejsca na logo i lepiej chronią treść listu, a kiedy przy setkach faktur szybsza jest koperta z okienkiem.',
    category: 'Poradniki',
    date: '2026-08-21',
    /* Odnośnik do LP kancelaryjnej (poz. 17) w sekcji o poufności,
       a od 14 września — do LP biur rachunkowych (poz. 21) w sekcji
       o powierzchni nadruku, która wymienia tę branżę z nazwy */
    /* 22 grudnia 2026: nowy opis, ton i odnośniki */
    updated: '2026-12-22',
    readingMinutes: 5,
    colorId: 'biala-perlowa',
    format: 'DL',
    showcaseFile: 'biala-perlowa-koperta-dl-gladka-przod-i-tyl',
    ogImageSlug: 'blog-koperty-bez-okienka',
    ogImageAlt: 'Biała perłowa koperta DL bez okienka adresowego na drewnianym blacie',
    keywords: [
      'koperty bez okienka',
      'koperty dl bez okienka',
      'kiedy koperty bez okienka',
      'koperty firmowe gładkie',
    ],
    intro: `Cała oferta kopert Envelopes składa się z kopert gładkich — bez okienka adresowego i bez wewnętrznego szarego poddruku. Brak przezroczystego foliowego okna wymusza zewnętrzny nadruk danych adresata lub personalizację całej partii. Rezygnacja z okienka nie jest brakiem technicznym, lecz świadomą decyzją. Wybór jednolitego frontu koperty wpływa na bezpieczeństwo, estetykę korespondencji oficjalnej i pozwala na umieszczenie firmowego nadruku w dowolnym miejscu. Poniżej analizujemy, w których sytuacjach okienko ułatwia pracę, a kiedy staje się barierą estetyczną.`,
    sections: [
      {
        id: 'estetyka',
        heading: 'Kiedy koperta bez okienka wygląda lepiej',
        paragraphs: [
          'Koperta bez okienka to tradycyjna forma listu oficjalnego. Okienko kojarzy się z fakturą albo wezwaniem do zapłaty, więc zaproszenie, umowa czy podziękowanie w takiej kopercie wygląda jak rachunek.',
          'W pismach kancelarii i w zaproszeniach liczy się też dyskrecja: z zewnątrz widać tylko nadawcę i adresata. Front bez foliowej wstawki jest jednolity, dlatego kolor papieru widać na całej kopercie.',
          'Decyzja o rezygnacji z okienka natychmiast przesuwa przesyłkę do kategorii listu oficjalnego, zanim jeszcze odbiorca zdąży rozerwać klapkę zamykającą.',
        ],
      },
      {
        id: 'poufność',
        heading: 'Brak okienka adresowego zapewnia poufność przesyłki',
        paragraphs: [
          'Koperty z okienkiem niosą jedno stałe ryzyko dla bezpieczeństwa: możliwość przesunięcia zawartości w transporcie. Pismo, które w trakcie dostawy osunie się wewnątrz koperty, może odsłonić przez foliowe okienko poufne informacje z treści dokumentu — kwoty z faktury lub warunki umowy handlowej.',
          'Koperty bez okienka z grubego papieru barwionego w masie likwidują to zagrożenie. Nawet jeśli wkładka swobodnie przesuwa się w środku, z zewnątrz zawsze widać tylko jednolitą płaszczyznę nieprzezroczystego materiału. To kluczowa kwestia przy przesyłaniu aktów notarialnych, umów inwestycyjnych oraz dokumentacji pracowniczej. Pisma, które kancelaria wysyła najczęściej, i dobór koloru koperty do nich rozpisujemy na stronie [koperty dla kancelarii](/koperty-dla-kancelarii).',
          'W obrocie nieruchomościami ta sama ścianka osłania cenę transakcji, numer księgi wieczystej i dane nabywcy — w komplecie, który zwykle nie jedzie pocztą, tylko przechodzi z rąk do rąk przy podpisaniu umowy albo po wyjściu od notariusza. Etapy, na których koperta jest w tej branży potrzebna, zebraliśmy na stronie [koperty dla biur nieruchomości](/koperty-dla-nieruchomosci).',
        ],
      },
      {
        id: 'powierzchnia-nadruku',
        heading: 'Pełna przednia ścianka pod własny nadruk firmowy',
        paragraphs: [
          'Brak wyciętego otworu oznacza, że cała przednia ścianka koperty pozostaje dostępna pod projekt graficzny. W standardowej kopercie z okienkiem, prawy dolny róg jest zablokowany, co wymusza kompromisy przy pozycjonowaniu logotypu i haseł reklamowych.',
          'Gładka koperta uwalnia proces projektowy — pozwala na umieszczenie logo centralnie, na równym marginesie, a nawet na powiększenie grafiki. Taka przestrzeń jest szczególnie istotna w kreowaniu wizerunku biur rachunkowych i agencji marketingowych, gdzie estetyka przesyłki stanowi przedłużenie identyfikacji wizualnej. Kalendarz wysyłek w roku obrotowym i dobór odcienia neutralnego rozpisujemy na stronie [koperty dla biur rachunkowych](/koperty-dla-biur-rachunkowych).',
        ],
      },
      {
        id: 'adresowanie-i-personalizacja',
        heading: 'Jak adresować koperty, gdy brakuje okienka',
        paragraphs: [
          'Jeżeli adres nie jest widoczny z dokumentu umieszczonego w środku, dane odbiorcy muszą zostać nadrukowane bezpośrednio na zewnętrznej płaszczyźnie koperty (zobacz [wzór rozmieszczenia danych adresowych](/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor)). Zamiast składać dokument pod ścisłe okno i pilnować równego gięcia, zlecają Państwo personalizację całej korespondencji już na etapie zamówienia opakowań.',
          'Przekazują Państwo arkusz z listą odbiorców w formularzu konfiguratora, a w efekcie otrzymują zapas kopert od razu zadrukowanych i gotowych do włożenia pism. Personalizacja imienna lub pełny nadruk adresowy kosztują dodatkowo 2,99 zł brutto za sztukę i zwalniają Państwa zespół z ręcznego wypisywania czy naklejania nieestetycznych etykiet.',
        ],
      },
      {
        id: 'kiedy-koperta-gladka',
        heading: 'Zestawienie: kiedy koperta gładka, a kiedy okienkowa',
        paragraphs: [
          'Wybór opiera się na porównaniu wygody przy masowej wysyłce z jakością wizualną przesyłek dedykowanych.',
        ],
        table: {
          caption: 'Porównanie zastosowań kopert bez okienka i kopert z okienkiem',
          head: ['Sytuacja wysyłkowa', 'Koperta bez okienka (gładka)', 'Koperta z okienkiem'],
          rows: [
            [
              'Korespondencja zarządów i pism prawnych',
              'Rekomendowana, z zewnątrz widać tylko nadawcę i adresata',
              'Kojarzona negatywnie, z wezwaniami masowymi',
            ],
            [
              'Zagrożenie ujawnieniem treści przy przesunięciu papieru',
              'Całkowicie zamknięta powierzchnia gwarantuje dyskrecję',
              'Wymaga bezwzględnie dopasowanego zgięcia wkładki',
            ],
            [
              'Duży i skomplikowany nadruk firmowy',
              'Brak ograniczeń pozycjonowania na froncie',
              'Okienko zajmuje i blokuje spory fragment przedniej ściany',
            ],
            [
              'Masowe wysyłki setek faktur miesięcznie',
              'Uciążliwa, wymaga sprawdzania czy odpowiedni list trafił do koperty z odpowiednim adresem',
              'Wysoce efektywna, pismo adresuje samo siebie na froncie',
            ],
          ],
        },
      },
    ],
    cta: 'Wszystkie nasze koperty DL są bez okienka i bez szarego poddruku. Kolor i ilość wybierają Państwo w konfiguratorze.',
    ctaConfigure: { label: 'Sprawdź wymiary i dostępne kolory kopert', format: 'DL' },
    pillar: { href: '/koperty-dl', anchor: 'koperty dl' },
  },
  {
    /* content-plan.md poz. 14 — wpis wspierający filar K2, przepisany
       22 grudnia 2026. Właściciel fraz informacyjnych o adresowaniu listu
       (`jak zaadresować kopertę`, `adresowanie koperty wzór`); usługa
       `adresowanie kopert` należy do filara /koperty-personalizowane,
       a podpis na kopercie okolicznościowej — do wpisu `jak-podpisac-koperte`.

       Źródło liczb: „Zasady poprawnego adresowania i oznakowania przesyłek
       listowych", Poczta Polska, wersja z września 2025. Wymiary pól na
       kopercie DL są wyliczone z tych zasad: 110 − 40 − 15 = 55 mm wysokości
       i 140 − 15 = 125 mm szerokości pola adresowego. Dokument nie mówi nic
       o kolorze koperty — zdania o czytelności na ciemnym papierze to nasza
       praktyka z druku i tak są napisane. */
    slug: 'jak-zaadresowac-koperte-wysylana-przez-firme-wzor',
    title: 'Jak zaadresować kopertę — wzór dla firmy i urzędu',
    lead: 'Jak zaadresować kopertę do osoby, firmy i urzędu: wzór z układem pól, marginesami i kolejnością wierszy według zasad Poczty Polskiej.',
    category: 'Poradniki',
    date: '2026-08-22',
    updated: '2026-12-22',
    readingMinutes: 6,
    colorId: 'niebieski',
    format: 'DL',
    showcaseFile: 'niebieska-koperta-dl-personalizacja-odreczna',
    imageVariant: 'personalizacja',
    ogImageSlug: 'blog-wzor-adresowania',
    ogImageAlt: 'Niebieska koperta DL z odręczną personalizacją imienną na drewnianym stole',
    keywords: [
      'jak zaadresować kopertę',
      'adresowanie koperty wzór',
      'adresowanie koperty do firmy',
      'jak zaadresować kopertę do urzędu',
      'gdzie adresat na kopercie',
      'gdzie nadawca na kopercie',
    ],
    intro:
      'Jak zaadresować kopertę: adres nadawcy wpisuje się w lewym górnym rogu, a adres adresata w prawej dolnej części. Prawy górny róg zostaje na znaczek, a dolny pas o wysokości 15 mm musi być pusty. Poniżej jest wzór z podziałem na wiersze, wymiary pól na kopercie DL oraz przykłady dla osoby prywatnej, firmy i urzędu. Liczby pochodzą z zasad adresowania przesyłek listowych Poczty Polskiej.',
    sections: [
      {
        id: 'wzor-adresowania',
        heading: 'Wzór adresowania koperty: co wpisać i gdzie',
        paragraphs: [
          'Koperta ma cztery pola, a każde ma swoje miejsce: nadawca po lewej u góry, opłata po prawej u góry, adresat po prawej na dole i pusty pas przy dolnej krawędzi. Adres wpisuje się na stronie bez klapki i bez sklejeń, równolegle do dłuższej krawędzi.',
          'Dane nadawcy nie są ozdobą. Bez nich poczta nie ma dokąd odesłać listu, którego nie udało się doręczyć.',
          'Koperta z prezentem wręczana do ręki adresu nie potrzebuje. Wzory na komunię, chrzest i urodziny są w poradniku [jak podpisać kopertę](/blog/jak-podpisac-koperte).',
        ],
        table: {
          caption: 'Pola na stronie adresowej koperty według zasad Poczty Polskiej',
          head: ['Pole', 'Gdzie na kopercie', 'Co się w nim znajduje'],
          rows: [
            ['Nadawca', 'Lewy górny róg', 'Nazwa, adres z kodem pocztowym, ewentualnie logo firmy'],
            ['Znaczek albo znak opłaty', 'Prawy górny róg, 74 × 40 mm', 'Tylko opłata pocztowa'],
            ['Adresat', 'Prawa dolna część, co najmniej 40 mm od górnej krawędzi', 'Pełny adres z kodem pocztowym'],
            ['Miejsce informacyjne', 'Lewa część, pod adresem nadawcy', 'Adres strony, grafika, oznaczenie „Priorytet” albo „R”'],
            ['Strefa kodowa', 'Pas 15 mm przy dolnej krawędzi', 'Nic. To miejsce na kod kreskowy poczty'],
          ],
        },
      },
      {
        id: 'przyklady',
        heading: 'Jak zapisać adres: osoba prywatna, firma, urząd',
        paragraphs: [
          'Kolejność wierszy jest stała: najpierw imię i nazwisko albo pełna nazwa, potem ulica z numerem, na końcu kod pocztowy z miejscowością. Nazwę miejscowości pisze się wielkimi literami, bez podkreślenia, a kod stoi po jej lewej stronie.',
          'Numer mieszkania w oficjalnym wzorze ma postać „26A m 14”. W miejscowości bez ulic zamiast ulicy wpisuje się nazwę miejscowości i numer domu. Wszystkie wiersze wyrównuje się do lewej.',
        ],
        table: {
          caption: 'Przykłady zapisu adresu dla osoby prywatnej, firmy i urzędu',
          head: ['Wiersz', 'Osoba prywatna', 'Firma', 'Urząd'],
          rows: [
            ['1', 'Janina Nowak', 'Przykład Meble sp. z o.o.', 'Urząd Miasta w Przykładowie'],
            ['2', 'ul. Podleśna 26A m 14', 'Janina Nowak, dział zakupów', 'Wydział Spraw Obywatelskich'],
            ['3', '00-000 PRZYKŁADOWO', 'ul. Fabryczna 8', 'ul. Rynek 1'],
            ['4', 'nie dotyczy', '00-000 PRZYKŁADOWO', '00-000 PRZYKŁADOWO'],
          ],
        },
      },
      {
        id: 'marginesy',
        heading: 'Jakie marginesy zostawić na kopercie DL',
        paragraphs: [
          'Na kopercie DL o wymiarach 110 × 220 mm na adres odbiorcy zostaje prostokąt 125 × 55 mm. Zaczyna się 40 mm od górnej krawędzi i kończy 15 mm od prawej oraz 15 mm od dolnej.',
          'Wokół samego adresu powinno zostać po 10 mm wolnego miejsca, a z prawej strony 15 mm. Druk ma mieć litery wysokie na co najmniej 2 mm. Odstęp między wierszami to od 20 do 50 procent wysokości czcionki, więc adres tworzy zwarty blok, a nie cztery luźne linijki.',
          'Przechylenie bloku adresowego nie może przekroczyć 5 stopni. Przy naklejanych etykietach to najłatwiejszy błąd, bo etykietę przykleja się od ręki.',
        ],
        table: {
          caption: 'Marginesy i wymiary pól adresowych na kopercie DL 110 × 220 mm',
          head: ['Odległość albo wymiar', 'Wartość'],
          rows: [
            ['Adresat od górnej krawędzi', 'co najmniej 40 mm (tolerancja 2 mm)'],
            ['Adresat od prawej krawędzi', 'co najmniej 15 mm'],
            ['Adresat od dolnej krawędzi', 'co najmniej 15 mm'],
            ['Początek pola adresowego', 'najwyżej 140 mm od prawej krawędzi'],
            ['Wolne miejsce wokół adresu', '10 mm, z prawej strony 15 mm'],
            ['Wysokość liter w druku', 'co najmniej 2 mm'],
          ],
        },
      },
      {
        id: 'firma-i-urzad',
        heading: 'Adresowanie koperty do firmy, do urzędu i do rąk własnych',
        paragraphs: [
          'W liście do firmy bezpieczniejsza jest pełna nazwa w pierwszym wierszu, a osoba albo dział w drugim. Samo nazwisko nie wystarczy: w biurowcu z kilkunastoma najemcami nikt nie wie, u kogo ta osoba pracuje. Nazwę podaje się razem z formą prawną, bo dwie spółki pod jednym adresem często różnią się tylko nią.',
          'W liście do urzędu pierwszy wiersz to pełna nazwa instytucji bez skrótu, drugi to wydział. Numer sprawy, jeżeli go Państwo znają, lepiej podać w piśmie, a na kopercie najwyżej w lewej części, pod adresem nadawcy.',
          'Dopisek „do rąk własnych” umieszcza się przy nazwisku osoby, która ma otworzyć list. W zwykłym liście to prośba do odbiorcy, a nie gwarancja. Jeżeli potrzebny jest dowód doręczenia, wybiera się list polecony z potwierdzeniem odbioru.',
        ],
      },
      {
        id: 'logo-na-kopercie',
        heading: 'Gdzie umieścić logo na kopercie, która pojedzie pocztą',
        paragraphs: [
          'Logo nadawcy może stać w lewym górnym rogu, razem z adresem, albo niżej po lewej stronie. Na kopercie DL to pas o szerokości 80 mm na lewo od pola adresowego. Prawa dolna część zostaje wtedy wolna na adresata.',
          'Duży znak na środku koperty wygląda dobrze przy wręczaniu, ale na poczcie zajmuje miejsce adresu. Grafikę w polu adresowym zasady dopuszczają tylko wtedy, gdy od adresu dzieli ją co najmniej 10 mm. Położenie logo widzą Państwo na wizualizacji, zanim [koperty z nadrukiem](/koperty-z-nadrukiem) trafią do druku.',
        ],
      },
      {
        id: 'adresowanie-reczne-czy-nadruk',
        heading: 'Adres pisany ręcznie, etykieta czy nadruk',
        paragraphs: [
          'Kilka listów najszybciej zaadresować długopisem, drukowanymi literami. Przy piśmie odręcznym zasady stawiają jeden warunek: litery i cyfry nie mogą na siebie zachodzić.',
          'O czytelności decyduje też papier. Na jasnych, matowych kopertach widać zwykły długopis, na czarnej, granatowej czy butelkowozielonej potrzebny jest jasny druk. Przepisy pocztowe o kolorze koperty nie mówią, więc to rada z naszej praktyki, a nie wymóg.',
          'Przy większej wysyłce adresy drukujemy wprost na kopertach, od 10 sztuk, z listy przesłanej w arkuszu. Nadruk odtwarza dane dokładnie tak, jak stoją w pliku, dlatego przed wysłaniem warto listę przejrzeć. Prowadzi przez to poradnik o [kopertach z imieniem i nazwiskiem](/blog/koperty-z-imieniem-i-nazwiskiem-jak-przygotowac-liste), a wybór między arkuszem a wpisaniem danych z klawiatury opisuje [adresowanie kopert z arkusza czy ręcznie](/blog/adresowanie-kopert-z-arkusza-czy-recznie).',
        ],
      },
      {
        id: 'najczestsze-bledy',
        heading: 'Najczęstsze błędy w adresowaniu kopert',
        paragraphs: ['Większość zwrotów bierze się z kilku powtarzalnych pomyłek. Przed wysyłką wystarczy sprawdzić sześć rzeczy.'],
        list: [
          'Kod pocztowy pasuje do ulicy, a nie tylko do miasta. W dużych miastach kody zmieniają się co kilka ulic',
          'Nadawca i adresat nie są zamienieni miejscami',
          'Nazwa firmy jest pełna, z formą prawną',
          'Numer mieszkania albo lokalu jest podany, nie tylko numer budynku',
          'Pas 15 mm przy dolnej krawędzi jest pusty, bez logo i bez adresu strony',
          'Wiersze są wyrównane do lewej, a nie wyśrodkowane',
        ],
      },
    ],
    faq: {
      heading: 'Najczęstsze pytania o adresowanie kopert',
      items: [
        {
          question: 'Gdzie na kopercie wpisać nadawcę, a gdzie adresata?',
          answer:
            'Nadawcę wpisuje się w lewym górnym rogu, a adresata w prawej dolnej części koperty, co najmniej 40 mm od górnej krawędzi i 15 mm od prawej. Prawy górny róg jest zarezerwowany na znaczek.',
        },
        {
          question: 'Czy nazwę miasta na kopercie pisze się wielkimi literami?',
          answer:
            'Tak. Zasady Poczty Polskiej mówią o nazwie miejscowości zapisanej wielkimi literami i bez podkreślenia. Kod pocztowy stoi po lewej stronie nazwy, w układzie XX-XXX.',
        },
        {
          question: 'Jak zapisać numer mieszkania na kopercie?',
          answer:
            'W oficjalnym wzorze Poczty Polskiej numer mieszkania stoi po literze „m”, na przykład „ul. Podleśna 26A m 14”. Numer budynku i numer mieszkania muszą być podane oba, w tym samym wierszu co ulica.',
        },
        {
          question: 'Jak zaadresować kopertę za granicę?',
          answer:
            'Układ pól jest taki sam jak w liście krajowym. W ostatnim wierszu adresu dopisuje się nazwę kraju przeznaczenia po polsku. Kod pocztowy i nazwę miejscowości podaje się w zapisie, którego używa kraj odbiorcy.',
        },
        {
          question: 'Czy na kopercie można umieścić reklamę albo kod QR?',
          answer:
            'Można. Miejscem na dodatkowe napisy i grafikę jest lewa część koperty, pod adresem nadawcy. Kod QR może stać także w polu adresowym, jeżeli od adresu odbiorcy dzieli go co najmniej 10 mm. Pas 15 mm przy dolnej krawędzi musi zostać pusty.',
        },
      ],
    },
    cta: 'Listę odbiorców drukujemy wprost na kopertach DL, od 10 sztuk. Układ adresu akceptują Państwo na wizualizacji.',
    ctaConfigure: { label: 'Zamów koperty DL z adresami', format: 'DL', personalization: true },
    pillar: { href: '/koperty-personalizowane', anchor: 'personalizowane koperty' },
  },
  {
    /* content-plan.md poz. 15 — trzecia treść wspierająca filar K2.
       Właściciel frazy `koperty z imieniem i nazwiskiem` (keywords.md, K2).
       Filar zostaje przy `personalizowane koperty` i `adresowanie kopert`.

       Rozgraniczenie w klastrze (granica z 16 sierpnia 2026). Filar
       /koperty-personalizowane podaje **specyfikację arkusza** — kolumny,
       pola wymagane, walidację. Poz. 8 rozstrzyga **wybór trybu** (arkusz
       czy wpisanie danych z klawiatury) i wymienia przyczyny odrzucenia
       pliku. Ten wpis zaczyna się **po** wyborze trybu i opisuje wyłącznie
       to, co dzieje się po stronie klienta między eksportem danych
       a wgraniem pliku: scalenie kolumn, ujednolicenie zapisu, formę
       nazwiska, duplikaty i minimalizację danych osobowych.

       Świadomie nieobecne: tabela „skąd pochodzi lista → tryb", druga
       zakładka skoroszytu, przemianowany nagłówek i wiersze ukryte filtrem
       (wszystko poz. 8), specyfikacja kolumn i limit wierszy (filar), wzór
       rozmieszczenia adresu na kopercie (poz. 14). Zero kwot, zero MOQ,
       zero terminów — należą do filara i do poz. 9. Wpis nie ma własnego
       `FAQPage`: dane strukturalne pytań zostają na filarze (zasada
       z poz. 7), więc sekcja pytań jest tu tabelą treści, nie schematem. */
    slug: 'koperty-z-imieniem-i-nazwiskiem-jak-przygotowac-liste',
    title: 'Koperty z imieniem i nazwiskiem — lista do nadruku',
    /* Lead zasila `description`. Bez parametrów oferty — wpis jest o danych,
       nie o cenniku; jedyny konkret to trzy czynności, które czytelnik ma
       wykonać w arkuszu. */
    lead: 'Koperty z imieniem i nazwiskiem drukujemy dokładnie z Państwa listy. Co zrobić z danymi po eksporcie z CRM: zapis nazwisk, duplikaty, polskie znaki.',
    category: 'Poradniki',
    date: '2026-08-25',
    readingMinutes: 7,
    colorId: 'czarny',
    format: 'DL',
    /* Kadr aranżacyjny: trzy czarne koperty DL, każda z nadrukiem innego
       nazwiska — dokładnie efekt, o który chodzi w tym wpisie. Poz. 8 i 14
       używają innych kadrów personalizacyjnych, więc kadry się nie powtarzają. */
    showcaseFile: 'czarna-koperta-dl-personalizacja-imienna',
    imageVariant: 'personalizacja',
    ogImageSlug: 'blog-koperty-imienne',
    ogImageAlt:
      'Trzy czarne koperty DL na drewnianym blacie, każda z nadrukiem imienia i nazwiska innego odbiorcy',
    keywords: [
      'koperty z imieniem i nazwiskiem',
      'koperty imienne',
      'nazwiska na kopertach',
      'lista odbiorców do nadruku',
    ],
    intro:
      'Koperty z imieniem i nazwiskiem drukujemy dokładnie z tego, co stoi w Państwa arkuszu — nie poprawiamy odmiany, wielkich liter ani skrótów. O wyglądzie całej serii decyduje więc lista, a nie produkcja. Ten poradnik prowadzi przez etap między eksportem danych a wgraniem pliku: scalenie kolumn, ujednolicenie zapisu, formę nazwiska i duplikaty.',
    sections: [
      {
        id: 'lista-decyduje',
        heading: 'Dlaczego to lista decyduje o wyglądzie kopert',
        paragraphs: [
          'Tekst z arkusza trafia na kopertę bez korekty. Nie zmieniamy wielkości liter, nie odmieniamy nazwisk, nie rozwijamy skrótów i nie poprawiamy literówek — nadruk odtwarza zapis z pliku znak w znak. To decyzja celowa: dane pochodzą zwykle z systemu, w którym ktoś już ustalił ich postać, a cicha korekta po naszej stronie rozjechałaby się z resztą korespondencji.',
          'Praca nad serią kopert imiennych dzieje się więc w arkuszu, nie w drukarni. Nasz grafik przygotowuje wizualizację przed drukiem i wysyła ją do akceptacji, ale pokazuje ona układ nadruku i krój pisma — błąd w nazwisku będzie na niej widoczny, jednak nikt go za Państwa nie naprawi.',
          'Ten poradnik zaczyna się w momencie, w którym dane są już po Państwa stronie i wiadomo, że pojadą arkuszem. Jeżeli ta decyzja jeszcze nie zapadła, prowadzi przez nią osobny wpis o [adresowaniu kopert z arkusza](/blog/adresowanie-kopert-z-arkusza-czy-recznie).',
        ],
      },
      {
        id: 'jedna-kolumna',
        heading: 'Imię i nazwisko w jednej kolumnie, nie w dwóch',
        paragraphs: [
          `Szablon ma jedną kolumnę „${NAME_COLUMN_LABEL}”, a większość systemów eksportuje dwie osobne. Przed wgraniem trzeba je scalić — najpierw imię, potem nazwisko — i wkleić wynik jako wartości, nie jako formułę. Formuła po przeniesieniu do innego pliku traci odwołania i zostawia puste pole albo komunikat o błędzie w miejscu, w którym miało stanąć nazwisko.`,
          'Eksport z systemu kadrowego bywa posortowany nazwiskami i w tej samej kolejności je zapisuje: najpierw nazwisko, potem imię. Na kopercie taki zapis czyta się jak wyciąg z ewidencji, a nie jak list do konkretnej osoby. Kolejność odwracamy raz, w arkuszu, zamiast tłumaczyć ją później odbiorcom.',
          `Szablon imienny ma jeszcze drugą linię nadruku — kolumnę „${NAME_SECOND_LINE_LABEL}”. Wchodzi do niej dział, stanowisko albo nazwa firmy, jeśli sam kontekst nazwiska bywa niejasny. Pole jest opcjonalne, więc wiersze bez stanowiska przechodzą bez przeszkód i nie trzeba niczego w nich uzupełniać na siłę. Które kolumny są wymagane w którym wariancie, rozpisujemy na stronie [personalizowane koperty](/koperty-personalizowane#lista-danych).`,
        ],
      },
      {
        id: 'zapis-nazwisk',
        heading: 'Wersaliki, polskie znaki i nadmiarowe spacje',
        paragraphs: [
          'Trzy defekty zapisu wracają niemal w każdym eksporcie: nazwiska w całości wersalikami, polskie znaki zamienione na przypadkowe symbole oraz spacje, których nie widać. Wszystkie trzy wyjdą na wydruku, bo drukujemy zapis z pliku bez ingerencji. Przegląd całej kolumny zajmuje kilka minut i najlepiej zrobić go, zanim lista pójdzie do akceptacji.',
          'Zapis „JAN KOWALSKI” jest w systemach kadrowych normą, bo pole służy do wyszukiwania, a nie do druku. Na kopercie wersaliki brzmią jak korespondencja masowa i kasują cały efekt wysyłki imiennej. Zamiana na zapis z wielkiej litery zajmuje jedno przeciągnięcie formuły, ale wynik warto przejrzeć: nazwiska dwuczłonowe i te z przedrostkiem („de”, „van”) wymagają czasem ręcznej poprawki.',
          `Przypadkowe symbole w miejscu liter ą, ę i ł biorą się z kodowania pliku CSV — dwa systemy zapisują polskie znaki inaczej i przy otwarciu w arkuszu wychodzi z tego zbitka. Prosimy sprawdzić kilka nazwisk z polskimi znakami po eksporcie i zapisać plik jako XLSX. Przyjmujemy pliki ${PERSONALIZATION_SHEET_EXTENSIONS_LABEL}, więc zmiana formatu niczego nie blokuje, a zdejmuje pytanie o kodowanie.`,
        ],
        table: {
          caption: 'Typowe defekty zapisu w wyeksportowanej liście nazwisk',
          head: ['Co widać w arkuszu', 'Jak wyjdzie na kopercie', 'Co zrobić przed wgraniem'],
          rows: [
            [
              'Nazwisko w całości wersalikami',
              'Nadruk wersalikami, w tonie korespondencji masowej',
              'Zamienić na zapis z wielkiej litery i przejrzeć nazwiska dwuczłonowe',
            ],
            [
              'Nazwisko przed imieniem',
              'Zapis w kolejności ewidencyjnej, nie listowej',
              'Odwrócić kolejność w scalonej kolumnie',
            ],
            [
              'Przypadkowe symbole zamiast ą, ę, ł',
              'Te same symbole trafią na wydruk',
              'Sprawdzić kodowanie eksportu i zapisać plik jako XLSX',
            ],
            [
              'Podwójna spacja w środku wiersza',
              'Widoczna przerwa między imieniem a nazwiskiem',
              'Usunąć nadmiarowe odstępy w całej kolumnie',
            ],
            [
              'Spacja na końcu komórki',
              'Na kopercie niewidoczna',
              'Wyczyścić odstępy — inaczej dwa identyczne nazwiska nie zostaną rozpoznane jako duplikat',
            ],
            [
              'Skrót stanowiska zrozumiały tylko wewnątrz firmy',
              'Nadruk z kodem, którego odbiorca nie rozszyfruje',
              'Rozwinąć skrót albo zostawić drugą linię pustą',
            ],
          ],
        },
      },
      {
        id: 'odmiana-nazwisk',
        heading: 'Czy nazwisko na kopercie trzeba odmienić',
        paragraphs: [
          'Nazwisko odmieniają Państwo tylko wtedy, gdy nadruk jest zwrotem do adresata. Samo imię i nazwisko na froncie koperty zostaje w mianowniku — tak samo jak w bloku adresowym przesyłki pocztowej. Odmiana wchodzi dopiero razem z przyimkiem albo tytułem grzecznościowym: „Dla Pani Marty Skomorowskiej” wymaga dopełniacza, a „Szanowna Pani Marto” — wołacza.',
          'Rozstrzygnięcie należy do Państwa, bo drukujemy zapis z arkusza bez ingerencji w gramatykę. Przy wysyłce, w której część kopert ma nieść samo nazwisko, a część dedykację, prościej przygotować dwie listy niż mieszać formy w jednej kolumnie — inaczej po kilkudziesięciu wierszach nikt już nie pamięta, który wariant obowiązuje.',
          'Nazwiska obce i nietypowe warto zostawić w mianowniku. Błędna odmiana rzuca się w oczy mocniej niż jej brak, a reguły bywają w takich przypadkach sporne nawet wśród językoznawców. Zasady rozmieszczenia danych na kopercie wysyłkowej — nadawca, odbiorca, miejsce na opłatę — opisujemy osobno we wpisie o [poprawnym adresowaniu koperty firmowej](/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor).',
        ],
        table: {
          caption: 'Forma nazwiska zależnie od tego, czym jest nadruk na kopercie',
          head: ['Co stoi na kopercie', 'Przypadek', 'Zapis w arkuszu'],
          rows: [
            ['Samo imię i nazwisko odbiorcy', 'Mianownik', 'Marta Skomorowska'],
            ['Imię i nazwisko w bloku adresowym', 'Mianownik', 'Jerzy Trzmiel'],
            ['Dedykacja zaczynająca się od „Dla”', 'Dopełniacz', 'Dla Pani Marty Skomorowskiej'],
            ['Zwrot grzecznościowy do adresata', 'Wołacz', 'Szanowna Pani Marto'],
            ['Jedna koperta dla dwóch osób', 'Mianownik liczby mnogiej', 'Państwo Anna i Jan Kowalscy'],
            ['Nazwisko obce lub nietypowe', 'Mianownik', 'Yannick Dubois — bez odmiany'],
          ],
        },
      },
      {
        id: 'tytuly-i-nazwiska-zlozone',
        heading: 'Tytuły, nazwiska dwuczłonowe i koperta dla dwóch osób',
        paragraphs: [
          'Tytuł naukowy albo zawodowy stawiamy przed imieniem, w tej samej komórce co nazwisko: „dr Anna Nowak”. Jeżeli baza ma tytuły tylko przy części osób, warto zdecydować z góry, czy pojawiają się u wszystkich, u których występują, czy u nikogo. Rozwiązanie połowiczne widać na stosie kopert od razu, a przy zaproszeniach bywa odczytane jako hierarchia gości.',
          'Nazwiska dwuczłonowe przenoszą z bazy ślady po formularzu, w którym powstały: raz z łącznikiem bez spacji, raz ze spacjami wokół łącznika, czasem z jednym tylko członem. Zapis warto ujednolicić przed wgraniem, a przy wątpliwościach zostawić tę wersję, której odbiorca używa w podpisie służbowej korespondencji.',
          'Jeden wiersz to jedna koperta, więc para mieszkająca pod wspólnym adresem dostaje jeden wiersz z dwoma nazwiskami, a nie dwa wiersze. Odwrotnie działa to w firmie: jeżeli list ma trafić osobno do dwóch osób z tego samego działu, potrzebne są dwa wiersze i dwie koperty. Znaki spoza alfabetu polskiego — akcenty, przegłosy — zobaczą Państwo na wizualizacji przed drukiem i to jest moment na ich sprawdzenie.',
        ],
      },
      {
        id: 'duplikaty',
        heading: 'Duplikaty, wiersze testowe i liczba kopert',
        paragraphs: [
          'Liczba wypełnionych wierszy musi zgadzać się z liczbą zamówionych kopert. Najczęstszym powodem rozjazdu nie jest błąd w liczeniu, tylko duplikat: ta sama osoba wyeksportowana z dwóch segmentów bazy albo widniejąca raz jako kontakt, a raz jako reprezentant firmy. Na liście wygląda to jak dwa różne rekordy, w skrzynce pocztowej — jak pomyłka.',
          'Duplikaty ukrywają się za różnicami w zapisie, dlatego kolejność pracy ma znaczenie. „Anna Kowalska”, „KOWALSKA ANNA” i „Anna Kowalska ” ze spacją na końcu to dla arkusza trzy różne wartości i żadne narzędzie do usuwania duplikatów ich nie połączy. Najpierw ujednolicamy zapis, dopiero potem szukamy powtórzeń.',
          'Z listy warto też usunąć wiersze, które nigdy nie miały pojechać: przykład z szablonu, rekord testowy sprzed lat, osobę, która odeszła z firmy odbiorcy. Wiersz, w którym został sam numer porządkowy, traktujemy jako pusty — numeracja nie czyni z niego pozycji do druku.',
        ],
        table: {
          caption: 'Skąd biorą się duplikaty i nadmiarowe wiersze w eksportowanej liście',
          head: ['Sytuacja w danych', 'Skutek przy zamówieniu', 'Decyzja przed wgraniem'],
          rows: [
            [
              'Ta sama osoba w dwóch segmentach bazy',
              'Dwie identyczne koperty i wiersz więcej niż kopert',
              'Usunąć powtórzenie po ujednoliceniu zapisu',
            ],
            [
              'Kontakt i firma jako osobne rekordy',
              'Dwie koperty pod ten sam adres',
              'Zostawić rekord, do którego korespondencja ma faktycznie trafić',
            ],
            [
              'Dwie osoby pod wspólnym adresem domowym',
              'Dwie koperty zamiast jednej',
              'Scalić w jeden wiersz z dwoma nazwiskami',
            ],
            [
              'Przykład z szablonu albo wiersz testowy',
              'Koperta z nazwiskiem spoza listy',
              'Usunąć przed zapisaniem pliku',
            ],
            [
              'Wiersz z samym numerem porządkowym',
              'Liczymy go jako pusty',
              'Uzupełnić nazwisko albo usunąć numer',
            ],
            [
              'Osoba, która odeszła z firmy odbiorcy',
              'Koperta imienna wraca albo trafia w próżnię',
              'Zaktualizować dane w systemie, nie dopiero w eksporcie',
            ],
          ],
        },
      },
      {
        id: 'dane-osobowe',
        heading: 'Ile danych osobowych trzeba nam przekazać',
        paragraphs: [
          'Tyle, ile ma stanąć na kopercie — i nic ponad to. Do serii imiennej wystarcza kolumna z imieniem i nazwiskiem, a przy wysyłce pocztowej dochodzą pola adresowe. Numery PESEL, kwoty premii, oceny okresowe i notatki z CRM prosimy usunąć z pliku przed wgraniem; nie są nam do niczego potrzebne i nie chcemy ich przechowywać.',
          'Eksport z systemu kadrowego albo z CRM wychodzi zwykle z kilkunastoma kolumnami naraz, bo tak jest ustawiony domyślnie. Skasowanie zbędnych kolumn jest jedyną czynnością na tej liście, która nie służy wyglądowi nadruku, tylko Państwu: danych, których nam nie przekazano, nie da się ani zgubić, ani użyć w niewłaściwy sposób.',
          'W odniesieniu do danych odbiorców administratorem pozostają Państwo, a Envelopes występuje wyłącznie jako podmiot przetwarzający i działa na Państwa polecenie. Warunki powierzenia określa Załącznik nr 2 do [regulaminu](/regulamin), zawierany z chwilą złożenia zamówienia z personalizacją. Dane adresowe przechowujemy przez 12 miesięcy od realizacji zamówienia — dla obsługi reklamacji i wysyłek powtarzalnych — a na wcześniejsze żądanie usuwamy je niezwłocznie; szczegóły stoją w [polityce prywatności](/polityka-prywatnosci).',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Lista kontrolna przed wgraniem arkusza',
        paragraphs: [
          'Poniższe osiem punktów zamyka przygotowanie listy. Przejście przez nie zajmuje kilka minut i zdejmuje najczęstszą przyczynę poprawek — nie odrzucenie pliku przy wgrywaniu, tylko nazwisko wydrukowane w postaci, w jakiej nikt nie chciał go zobaczyć.',
        ],
        list: [
          'Imię i nazwisko stoją w jednej kolumnie, wklejone jako wartości, a nie jako formuła',
          'Kolejność jest listowa: najpierw imię, potem nazwisko',
          'Zapis jest jednolity — bez wersalików tam, gdzie reszta listy ich nie ma',
          'Polskie znaki wyświetlają się poprawnie po otwarciu pliku, który mają Państwo wgrać',
          'Kolumna nie zawiera podwójnych spacji ani odstępów na końcu komórek',
          'Duplikaty zostały usunięte po ujednoliceniu zapisu, a nie przed nim',
          'Z pliku zniknęły wiersze testowe, przykłady z szablonu i kolumny z danymi, które nie idą na druk',
          'Liczba wypełnionych wierszy zgadza się z liczbą zamawianych kopert',
        ],
      },
      {
        id: 'pytania',
        heading: 'Pytania, które wracają przy listach imiennych',
        paragraphs: [
          'Pięć pytań, które wracają przy pierwszej liście imiennej — razem z krótkimi odpowiedziami.',
        ],
        table: {
          caption: 'Najczęstsze pytania o listę imion i nazwisk do nadruku na kopertach',
          head: ['Pytanie', 'Odpowiedź'],
          rows: [
            [
              'Czy poprawiacie literówki w nazwiskach?',
              'Nie. Drukujemy zapis z arkusza znak w znak, a wizualizacja przed drukiem pokazuje układ nadruku, nie poprawia treści.',
            ],
            [
              'Czy nazwisko trzeba odmienić?',
              'Nie, jeśli na kopercie stoi samo imię i nazwisko — wtedy zostaje mianownik. Odmiana jest potrzebna wyłącznie w dedykacji albo w zwrocie grzecznościowym.',
            ],
            [
              'Czy imię i nazwisko mogą być w osobnych kolumnach?',
              'Szablon ma jedną kolumnę na oba pola. Kolumny z eksportu prosimy scalić i wkleić jako wartości.',
            ],
            [
              'Czy do listy imiennej trzeba dopisać adresy?',
              'Nie. Wariant imienny nie ma pól adresowych — wymagane jest samo imię i nazwisko odbiorcy.',
            ],
            [
              'W jakim formacie zapisać plik?',
              `Przyjmujemy ${PERSONALIZATION_SHEET_EXTENSIONS_LABEL}. Przy polskich znakach najbezpieczniejszy jest XLSX, bo jego odczyt nie zależy od kodowania.`,
            ],
          ],
        },
      },
    ],
    cta: 'Koperty z imieniem i nazwiskiem wyceniają Państwo w konfiguratorze — szablon listy pobierają w trzecim kroku.',
    ctaConfigure: {
      label: 'Wyceń koperty z imieniem i nazwiskiem',
      format: 'DL',
      personalization: true,
      /* Wejście z preselekcją zakresu „samo imię i nazwisko" — czytelnik
         przyszedł po listę imienną, więc konfigurator nie każe mu cofać się
         do wyboru wariantu adresowego (pkt 7 briefu SEO). */
      personalizationScope: 'imiona',
    },
    pillar: { href: '/koperty-personalizowane', anchor: 'personalizowane koperty' },
  },
  {
    /* content-plan.md poz. 16 — treść wspierająca filar K1
       (`/koperty-z-nadrukiem`), cel KONWERSJA. Fraza główna:
       `szybka realizacja kopert`. Wpis startowy o ekspresie usunięto
       15 sierpnia 2026 razem z treściami sprzed strategii; ta wersja
       powstała od zera.

       Oś wpisu: **od kiedy** liczymy termin, a nie ile on wynosi. Filar
       podaje same terminy w tabeli i w FAQ (`#terminy`, `PRINT_FAQ_ITEMS`),
       strona główna — pasek ekspresu pod matrycą usług. Nikt natomiast nie
       opisuje arytmetyki kalendarza: późniejszego z dwóch zdarzeń
       uruchamiających bieg terminu, równoległości wpłaty i wizualizacji,
       czasu przewoźnika doliczanego do terminu ani liczenia wstecz od daty
       wydarzenia. To jest treść tego wpisu.

       Świadomie nieobecne: cennik nadruku i personalizacji (należy do
       filara i do poz. 9), MOQ jako temat (poz. 46), wymagania dla pliku
       (poz. 7 — wpis tylko do niej linkuje). Dopłata ekspresowa zostaje,
       bo jest osią pozycji — ale wyłącznie w tabeli przeliczeniowej,
       nie w rozbiciu ceny jednostkowej.

       Wpis nie ma własnego `FAQPage`: dane strukturalne pytań stoją na
       filarze (zasada z poz. 7), więc sekcja pytań jest tabelą treści. */
    slug: 'szybka-realizacja-kopert-terminy-i-ekspres',
    title: 'Szybka realizacja kopert — terminy i ekspres',
    /* Lead zasila `description`. Jeden konkret różnicujący — moment startu
       terminu — plus termin ekspresowy czytany z cennika. */
    lead: `Szybka realizacja kopert zaczyna się nie w dniu zamówienia, tylko po zaksięgowaniu wpłaty i akceptacji wizualizacji. Kiedy ekspres w ${DEFAULT_PRICING.leadDaysExpress} dni się zwraca.`,
    category: 'Poradniki',
    date: '2026-08-26',
    /* Akapit rozgraniczający dwa kalendarze — odsyła do LP poz. 25.
       18 grudnia 2026: płatność wyłącznie przelewem (bez BLIK i karty). */
    /* 22 grudnia 2026: ekspres 1,60 zł zamiast 1,50 zł */
    updated: '2026-12-22',
    readingMinutes: 7,
    colorId: 'granatowy',
    format: 'DL',
    /* Kadr aranżacyjny: zaproszenia na koncert — wysyłka, która ma sztywną
       datę w kalendarzu, czyli dokładnie sytuacja z tego wpisu. Kadr
       nieużywany przez żaden inny wpis. */
    showcaseFile: 'granatowa-koperta-dl-nadruk-logo-orkiestry',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-szybka-realizacja',
    ogImageAlt:
      'Granatowa koperta DL z białym nadrukiem logo orkiestry symfonicznej, przygotowana pod wysyłkę zaproszeń na koncert',
    keywords: [
      'szybka realizacja kopert',
      'koperty ekspresowo',
      'ile trwa druk kopert z logo',
      'termin realizacji kopert z nadrukiem',
    ],
    intro: `Termin realizacji liczymy od późniejszego z dwóch zdarzeń: zaksięgowania wpłaty i akceptacji wizualizacji. Dopiero wtedy rusza licznik — ${DEFAULT_PRICING.leadDaysStandard} dni roboczych w trybie standardowym albo ${DEFAULT_PRICING.leadDaysExpress} dni robocze w ekspresie. Ten poradnik pokazuje, jak policzyć datę wysyłki wstecz od dnia wydarzenia i kiedy dopłata za ekspres faktycznie coś kupuje.`,
    sections: [
      {
        id: 'od-kiedy-liczymy',
        heading: 'Od kiedy liczymy dni realizacji',
        paragraphs: [
          'Licznik startuje w dniu, w którym spełniony jest późniejszy z dwóch warunków: wpłata jest zaksięgowana, a wizualizacja zaakceptowana. Dzień złożenia zamówienia nie jest jeszcze pierwszym dniem realizacji. Przy kopertach gładkich drugi warunek odpada, bo taka partia nie przechodzi przez produkcję ani przez akceptację projektu.',
          'Rozróżnienie jest praktyczne, a nie formalne. Zamówienie, którego wpłata wpłynęła w poniedziałek, ale zaakceptowane dopiero w czwartek, zaczyna bieg w czwartek. Odwrotnie też: projekt zatwierdzony od razu nic nie da, dopóki wpłata nie wejdzie na rachunek — dlatego warto zlecić przelew zaraz po złożeniu zamówienia.',
          'Instytucje publiczne i urzędy płacące fakturą z odroczonym terminem 14 dni mają pierwszy warunek spełniony z chwilą przyjęcia zamówienia do realizacji — produkcja nie czeka wtedy na wpłatę. Regułę biegu terminu zapisaliśmy w [regulaminie](/regulamin#realizacja), w paragrafie o realizacji zamówienia.',
        ],
        table: {
          caption: 'Dwa warunki, od których zaczyna się bieg terminu realizacji kopert',
          head: ['Warunek', 'Co go spełnia', 'Po czyjej stronie'],
          rows: [
            [
              'Zaksięgowana wpłata',
              'Przelew na podstawie faktury proforma — dzień wpływu na rachunek',
              'Klient',
            ],
            [
              'Faktura z odroczonym terminem',
              'Przyjęcie zamówienia do realizacji, bez oczekiwania na wpłatę',
              'Envelopes — wyłącznie dla instytucji publicznych i urzędów',
            ],
            [
              'Akceptacja wizualizacji',
              'Kliknięcie akceptacji w linku z e-maila albo w panelu złożonych zamówień',
              'Klient',
            ],
            [
              'Zamówienie bez nadruku',
              'Warunek nie występuje — koperty gładkie pomijają etap wizualizacji',
              'Nie dotyczy',
            ],
          ],
        },
      },
      {
        id: 'ile-trwa',
        heading: 'Ile trwa realizacja kopert',
        paragraphs: [
          `Koperty gładkie wysyłamy w ${DEFAULT_PRICING.leadDaysPlain} dni robocze, a koperty z nadrukiem lub personalizacją — w ${DEFAULT_PRICING.leadDaysStandard} dni roboczych w trybie standardowym albo w ${DEFAULT_PRICING.leadDaysExpress} dni robocze w ekspresie. Wszystkie te terminy dotyczą momentu nadania przesyłki, a nie doręczenia jej pod wskazany adres.`,
          'Czas przewoźnika, zwykle jeden do dwóch dni roboczych, dolicza się do terminu realizacji. Kurier nie jest częścią naszego terminu i nie skraca go dopłata ekspresowa — ekspres przyspiesza produkcję, nie transport.',
          'Dzień roboczy to poniedziałek, wtorek, środa, czwartek i piątek, z wyłączeniem dni ustawowo wolnych. Termin przeskakuje więc weekendy: pięć dni roboczych ze startem we wtorek kończy się w kolejny wtorek, czyli po siedmiu dniach kalendarza. Święto w liczonym okresie przesuwa datę o kolejną dobę.',
        ],
        table: {
          caption: 'Terminy realizacji zamówienia kopert i moment, od którego je liczymy',
          head: ['Zamówienie', 'Czas do nadania', 'Od kiedy liczymy'],
          rows: [
            [
              'Koperty gładkie, bez nadruku',
              `${DEFAULT_PRICING.leadDaysPlain} dni robocze`,
              'Od zaksięgowania wpłaty',
            ],
            [
              'Koperty z nadrukiem lub personalizacją — standard',
              `${DEFAULT_PRICING.leadDaysStandard} dni roboczych`,
              'Od późniejszego z dwóch zdarzeń: wpłaty albo akceptacji wizualizacji',
            ],
            [
              'Koperty z nadrukiem lub personalizacją — ekspres',
              `${DEFAULT_PRICING.leadDaysExpress} dni robocze`,
              `Jak wyżej, za dopłatą ${formatPrice(DEFAULT_PRICING.express)} brutto od sztuki`,
            ],
            [
              'Dostawa kurierem',
              'Zwykle 1–2 dni robocze',
              'Od nadania przesyłki — poza terminem realizacji',
            ],
          ],
        },
      },
      {
        id: 'wplata-i-wizualizacja',
        heading: 'Wpłata i wizualizacja biegną równolegle',
        paragraphs: [
          'Wizualizację przygotowujemy niezależnie od statusu płatności — nie czekamy z projektem na wpłatę. Oba warunki mogą więc zostać spełnione tego samego dnia, a przy płatności natychmiastowej cała zwłoka sprowadza się do tego, jak szybko zatwierdzą Państwo projekt.',
          'Wizualizacja przychodzi e-mailem, pod indywidualnym linkiem, który nie wymaga logowania. Link da się przekazać dalej i to jest jego sens: w firmie projekt zatwierdza zwykle ktoś inny niż osoba składająca zamówienie, a przekładanie tego między skrzynkami kosztuje dzień albo dwa.',
          'Jeżeli nie zaakceptują Państwo projektu ani nie zgłoszą do niego uwag, przypomnienie wysyłamy po trzech dniach roboczych. Zamówienie stoi wtedy w miejscu — termin nie tyle się wydłuża, co jeszcze nie zaczął biec. To najczęstszy powód rozjazdu między datą z potwierdzenia a rzeczywistą datą wysyłki.',
          'Data w potwierdzeniu zamówienia jest szacunkiem liczonym od dnia jego złożenia. Zakłada niezwłoczną wpłatę i niezwłoczną akceptację, więc każdy dzień zwłoki przy którymkolwiek z tych kroków przesuwa ją o tyle samo.',
        ],
      },
      {
        id: 'kiedy-doplata-sie-zwraca',
        heading: 'Kiedy dopłata za ekspres się zwraca',
        paragraphs: [
          `Tryb ekspresowy skraca produkcję o ${EXPRESS_SAVED_DAYS_LABEL}: zamiast ${DEFAULT_PRICING.leadDaysStandard} dni roboczych zamówienie idzie do wysyłki po ${DEFAULT_PRICING.leadDaysExpress}. Dopłata nalicza się od łącznej liczby sztuk w zamówieniu, więc jej wysokość zależy od nakładu, ale to, co kupuje, jest stałe — tyle samo dni przy dziesięciu kopertach, co przy pięciuset.`,
          'Ekspres ma sens wtedy, gdy te dni faktycznie rozstrzygają — data gali jest ustalona, zaproszenia mają wyjść razem z programem wydarzenia, a wysyłka nie ma drugiego terminu. Kiedy w kalendarzu jest zapas, tryb standardowy daje dokładnie ten sam produkt: tę samą kopertę, ten sam nadruk, ten sam papier.',
          'Ile przed wydarzeniem zaproszenie ma w ogóle być u gościa — i po której fali kampanii zamawia się koperty — rozpisaliśmy na stronie [koperty na zaproszenia firmowe](/koperty-dla-agencji-eventowych). Te dwa kalendarze są od siebie niezależne: tamten liczy odstęp od wysyłki do wydarzenia, ten — od zamówienia do nadania przesyłki.',
          'Tryb wybiera się w koszyku, a nie w konfiguratorze, i dotyczy całego zamówienia — z jednego zamówienia wychodzi jedna przesyłka. Podsumowanie koszyka pokazuje wtedy dopłatę osobną pozycją, przeliczoną przez liczbę sztuk, zanim potwierdzą Państwo zakup.',
        ],
        table: {
          caption: 'Dopłata za tryb ekspresowy w przeliczeniu na jeden zyskany dzień roboczy',
          head: ['Nakład', 'Dopłata za ekspres', 'Koszt jednego zyskanego dnia'],
          rows: EXPRESS_SURCHARGE_ROWS.map((row) => [
            `${row.quantity} szt.`,
            `${formatPrice(row.total)} brutto`,
            `${formatPrice(row.perDay)} brutto`,
          ]),
        },
      },
      {
        id: 'czego-ekspres-nie-przyspieszy',
        heading: 'Czego ekspres nie przyspieszy',
        paragraphs: [
          'Ekspres skraca wyłącznie produkcję. Nie przyspieszy księgowania przelewu, nie zastąpi Państwa akceptacji projektu i nie skróci drogi kuriera. Zamówienie ekspresowe, które czeka na zatwierdzenie wizualizacji, stoi dokładnie tak samo jak zamówienie standardowe.',
          'Osobnym przypadkiem są korekty. Dwie korekty wizualizacji mieszczą się w cenie zamówienia; kolejne wersje uzgadniamy indywidualnie i do czasu tego uzgodnienia bieg terminu jest zawieszony. Plik przygotowany zgodnie z wymaganiami zdejmuje ten scenariusz — rozpisaliśmy je w poradniku [jak przygotować pliki do druku na kopertach](/blog/jak-przygotowac-pliki-do-druku-na-kopertach).',
          'Koperty gładkie nie mają trybu ekspresowego i nie ma w nich za co dopłacać. Partia bez nadruku nie przechodzi przez produkcję ani przez akceptację projektu, więc jedzie zawsze w tym samym terminie — koszyk nawet nie pyta wtedy o wybór trybu.',
        ],
        table: {
          caption: 'Które etapy zamówienia skraca tryb ekspresowy, a których nie dotyczy',
          head: ['Etap zamówienia', 'Czy skraca go ekspres', 'Co skraca go naprawdę'],
          rows: [
            [
              'Księgowanie płatności',
              'Nie',
              'Przelew zlecony zaraz po złożeniu zamówienia',
            ],
            [
              'Oczekiwanie na akceptację wizualizacji',
              'Nie',
              'Przekazanie linku wprost osobie, która zatwierdza projekt',
            ],
            [
              'Kolejne wersje projektu',
              'Nie — bieg terminu jest wtedy zawieszony',
              'Plik przygotowany zgodnie z wymaganiami',
            ],
            [
              'Druk, kontrola i pakowanie',
              `Tak — z ${DEFAULT_PRICING.leadDaysStandard} dni roboczych do ${DEFAULT_PRICING.leadDaysExpress}`,
              'Dopłata ekspresowa naliczana od sztuki',
            ],
            [
              'Dostawa kurierem',
              'Nie',
              'Nic po naszej stronie — czas przewoźnika jest poza terminem realizacji',
            ],
            [
              'Zamówienie kopert gładkich',
              'Nie dotyczy — tryb w ogóle nie występuje',
              `Termin jest stały: ${DEFAULT_PRICING.leadDaysPlain} dni robocze bez dopłaty`,
            ],
          ],
        },
      },
      {
        id: 'licz-wstecz',
        heading: 'Jak policzyć termin wstecz od daty wydarzenia',
        paragraphs: [
          'Liczenie zaczyna się od dnia, w którym koperty mają być gotowe do użycia, i cofa się przez cztery odcinki: zapas na miejscu, drogę kuriera, produkcję i akceptację projektu. Ostatni odcinek jest jedynym, którego długość zależy wyłącznie od Państwa.',
          `Przykład na trybie standardowym. Koperty mają leżeć na biurku w czwartek. Kurier potrzebuje do dwóch dni roboczych, więc przesyłka musi wyjść najpóźniej we wtorek tego samego tygodnia. Produkcja w trybie standardowym zajmuje ${DEFAULT_PRICING.leadDaysStandard} dni roboczych, co cofa start terminu na wtorek tydzień wcześniej — i to jest dzień, w którym wpłata ma być już zaksięgowana, a wizualizacja zaakceptowana. Samo zamówienie trzeba więc złożyć jeszcze wcześniej.`,
          `W ekspresie ten sam punkt dojścia przesuwa się o ${EXPRESS_SAVED_DAYS_LABEL}: start terminu wypada w piątek przed wysyłką, a nie we wtorek tydzień wcześniej. Tyle właśnie kupuje dopłata — ${EXPRESS_SAVED_DAYS_LABEL} więcej na zebranie wpłaty i akceptacji.`,
        ],
        list: [
          'Dzień, w którym koperty mają być gotowe do użycia — zwykle wcześniejszy niż dzień wydarzenia',
          'Zapas na miejscu: rozpakowanie, włożenie wkładek, sprawdzenie kompletu',
          'Droga kuriera — zwykle 1–2 dni robocze, doliczane do terminu realizacji',
          `Produkcja: ${DEFAULT_PRICING.leadDaysStandard} dni roboczych w standardzie albo ${DEFAULT_PRICING.leadDaysExpress} dni robocze w ekspresie`,
          'Akceptacja wizualizacji — odcinek, którego długość zależy wyłącznie od Państwa',
          'Płatność: przelew księguje się zwykle w ciągu 1–2 dni roboczych',
          'Dni ustawowo wolne w liczonym okresie — termin biegnie wyłącznie w dni robocze',
        ],
      },
      {
        id: 'pytania',
        heading: 'Pytania, które wracają przy krótkim terminie',
        paragraphs: [
          'Sześć pytań, które wracają, kiedy koperty mają być gotowe na konkretny dzień — razem z krótkimi odpowiedziami.',
        ],
        table: {
          caption: 'Najczęstsze pytania o termin realizacji i tryb ekspresowy',
          head: ['Pytanie', 'Odpowiedź'],
          rows: [
            [
              'Ile trwa druk kopert z logo?',
              `${DEFAULT_PRICING.leadDaysStandard} dni roboczych do nadania w trybie standardowym, ${DEFAULT_PRICING.leadDaysExpress} dni robocze w ekspresie. Termin biegnie od późniejszego z dwóch zdarzeń: zaksięgowania wpłaty i akceptacji wizualizacji.`,
            ],
            [
              `Czy ${DEFAULT_PRICING.leadDaysExpress} dni robocze to termin dostawy?`,
              'Nie, to termin do nadania przesyłki. Czas przewoźnika, zwykle 1–2 dni robocze, dolicza się do terminu realizacji.',
            ],
            [
              'Gdzie włącza się tryb ekspresowy?',
              'W koszyku, nie w konfiguratorze. Tryb dotyczy całego zamówienia, bo wychodzi z niego jedna przesyłka.',
            ],
            [
              'Czy ekspres dotyczy kopert bez nadruku?',
              `Nie. Koperty gładkie nie przechodzą przez produkcję i jadą w ${DEFAULT_PRICING.leadDaysPlain} dni robocze bez dopłaty — koszyk nie pyta wtedy o tryb realizacji.`,
            ],
            [
              'Co się stanie, jeśli zgłoszę uwagi do wizualizacji?',
              'Przygotujemy kolejną wersję projektu. Dwie korekty mieszczą się w cenie zamówienia, a termin realizacji zaczyna biec dopiero od akceptacji.',
            ],
            [
              'Czy przy fakturze z odroczonym terminem trzeba czekać na wpłatę?',
              'Nie. Realizacja rusza z chwilą przyjęcia zamówienia. Faktura z odroczonym terminem 14 dni jest dostępna dla instytucji publicznych i urzędów.',
            ],
          ],
        },
      },
    ],
    cta: 'Termin dla swojego zamówienia zobaczą Państwo w konfiguratorze — tryb ekspresowy wybierają w koszyku.',
    ctaConfigure: { label: 'Zaplanuj koperty z nadrukiem', format: 'DL', print: true },
    pillar: { href: '/koperty-z-nadrukiem', anchor: 'koperty z nadrukiem' },
  },
  {
    slug: 'jak-wreczyc-bon-podarunkowy-zeby-wygladal-jak-prezent',
    /* Tytuł z content-plan.md ("Bon podarunkowy — jak go wręczyć, żeby
       wyglądał jak prezent") dawał z sufiksem `| Envelopes` 71 znaków —
       poza próg wyświetlania ustalony przy innych wpisach (maks. 66 znaków
       w tej bazie). Przeformułowany tak, by fraza docelowa `jak wręczyć bon
       podarunkowy` stała na początku, a znaczenie zostało nietknięte. */
    title: 'Jak wręczyć bon podarunkowy, żeby wyglądał jak prezent',
    /* Lead niesie oś wpisu: forma wręczenia, nie sam produkt, i zasila
       `description` — stąd długość trzymana w progu ok. 155 znaków, tak jak
       przy innych wpisach. Liczba czterech błędów zapowiada tabelę w pierwszej
       sekcji. */
    lead: 'Jak wręczyć bon podarunkowy albo voucher klientowi: cztery częste błędy przy kasie, sposób na każdy z nich i lista kontrolna przed sezonem.',
    category: 'Poradniki',
    date: '2026-09-07',
    /* Akapit odsyłający do poz. 20 i do LP branżowych poz. 19 i 23 */
    updated: '2026-12-22',
    readingMinutes: 6,
    colorId: 'biala-perlowa',
    format: 'DL',
    /* Kadr salonu fryzjerskiego — scenariusz wręczenia bonu przy kontuarze,
       ten sam, o którym mówi cały wpis, a nieużywany jeszcze w treści blogowej. */
    showcaseFile: 'biala-perlowa-koperta-dl-nadruk-logo-salonu-fryzjerskiego',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-jak-wreczyc-bon-podarunkowy',
    ogImageAlt:
      'Koperta DL Biała Perłowa z nadrukiem logo salonu fryzjerskiego, przygotowana do wręczenia jako prezent',
    keywords: [
      'jak wręczyć bon podarunkowy',
      'jak wręczyć voucher',
      'prezentacja bonu podarunkowego',
      'koperta na bon jak prezent',
    ],
    intro: 'Bon podarunkowy jest wydrukiem, za który klient zapłacił pełną cenę usługi — a to, jak trafia do rąk obdarowanego, decyduje, czy zostanie zapamiętany jako prezent, czy jako paragon. Ten poradnik pokazuje, co najczęściej psuje to wrażenie i czym to zastąpić, zanim bon wyjdzie za drzwi lokalu.',
    sections: [
      {
        id: 'dlaczego-forma-ma-znaczenie',
        heading: 'Dlaczego forma wręczenia liczy się bardziej niż sama koperta',
        paragraphs: [
          'Koperta ozdobna rozwiązuje połowę problemu — bon nie wygląda już jak wydruk z biurowej drukarki. Druga połowa dzieje się w momencie wręczenia, którego żadna koperta nie naprawi, jeśli klient go zepsuje pośpiechem albo niedopatrzeniem przy kontuarze.',
          'Klient kupujący bon w prezencie płaci nie tylko za usługę w środku, ale za wrażenie, jakie wywoła u obdarowanego w chwili otwierania koperty. To ten moment, nie sama transakcja, zostaje w pamięci — i to on decyduje, czy klient wróci po kolejny bon na następną okazję.',
        ],
      },
      {
        id: 'cztery-bledy',
        heading: 'Cztery błędy, które zamieniają prezent w formalność',
        paragraphs: [
          'Żaden z nich nie wynika ze złej woli — każdy da się naprawić samą organizacją momentu sprzedaży, bez dodatkowego kosztu.',
        ],
        table: {
          caption: 'Częste błędy przy wręczaniu bonu podarunkowego i ich skutek',
          head: ['Błąd', 'Co widzi obdarowany', 'Czym go zastąpić'],
          rows: [
            [
              'Bon wypełniany przy kontuarze, w obecności klienta',
              'Pośpiech i wrażenie, że prezent powstał na poczekaniu',
              'Przygotowanie bonu i koperty przed przyjściem klienta po odbiór',
            ],
            [
              'Paragon albo metka z ceną w tej samej kopercie',
              'Kwotę usługi zamiast samego prezentu',
              'Osobna koperta na dokument sprzedaży, jeśli klient go potrzebuje',
            ],
            [
              'Koperta z okienkiem adresowym, przez które widać numer bonu',
              'Dane bonu, zanim jeszcze go otworzy',
              'Koperta bez okienka — przednia ścianka zostaje jednolitą płaszczyzną',
            ],
            [
              'Bon podany bez podpisu, dedykacji czy nadruku',
              'Produkt, nie prezent od konkretnej osoby albo marki',
              'Nadruk okolicznościowy na kopercie albo odręczny dopisek',
            ],
          ],
        },
      },
      {
        id: 'jak-przygotowac',
        heading: 'Jak przygotować kopertę, zanim klient przyjdzie po bon',
        paragraphs: [
          'Koperta gładka w kolorze marki wystarczy, jeśli bon wręcza się od razu, w momencie zakupu — perła, metalik i papier eko kosztują tyle samo co biel, więc wybór koloru jest wizerunkowy, nie budżetowy.',
          'Który odcień wybrać, zależy od branży i okazji — rozpisujemy to w poradniku [koperta ozdobna na voucher](/blog/koperta-ozdobna-na-voucher-jaki-format-i-kolor). Salony SPA i restauracje mają też osobne strony z kolorami dobranymi do ich klientów: [koperty na bony podarunkowe](/koperty-dla-salonow-spa) i [koperty na vouchery do restauracji](/koperty-dla-restauracji).',
          `Nadruk logo albo hasło okolicznościowe zmienia kopertę z opakowania w część prezentu, ale wymaga minimum ${DEFAULT_PRICING.moqWithPrint} sztuk i ${DEFAULT_PRICING.leadDaysStandard} dni roboczych na wizualizację i druk (albo ${DEFAULT_PRICING.leadDaysExpress} dni robocze w trybie ekspresowym) — to trzeba zamówić z wyprzedzeniem, nie na dzień przed sprzedażą pierwszego bonu w sezonie.`,
          'Sam bon powinien wejść do koperty płasko, bez składania. Wydruk na jednej trzeciej arkusza A4 (99 × 210 mm) mieści się w kopercie DL z zapasem po każdej stronie — złożony bon wygląda na dopasowany naprędce, nawet w najlepszej kopercie.',
        ],
      },
      {
        id: 'kiedy-osobiscie-kiedy-wysylka',
        heading: 'Kiedy wręczyć bon osobiście, a kiedy wysłać go pocztą',
        paragraphs: [
          'Bon kupowany na miejscu i wręczany od razu obdarowanemu — najczęstszy scenariusz — potrzebuje tylko gładkiej koperty w kolorze marki, bez adresu i bez zwłoki. Klient wychodzi z lokalu z gotowym prezentem w tej samej wizycie.',
          'Bon kupowany zdalnie, z prośbą o wysłanie prezentu wprost do obdarowanego, to inny proces: koperta potrzebuje wtedy adresu odbiorcy i zwykle imienia w miejscu nadruku. Mechanizm adresowania i wymagania dla listy danych opisaliśmy na stronie [personalizowane koperty](/koperty-personalizowane) — dotyczy to zarówno jednego bonu, jak i całej serii wysyłanej naraz.',
        ],
      },
      {
        id: 'checklist',
        heading: 'Checklista przed wręczeniem bonu',
        paragraphs: [
          'Sześć punktów do sprawdzenia, zanim bon trafi do rąk klienta albo do skrzynki kuriera.',
        ],
        list: [
          'Bon leży płasko w kopercie, bez zagięć i bez śladów składania',
          'Koperta jest zamknięta i nie ma okienka, przez które widać numer albo kwotę bonu',
          'Kolor koperty jest dobrany do marki, nie przypadkowy',
          'Jest nadruk okolicznościowy albo odręczna dedykacja, jeśli bon jest prezentem',
          'Paragon i dokumenty sprzedaży leżą w osobnej kopercie, nie razem z bonem',
          'Bon wręczany jest do ręki, a nie zostawiony na kontuarze do samodzielnego odebrania',
        ],
      },
    ],
    cta: 'Skonfigurują Państwo kopertę na bon dokładnie w wariancie, którego potrzebują — gładką na już albo z nadrukiem na kolejną serię.',
    ctaConfigure: { label: 'Wyceń koperty na bony', format: 'DL', print: true },
    pillar: { href: '/koperty-na-vouchery', anchor: 'koperty na vouchery' },
  },
  {
    /* content-plan.md poz. 20 — wpis doradczy pod filarem F4, cel GEO.
       Rozgraniczenia (pkt 8 briefu SEO):
       - wobec F4 `/koperty-na-vouchery`: filar podaje wymiary trzech postaci
         bonu i jeden fakt o kolorze (kontrast, cena bez różnic) — ten wpis
         nie powtarza tabeli wymiarów, tylko odsyła do `#wymiar-bonu`,
         a zajmuje się doborem odcienia do branży i okazji oraz perłą i metalikiem;
       - wobec LP branżowych (poz. 19, 23): tamte odpowiadają „jaki kolor dla
         mojej branży" dla jednej branży z kosztem serii i kalendarzem sezonu,
         ten wpis zestawia wiele branży naraz i do nich linkuje;
       - wobec poz. 24: tamten wpis mówi, jak bon wręczyć, ten — w czym.
       Dopasowania odcieni w tabelach pochodzą z sekcji „Dla kogo" stron
       kolorów (`color-pages.ts`), więc wpis nie poleca koloru, którego jego
       własna strona nie wiąże z daną branżą. */
    slug: 'koperta-ozdobna-na-voucher-jaki-format-i-kolor',
    title: 'Koperta ozdobna na voucher — jaki format i kolor',
    lead: 'Jaka koperta na voucher: format DL na bon 99 × 210 mm, a kolor zależnie od branży i okazji. Tabela odcieni dla salonu, restauracji i hotelu.',
    category: 'Poradniki',
    date: '2026-09-10',
    /* Akapit o branżach opisanych osobno dostał odnośnik do poz. 50.
       28 grudnia 2026: bon A6 w C6. 2 stycznia 2027: bez K4, bo voucherów
       nie pakuje się w kwadratowe koperty (decyzja właściciela) */
    updated: '2027-01-02',
    readingMinutes: 6,
    colorId: 'zloty',
    format: 'DL',
    /* Kadr vouchera studia tatuażu na złotym papierze metalicznym — dotąd
       nieużywany w treści blogowej, a pokazuje dokładnie to, o czym jest
       sekcja o połysku: bon wręczany do ręki, czerń na złocie. */
    showcaseFile: 'zlota-koperta-dl-nadruk-logo-studia-tatuazu',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-koperta-ozdobna-na-voucher',
    ogImageAlt:
      'Złota koperta DL z papieru metalicznego z czarnym nadrukiem logo studia tatuażu, przygotowana na voucher',
    keywords: [
      'koperta ozdobna na voucher',
      'jaka koperta na voucher',
      'kolor koperty na voucher',
      'koperta na bon jaki kolor',
    ],
    intro: 'Koperta ozdobna na voucher to w praktyce koperta DL: bon wydrukowany na jednej trzeciej arkusza A4 leży w niej płasko, bez zaginania. Format rozstrzyga się więc niemal sam. Decyzją, która naprawdę zmienia odbiór bonu, jest kolor — i jemu poświęcamy większość poradnika: dobór odcienia do branży i do okazji oraz wybór między papierem matowym, perłowym i metalicznym.',
    sections: [
      {
        id: 'format',
        heading: 'Jaki format koperty na voucher wybrać',
        paragraphs: [
          'Na voucher wybiera się kopertę DL. To format zaprojektowany pod arkusz A4 złożony na trzy, więc bon drukowany na jednej trzeciej arkusza A4 wchodzi do niej płasko i z zapasem po każdej stronie. Mieszczą się w niej także bon A6 i karta podarunkowa w rozmiarze karty płatniczej — wymiary wszystkich trzech zestawiamy na stronie [koperty na vouchery](/koperty-na-vouchery#wymiar-bonu).',
          'Jeśli bon dopiero powstaje, lepiej od razu zaprojektować go w formacie DL niż A6. Bon A6 zmieści się w kopercie DL, ale zostaje wokół niego dużo wolnego miejsca: przesuwa się przy wręczaniu i wygląda na włożony do koperty dobranej przypadkiem.',
          'Dobór koloru w dalszej części opisujemy na kopercie DL. Bon A6 leży równo w kopercie C6. Porównanie formatów dla innych wkładek prowadzimy w poradniku [jaki format koperty wybrać do wkładki](/blog/jaki-format-koperty-wybrac-do-wkladki).',
        ],
      },
      {
        id: 'od-czego-zaczac',
        heading: 'Od czego zacząć wybór koloru koperty na voucher',
        paragraphs: [
          `Wybór koloru zaczyna się od marki, a nie od okazji. Bon sprzedaje się przez cały rok, więc podstawowa seria kopert powinna pasować do logo, wnętrza lokalu i materiałów, które klient już zna. Każdy z ${DL_COLORS.length} odcieni w palecie Envelopes kosztuje tyle samo, więc kolor jest decyzją wizerunkową, a nie budżetową.`,
          'Drugim kryterium jest kolor nadruku. Na ciemnej kopercie logo drukujemy kolorem jasnym, na jasnej — ciemnym, a na papierze złotym i srebrnym wyłącznie ciemnym. Jasny albo złoty znak marki zawęża więc wybór do papierów, na których zachowa kontrast.',
          'Trzecim jest sposób wręczenia. Bon podawany do ręki ogląda się z bliska, w świetle lokalu — tu zyskuje papier z połyskiem. Bon wysyłany pocztą obdarowany zobaczy dopiero przy skrzynce, więc ważniejszy jest kolor, który wyróżni się wśród innych listów.',
        ],
      },
      {
        id: 'kolor-do-branzy',
        heading: 'Jaki kolor koperty na voucher pasuje do branży',
        paragraphs: [
          'Zestawienie niżej łączy branże, które najczęściej sprzedają bony, z odcieniami, które do nich pasują. Pierwszy odcień w wierszu to kierunek najbezpieczniejszy, kolejne — warianty dla marek, które chcą się wyróżnić. Te same dopasowania pokazujemy na stronach poszczególnych kolorów.',
          'Dwie branże opisaliśmy osobno, razem z kalendarzem sezonu i kosztem serii: salony SPA na stronie [koperty na bony podarunkowe](/koperty-dla-salonow-spa), a lokale gastronomiczne na stronie [koperty na vouchery do restauracji](/koperty-dla-restauracji). Salony fryzjerskie mają osobną stronę o bonie z imieniem obdarowanego i o doborze odcienia do logo: [koperty na bony do salonu fryzjerskiego](/koperty-dla-salonow-fryzjerskich).',
        ],
        table: {
          caption: 'Dobór koloru koperty na voucher do branży',
          head: ['Branża', 'Odcienie', 'Dlaczego ten kierunek'],
          rows: [
            [
              'Salon SPA i gabinet masażu',
              'Szarobrązowy (taupe), Matcha, Biała Perłowa',
              'Ciepłe, stonowane barwy powtarzają estetykę relaksu i naturalnych materiałów z wnętrza salonu',
            ],
            [
              'Klinika medycyny estetycznej i stomatologia',
              'Biała Perłowa, Srebrna Perłowa, Błękitna',
              'Jasne, „czyste" odcienie komunikują higienę i precyzję zabiegu',
            ],
            [
              'Salon fryzjerski i kosmetyczny',
              'Biała Perłowa, Różowa',
              'Jasne podłoże, na którym logo zostaje czytelne, a koperta wygląda odświętnie',
            ],
            [
              'Restauracja, winiarnia, fine dining',
              'Czerwony, Butelkowa Zieleń, Czarny',
              'Czerwień niesie ciepło kuchni, a głębokie odcienie sprawiają, że voucher wygląda jak zaproszenie',
            ],
            [
              'Studio tatuażu i barbershop',
              'Czarny, Złoty',
              'Czerń jest podstawowym kolorem tej branży, a czerń na złocie — jej częstym zestawieniem',
            ],
            [
              'Hotel i obiekt wypoczynkowy',
              'Złoty, Ecru, Jeansowy',
              'Voucher pobytowy wręcza się do ręki, więc liczy się to, jak koperta wygląda z bliska',
            ],
            [
              'Kawiarnia, kwiaciarnia, pracownia rzemieślnicza',
              'Eko, Matcha, Zielony',
              'Papier kraftowy i zielenie mówią o materiale i naturze, a nie o luksusie',
            ],
            [
              'Teatr, filharmonia, instytucja kultury',
              'Granatowy, Czerwony',
              'Karnet w prezencie potrzebuje oprawy uroczystej, ale nie weselnej',
            ],
          ],
        },
      },
      {
        id: 'kolor-do-okazji',
        heading: 'Jaki kolor koperty na voucher wybrać na święta i inne okazje',
        paragraphs: [
          `Na okazję sezonową najlepiej zamówić osobną, krótką serię kopert w jej kolorze, a podstawową serię zostawić w barwach marki. Koperty z nadrukiem realizujemy od ${DEFAULT_PRICING.moqWithPrint} sztuk, więc seria świąteczna nie musi być większa niż liczba bonów, które salon realnie sprzeda w grudniu.`,
          `Serię sezonową trzeba zamówić z wyprzedzeniem. Koperty z nadrukiem wysyłamy w ${DEFAULT_PRICING.leadDaysStandard} dni roboczych, licząc od późniejszego z dwóch zdarzeń: akceptacji wizualizacji albo zaksięgowania wpłaty. Jak zaplanować ten termin wstecz od daty sprzedaży, pokazujemy w poradniku o [terminach realizacji kopert](/blog/szybka-realizacja-kopert-terminy-i-ekspres).`,
        ],
        table: {
          caption: 'Dobór koloru koperty na voucher do okazji',
          head: ['Okazja', 'Odcienie', 'Na co zwrócić uwagę'],
          rows: [
            [
              'Boże Narodzenie',
              'Czerwony, Butelkowa Zieleń, Złoty',
              'Na złocie drukujemy wyłącznie ciemnym kolorem — złote logo pokażemy na wizualizacji w wersji ciemnej',
            ],
            [
              'Walentynki',
              'Czerwony, Różowa',
              'Czerwień przyjmuje czerń, biel i złoto; na Różowej drukujemy kolorem ciemnym',
            ],
            [
              'Dzień Kobiet i Dzień Matki',
              'Różowa, Biała Perłowa, Złoty',
              'Biała Perłowa to jedyny papier z połyskiem, który przyjmuje logo wielobarwne',
            ],
            [
              'Sylwester i gala noworoczna',
              'Srebrna Perłowa, Czarny',
              'Na srebrze drukujemy tylko ciemnym kolorem, na czerni — jasnym',
            ],
            [
              'Cały rok',
              'Kolor marki',
              'Seria podstawowa, do której wraca się przy każdej sprzedaży bonu',
            ],
          ],
        },
      },
      {
        id: 'metalik-i-perla',
        heading: 'Kiedy wybrać kopertę perłową lub metaliczną na voucher',
        paragraphs: [
          'Papier perłowy albo metaliczny warto wybrać, gdy bon wręcza się do ręki i koperta ma zastąpić opakowanie prezentu. Połysk zmienia się razem z kątem padania światła, więc najlepiej pracuje z bliska — przy kontuarze, przy stoliku, w dłoni obdarowanego. W palecie Envelopes połysk mają trzy odcienie: [Złoty](/koperty/zloty), [Srebrna Perłowa](/koperty/srebrna-perlowa) i [Biała Perłowa](/koperty/biala-perlowa).',
          'Połysk ma sam papier. Złocenia ani srebrzenia folią nie wykonujemy — logo na każdym z tych odcieni jest drukowane, a jego kolor dobieramy do podłoża według tabeli niżej.',
          'Papier z połyskiem nie sprawdzi się, gdy imię obdarowanego ma być wpisane ręcznie: mokry tusz schnie na nim wolniej i zostawia przerywany ślad. Imię drukujemy wtedy w ramach usługi [personalizowane koperty](/koperty-personalizowane), w tym samym przebiegu co logo.',
        ],
        table: {
          caption: 'Koperty z połyskiem na voucher: charakter odcienia i kolor nadruku logo',
          head: ['Odcień', 'Charakter', 'Kolor nadruku logo'],
          rows: [
            [
              'Złoty (metaliczny)',
              'Ciepły i odświętny, ustawia rangę prezentu',
              'Tylko ciemny: czerń, granat, brąz, butelkowa zieleń',
            ],
            [
              'Srebrna Perłowa',
              'Chłodny i nowoczesny, czyta się jako metal',
              'Tylko ciemny: czerń, granat, grafit',
            ],
            [
              'Biała Perłowa',
              'Jasny i uroczysty, nie narzuca koloru zawartości',
              'Każdy poza bardzo jasnymi, także logo wielobarwne',
            ],
          ],
        },
      },
      {
        id: 'checklista',
        heading: 'Pięć pytań przed wyborem koperty na voucher',
        paragraphs: ['Te pytania porządkują decyzję, zanim otworzą Państwo konfigurator.'],
        list: [
          'Czy bon ma format DL i leży w kopercie płasko, bez zaginania?',
          'Czy kolor podstawowej serii pasuje do logo i wnętrza lokalu?',
          'Czy logo zachowa kontrast na wybranym papierze — zwłaszcza na złocie i srebrze?',
          'Czy na najbliższy sezon potrzebna jest osobna, krótka seria w kolorze okazji?',
          'Czy bon będzie wręczany do ręki, czy wysyłany pocztą z adresem obdarowanego?',
        ],
      },
    ],
    cta: 'W konfiguratorze wybiorą Państwo odcień i od razu zobaczą cenę serii. Wizualizację z logo przesyłamy do akceptacji przed drukiem.',
    ctaConfigure: { label: 'Dobierz kolor koperty na voucher', format: 'DL', print: true },
    pillar: { href: '/koperty-na-vouchery', anchor: 'koperty na vouchery' },
  },
  {
    /* content-plan.md poz. 46 — treść wspierająca filar F1, cel GEO.
       Rozgraniczenia (pkt 8 briefu SEO):
       - wobec F1 `/koperty-z-nadrukiem`: filar podaje próg jako parametr
         sprzedażowy (tytuł, pasek faktów, wiersz specyfikacji i jedno pytanie
         w `PRINT_FAQ_ITEMS`), ten wpis odpowiada na obiekcję stojącą za
         pytaniem — „dlaczego akurat tyle" i „co zrobić, gdy potrzebuję mniej";
       - wobec poz. 9 (koszt zamówienia): zero kwot i zero tabeli nakładów.
         Koszt krótkiej serii należy do tamtego wpisu; tutaj pada wyłącznie
         zdanie o stałej stawce jednostkowej, bez liczby;
       - wobec poz. 16 (terminy): termin pada raz i bez liczby dni — wpis mówi
         tylko tyle, że nakład go nie zmienia;
       - wobec poz. 7 (pliki do druku): zero wymagań plikowych. Sprawdzenie
         pliku występuje jako etap pracy, nie jako specyfikacja.
       `FAQPage` zostaje wyłącznie na filarze — wpis nie dostaje własnego,
       mimo że dwa nagłówki mają formę pytań (zasada z poz. 7, 8 i 9).

       Slug niesie liczbę, bo jest częścią frazy docelowej. Zmiana progu
       w `DEFAULT_PRICING` przepisze treść i tytuł, ale **nie adres** — URL
       zostaje stały, a rozjazd trzeba wtedy rozstrzygnąć przekierowaniem. */
    slug: 'dlaczego-koperty-z-nadrukiem-od-10-sztuk',
    title: `Dlaczego koperty z nadrukiem są od ${DEFAULT_PRICING.moqWithPrint} sztuk`,
    lead: `Minimum przy nadruku to ${DEFAULT_PRICING.moqWithPrint} sztuk, bo część pracy wygląda tak samo przy każdym nakładzie. Wyjaśniamy próg i to, co zrobić, gdy potrzebują Państwo mniej.`,
    category: 'Poradniki',
    date: '2026-09-14',
    /* Akapit o wydarzeniach kameralnych (poz. 25) i grupach szkoleniowych (poz. 27) */
    /* Minimum kopert gładkich: 10 sztuk zamiast 1 (12 października) */
    /* 30 grudnia: koperta indywidualna od 1 sztuki jako pierwsza droga przy małej liczbie */
    updated: '2026-12-30',
    readingMinutes: 6,
    colorId: 'biala-perlowa',
    format: 'DL',
    /* Kadr małej firmy usługowej — dotąd nieużywany w treści blogowej.
       Pokazuje dokładnie tego czytelnika, do którego wpis mówi: jedno logo,
       krótka seria, pierwszy zakup kopert firmowych. */
    showcaseFile: 'biala-perlowa-koperta-dl-nadruk-logo-auto-detailing',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-nadruk-od-10-sztuk',
    /* Kadr karty OG przycięty do górnej części zdjęcia — przykładowa nazwa
       firmy z nadruku zostaje poza kadrem. Karta krąży bez kontekstu strony,
       a zdanie o przykładowych nadrukach stoi na stronie (zasada z poz. 9). */
    ogImageAlt:
      'Zamknięta koperta DL Biała Perłowa leżąca na szczotkowanym metalu, kadr z poradnika o minimalnym nakładzie',
    keywords: [
      'koperty z nadrukiem od 10 sztuk',
      'minimalna ilość kopert z nadrukiem',
      'koperty z logo małe ilości',
      'koperty z nadrukiem dla małej firmy',
    ],
    intro: `Koperty z nadrukiem realizujemy od ${DEFAULT_PRICING.moqWithPrint} sztuk, bo każde zamówienie z logo przechodzi przez ten sam zestaw czynności niezależnie od nakładu: sprawdzenie pliku, wizualizację do akceptacji, przygotowanie do druku i kontrolę pierwszych kopert. Tej pracy nie fakturujemy osobno — jest wliczona w stawkę za nadruk, a minimalny nakład jest warunkiem, na którym taka konstrukcja ceny się broni. Poniżej rozpisujemy, co składa się na próg, ile to jest ${DEFAULT_PRICING.moqWithPrint} kopert w praktyce i co zrobić, gdy potrzebują Państwo mniej.`,
    sections: [
      {
        id: 'skad-prog',
        heading: `Skąd bierze się minimum ${DEFAULT_PRICING.moqWithPrint} sztuk przy nadruku`,
        paragraphs: [
          'Próg wynika z kosztu przygotowania, a nie z ceny papieru. Zanim ruszy druk, zamówienie przechodzi przez cztery czynności, których nakład nie skraca: weryfikację pliku z logo, wizualizację wysłaną Państwu do akceptacji, ustawienie druku pod format i kolor papieru oraz kontrolę pierwszych kopert z serii. Ta praca wygląda tak samo przy pięciu kopertach i przy pięciuset.',
          'Taki koszt można rozliczyć na dwa sposoby: doliczyć opłatę przygotowawczą do każdego zamówienia albo ustalić minimalny nakład. Wybraliśmy drugi, bo pierwszy oznacza pozycję na fakturze, której klient przy pierwszym zakupie nie umie przewidzieć. Listę opłat, których nie doliczamy, zestawiliśmy w poradniku [cena kopert z nadrukiem i koszt zamówienia](/blog/cena-kopert-z-nadrukiem-i-koszt-zamowienia#czego-nie-doliczamy).',
          'To samo minimum obowiązuje przy personalizacji, czyli przy nadruku danych odbiorcy. Kolejność pracy jest tam identyczna: najpierw sprawdzamy plik z listą, potem wysyłamy wizualizację, a dopiero po akceptacji drukujemy. Mechanizm samej usługi opisuje strona [personalizowane koperty](/koperty-personalizowane).',
        ],
        table: {
          caption: 'Praca przy zamówieniu kopert z nadrukiem: co rośnie z nakładem, a co nie',
          head: ['Etap', 'Na czym polega', 'Czy rośnie z nakładem'],
          rows: [
            [
              'Sprawdzenie pliku z logo',
              'Grafik ocenia, czy plik nadaje się do druku w docelowym rozmiarze nadruku',
              'Nie — plik jest jeden, niezależnie od liczby kopert',
            ],
            [
              'Wizualizacja do akceptacji',
              'Podgląd logo na wybranym kolorze koperty, wysyłany e-mailem razem z poprawkami',
              'Nie — wizualizację przygotowujemy raz dla całej serii',
            ],
            [
              'Przygotowanie do druku',
              'Ustawienie pod format DL, kolor papieru i miejsce nadruku na ściance',
              'Nie',
            ],
            [
              'Kontrola pierwszych kopert',
              'Porównanie odbitki z wizualizacją zaakceptowaną przez Państwa',
              'Nie',
            ],
            [
              'Druk serii',
              'Kolejne koperty z tym samym nadrukiem',
              'Tak — to jedyny etap, który rośnie razem z nakładem',
            ],
            [
              'Pakowanie i wysyłka',
              'Jedna przesyłka kurierska na całe zamówienie',
              'Nie — liczba kopert nie mnoży liczby paczek',
            ],
          ],
        },
      },
      {
        id: 'ile-to-jest',
        heading: `Ile to jest ${DEFAULT_PRICING.moqWithPrint} kopert w praktyce`,
        paragraphs: [
          'Dziesięć kopert to nakład jednej okazji, a nie zapas na rok. Tyle schodzi przy jednej grupie szkoleniowej, przy dokumentach wydawanych klientom w ciągu tygodnia albo przy pierwszej partii bonów w małym salonie.',
          'Próg ma znaczenie przede wszystkim dla firm, które zamawiają koperty z logo po raz pierwszy. Nadruk sprawdzają Państwo na krótkiej serii i widzą go na realnym papierze, zanim zdecydują o większym nakładzie. Kilkaset kopert leżących w szafie nie jest do tego potrzebne.',
          'Poniższe sytuacje mieszczą się w minimalnym nakładzie albo niewiele go przekraczają.',
        ],
        list: [
          'Komplet dokumentów wydawany klientowi po zakończonej usłudze — jedna koperta na klienta',
          'Certyfikaty dla jednej grupy szkoleniowej albo jednej edycji kursu',
          'Pierwsza partia bonów podarunkowych, zanim wiadomo, ile ich zejdzie',
          'Zaproszenia na kameralne wydarzenie firmowe albo na spotkanie zarządu',
          'Korespondencja do kilkunastu kluczowych kontrahentów',
          'Seria próbna przed większym zamówieniem — ten sam papier i ten sam nadruk',
        ],
      },
      {
        id: 'minimum-na-pozycje',
        heading: 'Minimum liczy się dla jednej pozycji, nie dla całego zamówienia',
        paragraphs: [
          `Próg dotyczy jednej konfiguracji: jednego koloru koperty z jednym plikiem nadruku. Zamówienie może obejmować kilka takich pozycji — każdą ustawiają Państwo osobno w konfiguratorze i dodają do koszyka jako oddzielną pozycję.`,
          `Dwa kolory z tym samym logo to więc dwie pozycje po ${DEFAULT_PRICING.moqWithPrint} sztuk, czyli ${2 * DEFAULT_PRICING.moqWithPrint} kopert łącznie. Dostawę naliczamy raz na całe zamówienie, niezależnie od liczby pozycji, więc rozbicie serii na kolory nie mnoży kosztu przesyłki.`,
          'Inaczej działa łączenie usług. Logo firmowe i dane odbiorcy drukujemy w jednym przebiegu, więc koperta z nadrukiem i z personalizacją to nadal jedna pozycja, a nie dwie — i jedno minimum, a nie dwa.',
        ],
      },
      {
        id: 'mniej-niz-minimum',
        heading: `Co zrobić, gdy potrzebują Państwo mniej niż ${DEFAULT_PRICING.moqWithPrint} kopert`,
        paragraphs: [
          `Kopertę z nadrukiem w liczbie od 1 sztuki projektują Państwo sami, w [konfiguratorze koperty indywidualnej](/koperta-indywidualna). Logo, tekst albo zdjęcie ustawia się na podglądzie, a projekt akceptuje, dodając kopertę do koszyka. Odpada więc wizualizacja od grafika, czyli jedna z czynności, z których bierze się próg.`,
          `Pierwsza taka koperta DL z nadrukiem po jednej stronie kosztuje ${formatPrice(SINGLE_FIRST)} brutto, a każda kolejna z tym samym projektem ${formatPrice(PRINTED_UNIT.unitTotal)}. Do ${SINGLE_CHEAPER_UP_TO} sztuk wychodzi to taniej niż najmniejsza seria z nadrukiem za ${formatPrice(SMALLEST_PRINTED_SERIES)}. Przy większej liczbie lepiej zamówić od razu ${DEFAULT_PRICING.moqWithPrint} kopert.`,
          `Drugą drogą jest koperta gładka w tym samym papierze i kolorze co wersja z nadrukiem. Zamawia się ją od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze i wysyłamy ją szybciej, bo nie przechodzi przez produkcję, a zapas bez nadruku przyda się do każdej korespondencji. Ten sam odcień wybiorą Państwo w [palecie kolorów kopert ozdobnych](/#kolory).`,
          'Trzecią drogą jest zamówienie pełnej serii i zostawienie zapasu. Logo firmowe nie zmienia się co miesiąc, więc nadrukowana koperta nie traci ważności — inaczej niż nadruk z datą wydarzenia, który zestarzeje się razem z nim.',
          'Czwarta droga to połączenie potrzeb. Jeśli w tym samym miesiącu wychodzą pisma do klientów, jedno zaproszenie i komplet dokumentów, to jest to jedna seria kopert z logo, a nie trzy osobne zamówienia.',
          'Wydarzenia kameralne mieszczą się w minimum najczęściej: kolacja branżowa, śniadanie prasowe i spotkanie zarządu mają listy gości krótsze niż nakłady przyjęte w drukarniach. Jak planuje się taką wysyłkę, pokazuje strona [koperty na zaproszenia firmowe](/koperty-dla-agencji-eventowych). Podobnie edycje kursów i szkoleń liczą często kilkunastu absolwentów — zasady zamawiania krótkich partii pod poszczególne grupy zebraliśmy na stronie [koperty na certyfikaty](/koperty-na-certyfikaty).',
        ],
        table: {
          caption: 'Rozwiązania, gdy potrzeba mniej kopert niż wynosi minimalny nakład',
          head: ['Sytuacja', 'Rozwiązanie', 'Na co zwrócić uwagę'],
          rows: [
            [
              'Jedna koperta albo kilka z tym samym projektem',
              'Koperta indywidualna od 1 sztuki, projektowana samodzielnie',
              'Projekt akceptują Państwo na podglądzie, więc pisownię i układ trzeba sprawdzić przed zamówieniem',
            ],
            [
              'Kilka kopert do pojedynczych odbiorców',
              `Koperty gładkie od ${DEFAULT_PRICING.moqWithoutPrint} sztuk, dane nadawcy dopisane odręcznie; reszta zostaje jako zapas`,
              'Na kopercie nie ma wtedy logo — markę niesie zawartość',
            ],
            [
              'Kilka kopert na jedno wydarzenie',
              'Pełna seria z nadrukiem okolicznościowym',
              'Nadruk z datą przestanie być użyteczny po wydarzeniu',
            ],
            [
              'Kilka kopert miesięcznie, ale stale',
              'Jedno zamówienie z logo i zapas na kolejne miesiące',
              'Logo stałe nie traci ważności, więc zapas się nie marnuje',
            ],
            [
              'Próba przed większym nakładem',
              'Krótka seria w docelowym kolorze i z docelowym plikiem',
              'Ten sam papier i ten sam nadruk co w serii właściwej',
            ],
          ],
        },
      },
      {
        id: 'krotka-seria',
        heading: `Czy przy ${DEFAULT_PRICING.moqWithPrint} sztukach nadruk wychodzi tak samo`,
        paragraphs: [
          'Tak. Krótka seria idzie tą samą drogą co duża: ten sam papier, to samo przygotowanie, ta sama kontrola przed pakowaniem. Uproszczonego trybu dla małych zamówień nie mamy — a to on byłby jedynym powodem, dla którego krótka seria mogłaby wypaść gorzej.',
          'Wizualizację przygotowuje grafik i przesyła ją do akceptacji, niezależnie od tego, ile kopert Państwo zamawiają. Kolejne wersje po Państwa uwagach też nie są dodatkowo płatne. Do druku trafia wyłącznie wersja zatwierdzona.',
          'Termin realizacji również nie zależy od nakładu — liczymy go od akceptacji wizualizacji oraz od zaksięgowania wpłaty, a nie od liczby kopert. Jak ustawić ten termin wstecz od daty wydarzenia, pokazujemy w poradniku o [szybkiej realizacji kopert](/blog/szybka-realizacja-kopert-terminy-i-ekspres).',
          'Nie ma też dopłaty za krótką serię. Stawka za jedną kopertę z nadrukiem jest stała, bo rabatów ilościowych nie stosujemy — krótka seria kosztuje za sztukę dokładnie tyle, co seria tysięczna.',
        ],
      },
      {
        id: 'checklista',
        heading: 'Zanim zamówią Państwo pierwszą serię z nadrukiem',
        paragraphs: [
          'Sześć punktów do sprawdzenia w konfiguratorze, zanim zamówienie trafi do koszyka.',
        ],
        list: [
          `Ilość co najmniej ${DEFAULT_PRICING.moqWithPrint} sztuk w jednej pozycji — kilka kolorów to kilka pozycji i kilka minimów`,
          'Plik z logo gotowy do druku — konfigurator przyjmie zamówienie dopiero z załączonym plikiem',
          'Kolor koperty dobrany do logo — na ciemnym papierze drukujemy jasnym kolorem, na jasnym ciemnym',
          'Uwagi dla grafika wpisane przy pliku, jeśli logo ma stanąć w konkretnym miejscu ścianki',
          'Adres e-mail, na który ma przyjść wizualizacja do akceptacji',
          'Zapas policzony na kolejne wysyłki, jeśli logo jest stałe, a korespondencja cykliczna',
        ],
      },
    ],
    cta: `Konfigurator otworzy się z formatem DL i włączonym nadrukiem. Nakład ustawiają Państwo od ${DEFAULT_PRICING.moqWithPrint} sztuk, a cenę serii widzą od razu.`,
    ctaConfigure: { label: 'Wyceń krótką serię z nadrukiem', format: 'DL', print: true },
    pillar: { href: '/koperty-z-nadrukiem', anchor: 'koperty z nadrukiem' },
  },
  {
    /* content-plan.md poz. 40 — treść wspierająca filar F2
       (`/koperty-personalizowane`), cel KONWERSJA. Fraza główna
       `personalizowana koperta na pieniądze` przechodzi z `keywords` pillara
       K8 do tego wpisu — jedna fraza, jeden właściciel w serwisie.

       Rozgraniczenia (pkt 8 briefu SEO):
       - wobec pillara K8 `/koperty-na-pieniadze` (poz. 39): pillar sprzedaje
         kopertę gładką — kolory, banknoty, cenę sztuki. Wpis
         sprzedaje usługę i odpowiada na jedno pytanie: czy imię na kopercie
         ma sens. Link kontekstowy do pillara stoi w pierwszej sekcji;
       - wobec filara F2: filar rozkłada cenę personalizacji na składniki
         i opisuje tryby przekazania danych; wpis liczy dopłatę dla całej
         serii i rozstrzyga, kiedy się zwraca;
       - wobec poz. 15 (lista imion): zero higieny danych — odmiana imienia
         w dedykacji pada w jednym akapicie z odesłaniem;
       - wobec poz. 16 (terminy): liczba dni pada raz, arytmetyka kalendarza
         zostaje w tamtym wpisie;
       - wobec poz. 44 (pieniądze na ślub) i klastra K7: gość weselny
         z jedną kopertą dostaje jeden akapit bez doboru koloru (od
         30 grudnia 2026 także kopertę indywidualną od 1 sztuki), bony
         i vouchery nie występują. Od 8 października 2026 ten akapit
         odsyła do wpisu poz. 44, który dobór koloru opisuje.
       `FAQPage` zostaje na filarach — wpis nie dostaje własnego. */
    slug: 'personalizowana-koperta-na-pieniadze-kiedy-warto',
    /* Tytuł z planu („…kiedy się opłaca") dawał 67 znaków z sufiksem marki;
       „kiedy warto" mieści się w 62, tak jak poz. 15. Wariant „się opłaca"
       niesie nagłówek pierwszej sekcji. */
    title: 'Personalizowana koperta na pieniądze — kiedy warto',
    /* Lead zasila `description`. Jeden konkret — próg, od którego usługa
       w ogóle wchodzi w grę — i jedna odpowiedź dla pojedynczego prezentu. */
    lead: `Personalizowana koperta na pieniądze: od ${DEFAULT_PRICING.moqWithPrint} sztuk z imionami z listy na premie i nagrody albo jedna z własnym projektem. Podpowiadamy, kiedy warto.`,
    category: 'Poradniki',
    date: '2026-09-24',
    /* Odnośnik do poz. 44 w sekcji o prezentach rodzinnych */
    /* Minimum kopert gładkich: 10 sztuk zamiast 1 (12 października) */
    /* 30 grudnia: koperta indywidualna od 1 sztuki przy jednym prezencie */
    updated: '2026-12-30',
    readingMinutes: 6,
    colorId: 'matcha',
    format: 'DL',
    /* Kadr „Z wyrazami uznania" — kontekst nagrody i premii, czyli persony,
       dla której personalizacja realnie się zwraca. Dotąd nieużywany w treści
       blogowej. Trzy kadry z personalizacją imienną są okładkami poz. 8, 14
       i 15, a te wpisy pokazują najnowsze wpisy w „Powiązanych" — powtórzony
       kadr stanąłby tam obok własnej okładki. Akapit o wspólnej formule
       w sekcji `premie-i-nagrody` mówi, co widać na zdjęciu. */
    showcaseFile: 'matcha-koperta-dl-nadruk-wyrazy-uznania',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-personalizowana-koperta-na-pieniadze',
    /* Karta z dolnej części kadru (`scripts/og-card.mjs` na wycinku) — inna
       kompozycja niż karta `/koperty-na-certyfikaty` z tego samego zdjęcia. */
    ogImageAlt:
      'Koperta DL w kolorze Matcha odwrócona klapką do góry na jasnym drewnie, za nią róg drugiej koperty z białym nadrukiem „Z wyrazami uznania”',
    keywords: [
      'personalizowana koperta na pieniądze',
      'koperta na pieniądze z imieniem',
      'koperty na premie z imieniem',
      'koperty na nagrody pieniężne',
    ],
    intro:
      'Personalizowana koperta na pieniądze to koperta z imieniem obdarowanego wydrukowanym na przedniej ściance — innym na każdej sztuce z serii. Opłaca się wtedy, gdy wręczają Państwo naraz wiele kopert różnym osobom: premie, nagrody albo prezenty dla całej rodziny. Przy pojedynczym prezencie imię i życzenia dodają Państwo sami, na kopercie indywidualnej od 1 sztuki, albo podpisują odręcznie kopertę gładką. Poniżej liczymy dopłatę dla typowych serii i pokazujemy, co zrobić, gdy obdarowanych jest mniej.',
    sections: [
      {
        id: 'kiedy-sie-oplaca',
        heading: 'Kiedy personalizowana koperta na pieniądze się opłaca',
        paragraphs: [
          `Personalizowana koperta na pieniądze z imieniem z listy opłaca się, gdy spełnione są trzy warunki naraz: kopert jest co najmniej ${DEFAULT_PRICING.moqWithPrint}, każda trafia do innej osoby, a do dnia wręczenia zostało dość czasu na produkcję. Gdy osób jest mniej, zostaje [koperta indywidualna](/koperta-indywidualna) od 1 sztuki, a gdy brakuje czasu, koperta gładka podpisana odręcznie.`,
          'Personalizacja oznacza, że każda koperta z serii dostaje własny tekst: imię obdarowanego, imię z krótką dedykacją albo nazwę roli, np. „Dla Zespołu”. Wspólny napis na wszystkich kopertach to inna usługa — nadruk okolicznościowy. Wychodzi taniej za sztukę, ale wymaga pliku z grafiką napisu.',
          'Kopertę gładką — kolory, banknoty i cenę pojedynczej sztuki — opisujemy na stronie [koperty na pieniądze](/koperty-na-pieniadze). Ten poradnik rozstrzyga tylko jedną sprawę: czy na kopercie ma stanąć imię.',
        ],
        table: {
          caption: 'Kiedy wybrać personalizację, a kiedy kopertę gładką na prezent pieniężny',
          head: ['Sytuacja', 'Co wybrać', 'Dlaczego'],
          rows: [
            [
              'Jeden prezent dla jednej osoby',
              'Koperta indywidualna z imieniem i życzeniami albo gładka, podpisana odręcznie',
              `Kopertę indywidualną zamawia się od 1 sztuki, a personalizację z listy od ${DEFAULT_PRICING.moqWithPrint}`,
            ],
            [
              'Kilka osób, ta sama okazja',
              'Koperty indywidualne, gładkie albo seria dopełniona do minimum',
              'Każde imię na kopercie indywidualnej to osobny projekt. Dopełnienie serii ma sens, gdy te same osoby dostaną koperty także przy kolejnej okazji',
            ],
            [
              `${DEFAULT_PRICING.moqWithPrint} i więcej osób naraz`,
              'Personalizacja — imię na każdej kopercie',
              'Koperty nie mylą się przy wręczaniu i nikt nie wypisuje ich ręcznie',
            ],
            [
              'Ten sam napis dla wszystkich',
              'Nadruk okolicznościowy',
              'Jeden projekt dla całej serii, bez listy imion',
            ],
            [
              'Premie i nagrody w firmie',
              'Personalizacja i logo firmy na zamknięciu',
              'Imię pracownika na przodzie, marka widoczna przy otwieraniu',
            ],
            [
              'Wręczenie za kilka dni',
              'Ekspres albo koperta gładka',
              'Koperta gładka nie czeka na akceptację wizualizacji, więc to najkrótsza droga',
            ],
          ],
        },
      },
      {
        id: 'koszt-serii',
        heading: 'Ile kosztuje imię na każdej kopercie w serii',
        paragraphs: [
          `Personalizacja dolicza do każdej koperty stałą kwotę ${formatPrice(DEFAULT_PRICING.personalization)} brutto, niezależnie od długości tekstu i od nakładu. Imię z dedykacją kosztuje więc tyle samo co samo imię, a dopłata za serię rośnie dokładnie proporcjonalnie do liczby kopert — rabatów ilościowych nie stosujemy.`,
          'Przy prezencie pieniężnym ta dopłata jest zwykle niewielką częścią kwoty, którą koperta niesie. O opłacalności rozstrzygają więc minimalny nakład i termin, a nie cena — dlatego tym dwóm sprawom poświęcamy kolejne sekcje.',
          'Tabela porównuje całą serię w dwóch wariantach: gładkim i z imieniem na każdej kopercie. Dostawy w niej nie ma — naliczamy ją raz na zamówienie, więc nie zmienia różnicy między wariantami. Rozbicie ceny jednej koperty na składniki podaje cennik na stronie [personalizowane koperty](/koperty-personalizowane#cena).',
        ],
        table: {
          caption:
            'Koszt serii kopert DL na pieniądze: gładkich i z imieniem na każdej kopercie, kwoty brutto bez dostawy',
          head: ['Liczba kopert', 'Koperty gładkie', 'Z imieniem na każdej', 'Dopłata za imiona'],
          rows: MONEY_SERIES_ROWS.map((row) => [
            `${row.quantity} szt.`,
            formatPrice(row.plain),
            formatPrice(row.named),
            formatPrice(row.surcharge),
          ]),
        },
      },
      {
        id: 'mniej-niz-minimum',
        heading: `Co zrobić, gdy obdarowanych jest mniej niż ${DEFAULT_PRICING.moqWithPrint}`,
        paragraphs: [
          `Kopertę dla jednej osoby projektują Państwo sami w [konfiguratorze koperty indywidualnej](/koperta-indywidualna): imię, życzenia albo zdjęcie, od 1 sztuki. Koperta DL z nadrukiem po jednej stronie kosztuje ${formatPrice(SINGLE_FIRST)} brutto, a każdy następny projekt w tym samym zamówieniu, na przykład z innym imieniem, jest tańszy o ${formatPrice(DEFAULT_PRICING.individual.nextDesignDiscount)}. Projekt akceptuje się na podglądzie, więc produkcja nie czeka na wizualizację.`,
          `Drugą drogą jest koperta gładka z imieniem dopisanym odręcznie. Zamawia się ją od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze i wysyłamy ją szybciej, bo nie przechodzi przez produkcję. Te, które zostaną, nie mają imienia ani daty, więc czekają na następną okazję. Do podpisu lepiej nadają się papiery matowe: na perłowym i metalicznym tusz schnie wolniej i łatwo go rozmazać. Gotowe formuły podaje poradnik [jak podpisać kopertę](/blog/jak-podpisac-koperte).`,
          'Trzecią drogą jest dopełnienie serii kopertami na kolejną okazję. Koperta z samym imieniem nie ma daty, więc ta sama osoba może dostać dwie — jedną na święta, drugą na urodziny. Na liście wystarczy wpisać to imię dwa razy, bo jeden wiersz to zawsze jedna koperta.',
          `Próg przy imionach z listy wynika z pracy wykonywanej przed drukiem — sprawdzenia listy i wizualizacji do akceptacji — która wygląda tak samo przy pięciu i przy pięćdziesięciu kopertach. Uzasadnienie rozpisujemy w poradniku [dlaczego koperty z nadrukiem są od ${DEFAULT_PRICING.moqWithPrint} sztuk](/blog/dlaczego-koperty-z-nadrukiem-od-10-sztuk).`,
        ],
      },
      {
        id: 'premie-i-nagrody',
        heading: 'Premie i nagrody pieniężne w kopercie z imieniem',
        paragraphs: [
          'W firmie personalizacja rozwiązuje problem, którego koperta gładka nie rozwiązuje: przy kilkunastu kopertach z różnymi kwotami każda musi trafić do właściwej osoby. Imię wydrukowane na przodzie zastępuje karteczki i dopiski ołówkiem, a koperty da się ułożyć w kolejności wręczania bez zaglądania do środka.',
          'Kwota nie powinna stać na kopercie i nie jest nam potrzebna w pliku. Wystarczy imię i nazwisko, a w drugim wierszu — jeśli trzeba — dział albo stanowisko. Kolumnę z kwotami prosimy usunąć z arkusza przed wgraniem.',
          `Na tekst inny dla każdej osoby szablon imienny ma osobną kolumnę „${DEDICATION_COLUMN_LABEL}”. Wchodzi do niej np. „za 15 lat pracy” przy nagrodzie jubileuszowej albo nazwa konkursu. Wspólną formułę dla całej serii — jak „Z wyrazami uznania” na zdjęciu otwierającym ten poradnik — drukujemy jako nadruk z pliku graficznego, w tym samym przebiegu co imiona.`,
          'Logo firmy najlepiej przenieść na zamknięcie koperty. Przód zostaje wtedy w całości dla imienia, a marka pokazuje się w chwili otwierania. Nadruk na zamknięciu opisujemy na stronie [koperty z nadrukiem](/koperty-z-nadrukiem).',
          'Tak samo działa to w szkołach, klubach sportowych i fundacjach, które wręczają nagrody pieniężne albo stypendia na scenie. Imię na kopercie pozwala wywoływać laureatów po kolei, bez sprawdzania zawartości przed każdym wręczeniem.',
        ],
        table: {
          caption: 'Co może stać na kopercie z premią lub nagrodą i ile kosztuje jedna koperta DL',
          head: ['Na kopercie', 'Usługi', 'Cena brutto/szt.'],
          rows: [
            ['Samo imię i nazwisko', 'Personalizacja', formatPrice(MONEY_NAMED.unitTotal)],
            [
              'Imię i dedykacja inna dla każdej osoby',
              'Personalizacja — dedykacja w arkuszu',
              formatPrice(MONEY_NAMED.unitTotal),
            ],
            [
              'Imię i wspólna formuła na przodzie',
              'Personalizacja i nadruk na przodzie',
              formatPrice(MONEY_NAMED_FRONT_PRINT.unitTotal),
            ],
            [
              'Imię na przodzie, logo firmy na zamknięciu',
              'Personalizacja i nadruk na zamknięciu',
              formatPrice(MONEY_NAMED_FLAP_PRINT.unitTotal),
            ],
            [
              'Imię i formuła na przodzie, logo na zamknięciu',
              'Personalizacja i nadruk po obu stronach',
              formatPrice(MONEY_NAMED_BOTH_PRINTS.unitTotal),
            ],
          ],
        },
      },
      {
        id: 'prezenty-rodzinne',
        heading: 'Imię na kopercie w prezentach rodzinnych',
        paragraphs: [
          'W prezentach rodzinnych personalizacja ma sens po stronie osoby, która wręcza wiele kopert naraz — nie po stronie gościa z jednym prezentem. Typowe przypadki to dziadkowie z kopertami dla wszystkich wnuków na święta albo para młoda, która po weselu rozlicza się z usługodawcami.',
          'Wiersz listy nie musi być imieniem. Para młoda może wpisać role: „Dla Zespołu”, „Dla Pani Fotograf”, „Dla Obsługi Sali”. Drukujemy dokładnie to, co stoi w wierszu, więc zapis warto przejrzeć, zanim zaakceptują Państwo wizualizację.',
          'Dedykacja zaczynająca się od „Dla” wymaga dopełniacza: „Dla Zosi”, a nie „Dla Zosia”. Samo imię i nazwisko zostaje w mianowniku. Zasady zapisu imion i nazwisk zebraliśmy w poradniku [koperty z imieniem i nazwiskiem — lista do nadruku](/blog/koperty-z-imieniem-i-nazwiskiem-jak-przygotowac-liste).',
          'Gość weselny listy imion nie potrzebuje. Wystarczy koperta gładka w odcieniu dobranym do uroczystości — jak ją dobrać do wesela, opisujemy w poradniku [koperty na pieniądze na ślub](/blog/koperty-na-pieniadze-na-slub-format-i-kolor). Imiona pary młodej można dopisać odręcznie albo wydrukować na jednej kopercie, projektując ją samodzielnie.',
        ],
      },
      {
        id: 'termin',
        heading: 'Ile wcześniej zamówić koperty na pieniądze z imionami',
        paragraphs: [
          `Koperty z imionami wysyłamy w ${workingDaysLabel(DEFAULT_PRICING.leadDaysStandard)}, a w trybie ekspresowym — w ${workingDaysLabel(DEFAULT_PRICING.leadDaysExpress)}. Termin liczymy od późniejszego z dwóch zdarzeń: zaksięgowania wpłaty i akceptacji wizualizacji. Czas dostawy kurierem dochodzi do niego osobno, więc przy uroczystości z ustaloną datą najbezpieczniej liczyć wstecz od dnia wręczenia.`,
          'Jeśli do wręczenia zostały dni, a nie tygodnie, zostają dwie drogi. Ekspres skraca produkcję za dopłatą od każdej koperty, ale nadal czeka na akceptację wizualizacji. Koperta gładka nie czeka na nic poza wpłatą — to najkrótsza droga w naszej ofercie.',
          'Jak policzyć datę zamówienia wstecz od dnia uroczystości i kiedy dopłata za ekspres faktycznie coś zmienia, pokazujemy w poradniku [szybka realizacja kopert — terminy i ekspres](/blog/szybka-realizacja-kopert-terminy-i-ekspres).',
        ],
      },
      {
        id: 'checklista',
        heading: 'Zanim zamówią Państwo koperty na pieniądze z imionami',
        paragraphs: ['Sześć punktów do sprawdzenia, zanim lista trafi do konfiguratora.'],
        list: [
          `Kopert z różnymi imionami jest co najmniej ${DEFAULT_PRICING.moqWithPrint} — jeśli mniej, wystarczy koperta indywidualna, koperta gładka albo seria dopełniona o kolejną okazję`,
          'Do dnia wręczenia zostało dość dni roboczych na akceptację wizualizacji, produkcję i dostawę',
          'Jeden wiersz listy to jedna koperta — imię wpisane dwa razy da dwie koperty',
          'Imiona w dedykacji są odmienione („Dla Zosi”), a samo imię i nazwisko zostaje w mianowniku',
          'Na liście nie ma kwot ani danych, które nie mają stanąć na kopercie',
          'Wspólna formuła albo logo firmy są gotowe jako plik graficzny, jeśli mają się znaleźć na kopercie',
        ],
      },
    ],
    /* Termin nad przyciskiem — warunek klastra K8 z keywords.md: klient
       detaliczny szuka koperty „na już", więc liczba dni stoi przed CTA. */
    cta: `Konfigurator otworzy się z personalizacją imienną. Koperty z imionami wysyłamy w ${workingDaysLabel(DEFAULT_PRICING.leadDaysStandard)} od wpłaty i akceptacji wizualizacji, a w ekspresie — w ${workingDaysLabel(DEFAULT_PRICING.leadDaysExpress)}.`,
    ctaConfigure: {
      label: 'Wyceń koperty na pieniądze z imionami',
      format: 'DL',
      personalization: true,
      /* Wariant „samo imię i nazwisko" — koperta z prezentem pieniężnym
         jest wręczana do ręki, więc szablon adresowy byłby do cofnięcia. */
      personalizationScope: 'imiona',
    },
    pillar: { href: '/koperty-personalizowane', anchor: 'personalizowane koperty' },
  },
  {
    /* content-plan.md poz. 41 — treść wspierająca filar K4 (`/koperty-dl`),
       cel RUCH. Fraza główna: `koperty na zaproszenia` — do dziś bez
       właściciela w serwisie.

       Pytanie wpisu: „mam zaproszenie o takim wymiarze — jak leży w kopercie
       DL?". Wpis zaczyna od karty, nie od nadawcy i nie od okazji.

       Rozgraniczenia (pkt 8 briefu SEO):
       - wobec filara F3: filar podaje wymiary i binarne „mieści się" dla
         dziesięciu wkładek każdego rodzaju. Wpis bierze wyłącznie wymiary
         zaproszeń z cenników drukarni i dokłada oś, której filar nie ma:
         luz wokół karty, czyli czy zaproszenie wypełnia kopertę, czy się
         w niej przesuwa;
       - wobec poz. 10: metoda pomiaru dla dowolnej wkładki, zapas i trzy
         drogi wyjścia zostają tam (odesłanie w pierwszej sekcji). Tutaj
         pomiar dotyczy tego, co ma tylko zaproszenie: kokardy, zawieszki,
         opaski, pieczęci i kart dołączanych;
       - wobec poz. 11: grubość kompletu na kartonie — jedno zdanie
         z odesłaniem, bez tabeli gramatur;
       - wobec poz. 25: zero fal kampanii, zero nakładu liczonego listą
         gości, zero doboru odcienia do charakteru wydarzenia i zero tabeli
         materiałów eventowych. Wydarzenie firmowe pada raz, jako okazja,
         z odnośnikiem;
       - wobec poz. 42 i 43: bez słownika ślubnego i bez personalizacji
         danych gości poza jednym zdaniem z odnośnikiem do F2 i — od
         publikacji poz. 43 — jednym odsyłaczem do tego wpisu (sekcja
         `jak-wlozyc`).

       C6 jest w sprzedaży od 28 grudnia 2026, więc karta A6 dostaje odnośnik
       do konfiguratora. Zaproszenie kwadratowe prowadzi do K4, które weszło
       do sprzedaży po C6. `FAQPage` zostaje na filarze. */
    slug: 'koperty-na-zaproszenia-jak-dobrac-koperte-dl',
    /* Od 22 grudnia 2026 tytuł mówi o wymiarach: wpis miał dużo wyświetleń na
       zapytania „wymiary zaproszeń" i „format zaproszenia do koperty", a prawie
       nikt go nie otwierał, bo wynik nie obiecywał wymiarów. */
    title: 'Koperty na zaproszenia — wymiary i dobór formatu',
    /* Lead zasila `description`. Jeden konkret — wymiar graniczny
       w centymetrach, czyli w jednostce, w której klient zna swoje
       zaproszenie — i trzy pytania, na które wpis odpowiada. */
    lead: `Koperty na zaproszenia i wymiary zaproszeń w jednej tabeli: DL, A6, kwadrat i A5. W kopercie DL zmieści się karta do ${DL_MAX_INSERT_CM}.`,
    category: 'Poradniki',
    date: '2026-09-24',
    /* Minimum kopert gładkich: 10 sztuk zamiast 1 (12 października) */
    updated: '2026-12-28',
    readingMinutes: 6,
    colorId: 'blekit-lupkowy',
    format: 'DL',
    /* Kadr „Chrzest Święty" — zaproszenie na uroczystość, która nie jest ani
       wydarzeniem firmowym (poz. 25), ani ślubem (poz. 42 i 43). Tylna
       koperta leży klapką do góry, więc zdjęcie pokazuje to, o czym mówi
       sekcja `jak-wlozyc`: klapkę biegnącą wzdłuż dłuższego boku. Dotąd
       nieużywany w treści blogowej. */
    showcaseFile: 'blekit-lupkowy-koperta-dl-nadruk-na-chrzest',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-koperty-na-zaproszenia',
    /* Karta z górnej części kadru (`scripts/og-card.mjs` na wycinku) — inna
       kompozycja niż karta strony koloru z tego samego zdjęcia. */
    ogImageAlt:
      'Koperta DL w kolorze Jeansowym leżąca klapką do góry na białych deskach, przed nią górna krawędź drugiej koperty tego samego formatu',
    keywords: [
      'koperty na zaproszenia',
      'koperta na zaproszenie',
      'koperta dl na zaproszenie',
      'jaka koperta do zaproszenia',
      'zaproszenie a6 w kopercie dl',
    ],
    /* Wstęp bez wymiaru granicznego — ten otwiera pierwszą sekcję, a dwa
       sąsiednie akapity z tą samą liczbą to szum (brief pkt 10.1). */
    intro: `Koperty na zaproszenia dobiera się do wymiaru zaproszenia — po złożeniu i razem ze wszystkimi dodatkami. W kopercie DL ${DL_FORMAT.dimensions} najlepiej leży karta w formacie DL, zaprojektowana właśnie pod nią. Karta A6 też wejdzie, ale będzie się przesuwać, a zaproszenie kwadratowe i A5 są na kopertę DL za szerokie. Poniżej pokazujemy, gdzie przebiega granica, jak leżą w kopercie typowe wymiary zaproszeń, jak zmierzyć zaproszenie z ozdobami i jaki wymiar zamówić w drukarni.`,
    sections: [
      {
        id: 'jakie-zaproszenie-zmiesci-koperta-dl',
        heading: 'Jakie zaproszenie zmieści koperta DL',
        paragraphs: [
          `Koperta DL zmieści zaproszenie o wymiarach do ${DL_MAX_INSERT.short} × ${DL_MAX_INSERT.long} mm, czyli ${DL_MAX_INSERT_CM}. To koperta pomniejszona o ${INSERT_CLEARANCE_MM} mm na szerokości i na długości — tyle zapasu potrzeba, żeby karta weszła jednym ruchem i nie zagięła się na rogu. Zaproszenie szersze od tej granicy nie wejdzie, nawet jeśli jest krótsze od koperty.`,
          `Nazwa „DL" oznacza dwie różne rzeczy. Zaproszenie w formacie DL ma ${insertCm(INVITE_DL)} i jest projektowane pod kopertę, a koperta DL jest od niego nieco większa. Jeśli projekt zaproszenia ustawiono na wymiar samej koperty, karta nie wejdzie do środka — zapasu nie ma wcale.`,
          'Zasady są te same dla zaproszenia na chrzest, komunię, urodziny, jubileusz i wydarzenie firmowe: o kopercie decyduje wymiar karty, a nie okazja. Tabela poniżej zestawia typowe wymiary zaproszeń z cenników drukarni oraz dwa wymiary graniczne i pokazuje, ile luzu zostaje wokół karty w kopercie DL. Metodę pomiaru dla wkładek innych niż zaproszenia opisujemy w poradniku [jaki format koperty wybrać do wkładki](/blog/jaki-format-koperty-wybrac-do-wkladki).',
        ],
        table: {
          caption:
            'Typowe wymiary zaproszeń i to, jak leżą w kopercie DL — luz liczony z wymiarów katalogowych koperty',
          head: ['Zaproszenie', 'Wymiar netto', 'Luz w kopercie DL', 'Jak leży'],
          rows: INVITATION_SIZES.map((size) => {
            const fit = fitsInFormat(size, DL_FORMAT);
            return [
              `${size.label}, ${insertCm(size)}`,
              insertMm(size),
              fit.fits ? slackLabel(fit) : '—',
              invitationVerdict(size),
            ];
          }),
        },
      },
      {
        id: 'zaproszenie-a6',
        heading: 'Czy zaproszenie A6 zmieści się w kopercie DL',
        paragraphs: [
          `Tak, zaproszenie A6 wejdzie do koperty DL, ale nie będzie w niej leżeć stabilnie. Na szerokości zostaje ${formatMm(A6_IN_DL.clearanceShort)} mm, a na długości aż ${formatMm(A6_IN_DL.clearanceLong)} mm wolnego miejsca. Karta zsuwa się do jednego końca koperty, a reszta zostaje pusta.`,
          'Pusta część koperty nie ma w środku nic sztywnego, więc zgina się łatwiej niż ta, w której leży karta. Zaproszeń wręczanych osobiście zwyczajowo się nie zakleja, a z niezaklejonej koperty przesuwająca się karta potrafi wysunąć się przy wręczaniu.',
          `Kopertą projektowaną pod kartę A6 jest format C6 ${FORMAT_MAP.C6.dimensions}. Zamówią ją Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w ${colorsInFormat('C6').length} kolorach, gładką albo z nadrukiem: [skonfiguruj koperty C6](/?format=C6#konfigurator). Jeśli mają Państwo już koperty DL, kartę A6 stabilizuje w nich drugi element o długości koperty: program albo mapka dojazdu w formacie DL, położone za zaproszeniem, wypełnią resztę miejsca.`,
        ],
      },
      {
        id: 'kwadrat-i-a5',
        heading: 'Czy zaproszenie kwadratowe lub A5 zmieści się w kopercie DL',
        paragraphs: [
          `Nie. Zaproszenie kwadratowe ${insertCm(INVITE_SQUARE)} jest o ${formatMm(SQUARE_OVERHANG)} mm szersze niż koperta DL, a karta A5 — o ${formatMm(A5_OVERHANG)} mm. W obu przypadkach przeszkodą jest szerokość, a tej nie nadrobi ani długość koperty, ani inne ułożenie karty.`,
          `Zaproszenie kwadratowe wymaga koperty kwadratowej. W Envelopes jest nią koperta K4 ${FORMAT_MAP.K4.dimensions}: mieści zaproszenie ${insertCm(INVITE_SQUARE)} i zostawia po ${INSERT_CLEARANCE_MM} mm luzu na każdym wymiarze. Zamówią ją Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w ${colorsInFormat('K4').length} kolorach, gładką albo z nadrukiem: [skonfiguruj koperty K4](/?format=K4#konfigurator).`,
          'Płaska karta A5 wymaga koperty C5, której w naszym katalogu nie ma. Jej wymiar i pozostałe formaty podaje poradnik [wymiary kopert](/blog/wymiary-kopert). Jeśli zaproszenie A5 jest składane na pół, po złożeniu ma wymiar A6: wypełnia kopertę C6, a w DL ma ten sam luz na długości, co karta A6.',
        ],
      },
      {
        id: 'jak-zmierzyc-zaproszenie',
        heading: 'Jak zmierzyć zaproszenie z ozdobami i dodatkami',
        paragraphs: [
          'Zaproszenie mierzy się w postaci, w jakiej trafi do koperty: złożone, przewiązane, z opaską i ze wszystkimi kartami, które jadą razem z nim. O dopasowaniu decyduje najszerszy i najdłuższy punkt całego kompletu, a nie wymiar karty z zamówienia w drukarni. Przy zaokrąglonych narożnikach albo wycinanym brzegu mierzy się prostokąt, w który cały kształt się wpisuje.',
          'Ozdoby zmieniają wymiar na dwa sposoby. Kokarda zawiązana przy krawędzi i zawieszka na sznurku wystają poza obrys karty, więc to one wyznaczają szerokość. Pieczęć lakowa, zasuszony kwiat albo aplikacja pogrubiają zaproszenie w jednym punkcie — i właśnie tam klapka koperty zamyka się z największym oporem.',
          'Karta z prośbą o potwierdzenie przybycia, mapka dojazdu i program muszą zmieścić się w obrysie zaproszenia. Razem pogrubiają komplet, a sztywny karton zaproszeniowy znosi w kopercie mniej warstw niż papier biurowy. Ile ich wejdzie bez naprężenia klapki, rozpisujemy w poradniku [ile kartek mieści koperta DL](/blog/ile-kartek-miesci-koperta-dl-i-jak-je-zlozyc).',
          `Przy zaproszeniach z ozdobami najpewniejsza jest przymiarka na gotowym egzemplarzu. Koperty gładkie zamawiają Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk, więc komplet da się sprawdzić w kopercie, zanim zamówią Państwo całą serię z nadrukiem.`,
        ],
      },
      {
        id: 'wymiar-w-drukarni',
        heading: 'Jaki wymiar zaproszenia zamówić pod kopertę DL',
        paragraphs: [
          `Pod kopertę DL najlepiej zamówić zaproszenie o wymiarze netto ${insertCm(INVITE_DL)} — po przycięciu, bez spadów. Taka karta zostawia w kopercie luz ${slackLabel(INVITE_DL_FIT)}, więc wchodzi jednym ruchem i nie przesuwa się w środku.`,
          `Zaproszenie składane zamawia się w formacie otwartym dwa razy szerszym — ${insertCm(INVITE_DL_OPEN)} — który po złożeniu na pół daje ten sam wymiar. Tak samo działa arkusz A4 złożony na trzy. W obu przypadkach o kopercie decyduje wymiar po złożeniu i to on powinien stać w zamówieniu jako docelowy.`,
          'Orientacja projektu nie wpływa na dopasowanie. Zaproszenie pionowe i poziome o tym samym wymiarze wchodzą do koperty DL tak samo, bo kartę zawsze wsuwa się dłuższą krawędzią.',
          `Jeśli projekt jest jeszcze otwarty, a do wyboru są karta A6 i format DL, o wyborze może zdecydować kolor. Kopertę DL zamówią Państwo w każdym kolorze z [palety na stronie głównej](/#kolory), a C6 w ${colorsInFormat('C6').length} z nich. Na projekt kwadratowy jest koperta K4 w ${colorsInFormat('K4').length} kolorach. Każda jest gładka albo z nadrukiem.`,
        ],
      },
      {
        id: 'jak-wlozyc',
        heading: 'Jak włożyć zaproszenie do koperty DL',
        paragraphs: [
          'Zaproszenie wkłada się do koperty wierzchem, czyli tak, żeby gość po otwarciu klapki i wyjęciu karty od razu widział jej przód, bez obracania. Gdy w kopercie jest kilka kart, wszystkie leżą przodem w tę samą stronę, a zaproszenie najbliżej klapki, żeby gość zobaczył je jako pierwsze.',
          'W kopercie DL klapka biegnie wzdłuż dłuższego boku. Widać to na zdjęciu otwierającym ten poradnik: tylna koperta leży klapką do góry, przednia — przodem. Kartę wsuwa się więc dłuższą krawędzią do dna koperty, a po otwarciu klapki gość ma ją przed sobą na całej długości.',
          'Klapkę gość ogląda w chwili otwierania, więc to dobre miejsce na znak. Drukujemy na niej grafikę z osobnego pliku — monogram, znak wydarzenia albo logo — a przód koperty zostaje wtedy wolny na imię i nazwisko gościa albo adres. Nadruk na zamknięciu opisujemy na stronie [koperty z nadrukiem](/koperty-z-nadrukiem), a nadruk danych gości — na stronie [personalizowane koperty](/koperty-personalizowane). Co daje taki nadruk przy zaproszeniach ślubnych, opisujemy w poradniku [personalizowane koperty ślubne](/blog/personalizowane-koperty-slubne-adresy-gosci).',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Zanim zamówią Państwo koperty na zaproszenia',
        paragraphs: [
          'Sześć punktów do sprawdzenia na gotowym zaproszeniu, zanim wybiorą Państwo kopertę.',
        ],
        list: [
          `Zaproszenie po złożeniu i przycięciu nie przekracza ${DL_MAX_INSERT.short} × ${DL_MAX_INSERT.long} mm`,
          'Najszerszy punkt zmierzony razem z kokardą, zawieszką i opaską',
          'Karty dołączane do zaproszenia mieszczą się w jego obrysie, a cały komplet nie napina klapki',
          'Karta A6 jedzie w kopercie C6 albo ma w kopercie DL drugi element, który wypełnia resztę miejsca',
          'Zaproszenie kwadratowe jedzie w kopercie K4, a płaskie A5 w kopercie C5, której nie mamy w katalogu',
          `Nowy projekt zaproszenia ma wymiar netto ${insertCm(INVITE_DL)}`,
        ],
      },
    ],
    /* Mikroargument przy CTA (brief pkt 7): niski próg i wizualizacja przed
       drukiem. Bez ceny — ta stoi w konfiguratorze i na filarze. */
    cta: `Koperty DL na zaproszenia: od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, gładkie albo z nadrukiem — z wizualizacją do akceptacji przed drukiem.`,
    /* Sam format, bez usługi: wpis rozstrzyga dopasowanie karty, a nie to,
       co stanie na kopercie. Kolor zostaje do wyboru — dobór odcienia do
       wydarzenia należy do poz. 25. */
    ctaConfigure: { label: 'Wybierz kopertę DL na zaproszenia', format: 'DL' },
    pillar: { href: '/koperty-dl', anchor: 'wymiary koperty DL' },
  },
  {
    /* content-plan.md poz. 43 — treść wspierająca filar K2
       (`/koperty-personalizowane`), cel KONWERSJA. Fraza główna:
       `personalizowane koperty ślubne` (klaster K9). Jedyna pozycja ślubna
       z realnym CTA — personalizacja działa dziś na formacie DL.

       Pytanie wpisu: „co para młoda zyskuje, gdy adresy gości są drukowane,
       a nie wypisywane ręką". Oś to **korzyść z adresowania drukiem**, nie
       dobór koperty do zaproszenia i nie instrukcja wypełniania arkusza.

       Rozgraniczenia (pkt 8 briefu SEO):
       - wobec filara F2: filar podaje cennik jednej koperty, tabelę trybów
         i kolumny szablonu. Wpis nie powtarza żadnej z nich — dokłada koszt
         całej listy zaproszeń, układ „adres na przodzie, monogram na
         zamknięciu" i zapis gości w słowniku ślubnym (para, rodzina, osoba
         towarzysząca);
       - wobec poz. 8: wybór trybu przekazania danych (arkusz czy ręcznie)
         to jedno zdanie z odesłaniem;
       - wobec poz. 15: higiena danych po eksporcie (wersaliki, polskie znaki,
         duplikaty) zostaje tam. Tutaj wyłącznie to, co specyficzne dla
         zaproszeń: liczba mnoga nazwisk i zapis pary;
       - wobec poz. 41: dopasowanie karty do koperty zostaje tam — jedno
         zdanie z odesłaniem;
       - wobec poz. 40 i 44: koperty na pieniądze dla usługodawców i gości
         weselnych nie występują;
       - wobec poz. 42: dobór koperty do zaproszenia ślubnego (kolor, format,
         słownik doboru) nie należy do tego wpisu. Fraza `koperty na
         zaproszenia ślubne` nie wchodzi do `keywords`.

       C6 jest w sprzedaży od 28 grudnia 2026. Zaproszenia
       kwadratowe prowadzą do K4, które weszło do sprzedaży po C6. Żaden odnośnik
       ani przycisk nie prowadzi do formatu spoza oferty (brief pkt 4.2). `FAQPage` zostaje
       na filarze. */
    slug: 'personalizowane-koperty-slubne-adresy-gosci',
    /* 45 znaków, 57 z sufiksem marki. Wariant z planu („— adresowanie
       drukiem") powtarzał H1 filara `/koperty-personalizowane` niemal
       słowo w słowo, co jest sygnałem kanibalizacji. */
    title: 'Personalizowane koperty ślubne — adresy gości',
    /* Lead zasila `description`. Jeden konkret — próg zamówienia — i wprost
       nazwana korzyść: brak wypisywania ręką. */
    lead: `Personalizowane koperty ślubne to adresy gości drukowane z listy na kopertach DL, bez wypisywania ręką. Pokazujemy korzyści i koszt listy, od ${DEFAULT_PRICING.moqWithPrint} sztuk.`,
    category: 'Poradniki',
    date: '2026-09-24',
    /* Minimum kopert gładkich: 10 sztuk zamiast 1 (12 października) */
    /* 30 grudnia: koperta indywidualna od 1 sztuki przy krótkiej liście i dopisanym gościu */
    updated: '2026-12-30',
    readingMinutes: 7,
    colorId: 'biala-perlowa',
    format: 'DL',
    /* Kadr „W dniu Ślubu" — jedyny ślubny kadr w katalogu (`showcase.ts`),
       dotąd nieużywany w treści blogowej, a wpisy z tego klastra mają własne
       okładki, bo „Powiązane" pokazują je obok siebie. Kadr pokazuje kopertę
       DL z hasłem wspólnym dla serii, nie z danymi gościa, więc sekcja
       `co-daje-druk-adresow` mówi wprost, co widać na zdjęciu, i że każdy
       adres z listy jest inny. Ostrzeżenie z `showcase.ts` (kadr nie może
       obiecywać formatu spoza oferty) jest spełnione: to koperta DL.
       Kadr z imieniem i nazwiskiem
       (`niebieska-koperta-dl-personalizacja-odreczna`) jest okładką poz. 14
       i wpis, który stałby obok niej w „Powiązanych", dublowałby zdjęcie. */
    showcaseFile: 'biala-perlowa-koperta-dl-nadruk-w-dniu-slubu',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-personalizowane-koperty-slubne',
    /* Karta z wycinka kadru (`scripts/og-card.mjs`) — sama klapka, bez napisu,
       więc inna kompozycja niż karty stron z tego samego zdjęcia. */
    ogImageAlt:
      'Klapka koperty DL w kolorze Biała Perłowa z perłowym połyskiem, leżącej na białych deskach',
    keywords: [
      'personalizowane koperty ślubne',
      'personalizowana koperta na ślub',
      'koperta personalizowana na ślub',
      'adresowanie zaproszeń ślubnych',
    ],
    intro:
      'Personalizowane koperty ślubne to koperty z zaproszeniami, na których adres albo nazwisko każdego gościa jest wydrukowane, a nie wypisane ręką. Państwo przekazują listę gości, a my drukujemy z niej dane na kopertach DL — każda koperta dla innego gościa, wszystkie tym samym pismem. Największą korzyść daje lista, której ręczne wypisywanie zajęłoby dużo czasu: znika przepisywanie, koperty wyglądają jednakowo, a każde nazwisko da się sprawdzić przed drukiem. Poniżej opisujemy, co dokładnie zyskuje para młoda, jak zapisać gości na liście, ile kosztuje cała lista i kiedy lepiej zostać przy kopercie gładkiej.',
    sections: [
      {
        id: 'co-daje-druk-adresow',
        heading: 'Co daje adresowanie zaproszeń ślubnych drukiem',
        paragraphs: [
          'Druk adresów daje parze młodej trzy rzeczy: oszczędza czas wypisywania, wyrównuje pismo na wszystkich kopertach i pozwala sprawdzić każde nazwisko, zanim koperta zostanie wydrukowana. Dane przechodzą z listy na kopertę automatycznie, bez przepisywania. Sprawdzenie zostaje po Państwa stronie: nazwiska odtwarzamy dokładnie w takiej postaci, w jakiej stoją w wierszu listy.',
          'Listę gości para młoda zwykle ma już w arkuszu — służy do planu stołów i do potwierdzeń przybycia. Po przeniesieniu do szablonu ta sama lista staje się wsadem do druku, więc adresów nie pisze się drugi raz.',
          'Tabela zestawia wypisywanie ręką z drukiem z listy według pięciu spraw, które para młoda liczy przy zaproszeniach. Zdjęcie otwierające ten poradnik pokazuje przykładowy nadruk pismem odręcznym na kopercie DL — napis „W dniu Ślubu” jest wspólny dla całej serii, a na kopertach z listy gości każdy adres jest inny.',
        ],
        table: {
          caption: 'Adresowanie zaproszeń ślubnych: wypisywanie ręką i druk z listy gości',
          head: ['Sprawa', 'Wypisywanie ręką', 'Druk z listy gości'],
          rows: [
            [
              'Czas',
              'Każda koperta powstaje osobno, więc praca rośnie razem z listą gości',
              'Listę przekazują Państwo raz, a termin realizacji nie zależy od liczby kopert',
            ],
            [
              'Wygląd',
              'Pismo zmienia się od koperty do koperty i ze zmęczeniem piszącego',
              'Wszystkie koperty wychodzą tym samym pismem',
            ],
            [
              'Zapis nazwisk',
              'Zwrot i odmianę trzeba wybrać od nowa przy każdej kopercie',
              'Zapis wybierają Państwo raz, w liście — drukujemy go bez zmian',
            ],
            [
              'Pomyłki',
              'Błąd wychodzi dopiero na gotowej kopercie, którą trzeba wypisać od nowa',
              'Literówka z listy trafia na wydruk, dlatego wizualizację sprawdzają Państwo przed drukiem',
            ],
            [
              'Praca zespołowa',
              'Kopertę wypisuje jedna osoba naraz',
              'Listę przygotowuje jedna osoba, a zatwierdza druga — para młoda albo wedding planner',
            ],
          ],
        },
      },
      {
        id: 'zaproszenia-w-formacie-dl',
        heading: 'Adresowanie zaproszeń ślubnych w formacie DL i A6',
        paragraphs: [
          `Adresowanie drukiem wykonujemy na kopertach DL, C6 i K4. Zaproszenie w formacie DL ma ${insertCm(INVITE_DL)} i wypełnia kopertę tak samo jak list złożony na trzy. Jak leżą zaproszenia o innych wymiarach, pokazujemy w poradniku [koperty na zaproszenia](/blog/koperty-na-zaproszenia-jak-dobrac-koperte-dl).`,
          `Zaproszenie A6 pasuje do koperty C6 ${FORMAT_MAP.C6.dimensions}, a dopłata za adresowanie jest taka sama jak w DL: [koperty C6 z adresami gości](/?format=C6&personalizacja=1#konfigurator). Zaproszenia kwadratowe pasują do koperty K4 ${FORMAT_MAP.K4.dimensions}: [koperty K4 z adresami gości](/?format=K4&personalizacja=1#konfigurator).`,
          'Gdy projekt zaproszeń jest jeszcze otwarty, wymiar DL, A6 albo 15 × 15 cm od razu rozstrzyga sprawę koperty: do każdego zamówią Państwo koperty z adresami gości.',
        ],
      },
      {
        id: 'adres-czy-nazwisko',
        heading: 'Pełny adres czy samo nazwisko gościa na kopercie',
        paragraphs: [
          'Pełny adres drukujemy na zaproszeniach wysyłanych pocztą albo kurierem, a samo imię i nazwisko — na zaproszeniach wręczanych gościom osobiście. Wybór zapada w konfiguratorze, zaraz po włączeniu personalizacji, i ustawia kolumny szablonu.',
          `Często obie sytuacje występują naraz: bliscy dostają zaproszenie do ręki, goście z daleka — pocztą. Jedna pozycja zamówienia ma jeden wariant, więc taką listę składają Państwo jako dwie pozycje, a każda z nich ma minimum ${DEFAULT_PRICING.moqWithPrint} kopert. Przy grupie mniejszej niż to minimum zostają koperty gładkie z nazwiskiem dopisanym odręcznie albo [koperty indywidualne](/koperta-indywidualna), projektowane pojedynczo od 1 sztuki.`,
          'Sposób przekazania danych — wpisanie w konfiguratorze albo arkusz — rozstrzyga poradnik [adresowanie kopert z arkusza czy ręcznie](/blog/adresowanie-kopert-z-arkusza-czy-recznie). Lista gości zwykle istnieje już w pliku, a wtedy ten poradnik wskazuje arkusz.',
        ],
        table: {
          caption: 'Jak zaproszenie trafia do gościa i który wariant szablonu wybrać',
          head: ['Jak zaproszenie trafia do gościa', 'Wariant', 'Co jest wymagane w wierszu'],
          rows: [
            [
              'Poczta lub kurier',
              WEDDING_SCOPE_ADDRESS.label,
              `${NAME_COLUMN_LABEL}, ${REQUIRED_ADDRESS_FIELDS}`,
            ],
            [
              'Wręczane osobiście',
              WEDDING_SCOPE_NAMES.label,
              `Wyłącznie ${NAME_COLUMN_LABEL.toLowerCase()} — pól adresowych w tym szablonie nie ma`,
            ],
            [
              'Część gości pocztą, część do ręki',
              'Dwie pozycje zamówienia: adresowa i imienna',
              'Każda pozycja ma własne minimum kopert',
            ],
          ],
        },
      },
      {
        id: 'zapis-gosci',
        heading: 'Jak zapisać gości na liście do druku',
        paragraphs: [
          'Na kopercie drukujemy dokładnie to, co stoi w wierszu listy, więc zwrot, odmianę i kolejność imion wybierają Państwo w arkuszu. Jeden wiersz to jedna koperta: para albo rodzina, która dostaje jedno zaproszenie, zajmuje jeden wiersz.',
          'Największą pułapką jest liczba mnoga. Lista gości ma zwykle nazwiska w liczbie pojedynczej, a na kopercie dla małżeństwa potrzebna jest forma „Kowalscy” albo „Nowakowie”. Odmiany nie poprawiamy — ani nazwisk, ani wielkich liter, ani skrótów — więc wiersz dla pary trzeba zapisać w gotowej postaci.',
          'Zwyczajowe zwroty różnią się między rodzinami i regionami, dlatego tabela podaje przykłady zapisu, a nie regułę. Wersaliki, polskie znaki i duplikaty w eksporcie z arkusza omawiamy w poradniku [koperty z imieniem i nazwiskiem](/blog/koperty-z-imieniem-i-nazwiskiem-jak-przygotowac-liste).',
        ],
        table: {
          caption: 'Przykłady zapisu wiersza dla różnych gości zaproszenia ślubnego',
          head: ['Kogo Państwo zapraszają', 'Przykład wiersza', 'Na co uważać'],
          rows: [
            [
              'Jedną osobę',
              'Anna Kowalska',
              'Imię i nazwisko w mianowniku, tak jak w liście gości',
            ],
            [
              'Małżeństwo',
              'Państwo Anna i Jan Kowalscy',
              'Nazwisko w liczbie mnogiej, zapisane w gotowej postaci',
            ],
            [
              'Parę o różnych nazwiskach',
              'Anna Nowak i Jan Kowalski',
              'Oba nazwiska w jednym wierszu, bo jeden wiersz to jedna koperta',
            ],
            [
              'Rodzinę',
              'Rodzina Nowaków',
              'Forma zbiorcza — kolejność i zwrot ustalają Państwo w wierszu',
            ],
            [
              'Gościa z osobą towarzyszącą',
              'Anna Kowalska z osobą towarzyszącą',
              'Dopisek stoi w tym samym wierszu co nazwisko',
            ],
          ],
        },
      },
      {
        id: 'monogram-na-zamknieciu',
        heading: 'Monogram pary młodej na zamknięciu koperty',
        paragraphs: [
          'Najlepszy układ to adres gościa na przodzie koperty i monogram albo znak pary młodej na zamknięciu. Przód zostaje wtedy w całości dla gościa, a znak pary pojawia się w chwili otwierania koperty.',
          'Nadruk na zamknięciu jest osobną usługą i łączy się z adresowaniem. Grafikę znaku przesyłają Państwo osobnym plikiem, razem z uwagami dla grafika, a układ obu stron koperty widzą Państwo na wizualizacji przed drukiem. Wymagania dotyczące plików opisujemy na stronie [koperty z nadrukiem](/koperty-z-nadrukiem).',
          'Jeśli zamknięcie ma zostać czyste, wystarczy sam adres. Koszt obu układów zestawiamy w następnej sekcji.',
        ],
      },
      {
        id: 'koszt-listy-gosci',
        heading: 'Ile kosztuje zaadresowanie zaproszeń dla całej listy gości',
        paragraphs: [
          'Dopłata za adresowanie jest taka sama dla każdej koperty, niezależnie od długości zapisu, więc „Państwo Anna i Jan Kowalscy” kosztuje tyle samo co samo nazwisko. Rabatów ilościowych nie stosujemy, a koszt rośnie proporcjonalnie do liczby kopert.',
          'Liczy się koperta, nie gość: para albo rodzina dostaje jedną kopertę, więc sto osób zaproszonych parami to pięćdziesiąt kopert. Tabela pokazuje cztery przykładowe listy w dwóch układach — z samym adresem gościa i z monogramem na zamknięciu.',
          'Kwoty są brutto i bez dostawy, którą naliczamy raz na zamówienie. Rozbicie ceny jednej koperty na składniki podaje cennik na stronie [personalizowane koperty](/koperty-personalizowane#cena).',
        ],
        table: {
          caption:
            'Koszt przykładowych list zaproszeń w kopertach DL: gładkie, z adresami gości i z monogramem na zamknięciu, kwoty brutto bez dostawy',
          head: ['Liczba kopert', 'Koperty gładkie', 'Z adresami gości', 'Z adresami i monogramem'],
          rows: WEDDING_SERIES_ROWS.map((row) => [
            `${row.quantity} szt.`,
            formatPrice(row.plain),
            formatPrice(row.addressed),
            formatPrice(row.withMonogram),
          ]),
        },
      },
      {
        id: 'kiedy-koperta-gladka',
        heading: 'Kiedy wystarczy koperta gładka i podpis odręczny',
        paragraphs: [
          `Koperta gładka z podpisem odręcznym wystarcza, gdy lista gości dopiero się zmienia albo gdy zaproszenie ma wyglądać jak list od bliskiej osoby. Zamawiają ją Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, a wysyłamy w ${workingDaysLabel(DEFAULT_PRICING.leadDaysPlain)}, bo nie przechodzi przez produkcję ani akceptację wizualizacji.`,
          'Zapasem kopert gładkich najłatwiej też domknąć listę. Gość dopisany po złożeniu zamówienia nie uzasadnia osobnej serii z personalizacją, bo obowiązuje ją minimum. Jego kopertę podpisują Państwo sami albo projektują pojedynczo, jako kopertę indywidualną. Dlatego do zamówienia z personalizacją warto od razu dodać pozycję kopert gładkich w tym samym odcieniu.',
        ],
      },
      {
        id: 'termin',
        heading: 'Kiedy zamówić koperty z adresami gości',
        paragraphs: [
          `Koperty z adresami gości wysyłamy w ${workingDaysLabel(DEFAULT_PRICING.leadDaysStandard)}, a w trybie ekspresowym — w ${workingDaysLabel(DEFAULT_PRICING.leadDaysExpress)}. Termin liczymy od późniejszego z dwóch zdarzeń: zaksięgowania wpłaty i akceptacji wizualizacji. Liczba kopert go nie zmienia.`,
          'Zaproszenia ślubne rozsyła się z wyprzedzeniem liczonym w miesiącach, więc na kopertę zwykle jest czas. Termin trzeba jednak liczyć wstecz od dnia, w którym zaproszenia mają wyjść z domu, a nie od dnia ślubu: koperty muszą dotrzeć wcześniej, bo zaproszenia trzeba do nich jeszcze włożyć. Do tego dochodzi dostawa kurierem.',
          'Zamówienie warto złożyć dopiero wtedy, gdy lista jest zamknięta i przejrzana, bo każda kolejna wersja wizualizacji przesuwa datę wysyłki. Jak policzyć datę zamówienia wstecz i kiedy dopłata za ekspres coś zmienia, pokazujemy w poradniku [szybka realizacja kopert — terminy i ekspres](/blog/szybka-realizacja-kopert-terminy-i-ekspres).',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Zanim zamówią Państwo koperty z adresami gości',
        paragraphs: ['Sześć punktów do sprawdzenia, zanim lista trafi do konfiguratora.'],
        list: [
          `Zaproszenie po złożeniu mieści się w kopercie DL — najlepiej ma wymiar ${insertCm(INVITE_DL)}`,
          'Jeden wiersz listy to jedna koperta: para albo rodzina zajmuje jeden wiersz',
          'Nazwiska pary i rodziny są zapisane w liczbie mnogiej i w gotowej postaci — drukujemy je bez zmian',
          `Goście z pocztą i goście z zaproszeniem do ręki są na dwóch listach, a każda ma co najmniej ${DEFAULT_PRICING.moqWithPrint} kopert`,
          'Listę przejrzała druga osoba, zanim trafiła do zamówienia',
          'Termin zamówienia jest policzony wstecz od dnia wysyłki zaproszeń, a monogram na zamknięciu jest gotowy jako osobny plik',
        ],
      },
    ],
    /* Mikroargument przy CTA (brief pkt 7): wizualizacja przed drukiem
       i niski próg. Bez ceny — ta stoi w tabeli kosztu i w konfiguratorze. */
    cta: `Konfigurator otworzy się z włączoną personalizacją. Wizualizację koperty z danymi gości akceptują Państwo przed drukiem, a zamówienie zaczyna się od ${DEFAULT_PRICING.moqWithPrint} kopert.`,
    /* Wariant adresowy jest domyślny, więc `personalizationScope` zostaje
       pominięte, jak w poz. 8: wpis mówi o adresowaniu zaproszeń, a lista
       samych nazwisk to drugi, świadomie opisany wariant. Kolor zostaje do
       wyboru — dobór odcienia do wesela należy do poz. 42. */
    ctaConfigure: { label: 'Wyceń koperty z adresami gości', format: 'DL', personalization: true },
    pillar: { href: '/koperty-personalizowane', anchor: 'personalizowane koperty' },
  },
  {
    /* content-plan.md poz. 38 — treść wspierająca filar K6
       (`/koperty-premium`), cel GEO. Fraza główna: `gramatura papieru na
       koperty` (klaster K6, fraza faktograficzna — `eleganckie koperty
       premium` zostaje przy filarze).

       Pytanie wpisu: „którą gramaturę koperty wybrać i co ona zmienia".
       Oś to **wybór i skutek**, a nie samo zestawienie „jaki odcień ma jaką
       gramaturę" — to zestawienie stoi już w skrócie na `/` i na `/koperty-dl`.

       Rozgraniczenia (pkt 8 briefu SEO):
       - wobec filara K6: filar podaje przedział gramatur w pasku faktów, w
         tabeli „premium kontra biurowa" i w karcie Taupe, a jego FAQ — pytanie
         o najwyższą gramaturę. Wpis nie powtarza tej tabeli ani żadnego pytania
         z `PREMIUM_FAQ_ITEMS`; dokłada nazwy odcieni w każdej gramaturze,
         arytmetykę różnic, wniosek dla wybierającego i listę tego, czego
         gramatura nie zmienia;
       - wobec poz. 11: gramatura **wkładu** (80–350 g/m², liczba arkuszy)
         należy do niej. Tu wyłącznie gramatura **koperty**; pojemność jest
         jednym zdaniem z odesłaniem;
       - wobec poz. 7: wymagania wobec pliku zostają tam, wpis mówi tylko, że
         są jednakowe we wszystkich odcieniach;
       - wobec poz. 10 (wybór formatu) i stron kolorów: dobór odcienia do
         marki to poz. `paleta-19-kolorow`, opis pojedynczego odcienia —
         strona koloru. Wpis linkuje do trzech stron kolorów o wyższych
         gramaturach, bo to one odpowiadają na pytanie „czy ten odcień jest
         gruby".

       Nie obiecuje grubości arkusza w milimetrach ani wagi koperty: katalog
       ich nie zna, a gramatura nie jest grubością — wpis mówi to wprost.
       Nie mówi też, kto zamawia którą gramaturę (brak realnych zamówień do
       powołania się, pkt 4.1 briefu). `FAQPage` zostaje na filarze. */
    slug: 'gramatura-papieru-na-koperty',
    /* 50 znaków, 62 z sufiksem marki — tyle co poz. 40. Tytuł z planu
       („Gramatura papieru w kopertach — 115, 120 i 140 g") nie zaczynał się
       od frazy głównej `gramatura papieru na koperty`. Liczby czytane z
       `COLORS`. */
    title: `Gramatura papieru na koperty — ${WEIGHT_NUMBERS_LABEL} g/m²`,
    /* Lead zasila `description` i karty w „Poradnikach" na filarze. Bez ceny;
       jeden konkret — same gramatury. */
    lead: `Gramatura papieru na koperty ozdobne DL to ${WEIGHT_NUMBERS_LABEL} g/m², zależnie od koloru. Tabela pokazuje, który odcień ma którą i kiedy różnica jest wyczuwalna.`,
    category: 'Poradniki',
    date: '2026-09-25',
    /* Złoty wrócił do sprzedaży — z tabel zniknął status z katalogu */
    /* Minimum kopert gładkich: 10 sztuk zamiast 1 (12 października) */
    updated: '2026-12-22',
    readingMinutes: 6,
    colorId: 'matcha',
    format: 'DL',
    /* Kadr „Dziękujemy" — dwie koperty Matcha (120 g/m²) na drewnie. Jedyny
       kadr aranżacyjny, którego nie ma w treści blogowej, a który pokazuje
       odcień o wyższej gramaturze; kadr Taupe jest okładką poz. 10, a „Powiązane"
       pokazują okładki obok siebie. Akapit w pierwszej sekcji mówi wprost, co
       widać na zdjęciu. */
    showcaseFile: 'matcha-koperta-dl-nadruk-podziekowania',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-gramatura-papieru-na-koperty',
    /* Karta ze zbliżenia na papier (`public/images/details/`, kadr ze strony
       głównej) — nie z okładki wpisu, więc pokazuje fakturę zamiast nadruku. */
    ogImageAlt:
      'Zbliżenie na klapkę i krawędź papieru dwóch kopert DL w kolorze Matcha, na białym tle',
    keywords: [
      'gramatura papieru na koperty',
      'gramatura koperty',
      'jaka gramatura koperty',
      'koperty ozdobne gramatura',
    ],
    intro: `Gramatura papieru na koperty to masa jednego metra kwadratowego papieru, wyrażona w gramach. Koperty ozdobne Envelopes mają gramatury ${WEIGHT_NUMBERS_LABEL} g/m², a każdy odcień tylko jedną z nich, więc gramaturę wybiera się razem z kolorem. Ceny, wymiaru koperty ani terminu wysyłki ona nie zmienia — zmienia sztywność papieru i wrażenie w dłoni. Poniżej pokazujemy, który odcień ma którą gramaturę, ile więcej papieru dają wyższe gramatury, którą wybrać do jakiej korespondencji i jak sprawdzić ją w dłoni przed zamówieniem serii.`,
    sections: [
      {
        id: 'jaka-gramatura-maja-koperty',
        heading: 'Jaką gramaturę mają koperty ozdobne Envelopes',
        paragraphs: [
          `Najczęstszą gramaturą w palecie jest ${WEIGHT_BASE.label} — ma ją ${WEIGHT_BASE.colors.length} z ${DL_COLORS.length} odcieni. Wyższe gramatury mają tylko ${WEIGHT_HIGHER_COUNT_LABEL}: ${WEIGHT_MID_NAMES} — ${WEIGHT_MID.label}, oraz ${WEIGHT_TOP_NAMES} — ${WEIGHT_TOP.label}, czyli najwyższą gramaturę w ofercie.`,
          'Gramatura mówi, ile waży metr kwadratowy papieru, a nie jak gruby jest arkusz. O grubości decyduje też gęstość włókien, więc dwa papiery o tej samej gramaturze mogą różnić się w dotyku. W katalogu gramatura jest podana przy każdym odcieniu, bo nie jest jednakowa dla całej palety.',
          [
            'Tabela zestawia gramatury z odcieniami w kolejności, w jakiej odcienie stoją w konfiguratorze.',
            WEIGHT_STOCK_NOTE,
            `Zdjęcie otwierające ten poradnik przedstawia dwie koperty Matcha o gramaturze ${WEIGHT_COVER_WEIGHT}, a napis „Dziękujemy” jest przykładowym nadrukiem.`,
          ]
            .filter(Boolean)
            .join(' '),
        ],
        table: {
          caption: `Gramatury papieru kopert ozdobnych DL i odcienie, które je mają — podział ${DL_COLORS.length} odcieni z katalogu Envelopes`,
          head: ['Gramatura', 'Liczba odcieni', 'Odcienie'],
          rows: WEIGHT_GROUPS.map((group) => [
            group.label,
            String(group.colors.length),
            group.colors.map(weightColorLabel).join(', '),
          ]),
        },
      },
      {
        id: 'gramatura-a-kolor',
        heading: 'Czy gramaturę koperty można wybrać niezależnie od koloru',
        paragraphs: [
          `Nie. Każdy odcień w katalogu ma jedną gramaturę, więc wybór odcienia jest jednocześnie wyborem papieru. Kopertę o gramaturze ${WEIGHT_TOP.label} zamówią Państwo tylko w odcieniu ${listLabel(WEIGHT_TOP.colors.map((color) => `[${color.name}](${colorPath(color.id)})`))}, a o gramaturze ${WEIGHT_MID.label} — w odcieniu ${alternativeLabel(WEIGHT_MID.colors.map((color) => `[${color.name}](${colorPath(color.id)})`))}. Pozostałe odcienie mają gramaturę ${WEIGHT_BASE.label}.`,
          `Ten sam odcień nie występuje w dwóch gramaturach — na przykład ${WEIGHT_TOP.colors[0].name} jest dostępny wyłącznie w gramaturze ${WEIGHT_TOP.label}, a ${WEIGHT_BASE.colors[0].name} wyłącznie w gramaturze ${WEIGHT_BASE.label}.`,
          `Pytanie o gramaturę zaczyna się więc od odcienia. Jeśli koperta ma być możliwie sztywna, wybór ogranicza się do odcienia ${WEIGHT_TOP_NAMES}, a jeśli kolor wynika z identyfikacji marki, gramatura przychodzi razem z nim. Dobór odcienia do logo opisujemy w poradniku [jak wybrać odcień koperty](/blog/paleta-19-kolorow-jak-wybrac-odcien).`,
          `Odcienie z połyskiem — ${WEIGHT_GLOSS_NAMES} — mają gramaturę ${WEIGHT_GLOSS_LABEL}.${
            WEIGHT_GLOSS_ONLY_BASE
              ? ` Papieru perłowego ani metalicznego w wyższej gramaturze w katalogu nie ma, więc kto potrzebuje połysku, wybiera gramaturę ${WEIGHT_BASE.label}.`
              : ''
          }`,
        ],
      },
      {
        id: 'ile-wiecej-papieru',
        heading: 'Ile więcej papieru mają koperty o wyższej gramaturze',
        paragraphs: [
          `Papier ${WEIGHT_MID.label} ma o ${WEIGHT_MID.grams - WEIGHT_BASE.grams} g/m² więcej niż ${WEIGHT_BASE.label}, czyli o około ${percentMore(WEIGHT_MID.grams, WEIGHT_BASE.grams)}%, a papier ${WEIGHT_TOP.label} — o ${WEIGHT_TOP.grams - WEIGHT_BASE.grams} g/m² więcej, czyli o około ${percentMore(WEIGHT_TOP.grams, WEIGHT_BASE.grams)}%. Krok od ${WEIGHT_BASE.label} do ${WEIGHT_MID.label} jest więc niewielki, a ${WEIGHT_TOP.label} to wyraźnie cięższy arkusz.`,
          `Każda gramatura z naszej oferty ma też wyraźnie więcej papieru niż koperta biurowa, dla której przyjmujemy ${OFFICE_ENVELOPE_GSM.min}–${OFFICE_ENVELOPE_GSM.max} g/m². Pełne porównanie koperty ozdobnej z biurową, także pod względem okienka i barwienia, stoi w tabeli na stronie [koperty premium](/koperty-premium#porownanie).`,
        ],
        table: {
          caption: `Ile więcej papieru na metr kwadratowy mają koperty ozdobne w porównaniu z gramaturą ${WEIGHT_BASE.label} i z kopertą biurową`,
          head: [
            'Gramatura',
            `Względem ${WEIGHT_BASE.label}`,
            `Względem koperty biurowej (${OFFICE_ENVELOPE_GSM.min}–${OFFICE_ENVELOPE_GSM.max} g/m²)`,
          ],
          rows: WEIGHT_GROUPS.map((group) => [
            group.label,
            group === WEIGHT_BASE
              ? 'Punkt odniesienia'
              : `o ${group.grams - WEIGHT_BASE.grams} g/m² więcej (+${percentMore(group.grams, WEIGHT_BASE.grams)}%)`,
            `o ${percentMore(group.grams, OFFICE_ENVELOPE_GSM.max)}–${percentMore(group.grams, OFFICE_ENVELOPE_GSM.min)}% więcej`,
          ]),
        },
      },
      {
        id: 'co-zmienia-gramatura',
        heading: 'Co zmienia gramatura koperty, a co zostaje bez zmian',
        paragraphs: [
          'Gramatura zmienia sztywność koperty i to, jak przesyłka leży w dłoni. Nie zmienia ceny, wymiaru koperty, terminu wysyłki ani wymagań wobec pliku z nadrukiem — wszystkie cztery są takie same we wszystkich odcieniach.',
          'Wyższa gramatura daje sztywniejszy arkusz, który lepiej trzyma kształt w przesyłce zbiorczej i jest wyczuwalny w dłoni. To jedyna różnica wynikająca z samej gramatury: wybór dotyczy więc wrażenia, a nie budżetu ani parametrów zamówienia.',
          'Ile arkuszy zmieści koperta, zależy od grubości wkładu — tę granicę opisujemy w poradniku [ile kartek mieści koperta DL i jak je złożyć](/blog/ile-kartek-miesci-koperta-dl-i-jak-je-zlozyc). Wymagania wobec pliku z logo zebraliśmy w poradniku [jak przygotować pliki do druku na kopertach](/blog/jak-przygotowac-pliki-do-druku-na-kopertach).',
        ],
        table: {
          caption: 'Parametry zamówienia koperty ozdobnej i to, czy zależą od gramatury papieru',
          head: ['Parametr', 'Czy zależy od gramatury', 'Od czego zależy'],
          rows: [
            [
              'Sztywność i wrażenie w dłoni',
              'Tak',
              'Od gramatury: im wyższa, tym sztywniejszy arkusz',
            ],
            [
              'Cena koperty gładkiej',
              'Nie',
              `Od formatu: ${formatPrice(DEFAULT_PRICING.base.DL)} brutto za sztukę w formacie DL, w każdym odcieniu`,
            ],
            [
              'Wymiar koperty',
              'Nie',
              `Od formatu: koperta DL ma ${DL_FORMAT.dimensions} we wszystkich odcieniach`,
            ],
            [
              'Termin wysyłki',
              'Nie',
              `Od usługi: koperty gładkie wysyłamy w ${workingDaysLabel(DEFAULT_PRICING.leadDaysPlain)}, koperty z nadrukiem lub personalizacją w ${workingDaysLabel(DEFAULT_PRICING.leadDaysStandard)}`,
            ],
            [
              'Wymagania wobec pliku z nadrukiem',
              'Nie',
              'Jednakowe we wszystkich odcieniach; o kontraście decyduje odcień i wykończenie papieru, a nie gramatura',
            ],
          ],
        },
      },
      {
        id: 'ktora-gramature-wybrac',
        heading: 'Którą gramaturę wybrać do jakiej korespondencji',
        paragraphs: [
          `Gramaturę ${WEIGHT_BASE.label} wybierają Państwo wtedy, gdy o wyglądzie przesyłki decyduje odcień albo połysk papieru, gramaturę ${WEIGHT_MID.label} — gdy wybierają Państwo odcień ${WEIGHT_MID_NAMES_ALT}, a ${WEIGHT_TOP.label} — gdy koperta ma być wyczuwalna w dłoni jako dokument.`,
          'Gramatura nie rozstrzyga sama o powadze pisma. Do korespondencji formalnej sprawdzają się wszystkie gramatury z oferty, więc wybór dotyczy wrażenia w dłoni, a nie tego, czy pismo zostanie uznane za poważne.',
        ],
        table: {
          caption: 'Dobór gramatury koperty ozdobnej do rodzaju korespondencji i odcienie, które ją mają',
          head: ['Rodzaj korespondencji', 'Gramatura', 'Odcienie'],
          rows: [
            [
              'Przesyłka, w której o wyglądzie decyduje odcień',
              WEIGHT_BASE.label,
              `${WEIGHT_BASE_DYED_COUNT} odcieni barwionych w masie`,
            ],
            [
              'Przesyłka z połyskiem perłowym lub metalicznym',
              WEIGHT_GLOSS_LABEL,
              WEIGHT_GLOSS_COLORS.map(weightColorLabel).join(', '),
            ],
            [
              'Odcień wyróżniający się w wyższej gramaturze',
              WEIGHT_MID.label,
              WEIGHT_MID.colors.map(weightColorLabel).join(', '),
            ],
            [
              'Pismo zarządcze, opinia prawna, dokument wręczany osobiście',
              WEIGHT_TOP.label,
              WEIGHT_TOP.colors.map(weightColorLabel).join(', '),
            ],
          ],
        },
      },
      {
        id: 'jak-sprawdzic-gramature',
        heading: 'Jak sprawdzić gramaturę w dłoni przed zamówieniem serii',
        paragraphs: [
          `Najpewniej przez zamówienie próbne kopert gładkich: bez nadruku i personalizacji zamawia się je od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze.`,
          `Dostawę naliczamy raz na zamówienie, więc porównanie gramatur najtaniej wychodzi w jednym koszyku. ${WEIGHT_GROUPS.length} ${plural(WEIGHT_GROUPS.length, 'odcień', 'odcienie', 'odcieni')} po ${DEFAULT_PRICING.moqWithoutPrint} sztuk — po jednym z każdej gramatury — to ${WEIGHT_TRIAL_QUANTITY} kopert za ${formatPrice(WEIGHT_TRIAL_WITH_DELIVERY)} brutto z dostawą.`,
          'Sprawdzenie ma sens przede wszystkim wtedy, gdy seria jedzie do ważnych adresatów albo gdy o odbiorze przesyłki decyduje jej wygląd w dłoni. Przy typowej korespondencji wystarczy wybrać odcień, bo gramatura idzie razem z nim.',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Zanim wybiorą Państwo gramaturę koperty',
        paragraphs: ['Pięć punktów do sprawdzenia przed otwarciem konfiguratora.'],
        list: [
          `Wiedzą Państwo, czy koperta ma być wyczuwalna w dłoni jako dokument — najwyższą gramaturę, ${WEIGHT_TOP.label}, ma odcień ${WEIGHT_TOP_NAMES}`,
          'Odcień pasuje do identyfikacji marki i do koloru logo, bo gramatura idzie razem z nim',
          `Jeśli potrzebny jest połysk perłowy lub metaliczny, gramatura wynosi ${WEIGHT_GLOSS_LABEL}`,
          'Wkład o większej grubości został sprawdzony w poradniku o liczbie kartek w kopercie DL',
          'Przy serii do ważnych adresatów zamówione jest najpierw minimum kopert gładkich do porównania w dłoni',
        ],
      },
    ],
    /* Mikroargument przy CTA (brief pkt 7): niski próg i wizualizacja przed
       drukiem. Bez ceny — ta stoi w tabeli i w konfiguratorze. */
    cta: `Odcień, a razem z nim gramaturę, wybierają Państwo w konfiguratorze. Koperty gładkie zamawiają Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk, a przy nadruku wizualizację akceptują Państwo przed drukiem.`,
    /* Sam format — wpis nie rozstrzyga odcienia, więc konfigurator otwiera się
       na kroku koloru bez preselekcji. */
    ctaConfigure: { label: 'Wybierz odcień koperty DL', format: 'DL' },
    pillar: { href: '/koperty-premium', anchor: 'koperty premium' },
  },
  {
    /* content-plan.md poz. 45 — treść wspierająca filar F1
       (`/koperty-z-nadrukiem`), cel KONWERSJA.
       Fraza główna `koperty odroczony termin płatności` oraz fraza wspierająca
       z keywords.md (luki w bazie) `koperty z nadrukiem odroczony termin płatności`.
       Persona: instytucje publiczne, urzędy gmin i miast, szkoły, przedszkola,
       uczelnie wyższe, jednostki budżetowe sektora finansów publicznych.

       Rozgraniczenia (pkt 8 briefu SEO):
       - wobec filara F1 `/koperty-z-nadrukiem`: filar podaje sam fakt odroczonego
         terminu w jednym punkcie procesu i FAQ; ten wpis prowadzi przez
         całą procedurę zamówienia, wymogi ustawy o finansach publicznych,
         rozbicie Nabywca/Odbiorca i zniesienie warunku przedpłaty;
       - brak eksponowania faktury VAT jako zalety: faktura VAT to formalny
         standard prawny w B2B, a nie hasło reklamowe (knowledge-base.md pkt 3);
         oś wpisu to odroczony termin 14 dni bez przedpłaty;
       - zgodność z AVAILABLE_PAYMENT_METHODS: opis metod płatności w sklepie
         precyzuje metody aktywne (faktura odroczona dla jednostek budżetowych,
         przelew tradycyjny proforma dla pozostałych klientów) oraz metody
         niedostępne (płatności online, pobranie / COD, gotówka);
       - wobec poz. 16 (terminy i ekspres): wpis o szybkiej realizacji tłumaczy
         ogólną arytmetykę kalendarza; ten wpis wyjaśnia specyfikę trybu
         odroczonego — termin biegnie wyłącznie od akceptacji wizualizacji,
         bo warunek zaksięgowania środków odpada przed produkcją. */
    slug: 'odroczony-termin-platnosci-przy-zamowieniu-kopert',
    title: 'Odroczony termin płatności przy zamówieniu kopert',
    lead: 'Odroczony termin płatności 14 dni przy zamówieniu kopert: dla jakich instytucji, jak zaznaczyć go w zamówieniu i dlaczego nie wstrzymuje produkcji.',
    category: 'Poradniki',
    date: '2026-09-26',
    /* Minimum kopert gładkich: 10 sztuk zamiast 1 (12 października).
       18 grudnia 2026: bez BLIK i Przelewy24 — pozostali klienci płacą przelewem. */
    /* 22 grudnia 2026: ekspres 1,60 zł zamiast 1,50 zł */
    /* 22 grudnia 2026: nowy opis, usunięte zdanie o fakturze VAT */
    updated: '2026-12-22',
    readingMinutes: 6,
    colorId: 'granatowy',
    format: 'DL',
    showcaseFile: 'granatowa-koperta-dl-nadruk-logo-orkiestry',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-odroczony-termin-platnosci',
    ogImageAlt:
      'Granatowa koperta DL z białym nadrukiem logo na jasnym drewnie, kadr z poradnika o odroczonym terminie płatności',
    keywords: [
      'koperty odroczony termin płatności',
      'koperty z nadrukiem odroczony termin płatności',
      'koperty dla instytucji publicznych',
      'koperty dla urzędów termin płatności',
      'faktura z odroczonym terminem płatności koperty',
    ],
    intro:
      'W sektorze finansów publicznych i w urzędach procedury zakupowe reguluje ustawa o finansach publicznych oraz wewnętrzne regulaminy kontroli wydatków. Wymóg przedpłaty przed wykonaniem usługi lub dostarczeniem towaru rodzi tam komplikacje formalne, a często całkowicie blokuje realizację zamówienia. W Envelopes wszystkie instytucje publiczne, urzędy gmin i miast, szkoły, przedszkola oraz jednostki budżetowe zamawiają koperty z odroczonym terminem płatności 14 dni. Co kluczowe: produkcja i przygotowanie druku ruszają od razu po akceptacji wizualizacji, bez czekania na zaksięgowanie środków na naszym koncie. Poniżej opisujemy, jak wygląda procedura zamówienia, jak obsłużyć podział na Nabywcę i Odbiorcę oraz jak działają pozostałe płatności w sklepie.',
    sections: [
      {
        id: 'dla-kogo-odroczony-termin',
        heading: 'Dla jakich podmiotów dostępny jest 14-dniowy odroczony termin płatności',
        paragraphs: [
          'Płatność fakturą z odroczonym terminem 14 dni jest zarezerwowana dla jednostek sektora finansów publicznych, podmiotów administracji rządowej i samorządowej oraz państwowych i komunalnych osób prawnych. Dla tych instytucji tradycyjny obieg zakupowy nie przewiduje przedpłat, a płatność następuje przelewem po zweryfikowaniu zrealizowanego zamówienia.',
          'Z odroczonego terminu 14 dni bez konieczności przedpłaty korzystają m.in.: urzędy miast, gmin i starostwa powiatowe, urzędy marszałkowskie i wojewódzkie, przedszkola, szkoły podstawowe i ponadpodstawowe, uczelnie publiczne, instytuty Polskiej Akademii Nauk, biblioteki, teatry, muzea, filharmonie, domy kultury, szpitale publiczne i SPZOZ, sanepidy oraz sądy i prokuratury.',
          'Wszystkie te podmioty zamawiają w Envelopes koperty ozdobne DL — gładkie lub z nadrukiem urzędowego logo, herbu gminy, godła czy sygnetu uczelni — z pełnym zachowaniem swoich wewnętrznych procedur budżetowych.',
        ],
        table: {
          caption:
            'Kategorie jednostek publicznych uprawnionych do odroczonego terminu 14 dni i typowe zastosowania kopert DL',
          head: ['Kategoria jednostki', 'Przykładowe podmioty', 'Zastosowanie kopert DL'],
          rows: [
            [
              'Administracja samorządowa i rządowa',
              'Urzędy miast, gmin, starostwa powiatowe, urzędy wojewódzkie',
              'Oficjalna korespondencja reprezentacyjna, akty nadania, zaproszenia na sesje i obchody, listy gratulacyjne',
            ],
            [
              'Oświata i szkolnictwo wyższe',
              'Szkoły podstawowe i średnie, przedszkola, uniwersytety, politechniki',
              'Dyplomy ukończenia, certyfikaty, podziękowania dla kadry i mecenasów, zaproszenia na uroczyste inauguracje',
            ],
            [
              'Instytucje kultury i sztuki',
              'Biblioteki publiczne, muzea, teatry, domy kultury, filharmonie',
              'Karnety okolicznościowe, zaproszenia na wernisaże i premiery, listy do darczyńców i patronów',
            ],
            [
              'Ochrona zdrowia i wymiar sprawiedliwości',
              'Szpitale publiczne, SPZOZ, sanepidy, sądy rejonowe i okręgowe',
              'Uroczyste pisma urzędowe, podziękowania, zawiadomienia reprezentacyjne kierownictwa jednostki',
            ],
          ],
        },
      },
      {
        id: 'dlaczego-odroczony-termin',
        heading: 'Dlaczego odroczony termin płatności rozwiązuje barierę zakupową',
        paragraphs: [
          'Zasady dyscypliny finansów publicznych nakazują dokonywanie wydatków po należytym wykonaniu usługi lub odbiorze dostawy. Żądanie 100% przedpłaty przez dostawcę zmusza pracowników administracji do uruchamiania procedur zaliczkowych, uzyskiwania dodatkowych kontrasygnat skarbnika lub rezygnacji z zakupu.',
          'W Envelopes odroczony termin 14 dni usuwa to tarcie w całości: jednostka składa zamówienie przez konfigurator, zatwierdza bezpłatną wizualizację, a my natychmiast kierujemy koperty do druku i wysyłamy kurierem. Dopiero po dostarczeniu paczki faktura z 14-dniowym terminem trafia do obiegu księgowego i zostaje opłacona przelewem bankowym.',
          'Dla jednostki liczy się to, że odroczony termin nie wstrzymuje produkcji. Koperty są drukowane i wysyłane w zwykłym terminie, a płatność przechodzi przez obieg księgowy po dostawie.',
        ],
      },
      {
        id: 'jak-zamowic-krok-po-kroku',
        heading: 'Procedura zamówienia z odroczonym terminem krok po kroku',
        paragraphs: [
          'Zamówienie dla instytucji publicznej składają Państwo bezpośrednio przez stronę sklepu. Nie wymagamy podpisywania papierowych umów dostawy, przesyłania skanów wniosków ani wielodniowej weryfikacji handlowej.',
          'Cała ścieżka zamyka się w pięciu prostych krokach:',
        ],
        list: [
          `Wybór parametrów w konfiguratorze: format DL (110 × 220 mm), jeden z 19 kolorów papieru barwionego w masie oraz nakład — każda pozycja od ${DEFAULT_PRICING.moqWithoutPrint} sztuk, gładka albo z nadrukiem logo`,
          'Wgranie pliku z herbem, godłem lub logo: konfigurator przyjmuje pliki wektorowe (PDF, AI, EPS, SVG) oraz rastrowe o wysokiej rozdzielczości',
          'Uzupełnienie danych w checkout: wpisanie oficjalnego numeru NIP jednostki oraz adresu fakturowego',
          'Wybór metody płatności: zaznaczenie opcji „Faktura z odroczonym terminem płatności (14 dni)” w sekcji płatności',
          'Akceptacja wizualizacji i wysyłka: grafik przygotowuje cyfrowy projekt koperty i przesyła go e-mailem; po Państwa akceptacji rozpoczynamy produkcję, a fakturę z 14-dniowym terminem opłacają Państwo przelewem po dostawie',
        ],
      },
      {
        id: 'nabywca-i-odbiorca',
        heading: 'Obsługa relacji Nabywca i Odbiorca na fakturze',
        paragraphs: [
          'W samorządowych jednostkach budżetowych (szkołach, przedszkolach, ośrodkach pomocy społecznej czy zakładach komunalnych) obowiązuje ustawowa centralizacja rozliczeń podatku VAT. Oznacza to, że dane na fakturze muszą precyzyjnie rozróżniać Nabywcę oraz Odbiorcę towaru.',
          'Nabywcą w takim układzie jest zawsze jednostka samorządu terytorialnego posiadająca osobowość prawną i NIP (np. Gmina lub Miasto), natomiast Odbiorcą (płatnikiem) — konkretna placówka oświatowa lub jednostka organizacyjna, do której trafia przesyłka.',
          'W naszym formularzu zamówienia obsłużą Państwo tę zależność bez trudu: w polach firmy i NIP wpisują Państwo dane Nabywcy (Gminy/Miasta), a po zaznaczeniu opcji „Wysyłka na inny adres niż na fakturze” podają Państwo nazwę i adres jednostki odbierającej (szkoły lub urzędu). Faktura oraz list przewozowy zostaną wystawione ściśle według tych wytycznych.',
        ],
      },
      {
        id: 'metody-platnosci-w-sklepie',
        heading: 'Metody płatności w Envelopes — jednostki publiczne a pozostali klienci',
        paragraphs: [
          'Układ płatności w naszym sklepie opiera się na jednoznacznym podziale: odroczony termin 14 dni dedykowany jest jednostkom sektora publicznego, natomiast podmioty komercyjne, kancelarie prawne i klienci indywidualni opłacają zamówienia z góry.',
          'Pozostali klienci płacą przelewem tradycyjnym na podstawie faktury proforma, którą otrzymują zaraz po złożeniu zamówienia. Produkcja lub wysyłka kopert startuje po zaksięgowaniu środków na naszym rachunku.',
          'Metody niedostępne w Envelopes: sklep nie przyjmuje płatności online (BLIK, karta płatnicza, bramka płatnicza), nie prowadzi wysyłek za pobraniem (płatność gotówką lub kartą u kuriera) ani sprzedaży z odbiorem osobistym. Koperty z nadrukiem i personalizacją są produktem wykonywanym na indywidualne zamówienie klienta, a dystrybucja prowadzona jest wyłącznie wysyłkowo na terenie całego kraju.',
        ],
        table: {
          caption:
            'Metody płatności w Envelopes: dostępność, moment zapłaty i warunek rozpoczęcia produkcji',
          head: ['Metoda płatności', 'Dla kogo przeznaczona', 'Moment zapłaty', 'Wpływ na rozpoczęcie produkcji'],
          rows: [
            [
              'Faktura z odroczonym terminem 14 dni',
              'Instytucje publiczne, urzędy, jednostki budżetowe',
              'Do 14 dni po dostawie (przelew bankowy)',
              'Druk rusza od razu po akceptacji wizualizacji (bez przedpłaty)',
            ],
            [
              'Przelew tradycyjny (proforma)',
              'Firmy komercyjne, kancelarie, klienci indywidualni',
              'Przed realizacją (na podstawie faktury proforma)',
              'Druk rusza po zaksięgowaniu wpłaty na koncie i akceptacji wizualizacji',
            ],
            [
              'BLIK, karta, bramka płatnicza',
              'Niedostępne w całym sklepie',
              '—',
              'Brak płatności online — pozostali klienci płacą przelewem na podstawie proformy',
            ],
            [
              'Płatność za pobraniem (COD)',
              'Niedostępna w całym sklepie',
              '—',
              'Brak opcji pobrania (zamówienia spersonalizowane i produkcja na miarę)',
            ],
            [
              'Gotówka / odbiór osobisty',
              'Niedostępna (sklep wyłącznie wysyłkowy)',
              '—',
              'Brak odbioru osobistego — wszystkie zamówienia doręcza kurier',
            ],
          ],
        },
      },
      {
        id: 'termin-i-harmonogram',
        heading: 'Jak odroczony termin wpływa na czas realizacji zamówienia',
        paragraphs: [
          'Przy standardowym zamówieniu komercyjnym czas realizacji liczy się od spełnienia dwóch warunków łącznie: zaksięgowania wpłaty oraz akceptacji wizualizacji projektu przez klienta (początek biegu terminu wyznacza zdarzenie późniejsze).',
          'W przypadku jednostek publicznych korzystających z odroczonego terminu 14 dni warunek finansowy nie opóźnia prac. Termin realizacji liczymy wyłącznie od momentu zatwierdzenia wizualizacji przez Państwa. Zamówienie nie czeka w kolejce na przelew z księgowości ani na wieloetapowe autoryzacje w systemach bankowości samorządowej.',
          `Same terminy realizacji są zgodne ze standardowym cennikiem Envelopes: koperty gładkie wysyłamy w ${workingDaysLabel(DEFAULT_PRICING.leadDaysPlain)}, koperty z nadrukiem w ${workingDaysLabel(DEFAULT_PRICING.leadDaysStandard)} w trybie standardowym, a w trybie ekspresowym — w ${workingDaysLabel(DEFAULT_PRICING.leadDaysExpress)} za dopłatą ${formatPrice(DEFAULT_PRICING.express)} brutto do sztuki. Pełną arytmetykę kalendarza opisujemy w poradniku [szybka realizacja kopert — terminy i ekspres](/blog/szybka-realizacja-kopert-terminy-i-ekspres).`,
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Zanim złożą Państwo zamówienie urzędowe',
        paragraphs: ['Sześć punktów do sprawdzenia przed zatwierdzeniem zamówienia z odroczonym terminem.'],
        list: [
          'Kompletne dane do faktury: NIP jednostki nadrzędnej (Nabywca) oraz ewentualna nazwa placówki podległej (Odbiorca)',
          'Plik z herbem, godłem lub logo urzędu przygotowany w wektorach (PDF, AI, EPS, SVG) — szczegóły w poradniku jak przygotować pliki do druku na kopertach',
          'Odcień papieru DL dobrany do charakteru pisma — urzędy najczęściej wybierają Granatowy, Ciemnozielony, Szary, Ecru i Biały',
          `Nakład zgodny z zapotrzebowaniem: od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, z nadrukiem logo albo bez`,
          'Wskazany bezpośredni adres e-mail pracownika upoważnionego do akceptacji cyfrowej wizualizacji',
          'Zaznaczona opcja „Faktura z odroczonym terminem płatności (14 dni)” w kroku wyboru płatności',
        ],
      },
    ],
    cta: `Kolor i ilość kopert DL wybierają Państwo w konfiguratorze, a odroczony termin 14 dni zaznaczają w zamówieniu. Produkcja rusza bez czekania na przedpłatę.`,
    ctaConfigure: { label: 'Skonfiguruj koperty dla instytucji', format: 'DL', print: true },
    pillar: { href: '/koperty-z-nadrukiem', anchor: 'koperty z nadrukiem' },
  },
  {
    /* content-plan.md poz. 44 — treść wspierająca pillar K8
       (`/koperty-na-pieniadze`), cel RUCH. Fraza główna: `koperty na pieniądze
       na ślub` (pomost K8 → K9 z keywords.md).

       Pytanie wpisu: „idę na ślub z kopertą z gotówką — jaki format i jaki
       kolor koperty będzie odpowiedni". Persona: gość weselny z jedną kopertą,
       nie para młoda. Intencja różni się od pillara tym, że pillar sprzedaje
       kopertę na prezent pieniężny na dowolną okazję, a wpis pomaga dobrać ją
       do wesela: do palety zaproszenia, do kartki z życzeniami włożonej obok
       banknotów i do skrzynki na koperty, w której prezent czeka na parę.

       Rozgraniczenia (pkt 8 briefu SEO):
       - wobec pillara K8: zero opisu okazji (komunia, chrzciny, święta, premie),
         zero tabeli „trzy warianty" i zero pytań z `MONEY_FAQ_ITEMS`. Cena
         sztuki, termin i wymiary banknotów zostają na pillarze; wpis liczy
         tylko koszt zamówienia gościa z dostawą;
       - wobec poz. 40: personalizacja imienia to jedno zdanie z odesłaniem,
         bo gość z jedną kopertą jej nie potrzebuje (poz. 40 zapowiadała ten
         podział wprost w sekcji `prezenty-rodzinne`);
       - wobec poz. 41: dopasowanie karty do koperty DL zostaje tam. Tutaj
         tabela dotyczy kartki z życzeniami obok banknotów, w czterech
         wymiarach, a metodę pomiaru i ozdoby zaproszenia wpis pomija;
       - wobec poz. 43: para młoda i adresowanie zaproszeń drukiem należą do
         poz. 43, wpis odsyła jednym zdaniem. Wobec poz. 42: nagłówki nie
         zawierają frazy `koperty na zaproszenia ślubne`;
       - wobec poz. 16: liczba dni pada raz, arytmetyka kalendarza zostaje tam;
       - wobec K7: bony i vouchery nie występują.

       C6 jest w sprzedaży od 28 grudnia 2026, K4 po nim. Oba formaty mają
       w tekście odnośnik do konfiguratora. Dane strukturalne: `Article`,
       `BreadcrumbList`, `WebPage` oraz — pierwszy raz we wpisie — `FAQPage`
       z pytaniami, których pillar nie zadaje (pole `faq`). */
    slug: 'koperty-na-pieniadze-na-slub-format-i-kolor',
    /* 45 znaków, 57 z sufiksem marki. Fraza główna na początku, jednostka
       intencji („format i kolor") z planu zachowana. */
    title: 'Koperty na pieniądze na ślub — format i kolor',
    /* Lead zasila `description`. Jeden konkret — format DL — i wezwanie do
       sprawdzenia trzech decyzji gościa: formatu, koloru i podpisu. */
    lead: 'Koperta na pieniądze na ślub: DL w jasnym odcieniu mieści banknoty płasko i kartkę z życzeniami. Podpowiadamy format, kolor i treść podpisu.',
    category: 'Poradniki',
    date: '2026-10-08',
    /* Złoty wrócił do sprzedaży — z tabeli kolorów zniknął status z katalogu */
    /* Minimum kopert gładkich: 10 sztuk zamiast 1 (12 października) */
    /* 30 grudnia: pytanie o jedną kopertę z nadrukiem, koperta indywidualna od 1 sztuki */
    updated: '2026-12-30',
    readingMinutes: 7,
    colorId: 'biala-perlowa',
    format: 'DL',
    /* Kadr „W dniu Ślubu" — jedyny ślubny kadr w katalogu (`showcase.ts`)
       i dokładnie ta scena, o której mówi wpis: koperta DL na prezent
       pieniężny na weselu. Jest też okładką poz. 43 — kadrów ślubnych nie ma
       więcej, a żaden inny nie pasuje do tematu. Do wymiany, gdy w katalogu
       pojawi się drugie zdjęcie. Sekcja `podpis` mówi, że napis na zdjęciu
       jest przykładowym nadrukiem, a jedną kopertę z takim napisem gość
       projektuje sam (koperta indywidualna od 1 sztuki). */
    showcaseFile: 'biala-perlowa-koperta-dl-nadruk-w-dniu-slubu',
    imageVariant: 'nadruk',
    ogImageSlug: 'blog-koperty-na-pieniadze-na-slub',
    /* Karta z wycinka z dołu kadru (`scripts/og-card.mjs`) — napis „W dniu
       Ślubu" na perłowym papierze, inna kompozycja niż karta poz. 43 (sama
       klapka) i karta pillara K8 (środek kadru). */
    ogImageAlt:
      'Koperta DL Biała Perłowa z czarnym nadrukiem „W dniu Ślubu” pismem odręcznym, leżąca na białych deskach',
    keywords: [
      'koperty na pieniądze na ślub',
      'koperta na pieniądze na wesele',
      'koperta ślubna na pieniądze',
      'jaka koperta na pieniądze na ślub',
      'kolor koperty na pieniądze na ślub',
    ],
    intro:
      'Koperta na pieniądze na ślub to ozdobna koperta, w której gość wręcza parze młodej gotówkę, zwykle razem z kartką z życzeniami. Wystarcza koperta DL w jasnym odcieniu, dobranym do zaproszenia i stylu wesela, bez nadruku i bez okienka. Poniżej wyjaśniamy, co mieści się w kopercie obok banknotów i jaki kolor wybrać do wesela. Opisujemy też, gdzie złożyć podpis i ile wcześniej zamówić kopertę.',
    sections: [
      {
        id: 'czym-sie-rozni',
        heading: 'Czym koperta na pieniądze na ślub różni się od koperty na inną okazję',
        paragraphs: [
          'Koperta na ślub różni się od koperty na urodziny tym, że gość rzadko wręcza ją parze młodej do ręki. Na wielu weselach koperty trafiają do skrzynki albo na stół z prezentami, a para otwiera je później.',
          'Z tego wynikają trzy sprawy, które rozstrzygają o wyborze. Koperta ma pasować do wesela, para ma wiedzieć, od kogo jest prezent, a w środku mieści się zwykle także kartka z życzeniami. Cenę sztuki, termin i wymiary banknotów opisujemy na stronie [koperty na pieniądze](/koperty-na-pieniadze) — są takie same przy każdym prezencie pieniężnym.',
          'Ten poradnik jest pisany dla gościa weselnego, który szuka koperty na prezent pieniężny. Para młoda, która zamawia koperty z zaproszeniami dla gości, znajdzie potrzebne informacje w poradniku [personalizowane koperty ślubne](/blog/personalizowane-koperty-slubne-adresy-gosci).',
        ],
      },
      {
        id: 'format',
        heading: 'Jaki format koperty na pieniądze wybrać na ślub',
        paragraphs: [
          `Na ślub wystarcza koperta DL, czyli podłużna koperta o wymiarach ${DL_FORMAT.dimensions}. Banknoty wchodzą do niej płasko, a obok mieści się kartka z życzeniami w formacie DL albo A6.`,
          'Większej koperty nie trzeba szukać. Kartka w formacie DL wypełnia kopertę tak jak list złożony na trzy, a mniejsza ma w niej luz i przesuwa się wzdłuż koperty. Zasady dopasowania kart do koperty DL rozpisujemy w poradniku [koperty na zaproszenia](/blog/koperty-na-zaproszenia-jak-dobrac-koperte-dl) — dotyczą także kartek z życzeniami.',
          `Gdy kartka z życzeniami ma format A6, dopasowaną kopertą jest C6 ${FORMAT_MAP.C6.dimensions}. Banknoty też wchodzą do niej płasko: [zobacz koperty C6](/?format=C6#konfigurator). Kartka kwadratowa pasuje do koperty K4 ${FORMAT_MAP.K4.dimensions}, w której banknoty także leżą płasko: [zobacz koperty K4](/?format=K4#konfigurator).`,
        ],
        table: {
          caption:
            'Co mieści się w kopercie DL na ślub: banknot i kartki z życzeniami, luz liczony z wymiarów katalogowych koperty',
          head: ['Wkładka', 'Wymiar', 'Jak leży w kopercie DL'],
          rows: [
            [BANKNOTE.label, insertMm(BANKNOTE), BANKNOTE_VERDICT],
            ...WEDDING_WISH_CARDS.map((card) => [
              card.label,
              insertMm(card),
              invitationVerdict(card, 'szersza'),
            ]),
          ],
        },
      },
      {
        id: 'kolor',
        heading: 'Jaki kolor koperty na pieniądze wybrać na ślub',
        paragraphs: [
          `Na ślub najbezpieczniejszy jest odcień jasny: ${WEDDING_SAFE_LABEL}. Pasują do większości wesel i nie rywalizują z dekoracją stołu ani z zaproszeniem. Gdy zaproszenie ma wyraźną paletę, kopertę dobiera się do niej.`,
          'Paletę wesela gość zna z zaproszenia, więc od niego warto zacząć. Koperta w odcieniu zaproszenia albo jego dodatku wygląda jak część wydarzenia, a nie przypadkowa koperta z szuflady.',
          'Kolor decyduje też o tym, czy da się na kopercie podpisać. Na odcieniu jasnym i matowym pismo jest czytelne, na ciemnym widać je tylko jasnym pisakiem, a papier perłowy i metaliczny źle przyjmuje tusz. Tabela podaje to obok wykończenia każdego odcienia.',
          ...(WEDDING_STOCK_NOTE ? [WEDDING_STOCK_NOTE] : []),
          `Każdy odcień opisują osobne strony kolorów, na przykład [${WEDDING_COVER_COLOR.name}](${colorPath(WEDDING_COVER_COLOR.id)}), [Ecru](${colorPath('ecru')}) i [Matcha](${colorPath('matcha')}). Pełny podział palety i dobór odcienia do charakteru uroczystości wyjaśnia poradnik [paleta 19 kolorów — jak wybrać odcień](/blog/paleta-19-kolorow-jak-wybrac-odcien).`,
        ],
        table: {
          caption: `Osiem odcieni kopert DL na ślub: wykończenie, podpis na kopercie i styl wesela`,
          head: ['Odcień', 'Wykończenie', 'Podpis na kopercie', 'Pasuje do wesela'],
          rows: WEDDING_COLOR_ROWS.map((row) => [
            weightColorLabel(row.color),
            weddingFinishLabel(row.color),
            weddingSignatureLabel(row.color),
            row.style,
          ]),
        },
      },
      {
        id: 'podpis',
        heading: 'Jak podpisać kopertę na ślub i wesele',
        paragraphs: [
          'Bezpieczniej podpisać kartkę z życzeniami w środku, a na kopercie zostawić najwyżej krótką formułę, na przykład „Dla Pary Młodej”. Zwyczaj nie jest jednolity: część poradników zaleca podpis na kopercie, część wyłącznie na kartce.',
          'Powód jest praktyczny. Koperta trafia do skrzynki razem z wieloma innymi, a para otwiera ją później, więc podpis musi zostać z prezentem. Kartka z podpisem zostaje z nim nawet wtedy, gdy koperta zostanie wyrzucona.',
          'Gdy chcą Państwo podpisać także kopertę, najlepszy jest odcień jasny i matowy. Pismo warto wypróbować najpierw na wewnętrznej stronie klapki. Formuły na inne uroczystości zebraliśmy w poradniku [jak podpisać kopertę](/blog/jak-podpisac-koperte).',
          `Zdjęcie otwierające ten poradnik pokazuje kopertę DL ${WEDDING_COVER_COLOR.name} z przykładowym nadrukiem „W dniu Ślubu” pismem odręcznym. Jedną kopertę z takim napisem, z imionami pary albo ze zdjęciem zaprojektują Państwo sami w [konfiguratorze koperty indywidualnej](/koperta-indywidualna). Seria z tym samym napisem na każdej kopercie zaczyna się od ${DEFAULT_PRICING.moqWithPrint} sztuk. Kiedy imię na kopercie się opłaca, liczymy w poradniku [personalizowana koperta na pieniądze](/blog/personalizowana-koperta-na-pieniadze-kiedy-warto).`,
        ],
      },
      {
        id: 'koszt',
        heading: 'Ile kosztuje koperta na pieniądze na ślub',
        paragraphs: [
          `Koperta gładka na ślub kosztuje ${formatPrice(WEDDING_UNIT_PRICE)} brutto za sztukę, niezależnie od odcienia. Zamawia się ją od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, więc najmniejsze zamówienie to ${formatPrice(WEDDING_MONEY_ORDERS[0].envelopes)} brutto, a dostawę kurierem za ${formatPrice(DELIVERY_COST)} naliczamy raz na całe zamówienie. Tabela pokazuje trzy typowe zamówienia.`,
          `Jedno wesele nie zużyje ${DEFAULT_PRICING.moqWithoutPrint} kopert. Pozostałe przydają się na kolejne wesela, komunie i chrzciny, bo koperta gładka nie ma daty ani napisu, albo dzieli się je z rodziną, która idzie na tę samą uroczystość. Drugi odcień to osobna pozycja, również od ${DEFAULT_PRICING.moqWithoutPrint} sztuk; dostawa pozostaje jedna.`,
          `Gość, który potrzebuje dokładnie jednej koperty, może ją zaprojektować. Koperta indywidualna DL z nadrukiem po jednej stronie kosztuje ${formatPrice(SINGLE_FIRST)} brutto bez dostawy.`,
        ],
        table: {
          caption:
            'Koszt zamówienia kopert DL gładkich na ślub: same koperty i razem z dostawą kurierem, kwoty brutto',
          head: ['Liczba kopert', 'Same koperty', 'Z dostawą kurierem'],
          rows: WEDDING_MONEY_ORDERS.map((row) => [
            `${row.quantity} szt. (${row.shades} ${plural(row.shades, 'odcień', 'odcienie', 'odcieni')})`,
            formatPrice(row.envelopes),
            formatPrice(row.total),
          ]),
        },
      },
      {
        id: 'termin',
        heading: 'Kiedy zamówić kopertę na pieniądze na ślub',
        paragraphs: [
          `Kopertę gładką wysyłamy w ${workingDaysLabel(DEFAULT_PRICING.leadDaysPlain)} od zaksięgowania wpłaty — nie przechodzi przez produkcję ani akceptację wizualizacji. To nie jest wysyłka tego samego dnia, a czas dostawy kurierem dochodzi osobno. Przy przelewie tradycyjnym doliczają Państwo także czas księgowania.`,
          'Przy weselu z ustaloną datą kopertę zamawia się więc z zapasem, żeby zdążyć włożyć do niej kartkę i pieniądze. Jak policzyć datę zamówienia wstecz od dnia uroczystości, pokazujemy w poradniku [szybka realizacja kopert — terminy i ekspres](/blog/szybka-realizacja-kopert-terminy-i-ekspres).',
        ],
      },
      {
        id: 'lista-kontrolna',
        heading: 'Koperta na wesele: co sprawdzić przed zamówieniem',
        paragraphs: ['Sześć punktów do sprawdzenia przed zamówieniem koperty.'],
        list: [
          'Odcień pasuje do zaproszenia albo do stylu wesela i jest dostępny w katalogu',
          'Kartka z życzeniami ma format DL albo A6 — kartka kwadratowa i A5 nie wejdą do koperty DL',
          'Podpis stoi na kartce w środku; jeśli ma stanąć na kopercie, odcień jest jasny i matowy',
          `Koperty gładkie zamawia się od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, a jedną kopertę z nadrukiem projektuje się samodzielnie`,
          'Do dnia wesela zostało dość dni roboczych na wysyłkę i dostawę, z zapasem na włożenie kartki',
          'Przy krótkim terminie wybierają Państwo koperty gładkie, bo druk wydłuża realizację',
        ],
      },
    ],
    /* Termin nad przyciskiem — warunek klastra K8 z keywords.md: klient
       detaliczny szuka koperty „na już", więc liczba dni stoi przed CTA. */
    cta: `Konfigurator otworzy się z formatem DL i kolorem ${WEDDING_COVER_COLOR.name}. Koperty gładkie zamawiają Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, a wysyłamy je w ${workingDaysLabel(DEFAULT_PRICING.leadDaysPlain)} od wpłaty.`,
    /* Preselekcja koloru zgodna z pillarem K8 i ze zdjęciem otwierającym.
       Bez usługi: przycisk prowadzi do kopert gładkich, a jedną kopertę
       z nadrukiem opisują sekcje `podpis` i `koszt`. */
    ctaConfigure: {
      label: 'Wybierz kopertę na pieniądze na ślub',
      format: 'DL',
      color: WEDDING_COVER_COLOR.id,
    },
    pillar: { href: '/koperty-na-pieniadze', anchor: 'koperty na pieniądze' },
    faq: {
      heading: 'Najczęstsze pytania o koperty na pieniądze na ślub',
      items: [
        {
          question: 'Czy koperta na pieniądze na ślub może być kolorowa?',
          answer: `Tak. Na ślub nie obowiązuje jeden kolor koperty, a najbezpieczniejsze są odcienie jasne: ${WEDDING_SAFE_LABEL}. Kolorowy papier dobiera się do zaproszenia i stylu wesela. Każdy z ${DL_COLORS.length} odcieni kosztuje tyle samo, więc wybór zależy od stylu, a przy podpisie odręcznym także od wykończenia papieru.`,
        },
        {
          question: 'Czy kopertę z pieniędzmi na ślub trzeba podpisać?',
          answer:
            'Zwyczaj nie jest jednolity, ale bezpieczniej podpisać kartkę z życzeniami w środku. Para młoda wie wtedy, od kogo jest prezent, a podpis zostaje z prezentem nawet wtedy, gdy koperta trafi do kosza. Na kopercie wystarczy krótka formuła, na przykład „Dla Pary Młodej”.',
        },
        {
          question: 'Czy w kopercie na ślub zmieści się kartka z życzeniami?',
          answer:
            'Tak, jeśli ma format DL albo A6. Kartka w formacie DL wypełnia kopertę, a A6 się w niej przesuwa. Kartka kwadratowa jest na nią za szeroka i pasuje do koperty K4. Banknoty leżą obok kartki płasko, bez składania.',
        },
        {
          question: 'Czy można zamówić kopertę z napisem „W dniu Ślubu” dla jednego gościa?',
          answer: `Tak. Napis, imiona pary albo zdjęcie dodają Państwo sami w konfiguratorze koperty indywidualnej („Zaprojektuj własną” w menu). Jedna koperta DL z nadrukiem po jednej stronie kosztuje ${formatPrice(DEFAULT_PRICING.individual.first)} brutto bez dostawy. W serii, z tym samym napisem na każdej kopercie, nadruk zamawia się od ${DEFAULT_PRICING.moqWithPrint} sztuk. Koperty gładkie, do podpisania odręcznie, także od ${DEFAULT_PRICING.moqWithoutPrint} sztuk.`,
        },
        {
          question: 'Czy koperty na ślub są dostępne w formacie C6?',
          answer: `Tak. Kopertę C6 ${FORMAT_MAP.C6.dimensions} zamówią Państwo w ${colorsInFormat('C6').length} kolorach, od ${DEFAULT_PRICING.moqWithoutPrint} sztuk. Banknoty leżą w niej płasko, a obok mieści się kartka z życzeniami w formacie A6. Na kartkę podłużną lepsza będzie koperta DL.`,
        },
      ],
    },
  },
  {
    /* `tresci/rejestr.json`, id `jak-podpisac-koperte` — wpis pod filarem
       `/koperty-na-pieniadze`. Fraza główna: `jak podpisać kopertę`.

       Pytanie wpisu: „mam kopertę z prezentem, co na niej napisać". Intencja
       różni się od sąsiadów:
       - adres pocztowy ma wpis `jak-zaadresowac-koperte…`: tutaj jedno zdanie
         z odnośnikiem, bo część osób pisze „podpisać", a myśli „zaadresować";
       - podpis dla pary młodej ma wpis `koperty-na-pieniadze-na-slub…`: tutaj
         jedno zdanie z odnośnikiem i żadnego nagłówka o ślubie czy weselu;
       - kolor na komunię i chrzest dostanie osobny wpis z kolejki, więc ten
         nie dobiera odcienia do okazji, tylko pisak do papieru.

       Formuły są umowne i wpis mówi to wprost. Imiona i nazwiska są
       przykładowe. Odmiana nazwisk: Narodowe Centrum Kultury („Zapraszamy
       Państwa Nowaków") i poradnia językowa PWN (A. Wolański, 1.05.2023),
       kropka w skrócie „śp.": poradnia PWN (M. Bańko). Odczyt 22.12.2026. */
    slug: 'jak-podpisac-koperte',
    /* 51 znaków, 63 z dopiskiem marki. Tytuł roboczy z „wzory" miał 70. */
    title: 'Jak podpisać kopertę na komunię, chrzest i urodziny',
    lead: 'Jak podpisać kopertę z prezentem: gotowe wzory na komunię, chrzest, urodziny i dla księdza, miejsce podpisu i to, czym pisać na ciemnym papierze.',
    category: 'Poradniki',
    date: '2026-12-22',
    /* Odnośnik do konfiguratora jednej koperty z napisem */
    updated: '2026-12-31',
    readingMinutes: 7,
    /* Bez `showcaseFile`: okładką jest zdjęcie katalogowe Ecru, czyli papieru,
       na którym da się pisać i z którym otwiera się konfigurator. Kadry
       aranżacyjne z napisami pokazują nadruk, a wpis jest o piśmie odręcznym. */
    colorId: 'ecru',
    format: 'DL',
    ogImageSlug: 'blog-jak-podpisac-koperte',
    ogImageAlt: 'Dwie koperty ozdobne DL Ecru bez nadruku, przednia klapką do widza, na jasnym tle',
    keywords: [
      'jak podpisać kopertę',
      'jak podpisać kopertę na komunię',
      'jak podpisać kopertę na chrzest',
      'jak podpisać kopertę na urodziny',
      'jak podpisać kopertę z pieniędzmi',
      'co napisać na kopercie',
      'jak podpisać kopertę dla księdza',
    ],
    intro:
      'Jak podpisać kopertę z prezentem: na przodzie pisze się, dla kogo jest i z jakiej okazji, na przykład „Dla Zosi z okazji Pierwszej Komunii Świętej”. Życzenia i podpis osoby, która daje prezent, najlepiej zostawić na kartce w środku. To zwyczaj, a nie przepis, więc formułę można skrócić. Poniżej są wzory na dziesięć okazji, miejsce podpisu i dobór pisaka do papieru.',
    sections: [
      {
        id: 'co-napisac',
        heading: 'Co napisać na kopercie: wzory do przepisania',
        paragraphs: [
          'Na kopercie wystarczą dwie informacje: dla kogo jest prezent i z jakiej okazji. To, od kogo jest, lepiej napisać na kartce w środku. Wzory z tabeli można przepisać, zmieniając imiona, albo skrócić do samego „Dla Zosi”.',
          'Żaden przepis nie mówi, co ma stać na kopercie wręczanej do ręki, a zwyczaje różnią się między rodzinami. Tabela podaje więc propozycje, a nie jedyne poprawne formuły.',
          'Dwie sytuacje opisujemy osobno. Jeżeli koperta ma pojechać pocztą, potrzebuje adresu, a nie dedykacji: układ pól pokazuje poradnik [jak zaadresować kopertę](/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor). O podpisie na prezencie dla pary młodej piszemy w poradniku [koperty na pieniądze na ślub](/blog/koperty-na-pieniadze-na-slub-format-i-kolor).',
        ],
        table: {
          caption: 'Wzory podpisu na kopercie z prezentem według okazji: przód koperty i kartka w środku',
          head: ['Okazja', 'Na przodzie koperty', 'Podpis na kartce w środku'],
          rows: [
            [
              'Pierwsza Komunia Święta',
              '„Dla Zosi z okazji Pierwszej Komunii Świętej”',
              '„Ciocia Ania i wujek Marek”',
            ],
            ['Chrzest', '„Dla Antosia z okazji Chrztu Świętego”', '„Chrzestni Ewa i Piotr”'],
            ['Roczek', '„Dla Leona na pierwsze urodziny”', '„Babcia Krysia i dziadek Jan”'],
            ['Bierzmowanie', '„Dla Jakuba z okazji bierzmowania”', '„Chrzestna Ewa z rodziną”'],
            ['Urodziny', '„Dla Magdy z okazji urodzin”', '„Kasia i Tomek”'],
            ['18. urodziny', '„Dla Kuby na osiemnaste urodziny”', '„Rodzina Nowaków”'],
            [
              '40., 50. i kolejne okrągłe urodziny',
              '„Dla Jubilatki Haliny w dniu 50. urodzin”',
              '„Koleżanki i koledzy z pracy”',
            ],
            ['Rocznica ślubu', '„Dla Basi i Andrzeja w 25. rocznicę ślubu”', '„Dzieci i wnuki”'],
            ['Kolęda', '„Ofiara na kolędę, rodzina Nowaków”', 'Kartka nie jest potrzebna'],
            [
              'Msza za zmarłego',
              '„Msza Święta za śp. Jana Nowaka, od rodziny Kowalskich”',
              'Kartka tylko z kondolencjami',
            ],
          ],
        },
      },
      {
        id: 'komunia',
        heading: 'Jak podpisać kopertę na komunię',
        paragraphs: [
          'Kopertę na komunię podpisuje się imieniem dziecka i nazwą uroczystości: „Dla Zosi z okazji Pierwszej Komunii Świętej” albo krócej „Dla Zosi w dniu Pierwszej Komunii”. Życzenia, data i podpis gościa trafiają na kartkę w środku.',
          'Na kartce najlepiej podpisać się tak, jak dziecko się do Państwa zwraca: „Ciocia Ania”, „Dziadkowie”, „Chrzestny Piotr”. Samo nazwisko niewiele mówi ośmiolatkowi, a przy kilkunastu kopertach rodzice muszą wiedzieć, komu podziękować.',
          'Kwoty na kopercie lepiej nie pisać, bo przeczytają ją także inni goście. Jaka koperta mieści banknoty bez składania, pokazuje strona [koperty na pieniądze](/koperty-na-pieniadze).',
        ],
      },
      {
        id: 'chrzest-roczek-bierzmowanie',
        heading: 'Jak podpisać kopertę na chrzest, roczek i bierzmowanie',
        paragraphs: [
          'Na chrzest pisze się imię dziecka i okazję: „Dla Antosia z okazji Chrztu Świętego”. Kopertę otworzą rodzice, więc równie dobre jest „Dla Antosia i jego rodziców”. Na kartce warto podać datę i pełne imiona chrzestnych, bo dziecko przeczyta ją dopiero po latach.',
          'Na roczek wystarczy „Dla Leona na pierwsze urodziny” albo „Na roczek Leona”. Bierzmowanie przyjmuje już nastolatek, dlatego zdrobnienie z chrztu lepiej zamienić na imię, którego sam używa: „Dla Jakuba z okazji bierzmowania”.',
        ],
      },
      {
        id: 'urodziny-i-rocznica',
        heading: 'Jak podpisać kopertę na urodziny, 18. urodziny i rocznicę ślubu',
        paragraphs: [
          'Kopertę na urodziny podpisuje się imieniem solenizanta i okazją: „Dla Magdy z okazji urodzin”. Wiek podaje się wtedy, gdy jest powodem przyjęcia, czyli na osiemnastkę i na okrągłe urodziny. Liczebnik zapisany cyframi ma kropkę: „w dniu 50. urodzin”.',
          'Na 18. urodziny koperta może mówić mniej, a kartka więcej. „Dla Kuby na osiemnastkę” wystarczy na przodzie, a w środku jest miejsce na kilka zdań od siebie.',
          'Na rocznicę ślubu wymienia się oboje małżonków: „Dla Basi i Andrzeja w 25. rocznicę ślubu”. Gdy prezent jest od całej grupy, na kartce dobrze zostawić miejsce, żeby podpisał się każdy osobno.',
        ],
      },
      {
        id: 'ksiadz-i-pogrzeb',
        heading: 'Jak podpisać kopertę dla księdza i na pogrzeb',
        paragraphs: [
          'Na kopercie dla księdza pisze się, na co jest ofiara i od kogo: „Ofiara na kolędę, rodzina Nowaków”. Po chrzcie albo ślubie pasuje „Dla Księdza Proboszcza z podziękowaniem”. Ofiara na kolędę jest dobrowolna, a podpis zależy od Państwa, więc koperta bez nazwiska też jest w porządku.',
          'Na kopercie z ofiarą za mszę najlepiej zapisać całą intencję: „Msza Święta za śp. Jana Nowaka”. Skrót „śp.” ma na końcu kropkę. Parafie przyjmują intencje różnie, dlatego o termin i zapis najlepiej zapytać w kancelarii.',
          'Na pogrzebie podpis na kopercie przydaje się bardziej niż przy innych okazjach, bo rodzina może chcieć później podziękować. Do kondolencji pasuje „Dla rodziny śp. Jana Nowaka”, a nazwisko nadawcy może stać na klapce.',
        ],
      },
      {
        id: 'gdzie-podpisac',
        heading: 'Jak i gdzie podpisać kopertę z pieniędzmi: przód, klapka czy kartka',
        paragraphs: [
          'Kopertę z pieniędzmi podpisuje się w trzech miejscach: okazja na przodzie, imię dającego na klapce, a życzenia z podpisem na kartce w środku. Najważniejsza jest kartka, bo zostaje z prezentem także wtedy, gdy koperta trafi do kosza.',
          'Przód i klapkę widać na zdjęciu otwierającym ten poradnik. Napis na przodzie może stać na środku albo w dolnym rogu, w jednej lub dwóch liniach. Adres i znaczek nie są potrzebne, więc całe pole zostaje na kilka słów.',
          'W poradach savoir-vivre’u można spotkać zalecenie, żeby na kopercie z pieniędzmi w ogóle nie pisać własnego nazwiska. Dotyczy ono głównie wesel. Kartka z podpisem spełnia je przy każdej okazji.',
        ],
        table: {
          caption: 'Trzy miejsca podpisu na kopercie z prezentem: co w nich napisać i kiedy są potrzebne',
          head: ['Miejsce', 'Co napisać', 'Kiedy się przydaje'],
          rows: [
            [
              'Przód koperty',
              'Dla kogo i z jakiej okazji',
              'Koperta leży na stole obok innych albo wręcza ją ktoś w Państwa imieniu',
            ],
            [
              'Klapka z tyłu',
              'Imię albo nazwisko dającego',
              'W środku nie ma kartki, na przykład przy ofierze albo na pogrzebie',
            ],
            [
              'Kartka w środku',
              'Życzenia, data i podpis',
              'Zawsze, gdy prezent ma zostać zapamiętany razem z nadawcą',
            ],
          ],
        },
      },
      {
        id: 'czym-pisac',
        heading: 'Czym podpisać kopertę matową, perłową i ciemną',
        paragraphs: [
          'Na jasnym, matowym papierze pisze zwykły długopis albo cienkopis. Na papierze perłowym i metalicznym tusz schnie wolniej i łatwo go rozmazać, a na ciemnym długopisu nie widać. Dlatego kopertę do podpisania najpierw wybiera się po kolorze, a dopiero potem szuka pisaka.',
          'Przed podpisaniem warto zrobić próbę na wewnętrznej stronie klapki: jedna kreska, minuta przerwy i przetarcie palcem. Tabela opisuje papiery z oferty Envelopes. Na kopercie innego producenta ten sam pisak może zachować się inaczej.',
          'Napis nie musi być odręczny. Kto chce mieć imię i życzenia także na czarnej albo granatowej kopercie, może wydrukować je na jednej sztuce: [zaprojektuj kopertę z własnym napisem](/koperta-indywidualna) prowadzi do konfiguratora z podglądem 3D.',
          `Szczegóły podają strony kolorów: [Ecru](${colorPath('ecru')}), [Czarny](${colorPath('czarny')}) i [Srebrna Perłowa](${colorPath('srebrna-perlowa')}). Kopertę, na której da się pisać długopisem, [wybiorą Państwo w konfiguratorze](/?format=DL&kolor=ecru#konfigurator), od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze.`,
        ],
        table: {
          caption: `Czym pisać na kopertach DL w ${DL_COLORS.length} kolorach: papier matowy, perłowy, metaliczny i ciemny`,
          head: ['Papier', 'Kolory w Envelopes', 'Czym pisać'],
          rows: [
            ['Jasny, matowy', signNames(SIGN_PEN_COLORS), 'Długopis albo cienkopis'],
            [
              'W średnim odcieniu, matowy',
              signNames(SIGN_MID_COLORS),
              'Ciemny cienkopis, po próbie pod klapką: kontrast jest mniejszy niż na bieli',
            ],
            [
              'Perłowy i metaliczny',
              signNames(WEIGHT_GLOSS_COLORS),
              'Cienkopis alkoholowy albo marker permanentny, po próbie i z czasem na wyschnięcie',
            ],
            [
              'Ciemny',
              signNames(SIGN_DARK_COLORS),
              'Długopis jest nieczytelny, a jasny marker może się rozlać. Podpis zostaje na kartce',
            ],
          ],
        },
      },
      {
        id: 'odmiana',
        heading: 'Dla Nowaków czy dla Nowak: odmiana imion i nazwisk',
        paragraphs: [
          'Po słowach „dla” i „od” imię i nazwisko stoją w dopełniaczu: „Dla Jakuba Nowaka”, „Od rodziny Nowaków”. Podpis bez tych słów zostaje w mianowniku: „Anna i Piotr Nowakowie”.',
          'Najczęstszy błąd to nieodmienione nazwisko małżeństwa. Narodowe Centrum Kultury w poradzie o zaproszeniach podaje formę „Państwa Nowaków”, a nie „Państwa Nowak”. Poradnia językowa PWN dodaje, że odmieniać należy wszystkie nazwiska, które mają w polszczyźnie swój wzór odmiany.',
        ],
        table: {
          caption: 'Odmiana imienia i nazwiska na kopercie: forma po słowie „dla” i forma w podpisie',
          head: ['Kto', 'Po słowie „dla”', 'W podpisie'],
          rows: [
            ['Kobieta', '„Dla Anny Nowak”, „Dla Anny Kowalskiej”', '„Anna Nowak”, „Anna Kowalska”'],
            ['Mężczyzna', '„Dla Piotra Nowaka”, „Dla Piotra Kowalskiego”', '„Piotr Nowak”, „Piotr Kowalski”'],
            ['Małżeństwo', '„Dla Anny i Piotra Nowaków”', '„Anna i Piotr Nowakowie”'],
            ['Rodzina', '„Dla Państwa Kowalskich”', '„Rodzina Kowalskich”'],
            ['Dziecko, zdrobnienie', '„Dla Zosi”, „Dla Antosia”, „Dla Kuby”', '„Zosia”, „Antoś”, „Kuba”'],
          ],
        },
      },
      {
        id: 'zanim-podpisza',
        heading: 'Zanim podpiszą Państwo kopertę',
        paragraphs: ['Pięć rzeczy, które łatwiej sprawdzić przed napisaniem pierwszej litery.'],
        list: [
          'Koperta jest jeszcze pusta, bo na włożonych banknotach i kartce trudno pisać równo',
          'Imię jest takie, jakiego używa obdarowany, i stoi w dopełniaczu po słowie „dla”',
          'Pisak przeszedł próbę na wewnętrznej stronie klapki',
          'Kartka w środku ma podpis i datę',
          'Na przodzie nie ma kwoty',
        ],
      },
    ],
    /* Minimum nad przyciskiem (decyzja nr 4 w pliku agenta): gość z jednym
       prezentem dowiaduje się o nim tutaj, a nie w koszyku. */
    cta: `Koperta Ecru jest jasna i matowa, więc podpiszą ją Państwo zwykłym długopisem. Koperty gładkie zamawia się od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, czyli z zapasem na kilka uroczystości.`,
    ctaConfigure: {
      label: 'Wybierz kopertę, na której da się pisać',
      format: 'DL',
      color: 'ecru',
    },
    pillar: { href: '/koperty-na-pieniadze', anchor: 'koperty na pieniądze' },
    faq: {
      heading: 'Najczęstsze pytania o podpis na kopercie',
      items: [
        {
          question: 'Co napisać na kopercie z pieniędzmi na komunię?',
          answer:
            'Na kopercie z pieniędzmi na komunię wystarczy imię dziecka i okazja: „Dla Zosi z okazji Pierwszej Komunii Świętej”. Życzenia i podpis, na przykład „Ciocia Ania i wujek Marek”, pisze się na kartce włożonej obok banknotów. Kwoty na kopercie lepiej nie podawać. To przyjęty zwyczaj, a nie obowiązkowy wzór.',
        },
        {
          question: 'Co napisać na kopercie z pieniędzmi na osiemnastkę?',
          answer:
            'Na kopercie z pieniędzmi na osiemnastkę można napisać „Dla Kuby na osiemnaste urodziny” albo samo „Dla Kuby”. Życzenia i podpis zostają na kartce w środku. Na czarnej i granatowej kopercie długopisu nie widać, więc przy ciemnym kolorze przód zostaje pusty, a wszystkie słowa trafiają na kartkę.',
        },
        {
          question: 'Czy na kopercie z prezentem pisze się, od kogo jest?',
          answer:
            'Nie trzeba. Podpis dającego najlepiej umieścić na kartce w środku, bo koperta często trafia do kosza zaraz po otwarciu. Jeżeli kartki nie ma, imię albo nazwisko można napisać na klapce z tyłu. Na przodzie zostaje wtedy tylko to, dla kogo jest prezent i z jakiej okazji.',
        },
        {
          question: 'Co napisać na kopercie dla księdza po kolędzie?',
          answer:
            'Na kopercie na kolędę wystarczy „Ofiara na kolędę” i nazwisko rodziny, na przykład „rodzina Nowaków”. Ofiara jest dobrowolna, a podpis nie jest obowiązkowy, więc można go pominąć. Część parafii prosi o wrzucenie ofiary na tacę zamiast koperty, dlatego warto sprawdzić ogłoszenia swojej parafii.',
        },
        {
          question: 'Jak podpisać kopertę od całej rodziny?',
          answer:
            'Od całej rodziny podpisuje się „Rodzina Nowaków” albo „Anna i Piotr Nowakowie z dziećmi”. Po słowie „od” potrzebny jest dopełniacz: „Od rodziny Nowaków”. Gdy obdarowane jest dziecko, czytelniejszy będzie podpis imionami, na przykład „Ciocia Ania, wujek Piotr, Ola i Staś”.',
        },
      ],
    },
  },
  {
    /* `tresci/rejestr.json`, id `wymiary-kopert` — wpis pod filarem
       `/koperty-dl`. Fraza główna: `wymiary kopert`.

       Pytanie wpisu: „jaka koperta ma jaki wymiar i co do niej wejdzie".
       Granice wobec sąsiadów:
       - wymiary i dopasowanie samej koperty DL ma filar `/koperty-dl`: tutaj
         DL to jeden wiersz tabeli i odnośnik. Pytanie „Czym różni się koperta
         DL od C6" należy do `DL_FAQ_ITEMS`;
       - metodę doboru od wkładki (pomiar, zapas, kształt) ma wpis
         `jaki-format-koperty-wybrac-do-wkladki`: tutaj tylko arkusze
         znormalizowane i jedno zdanie z odnośnikiem;
       - wymiary zaproszeń ma wpis `koperty-na-zaproszenia…`.

       DL, C6 i K4 są w sprzedaży (C6 od 28 grudnia 2026, K4 po nim) i mają
       odnośniki. C5, C4, B5 i B4 nie ma w katalogu: wpis mówi to wprost i nie
       prowadzi do nich żadnym przyciskiem (brief pkt 4.2).

       Źródła, odczyt 27.12.2026: ISO 269:1985 (tabela 2, pkt 4.3 i 6), status
       normy z katalogu ISO, formaty listów z poczta-polska.pl. */
    slug: 'wymiary-kopert',
    /* 51 znaków, 63 z dopiskiem marki. */
    title: 'Wymiary kopert: tabela formatów DL, C6, C5, C4 i B5',
    lead: 'Wymiary kopert DL, C6, C5, C4, B5 i B4 w milimetrach i centymetrach oraz to, jaka kartka wchodzi do każdej z nich płasko, na pół i na trzy.',
    category: 'Poradniki',
    date: '2026-12-27',
    /* 28 grudnia 2026: koperta C6 w sprzedaży */
    updated: '2026-12-28',
    readingMinutes: 6,
    /* Zdjęcie katalogowe koperty gładkiej: wpis jest o geometrii, więc kadr
       z nadrukiem odciągałby uwagę od formatu. */
    colorId: 'matcha',
    format: 'DL',
    ogImageSlug: 'blog-wymiary-kopert',
    ogImageAlt: 'Dwie koperty ozdobne DL Matcha bez nadruku, przednia klapką do widza, na jasnym tle',
    keywords: [
      'wymiary kopert',
      'rozmiary kopert',
      'koperta c6 wymiary',
      'koperta c5 wymiary',
      'koperta c4 wymiary',
      'koperta b5 wymiary',
      'formaty kopert',
      'wielkości kopert',
    ],
    intro: `Standardowe wymiary kopert w Polsce to DL ${DL_FORMAT.dimensions}, C6 ${FORMAT_MAP.C6.dimensions}, C5 ${insertMm(C5_ENVELOPE)}, C4 ${insertMm(C4_ENVELOPE)}, B5 ${insertMm(B5_ENVELOPE)} i B4 ${insertMm(B4_ENVELOPE)}. Kartka A4 wchodzi bez składania do koperty C4, złożona na pół do C5, a złożona na trzy do DL. Poniżej jest pełna tabela, dobór koperty do kartki A4, A5 i A6 oraz formaty listów na poczcie.`,
    sections: [
      {
        id: 'tabela',
        heading: 'Jakie są standardowe wymiary kopert: tabela w mm i cm',
        paragraphs: [
          'Standardowe wymiary kopert pochodzą z międzynarodowej normy ISO 269, która opisuje dziewięć formatów: od C6 na kartkę pocztową po C3 na arkusz A3. Tabela podaje wszystkie w milimetrach i centymetrach, razem z kartką, która do nich pasuje.',
          'ISO 269 została wycofana i nie ma następczyni, ale nazwy i wymiary zostały w użyciu. Norma dopuszczała odchylenie 1,5 mm w obie strony, więc koperta zmierzona linijką może się od tabeli minimalnie różnić. Wymiary kartek A4, A5 i A6 podaje osobna norma, ISO 216.',
          'Format DL opisujemy dokładniej na stronie [koperty DL](/koperty-dl): tam jest lista wkładek, które się w nim mieszczą, i największy dopuszczalny wymiar.',
        ],
        table: {
          caption: 'Wymiary kopert według normy ISO 269 w milimetrach i centymetrach z pasującą kartką',
          head: ['Koperta', 'Wymiary w mm', 'Wymiary w cm', 'Jaka kartka się mieści'],
          rows: ISO_ENVELOPES.map((envelope) => [
            envelope.name,
            insertMm(envelope),
            insertCm(envelope),
            envelope.holds,
          ]),
        },
      },
      {
        id: 'koperta-c6',
        heading: 'Koperta C6: wymiary i co się w niej mieści',
        paragraphs: [
          `Koperta C6 ma wymiary ${FORMAT_MAP.C6.dimensions}, czyli ${insertCm(FORMAT_MAP.C6)}. Mieści kartkę A6 bez składania, kartkę A5 złożoną na pół albo arkusz A4 złożony dwa razy na pół. To format na pocztówki, kartki z życzeniami i zaproszenia A6.`,
          'Arkusz A4 złożony na trzy do koperty C6 nie wejdzie, bo jest od niej dłuższy. Gdy kartka A6 ma w środku wstążkę albo dodatkową wkładkę, wygodniejsza bywa koperta B6: jest szersza i dłuższa o ponad centymetr.',
          `W Envelopes koperta C6 kosztuje ${formatPrice(DEFAULT_PRICING.base.C6)} brutto za sztukę i jest w ${colorsInFormat('C6').length} kolorach, od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze: [zobacz koperty C6](/?format=C6#konfigurator).`,
        ],
      },
      {
        id: 'koperta-k4',
        heading: 'Koperta K4: wymiary koperty kwadratowej i co się w niej mieści',
        paragraphs: [
          `Koperta K4 ma wymiary ${FORMAT_MAP.K4.dimensions}, czyli ${insertCm(FORMAT_MAP.K4)}. To koperta kwadratowa na zaproszenie albo kartkę ${insertMm(SQUARE_INVITE)}. Kartka A6 i zdjęcie 10 × 15 cm też do niej wejdą, ale zostawią wolne miejsce z boku.`,
          'Kopert kwadratowych nie ma w normie ISO 269, dlatego K4 nie znajdą Państwo w tabeli wyżej. To nazwa handlowa, więc przed zakupem w innym sklepie dobrze sprawdzić wymiar w milimetrach.',
          `W Envelopes koperta K4 kosztuje ${formatPrice(DEFAULT_PRICING.base.K4)} brutto za sztukę i jest w ${colorsInFormat('K4').length} kolorach, od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze: [zobacz koperty K4](/?format=K4#konfigurator).`,
        ],
      },
      {
        id: 'koperta-c5',
        heading: 'Koperta C5: wymiary i co się w niej mieści',
        paragraphs: [
          `Koperta C5 ma wymiary ${insertMm(C5_ENVELOPE)}, czyli ${insertCm(C5_ENVELOPE)}. Mieści kartkę A5 bez składania albo arkusz A4 złożony raz na pół. Sprawdza się, gdy pismo ma mieć tylko jedno zagięcie albo gdy w środku jest broszura A5.`,
          'Koperta C5 jest dwa razy większa od C6. Dwie koperty C6 położone obok siebie dłuższymi bokami zajmują tyle miejsca, co jedna C5.',
        ],
      },
      {
        id: 'koperta-c4-b5-b4',
        heading: 'Koperta C4, B5 i B4: wymiary dużych kopert',
        paragraphs: [
          `Koperta C4 ma wymiary ${insertMm(C4_ENVELOPE)} i mieści arkusz A4 bez żadnego składania. Wybiera się ją na dyplomy, umowy i dokumenty, które mają zostać płaskie.`,
          `Koperta B5 mierzy ${insertMm(B5_ENVELOPE)}, a B4 ${insertMm(B4_ENVELOPE)}. Każda jest nieco większa od koperty C o tym samym numerze. Ten zapas przydaje się przy katalogu, grubszym pliku kartek albo wtedy, gdy do środka trafia druga koperta, na przykład zwrotna C5 w kopercie B5.`,
        ],
      },
      {
        id: 'jaka-koperta-na-kartke',
        heading: 'Do jakiej koperty wejdzie kartka A5, A4 i A6',
        paragraphs: [
          'Kartka A5 bez składania wejdzie do koperty C5, a złożona na pół do koperty C6. Arkusz A4 płasko wymaga koperty C4, złożony na pół mieści się w C5, a złożony na trzy w DL. Kartka A6 pasuje do koperty C6. W każdym z tych przypadków zostaje zapas, dzięki któremu papier nie zagina się przy wkładaniu.',
          `Ostatnia kolumna tabeli podaje ten zapas na krótszym i na dłuższym boku. Przyjmujemy, że potrzeba co najmniej ${INSERT_CLEARANCE_MM} mm. Przy wkładce o nietypowym wymiarze, z ozdobą albo w kilku warstwach pomoże poradnik [jaki format koperty wybrać do wkładki](/blog/jaki-format-koperty-wybrac-do-wkladki).`,
          `Jeżeli pismo A4 można złożyć na trzy, wystarczy koperta DL. Zamówią ją Państwo od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze: [zobacz koperty DL w ${DL_COLORS.length} kolorach](/?format=DL#konfigurator).`,
        ],
        table: {
          caption: 'Jaka koperta na kartkę A4, A5, A6 i A3 w zależności od sposobu złożenia',
          head: ['Kartka', 'Wymiar po złożeniu', 'Koperta', 'Zapas na bokach'],
          rows: [
            sheetRow('A4 bez składania', A4_FLAT.width, A4_FLAT.height, 'C4'),
            sheetRow('A4 złożona na pół', A4_HALF.width, A4_HALF.height, 'C5'),
            sheetRow('A4 złożona na trzy', A4_THIRDS.width, A4_THIRDS.height, 'DL'),
            sheetRow('A4 złożona na cztery', A6_SHEET.width, A6_SHEET.height, 'C6'),
            sheetRow('A5 bez składania', A4_HALF.width, A4_HALF.height, 'C5'),
            sheetRow('A5 złożona na pół', A6_SHEET.width, A6_SHEET.height, 'C6'),
            sheetRow('A6 bez składania', A6_SHEET.width, A6_SHEET.height, 'C6'),
            sheetRow('A3 złożona na pół', A4_FLAT.width, A4_FLAT.height, 'C4'),
          ],
        },
      },
      {
        id: 'litery-w-nazwie',
        heading: 'Formaty kopert: co oznaczają litery A, B, C i skrót DL',
        paragraphs: [
          'Litera A oznacza kartkę, C kopertę na tę kartkę, a B format o stopień większy. Liczba rośnie, gdy format maleje: C6 jest mniejsza od C5, a C5 od C4. Dlatego do kartki A5 szuka się koperty C5, a do kartki A6 koperty C6.',
          'DL stoi poza tą serią. Norma rozwija skrót jako „Dimension Lengthwise”, czyli wymiar podłużny. Częściej spotyka się objaśnienie „DIN lang”.',
          `Norma podaje najpierw krótszy bok. W sklepach i programach graficznych kolejność bywa odwrotna, więc ${C5_ENVELOPE.height} × ${C5_ENVELOPE.width} mm to ta sama koperta C5. Z nazwy formatu nie wynika też, na którym boku jest klapka. Grafik powinien to sprawdzić, zanim ustawi projekt nadruku.`,
        ],
      },
      {
        id: 'format-listu',
        heading: 'Wielkości kopert a format listu na poczcie: S, M i L',
        paragraphs: [
          `Koperty ${postEnvelopes('S')} mieszczą się w formacie S Poczty Polskiej. Koperty ${postEnvelopes('M')} to format M, a ${postEnvelopes('L')} format L. Listy w formacie S i M mogą mieć najwyżej 20 mm grubości, więc gruby wkład przenosi do formatu L nawet małą kopertę.`,
          `Koperta C5 jest przypadkiem granicznym. Ma ${C5_ENVELOPE.width} mm szerokości przy limicie ${POST_S.width} mm, a poczta przyjmuje wymiary z tolerancją ${POST_TOLERANCE_MM} mm. Wypchana koperta może już tego warunku nie spełnić.`,
          'Limity pochodzą ze strony Poczty Polskiej o listach krajowych, odczytanej 27 grudnia 2026 roku. Cennik zmienia się 1 stycznia 2027, dlatego przed większą wysyłką dobrze sprawdzić aktualne stawki. Gdzie na kopercie wpisać adres i nakleić znaczek, pokazuje poradnik [jak zaadresować kopertę](/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor).',
        ],
        table: {
          caption: 'Formaty listów krajowych Poczty Polskiej i koperty, które się w nich mieszczą',
          head: ['Format listu', 'Największe wymiary', 'Koperty'],
          rows: [
            ['S', `${POST_S.height} × ${POST_S.width} mm, grubość 20 mm`, postEnvelopes('S')],
            ['M', `${POST_M.height} × ${POST_M.width} mm, grubość 20 mm`, postEnvelopes('M')],
            [
              'L',
              'Długość do 600 mm, suma długości, szerokości i grubości do 900 mm',
              postEnvelopes('L'),
            ],
          ],
        },
      },
      {
        id: 'rozmiary-w-envelopes',
        heading: 'Rozmiary kopert w sklepie Envelopes: co można dziś zamówić',
        paragraphs: [
          `Envelopes sprzedaje trzy rozmiary: DL w ${DL_COLORS.length} kolorach, C6 w ${colorsInFormat('C6').length} i kwadratowe K4 ${FORMAT_MAP.K4.dimensions} w ${colorsInFormat('K4').length}, gładkie albo z nadrukiem. Kopert C5, C4, B5 i B4 nie mamy w katalogu.`,
          'Na płaską kartkę A5 albo dyplom A4 potrzebują Państwo koperty z innego sklepu. DL będzie dobrym wyborem na pismo A4 składane na trzy, voucher i zaproszenie w podłużnym formacie, C6 na kartkę A6, zdjęcie i kartkę A5 złożoną na pół, a K4 na zaproszenie kwadratowe. Jeżeli zaproszenia nie są jeszcze wydrukowane, ich wymiar można dopasować do koperty: podpowiada to poradnik [koperty na zaproszenia](/blog/koperty-na-zaproszenia-jak-dobrac-koperte-dl).',
        ],
      },
    ],
    /* Minimum nad przyciskiem (decyzja nr 4 w pliku agenta). */
    cta: `Pismo A4 złożone na trzy, voucher albo podłużne zaproszenie wejdą do koperty DL, kartka A6 do koperty C6, a kartka kwadratowa do koperty K4. Koperty gładkie i z logo zamawia się od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze.`,
    ctaConfigure: { label: `Zobacz koperty DL w ${DL_COLORS.length} kolorach`, format: 'DL' },
    pillar: { href: '/koperty-dl', anchor: 'koperty DL' },
    faq: {
      heading: 'Najczęstsze pytania o wymiary kopert',
      items: [
        {
          question: 'Jakie wymiary ma koperta A4, a jakie A5?',
          answer: `Formaty A4 i A5 to kartki, więc koperty o takiej nazwie norma nie przewiduje. Pod nazwą „koperta A4” kryje się zwykle C4, ${insertMm(C4_ENVELOPE)}, albo większa B4, ${insertMm(B4_ENVELOPE)}. „Koperta A5” to najczęściej C5, ${insertMm(C5_ENVELOPE)}. Przed zakupem najlepiej sprawdzić wymiar w milimetrach, a nie samą nazwę.`,
        },
        {
          question: 'Czym różni się koperta C5 od C6?',
          answer: `Koperta C5 ma ${insertMm(C5_ENVELOPE)} i jest dwa razy większa od koperty C6, która ma ${FORMAT_MAP.C6.dimensions}. Do C5 wchodzi kartka A5 płasko albo arkusz A4 złożony raz na pół. Do C6 wchodzi kartka A6, a arkusz A4 trzeba złożyć dwa razy. Na poczcie obie mieszczą się w formacie S.`,
        },
        {
          question: 'Jaka koperta na zdjęcie 10 × 15 cm i 13 × 18 cm?',
          answer: `Na zdjęcie 10 × 15 cm pasuje koperta C6: zostaje 14 mm zapasu na krótszym i 12 mm na dłuższym boku. Zdjęcie 13 × 18 cm jest na nią za duże, podobnie jak na kopertę B6, i potrzebuje koperty C5. Odbitkę, która ma zostać płaska, dobrze usztywnić kartonikiem.`,
        },
        {
          question: 'W jakiej kopercie wysłać kopertę zwrotną?',
          answer: 'Koperta zwrotna musi być mniejsza od zewnętrznej. Do koperty C5 wejdzie bez składania zwrotna DL albo C6, do B5 zwrotna C5, a do B4 zwrotna C4. Dwie koperty DL nie wejdą jedna w drugą, więc przy wysyłce w DL kopertę zwrotną trzeba złożyć albo wybrać na nią mniejszy format.',
        },
      ],
    },
  },
];


export function getAllPosts(): BlogPost[] {
  return [...POSTS].sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPost(slug: string): BlogPost | undefined {
  return POSTS.find((post) => post.slug === slug);
}

export function getRelatedPosts(post: BlogPost, limit = 3): BlogPost[] {
  return getAllPosts()
    .filter((p) => p.slug !== post.slug)
    .sort((a, b) => {
      const aScore = a.category === post.category ? 1 : 0;
      const bScore = b.category === post.category ? 1 : 0;
      return bScore - aScore;
    })
    .slice(0, limit);
}
