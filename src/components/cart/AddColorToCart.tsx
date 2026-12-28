'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { useTrackView } from '@/components/analytics/useTrackView';
import { useCart } from '@/components/providers/CartProvider';
import { EnvelopePlaceholder } from '@/components/ui/EnvelopePlaceholder';
import { trackAddToCart, trackViewItem } from '@/lib/analytics';
import { FORMAT_MAP, type FormatId } from '@/lib/catalog';
import { DEFAULT_PRICING, calculatePrice, formatPrice } from '@/lib/pricing';
import { buildProductName } from '@/lib/product-name';
import type { EnvelopeConfig } from '@/lib/types';

/**
 * Dodanie koperty gładkiej wprost ze strony koloru, z pominięciem konfiguratora.
 *
 * **Dlaczego tutaj, a nie na `/koperty-dl`.** Na stronie formatu kolor nie jest
 * jeszcze wybrany, więc przycisk musiałby o niego zapytać — czyli zrobić to,
 * co robi konfigurator. Na stronie koloru decyzja jest już podjęta adresem URL:
 * ten odcień, bez nadruku. Zostają format i ilość, i tylko o to pytamy.
 *
 * Adres z `?format=C6` otwiera stronę z zaznaczonym C6. Na taki adres prowadzi
 * oferta C6 z feedu produktowego: cena obok przycisku musi zgadzać się z ofertą.
 *
 * Komponent oddaje dwa elementy siatki: kartę zamówienia i zdjęcie, bo zdjęcie
 * zależy od wybranego formatu.
 *
 * Nadruk i personalizacja świadomie **nie mają** tu przełącznika. Obie usługi
 * wymagają pliku albo listy adresów i akceptacji wizualizacji, więc ich miejsce
 * jest w konfiguratorze — odnośnik obok prowadzi tam z zaznaczonym kolorem.
 */
export function AddColorToCart({
  colorId,
  formats,
  phraseShort,
}: {
  colorId: string;
  /**
   * Formaty, w których ten odcień jest w ofercie; pierwszy jest zaznaczony.
   * Przy jednym formacie wybór się nie pokazuje.
   */
  formats: FormatId[];
  /** Odmieniona nazwa w liczbie mnogiej („czarne koperty") — z `color-pages.ts`. */
  phraseShort: string;
}) {
  const { addItem, ready } = useCart();
  const minimum = DEFAULT_PRICING.moqWithoutPrint;
  /* Domyślna ilość: nakład, przy którym zamówienie ma sens transportowy.
     Pole można zejść do minimum — to podpowiedź, nie próg. Wartość wpisana
     poniżej minimum wraca do niego po opuszczeniu pola, żeby liczba w polu
     nie różniła się od tej, którą policzyliśmy i dodamy do koszyka. */
  const [quantity, setQuantity] = useState(50);
  const [added, setAdded] = useState(0);
  const [format, setFormat] = useState<FormatId>(formats[0]);

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('format') as FormatId | null;
    if (wanted && formats.includes(wanted)) setFormat(wanted);
    // Adres czytamy raz, przy wejściu na stronę.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const config: EnvelopeConfig = {
    format,
    color: colorId,
    quantity: Math.max(minimum, quantity),
    print: false,
    printFiles: [],
    personalization: false,
    shippingSpeed: 'standard',
  };
  const price = calculatePrice(config);

  useTrackView(true, () => trackViewItem(config, price, buildProductName(config)));

  return (
    <>
      <div className="card">
        {formats.length > 1 && (
          <fieldset className="format-choice">
            <legend className="qty-block-label">Format</legend>
            {formats.map((id) => (
              <label key={id} className="format-choice-option">
                <input
                  type="radio"
                  name="color-format"
                  value={id}
                  checked={format === id}
                  onChange={() => setFormat(id)}
                />
                <span>
                  <strong>{id}</strong>{' '}
                  <span className="mono-sm muted">{FORMAT_MAP[id].dimensions}</span>
                </span>
                <span className="mono-sm">{formatPrice(DEFAULT_PRICING.base[id])}</span>
              </label>
            ))}
          </fieldset>
        )}

        <div className="qty-block" style={{ marginBottom: 'var(--space-4)' }}>
          <label className="qty-block-label" htmlFor="color-qty">
            Ilość
          </label>
          <div className="qty-block-control">
            <button
              type="button"
              className="qty-block-btn"
              aria-label="Zmniejsz o 10 sztuk"
              disabled={config.quantity <= minimum}
              onClick={() => setQuantity(Math.max(minimum, config.quantity - 10))}
            >
              −
            </button>
            <input
              id="color-qty"
              className="qty-block-input"
              type="number"
              inputMode="numeric"
              min={minimum}
              value={quantity}
              onChange={(event) =>
                setQuantity(Math.max(0, Number.parseInt(event.target.value, 10) || 0))
              }
              onBlur={() => setQuantity(config.quantity)}
            />
            <button
              type="button"
              className="qty-block-btn"
              aria-label="Zwiększ o 10 sztuk"
              onClick={() => setQuantity(config.quantity + 10)}
            >
              +
            </button>
          </div>
          <span className="qty-block-unit">szt.</span>
        </div>

        <p className="mono-sm muted" style={{ marginBottom: 'var(--space-4)' }} aria-live="polite">
          {formatPrice(price.unitTotal)} brutto za sztukę · razem{' '}
          <strong>{formatPrice(price.gross)}</strong> brutto
        </p>

        <button
          type="button"
          className="btn btn-lg btn-block"
          disabled={!ready}
          onClick={() => {
            trackAddToCart([addItem(config)], 'strona_koloru');
            setAdded((count) => count + 1);
          }}
        >
          Dodaj {phraseShort}
          {formats.length > 1 ? ` ${format}` : ''} do koszyka
        </button>

        {/* Potwierdzenie zamiast przeniesienia do koszyka: klient zamawiający
            kilka odcieni nie musi się cofać po każdej pozycji. */}
        <p className="small" style={{ marginTop: 'var(--space-3)' }} aria-live="polite">
          {added > 0 ? (
            <>
              Dodano do koszyka{added > 1 ? ` (${added} pozycje)` : ''}.{' '}
              <Link href="/koszyk">Przejdź do koszyka</Link>
            </>
          ) : (
            <span className="muted">
              Koperty gładkie zamawiają Państwo od {minimum} sztuk.
            </span>
          )}
        </p>
      </div>

      {/* Zdjęcie idzie za wybranym formatem: przy K4 pokazuje kopertę kwadratową. */}
      <EnvelopePlaceholder
        format={format}
        colorId={colorId}
        ratio="wide"
        trueScale
        sizes="(max-width: 900px) calc(100vw - 48px), 588px"
      />
    </>
  );
}
