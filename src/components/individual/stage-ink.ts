import { needsWhiteUnderprint } from '@/lib/catalog';
import { hexToRgb, paperHex, printedColor } from '@/lib/individual/paper';
import type { DesignElement } from '@/lib/types';

import { cachedImage } from './image-store';
import { canvas, simulatePrint } from './render';

/**
 * Projekt w barwach po wydruku dla edytora. Podgląd 3D i plik zaakceptowany
 * przeliczają gotową warstwę piksel po pikselu, co przy przeciąganiu zdjęcia
 * trwałoby setki milisekund na klatkę. Przeliczenie jest liniowe, więc ten sam
 * wynik daje narysowanie elementów, które mają już barwy po wydruku.
 */

/** Tyle pikseli wystarcza na edytor także na ekranie o podwójnej gęstości */
const MAX_SIDE = 1600;
const MAX_CACHED = 16;

const cache = new Map<string, HTMLCanvasElement>();

function stageImage(imageId: string, colorId: string | null): HTMLCanvasElement | undefined {
  const key = `${imageId}|${colorId ?? ''}`;
  const ready = cache.get(key);
  if (ready) return ready;
  const source = cachedImage(imageId);
  if (!source) return undefined;

  const factor = Math.min(1, MAX_SIDE / Math.max(source.naturalWidth, source.naturalHeight));
  const node = canvas(source.naturalWidth * factor, source.naturalHeight * factor);
  const ctx = node.getContext('2d');
  if (!ctx) return undefined;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, node.width, node.height);
  if (colorId) {
    const printed = simulatePrint(node, colorId);
    ctx.clearRect(0, 0, node.width, node.height);
    ctx.drawImage(printed, 0, 0);
  }
  if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
  cache.set(key, node);
  return node;
}

/** Zdjęcie w barwach z pliku, zmniejszone do rozmiaru edytora. */
export const plainImage = (imageId: string) => stageImage(imageId, null);

/** Zdjęcie w barwach po wydruku na podanym papierze. */
export const printedImage = (colorId: string) => (imageId: string) => stageImage(imageId, colorId);

/** Teksty w barwach po wydruku; zdjęcia podmienia `printedImage`. */
export function printedElements(elements: DesignElement[], colorId: string): DesignElement[] {
  const paper = hexToRgb(paperHex(colorId));
  const underprint = needsWhiteUnderprint(colorId);
  return elements.map((el) => {
    if (el.kind !== 'text') return el;
    const [r, g, b] = printedColor(hexToRgb(el.color), paper, underprint);
    return { ...el, color: `rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)})` };
  });
}
