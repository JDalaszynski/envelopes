import type { Order } from './types';

/**
 * Dni kalendarzowe w czasie polskim. Serwer na Vercelu liczy w UTC, a wpłata
 * z 23:30 UTC należy w Polsce już do następnego dnia — dlatego dzień wpłaty
 * nie powstaje z `toISOString()`.
 */

const WARSAW = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Warsaw',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Dzień kalendarzowy w Polsce, RRRR-MM-DD. */
export function warsawDay(value: Date | string): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  const parts = Object.fromEntries(
    WARSAW.formatToParts(date).map((part) => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDay(day: string): boolean {
  if (!DAY_PATTERN.test(day)) return false;
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

/** RRRR-MM-DD → DD.MM.RRRR, czyli zapis z faktur i wyciągów. */
export function formatDay(day: string | null | undefined): string {
  if (!day || !DAY_PATTERN.test(day)) return '—';
  const [year, month, date] = day.split('-');
  return `${date}.${month}.${year}`;
}

const PAID_ACTIONS = ['Płatność potwierdzona', 'Oznaczono jako opłacone'];

/**
 * Dzień zapłaty. Starsze zamówienia nie mają pola `paidAt`, ale każde
 * potwierdzenie wpłaty zostawiło wpis w historii zmian.
 */
export function orderPaidDay(order: Order): string | null {
  if (order.paymentStatus !== 'oplacone') return null;
  const paidAt =
    order.paidAt ??
    [...order.history]
      .reverse()
      .find((item) => PAID_ACTIONS.some((action) => item.action.startsWith(action)))?.at;
  return paidAt ? warsawDay(paidAt) || null : null;
}
