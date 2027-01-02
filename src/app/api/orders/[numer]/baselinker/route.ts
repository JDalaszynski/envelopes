import { NextResponse } from 'next/server';

import { claimSend, isBaseLinkerConfigured, sendClaimedOrder, syncPayment } from '@/lib/baselinker';
import { verifyRequest } from '@/lib/firebase/admin';
import { baseLinkerState } from '@/lib/orders';
import { getOrder } from '@/lib/store';
import { withFreshFileUrls } from '@/lib/storage';

export const runtime = 'nodejs';
export const maxDuration = 90;

/**
 * POST — przycisk w szczegółach zamówienia. Wysyła zamówienie, którego nie ma
 * jeszcze w BaseLinkerze, a w wysłanym wyrównuje stan wpłaty.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ numer: string }> }
) {
  const { numer } = await params;
  const user = await verifyRequest(request);
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Wymagane uprawnienia administratora.' }, { status: 403 });
  }
  if (!isBaseLinkerConfigured) {
    return NextResponse.json(
      { error: 'Brak tokenu BaseLinkera na tym środowisku (zmienna BASELINKER_TOKEN).' },
      { status: 503 }
    );
  }

  const order = await getOrder(numer);
  if (!order) {
    return NextResponse.json({ error: 'Nie znaleziono zamówienia.' }, { status: 404 });
  }

  const state = baseLinkerState(order);
  if (state === 'wyslane') return NextResponse.json({ order: await withFreshFileUrls(order) });

  if (state !== 'wplata' && !(await claimSend(numer))) {
    return NextResponse.json(
      { error: 'Wysyłka tego zamówienia już trwa. Odśwież stronę za chwilę.' },
      { status: 409 }
    );
  }

  const updated =
    state === 'wplata'
      ? await syncPayment(order)
      : await sendClaimedOrder(numer, { by: user.email ?? 'admin', firstAttempt: false });
  if (!updated) {
    return NextResponse.json({ error: 'Nie znaleziono zamówienia.' }, { status: 404 });
  }

  const error = updated.baselinker?.error;
  return NextResponse.json(
    { order: await withFreshFileUrls(updated), ...(error ? { error } : {}) },
    { status: error ? 502 : 200 }
  );
}
