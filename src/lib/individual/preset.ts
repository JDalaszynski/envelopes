import { AVAILABLE_FORMATS, COLOR_MAP, type FormatId } from '../catalog';

/**
 * Link, który otwiera konfigurator koperty indywidualnej z gotowym ustawieniem:
 * `/koperta-indywidualna?format=DL&kolor=czarny&uklad=osiemnastka&tekst=Sto%20lat`.
 *
 * Korzystają z niego karty z pomysłami na stronie i `/llms.txt`, z którego
 * asystent AI może złożyć taki link dla swojego rozmówcy. Adres kanoniczny nie
 * ma parametrów, więc warianty nie tworzą osobnych stron w indeksie.
 */
export const INDIVIDUAL_PATH = '/koperta-indywidualna';
export const DESIGN_ANCHOR = 'projekt';
/** Zdarzenie z karty na tej samej stronie: konfigurator jest już wczytany */
export const PRESET_EVENT = 'envelopes:design';

/** Gotowe układy: identyfikator z adresu i nazwa na przycisku. Sam projekt jest w `starters.ts`. */
export const LAYOUT_LABELS = {
  slub: 'Dla Młodej Pary',
  urodziny: 'Sto lat!',
  osiemnastka: 'Osiemnastka',
  komunia: 'Komunia lub chrzest',
  dziekuje: 'Podziękowanie',
  voucher: 'Voucher',
  gosc: 'Imię i nazwisko',
  adres: 'Nadawca i adresat',
} as const;
export type LayoutId = keyof typeof LAYOUT_LABELS;

export interface DesignPreset {
  format?: FormatId;
  color?: string;
  layout?: LayoutId;
  /** Główny napis; razem z układem zastępuje jego pierwszy tekst */
  text?: string;
}

const PARAMS = { format: 'format', color: 'kolor', layout: 'uklad', text: 'tekst' } as const;
export const PRESET_TEXT_MAX = 120;
const MAX_LINES = 4;

export function presetHref(preset: DesignPreset = {}): string {
  const params = new URLSearchParams();
  for (const key of ['format', 'color', 'layout', 'text'] as const) {
    const value = preset[key];
    if (value) params.set(PARAMS[key], value);
  }
  const query = params.toString();
  return `${INDIVIDUAL_PATH}${query ? `?${query}` : ''}#${DESIGN_ANCHOR}`;
}

/** Odczyt z adresu. Wartości spoza oferty pomijamy, bo link mógł powstać poza sklepem. */
export function readPreset(search: string): DesignPreset | null {
  const params = new URLSearchParams(search);
  const format = params.get(PARAMS.format)?.toUpperCase();
  const color = params.get(PARAMS.color)?.toLowerCase();
  const layout = params.get(PARAMS.layout)?.toLowerCase();
  const text = params
    .get(PARAMS.text)
    ?.replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .split('\n', MAX_LINES)
    .join('\n')
    .slice(0, PRESET_TEXT_MAX)
    .trim();

  const preset: DesignPreset = {};
  if (AVAILABLE_FORMATS.some(({ id }) => id === format)) preset.format = format as FormatId;
  if (color && Object.hasOwn(COLOR_MAP, color)) preset.color = color;
  if (layout && Object.hasOwn(LAYOUT_LABELS, layout)) preset.layout = layout as LayoutId;
  if (text) preset.text = text;
  return Object.keys(preset).length > 0 ? preset : null;
}

/** Zdejmuje z adresu tylko nasze parametry: oznaczenia kampanii muszą zostać dla analityki. */
export function withoutPreset(href: string): string {
  const url = new URL(href);
  Object.values(PARAMS).forEach((name) => url.searchParams.delete(name));
  return `${url.pathname}${url.search}${url.hash}`;
}
