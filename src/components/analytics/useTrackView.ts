import { useEffect, useRef } from 'react';

import { onAnalyticsAllowed } from '@/lib/analytics';

/**
 * Zdarzenie „ten ekran albo stan jest teraz widoczny" — raz na zamontowanie
 * komponentu, gdy `active` stanie się prawdą.
 *
 * Odwiedzający, który wchodzi pierwszy raz, decyduje o cookies już po
 * wyświetleniu strony. Zdarzenie czeka więc na zgodę tak długo, jak komponent
 * jest na ekranie, a bez zgody nie wychodzi nigdy.
 */
export function useTrackView(active: boolean, send: () => void): void {
  const sendRef = useRef(send);
  const sent = useRef(false);

  useEffect(() => {
    sendRef.current = send;
  });

  useEffect(() => {
    if (!active || sent.current) return;
    return onAnalyticsAllowed(() => {
      if (sent.current) return;
      sent.current = true;
      sendRef.current();
    });
  }, [active]);
}
