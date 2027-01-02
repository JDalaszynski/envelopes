import type { ComponentProps } from 'react';

import { EnvelopePlaceholder } from '@/components/ui/EnvelopePlaceholder';
import type { CartItem } from '@/lib/types';

/**
 * Miniatura pozycji zamówienia. Koperta indywidualna pokazuje projekt klienta
 * z obu stron, pozostałe zdjęcie z katalogu.
 */
export function ItemThumb({
  item,
  size = 'sm',
  sizes,
}: { item: Pick<CartItem, 'config' | 'name'> } & Pick<
  ComponentProps<typeof EnvelopePlaceholder>,
  'size' | 'sizes'
>) {
  const { config } = item;
  const design = config.design?.thumb ?? config.design?.preview?.url;
  if (design) {
    return (
      <img
        className="design-thumb"
        src={design}
        alt={`Projekt klienta, przód i zamknięcie: ${item.name}`}
      />
    );
  }
  return (
    <EnvelopePlaceholder
      format={config.format}
      colorId={config.color}
      ratio="photo"
      size={size}
      hideCaption
      hasPrint={config.print}
      hasPersonalization={config.personalization}
      hasFlapPrint={config.backPrint}
      sizes={sizes}
    />
  );
}
