import { DEFAULT_PRICING, DELIVERY_COST, formatPrice, plural, round2 } from '@/lib/pricing';

/** Rabat za kolejne wzory kopert indywidualnych zestawiony z kosztem dostawy. */
export function DesignDiscount({ designs }: { designs: number }) {
  const step = DEFAULT_PRICING.individual.nextDesignDiscount;
  const extra = Math.max(0, designs - 1);
  const saved = round2(step * extra);
  const missing = Math.max(0, Math.ceil(DELIVERY_COST / step) - extra);
  return (
    <div className="design-discount">
      <div className="design-discount-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, (saved / DELIVERY_COST) * 100)}%` }} />
      </div>
      <p className="small">
        {missing === 0 ? (
          <>Rabaty za kolejne wzory ({formatPrice(saved)}) pokryły koszt dostawy.</>
        ) : (
          <>
            {saved > 0 && <>Rabat do tej pory: {formatPrice(saved)}. </>}
            Jeszcze {missing} {plural(missing, 'wzór', 'wzory', 'wzorów')} i rabaty pokryją dostawę (
            {formatPrice(DELIVERY_COST)}).
          </>
        )}
      </p>
    </div>
  );
}
