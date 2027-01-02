import { isIndividual, needsProduction } from './pricing';
import type { Order, PaymentMethod, PaymentStatus, CartItem } from './types';

/* ── Numer zamówienia (pkt 1.8) ─────────────────────────────── */

/**
 * Alfabet losowego kodu na końcu numeru. Numer trafia na tytuł przelewu
 * i bywa dyktowany przez telefon, więc wypadają znaki łatwe do pomylenia:
 * 0 i O oraz 1 i I. Zostaje 32 znaki — tyle, ile mieści jeden bajt bez
 * obciążenia rozkładu (256 / 32 bez reszty), a to daje ponad milion kodów
 * na dzień.
 */
const ORDER_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ORDER_CODE_LENGTH = 4;

/** Cztery losowe znaki z `ORDER_CODE_ALPHABET`, np. `GD4W`. Tylko po stronie serwera. */
export function generateOrderCode(): string {
  const bytes = new Uint8Array(ORDER_CODE_LENGTH);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ORDER_CODE_ALPHABET[b % ORDER_CODE_ALPHABET.length]).join('');
}

/**
 * Składa numer w formacie ENV-RRRRMMDD-XXXX, np. ENV-20261008-GD4W.
 * `code` to losowy kod z `generateOrderCode()`; unikalność całego numeru
 * zapewnia `nextOrderNumber()` w `store.ts`.
 */
export function buildOrderNumber(date: Date, code: string): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `ENV-${y}${m}${d}-${code}`;
}

/**
 * Zamówienia sprzed 8 października 2026 mają w końcówce cztery cyfry
 * (kolejny numer z dnia, np. ENV-20260805-0147), nowe — cztery losowe znaki.
 * Wzorzec przyjmuje oba, bo stare numery nadal są w bazie i na przelewach.
 */
export const ORDER_NUMBER_PATTERN = /^ENV-\d{8}-[A-Z0-9]{4}$/;

export function isValidOrderNumber(value: string): boolean {
  return ORDER_NUMBER_PATTERN.test(value);
}

/* ── Status płatności (pkt 1.10) ────────────────────────────── */

export const PAYMENT_STATUSES: { id: PaymentStatus; label: string }[] = [
  { id: 'oczekuje', label: 'Oczekuje na wpłatę' },
  { id: 'oplacone', label: 'Opłacone' },
];

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  oczekuje: 'Oczekuje na wpłatę',
  oplacone: 'Opłacone',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  p24: 'Przelewy24 (karta lub szybki przelew)',
  blik: 'BLIK',
  przelew: 'Przelew tradycyjny (proforma)',
  faktura_odroczona: 'Faktura z odroczonym terminem płatności',
};

/**
 * Metody, które Klient może dziś wybrać w zamówieniu. Przelewy24 i BLIK
 * (obsługiwany przez tę samą bramkę) są wycofane: zostają w typie i etykietach
 * tylko dlatego, że noszą je zamówienia złożone wcześniej. W zamówieniu widać
 * je jako wyłączone, z podpisem „Niedługo wróci” (CheckoutView).
 */
export const AVAILABLE_PAYMENT_METHODS: readonly PaymentMethod[] = [
  'przelew',
  'faktura_odroczona',
];

export function isPaymentMethodAvailable(method: PaymentMethod): boolean {
  return AVAILABLE_PAYMENT_METHODS.includes(method);
}

/** Metody rozliczane przez wycofaną bramkę — dotyczy już tylko starszych zamówień */
export function isGatewayPayment(method: PaymentMethod): boolean {
  return method === 'p24' || method === 'blik';
}

/** Faktura z odroczonym terminem nie blokuje rozpoczęcia produkcji (pkt 1.12) */
export function isDeferredInvoice(method: PaymentMethod): boolean {
  return method === 'faktura_odroczona';
}

/**
 * Czy zamówienie w ogóle przechodzi przez krok akceptacji wizualizacji (pkt 1.11).
 * Koperta indywidualna go nie wymaga: klient zaakceptował projekt, dodając ją do koszyka.
 */
export function requiresVisualization(items: Pick<CartItem, 'config'>[]): boolean {
  return items.some((item) => needsProduction(item.config) && !isIndividual(item.config));
}

/** Token do akceptacji wizualizacji z poziomu e-maila, bez logowania (pkt 1.11) */
export function generateApprovalToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Zamówienie w kształcie dla klienta. Starsze dokumenty w bazie niosą jeszcze
 * dane transakcji z wycofanej bramki Przelewy24 i faktur z inFakt — służyły
 * wyłącznie księgowości sklepu, więc nie wychodzą do klienta. Tak samo ślad
 * wysyłki do BaseLinkera.
 */
export function customerView(order: Order): Order {
  const {
    p24: _p24,
    invoice: _invoice,
    invoiceTask: _invoiceTask,
    baselinker: _baselinker,
    ...rest
  } = order as Order & Record<'p24' | 'invoice' | 'invoiceTask', unknown>;
  return rest as Order;
}

/* ── Wysyłka do BaseLinkera ─────────────────────────────────── */

/**
 * Po tym czasie rozpoczęta wysyłka bez wyniku uchodzi za przerwaną i wolno ją
 * powtórzyć. Musi być dłuższy niż `maxDuration` tras, które wysyłają (60 s).
 */
const BASELINKER_SEND_TIMEOUT_MS = 2 * 60 * 1000;

/**
 * - `brak` — zamówienie nie było wysyłane
 * - `wysylanie` — wysyłka trwa
 * - `blad` — wysyłka się nie udała albo została przerwana
 * - `wplata` — zamówienie jest w BaseLinkerze, ale z innym stanem wpłaty
 * - `wyslane` — zamówienie i wpłata się zgadzają
 */
export type BaseLinkerState = 'brak' | 'wysylanie' | 'blad' | 'wplata' | 'wyslane';

export function baseLinkerState(order: Order, now = Date.now()): BaseLinkerState {
  const sync = order.baselinker;
  if (!sync) return 'brak';
  if (sync.orderId) {
    return Boolean(sync.paid) === (order.paymentStatus === 'oplacone') ? 'wyslane' : 'wplata';
  }
  if (sync.startedAt && now - Date.parse(sync.startedAt) < BASELINKER_SEND_TIMEOUT_MS) {
    return 'wysylanie';
  }
  return 'blad';
}

/* ── Dane do przelewu tradycyjnego (pkt 1.12 ścieżka B) ─────── */

export const BANK_TRANSFER_DETAILS = {
  odbiorca: 'COM2NET sp. z o.o.',
  adres: 'ul. Malwowa 36, 60-175 Poznań',
  konto: 'PL 67 1090 1346 0000 0001 4812 5370',
  bank: 'Santander Bank Polska S.A.',
};

/**
 * Dane rejestrowe i kontaktowe Sprzedawcy — jedno źródło prawdy dla stopki,
 * strony kontaktu, dokumentów prawnych, proformy PDF, e-maili i JSON-LD.
 *
 * Spółka z o.o. wpisana do KRS — na stronie i w korespondencji muszą stać
 * firma spółki, siedziba i adres, sąd rejestrowy z numerem KRS, NIP
 * i wysokość kapitału zakładowego (art. 206 § 1 KSH).
 */
export const CONTACT_DETAILS = {
  phone: '+48 695 527 166',
  phoneHref: '+48695527166',
  email: 'kontakt@envelopes.pl',
  ordersEmail: 'kontakt@envelopes.pl',
  hours: 'pon.–pt. 8:00–16:00',
  /** Firma spółki — w skrócie, do stopki, nagłówków i dokumentów */
  company: 'COM2NET sp. z o.o.',
  /** Pełna firma spółki — jak w KRS */
  companyFull: 'COM2NET spółka z ograniczoną odpowiedzialnością',
  /** Nazwa handlowa sklepu */
  brand: 'Envelopes',
  street: 'ul. Malwowa 36',
  postalCode: '60-175',
  city: 'Poznań',
  address: 'ul. Malwowa 36, 60-175 Poznań',
  krs: '0000903680',
  registryCourt:
    'Sąd Rejonowy Poznań – Nowe Miasto i Wilda w Poznaniu, VIII Wydział Gospodarczy Krajowego Rejestru Sądowego',
  shareCapital: '5 000,00 zł',
  nip: '7792527139',
  regon: '389044964',
  /**
   * Adres, pod który Klient odsyła towar przy odstąpieniu od umowy i przy
   * reklamacji. Trafia wprost do Regulaminu (§12 i §13) oraz do formularza
   * odstąpienia w PDF.
   */
  returnAddress: 'ul. Malwowa 36, 60-175 Poznań',
};

/**
 * Profile marki w serwisach społecznościowych — jedno źródło dla stopki
 * i dla `Organization.sameAs` w danych strukturalnych (`seo.ts`). Adres
 * poprawiony w jednym miejscu, a w drugim nie, rozbiłby encję marki na dwie.
 */
export const SOCIAL_PROFILES = [
  { name: 'LinkedIn', url: 'https://www.linkedin.com/company/envelopes-koperty/' },
  { name: 'Instagram', url: 'https://www.instagram.com/envelopes.pl' },
] as const;
