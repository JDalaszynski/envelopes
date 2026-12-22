'use client';

import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { useEffect, useState } from 'react';

import { COOKIE_CONSENT_EVENT, readConsent } from '@/components/layout/CookieBanner';
import { isMeasuredPath, startAnalytics, stopAnalytics, trackLinkClick } from '@/lib/analytics';

/**
 * Google Analytics 4 — ładowane wyłącznie po zgodzie analitycznej.
 *
 * **Bramka jest po stronie ładowania, nie po stronie trybu zgody.** Consent
 * Mode wpuszcza `gtag` na stronę od razu i dopiero potem ogranicza mu zapis.
 * Baner i Polityka Cookies obiecują więcej: bez zgody nie ma żądania do
 * `googletagmanager.com` w ogóle. Sygnały trybu zgody wysyłamy mimo to, żeby
 * zgoda na analitykę nie włączała po cichu funkcji reklamowych.
 *
 * **Kolejność ma znaczenie.** Komponent stoi w `layout.tsx` przed treścią,
 * więc jego efekt po zmianie adresu wykonuje się przed efektami nowej strony.
 * Dzięki temu odsłona koszyka trafia do GA4 przed zdarzeniem `view_cart`.
 */
export function Analytics({ measurementId }: { measurementId: string }) {
  const pathname = usePathname();
  const [load, setLoad] = useState(false);

  useEffect(() => {
    const sync = () => {
      const consent = readConsent();
      const allowed = consent?.analytics === true;
      if (allowed && isMeasuredPath(pathname)) {
        startAnalytics(measurementId, consent.marketing);
        setLoad(true);
      } else {
        stopAnalytics(measurementId, { clearCookies: !allowed });
      }
    };

    sync();
    window.addEventListener(COOKIE_CONSENT_EVENT, sync);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, sync);
  }, [measurementId, pathname]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link) trackLinkClick(link);
    };
    /* Faza przechwytywania: `ConfigureLink` na stronie głównej przejmuje
       kliknięcie, a przejście na inną stronę odmontowuje przycisk. */
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  if (!load) return null;

  return (
    <Script
      src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      strategy="afterInteractive"
    />
  );
}
