import { NextResponse } from 'next/server';

import { findMaterial } from '@/lib/order-files';
import { clientFileUrl } from '@/lib/storage';
import { getOrder } from '@/lib/store';

export const runtime = 'nodejs';

const HEADERS = { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' };

/**
 * GET — plik klienta z linku w karcie zamówienia w BaseLinkerze. Zamiast
 * logowania wystarcza klucz z linku, bo grafik nie ma konta w panelu sklepu.
 * Zły klucz i brak zamówienia dają tę samą odpowiedź.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ numer: string; plik: string }> }
) {
  const { numer, plik } = await params;
  const key = new URL(request.url).searchParams.get('klucz') ?? '';
  const order = await getOrder(numer);
  const material = order ? findMaterial(order, plik, key) : null;

  if (material?.text !== undefined) {
    return new NextResponse(material.text, {
      headers: { ...HEADERS, 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  const url = material?.file?.path ? await clientFileUrl(material.file.path) : null;
  if (!url) {
    return NextResponse.json(
      { error: 'Link jest nieprawidłowy albo pliku już nie ma.' },
      { status: 404, headers: HEADERS }
    );
  }
  return NextResponse.redirect(new URL(url, request.url), { status: 302, headers: HEADERS });
}
