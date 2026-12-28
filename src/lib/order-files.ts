import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

import { personalizationScope } from './catalog';
import { printSides } from './print-sides';
import { SITE_URL } from './seo';
import type { CartItem, Order, UploadedFile } from './types';

/**
 * Stałe linki do materiałów klienta dla osób pracujących poza panelem sklepu
 * (karta zamówienia w BaseLinkerze). Adres zapisany w zamówieniu wygasa po
 * 7 dniach, więc link prowadzi do `/api/orders/[numer]/pliki/[plik]`, a ta
 * trasa za każdym razem wystawia świeży adres.
 *
 * Klucz w linku jest podpisem HMAC na tokenie zamówienia: otwiera tylko ten
 * jeden plik i nie zdradza tokenu, którym akceptuje się projekt.
 */

export interface OrderMaterial {
  id: string;
  /** Do czego służy, np. „Nadruk na przodzie” */
  label: string;
  name: string;
  file?: UploadedFile;
  /** Treść personalizacji wpisana ręcznie — podajemy ją jako plik tekstowy */
  text?: string;
}

export function itemMaterials(item: CartItem, index: number): OrderMaterial[] {
  const { config } = item;
  const materials: OrderMaterial[] = printSides(config).flatMap((side) =>
    side.files
      .filter((file) => file.path)
      .map((file) => ({ id: file.id, label: side.label, name: file.name, file }))
  );

  if (config.personalization) {
    const label = `Personalizacja (${personalizationScope(config.personalizationScope).label.toLowerCase()})`;
    if (config.personalizationFile?.path) {
      const file = config.personalizationFile;
      materials.push({ id: file.id, label, name: file.name, file });
    }
    if (config.personalizationText?.trim()) {
      const id = `tekst-${index + 1}`;
      materials.push({ id, label, name: `${id}.txt`, text: config.personalizationText });
    }
  }
  return materials;
}

function materialKey(order: Order, id: string): string {
  return createHmac('sha256', order.approvalToken).update(`plik:${id}`).digest('hex').slice(0, 32);
}

export function materialUrl(order: Order, id: string): string {
  return `${SITE_URL}/api/orders/${order.number}/pliki/${encodeURIComponent(id)}?klucz=${materialKey(order, id)}`;
}

/** Materiał wskazany linkiem albo `null`, gdy klucz się nie zgadza. */
export function findMaterial(order: Order, id: string, key: string): OrderMaterial | null {
  const expected = Buffer.from(materialKey(order, id));
  const given = Buffer.from(key);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return order.items.flatMap(itemMaterials).find((material) => material.id === id) ?? null;
}
