/**
 * Zdjęcia klienta w przeglądarce (IndexedDB). Do sklepu trafia tylko gotowy
 * plik do druku, więc oryginał zostaje na urządzeniu klienta, a projekt z
 * koszyka da się otworzyć i poprawić także po odświeżeniu strony.
 */

import { DESIGN_IMAGE_FORMATS_LABEL, DESIGN_IMAGE_MAX_MB } from '@/lib/catalog';

const DB_NAME = 'envelopes-projekty';
const STORE = 'obrazy';
/** Po tylu dniach obraz uchodzi za porzucony */
const MAX_AGE_DAYS = 60;
/** Dłuższy bok po wczytaniu: DL w 300 dpi ma 2600 px, reszta to zapas na przybliżenie */
const MAX_SIDE = 3600;
const VECTOR_SIDE = 2400;

export const IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml';
const IMAGE_TYPES = IMAGE_ACCEPT.split(',');
const MAX_BYTES = DESIGN_IMAGE_MAX_MB * 1024 * 1024;

const bitmaps = new Map<string, HTMLImageElement>();
/** Zapas na tryb prywatny, w którym IndexedDB bywa wyłączone */
const memory = new Map<string, Blob>();

let database: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  database ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return database;
}

function done<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function save(id: string, blob: Blob): Promise<void> {
  memory.set(id, blob);
  const db = await open();
  if (!db) return;
  try {
    await done(db.transaction(STORE, 'readwrite').objectStore(STORE).put({ blob, at: Date.now() }, id));
  } catch {
    /* brak miejsca — obraz zostaje w pamięci karty */
  }
}

async function read(id: string): Promise<Blob | null> {
  const cached = memory.get(id);
  if (cached) return cached;
  const db = await open();
  if (!db) return null;
  try {
    const entry = (await done(db.transaction(STORE).objectStore(STORE).get(id))) as
      | { blob: Blob }
      | undefined;
    return entry?.blob ?? null;
  } catch {
    return null;
  }
}

export async function forgetOldImages(): Promise<void> {
  const db = await open();
  if (!db) return;
  const limit = Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
  const request = db.transaction(STORE, 'readwrite').objectStore(STORE).openCursor();
  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) return;
    if ((cursor.value as { at: number }).at < limit) cursor.delete();
    cursor.continue();
  };
}

async function decode(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  return image;
}

/** Obraz gotowy do rysowania, jeśli jest już wczytany. */
export function cachedImage(id: string): HTMLImageElement | undefined {
  return bitmaps.get(id);
}

/** Wczytuje obrazy z pamięci. Zwraca klucze tych, których na urządzeniu nie ma. */
export async function loadImages(ids: string[]): Promise<string[]> {
  const missing: string[] = [];
  await Promise.all(
    [...new Set(ids)].map(async (id) => {
      if (bitmaps.has(id)) return;
      const blob = await read(id);
      if (!blob) {
        missing.push(id);
        return;
      }
      try {
        bitmaps.set(id, await decode(blob));
      } catch {
        missing.push(id);
      }
    })
  );
  return missing;
}

function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = ctx.getImageData(0, 0, width, height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

export class ImageError extends Error {}

export interface StoredImage {
  imageId: string;
  name: string;
  pxWidth: number;
  pxHeight: number;
}

/** Przyjmuje plik klienta, zmniejsza go do rozmiaru druku i zapamiętuje. */
export async function storeImage(file: File): Promise<StoredImage> {
  if (!IMAGE_TYPES.includes(file.type)) {
    throw new ImageError(
      `Tego pliku nie da się pokazać na kopercie. Prosimy wgrać ${DESIGN_IMAGE_FORMATS_LABEL}.`
    );
  }
  if (file.size > MAX_BYTES) {
    throw new ImageError(`Plik jest za duży. Limit to ${DESIGN_IMAGE_MAX_MB} MB.`);
  }

  let source: HTMLImageElement;
  try {
    source = await decode(file);
  } catch {
    throw new ImageError('Nie udało się odczytać tego pliku. Może być uszkodzony.');
  }

  /* Plik wektorowy bywa zapisany z wymiarem kilkudziesięciu pikseli albo bez
     żadnego, a można go narysować w dowolnym rozmiarze. */
  const vector = file.type === 'image/svg+xml';
  const naturalWidth = source.naturalWidth || 1000;
  const naturalHeight = source.naturalHeight || 1000;
  const longest = Math.max(naturalWidth, naturalHeight);
  const scale = vector ? VECTOR_SIDE / longest : Math.min(1, MAX_SIDE / longest);
  const node = document.createElement('canvas');
  node.width = Math.max(1, Math.round(naturalWidth * scale));
  node.height = Math.max(1, Math.round(naturalHeight * scale));
  const ctx = node.getContext('2d');
  if (!ctx) throw new ImageError('Przeglądarka nie pozwala przygotować zdjęcia.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, node.width, node.height);
  URL.revokeObjectURL(source.src);

  const transparent = file.type !== 'image/jpeg' && hasTransparency(ctx, node.width, node.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    node.toBlob(resolve, transparent ? 'image/png' : 'image/jpeg', 0.93)
  );
  if (!blob) throw new ImageError('Nie udało się przygotować zdjęcia. Prosimy spróbować mniejszego pliku.');

  const imageId = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  await save(imageId, blob);
  bitmaps.set(imageId, await decode(blob));
  return { imageId, name: file.name, pxWidth: node.width, pxHeight: node.height };
}
