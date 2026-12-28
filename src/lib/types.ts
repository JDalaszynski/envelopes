import type { FormatId, PersonalizationScope } from './catalog';

/** Czas realizacji (Krok 6 konfiguratora) */
export type ShippingSpeed = 'standard' | 'ekspres';

/** Metoda personalizacji (pkt 1.3) */
export type PersonalizationMethod = 'reczna' | 'szablon';

export interface AddressEntry {
  imieNazwisko: string;
  firma?: string;
  ulica: string;
  kodPocztowy: string;
  miasto: string;
  kraj?: string;
}

export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  ext: string;
  /** Ścieżka w Firebase Storage lub URL dev-fallback */
  path?: string;
  url?: string;
  status: 'przeslano' | 'weryfikacja' | 'blad';
  error?: string;
}

/** Konfiguracja jednej pozycji — wynik pracy konfiguratora */
export interface EnvelopeConfig {
  format: FormatId;
  /** id koloru z COLORS */
  color: string;
  quantity: number;
  /** Nadruk na przodzie koperty — nazwa pola sprzed nadruku na zamknięciu */
  print: boolean;
  printFiles: UploadedFile[];
  printNotes?: string;
  /**
   * Nadruk na zamknięciu, czyli na klapce z tyłu koperty. Niezależny od
   * nadruku na przodzie i od personalizacji — wszystkie trzy się łączą.
   *
   * Pola są opcjonalne, bo koszyki zapisane w przeglądarce i zamówienia
   * w bazie sprzed wprowadzenia opcji ich nie mają. Brak = opcja wyłączona.
   */
  backPrint?: boolean;
  backPrintFiles?: UploadedFile[];
  backPrintNotes?: string;
  personalization: boolean;
  /** Co drukujemy — pełny adres pocztowy czy samo imię i nazwisko */
  personalizationScope?: PersonalizationScope;
  personalizationMethod?: PersonalizationMethod;
  /**
   * Treść personalizacji wpisana ręcznie — dowolny tekst, nie sztywny
   * formularz adresowy. Klient często chce nadrukować samo imię i nazwisko
   * albo krótką dedykację, a nie pełny adres.
   */
  personalizationText?: string;
  personalizationFile?: UploadedFile | null;
  shippingSpeed: ShippingSpeed;
}

export interface PriceBreakdown {
  unitBase: number;
  unitPrint: number;
  /** Brak w zamówieniach zapisanych przed wprowadzeniem nadruku na zamknięciu */
  unitBackPrint?: number;
  unitPersonalization: number;
  unitExpress: number;
  unitTotal: number;
  quantity: number;
  gross: number;
  net: number;
  vat: number;
}

export interface CartItem {
  id: string;
  config: EnvelopeConfig;
  /** Ustandaryzowana nazwa wg pkt 1.9 — utrwalana przy dodaniu do koszyka */
  name: string;
  price: PriceBreakdown;
  addedAt: string;
}

/* ── Zamówienie ─────────────────────────────────────────────── */

export type PaymentStatus = 'oczekuje' | 'oplacone';

export type PaymentMethod = 'p24' | 'blik' | 'przelew' | 'faktura_odroczona';

export type DeliveryMethod = 'kurier' | 'paczkomat';

export type VisualizationStatus = 'brak' | 'oczekuje' | 'zaakceptowano' | 'uwagi';

export interface CustomerData {
  email: string;
  telefon: string;
  imie: string;
  nazwisko: string;
  isCompany: boolean;
  firma?: string;
  nip?: string;
  /** Adres do faktury */
  ulica: string;
  kodPocztowy: string;
  miasto: string;
  /** Adres dostawy — jeśli inny niż fakturowy */
  deliveryDifferent: boolean;
  deliveryImieNazwisko?: string;
  deliveryUlica?: string;
  deliveryKodPocztowy?: string;
  deliveryMiasto?: string;
}

export interface InpostPoint {
  name: string;
  address: string;
  city?: string;
  postCode?: string;
}

export interface DeliveryData {
  method: DeliveryMethod;
  cost: number;
  point?: InpostPoint | null;
}

export interface VisualizationVersion {
  id: string;
  version: number;
  file: UploadedFile;
  sentAt: string;
  status: VisualizationStatus;
  customerComment?: string;
  respondedAt?: string;
}

export interface OrderHistoryEntry {
  at: string;
  by: string;
  action: string;
  detail?: string;
}

/**
 * Ślad wysyłki do BaseLinkera. Zamówienie bez tego pola nigdy nie było
 * wysyłane (sprzed integracji albo złożone na środowisku bez tokenu).
 */
export interface BaseLinkerSync {
  /** Numer zamówienia w BaseLinkerze; `null`, dopóki wysyłka się nie uda */
  orderId: number | null;
  sentAt?: string;
  /** `system` albo e-mail Admina, który kliknął przycisk */
  sentBy?: string;
  /** Czy BaseLinker ma zapisaną wpłatę */
  paid?: boolean;
  /** Początek trwającej wysyłki — blokada przed wysłaniem tego samego dwa razy */
  startedAt?: string | null;
  error?: string | null;
  /** Zamówienie dotarło, ale bez części danych, np. brakuje pola dodatkowego */
  warning?: string | null;
}

export interface Order {
  /** ENV-RRRRMMDD-XXXX, gdzie XXXX to losowy kod (pkt 1.8) */
  number: string;
  createdAt: string;
  updatedAt: string;
  userId: string | null;
  customer: CustomerData;
  delivery: DeliveryData;
  items: CartItem[];
  totals: {
    itemsGross: number;
    deliveryGross: number;
    gross: number;
    net: number;
    vat: number;
  };
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  /**
   * Identyfikator transakcji w Przelewy24. Bramka jest wycofana — pole mają
   * już tylko zamówienia opłacone przez nią wcześniej.
   */
  p24Reference?: string | null;
  /**
   * Chwila potwierdzenia wpłaty. Starsze zamówienia pola nie mają — datę
   * bierzemy wtedy z historii zmian.
   */
  paidAt?: string | null;
  paymentDueDate?: string | null;
  /** Czy zamówienie w ogóle przechodzi przez akceptację wizualizacji (pkt 1.11) */
  requiresVisualization: boolean;
  visualizationStatus: VisualizationStatus;
  visualizations: VisualizationVersion[];
  /** Token do akceptacji wizualizacji bez logowania (pkt 1.11) */
  approvalToken: string;
  estimatedDelivery: string;
  trackingNumber?: string | null;
  history: OrderHistoryEntry[];
  marketingConsent: boolean;
  /** Tylko dla obsługi sklepu — `customerView()` usuwa to pole */
  baselinker?: BaseLinkerSync | null;
}

/* ── Konto użytkownika ──────────────────────────────────────── */

export interface SavedAddress {
  id: string;
  label: string;
  isDefault: boolean;
  data: Partial<CustomerData>;
}

export interface SavedConfiguration {
  id: string;
  label: string;
  config: EnvelopeConfig;
  savedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  accountType: 'firmowe' | 'indywidualne';
  imie?: string;
  nazwisko?: string;
  firma?: string;
  nip?: string;
  telefon?: string;
  role: 'user' | 'admin';
  marketingConsent: boolean;
  /** Uprawnienie do faktury z odroczonym terminem (pkt 1.5) */
  deferredPaymentEligible: boolean;
  addresses: SavedAddress[];
  configurations: SavedConfiguration[];
  createdAt: string;
}
