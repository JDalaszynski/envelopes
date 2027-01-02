'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { useCart } from '@/components/providers/CartProvider';
import { useAuth } from '@/components/providers/AuthProvider';
import { isCheckoutRoute } from '@/lib/chrome';
import { DEFAULT_PRICING } from '@/lib/pricing';

/* Pasek celowo nie zawiera stron ofertowych (filarów K1, K2 i K4). Trzy pozycje
   zaczynające się od słowa „Koperty" konkurowały z przyciskiem „Zamów Koperty"
   i odciągały od konfiguratora, a linkowanie serwisowe do filarów zapewnia
   stopka (sekcja „Sklep") oraz treść strony głównej — sekcje „Formaty",
   „Usługi", „Realizacje" i „Więcej o kopertach". Nawigacja obsługuje tylko
   zadania użytkownika: zakup, wiedzę i kontakt.

   Koperta od 1 sztuki jest drugą drogą zakupu, więc ma własne wejście, ale
   spokojniejsze od przycisku i nazwane czasownikiem, a nie słowem „Koperta". */
const INDIVIDUAL_HREF = '/koperta-indywidualna';

const NAV = [
  { href: '/blog', label: 'Blog' },
  { href: '/kontakt', label: 'Kontakt' },
];

export function Header() {
  const { count, ready } = useCart();
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  /* Menu mobilne jest pełnoekranowym arkuszem, więc treść pod nim nie może
     się przewijać — bez blokady kciuk przesuwa stronę zamiast listy. */
  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  /* Arkusz zaczyna się pod nagłówkiem, a ten na górze strony stoi niżej
     o pasek zaufania. Stała wartość zasłaniała wtedy dół logo i przycisk
     zamykania, dlatego krawędź jest mierzona. */
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!menuOpen || !header) return;
    const place = () =>
      header.style.setProperty('--menu-top', `${header.getBoundingClientRect().bottom}px`);
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [menuOpen]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  /* Checkout: samo logo — bez nawigacji, bez koszyka, bez rozpraszaczy. */
  if (isCheckoutRoute(pathname)) {
    return (
      <header className="site-header site-header-zen">
        <div className="container header-inner">
          <Link href="/" className="brand" aria-label="Envelopes — strona główna">
            <Image src="/images/logo-icon.png" alt="" width={90} height={24} style={{ width: 'auto', height: '24px', objectFit: 'contain' }} aria-hidden="true" priority />
            Envelopes
          </Link>
        </div>
      </header>
    );
  }

  const isTransparent = pathname === '/' && !isScrolled && !menuOpen;

  return (
    <header ref={headerRef} className={`site-header ${isTransparent ? 'site-header-transparent' : ''}`}>
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label="Envelopes — strona główna">
          <Image src="/images/logo-icon.png" alt="" width={90} height={24} style={{ width: 'auto', height: '24px', objectFit: 'contain' }} aria-hidden="true" priority />
          Envelopes
        </Link>

        <nav className="nav" aria-label="Nawigacja główna">
          {/* Wejście do sklepu jako przycisk — to główna ścieżka, nie jeden
              z równorzędnych odnośników. */}
          <Link href="/#konfigurator" className="btn btn-sm nav-shop">
            Zamów Koperty
          </Link>
          <Link
            href={INDIVIDUAL_HREF}
            className="nav-individual"
            aria-current={pathname === INDIVIDUAL_HREF ? 'page' : undefined}
          >
            Zaprojektuj własną <span className="nav-tag">od 1 szt.</span>
          </Link>
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
          {user?.role === 'admin' && (
            <Link href="/admin/zamowienia" className="nav-admin">
              Panel admina
            </Link>
          )}
        </nav>

        <div className="header-actions">
          {/* Zalogowani widzą przy ikonie swój adres — to jedyne miejsce
              w chrome, gdzie widać, na którym koncie się jest. Adres bywa
              długi, więc pole go przycina, a pełną wartość niesie title. */}
          <Link
            href={user ? '/profil' : '/logowanie'}
            className={`icon-btn${user ? ' account-btn' : ''}`}
            aria-label={user ? `Państwa konto: ${user.email}` : 'Zaloguj się'}
            title={user ? user.email : 'Zaloguj się'}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 3.6-6 8-6s8 2 8 6" />
            </svg>
            {user && <span className="account-email">{user.email}</span>}
          </Link>

          <Link href="/koszyk" className="icon-btn" aria-label={`Koszyk, pozycji: ${ready ? count : 0}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M3 5h2l2.2 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20.5 8H6" />
              <circle cx="10" cy="20" r="1.4" />
              <circle cx="17" cy="20" r="1.4" />
            </svg>
            {ready && count > 0 && <span className="cart-count">{count > 999 ? '999+' : count}</span>}
          </Link>

          <button
            type="button"
            className="icon-btn menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="menu-mobilne"
            aria-label="Menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-nav" id="menu-mobilne">
          <div className="container">
            {/* W arkuszu mobilnym adres nie mieści się przy ikonie, więc
                stoi tu — nad pozycjami konta, których dotyczy. */}
            {user && (
              <p className="mobile-account">
                <span className="mobile-account-label">Zalogowano jako</span>
                <span className="mobile-account-email" title={user.email}>{user.email}</span>
              </p>
            )}
            {/* Zakup przed resztą: obie drogi różnią się minimum, więc liczba
                sztuk stoi w samym przycisku. */}
            <div className="mobile-nav-shop">
              <Link
                href="/#konfigurator"
                className="btn btn-block btn-stacked"
                onClick={() => setMenuOpen(false)}
              >
                <span>Zamów Koperty</span>
                <small>Od {DEFAULT_PRICING.moqWithoutPrint} sztuk, gładkie lub z logo</small>
              </Link>
              <Link
                href={INDIVIDUAL_HREF}
                className="btn btn-secondary btn-block btn-stacked"
                onClick={() => setMenuOpen(false)}
              >
                <span>Zaprojektuj własną kopertę</span>
                <small>Od 1 sztuki, z podglądem 3D</small>
              </Link>
            </div>
            {NAV.map((item) => (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ))}
            <Link href="/zamowienia">Złożone zamówienia</Link>
            {user ? (
              <>
                {user.role === 'admin' && <Link href="/admin/zamowienia">Panel admina</Link>}
                <Link href="/profil">Państwa konto</Link>
                <button
                  type="button"
                  className="mobile-account-logout"
                  onClick={() => {
                    setMenuOpen(false);
                    void logout().then(() => router.push('/'));
                  }}
                >
                  Wyloguj się
                </button>
              </>
            ) : (
              <Link href="/logowanie">Zaloguj się</Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
