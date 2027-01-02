import { NextResponse, after } from 'next/server';

import { isBaseLinkerConfigured, sendClaimedOrder, startedSync } from '@/lib/baselinker';
import { verifyRequest } from '@/lib/firebase/admin';
import { AVAILABLE_FORMATS, COLOR_MAP, isColorOrderable } from '@/lib/catalog';
import { getPricing, listOrders, nextOrderNumber, saveOrder } from '@/lib/store';
import {
  estimatedDeliveryDate,
  isIndividual,
  minimumFor,
  needsProduction,
  priceItems,
  round2,
} from '@/lib/pricing';
import { isCompleteDesign, MAX_ORDER_THUMBS_LENGTH, safeThumb } from '@/lib/individual/design';
import { buildProductName } from '@/lib/product-name';
import {
  customerView,
  generateApprovalToken,
  isDeferredInvoice,
  isPaymentMethodAvailable,
  requiresVisualization,
} from '@/lib/orders';
import { adminNewOrderEmail, orderConfirmationEmail, sendEmail } from '@/lib/brevo';
import { withFreshFileUrls } from '@/lib/storage';
import type { CartItem, EnvelopeConfig, Order, PaymentMethod } from '@/lib/types';

export const runtime = 'nodejs';
/** Obejmuje też wysyłkę do BaseLinkera, która biegnie po odpowiedzi dla klienta */
export const maxDuration = 90;

/** GET — lista zamówień: własne dla klienta, wszystkie dla roli admin. */
export async function GET(request: Request) {
  const user = await verifyRequest(request);
  const { searchParams } = new URL(request.url);

  if (!user) {
    // Gość może odpytać wyłącznie o zamówienia powiązane z jego adresem e-mail,
    // po podaniu numeru zamówienia — pełna lista wymaga zalogowania.
    const email = searchParams.get('email');
    const number = searchParams.get('numer');
    if (!email || !number) {
      return NextResponse.json({ error: 'Wymagane logowanie.' }, { status: 401 });
    }
    const orders = await listOrders({ email });
    return NextResponse.json({
      orders: orders.filter((o) => o.number === number).map(customerView),
    });
  }

  const isAdmin = user.role === 'admin';
  const orders = await listOrders({
    ...(isAdmin ? {} : { userId: user.uid }),
    paymentStatus: searchParams.get('platnosc') ?? undefined,
    from: searchParams.get('od') ?? undefined,
    to: searchParams.get('do') ?? undefined,
    search: searchParams.get('szukaj') ?? undefined,
  });

  // Klient zalogowany widzi też zamówienia złożone wcześniej jako gość
  // na ten sam adres e-mail.
  if (!isAdmin && user.email) {
    const byEmail = await listOrders({ email: user.email });
    const merged = new Map(orders.map((o) => [o.number, o]));
    byEmail.forEach((o) => merged.set(o.number, o));
    return NextResponse.json({
      orders: [...merged.values()]
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
        .map(customerView),
    });
  }

  return NextResponse.json({ orders: isAdmin ? orders : orders.map(customerView) });
}

interface CreateOrderBody {
  items: { config: EnvelopeConfig }[];
  customer: Order['customer'];
  delivery: Order['delivery'];
  paymentMethod: PaymentMethod;
  marketingConsent?: boolean;
}

/**
 * POST — złożenie zamówienia.
 *
 * Całość biegnie w `try`, bo nieobsłużony wyjątek w trasie kończy się
 * odpowiedzią 500 z pustym ciałem, a przeglądarka pokazuje wtedy klientowi
 * surowy błąd parsowania JSON zamiast komunikatu sklepu. Przyczynę zapisujemy
 * w logu serwera pod sygnaturą, którą dostaje też klient.
 */
export async function POST(request: Request) {
  try {
    return await createOrder(request);
  } catch (error) {
    const reference = `ERR-${Date.now().toString(36).toUpperCase()}`;
    console.error(`[Zamówienie ${reference}] Nieobsłużony błąd trasy:`, error);
    return NextResponse.json(
      {
        error:
          'Nie udało się zapisać zamówienia. Prosimy spróbować ponownie lub skontaktować się ze sklepem.',
        reference,
      },
      { status: 500 }
    );
  }
}

async function createOrder(request: Request) {
  const user = await verifyRequest(request);
  const body = (await request.json()) as CreateOrderBody;

  if (!body.items?.length) {
    return NextResponse.json({ error: 'Koszyk jest pusty.' }, { status: 400 });
  }
  if (!body.customer?.email) {
    return NextResponse.json({ error: 'Brak adresu e-mail zamawiającego.' }, { status: 400 });
  }
  if (!isPaymentMethodAvailable(body.paymentMethod)) {
    return NextResponse.json(
      { error: 'Wybrana metoda płatności jest niedostępna. Wybierz przelew tradycyjny.' },
      { status: 400 }
    );
  }

  /* Paleta zależy od formatu, a konfigurator pilnuje tego tylko w przeglądarce.
     Bez tej zapory przeszłaby Matcha w C6, a nieznany format policzyłby się
     po 0 zł, bo `calculatePrice()` nie ma dla niego stawki. */
  const unavailable = body.items.find(
    ({ config }) =>
      !AVAILABLE_FORMATS.some((format) => format.id === config?.format) ||
      !isColorOrderable(config.color, config.format)
  );
  if (unavailable) {
    const { format, color } = unavailable.config ?? {};
    return NextResponse.json(
      {
        error: `Koperty ${format ?? ''} w kolorze ${COLOR_MAP[color]?.name ?? color ?? ''} nie da się dziś zamówić. Prosimy usunąć ją z koszyka i wybrać inny format albo kolor.`,
      },
      { status: 400 }
    );
  }

  /* Koperta indywidualna idzie do druku bez akceptacji, więc musi przyjść
     z gotowym plikiem. Bez tego pole `design` pozwalałoby też ominąć minimum
     10 sztuk zwykłej koperty. */
  if (body.items.some(({ config }) => isIndividual(config) && !isCompleteDesign(config))) {
    return NextResponse.json(
      {
        error:
          'Jeden z projektów koperty indywidualnej jest niekompletny. Prosimy otworzyć go z koszyka i zapisać jeszcze raz.',
      },
      { status: 400 }
    );
  }

  const pricing = await getPricing();

  /* Tryb wysyłki normalizujemy dla całego zamówienia:
     — ekspres dotyczy całej przesyłki, więc obejmuje wszystkie pozycje albo żadnej,
     — zamówienie bez nadruku i personalizacji nie przechodzi przez produkcję,
       więc nie ma czego przyspieszać: dopłaty ekspresowej nie naliczamy. */
  const orderNeedsProduction = body.items.some((entry) => needsProduction(entry.config));
  const orderSpeed =
    orderNeedsProduction && body.items.some((entry) => entry.config.shippingSpeed === 'ekspres')
      ? 'ekspres'
      : 'standard';

  // Ceny liczymy zawsze po stronie serwera — wartości przysłane przez
  // klienta są ignorowane.
  let thumbsLength = 0;
  const configs = body.items.map(({ config }) => {
    const next = { ...config, shippingSpeed: orderSpeed } as EnvelopeConfig;
    if (next.design) {
      const { thumb, ...design } = next.design;
      const safe = safeThumb(thumb);
      thumbsLength += safe?.length ?? 0;
      next.design =
        safe && thumbsLength <= MAX_ORDER_THUMBS_LENGTH ? { ...design, thumb: safe } : design;
    }
    return next;
  });
  const prices = priceItems(configs, pricing);
  const items: CartItem[] = configs.map((config, index) => ({
    id: `it-${Date.now().toString(36)}-${index}`,
    config,
    name: buildProductName(config),
    price: prices[index],
    addedAt: new Date().toISOString(),
  }));

  /* Próg obejmuje każdą pozycję: idącą do produkcji (także samą
     personalizację i sam nadruk na zamknięciu) oraz gładką. Wcześniej
     sprawdzaliśmy tylko nadruk z przodu, więc ominięcie konfiguratora
     pozwalało zamówić pojedynczą kopertę z adresem; koperta gładka nie miała
     progu do 12 października 2026. Koszyk zapisany przed tą datą może nieść
     pozycję poniżej minimum — `CartView` zatrzymuje ją wcześniej, a tu stoi
     ostatnia zapora. */
  const minimumViolation = items.find(
    (item) => item.price.quantity < minimumFor(item.config, pricing)
  );
  if (minimumViolation) {
    return NextResponse.json(
      {
        error: isIndividual(minimumViolation.config)
          ? 'Koperta indywidualna musi mieć co najmniej 1 sztukę.'
          : needsProduction(minimumViolation.config)
          ? `Minimalna ilość dla koperty z nadrukiem lub personalizacją to ${pricing.moqWithPrint} szt.`
          : `Minimalna ilość dla koperty bez nadruku to ${pricing.moqWithoutPrint} szt.`,
      },
      { status: 400 }
    );
  }

  const itemsGross = round2(items.reduce((sum, item) => sum + item.price.gross, 0));
  const deliveryGross = pricing.delivery[body.delivery?.method ?? 'kurier'];
  const gross = round2(itemsGross + deliveryGross);
  const net = round2(gross / (1 + pricing.vatRate));

  const now = new Date();
  const number = await nextOrderNumber(now);
  const needsVisualization = requiresVisualization(items);
  // Termin zależy od produkcji, nie od akceptacji: koperta indywidualna nie ma
  // wizualizacji do zatwierdzenia, a i tak przechodzi przez drukarnię.

  const dueDate = new Date(now);
  dueDate.setDate(dueDate.getDate() + 14);

  /* Koszyk żyje w przeglądarce dłużej niż adresy plików, a e-mail do sklepu
     pobiera z nich załączniki, więc podpisujemy je na nowo. */
  const order: Order = await withFreshFileUrls({
    number,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    userId: user?.uid ?? null,
    customer: body.customer,
    delivery: { ...body.delivery, cost: deliveryGross },
    items,
    totals: {
      itemsGross,
      deliveryGross,
      gross,
      net,
      vat: round2(gross - net),
    },
    paymentMethod: body.paymentMethod,
    paymentStatus: 'oczekuje',
    paymentDueDate: isDeferredInvoice(body.paymentMethod) ? dueDate.toISOString() : null,
    requiresVisualization: needsVisualization,
    visualizationStatus: 'brak',
    visualizations: [],
    approvalToken: generateApprovalToken(),
    estimatedDelivery: estimatedDeliveryDate(
      { speed: orderSpeed, requiresProduction: orderNeedsProduction },
      pricing,
      now
    ).toISOString(),
    trackingNumber: null,
    marketingConsent: Boolean(body.marketingConsent),
    history: [{ at: now.toISOString(), by: 'system', action: 'Zamówienie złożone' }],
    // Blokada wysyłki od pierwszego zapisu, żeby przycisk w panelu nie wysłał
    // zamówienia drugi raz, zanim skończy to `after()`
    ...(isBaseLinkerConfigured ? { baselinker: startedSync() } : {}),
  });

  await saveOrder(order);

  // BaseLinker dostaje zamówienie dopiero po odpowiedzi dla klienta, więc jego
  // awaria nie opóźnia ani nie blokuje zakupu. Nieudaną wysyłkę widać w panelu.
  if (isBaseLinkerConfigured) {
    after(() => sendClaimedOrder(number, { by: 'system', firstAttempt: true }));
  }

  // Zawsze wysyłamy powiadomienie do obsługi sklepu o nowym zamówieniu.
  // Nie czekamy na webhook, aby sklep wiedział o każdym rozpoczętym zamówieniu.
  // Wynik wysyłki zapisujemy w historii zamówienia — inaczej awaria Brevo
  // (np. brak klucza API na środowisku) przechodzi bez śladu.
  const adminEmailResult = await sendEmail(await adminNewOrderEmail(order));
  order.history.push({
    at: new Date().toISOString(),
    by: 'system',
    action: adminEmailResult.sent
      ? 'Wysłano powiadomienie e-mail do sklepu'
      : 'Błąd wysyłki powiadomienia e-mail do sklepu',
    ...(adminEmailResult.reason ? { detail: adminEmailResult.reason } : {}),
  });

  // E-mail potwierdzający — treść zależna od metody płatności (pkt 1.12).
  const confirmationResult = await sendEmail(orderConfirmationEmail(order));
  order.history.push({
    at: new Date().toISOString(),
    by: 'system',
    action: confirmationResult.sent
      ? 'Wysłano e-mail z potwierdzeniem zamówienia do klienta'
      : 'Błąd wysyłki e-maila z potwierdzeniem zamówienia do klienta',
    ...(confirmationResult.reason ? { detail: confirmationResult.reason } : {}),
  });

  await saveOrder(order);

  return NextResponse.json({ order: customerView(order) });
}
