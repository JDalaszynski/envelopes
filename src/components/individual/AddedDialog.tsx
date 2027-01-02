'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { DesignDiscount } from '@/components/ui/DesignDiscount';
import { DEFAULT_PRICING, formatPrice, round2 } from '@/lib/pricing';
import type { CartItem } from '@/lib/types';

export interface Added {
  item: CartItem;
  /** `nowy` — nowa pozycja, `zmiana` — poprawiona, `dolozone` — ten sam wzór był już w koszyku */
  kind: 'nowy' | 'zmiana' | 'dolozone';
}

const TITLE: Record<Added['kind'], string> = {
  nowy: 'Koperta jest w koszyku',
  zmiana: 'Zmiany zapisane w koszyku',
  dolozone: 'Ten wzór był już w koszyku',
};

/** Okno po dodaniu do koszyka: co dalej i ile kosztuje następny wzór. */
export function AddedDialog({
  added,
  designs,
  onNew,
  onCopy,
  onClose,
}: {
  added: Added | null;
  /** Ile wzorów jest teraz w koszyku */
  designs: number;
  onNew: () => void;
  onCopy: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (added && !dialog.open) dialog.showModal();
    if (!added && dialog.open) dialog.close();
  }, [added]);

  const { individual } = DEFAULT_PRICING;
  const nextPrice = round2(individual.first - individual.nextDesignDiscount);
  /* Dopłatę za ekspres pokazuje koszyk, bo tam się go wybiera. Tu zostaje cena,
     którą klient przed chwilą widział w konfiguratorze. */
  const price = added?.item.price;
  const gross = price ? round2(price.gross - price.unitExpress * price.quantity) : 0;

  return (
    <dialog
      ref={ref}
      className="ind-dialog"
      aria-labelledby="ind-dodano"
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      {added && (
        <div className="ind-dialog-body">
          <h2 id="ind-dodano">{TITLE[added.kind]}</h2>
          <div className="ind-dialog-item">
            {added.item.config.design?.thumb && (
              <img src={added.item.config.design.thumb} alt="Zaakceptowany projekt" />
            )}
            <p>
              <strong>{added.item.name}</strong>
              <span className="mono-sm muted">
                {added.item.price.quantity} szt., {formatPrice(gross)}
              </span>
              {added.kind === 'dolozone' && (
                <span className="small muted">
                  Dołożyliśmy sztuki do tej samej pozycji, po cenie kolejnej sztuki.
                </span>
              )}
            </p>
          </div>

          <div className="ind-dialog-offer">
            <h3>Kolejny wzór od {formatPrice(nextPrice)}, dostawa bez zmian</h3>
            <DesignDiscount designs={designs} />
            <div className="ind-dialog-actions">
              <button type="button" className="btn" onClick={onCopy}>
                Powiel i zmień
              </button>
              <button type="button" className="btn btn-secondary" onClick={onNew}>
                Zacznij nowy wzór
              </button>
            </div>
            <p className="field-hint">
              „Powiel i zmień” zostawia ten projekt, więc wystarczy podmienić na przykład imię.
            </p>
          </div>

          <div className="ind-dialog-foot">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Zostań w edytorze
            </button>
            <Link href="/koszyk" className="btn btn-secondary">
              Przejdź do koszyka
            </Link>
          </div>
        </div>
      )}
    </dialog>
  );
}
