import type { FormatId } from './catalog';

/**
 * Zdjęcia kopert z przykładowym logo (`public/images/koperty-z-logo/`).
 * Nazwa pliku i opis powstają z tej listy.
 *
 * Firmy na nadrukach są wymyślone. Podpis na stronie mówi „przykładowy nadruk”,
 * nigdy „realizacja” (brief SEO/GEO, pkt 4.1).
 */
export interface LogoShot {
  /** Nazwa pliku bez szerokości i rozszerzenia */
  file: string;
  format: FormatId;
  colorId: string;
  /** Co widać + format + kolor. Ten sam opis trafia do metadanych pliku. */
  alt: string;
  /** Logo także na zamknięciu, czyli na klapce z tyłu */
  flap?: boolean;
}

/** Hotel „Jodłowa Brama” */
export const HOTEL_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'ciemnozielona-koperta-dl-z-logo-hotelu',
    format: 'DL',
    colorId: 'ciemnozielony',
    alt: 'Ciemnozielona koperta DL z białym logo hotelu na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'biala-perlowa-koperta-dl-z-logo-hotelu',
    format: 'DL',
    colorId: 'biala-perlowa',
    alt: 'Koperta DL Biała Perłowa z kolorowym logo hotelu w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'jeansowa-koperta-dl-z-logo-hotelu',
    format: 'DL',
    colorId: 'blekit-lupkowy',
    alt: 'Jeansowa koperta DL z białym logo hotelu, tył z gładkim zamknięciem',
  },
  {
    file: 'ecru-koperta-c6-z-logo-hotelu',
    format: 'C6',
    colorId: 'ecru',
    alt: 'Koperta C6 Ecru z kolorowym logo hotelu na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'granatowa-koperta-c6-z-logo-hotelu',
    format: 'C6',
    colorId: 'granatowy',
    alt: 'Granatowa koperta C6 z kolorowym logo hotelu, tył z gładkim zamknięciem',
  },
  {
    file: 'zlota-koperta-k4-z-logo-hotelu',
    format: 'K4',
    colorId: 'zloty',
    alt: 'Kwadratowa złota koperta K4 z czarnym logo hotelu, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Kancelaria „Dębowa Pieczęć” */
export const KANCELARIA_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'granatowa-koperta-dl-z-logo-kancelarii',
    format: 'DL',
    colorId: 'granatowy',
    alt: 'Granatowa koperta DL z białym logo kancelarii prawnej na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'ecru-koperta-dl-z-logo-kancelarii',
    format: 'DL',
    colorId: 'ecru',
    alt: 'Koperta DL Ecru z kolorowym logo kancelarii prawnej w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'szara-koperta-dl-z-logo-kancelarii',
    format: 'DL',
    colorId: 'szara',
    alt: 'Szara koperta DL z białym logo kancelarii prawnej, tył z gładkim zamknięciem',
  },
  {
    file: 'biala-koperta-c6-z-logo-kancelarii',
    format: 'C6',
    colorId: 'bialy',
    alt: 'Biała koperta C6 z kolorowym logo kancelarii prawnej na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'czarna-koperta-c6-z-logo-kancelarii',
    format: 'C6',
    colorId: 'czarny',
    alt: 'Czarna koperta C6 z białym logo kancelarii prawnej, tył z gładkim zamknięciem',
  },
  {
    file: 'granatowa-perlowa-koperta-k4-z-logo-kancelarii',
    format: 'K4',
    colorId: 'granatowa-perlowa',
    alt: 'Kwadratowa koperta K4 Granatowa Perłowa z białym logo kancelarii prawnej, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Klinika „Błękitny Len” */
export const KLINIKA_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'blekitna-koperta-dl-z-logo-kliniki',
    format: 'DL',
    colorId: 'jasnoniebieska',
    alt: 'Błękitna koperta DL z ciemnym logo kliniki na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'biala-koperta-dl-z-logo-kliniki',
    format: 'DL',
    colorId: 'bialy',
    alt: 'Biała koperta DL z kolorowym logo kliniki w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'niebieska-koperta-dl-z-logo-kliniki',
    format: 'DL',
    colorId: 'niebieski',
    alt: 'Niebieska koperta DL z kolorowym logo kliniki, tył z gładkim zamknięciem',
  },
  {
    file: 'biala-perlowa-koperta-c6-z-logo-kliniki',
    format: 'C6',
    colorId: 'biala-perlowa',
    alt: 'Koperta C6 Biała Perłowa z kolorowym logo kliniki na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'blekitna-koperta-c6-z-logo-kliniki',
    format: 'C6',
    colorId: 'jasnoniebieska',
    alt: 'Błękitna koperta C6 z kolorowym logo kliniki, tył z gładkim zamknięciem',
  },
  {
    file: 'jeansowa-koperta-dl-z-logo-kliniki',
    format: 'DL',
    colorId: 'blekit-lupkowy',
    alt: 'Jeansowa koperta DL z białym logo kliniki, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Restauracja „Szałwia i Dym” */
export const RESTAURACJA_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'czarna-koperta-dl-z-logo-restauracji',
    format: 'DL',
    colorId: 'czarny',
    alt: 'Czarna koperta DL z białym logo restauracji na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'eko-koperta-dl-z-logo-restauracji',
    format: 'DL',
    colorId: 'eko',
    alt: 'Koperta DL Eko z kolorowym logo restauracji w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'czerwona-koperta-dl-z-logo-restauracji',
    format: 'DL',
    colorId: 'czerwony',
    alt: 'Czerwona koperta DL z białym logo restauracji, tył z gładkim zamknięciem',
  },
  {
    file: 'eko-koperta-c6-z-logo-restauracji',
    format: 'C6',
    colorId: 'eko',
    alt: 'Koperta C6 Eko z czarnym logo restauracji na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'ecru-koperta-c6-z-logo-restauracji',
    format: 'C6',
    colorId: 'ecru',
    alt: 'Koperta C6 Ecru z kolorowym logo restauracji, tył z gładkim zamknięciem',
  },
  {
    file: 'ciemnozielona-koperta-dl-z-logo-restauracji',
    format: 'DL',
    colorId: 'ciemnozielony',
    alt: 'Ciemnozielona koperta DL z białym logo restauracji, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Salon SPA „Cichy Nenufar” */
export const SPA_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'szarobrazowa-koperta-dl-z-logo-salonu-spa',
    format: 'DL',
    colorId: 'taupe',
    alt: 'Szarobrązowa koperta DL z białym logo salonu SPA na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'rozowa-koperta-dl-z-logo-salonu-spa',
    format: 'DL',
    colorId: 'rozowa',
    alt: 'Różowa koperta DL z ciemnobrązowym logo salonu SPA w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'matcha-koperta-dl-z-logo-salonu-spa',
    format: 'DL',
    colorId: 'matcha',
    alt: 'Koperta DL Matcha z białym logo salonu SPA, tył z gładkim zamknięciem',
  },
  {
    file: 'zlota-koperta-c6-z-logo-salonu-spa',
    format: 'C6',
    colorId: 'zloty',
    alt: 'Złota koperta C6 z czarnym logo salonu SPA na środku, tył z gładkim zamknięciem',
  },
  {
    file: 'rozowa-koperta-c6-z-logo-salonu-spa',
    format: 'C6',
    colorId: 'rozowa',
    alt: 'Różowa koperta C6 z kolorowym logo salonu SPA, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'biala-perlowa-koperta-dl-z-logo-salonu-spa',
    format: 'DL',
    colorId: 'biala-perlowa',
    alt: 'Koperta DL Biała Perłowa z kolorowym logo salonu SPA, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Biuro nieruchomości „Nowy Gzyms” */
export const NIERUCHOMOSCI_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'zolta-koperta-dl-z-logo-biura-nieruchomosci',
    format: 'DL',
    colorId: 'zolta',
    alt: 'Żółta koperta DL z czarnym logo biura nieruchomości na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'srebrna-perlowa-koperta-dl-z-logo-biura-nieruchomosci',
    format: 'DL',
    colorId: 'srebrna-perlowa',
    alt: 'Koperta DL Srebrna Perłowa z kolorowym logo biura nieruchomości w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'zlota-koperta-dl-z-logo-biura-nieruchomosci',
    format: 'DL',
    colorId: 'zloty',
    alt: 'Złota koperta DL z czarnym logo biura nieruchomości, tył z gładkim zamknięciem',
  },
  {
    file: 'szara-koperta-c6-z-logo-biura-nieruchomosci',
    format: 'C6',
    colorId: 'szara',
    alt: 'Szara koperta C6 z kolorowym logo biura nieruchomości na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'ciemnozielona-koperta-c6-z-logo-biura-nieruchomosci',
    format: 'C6',
    colorId: 'ciemnozielony',
    alt: 'Ciemnozielona koperta C6 z białym logo biura nieruchomości, tył z gładkim zamknięciem',
  },
  {
    file: 'ecru-koperta-k4-z-logo-biura-nieruchomosci',
    format: 'K4',
    colorId: 'ecru',
    alt: 'Kwadratowa koperta K4 Ecru z kolorowym logo biura nieruchomości, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Biuro rachunkowe „Bursztynowa Suma” */
export const RACHUNKOWE_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'granatowa-koperta-dl-z-logo-biura-rachunkowego',
    format: 'DL',
    colorId: 'granatowy',
    alt: 'Granatowa koperta DL z kolorowym logo biura rachunkowego na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'biala-koperta-dl-z-logo-biura-rachunkowego',
    format: 'DL',
    colorId: 'bialy',
    alt: 'Biała koperta DL z kolorowym logo biura rachunkowego w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'jeansowa-koperta-dl-z-logo-biura-rachunkowego',
    format: 'DL',
    colorId: 'blekit-lupkowy',
    alt: 'Jeansowa koperta DL z czarnym logo biura rachunkowego, tył z gładkim zamknięciem',
  },
  {
    file: 'ecru-koperta-c6-z-logo-biura-rachunkowego',
    format: 'C6',
    colorId: 'ecru',
    alt: 'Koperta C6 Ecru z kolorowym logo biura rachunkowego na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'niebieska-koperta-c6-z-logo-biura-rachunkowego',
    format: 'C6',
    colorId: 'niebieski',
    alt: 'Niebieska koperta C6 z białym logo biura rachunkowego, tył z gładkim zamknięciem',
  },
  {
    file: 'srebrna-perlowa-koperta-k4-z-logo-biura-rachunkowego',
    format: 'K4',
    colorId: 'srebrna-perlowa',
    alt: 'Kwadratowa koperta K4 Srebrna Perłowa z kolorowym logo biura rachunkowego, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Agencja eventowa „Siedem Iskier” */
export const EVENTY_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'czarna-koperta-dl-z-logo-agencji-eventowej',
    format: 'DL',
    colorId: 'czarny',
    alt: 'Czarna koperta DL z kolorowym logo agencji eventowej na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'zolta-koperta-dl-z-logo-agencji-eventowej',
    format: 'DL',
    colorId: 'zolta',
    alt: 'Żółta koperta DL z czarnym logo agencji eventowej w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'biala-koperta-dl-z-logo-agencji-eventowej',
    format: 'DL',
    colorId: 'bialy',
    alt: 'Biała koperta DL z kolorowym logo agencji eventowej, tył z gładkim zamknięciem',
  },
  {
    file: 'biala-perlowa-koperta-c6-z-logo-agencji-eventowej',
    format: 'C6',
    colorId: 'biala-perlowa',
    alt: 'Koperta C6 Biała Perłowa z kolorowym logo agencji eventowej na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'czerwona-koperta-c6-z-logo-agencji-eventowej',
    format: 'C6',
    colorId: 'czerwony',
    alt: 'Czerwona koperta C6 z białym logo agencji eventowej, tył z gładkim zamknięciem',
  },
  {
    file: 'granatowa-perlowa-koperta-k4-z-logo-agencji-eventowej',
    format: 'K4',
    colorId: 'granatowa-perlowa',
    alt: 'Kwadratowa koperta K4 Granatowa Perłowa z kolorowym logo agencji eventowej, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Salon fryzjerski „Rudy Warkocz” */
export const FRYZJER_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'ecru-koperta-dl-z-logo-salonu-fryzjerskiego',
    format: 'DL',
    colorId: 'ecru',
    alt: 'Koperta DL Ecru z kolorowym logo salonu fryzjerskiego na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'eko-koperta-dl-z-logo-salonu-fryzjerskiego',
    format: 'DL',
    colorId: 'eko',
    alt: 'Koperta DL Eko z czarnym logo salonu fryzjerskiego w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'matcha-koperta-dl-z-logo-salonu-fryzjerskiego',
    format: 'DL',
    colorId: 'matcha',
    alt: 'Koperta DL Matcha z kolorowym logo salonu fryzjerskiego, tył z gładkim zamknięciem',
  },
  {
    file: 'biala-koperta-c6-z-logo-salonu-fryzjerskiego',
    format: 'C6',
    colorId: 'bialy',
    alt: 'Biała koperta C6 z kolorowym logo salonu fryzjerskiego na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'szara-koperta-c6-z-logo-salonu-fryzjerskiego',
    format: 'C6',
    colorId: 'szara',
    alt: 'Szara koperta C6 z kolorowym logo salonu fryzjerskiego, tył z gładkim zamknięciem',
  },
  {
    file: 'ciemnozielona-koperta-dl-z-logo-salonu-fryzjerskiego',
    format: 'DL',
    colorId: 'ciemnozielony',
    alt: 'Ciemnozielona koperta DL z kolorowym logo salonu fryzjerskiego, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Cukiernia „Malinowa Beza” */
export const CUKIERNIA_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'rozowa-koperta-dl-z-logo-cukierni',
    format: 'DL',
    colorId: 'rozowa',
    alt: 'Różowa koperta DL z kolorowym logo cukierni na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'biala-perlowa-koperta-dl-z-logo-cukierni',
    format: 'DL',
    colorId: 'biala-perlowa',
    alt: 'Koperta DL Biała Perłowa z kolorowym logo cukierni w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'blekitna-koperta-dl-z-logo-cukierni',
    format: 'DL',
    colorId: 'jasnoniebieska',
    alt: 'Błękitna koperta DL z kolorowym logo cukierni, tył z gładkim zamknięciem',
  },
  {
    file: 'ecru-koperta-c6-z-logo-cukierni',
    format: 'C6',
    colorId: 'ecru',
    alt: 'Koperta C6 Ecru z kolorowym logo cukierni na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'czerwona-koperta-c6-z-logo-cukierni',
    format: 'C6',
    colorId: 'czerwony',
    alt: 'Czerwona koperta C6 z białym logo cukierni, tył z gładkim zamknięciem',
  },
  {
    file: 'biala-koperta-k4-z-logo-cukierni',
    format: 'K4',
    colorId: 'bialy',
    alt: 'Kwadratowa biała koperta K4 z kolorowym logo cukierni, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/** Fotografia „Leśna Przesłona” */
export const FOTOGRAF_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'ciemnozielona-koperta-dl-z-logo-fotografa',
    format: 'DL',
    colorId: 'ciemnozielony',
    alt: 'Ciemnozielona koperta DL z kolorowym logo fotografa na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'ecru-koperta-dl-z-logo-fotografa',
    format: 'DL',
    colorId: 'ecru',
    alt: 'Koperta DL Ecru z kolorowym logo fotografa, tył z gładkim zamknięciem',
  },
  {
    file: 'zielona-koperta-dl-z-logo-fotografa',
    format: 'DL',
    colorId: 'jasnozielony',
    alt: 'Zielona koperta DL z białym logo fotografa w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'eko-koperta-c6-z-logo-fotografa',
    format: 'C6',
    colorId: 'eko',
    alt: 'Koperta C6 Eko z kolorowym logo fotografa na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'biala-koperta-c6-z-logo-fotografa',
    format: 'C6',
    colorId: 'bialy',
    alt: 'Biała koperta C6 z kolorowym logo fotografa, tył z gładkim zamknięciem',
  },
  {
    file: 'czarna-koperta-k4-z-logo-fotografa',
    format: 'K4',
    colorId: 'czarny',
    alt: 'Kwadratowa czarna koperta K4 z kolorowym logo fotografa, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/**
 * Czarne koperty ze złotym logo różnych firm. To druk złotym kolorem z farb CMYK,
 * więc w opisach nie ma „złocenia” ani „folii”.
 */
export const GOLD_ON_BLACK_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'czarna-koperta-dl-ze-zlotym-logo-hotelu',
    format: 'DL',
    colorId: 'czarny',
    alt: 'Czarna koperta DL ze złotym logo hotelu na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'czarna-koperta-dl-ze-zlotym-logo-kancelarii',
    format: 'DL',
    colorId: 'czarny',
    alt: 'Czarna koperta DL ze złotym logo kancelarii prawnej w lewym górnym rogu, tył z gładkim zamknięciem',
  },
  {
    file: 'czarna-koperta-dl-ze-zlotym-logo-agencji-eventowej',
    format: 'DL',
    colorId: 'czarny',
    alt: 'Czarna koperta DL ze złotym logo agencji eventowej, tył z gładkim zamknięciem',
  },
  {
    file: 'czarna-koperta-c6-ze-zlotym-logo-salonu-fryzjerskiego',
    format: 'C6',
    colorId: 'czarny',
    alt: 'Czarna koperta C6 ze złotym logo salonu fryzjerskiego na środku, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'czarna-koperta-c6-ze-zlotym-logo-biura-nieruchomosci',
    format: 'C6',
    colorId: 'czarny',
    alt: 'Czarna koperta C6 ze złotym logo biura nieruchomości, tył z gładkim zamknięciem',
  },
  {
    file: 'czarna-koperta-k4-ze-zlotym-logo-salonu-spa',
    format: 'K4',
    colorId: 'czarny',
    alt: 'Kwadratowa czarna koperta K4 ze złotym logo salonu SPA, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

/**
 * Kwadratowe K4 z logo kliniki, salonu SPA i fryzjera. Tylko na strony kolorów:
 * koperta na voucher to DL albo C6 na kartę A6, nigdy K4 (właściciel, 2.01.2027).
 */
export const SQUARE_LOGO_SHOTS: LogoShot[] = [
  {
    file: 'biala-koperta-k4-z-logo-kliniki',
    format: 'K4',
    colorId: 'bialy',
    alt: 'Kwadratowa biała koperta K4 z kolorowym logo kliniki, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'biala-perlowa-koperta-k4-z-logo-salonu-spa',
    format: 'K4',
    colorId: 'biala-perlowa',
    alt: 'Kwadratowa koperta K4 Biała Perłowa z kolorowym logo salonu SPA, tył ze znakiem na zamknięciu',
    flap: true,
  },
  {
    file: 'ciemnozielona-koperta-k4-z-logo-salonu-fryzjerskiego',
    format: 'K4',
    colorId: 'ciemnozielony',
    alt: 'Kwadratowa ciemnozielona koperta K4 z kolorowym logo salonu fryzjerskiego, tył ze znakiem na zamknięciu',
    flap: true,
  },
];

export const LOGO_SHOTS: LogoShot[] = [
  ...HOTEL_LOGO_SHOTS,
  ...KANCELARIA_LOGO_SHOTS,
  ...KLINIKA_LOGO_SHOTS,
  ...RESTAURACJA_LOGO_SHOTS,
  ...SPA_LOGO_SHOTS,
  ...NIERUCHOMOSCI_LOGO_SHOTS,
  ...RACHUNKOWE_LOGO_SHOTS,
  ...EVENTY_LOGO_SHOTS,
  ...FRYZJER_LOGO_SHOTS,
  ...CUKIERNIA_LOGO_SHOTS,
  ...FOTOGRAF_LOGO_SHOTS,
  ...GOLD_ON_BLACK_LOGO_SHOTS,
  ...SQUARE_LOGO_SHOTS,
];

/* ── Adresy plików ──────────────────────────────────────── */

const DIR = '/images/koperty-z-logo';

/** Zdjęcia mają proporcję 3:2 */
export const LOGO_SHOT_SIZE = { width: 1600, height: 1067 };

/**
 * Wariant 1600 px: ten sam adres stoi w `src`, w mapie witryny i w danych
 * strukturalnych, żeby Google widziało jeden plik, a nie trzy. Telefon i tak
 * pobiera mniejszy z `srcSet`.
 */
export function logoShotSrc(shot: LogoShot): string {
  return `${DIR}/${shot.file}-1600.webp`;
}

export function logoShotSrcSet(shot: LogoShot): string {
  return [512, 1024, 1600].map((width) => `${DIR}/${shot.file}-${width}.webp ${width}w`).join(', ');
}

/** Zdjęcie po nazwie pliku. Literówka przerywa build zamiast zostawić puste miejsce. */
export function logoShotByFile(file: string): LogoShot {
  const shot = LOGO_SHOTS.find((item) => item.file === file);
  if (!shot) throw new Error(`Brak zdjęcia „${file}” w LOGO_SHOTS`);
  return shot;
}

const byFiles = (files: string[]) => files.map(logoShotByFile);

/* ── Które zdjęcia pokazuje która strona ────────────────── */

/** Trzy grupy na `/koperty-z-nadrukiem`: papier decyduje o tym, jak wychodzą kolory logo. */
export const PRINT_PILLAR_LOGO_SHOTS = {
  light: byFiles([
    'biala-perlowa-koperta-dl-z-logo-cukierni',
    'ecru-koperta-dl-z-logo-fotografa',
    'ecru-koperta-c6-z-logo-cukierni',
    'biala-koperta-c6-z-logo-fotografa',
    'biala-koperta-k4-z-logo-cukierni',
    'biala-koperta-dl-z-logo-agencji-eventowej',
  ]),
  coloured: byFiles([
    'rozowa-koperta-dl-z-logo-cukierni',
    'blekitna-koperta-dl-z-logo-cukierni',
    'ciemnozielona-koperta-dl-z-logo-fotografa',
    'zielona-koperta-dl-z-logo-fotografa',
    'eko-koperta-c6-z-logo-fotografa',
    'czerwona-koperta-c6-z-logo-cukierni',
  ]),
  black: byFiles([
    'czarna-koperta-dl-ze-zlotym-logo-hotelu',
    'czarna-koperta-c6-ze-zlotym-logo-salonu-fryzjerskiego',
    'czarna-koperta-k4-z-logo-fotografa',
  ]),
};

/**
 * Zdjęcia według strony. Z tej listy korzysta i strona, i mapa witryny,
 * więc do wyszukiwarki trafia dokładnie to, co jest w HTML-u.
 */
export const LOGO_SHOTS_BY_PAGE: Record<string, LogoShot[]> = {
  '/koperty-dla-hoteli': HOTEL_LOGO_SHOTS,
  '/koperty-dla-kancelarii': KANCELARIA_LOGO_SHOTS,
  '/koperty-dla-klinik': KLINIKA_LOGO_SHOTS,
  '/koperty-dla-restauracji': RESTAURACJA_LOGO_SHOTS,
  '/koperty-dla-salonow-spa': SPA_LOGO_SHOTS,
  '/koperty-dla-nieruchomosci': NIERUCHOMOSCI_LOGO_SHOTS,
  '/koperty-dla-biur-rachunkowych': RACHUNKOWE_LOGO_SHOTS,
  '/koperty-dla-agencji-eventowych': EVENTY_LOGO_SHOTS,
  '/koperty-dla-salonow-fryzjerskich': FRYZJER_LOGO_SHOTS,
  '/koperty-z-nadrukiem': [
    ...PRINT_PILLAR_LOGO_SHOTS.light,
    ...PRINT_PILLAR_LOGO_SHOTS.coloured,
    ...PRINT_PILLAR_LOGO_SHOTS.black,
  ],
  /* Papiery z połyskiem i czerń ze złotym logo */
  '/koperty-premium': byFiles([
    'czarna-koperta-dl-ze-zlotym-logo-kancelarii',
    'czarna-koperta-c6-ze-zlotym-logo-biura-nieruchomosci',
    'czarna-koperta-k4-ze-zlotym-logo-salonu-spa',
    'zlota-koperta-dl-z-logo-biura-nieruchomosci',
    'srebrna-perlowa-koperta-k4-z-logo-biura-rachunkowego',
    'granatowa-perlowa-koperta-k4-z-logo-kancelarii',
  ]),
  /* Wszystkie z logo także na zamknięciu, bo o nim mówi akapit obok.
     Tylko DL i C6 (na kartę A6): voucherów nie pakuje się w K4 */
  '/koperty-na-vouchery': byFiles([
    'ecru-koperta-dl-z-logo-salonu-fryzjerskiego',
    'czarna-koperta-dl-z-logo-restauracji',
    'rozowa-koperta-dl-z-logo-cukierni',
    'ciemnozielona-koperta-dl-z-logo-hotelu',
    'szarobrazowa-koperta-dl-z-logo-salonu-spa',
    'biala-perlowa-koperta-c6-z-logo-kliniki',
  ]),
  '/koperty-dl': byFiles([
    'biala-perlowa-koperta-dl-z-logo-hotelu',
    'niebieska-koperta-dl-z-logo-kliniki',
    'zlota-koperta-dl-z-logo-biura-nieruchomosci',
  ]),
};

/** Wybór dla kolorów, które mają więcej niż trzy zdjęcia: pełne rzędy i różne formaty. */
const COLOR_SELECTION: Record<string, string[]> = {
  czarny: [
    ...GOLD_ON_BLACK_LOGO_SHOTS.map((shot) => shot.file),
    'czarna-koperta-dl-z-logo-restauracji',
    'czarna-koperta-dl-z-logo-agencji-eventowej',
    'czarna-koperta-k4-z-logo-fotografa',
  ],
  bialy: [
    'biala-koperta-dl-z-logo-kliniki',
    'biala-koperta-c6-z-logo-kancelarii',
    'biala-koperta-k4-z-logo-cukierni',
    'biala-koperta-dl-z-logo-agencji-eventowej',
    'biala-koperta-c6-z-logo-salonu-fryzjerskiego',
    'biala-koperta-k4-z-logo-kliniki',
  ],
  ecru: [
    'ecru-koperta-dl-z-logo-kancelarii',
    'ecru-koperta-c6-z-logo-hotelu',
    'ecru-koperta-k4-z-logo-biura-nieruchomosci',
    'ecru-koperta-dl-z-logo-salonu-fryzjerskiego',
    'ecru-koperta-c6-z-logo-cukierni',
    'ecru-koperta-c6-z-logo-restauracji',
  ],
  'biala-perlowa': [
    'biala-perlowa-koperta-dl-z-logo-hotelu',
    'biala-perlowa-koperta-c6-z-logo-kliniki',
    'biala-perlowa-koperta-k4-z-logo-salonu-spa',
  ],
  ciemnozielony: [
    'ciemnozielona-koperta-dl-z-logo-hotelu',
    'ciemnozielona-koperta-c6-z-logo-biura-nieruchomosci',
    'ciemnozielona-koperta-k4-z-logo-salonu-fryzjerskiego',
  ],
  eko: [
    'eko-koperta-dl-z-logo-salonu-fryzjerskiego',
    'eko-koperta-c6-z-logo-restauracji',
    'eko-koperta-c6-z-logo-fotografa',
  ],
};

/** Zdjęcia na stronę koloru `/koperty/<kolor>` */
export function logoShotsForColor(colorId: string): LogoShot[] {
  const selection = COLOR_SELECTION[colorId];
  return selection
    ? byFiles(selection)
    : LOGO_SHOTS.filter((shot) => shot.colorId === colorId);
}
