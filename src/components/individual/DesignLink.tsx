'use client';

import Link from 'next/link';
import type { MouseEvent, ReactNode } from 'react';

import { DESIGN_ANCHOR, PRESET_EVENT, presetHref, type DesignPreset } from '@/lib/individual/preset';

/**
 * Prowadzi do konfiguratora koperty indywidualnej z gotowym ustawieniem. Na jego
 * stronie wysyła zdarzenie i przewija do góry, na innych działa jak zwykły link.
 */
export function DesignLink({
  preset,
  className,
  children,
}: {
  preset?: DesignPreset;
  className?: string;
  children: ReactNode;
}) {
  function handleClick(event: MouseEvent) {
    const target = document.getElementById(DESIGN_ANCHOR);
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (preset) window.dispatchEvent(new CustomEvent(PRESET_EVENT, { detail: preset }));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }

  return (
    <Link href={presetHref(preset)} className={className} onClick={handleClick}>
      {children}
    </Link>
  );
}
