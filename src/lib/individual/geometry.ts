import { FORMAT_MAP, PRINT_SAFE_MARGIN_MM, type FormatId } from '../catalog';
import type { DesignSide } from '../types';

/**
 * Wymiary i wykrój klapek w mm. Liczby pochodzą z renderera zdjęć produktowych
 * (`scripts/koperty-c6/scena.mjs`), gdzie zmierzono je na prawdziwych kopertach,
 * więc edytor, podgląd 3D i zdjęcia w sklepie pokazują tę samą kopertę.
 */
export interface FlapLine {
  ramie: number;
  skos: number;
  promien: number;
  ramieK: number;
}

interface EnvelopeShape {
  /** Klapka zamykająca, liczona od górnej krawędzi */
  flap: FlapLine;
  /** Szew dolnej klapki, liczony od dolnej krawędzi */
  seam: FlapLine;
  /** Górna krawędź pola nadruku na zamknięciu */
  flapPrintTop: number;
}

export const SHAPES: Record<FormatId, EnvelopeShape> = {
  DL: {
    flap: { ramie: 4.73, skos: 0.522, promien: 2.2, ramieK: 1.1 },
    seam: { ramie: 5.2, skos: 0.493, promien: 5, ramieK: 3.5 },
    flapPrintTop: 5,
  },
  C6: {
    flap: { ramie: 5.0, skos: 0.852, promien: 4, ramieK: 1.6 },
    seam: { ramie: 7.2, skos: 0.817, promien: 5, ramieK: 1.8 },
    flapPrintTop: 5,
  },
  K4: {
    flap: { ramie: 8.35, skos: 1.173, promien: 3.3, ramieK: 1.85 },
    seam: { ramie: 9.5, skos: 1.17, promien: 5, ramieK: 1.8 },
    flapPrintTop: 8,
  },
};

/** Największy nadruk na zamknięciu: kwadrat 5 × 5 cm */
export const FLAP_PRINT_MM = 50;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Koperta leży dłuższym bokiem poziomo, katalog podaje wymiary na odwrót. */
export function envelopeSize(format: FormatId): { width: number; height: number } {
  const { width, height } = FORMAT_MAP[format];
  return { width: Math.max(width, height), height: Math.min(width, height) };
}

/** Odległość krawędzi klapki od jej zawiasu w punkcie `u` mm od lewego boku. */
export function flapEdge(line: FlapLine, width: number, u: number): number {
  const x = Math.min(u, width - u);
  const toCenter = width / 2 - x;
  const straight =
    line.ramie +
    line.skos * (width / 2 - Math.sqrt(toCenter * toCenter + line.promien * line.promien));
  return Math.max(0, straight - line.ramie * Math.exp(-x / line.ramieK));
}

/** Prostokąt, w którym wolno drukować. Na zamknięciu przycina go jeszcze krawędź klapki. */
export function printArea(format: FormatId, side: DesignSide): Rect {
  const { width, height } = envelopeSize(format);
  if (side === 'front') {
    return {
      x: PRINT_SAFE_MARGIN_MM,
      y: PRINT_SAFE_MARGIN_MM,
      width: width - 2 * PRINT_SAFE_MARGIN_MM,
      height: height - 2 * PRINT_SAFE_MARGIN_MM,
    };
  }
  return {
    x: (width - FLAP_PRINT_MM) / 2,
    y: SHAPES[format].flapPrintTop,
    width: FLAP_PRINT_MM,
    height: FLAP_PRINT_MM,
  };
}

/** Punkty krawędzi klapki od lewego do prawego boku, w mm od górnego rogu. */
export function flapOutline(format: FormatId): [number, number][] {
  const { width } = envelopeSize(format);
  const { flap } = SHAPES[format];
  const steps = 240;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const u = (width * i) / steps;
    return [u, flapEdge(flap, width, u)];
  });
}

export function seamOutline(format: FormatId): [number, number][] {
  const { width, height } = envelopeSize(format);
  const { seam } = SHAPES[format];
  const steps = 240;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const u = (width * i) / steps;
    return [u, height - flapEdge(seam, width, u)];
  });
}

/**
 * Obrys pola nadruku. Na zamknięciu to kwadrat 5 × 5 cm przycięty tak, żeby od
 * skośnej krawędzi klapki zostało 5 mm bez farby.
 */
export function printOutline(format: FormatId, side: DesignSide): [number, number][] {
  const area = printArea(format, side);
  const right = area.x + area.width;
  const bottom = area.y + area.height;
  if (side === 'front') {
    return [
      [area.x, area.y],
      [right, area.y],
      [right, bottom],
      [area.x, bottom],
    ];
  }
  const { width } = envelopeSize(format);
  const { flap } = SHAPES[format];
  const inset = PRINT_SAFE_MARGIN_MM * Math.sqrt(1 + flap.skos * flap.skos);
  const points: [number, number][] = [
    [area.x, area.y],
    [right, area.y],
  ];
  const steps = 60;
  for (let i = 0; i <= steps; i += 1) {
    const u = right - (area.width * i) / steps;
    points.push([u, Math.min(bottom, Math.max(area.y, flapEdge(flap, width, u) - inset))]);
  }
  return points;
}

/** Wycinek koperty widoczny w edytorze. Klapka jest powiększona, bo pole ma tylko 5 cm. */
export function editorView(format: FormatId, side: DesignSide): Rect {
  const { width, height } = envelopeSize(format);
  if (side === 'front') return { x: 0, y: 0, width, height };
  const visibleHeight = Math.min(height, flapEdge(SHAPES[format].flap, width, width / 2) + 9);
  const visibleWidth = Math.min(width, visibleHeight * 1.7);
  return { x: (width - visibleWidth) / 2, y: 0, width: visibleWidth, height: visibleHeight };
}
