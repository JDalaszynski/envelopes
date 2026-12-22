'use client';

import { useTrackView } from '@/components/analytics/useTrackView';
import { trackPurchase } from '@/lib/analytics';
import type { CartItem, PaymentMethod } from '@/lib/types';

/**
 * Zdarzenie `purchase` na ekranie potwierdzenia zamówienia.
 *
 * Komponent świadomie nic nie renderuje — ekran potwierdzenia jest w całości
 * serwerowy i ma taki zostać; to jedyny fragment, który musi wykonać się
 * w przeglądarce. Przed podwójnym policzeniem sprzedaży chroni
 * `markOrderPlaced()` z `lib/analytics.ts`.
 */
export function PurchaseEvent(props: {
  number: string;
  items: CartItem[];
  deliveryGross: number;
  gross: number;
  payment: PaymentMethod;
}) {
  useTrackView(true, () => trackPurchase(props));
  return null;
}
