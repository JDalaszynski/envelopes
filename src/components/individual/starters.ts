import { COLOR_MAP, isColorOrderable, type FormatId } from '@/lib/catalog';
import { envelopeSize, printArea } from '@/lib/individual/geometry';
import type { DesignPreset, LayoutId } from '@/lib/individual/preset';
import type { DesignSide, DesignText } from '@/lib/types';

import { docFrom, newId, type EditorDoc } from './use-editor';

/** Domyślny kolor tekstu na jasnym papierze: czysta czerń, drukowana jedną farbą. */
export const DARK_INK = '#000000';

/** Nowy tekst na środku pola nadruku. */
export function newText(format: FormatId, side: DesignSide, patch: Partial<DesignText> = {}): DesignText {
  const area = printArea(format, side);
  return {
    kind: 'text',
    id: newId(),
    x: area.x + area.width / 2,
    y: side === 'front' ? area.y + area.height / 2 : area.y + 19,
    rotation: 0,
    text: 'Państwa tekst',
    font: 'playfair',
    size: side === 'front' ? 28 : 14,
    bold: false,
    italic: false,
    color: DARK_INK,
    align: 'center',
    ...patch,
  };
}

export interface Starter {
  id: LayoutId;
  build: (format: FormatId) => DesignText[];
}

/** Położenie jako ułamek koperty i stopień pisma liczony dla DL. */
function place(
  format: FormatId,
  fx: number,
  fy: number,
  size: number,
  patch: Partial<DesignText>
): DesignText {
  const { width, height } = envelopeSize(format);
  return newText(format, 'front', {
    ...patch,
    x: width * fx,
    y: height * fy,
    size: Math.max(8, Math.round(size * Math.min(1, width / 220))),
  });
}

/** Gotowe układy na pustą kopertę. Treść jest przykładowa i w całości do zmiany. */
export const STARTERS: Starter[] = [
  {
    id: 'slub',
    build: (format) => [
      place(format, 0.5, 0.42, 84, { text: 'Anna i Piotr', font: 'great-vibes', color: '#8a6a2f' }),
      place(format, 0.5, 0.74, 20, { text: '12 czerwca 2027', font: 'cormorant', color: '#575e6e' }),
    ],
  },
  {
    id: 'urodziny',
    build: (format) => [
      place(format, 0.5, 0.42, 84, { text: 'Sto lat!', font: 'pacifico', color: '#b3344d' }),
      place(format, 0.5, 0.76, 32, { text: 'dla Kasi', font: 'caveat', bold: true, color: DARK_INK }),
    ],
  },
  {
    id: 'osiemnastka',
    build: (format) => [
      place(format, 0.5, 0.4, 150, { text: '18', font: 'bebas', color: '#8a6a2f' }),
      place(format, 0.5, 0.8, 26, { text: 'Sto lat, Kuba', font: 'montserrat', color: DARK_INK }),
    ],
  },
  {
    id: 'komunia',
    build: (format) => [
      place(format, 0.5, 0.38, 96, { text: 'Zosia', font: 'allura', color: '#8a6a2f' }),
      place(format, 0.5, 0.68, 24, { text: 'Pierwsza Komunia Święta', font: 'cormorant', color: DARK_INK }),
      place(format, 0.5, 0.79, 18, { text: '9 maja 2027', font: 'cormorant', color: '#575e6e' }),
    ],
  },
  {
    id: 'dziekuje',
    build: (format) => [
      place(format, 0.5, 0.42, 80, { text: 'Dziękujemy', font: 'dancing', bold: true, color: DARK_INK }),
      place(format, 0.5, 0.73, 20, { text: 'klasa 3b', font: 'lato', color: DARK_INK }),
    ],
  },
  {
    id: 'voucher',
    build: (format) => [
      place(format, 0.5, 0.42, 62, { text: 'VOUCHER', font: 'cinzel', color: DARK_INK }),
      place(format, 0.5, 0.7, 30, { text: 'dla Magdy', font: 'cormorant', italic: true, color: DARK_INK }),
    ],
  },
  {
    id: 'gosc',
    build: (format) => [
      place(format, 0.5, 0.34, 21, { text: 'Szanowni Państwo', font: 'cormorant', italic: true, color: '#575e6e' }),
      place(format, 0.5, 0.54, 42, { text: 'Maria i Jan Kowalscy', font: 'playfair' }),
    ],
  },
  {
    id: 'adres',
    build: (format) => [
      place(format, 0.2, 0.2, 9, { text: 'Jan Kowalski\nul. Lipowa 3\n30-001 Kraków', font: 'lato', align: 'left', color: '#575e6e' }),
      place(format, 0.7, 0.68, 13, { text: 'Anna Nowak\nul. Miodowa 14/3\n00-246 Warszawa', font: 'lato', align: 'left' }),
    ],
  },
];

/** Na ciemnym papierze teksty z układu są białe, inaczej zlałyby się z kopertą. */
export function inkedFor(texts: DesignText[], color: string): DesignText[] {
  return COLOR_MAP[color]?.dark ? texts.map((el) => ({ ...el, color: '#ffffff' })) : texts;
}

/** Stopień pisma, przy którym napis z linku mieści się w polu nadruku. */
function fittingSize(text: string, format: FormatId): number {
  const area = printArea(format, 'front');
  const lines = text.split('\n');
  const longest = Math.max(...lines.map((line) => line.length), 1);
  const mmPerPt = 0.3528;
  const byWidth = (area.width * 0.9) / (longest * 0.6 * mmPerPt);
  const byHeight = (area.height * 0.7) / (lines.length * 1.35 * mmPerPt);
  return Math.max(8, Math.floor(Math.min(byWidth, byHeight)));
}

/**
 * Projekt z linku albo z karty z pomysłem. Bez układu i bez tekstu zmienia się
 * tylko papier, więc zwracamy `null`, a projekt klienta zostaje na miejscu.
 */
export function presetDoc(preset: DesignPreset, current: EditorDoc): EditorDoc | null {
  const format = preset.format ?? current.format;
  const wanted = preset.color ?? current.color;
  const color = isColorOrderable(wanted, format) ? wanted : 'bialy';
  const starter = STARTERS.find((entry) => entry.id === preset.layout);
  if (!starter && !preset.text) return null;

  const texts = starter ? starter.build(format) : [newText(format, 'front', { size: 40 })];
  if (preset.text) {
    texts[0] = {
      ...texts[0],
      text: preset.text,
      size: Math.min(texts[0].size, fittingSize(preset.text, format)),
    };
  }
  return docFrom(format, color, inkedFor(texts, color), []);
}
