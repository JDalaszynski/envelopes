import type { ReactNode } from 'react';

import { LogoShotGrid } from '@/components/ui/LogoShotGrid';
import { LOGO_SHOTS_BY_PAGE } from '@/lib/logo-shots';

/** Sekcja „koperty z logo” na stronie branżowej: zaraz pod nagłówkiem strony. */
export function LogoShotSection({
  path,
  heading,
  children,
}: {
  /** Adres strony, klucz w `LOGO_SHOTS_BY_PAGE` */
  path: string;
  heading: string;
  /** Akapit pod nagłówkiem */
  children: ReactNode;
}) {
  return (
    <section className="section" id="przyklady-logo">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">Przykłady</span>
          <h2>{heading}</h2>
          <p>{children}</p>
        </div>
        <LogoShotGrid shots={LOGO_SHOTS_BY_PAGE[path]} />
      </div>
    </section>
  );
}
