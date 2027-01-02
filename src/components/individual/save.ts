import { designLabel, MAX_THUMB_LENGTH } from '@/lib/individual/design';
import type { EnvelopeConfig, UploadedFile } from '@/lib/types';

import { cachedImage } from './image-store';
import { buildPrintPdf, uploadFile } from './print-file';
import { acceptedImage, canvas, loadFonts } from './render';
import type { EditorDoc } from './use-editor';

const THUMB_WIDTH = 360;

function toBlob(node: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    node.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Nie udało się zapisać podglądu.'))),
      'image/jpeg',
      quality
    )
  );
}

/** „Sto lat, Olu!” → „sto-lat-olu” */
function fileSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

/** Konfiguracja bez plików — wystarcza do policzenia ceny. */
export function draftConfig(doc: EditorDoc, quantity: number): EnvelopeConfig {
  return {
    format: doc.format,
    color: doc.color,
    quantity,
    print: doc.front.length > 0 || doc.flap.length === 0,
    printFiles: [],
    backPrint: doc.flap.length > 0,
    backPrintFiles: [],
    personalization: false,
    shippingSpeed: 'standard',
    design: { front: doc.front, flap: doc.flap },
  };
}

/**
 * Zamienia projekt w pozycję koszyka: plik do druku dla każdej strony i obraz,
 * który klient właśnie zaakceptował.
 */
export async function finishDesign(doc: EditorDoc, quantity: number): Promise<EnvelopeConfig> {
  await loadFonts([...doc.front, ...doc.flap]);
  /* W jednym zamówieniu bywa kilka wzorów na tej samej kopercie, więc nazwa
     pliku mówi też, który to wzór */
  const slug = fileSlug(`koperta ${doc.format} ${doc.color} ${designLabel(doc) ?? ''}`);
  const print = async (side: 'front' | 'flap', name: string): Promise<UploadedFile[]> => {
    if (doc[side].length === 0) return [];
    const pdf = await buildPrintPdf(doc.format, side, doc[side], cachedImage);
    return [await uploadFile(pdf, `${slug}-${name}.pdf`, 'nadruk')];
  };

  const content = { format: doc.format, colorId: doc.color, front: doc.front, flap: doc.flap };
  const plain = acceptedImage(content, cachedImage);
  const small = canvas(THUMB_WIDTH, (THUMB_WIDTH * plain.height) / plain.width);
  const ctx = small.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(plain, 0, 0, small.width, small.height);
  /* Serwer odrzuca za duże miniatury, a zdjęcie na dwóch stronach bywa na granicy */
  let thumb = '';
  for (const quality of [0.82, 0.7, 0.55, 0.4]) {
    thumb = small.toDataURL('image/jpeg', quality);
    if (thumb.length <= MAX_THUMB_LENGTH) break;
  }

  const [printFiles, backPrintFiles, preview] = await Promise.all([
    print('front', 'przod'),
    print('flap', 'zamkniecie'),
    toBlob(acceptedImage(content, cachedImage, { captions: true }), 0.9).then((blob) =>
      uploadFile(blob, `${slug}-podglad.jpg`, 'wizualizacja')
    ),
  ]);

  const config = draftConfig(doc, quantity);
  return {
    ...config,
    printFiles,
    backPrintFiles,
    design: {
      front: doc.front,
      flap: doc.flap,
      preview,
      thumb,
      acceptedAt: new Date().toISOString(),
    },
  };
}
