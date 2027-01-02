import {
  Allura,
  Bebas_Neue,
  Caveat,
  Cinzel,
  Cormorant_Garamond,
  Dancing_Script,
  EB_Garamond,
  Great_Vibes,
  Lato,
  Montserrat,
  Pacifico,
  Playfair_Display,
} from 'next/font/google';

/**
 * Czcionki edytora. Wszystkie mają polskie znaki. `preload: false`, bo
 * przeglądarka ma pobrać tylko te, których klient użyje.
 */
const playfair = Playfair_Display({ subsets: ['latin-ext'], weight: ['400', '700'], style: ['normal', 'italic'], preload: false, display: 'swap' });
const garamond = EB_Garamond({ subsets: ['latin-ext'], weight: ['400', '700'], style: ['normal', 'italic'], preload: false, display: 'swap' });
const cormorant = Cormorant_Garamond({ subsets: ['latin-ext'], weight: ['400', '700'], style: ['normal', 'italic'], preload: false, display: 'swap' });
const cinzel = Cinzel({ subsets: ['latin-ext'], weight: ['400', '700'], preload: false, display: 'swap' });
const montserrat = Montserrat({ subsets: ['latin-ext'], weight: ['400', '700'], style: ['normal', 'italic'], preload: false, display: 'swap' });
const lato = Lato({ subsets: ['latin-ext'], weight: ['400', '700'], style: ['normal', 'italic'], preload: false, display: 'swap' });
const bebas = Bebas_Neue({ subsets: ['latin-ext'], weight: ['400'], preload: false, display: 'swap' });
const greatVibes = Great_Vibes({ subsets: ['latin-ext'], weight: ['400'], preload: false, display: 'swap' });
const allura = Allura({ subsets: ['latin-ext'], weight: ['400'], preload: false, display: 'swap' });
const dancing = Dancing_Script({ subsets: ['latin-ext'], weight: ['400', '700'], preload: false, display: 'swap' });
const caveat = Caveat({ subsets: ['latin-ext'], weight: ['400', '700'], preload: false, display: 'swap' });
const pacifico = Pacifico({ subsets: ['latin-ext'], weight: ['400'], preload: false, display: 'swap' });

export interface DesignFont {
  id: string;
  label: string;
  group: 'Ozdobne' | 'Klasyczne' | 'Nowoczesne';
  family: string;
  bold: boolean;
  italic: boolean;
}

export const DESIGN_FONTS: DesignFont[] = [
  { id: 'great-vibes', label: 'Great Vibes', group: 'Ozdobne', family: greatVibes.style.fontFamily, bold: false, italic: false },
  { id: 'allura', label: 'Allura', group: 'Ozdobne', family: allura.style.fontFamily, bold: false, italic: false },
  { id: 'dancing', label: 'Dancing Script', group: 'Ozdobne', family: dancing.style.fontFamily, bold: true, italic: false },
  { id: 'caveat', label: 'Caveat', group: 'Ozdobne', family: caveat.style.fontFamily, bold: true, italic: false },
  { id: 'pacifico', label: 'Pacifico', group: 'Ozdobne', family: pacifico.style.fontFamily, bold: false, italic: false },
  { id: 'playfair', label: 'Playfair Display', group: 'Klasyczne', family: playfair.style.fontFamily, bold: true, italic: true },
  { id: 'garamond', label: 'EB Garamond', group: 'Klasyczne', family: garamond.style.fontFamily, bold: true, italic: true },
  { id: 'cormorant', label: 'Cormorant', group: 'Klasyczne', family: cormorant.style.fontFamily, bold: true, italic: true },
  { id: 'cinzel', label: 'Cinzel', group: 'Klasyczne', family: cinzel.style.fontFamily, bold: true, italic: false },
  { id: 'montserrat', label: 'Montserrat', group: 'Nowoczesne', family: montserrat.style.fontFamily, bold: true, italic: true },
  { id: 'lato', label: 'Lato', group: 'Nowoczesne', family: lato.style.fontFamily, bold: true, italic: true },
  { id: 'bebas', label: 'Bebas Neue', group: 'Nowoczesne', family: bebas.style.fontFamily, bold: false, italic: false },
];

export function designFont(id: string): DesignFont {
  return DESIGN_FONTS.find((font) => font.id === id) ?? DESIGN_FONTS[0];
}
