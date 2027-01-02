import { envelopeSize, printArea } from '@/lib/individual/geometry';
import { hexToRgb } from '@/lib/individual/paper';
import type { FormatId } from '@/lib/catalog';
import type { DesignElement, DesignSide, UploadedFile } from '@/lib/types';

import { bleed, canvas, printLayer, type ImageSource } from './render';

/**
 * Plik do druku: strona PDF w rozmiarze koperty, a na niej sam nadruk
 * z przezroczystym tłem. Przezroczystość wyznacza też biały poddruk.
 * Barwy są takie, jak w projekcie — rozjaśnia je dopiero druk na poddruku.
 *
 * Czerń i szarości idą w CMYK samym kanałem K, żeby drukarnia nie składała
 * czarnego tekstu z czterech farb. Pozostałe barwy zostają w RGB.
 */

const PT_PER_MM = 72 / 25.4;
const PHOTO_DPI = 300;
const TEXT_DPI = 600;
/** Serwer przyjmuje żądania do 4,5 MB */
const MAX_BYTES = 4_200_000;

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function jpeg(node: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) =>
    node.toBlob(
      (blob) =>
        blob
          ? blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)))
          : reject(new Error('Nie udało się zapisać obrazu nadruku.')),
      'image/jpeg',
      quality
    )
  );
}

function pdf(objects: (string | [string, Uint8Array])[]): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  let length = 0;
  const push = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const offsets: number[] = [];
  push('%PDF-1.4\n%\u00e2\u00e3\n');
  objects.forEach((object, i) => {
    offsets.push(length);
    push(`${i + 1} 0 obj\n`);
    if (typeof object === 'string') push(object);
    else {
      push(`${object[0].replace('LEN', String(object[1].length))}\nstream\n`);
      push(object[1]);
      push('\nendstream');
    }
    push('\nendobj\n');
  });
  const xref = length;
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  offsets.forEach((offset) => push(`${String(offset).padStart(10, '0')} 00000 n \n`));
  push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

/** Różnica kanałów, przy której obraz nadal uchodzi za czarno-biały */
const NEUTRAL_TOLERANCE = 4;
const NEUTRAL_CHECK_SIDE = 2000;

const isNeutral = (r: number, g: number, b: number, tolerance = 0) =>
  Math.max(r, g, b) - Math.min(r, g, b) <= tolerance;

/** Udział K dla jasności 0–255 */
const blackInk = (value: number) => Math.max(3, 255 - value);
const LIGHTEST = 255 - blackInk(255);

/** Paleta: jasność piksela → CMYK z samym K */
const GRAY_PALETTE = Array.from(
  { length: 256 },
  (_, value) => `000000${blackInk(value).toString(16).padStart(2, '0')}`
).join('');

function isNeutralImage(source: CanvasImageSource | undefined): boolean {
  if (!(source instanceof HTMLImageElement)) return false;
  const scale = Math.min(
    1,
    NEUTRAL_CHECK_SIDE / Math.max(source.naturalWidth, source.naturalHeight)
  );
  const node = canvas(source.naturalWidth * scale, source.naturalHeight * scale);
  const ctx = node.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, node.width, node.height);
  const { data } = ctx.getImageData(0, 0, node.width, node.height);
  for (let i = 0; i < data.length; i += 4) {
    /* Prawie przezroczyste piksele mają barwę po zaokrągleniach */
    if (data[i + 3] < 32) continue;
    if (!isNeutral(data[i], data[i + 1], data[i + 2], NEUTRAL_TOLERANCE)) return false;
  }
  return true;
}

interface InkLayer {
  neutral: boolean;
  elements: DesignElement[];
}

/** Sąsiednie elementy tego samego rodzaju idą razem, więc kolejność warstw się nie zmienia. */
function splitByInk(
  elements: DesignElement[],
  image: ImageSource,
  neutralImages: boolean
): InkLayer[] {
  const layers: InkLayer[] = [];
  for (const el of elements) {
    const neutral =
      el.kind === 'text'
        ? isNeutral(...hexToRgb(el.color))
        : neutralImages && isNeutralImage(image(el.imageId));
    const last = layers.at(-1);
    if (last?.neutral === neutral) last.elements.push(el);
    else layers.push({ neutral, elements: [el] });
  }
  return layers;
}

interface EncodedLayer {
  width: number;
  height: number;
  colorSpace: string;
  filter: string;
  color: Uint8Array;
  mask: Uint8Array;
  /** Ustawione tylko dla zdjęć, które można jeszcze mocniej skompresować */
  photo?: HTMLCanvasElement;
}

function limitWhite(node: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = node.getContext('2d')!;
  const pixels = ctx.getImageData(0, 0, node.width, node.height);
  const { data } = pixels;
  for (let i = 0; i < data.length; i += 4) {
    if (Math.min(data[i], data[i + 1], data[i + 2]) > LIGHTEST) {
      data[i] = data[i + 1] = data[i + 2] = LIGHTEST;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return node;
}

async function encodeLayer(
  { neutral, elements }: InkLayer,
  format: FormatId,
  side: DesignSide,
  image: ImageSource
): Promise<EncodedLayer> {
  const photo = elements.some((el) => el.kind === 'image');
  const dpi = photo && side === 'front' ? PHOTO_DPI : TEXT_DPI;
  const layer = printLayer(format, side, elements, image, dpi / 25.4, printArea(format, side));
  const { width, height } = layer;
  const { data } = layer.getContext('2d')!.getImageData(0, 0, width, height);

  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3];
  const mask = await deflate(alpha);

  if (neutral) {
    const gray = new Uint8Array(width * height);
    for (let i = 0; i < gray.length; i += 1) {
      gray[i] = Math.round((data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3);
    }
    return {
      width,
      height,
      colorSpace: `[/Indexed /DeviceCMYK 255 <${GRAY_PALETTE}>]`,
      filter: 'FlateDecode',
      color: await deflate(gray),
      mask,
    };
  }
  if (photo) {
    const flat = limitWhite(bleed(layer));
    return {
      width,
      height,
      colorSpace: '/DeviceRGB',
      filter: 'DCTDecode',
      color: await jpeg(flat, 0.95),
      mask,
      photo: flat,
    };
  }
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0; i < alpha.length; i += 1) {
    rgb[i * 3] = data[i * 4];
    rgb[i * 3 + 1] = data[i * 4 + 1];
    rgb[i * 3 + 2] = data[i * 4 + 2];
  }
  return {
    width,
    height,
    colorSpace: '/DeviceRGB',
    filter: 'FlateDecode',
    color: await deflate(rgb),
    mask,
  };
}

async function encodeLayers(
  format: FormatId,
  side: DesignSide,
  elements: DesignElement[],
  image: ImageSource,
  neutralImages: boolean
): Promise<{ layers: EncodedLayer[]; fits: boolean }> {
  const layers: EncodedLayer[] = [];
  for (const layer of splitByInk(elements, image, neutralImages)) {
    layers.push(await encodeLayer(layer, format, side, image));
  }
  const fits = () =>
    layers.reduce((sum, layer) => sum + layer.color.length + layer.mask.length, 0) <= MAX_BYTES;
  for (const quality of [0.9, 0.84, 0.76]) {
    if (fits()) break;
    for (const layer of layers) if (layer.photo) layer.color = await jpeg(layer.photo, quality);
  }
  return { layers, fits: fits() };
}

export async function buildPrintPdf(
  format: FormatId,
  side: DesignSide,
  elements: DesignElement[],
  image: ImageSource
): Promise<Blob> {
  const size = envelopeSize(format);
  const area = printArea(format, side);
  let encoded = await encodeLayers(format, side, elements, image, true);
  /* Czarno-białe zdjęcie bez strat waży więcej niż JPEG. Gdy plik nie mieści
     się w limicie wysyłki, idzie tą samą drogą co zdjęcie kolorowe. */
  if (!encoded.fits) encoded = await encodeLayers(format, side, elements, image, false);
  const { layers } = encoded;

  const pt = (mm: number) => (mm * PT_PER_MM).toFixed(3);
  /* PDF liczy od dolnej krawędzi strony */
  const matrix = `${pt(area.width)} 0 0 ${pt(area.height)} ${pt(area.x)} ${pt(
    size.height - area.y - area.height
  )} cm`;
  const draw = layers.map((_, i) => `q ${matrix} /Nadruk${i + 1} Do Q`).join('\n');
  const FIRST_LAYER = 5;
  const names = layers.map((_, i) => `/Nadruk${i + 1} ${FIRST_LAYER + i * 2} 0 R`).join(' ');
  const xobject = (layer: EncodedLayer, colorSpace: string, filter: string, extra = '') =>
    `<< /Type /XObject /Subtype /Image /Width ${layer.width} /Height ${layer.height} /ColorSpace ${colorSpace} /BitsPerComponent 8 /Filter /${filter}${extra} /Length LEN >>`;

  return pdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    /* Przezroczystość liczona w CMYK, inaczej K przeszłoby przez RGB */
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(size.width)} ${pt(size.height)}] /Group << /S /Transparency /CS /DeviceCMYK >> /Resources << /XObject << ${names} >> >> /Contents 4 0 R >>`,
    ['<< /Length LEN >>', new TextEncoder().encode(draw)],
    ...layers.flatMap((layer, i): [string, Uint8Array][] => [
      [
        xobject(layer, layer.colorSpace, layer.filter, ` /SMask ${FIRST_LAYER + i * 2 + 1} 0 R`),
        layer.color,
      ],
      [xobject(layer, '/DeviceGray', 'FlateDecode'), layer.mask],
    ]),
  ]);
}

/** Wysyła plik do sklepu tą samą drogą co pliki ze zwykłego konfiguratora. */
export async function uploadFile(
  blob: Blob,
  name: string,
  purpose: 'nadruk' | 'wizualizacja'
): Promise<UploadedFile> {
  const body = new FormData();
  body.append('file', new File([blob], name, { type: blob.type }));
  body.append('purpose', purpose);
  const response = await fetch('/api/uploads', { method: 'POST', body });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json) {
    throw new Error(json?.error ?? 'Nie udało się zapisać projektu. Prosimy spróbować ponownie.');
  }
  return json as UploadedFile;
}
