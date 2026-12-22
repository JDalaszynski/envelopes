/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ['firebase-admin'],
  /**
   * Wpis o przygotowaniu plików do druku zmienił adres 15 sierpnia 2026
   * (content-plan.md poz. 7) — stary slug niósł frazę należącą do filara
   * /koperty-z-nadrukiem. Przekierowanie 308 zabezpiecza odnośniki wysłane
   * mailem i ewentualne wejścia z zewnątrz.
   */
  async redirects() {
    return [
      {
        source: '/blog/koperty-firmowe-z-nadrukiem-co-przygotowac-przed-zamowieniem',
        destination: '/blog/jak-przygotowac-pliki-do-druku-na-kopertach',
        permanent: true,
      },
      /* 22 grudnia 2026: stare adresy wpisów, które Search Console wciąż
         pokazuje w wynikach, oraz dwa adresy z martwych odnośników strony
         /koperty-na-certyfikaty. Bez przekierowań kończyły się błędem 404. */
      {
        source: '/blog/adresowanie-kopert-recznie-czy-z-arkusza',
        destination: '/blog/adresowanie-kopert-z-arkusza-czy-recznie',
        permanent: true,
      },
      {
        source: '/blog/jak-dobrac-koperte-do-zaproszen-firmowych',
        destination: '/blog/koperty-na-zaproszenia-jak-dobrac-koperte-dl',
        permanent: true,
      },
      {
        source: '/blog/paleta-19-kolorow-jak-wybrac-odcien-do-identyfikacji-firmy',
        destination: '/blog/paleta-19-kolorow-jak-wybrac-odcien',
        permanent: true,
      },
      {
        source: '/blog/jak-zaadresowac-koperte-wysylana-firme-wzor',
        destination: '/blog/jak-zaadresowac-koperte-wysylana-przez-firme-wzor',
        permanent: true,
      },
      {
        source: '/blog/ekspresowa-realizacja-2-dni-robocze',
        destination: '/blog/szybka-realizacja-kopert-terminy-i-ekspres',
        permanent: true,
      },
      {
        source: '/blog/jak-dobrac-format-koperty-do-wkladki',
        destination: '/blog/jaki-format-koperty-wybrac-do-wkladki',
        permanent: true,
      },
      {
        source: '/blog/adresowanie-kopert-z-arkusza-krok-po-kroku',
        destination: '/blog/adresowanie-kopert-z-arkusza-czy-recznie',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default nextConfig;
