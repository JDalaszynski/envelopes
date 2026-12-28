import 'server-only';

import { COLOR_MAP, personalizationScope } from './catalog';
import { orderPaidDay } from './dates';
import { itemMaterials, materialUrl } from './order-files';
import { baseLinkerState } from './orders';
import { DEFAULT_PRICING, leadTimeDays, needsProduction, plural } from './pricing';
import { printSides } from './print-sides';
import { SITE_URL } from './seo';
import { getOrder, mutateOrder } from './store';
import type { BaseLinkerSync, CartItem, Order, PaymentMethod } from './types';

/**
 * BaseLinker (Base) — kopia zamówienia do obsługi: grafik, druk, wysyłka.
 * Źródłem prawdy zostaje sklep, dane płyną tylko w jedną stronę.
 *
 * `addOrder` nie rozpoznaje powtórek: drugie wywołanie tworzy drugie
 * zamówienie. Dlatego wysyłkę poprzedza blokada w zamówieniu (`startedAt`),
 * a każda próba poza pierwszą najpierw szuka w BaseLinkerze numeru `ENV-…`.
 *
 * Dokumentacja i limity długości pól: https://api.baselinker.com/
 */

const API_URL = 'https://api.baselinker.com/connector.php';
const TOKEN = process.env.BASELINKER_TOKEN?.trim();
const TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 3_000;

export const isBaseLinkerConfigured = Boolean(TOKEN);

/**
 * Nazwy z panelu BaseLinkera. Numery różnią się między kontami, więc sklep
 * odczytuje je z konta, do którego należy token (`readAccount()`).
 */
const STATUS_NEW = 'Nowe zamówienia';
const SOURCE_ENVELOPES = 'envelopes.pl';
const FIELD_DEADLINE = 'Termin / Druk';
const FIELD_PROJECT = 'Projekt / Poprawki';

/* ── Klient API ─────────────────────────────────────────────── */

class BaseLinkerError extends Error {
  constructor(
    message: string,
    /** Brak odpowiedzi — nie wiadomo, czy BaseLinker wykonał polecenie */
    readonly unanswered: boolean
  ) {
    super(message);
  }
}

async function call<T>(method: string, parameters: object): Promise<T> {
  let json: { status?: string; error_code?: string; error_message?: string };
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'X-BLToken': TOKEN as string },
      body: new URLSearchParams({ method, parameters: JSON.stringify(parameters) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    json = await res.json();
  } catch (error) {
    console.error(`[BaseLinker] ${method}: brak odpowiedzi`, error);
    throw new BaseLinkerError('BaseLinker nie odpowiedział.', true);
  }

  if (json?.status === 'SUCCESS') return json as T;
  if (json?.status === 'ERROR') {
    console.error(`[BaseLinker] ${method}: ${json.error_code} ${json.error_message}`);
    throw new BaseLinkerError(`${json.error_message} (${json.error_code})`, false);
  }
  console.error(`[BaseLinker] ${method}: niezrozumiała odpowiedź`, json);
  throw new BaseLinkerError('BaseLinker odpowiedział w nieznany sposób.', true);
}

/* ── Ustawienia konta ───────────────────────────────────────── */

interface Account {
  statusId: number;
  sourceId: number;
  /** Numery pól dodatkowych; `null`, gdy pola nie ma albo nie przyjmuje tekstu */
  deadlineField: string | null;
  projectField: string | null;
  warning: string | null;
}

/** „Termin / Druk” i „termin/druk” to ta sama nazwa */
const sameName = (a: string, b: string): boolean =>
  a.replace(/\s/g, '').toLowerCase() === b.replace(/\s/g, '').toLowerCase();

const listNames = (names: string[]): string => names.join(', ') || 'brak';

/** Typy pól, do których nie da się wpisać dowolnego tekstu */
const NON_TEXT_FIELDS = ['number', 'select', 'checkbox', 'radio', 'date', 'file'];

/**
 * Brak źródła „envelopes.pl” zatrzymuje wysyłkę: najpewniej token należy do
 * innego konta, a dane klientów nie mogą tam trafić. Brak pola dodatkowego
 * daje tylko ostrzeżenie, bo zamówienie jest bez niego kompletne.
 */
async function readAccount(): Promise<Account> {
  const [sourceList, statusList, fieldList] = await Promise.all([
    call<{ sources: { personal?: Record<string, string> } }>('getOrderSources', {}),
    call<{ statuses: { id: number; name: string }[] }>('getOrderStatusList', {}),
    call<{
      extra_fields: { extra_field_id: number; name: string; editor_type?: string }[];
    }>('getOrderExtraFields', {}),
  ]);

  const sources = Object.entries(sourceList.sources?.personal ?? {});
  const source = sources.find(([, name]) => sameName(name, SOURCE_ENVELOPES));
  if (!source) {
    throw new BaseLinkerError(
      `Konto, do którego należy token, nie ma źródła zamówień „${SOURCE_ENVELOPES}” (są: ${listNames(sources.map(([, name]) => name))}). Sprawdź, czy token jest z konta COM2NET.`,
      false
    );
  }

  const statuses = Object.values(statusList.statuses ?? []);
  const status = statuses.find((entry) => sameName(entry.name, STATUS_NEW));
  if (!status) {
    throw new BaseLinkerError(
      `Konto nie ma statusu „${STATUS_NEW}” (są: ${listNames(statuses.map((entry) => entry.name))}).`,
      false
    );
  }

  const fields = Object.values(fieldList.extra_fields ?? []);
  const problems: string[] = [];
  const fieldId = (name: string): string | null => {
    const field = fields.find((entry) => sameName(entry.name, name));
    if (field && !NON_TEXT_FIELDS.includes(field.editor_type ?? 'text')) {
      return String(field.extra_field_id);
    }
    problems.push(field ? `pole „${name}” nie jest polem tekstowym` : `nie ma pola „${name}”`);
    return null;
  };
  const deadlineField = fieldId(FIELD_DEADLINE);
  const projectField = fieldId(FIELD_PROJECT);

  return {
    statusId: status.id,
    sourceId: Number(source[0]),
    deadlineField,
    projectField,
    warning: problems.length
      ? `W BaseLinkerze ${problems.join(' i ')}, więc te dane nie przeszły. Pola na koncie: ${listNames(fields.map((entry) => entry.name))}.`
      : null,
  };
}

/* ── Zamówienie w kształcie BaseLinkera ─────────────────────── */

/** Nazwy mieszczą się w limicie 30 znaków; etykiety ze sklepu są dłuższe */
const PAYMENT_METHOD_NAME: Record<PaymentMethod, string> = {
  przelew: 'Przelew tradycyjny (proforma)',
  faktura_odroczona: 'Faktura odroczona 14 dni',
  p24: 'Przelewy24',
  blik: 'BLIK',
};

function cut(value: string | undefined, max: number): string {
  const chars = [...(value ?? '').trim()];
  return chars.length <= max ? chars.join('') : `${chars.slice(0, max - 1).join('')}…`;
}

const unix = (iso: string): number => Math.floor(Date.parse(iso) / 1000);

/**
 * Cechy pozycji dla produkcji. Krótko, bo według doświadczeń z innego konta
 * BaseLinker kasuje opis dłuższy niż ok. 335 znaków, bez zgłoszenia błędu.
 */
function itemAttributes(item: CartItem): string {
  const { config } = item;
  const sides = printSides(config).map((side) => (side.side === 'przod' ? 'przód' : 'zamknięcie'));
  return cut(
    [
      `Format: ${config.format}`,
      `Kolor: ${COLOR_MAP[config.color]?.name ?? config.color}`,
      `Nadruk: ${sides.join(' i ') || 'brak'}`,
      `Personalizacja: ${
        config.personalization
          ? personalizationScope(config.personalizationScope).label.toLowerCase()
          : 'brak'
      }`,
    ].join('; '),
    300
  );
}

function deadline(order: Order): string {
  const requiresProduction = order.items.some((item) => needsProduction(item.config));
  const speed = order.items.some((item) => item.config.shippingSpeed === 'ekspres')
    ? 'ekspres'
    : 'standard';
  const days = leadTimeDays({ speed, requiresProduction });
  const mode = !requiresProduction ? 'Z magazynu' : speed === 'ekspres' ? 'EKSPRES' : 'Standard';
  return `${mode}: ${days} ${plural(days, 'dzień roboczy', 'dni robocze', 'dni roboczych')}`;
}

/** Uwagi klienta do nadruku — zamówienie nie ma osobnego pola na komentarz */
function buyerComments(order: Order): string {
  const notes = order.items.flatMap((item, index) =>
    printSides(item.config)
      .filter((side) => side.notes)
      .map((side) => `Poz. ${index + 1}, ${side.label.toLowerCase()}: ${side.notes}`)
  );
  return cut(notes.join('\n'), 510);
}

/**
 * Linki do plików dla grafika. Rozdziela je „ | ”, a nie nowa linia, żeby pole
 * jednowierszowe ich nie skleiło.
 */
function projectMaterials(order: Order): string {
  return order.items
    .flatMap((item, index) => {
      if (!needsProduction(item.config)) return [];
      const materials = itemMaterials(item, index);
      if (materials.length === 0) return [`Poz. ${index + 1}: brak plików`];
      return materials.map(
        (material) =>
          `Poz. ${index + 1}, ${material.label}: ${cut(material.name, 40)} ${materialUrl(order, material.id)}`
      );
    })
    .join(' | ');
}

/** Parametry `addOrder`. Kwoty brutto, limity długości z dokumentacji API. */
function buildOrderParameters(order: Order, account: Account) {
  const { customer, delivery } = order;
  const fullName = `${customer.imie ?? ''} ${customer.nazwisko ?? ''}`.trim();
  const company = customer.isCompany ? customer.firma : '';
  const point = delivery.method === 'paczkomat' ? delivery.point : null;
  /* Główny adres w sklepie to adres faktury; dostawa ma własny tylko wtedy,
     gdy klient zaznaczył inny. */
  const shipTo = customer.deliveryDifferent
    ? {
        name: customer.deliveryImieNazwisko?.trim() || fullName,
        street: customer.deliveryUlica,
        postcode: customer.deliveryKodPocztowy,
        city: customer.deliveryMiasto,
      }
    : {
        name: fullName,
        street: customer.ulica,
        postcode: customer.kodPocztowy,
        city: customer.miasto,
      };

  return {
    order_status_id: account.statusId,
    custom_source_id: account.sourceId,
    date_add: unix(order.createdAt),
    currency: 'PLN',
    payment_method: PAYMENT_METHOD_NAME[order.paymentMethod],
    payment_method_cod: false,
    paid: order.paymentStatus === 'oplacone',
    user_comments: buyerComments(order),
    // Termin jest potrzebny do pracy, więc bez swojego pola trafia do uwag
    admin_comments: cut(
      `${account.deadlineField ? '' : `${deadline(order)}. `}Panel sklepu: ${SITE_URL}/admin/zamowienia/${order.number}`,
      200
    ),
    extra_field_1: order.number,
    email: cut(customer.email, 150),
    phone: cut(customer.telefon, 100),

    delivery_method: point ? 'Paczkomat InPost' : 'Kurier',
    delivery_price: order.totals.deliveryGross,
    delivery_fullname: cut(shipTo.name, 156),
    delivery_company: cut(company, 156),
    delivery_address: cut(shipTo.street, 156),
    delivery_postcode: cut(shipTo.postcode, 100),
    delivery_city: cut(shipTo.city, 100),
    delivery_country_code: 'PL',
    ...(point
      ? {
          delivery_point_id: cut(point.name, 40),
          delivery_point_name: cut(point.name, 100),
          delivery_point_address: cut(point.address, 100),
          delivery_point_postcode: cut(point.postCode, 100),
          delivery_point_city: cut(point.city, 100),
        }
      : {}),

    invoice_fullname: cut(fullName, 500),
    invoice_company: cut(company, 500),
    invoice_nip: cut(customer.isCompany ? customer.nip : '', 100),
    invoice_address: cut(customer.ulica, 500),
    invoice_postcode: cut(customer.kodPocztowy, 20),
    invoice_city: cut(customer.miasto, 100),
    invoice_country_code: 'PL',
    // §10 Regulaminu: fakturę VAT dostaje każde zamówienie, także bez NIP-u
    want_invoice: true,

    custom_extra_fields: {
      ...(account.deadlineField ? { [account.deadlineField]: deadline(order) } : {}),
      ...(account.projectField ? { [account.projectField]: projectMaterials(order) } : {}),
    },
    products: order.items.map((item) => ({
      name: item.name,
      attributes: itemAttributes(item),
      price_brutto: item.price.unitTotal,
      tax_rate: Math.round(DEFAULT_PRICING.vatRate * 100),
      quantity: item.price.quantity,
    })),
  };
}

/* ── Wysyłka ────────────────────────────────────────────────── */

type RemoteOrder = Pick<BaseLinkerSync, 'warning'> & { orderId: number; paid: boolean };

/** Szuka zamówienia, które dotarło mimo braku odpowiedzi na `addOrder`. */
async function findRemoteOrder(order: Order): Promise<RemoteOrder | null> {
  const { orders } = await call<{
    orders: { order_id: number; extra_field_1?: string; payment_done?: number }[];
  }>('getOrders', {
    date_from: unix(order.createdAt) - 3600,
    filter_email: order.customer.email,
    get_unconfirmed_orders: true,
  });
  const match = orders.find((remote) => remote.extra_field_1 === order.number);
  return match
    ? { orderId: Number(match.order_id), paid: Number(match.payment_done) > 0 }
    : null;
}

async function createRemoteOrder(order: Order): Promise<RemoteOrder> {
  const account = await readAccount();
  const parameters = buildOrderParameters(order, account);
  const { order_id } = await call<{ order_id: number }>('addOrder', parameters);
  return { orderId: Number(order_id), paid: parameters.paid, warning: account.warning };
}

/** Początkowy ślad wysyłki: blokada, dopóki nie ma wyniku. */
export function startedSync(): BaseLinkerSync {
  return { orderId: null, startedAt: new Date().toISOString() };
}

/** Zajmuje wysyłkę dla przycisku w panelu. `false` — już trwa albo jest zrobiona. */
export async function claimSend(number: string): Promise<boolean> {
  let claimed = false;
  await mutateOrder(number, (order) => {
    const state = baseLinkerState(order);
    claimed = state === 'brak' || state === 'blad';
    return claimed ? { baselinker: startedSync() } : null;
  });
  return claimed;
}

/**
 * Wysyła zamówienie, dla którego wysyłka jest już zajęta (`startedSync()`
 * albo `claimSend()`), i zapisuje wynik. Nie rzuca wyjątków z API — błąd
 * zostaje w zamówieniu i widać go w panelu.
 */
export async function sendClaimedOrder(
  number: string,
  { by, firstAttempt }: { by: string; firstAttempt: boolean }
): Promise<Order | null> {
  const order = await getOrder(number);
  if (!order) return null;

  let result: BaseLinkerSync;
  try {
    const remote = await sendWithRetry(order, firstAttempt);
    result = { ...remote, sentAt: new Date().toISOString(), sentBy: by };
  } catch (error) {
    if (!(error instanceof BaseLinkerError)) console.error('[BaseLinker] Błąd wysyłki:', error);
    result = {
      orderId: null,
      error: error instanceof BaseLinkerError ? error.message : 'Nie udało się przygotować zamówienia.',
    };
  }

  const saved = await mutateOrder(number, () => ({ baselinker: result }));
  if (!saved && result.orderId) {
    console.warn(
      `[BaseLinker] ${number} usunięto ze sklepu w trakcie wysyłki; w BaseLinkerze zostało ${result.orderId}`
    );
  }
  return saved;
}

/** Jedna ponowna próba, wyłącznie przy braku odpowiedzi. */
async function sendWithRetry(order: Order, firstAttempt: boolean): Promise<RemoteOrder> {
  try {
    if (!firstAttempt) {
      const existing = await findRemoteOrder(order);
      if (existing) return existing;
    }
    return await createRemoteOrder(order);
  } catch (error) {
    if (!(error instanceof BaseLinkerError && error.unanswered)) throw error;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return (await findRemoteOrder(order)) ?? (await createRemoteOrder(order));
  }
}

/**
 * Przenosi stan wpłaty na zamówienie, które jest już w BaseLinkerze.
 * `setOrderPayment` ustawia kwotę, a nie dodaje, więc powtórka nie szkodzi.
 */
export async function syncPayment(order: Order): Promise<Order> {
  const sync = order.baselinker;
  if (!sync?.orderId) return order;

  const paid = order.paymentStatus === 'oplacone';
  const paidDay = orderPaidDay(order);
  const paidAt = order.paidAt ?? (paidDay ? `${paidDay}T12:00:00.000Z` : null);
  let error: string | null = null;
  try {
    await call('setOrderPayment', {
      order_id: sync.orderId,
      payment_done: paid ? order.totals.gross : 0,
      payment_date: unix(paidAt ?? new Date().toISOString()),
      payment_comment: paid ? 'Wpłata potwierdzona w sklepie' : 'Cofnięto wpłatę w sklepie',
    });
  } catch (cause) {
    error = cause instanceof BaseLinkerError ? cause.message : 'Nie udało się przekazać wpłaty.';
  }

  const saved = await mutateOrder(order.number, (current) =>
    current.baselinker
      ? { baselinker: { ...current.baselinker, error, ...(error ? {} : { paid }) } }
      : null
  );
  return saved ?? order;
}
