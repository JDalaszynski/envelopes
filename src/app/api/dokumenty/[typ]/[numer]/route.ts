import { NextResponse } from 'next/server';

import { getOrder } from '@/lib/store';
import { buildProformaPdf } from '@/lib/documents';

export const runtime = 'nodejs';

/**
 * Dokumenty sprzedaży do pobrania (pkt 1.6, 1.12).
 *
 * Sklep podaje wyłącznie proformę — wezwanie do zapłaty, nie dokument
 * księgowy. Fakturę VAT Sprzedawca wystawia poza sklepem i przesyła
 * Klientowi e-mailem.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ typ: string; numer: string }> }
) {
  const { typ, numer } = await params;
  if (typ !== 'proforma') {
    return NextResponse.json({ error: 'Nieznany typ dokumentu.' }, { status: 404 });
  }

  const order = await getOrder(numer);
  if (!order) {
    return NextResponse.json({ error: 'Nie znaleziono zamówienia.' }, { status: 404 });
  }

  // Proforma jest dostępna z linku w e-mailu (klient może nie być zalogowany).
  const pdf = buildProformaPdf(order);
  return pdfResponse(new Uint8Array(pdf), `proforma-${order.number}.pdf`);
}

function pdfResponse(pdf: Uint8Array, filename: string) {
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'no-store',
    },
  });
}
