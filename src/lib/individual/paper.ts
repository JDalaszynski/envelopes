import { needsWhiteUnderprint } from '../catalog';

/**
 * Barwy papieru odczytane z zatwierdzonych zdjęć produktowych, a nie z `hex`
 * w katalogu: tamte są przybliżeniem do kafelków i w podglądzie 3D dawałyby
 * inny odcień niż na zdjęciach tej samej koperty.
 */
const PAPER: Record<string, string> = {
  czarny: '#262624',
  szara: '#969490',
  granatowy: '#18293a',
  'granatowa-perlowa': '#415669',
  niebieski: '#18547b',
  'blekit-lupkowy': '#95a6ba',
  jasnoniebieska: '#a1d0d4',
  ciemnozielony: '#2f6344',
  matcha: '#8ca48a',
  jasnozielony: '#a0bb4f',
  czerwony: '#bc3f3a',
  rozowa: '#e4a6a7',
  taupe: '#a59a89',
  eko: '#b18f69',
  zolta: '#f2e944',
  zloty: '#cbaa5b',
  'srebrna-perlowa': '#b8bab3',
  'biala-perlowa': '#e9e8e4',
  ecru: '#f3f0e1',
  bialy: '#fafaf8',
};

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function paperHex(colorId: string): string {
  return PAPER[colorId] ?? '#f3f0e1';
}

/** Krycie białej farby: przez warstwę lekko przebija kolor papieru. */
const WHITE_COVERAGE = 0.87;
/** Siła barwy na białym poddruku. Resztę odbiera prześwitująca biel. */
const INK_STRENGTH = 0.72;

/** Barwa po wydruku na danym papierze. */
export function printedColor(ink: Rgb, paper: Rgb, underprint: boolean): Rgb {
  return ink.map((channel, i) => {
    if (!underprint) return (paper[i] * channel) / 255;
    const white = paper[i] * (1 - WHITE_COVERAGE) + 255 * WHITE_COVERAGE;
    return white * (1 - (1 - channel / 255) * INK_STRENGTH);
  }) as Rgb;
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Kontrast nadruku z papierem, poniżej którego tekst ginie z odległości ręki. */
const MIN_CONTRAST = 2;

/** Czy barwa po wydruku będzie słabo widoczna, np. biała na białej kopercie. */
export function blendsIntoPaper(hex: string, colorId: string): boolean {
  const paper = hexToRgb(paperHex(colorId));
  const printed = printedColor(hexToRgb(hex), paper, needsWhiteUnderprint(colorId));
  const [low, high] = [luminance(paper), luminance(printed)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05) < MIN_CONTRAST;
}
