import { COLOR_MAP } from './catalog';
import { colorSku } from './seo';
import type { CartItem, EnvelopeConfig, PaymentMethod, PriceBreakdown, ShippingSpeed } from './types';

/**
 * Warstwa pomiarowa GA4 — odsłony i zdarzenia całej ścieżki zakupowej.
 *
 * Spis zdarzeń z parametrami i miejscem wywołania stoi w README, w sekcji
 * „Analityka". Nowe zdarzenie dopisujemy tu, tam i — jeśli niesie nowy
 * parametr — w wymiarach niestandardowych GA4, bo bez wymiaru parametr
 * dociera do usługi, ale nie da się go pokazać w żadnym raporcie.
 *
 * **Nazwy zarezerwowane przez GA4** (`view_item`, `add_to_cart`, `view_cart`,
 * `begin_checkout`, `add_shipping_info`, `add_payment_info`, `purchase`,
 * `generate_lead`) wchodzą do gotowych raportów e-commerce bez konfiguracji.
 * Własne nazwy dostały tylko kroki, których standard nie przewiduje.
 *
 * **Zgoda jest warunkiem wysyłki.** `track()` milczy, dopóki `Analytics` nie
 * potwierdzi zgody analitycznej z banera. Wycofanie zgody zamyka wysyłkę
 * natychmiast — razem ze zdarzeniami, które `gtag` wysyła sam z siebie.
 *
 * **Do GA4 nie trafiają dane klientów.** W parametrach są wyłącznie nazwy
 * kroków, wariantów i pól formularza, nigdy ich zawartość. Adresy stron
 * przechodzą przez `publicUrl()`, bo część z nich niesie e-mail, numer
 * zamówienia albo cały koszyk.
 */

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

/** Waluta sklepu — jedna dla całego serwisu, tak jak w danych strukturalnych. */
const CURRENCY = 'PLN';

/* ── Stan pomiaru ───────────────────────────────────────────── */

/** Domyślnie `false` — przed decyzją w banerze nie wychodzi nic. */
let analyticsAllowed = false;
/** `gtag('config')` wykonujemy raz na wczytanie dokumentu. */
let configured = false;
/** Ostatnio przekazana zgoda reklamowa — `null`, gdy jeszcze żadna. */
let marketingSent: boolean | null = null;
/** Adres ostatniej policzonej odsłony, już oczyszczony. */
let lastLocation: string | null = null;
let lastPathname: string | null = null;
/** Zdarzenia wstrzymane do chwili, gdy nowa strona ma tytuł; `null` — nic nie czeka. */
let held: (() => void)[] | null = null;
/** Zdarzenia „ekran jest widoczny", które czekają na zgodę. */
const waiting = new Set<() => void>();

/**
 * Trasy poza pomiarem: panel właściciela zawyżałby ruch, a adres akceptacji
 * zawiera token dający dostęp do projektu klienta.
 */
const UNMEASURED = /^\/(admin|akceptacja)(\/|$)/;

export function isMeasuredPath(pathname: string): boolean {
  return !UNMEASURED.test(pathname);
}

/**
 * Parametry, które nie mogą opuścić serwisu: `k` to spakowany koszyk razem
 * z treścią personalizacji, `email` i `zamowienie` wskazują konkretną osobę.
 */
const PRIVATE_PARAMS = ['k', 'email', 'zamowienie'];

/**
 * Adres strony w postaci, którą wolno wysłać do GA4.
 *
 * Numer zamówienia znika ze ścieżki, bo ekran potwierdzenia otwiera się
 * każdemu, kto zna adres. Przy okazji raport stron pokazuje jeden wiersz
 * „potwierdzenie", a nie osobny dla każdego zamówienia. Parametry kampanii
 * (`utm_*`, `gclid`) zostają — z nich GA4 odczytuje źródło wizyty.
 */
export function publicUrl(href: string): string {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return '';
  }
  if (url.origin !== window.location.origin) return href;
  for (const name of PRIVATE_PARAMS) url.searchParams.delete(name);
  url.pathname = url.pathname
    .replace(/^\/zamowienie\/potwierdzenie\/[^/]+/, '/zamowienie/potwierdzenie')
    .replace(/^\/zamowienia\/[^/]+/, '/zamowienia/szczegoly');
  url.hash = '';
  return url.toString();
}

/** Grupa treści GA4 (`content_group`) — ruch według rodzaju strony. */
function contentGroup(pathname: string): string {
  if (pathname === '/') return 'Strona główna';
  if (pathname.startsWith('/zamowienie/potwierdzenie')) return 'Potwierdzenie zamówienia';
  if (pathname.startsWith('/zamowienie')) return 'Zamówienie';
  if (pathname.startsWith('/koszyk')) return 'Koszyk';
  if (pathname.startsWith('/koperty/')) return 'Strona koloru';
  if (pathname.startsWith('/koperty-')) return 'Strona ofertowa';
  if (pathname.startsWith('/blog')) return 'Blog';
  if (/^\/(profil|zamowienia|logowanie|rejestracja)/.test(pathname)) return 'Konto klienta';
  return 'Informacje';
}

/**
 * Włącza pomiar i liczy odsłonę bieżącej strony. Wywoływane przez `Analytics`
 * po każdej zmianie adresu i po każdej decyzji w banerze.
 *
 * Kolejka `dataLayer` powstaje tutaj, a nie w skrypcie Google: zdarzenia
 * z pierwszych chwil wizyty czekają w niej na wczytanie `gtag.js`, zamiast
 * przepadać.
 */
export function startAnalytics(measurementId: string, marketing: boolean): void {
  setDisabled(measurementId, false);
  window.dataLayer ??= [];
  window.gtag ??= function gtag() {
    /* `gtag.js` rozpoznaje polecenia po obiekcie `arguments` — zwykła tablica
       zostałaby po cichu zignorowana. */
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };

  /* Skrypt wczytuje się dopiero po zgodzie analitycznej, więc ta kategoria
     jest tu zawsze przyznana. Reklamowe idą za osobnym wyborem w banerze. */
  if (marketingSent !== marketing) {
    const ads = marketing ? 'granted' : 'denied';
    window.gtag('consent', configured ? 'update' : 'default', {
      analytics_storage: 'granted',
      ad_storage: ads,
      ad_user_data: ads,
      ad_personalization: ads,
    });
    marketingSent = marketing;
  }

  if (!configured) {
    configured = true;
    window.gtag('js', new Date());
    window.gtag('config', measurementId, { send_page_view: false });
  }

  analyticsAllowed = true;
  trackPageView();

  for (const send of [...waiting]) send();
  waiting.clear();
}

/** Zamyka pomiar: brak zgody, jej wycofanie albo trasa spoza pomiaru. */
export function stopAnalytics(measurementId: string, options: { clearCookies: boolean }): void {
  analyticsAllowed = false;
  lastPathname = null;
  held = null;
  /* Usunięcie `<Script>` nie usuwa `gtag` z pamięci wczytanej strony. Ta flaga
     to oficjalny wyłącznik — zatrzymuje też zdarzenia automatyczne. */
  setDisabled(measurementId, true);
  if (options.clearCookies) clearAnalyticsCookies();
}

function setDisabled(measurementId: string, disabled: boolean): void {
  (window as unknown as Record<string, boolean>)[`ga-disable-${measurementId}`] = disabled;
}

/** Po wycofaniu zgody identyfikatory GA4 nie mają po co zostawać na urządzeniu. */
function clearAnalyticsCookies(): void {
  const host = window.location.hostname;
  const domains = ['', `; domain=${host}`, `; domain=.${host.split('.').slice(-2).join('.')}`];
  for (const entry of document.cookie.split(';')) {
    const name = entry.split('=')[0].trim();
    if (!/^_ga(_|$)/.test(name)) continue;
    for (const domain of domains) {
      document.cookie = `${name}=; path=/; max-age=0${domain}`;
    }
  }
}

/**
 * `page_view` — liczone tutaj, nie przez pomiar zaawansowany GA4.
 *
 * W usłudze ten pomiar jest wyłączony, więc bez własnej odsłony GA4 widziało
 * wyłącznie stronę wejścia, a przejścia do koszyka i zamówienia już nie. Gdy
 * ktoś go włączy, trzeba w nim odznaczyć „zmiany strony na podstawie historii
 * przeglądarki" — inaczej każda odsłona policzy się dwa razy.
 */
function trackPageView(): void {
  const { pathname } = window.location;
  if (pathname === lastPathname) return;
  lastPathname = pathname;
  releaseHeld();

  const referrer = lastLocation ?? (document.referrer ? publicUrl(document.referrer) : '');
  lastLocation = publicUrl(window.location.href);

  /* `set` obowiązuje też wszystkie kolejne zdarzenia z tej strony. */
  window.gtag?.('set', { page_location: lastLocation, page_referrer: referrer });

  /* Gdy strony nie było w pamięci podręcznej, router podmienia adres chwilę
     przed tytułem i odsłona wyszłaby bez nazwy. Wszystko, co zdarzy się
     w tym czasie, czeka razem z nią — inaczej `view_cart` wyprzedziłby
     odsłonę koszyka. */
  held = [
    () =>
      window.gtag?.('event', 'page_view', {
        page_title: document.title,
        content_group: contentGroup(pathname),
      }),
  ];
  const waitForTitle = (attempts: number) => {
    if (lastPathname !== pathname || !held) return;
    if (document.title || attempts === 0) {
      releaseHeld();
    } else {
      window.setTimeout(() => waitForTitle(attempts - 1), 50);
    }
  };
  waitForTitle(20);
}

function releaseHeld(): void {
  const events = held;
  held = null;
  events?.forEach((send) => send());
}

/** Wysyła zdarzenie. Zwraca `false`, gdy nie ma na to zgody. */
export function track(name: string, params: Record<string, unknown> = {}): boolean {
  if (!analyticsAllowed || typeof window === 'undefined' || !window.gtag) return false;
  const send = () => window.gtag?.('event', name, params);
  if (held) held.push(send);
  else send();
  return true;
}

/**
 * Wykonuje `send` od razu albo w chwili, gdy odwiedzający wyrazi zgodę.
 * Zwraca funkcję odwołującą oczekiwanie — używać przez `useTrackView`.
 */
export function onAnalyticsAllowed(send: () => void): () => void {
  if (analyticsAllowed) {
    send();
    return () => undefined;
  }
  waiting.add(send);
  return () => waiting.delete(send);
}

/* ── Produkty ───────────────────────────────────────────────── */

/**
 * Pozycja koszyka w formacie GA4.
 *
 * `item_id` to symbol handlowy wariantu z `colorSku()` — ten sam, który idzie
 * do danych strukturalnych i do Merchant Center. Zbieżność jest zamierzona:
 * dzięki niej raport sprzedaży w GA4 da się zestawić z ofertą w Shopping bez
 * mapowania identyfikatorów po nazwie produktu.
 *
 * `item_variant` niesie usługi, bo to one różnicują cenę jednostkową tego
 * samego odcienia — bez nich raport pokazałby jeden produkt w trzech cenach
 * bez wyjaśnienia, skąd ta różnica.
 */
function gaItem(item: CartItem): Record<string, unknown> {
  return configItem(item.config, item.price, item.name);
}

function gaItems(items: CartItem[]): Record<string, unknown>[] {
  return items.map(gaItem);
}

function configItem(
  config: EnvelopeConfig,
  price: PriceBreakdown,
  name: string
): Record<string, unknown> {
  /* `nadruk` oznacza przód — tak jak przed wprowadzeniem nadruku na
     zamknięciu — żeby raporty sprzed i po zmianie dało się zestawić. */
  const services = [
    config.print ? 'nadruk' : null,
    config.backPrint ? 'nadruk na zamknięciu' : null,
    config.personalization ? 'personalizacja' : null,
  ].filter(Boolean);

  return {
    item_id: colorSku(config.color, config.format),
    item_name: name,
    item_brand: 'Envelopes',
    item_category: `Koperty ${config.format}`,
    item_category2: COLOR_MAP[config.color]?.name ?? config.color,
    item_variant: services.length ? services.join(' + ') : 'gładka',
    price: price.unitTotal,
    quantity: price.quantity,
  };
}

/* ── Konfigurator ───────────────────────────────────────────── */

/** `configurator_view` — konfigurator faktycznie wjechał na ekran. */
export function trackConfiguratorView(): void {
  track('configurator_view');
}

/**
 * `configurator_start` — pierwsze działanie klienta w konfiguratorze.
 *
 * `start_type` mówi, czy zaczynał od zera, czy wszedł z przycisku na innej
 * stronie, który ustawił już kolor albo usługę.
 */
export function trackConfiguratorStart(
  format: string,
  startType: 'od_zera' | 'po_preselekcji'
): void {
  track('configurator_start', { format, start_type: startType });
}

export type ConfiguratorStep =
  | 'kolor'
  | 'ilosc'
  | 'nadruk_przod'
  | 'nadruk_zamkniecie'
  | 'personalizacja';

/** `configurator_step` — opcja włączona w konfiguratorze, raz na wizytę. */
export function trackConfiguratorStep(step: ConfiguratorStep, value: string): boolean {
  return track('configurator_step', { step_name: step, step_value: value });
}

/** `configurator_error` — „Dodaj do koszyka" zatrzymane przez brak w konfiguracji. */
export function trackConfiguratorError(reason: string): void {
  track('configurator_error', { error_reason: reason });
}

/** `file_upload` — wynik przesłania pliku; bez nazwy pliku, bo bywa nazwiskiem. */
export function trackFileUpload(input: {
  purpose: string;
  extension: string;
  error?: 'format' | 'rozmiar' | 'serwer' | 'polaczenie';
}): void {
  track('file_upload', {
    file_purpose: input.purpose,
    file_extension: input.extension,
    upload_status: input.error ? 'blad' : 'przeslano',
    ...(input.error ? { error_reason: input.error } : {}),
  });
}

/** `view_item` — wybrany kolor w formacie, czyli konkretny produkt z ceną. */
export function trackViewItem(
  config: EnvelopeConfig,
  price: PriceBreakdown,
  name: string
): boolean {
  return track('view_item', {
    currency: CURRENCY,
    value: price.gross,
    items: [configItem(config, price, name)],
  });
}

/* ── Koszyk ─────────────────────────────────────────────────── */

export type CartSource =
  | 'konfigurator'
  | 'koperta_indywidualna'
  | 'strona_koloru'
  | 'ponowne_zamowienie'
  | 'link_koszyka';

const sumGross = (items: CartItem[]) =>
  Math.round(items.reduce((sum, item) => sum + item.price.gross, 0) * 100) / 100;

/** `add_to_cart` — z informacją, którą drogą pozycja trafiła do koszyka. */
export function trackAddToCart(items: CartItem[], source: CartSource): void {
  track('add_to_cart', {
    currency: CURRENCY,
    value: sumGross(items),
    cart_source: source,
    items: gaItems(items),
  });
}

/** `view_cart` — koszyk z zawartością na ekranie. */
export function trackViewCart(items: CartItem[]): void {
  track('view_cart', { currency: CURRENCY, value: sumGross(items), items: gaItems(items) });
}

export function trackRemoveFromCart(item: CartItem): void {
  track('remove_from_cart', {
    currency: CURRENCY,
    value: item.price.gross,
    items: [gaItem(item)],
  });
}

/** `cart_edit` — powrót z koszyka do konfiguratora, żeby zmienić pozycję. */
export function trackCartEdit(): void {
  track('cart_edit');
}

/** `select_shipping_speed` — przełączenie między standardem a ekspresem. */
export function trackShippingSpeed(speed: ShippingSpeed): void {
  track('select_shipping_speed', { shipping_tier: speed });
}

/** `share` — wygenerowany link do koszyka. */
export function trackShareCart(): void {
  track('share', { method: 'link', content_type: 'koszyk' });
}

/* ── Zamówienie ─────────────────────────────────────────────── */

/** Wspólna część zdarzeń z formularza zamówienia; `value` obejmuje dostawę. */
function checkoutParams(items: CartItem[], value: number) {
  return { currency: CURRENCY, value, items: gaItems(items) };
}

/**
 * `begin_checkout` — strona zamówienia otwarta z pełnym koszykiem.
 *
 * Liczone na stronie zamówienia, a nie w kliknięciu przycisku w koszyku:
 * wejście z historii przeglądarki albo z zapisanego adresu to też początek
 * zamówienia.
 */
export function trackBeginCheckout(items: CartItem[], value: number): void {
  track('begin_checkout', checkoutParams(items, value));
}

/** `checkout_contact_info` — sekcja z danymi kontaktowymi wypełniona poprawnie. */
export function trackCheckoutContact(items: CartItem[], value: number): void {
  track('checkout_contact_info', checkoutParams(items, value));
}

/** `add_shipping_info` — adres do faktury i dostawy wypełniony poprawnie. */
export function trackShippingInfo(items: CartItem[], value: number): void {
  track('add_shipping_info', { ...checkoutParams(items, value), ...shippingTier(items) });
}

/**
 * `add_payment_info` — „Zamawiam i płacę" z kompletnym formularzem.
 *
 * Metoda płatności jest zaznaczona z góry, więc samo kliknięcie w nią
 * pominęłoby większość klientów. Różnica między tym zdarzeniem a `purchase`
 * to zamówienia, które przepadły po stronie serwera.
 */
export function trackPaymentInfo(items: CartItem[], value: number, payment: PaymentMethod): void {
  track('add_payment_info', { ...checkoutParams(items, value), payment_type: payment });
}

/**
 * `checkout_error` — nieudana próba złożenia zamówienia. Do GA4 idą nazwy pól,
 * nigdy ich zawartość.
 */
export function trackCheckoutError(
  reason: 'walidacja' | 'serwer',
  fields: string[] = []
): void {
  track('checkout_error', {
    error_reason: reason,
    ...(fields.length ? { error_fields: fields.join(',').slice(0, 100) } : {}),
  });
}

/** Czas realizacji jest wspólny dla koszyka, więc wystarczy pierwsza pozycja. */
function shippingTier(items: CartItem[]) {
  return { shipping_tier: items[0]?.config.shippingSpeed ?? 'standard' };
}

const PLACED_KEY = 'envelopes.placedOrder';
let placedOrder: string | null = null;

/**
 * Zapamiętuje, że zamówienie złożono właśnie w tej karcie.
 *
 * Ekran potwierdzenia jest zwykłym adresem: klient wraca do niego z maila,
 * odświeża go, otwiera na drugim urządzeniu. Sprzedaż liczymy tylko tam, gdzie
 * powstała. Pamięć sesji jest zapasem na wypadek pełnego przeładowania strony
 * po drodze i zapisujemy ją wyłącznie za zgodą analityczną.
 */
export function markOrderPlaced(number: string): void {
  placedOrder = number;
  if (!analyticsAllowed) return;
  try {
    window.sessionStorage.setItem(PLACED_KEY, number);
  } catch {
    /* pamięć sesji zablokowana — zostaje zmienna w pamięci strony */
  }
}

/** Zwraca `true` tylko raz dla zamówienia złożonego w tej karcie. */
function consumePlacedOrder(number: string): boolean {
  let stored: string | null = null;
  try {
    stored = window.sessionStorage.getItem(PLACED_KEY);
    window.sessionStorage.removeItem(PLACED_KEY);
  } catch {
    /* jak wyżej */
  }
  const matches = placedOrder === number || stored === number;
  placedOrder = null;
  return matches;
}

/**
 * `purchase` — zamówienie złożone.
 *
 * `value` obejmuje towar razem z dostawą — tak jak kwota, którą klient
 * faktycznie płaci. Koszt dostawy jest dodatkowo wystawiony osobno, żeby
 * dało się go z wartości zamówienia odjąć w raporcie. `transaction_id` pozwala
 * GA4 odrzucić duplikat, gdyby zdarzenie mimo wszystko wyszło drugi raz.
 */
export function trackPurchase(input: {
  number: string;
  items: CartItem[];
  deliveryGross: number;
  gross: number;
  payment: PaymentMethod;
}): void {
  if (!consumePlacedOrder(input.number)) return;
  track('purchase', {
    transaction_id: input.number,
    ...checkoutParams(input.items, input.gross),
    shipping: input.deliveryGross,
    payment_type: input.payment,
    ...shippingTier(input.items),
  });
}

/* ── Zapytania, konto, kliknięcia ───────────────────────────── */

/** `generate_lead` — wysłane zapytanie o wycenę. */
export function trackLead(type: 'wycena_hurtowa' | 'zapytanie_ofertowe'): void {
  track('generate_lead', { lead_type: type });
}

/** `contact_form_sent` — wiadomość z formularza, która nie jest zapytaniem o ofertę. */
export function trackContactForm(topic: string): void {
  track('contact_form_sent', { contact_topic: topic });
}

export function trackAuth(event: 'login' | 'sign_up', method: 'email' | 'google'): void {
  track(event, { method });
}

/**
 * Kliknięcia w odnośniki, które coś znaczą dla sprzedaży. Jeden nasłuch na
 * dokumencie zamiast obsługi w kilkudziesięciu miejscach — przycisk do
 * konfiguratora stoi na każdej stronie ofertowej i w każdym wpisie.
 */
export function trackLinkClick(link: HTMLAnchorElement): void {
  const href = link.getAttribute('href') ?? '';
  if (href.startsWith('tel:')) {
    track('contact_click', { contact_method: 'telefon' });
  } else if (/^mailto:[^?]/.test(href)) {
    track('contact_click', { contact_method: 'email' });
  } else if (href.includes('/api/dokumenty/proforma/')) {
    track('proforma_download');
  } else if (href.includes('#konfigurator')) {
    const text = (link.textContent ?? '').replace(/\s+/g, ' ').trim();
    track('configurator_cta', { cta_text: (text || link.title).slice(0, 100) });
  }
}
