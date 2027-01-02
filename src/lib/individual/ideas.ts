import type { DesignPreset } from './preset';

/**
 * Karty z pomysłami na `/koperta-indywidualna`. Zdjęcie pokazuje przód koperty
 * i tył z zamknięciem, żeby także w Grafice Google było widać, że to koperta.
 * Nadruk pochodzi z tego samego układu, który otwiera przycisk, więc zmiana
 * w `starters.ts` wymaga nowego renderu (`scripts/koperty-projekty/`).
 */
export interface DesignIdea {
  file: string;
  alt: string;
  name: string;
  text: string;
  link?: { href: string; label: string };
  action: string;
  /** Bez ustawienia przycisk tylko przewija do konfiguratora */
  preset?: DesignPreset;
}

const DIR = '/images/projekty';

/** Google indeksuje plik z `src`, więc stoi tam największy. Przeglądarka wybiera z `srcSet`. */
export const IDEA_SIZE = { width: 1600, height: 1067 };
export const ideaSrc = (file: string) => `${DIR}/${file}-${IDEA_SIZE.width}.webp`;
export const ideaSrcSet = (file: string) =>
  [512, 1024, IDEA_SIZE.width].map((width) => `${DIR}/${file}-${width}.webp ${width}w`).join(', ');

export const DESIGN_IDEAS: DesignIdea[] = [
  {
    file: 'czarna-koperta-dl-na-18-urodziny-z-imieniem',
    alt: 'Czarna koperta DL na 18 urodziny z liczbą 18 i napisem „Sto lat, Kuba”, przód i tył z zamknięciem',
    name: 'Koperta na 18 urodziny z imieniem',
    text: 'Duża liczba i krótkie życzenia na czarnym papierze. Imię wpisuje się własne, a banknoty leżą w kopercie DL płasko.',
    action: 'Otwórz układ na osiemnastkę',
    preset: { format: 'DL', color: 'czarny', layout: 'osiemnastka' },
  },
  {
    file: 'blekitna-koperta-dl-urodzinowa-sto-lat',
    alt: 'Błękitna koperta urodzinowa DL z napisem „Sto lat!” i podpisem „dla Kasi”, przód i tył z zamknięciem',
    name: 'Koperta urodzinowa z życzeniami',
    text: 'Zamiast „Sto lat!” można wpisać rodzinny żart, wiek jubilatki albo wiersz z życzeniami. Tekst mieści się w kilku liniach.',
    action: 'Otwórz układ urodzinowy',
    preset: { format: 'DL', color: 'jasnoniebieska', layout: 'urodziny' },
  },
  {
    file: 'ciemnozielona-koperta-dl-na-slub-z-imionami',
    alt: 'Koperta na ślub DL w kolorze Butelkowa Zieleń z imionami „Anna i Piotr” i datą, za nią tył z uchylonym zamknięciem',
    name: 'Koperta na ślub z imionami',
    text: 'Imiona i data stoją na przodzie, a podpis gości może trafić na zamknięcie. Para młoda od razu wie, od kogo jest prezent.',
    action: 'Otwórz układ ślubny',
    preset: { format: 'DL', color: 'ciemnozielony', layout: 'slub' },
  },
  {
    file: 'biala-perlowa-koperta-c6-na-komunie-z-imieniem',
    alt: 'Koperta na komunię C6 Biała Perłowa z imieniem „Zosia” i datą uroczystości, przód i tył z zamknięciem',
    name: 'Koperta na komunię i chrzest',
    text: 'Imię dziecka, nazwa uroczystości i data na papierze perłowym. Do formatu C6 wchodzi kartka A6 z życzeniami, bez składania.',
    action: 'Otwórz układ na komunię',
    preset: { format: 'C6', color: 'biala-perlowa', layout: 'komunia' },
  },
  {
    file: 'biala-koperta-c6-z-rysunkiem-dziecka',
    alt: 'Biała koperta C6 z kolorowym rysunkiem dziecka i napisem „Dla Babci Hani”, przód i tył z zamknięciem',
    name: 'Koperta ze zdjęciem albo rysunkiem dziecka',
    text: 'Rysunek wystarczy sfotografować z góry, w dziennym świetle. Na białej kopercie kolory wychodzą najbliżej oryginału.',
    action: 'Dodaj własne zdjęcie',
  },
  {
    file: 'koperta-eko-dl-dla-nauczyciela-z-podziekowaniem',
    alt: 'Koperta Eko DL dla nauczyciela z napisem „Dziękujemy” i podpisem „klasa 3b”, za nią tył z uchylonym zamknięciem',
    name: 'Koperta dla nauczyciela od klasy',
    text: 'Podziękowanie z nazwą klasy na koniec roku szkolnego. Kartka z podpisami uczniów wchodzi do środka.',
    action: 'Otwórz układ z podziękowaniem',
    preset: { format: 'DL', color: 'eko', layout: 'dziekuje' },
  },
  {
    file: 'granatowa-koperta-dl-na-voucher-z-imieniem',
    alt: 'Granatowa koperta DL na voucher z imieniem obdarowanej osoby, przód i tył z zamknięciem',
    name: 'Koperta na jeden voucher',
    text: 'Bon dla konkretnej osoby, z jej imieniem na przodzie. Większą partię z logo salonu opisuje strona',
    link: { href: '/koperty-na-vouchery', label: 'koperty na vouchery' },
    action: 'Otwórz układ na voucher',
    preset: { format: 'DL', color: 'granatowy', layout: 'voucher' },
  },
  {
    file: 'ecru-koperta-k4-na-zaproszenie-z-nazwiskiem',
    alt: 'Kwadratowa koperta K4 Ecru na zaproszenie z nazwiskiem gości „Maria i Jan Kowalscy”, przód i tył z zamknięciem',
    name: 'Koperta z imieniem i nazwiskiem gościa',
    text: 'Kwadratowa K4 na zaproszenie dla jednej osoby albo pary. Całą listę gości drukuje usługa',
    link: { href: '/koperty-personalizowane', label: 'personalizacji kopert' },
    action: 'Otwórz układ z nazwiskiem',
    preset: { format: 'K4', color: 'ecru', layout: 'gosc' },
  },
];

/** Koperta z nadrukiem po obu stronach */
export const FLAP_EXAMPLE = {
  name: 'Koperta z dedykacją na przodzie i na zamknięciu',
  file: 'ciemnozielona-koperta-dl-z-dedykacja-na-zamknieciu',
  alt: 'Koperta DL w kolorze Butelkowa Zieleń z imionami na przodzie oraz inicjałami „A & P” i datą na zamknięciu',
};

/** Zdjęcie, które reprezentuje stronę w wynikach: wyraźny kolor i cała klapka */
export const MAIN_IDEA = DESIGN_IDEAS[1];
