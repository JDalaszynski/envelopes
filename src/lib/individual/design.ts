import type { DesignElement, EnvelopeConfig, EnvelopeDesign } from '../types';

/** Miniatura projektu w koszyku: większej nie przyjmujemy */
export const MAX_THUMB_LENGTH = 60_000;
/**
 * Miniatury w jednym zamówieniu. Dokument w Firestore ma limit 1 MB, a wzorów
 * może być kilkadziesiąt. Pozycje ponad limit pokazują zapisany podgląd.
 */
export const MAX_ORDER_THUMBS_LENGTH = 500_000;
const MAX_ELEMENTS = 60;

const withoutId = ({ id: _id, ...rest }: DesignElement) => rest;

/** Ten sam wzór: format, kolor, grafika i teksty. Ilość nie ma znaczenia. */
export function sameDesign(
  a: Pick<EnvelopeConfig, 'format' | 'color' | 'design'>,
  b: Pick<EnvelopeConfig, 'format' | 'color' | 'design'>
): boolean {
  if (!a.design || !b.design || a.format !== b.format || a.color !== b.color) return false;
  const key = (design: EnvelopeDesign) =>
    JSON.stringify([design.front.map(withoutId), design.flap.map(withoutId)]);
  return key(a.design) === key(b.design);
}

/**
 * Czy pozycja z przeglądarki jest kompletnym projektem: ma treść i plik do
 * druku dla każdej zamówionej strony. Serwer sprawdza to przed zapisem.
 */
export function isCompleteDesign(config: EnvelopeConfig): boolean {
  const { design } = config;
  if (!design || !Array.isArray(design.front) || !Array.isArray(design.flap)) return false;
  if (design.front.length + design.flap.length > MAX_ELEMENTS) return false;
  if (!config.print && !config.backPrint) return false;
  if (config.personalization) return false;
  const front = !config.print || (design.front.length > 0 && config.printFiles?.length > 0);
  const flap =
    !config.backPrint || (design.flap.length > 0 && (config.backPrintFiles?.length ?? 0) > 0);
  return front && flap;
}

/** Miniatura trafia do `<img src>`, więc przepuszczamy tylko obraz o rozsądnej długości. */
export function safeThumb(thumb: unknown): string | undefined {
  return typeof thumb === 'string' &&
    thumb.length <= MAX_THUMB_LENGTH &&
    /^data:image\/(jpeg|webp|png);base64,[\w+/=]+$/.test(thumb)
    ? thumb
    : undefined;
}

/** Krótki opis wzoru, np. „Sto lat, Olu!”: pozycje w koszyku mają te same nazwy. */
export function designLabel(design: EnvelopeDesign | undefined): string | null {
  const elements = [...(design?.front ?? []), ...(design?.flap ?? [])];
  const text = elements.find((element) => element.kind === 'text' && element.text.trim());
  const label =
    text?.kind === 'text'
      ? text.text.replace(/\s+/g, ' ').trim()
      : elements.find((element) => element.kind === 'image')?.kind === 'image'
        ? 'zdjęcie lub grafika'
        : null;
  if (!label) return null;
  return label.length > 40 ? `${label.slice(0, 39).trimEnd()}…` : label;
}
