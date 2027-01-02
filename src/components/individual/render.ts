import { COLOR_MAP, needsWhiteUnderprint, type FormatId } from '@/lib/catalog';
import {
  envelopeSize,
  flapOutline,
  printArea,
  printOutline,
  seamOutline,
  type Rect,
} from '@/lib/individual/geometry';
import { hexToRgb, paperHex, printedColor } from '@/lib/individual/paper';
import type { DesignElement, DesignSide, DesignText } from '@/lib/types';

import { designFont } from './fonts';

/**
 * Jedyne miejsce, które rysuje projekt. Korzysta z niego edytor, podgląd 3D,
 * miniatura w koszyku i plik do druku, więc klient dostaje to, co widział.
 */

export type ImageSource = (imageId: string) => CanvasImageSource | undefined;

const MM_PER_PT = 25.4 / 72;
const LINE_HEIGHT = 1.2;
/** Stopień, w którym mierzymy tekst — wynik nie zależy wtedy od powiększenia */
const MEASURE_PX = 200;

export function canvas(width: number, height: number): HTMLCanvasElement {
  const node = document.createElement('canvas');
  node.width = Math.max(1, Math.round(width));
  node.height = Math.max(1, Math.round(height));
  return node;
}

function context(node: HTMLCanvasElement, readBack = false): CanvasRenderingContext2D {
  const ctx = node.getContext('2d', { willReadFrequently: readBack });
  if (!ctx) throw new Error('Przeglądarka nie udostępnia płótna 2D.');
  return ctx;
}

/* ── Tekst ──────────────────────────────────────────────────── */

export function fontString(el: Pick<DesignText, 'font' | 'bold' | 'italic'>, px: number): string {
  const font = designFont(el.font);
  const italic = el.italic && font.italic ? 'italic ' : '';
  const weight = el.bold && font.bold ? 700 : 400;
  return `${italic}${weight} ${px}px ${font.family}`;
}

/** Czeka na pliki czcionek potrzebne do narysowania tych elementów. */
export async function loadFonts(elements: DesignElement[]): Promise<void> {
  await Promise.all(
    elements.map((el) =>
      el.kind === 'text'
        ? document.fonts.load(fontString(el, 40), el.text || 'A').catch(() => [])
        : null
    )
  );
}

let measureCtx: CanvasRenderingContext2D | null = null;

interface TextMetricsMm {
  lines: string[];
  widths: number[];
  width: number;
  height: number;
  lineHeight: number;
  /** Linia bazowa pierwszego wiersza od góry ramki */
  ascent: number;
}

function measureText(el: DesignText): TextMetricsMm {
  measureCtx ??= context(canvas(8, 8));
  measureCtx.font = fontString(el, MEASURE_PX);
  const scale = (el.size * MM_PER_PT) / MEASURE_PX;
  const lines = el.text.split('\n');
  const widths = lines.map((line) => measureCtx!.measureText(line).width * scale);
  const box = measureCtx.measureText('Żg');
  const ascentPx = box.fontBoundingBoxAscent ?? MEASURE_PX * 0.9;
  const descentPx = box.fontBoundingBoxDescent ?? MEASURE_PX * 0.3;
  const lineHeight = MEASURE_PX * LINE_HEIGHT * scale;
  /* Czcionki pisane mają wysokie wydłużenia; ramka ma je objąć, a odstęp
     między wierszami zostaje równy dla wszystkich krojów. */
  const height = (ascentPx + descentPx) * scale + lineHeight * (lines.length - 1);
  return {
    lines,
    widths,
    width: Math.max(4, ...widths),
    height,
    lineHeight,
    ascent: ascentPx * scale,
  };
}

/** Rozmiar elementu przed obrotem, w mm. */
export function elementSize(el: DesignElement): { width: number; height: number } {
  if (el.kind === 'image') return { width: el.width, height: el.height };
  const { width, height } = measureText(el);
  return { width, height };
}

/** Narożniki elementu po obrocie, w mm. */
export function elementCorners(el: DesignElement): [number, number][] {
  const { width, height } = elementSize(el);
  const angle = (el.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [
    [-width / 2, -height / 2],
    [width / 2, -height / 2],
    [width / 2, height / 2],
    [-width / 2, height / 2],
  ].map(([dx, dy]) => [el.x + dx * cos - dy * sin, el.y + dx * sin + dy * cos]);
}

/* ── Elementy ───────────────────────────────────────────────── */

/** Rysuje elementy. `ctx` ma być przeskalowany tak, że jednostką jest milimetr. */
export function drawElements(
  ctx: CanvasRenderingContext2D,
  elements: DesignElement[],
  image: ImageSource
): void {
  for (const el of elements) {
    ctx.save();
    ctx.translate(el.x, el.y);
    ctx.rotate((el.rotation * Math.PI) / 180);
    if (el.kind === 'image') {
      const source = image(el.imageId);
      if (source) {
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(source, -el.width / 2, -el.height / 2, el.width, el.height);
      }
    } else {
      const text = measureText(el);
      const scale = (el.size * MM_PER_PT) / MEASURE_PX;
      ctx.scale(scale, scale);
      ctx.font = fontString(el, MEASURE_PX);
      ctx.fillStyle = el.color;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      text.lines.forEach((line, i) => {
        const free = text.width - text.widths[i];
        const x = -text.width / 2 + (el.align === 'left' ? 0 : el.align === 'right' ? free : free / 2);
        const y = -text.height / 2 + text.ascent + i * text.lineHeight;
        ctx.fillText(line, x / scale, y / scale);
      });
    }
    ctx.restore();
  }
}

function tracePath(ctx: CanvasRenderingContext2D, points: [number, number][]): void {
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
}

export function clipToPrintArea(
  ctx: CanvasRenderingContext2D,
  format: FormatId,
  side: DesignSide
): void {
  ctx.beginPath();
  tracePath(ctx, printOutline(format, side));
  ctx.closePath();
  ctx.clip();
}

/** Sam nadruk na przezroczystym tle, przycięty do pola druku. */
export function printLayer(
  format: FormatId,
  side: DesignSide,
  elements: DesignElement[],
  image: ImageSource,
  pxPerMm: number,
  region?: Rect
): HTMLCanvasElement {
  const size = envelopeSize(format);
  const area = region ?? { x: 0, y: 0, ...size };
  const node = canvas(area.width * pxPerMm, area.height * pxPerMm);
  const ctx = context(node, true);
  ctx.scale(node.width / area.width, node.height / area.height);
  ctx.translate(-area.x, -area.y);
  clipToPrintArea(ctx, format, side);
  drawElements(ctx, elements, image);
  return node;
}

/**
 * Nadruk przeliczony na barwy po wydruku, nadal na przezroczystym tle.
 * Na papierze innym niż biały, ecru i biały perłowy pod farbą leży biała
 * warstwa, więc kolory są jaśniejsze i mniej nasycone.
 */
export function simulatePrint(layer: HTMLCanvasElement, colorId: string): HTMLCanvasElement {
  const node = canvas(layer.width, layer.height);
  const ctx = context(node, true);
  ctx.drawImage(layer, 0, 0);
  const data = ctx.getImageData(0, 0, node.width, node.height);
  const px = data.data;
  const paper = hexToRgb(paperHex(colorId));
  const underprint = needsWhiteUnderprint(colorId);
  /* Przeliczenie jest niezależne dla każdego kanału, więc wystarcza tablica. */
  const table = [0, 1, 2].map((channel) =>
    Uint8ClampedArray.from({ length: 256 }, (_, value) => {
      const ink: [number, number, number] = [value, value, value];
      return printedColor(ink, paper, underprint)[channel];
    })
  );
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    px[i] = table[0][px[i]];
    px[i + 1] = table[1][px[i + 1]];
    px[i + 2] = table[2][px[i + 2]];
  }
  ctx.putImageData(data, 0, 0);
  return node;
}

/**
 * Kolory rozciągnięte poza krawędź nadruku. JPEG i tekstury 3D mieszają
 * sąsiednie piksele, więc bez tego wokół liter zostawałaby ciemna obwódka
 * z przezroczystego tła.
 */
export function bleed(layer: HTMLCanvasElement): HTMLCanvasElement {
  const node = canvas(layer.width, layer.height);
  const ctx = context(node);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, node.width, node.height);
  for (const radius of [6, 3, 1]) {
    for (let step = 0; step < 8; step += 1) {
      const angle = (step * Math.PI) / 4;
      ctx.drawImage(layer, Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
  }
  for (let i = 0; i < 4; i += 1) ctx.drawImage(layer, 0, 0);
  return node;
}

/** Miejsca z nadrukiem na biało, reszta w podanym odcieniu szarości. */
export function printMask(layer: HTMLCanvasElement, background = '#000000'): HTMLCanvasElement {
  const shape = canvas(layer.width, layer.height);
  const cut = context(shape);
  cut.drawImage(layer, 0, 0);
  cut.globalCompositeOperation = 'source-in';
  cut.fillStyle = '#ffffff';
  cut.fillRect(0, 0, shape.width, shape.height);
  const node = canvas(layer.width, layer.height);
  const ctx = context(node);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, node.width, node.height);
  ctx.drawImage(shape, 0, 0);
  return node;
}

/* ── Koperta na płasko ──────────────────────────────────────── */

export interface FlatOptions {
  format: FormatId;
  side: DesignSide;
  colorId: string;
  /** Podgląd 3D ma klapkę jako osobną bryłę, więc na tle potrzebuje tylko jej cienia */
  flapEdgeLine?: boolean;
}

function shade(colorId: string): { line: string; soft: string } {
  return COLOR_MAP[colorId]?.dark
    ? { line: 'rgba(255,255,255,.28)', soft: 'rgba(0,0,0,.34)' }
    : { line: 'rgba(31,36,48,.2)', soft: 'rgba(31,36,48,.16)' };
}

/** Papier koperty z klapką i szwem. Jednostką `ctx` jest milimetr. */
export function drawEnvelope(
  ctx: CanvasRenderingContext2D,
  { format, side, colorId, flapEdgeLine = true }: FlatOptions
): void {
  const { width, height } = envelopeSize(format);
  const paper = paperHex(colorId);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 1);
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.clip();

  if (side === 'flap') {
    const { line, soft } = shade(colorId);
    const seam = seamOutline(format);
    ctx.beginPath();
    tracePath(ctx, seam);
    ctx.lineWidth = 0.22;
    ctx.strokeStyle = line;
    ctx.stroke();

    const flap = flapOutline(format);
    ctx.save();
    ctx.shadowColor = soft;
    /* Cień płótna liczy się w pikselach, więc mnożymy go przez skalę */
    const scale = ctx.getTransform().a;
    ctx.shadowBlur = 3.2 * scale;
    ctx.shadowOffsetY = 1.1 * scale;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    tracePath(ctx, [[0, -4], ...flap, [width, -4]]);
    ctx.closePath();
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.restore();
    if (flapEdgeLine) {
      ctx.beginPath();
      tracePath(ctx, flap);
      ctx.lineWidth = 0.28;
      ctx.strokeStyle = line;
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(0.1, 0.1, width - 0.2, height - 0.2, 1);
  ctx.lineWidth = 0.2;
  ctx.strokeStyle = shade(colorId).line;
  ctx.stroke();
}

/* ── Obraz zaakceptowanego projektu ─────────────────────────── */

export interface DesignContent {
  format: FormatId;
  colorId: string;
  front: DesignElement[];
  flap: DesignElement[];
}

const SIDE_CAPTION: Record<DesignSide, string> = { front: 'Przód', flap: 'Zamknięcie' };

/**
 * Obraz, który klient akceptuje: przód i zamknięcie w barwach po wydruku.
 * Obie strony są na nim zawsze, także pusta, bo klient ma widzieć całą
 * kopertę. Podpisy mówią drukarni, że pusta strona nie jest pomyłką.
 */
export function acceptedImage(
  design: DesignContent,
  image: ImageSource,
  { captions = false }: { captions?: boolean } = {}
): HTMLCanvasElement {
  const { width, height } = envelopeSize(design.format);
  const sides: DesignSide[] = ['front', 'flap'];
  const pad = 8;
  const gap = 8;
  const caption = captions ? 9 : 0;
  const pxPerMm = 1000 / (width + 2 * pad);
  const totalHeight = 2 * pad + sides.length * (height + caption) + (sides.length - 1) * gap;
  const node = canvas((width + 2 * pad) * pxPerMm, totalHeight * pxPerMm);
  const ctx = context(node);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, node.width, node.height);

  sides.forEach((side, i) => {
    ctx.save();
    ctx.scale(pxPerMm, pxPerMm);
    ctx.translate(pad, pad + caption + i * (height + caption + gap));
    if (captions) {
      ctx.fillStyle = '#1f2430';
      ctx.font = '5px Arial, sans-serif';
      ctx.fillText(
        design[side].length > 0 ? SIDE_CAPTION[side] : `${SIDE_CAPTION[side]}: bez nadruku`,
        0,
        -4
      );
    }
    ctx.save();
    ctx.shadowColor = 'rgba(31,36,48,.28)';
    ctx.shadowBlur = 5 * pxPerMm;
    ctx.shadowOffsetY = 1.6 * pxPerMm;
    ctx.fillStyle = paperHex(design.colorId);
    ctx.fillRect(0.5, 0.5, width - 1, height - 1);
    ctx.restore();
    drawEnvelope(ctx, { format: design.format, side, colorId: design.colorId });
    const layer = printLayer(design.format, side, design[side], image, pxPerMm);
    ctx.drawImage(simulatePrint(layer, design.colorId), 0, 0, width, height);
    ctx.restore();
  });
  return node;
}

/* ── Kontrola projektu ──────────────────────────────────────── */

export type IssueCode = 'niska-jakosc' | 'uciety-tekst' | 'niewidoczny' | 'pusty-tekst';

/** Poniżej tej rozdzielczości rozmycie widać gołym okiem */
const SOFT_IMAGE_DPI = 130;
/** Zapas na zaokrąglenia przy tekście dosuniętym do krawędzi pola, w mm */
const EDGE_TOLERANCE = 0.4;

export function imageDpi(el: { pxWidth: number; width: number }): number {
  return Math.round(el.pxWidth / (el.width / 25.4));
}

function insideOutline(outline: [number, number][], [x, y]: [number, number]): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
    const [xi, yi] = outline[i];
    const [xj, yj] = outline[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Czy widoczna część tekstu wychodzi poza pole druku. Sprawdza piksele, nie samą ramkę. */
export function textIsCut(el: DesignText, format: FormatId, side: DesignSide): boolean {
  const outline = printOutline(format, side);
  const area = printArea(format, side);
  const center: [number, number] = [area.x + area.width / 2, area.y + area.height / 3];
  const corners = elementCorners(el).map(([x, y]): [number, number] => {
    const length = Math.hypot(center[0] - x, center[1] - y) || 1;
    return [
      x + ((center[0] - x) / length) * EDGE_TOLERANCE,
      y + ((center[1] - y) / length) * EDGE_TOLERANCE,
    ];
  });
  if (corners.every((corner) => insideOutline(outline, corner))) return false;

  /* Ramka tekstu ma zapas na wydłużenia liter, więc sama jej krawędź poza
     polem niczego nie dowodzi. Rozstrzyga porównanie zadrukowanych pikseli. */
  const { width, height } = elementSize(el);
  const reach = Math.hypot(width, height);
  const pxPerMm = Math.min(4, 600 / reach);
  const region = { x: el.x - reach / 2, y: el.y - reach / 2, width: reach, height: reach };
  const count = (clip: boolean): number => {
    const node = canvas(reach * pxPerMm, reach * pxPerMm);
    const ctx = context(node, true);
    ctx.scale(pxPerMm, pxPerMm);
    ctx.translate(-region.x, -region.y);
    if (clip) clipToPrintArea(ctx, format, side);
    drawElements(ctx, [el], () => undefined);
    const { data } = ctx.getImageData(0, 0, node.width, node.height);
    let sum = 0;
    for (let i = 3; i < data.length; i += 4) sum += data[i];
    return sum;
  };
  const full = count(false);
  return full > 0 && count(true) < full * 0.997;
}

export function imageIsSoft(el: { pxWidth: number; width: number }): boolean {
  return imageDpi(el) < SOFT_IMAGE_DPI;
}
