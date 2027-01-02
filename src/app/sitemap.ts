import type { MetadataRoute } from 'next';

import { getAllPosts, type BlogPost } from '@/lib/blog';
import { DL_COLORS, COLOR_MAP } from '@/lib/catalog';
import { DESIGN_IDEAS, FLAP_EXAMPLE, ideaSrc } from '@/lib/individual/ideas';
import { TERMS, PRIVACY, COOKIES } from '@/lib/legal';
import { colorPagePath, colorPages } from '@/lib/color-pages';
import {
  LOGO_SHOTS_BY_PAGE,
  logoShotByFile,
  logoShotSrc,
  logoShotsForColor,
} from '@/lib/logo-shots';
import {
  ABOUT_SHOTS,
  INDUSTRY_SHOTS,
  OCCASION_SHOTS,
  PERSONALIZATION_SHOTS,
  PLAIN_ENVELOPE_SHOT,
  PRINT_AREA_SHOT,
  USE_CASE_SHOTS,
  VOUCHER_COLOR_IDS,
  VOUCHER_SHOTS,
  shotByFile,
  showcaseSrc,
  type ShowcaseShot,
} from '@/lib/showcase';
import { PAGE_UPDATED } from '@/lib/page-updated';
import { SITE_URL, ogImage } from '@/lib/seo';

/**
 * Sitemap obejmuje wyłącznie strony indeksowalne (pkt 8.3).
 * Koszyk, checkout, konto, panel zamówień i panel administracyjny są
 * świadomie pominięte — to strony prywatne i przejściowe.
 * Nowe wpisy blogowe trafiają tu automatycznie.
 */

/** Adres bezwzględny — sitemapa obrazów nie przyjmuje ścieżek względnych. */
function abs(path: string): string {
  return `${SITE_URL}${path}`;
}

function shotUrls(shots: ShowcaseShot[]): string[] {
  return shots.map((shot) => abs(showcaseSrc(shot)));
}

/**
 * Zdjęcia zgłaszane wyszukiwarce dla każdej trasy.
 *
 * Sitemapa obrazów jest tu jedynym kanałem, przez który 19 kadrów katalogowych
 * i 15 kadrów aranżacyjnych w ogóle trafia do Grafiki Google: wszystkie są
 * ładowane leniwie i część siedzi poniżej pierwszego ekranu, a nazwy plików
 * i teksty alternatywne zostały pod te zapytania przygotowane (dziennik
 * wdrożeń z 15 sierpnia 2026).
 *
 * Zestawy odpowiadają temu, co strona **faktycznie renderuje** — zgłoszenie
 * obrazu, którego na stronie nie ma, jest w wytycznych Google błędem, a nie
 * dodatkowym zasięgiem. Stąd `BESTSELLERS` dla `/koperty-dl` (sekcja kolorów
 * pokazuje tam wybór, nie pełną paletę) i `VOUCHER_COLOR_IDS` dla F4.
 *
 * Zbliżenia z `public/images/details/` świadomie pominięte: są dekoracyjne
 * i ich lista mieszka w komponencie strony głównej, więc powielenie jej tutaj
 * rozjechałoby się przy pierwszej zmianie kadru.
 */
const BESTSELLERS = DL_COLORS.filter((color) => color.bestseller);

const PAGE_IMAGES: Record<string, string[]> = {
  '/': [
    ...DL_COLORS.filter((color) => color.images?.DL).map((color) => abs(color.images!.DL!)),
    ...shotUrls(OCCASION_SHOTS),
    /* Dwa kadry ze spisu zastosowań — powstały pod tę stronę i nie wiszą
       nigdzie indziej, więc bez nich nie trafiłyby do Grafiki Google wcale. */
    ...shotUrls(USE_CASE_SHOTS),
  ],
  '/koperty-z-nadrukiem': [
    ...DL_COLORS.filter((color) => color.printImages?.DL).map((color) => abs(color.printImages!.DL!)),
    ...shotUrls([...INDUSTRY_SHOTS, PRINT_AREA_SHOT]),
  ],
  '/koperty-personalizowane': [
    ...DL_COLORS.filter((color) => color.personalizedImages?.DL).map((color) =>
      abs(color.personalizedImages!.DL!)
    ),
    ...shotUrls(PERSONALIZATION_SHOTS),
  ],
  '/koperta-indywidualna': [...DESIGN_IDEAS, FLAP_EXAMPLE].map((idea) => abs(ideaSrc(idea.file))),
  '/koperty-dl': [
    ...BESTSELLERS.filter((color) => color.images?.DL).map((color) => abs(color.images!.DL!)),
    /* Kadr koperty gładkiej w sekcji o budowie formatu — jedyne zdjęcie
       aranżacyjne, jakie ten filar renderuje. */
    ...shotUrls([PLAIN_ENVELOPE_SHOT]),
  ],
  '/koperty-na-vouchery': [
    ...VOUCHER_COLOR_IDS.map((id) => COLOR_MAP[id])
      .filter((color) => color?.printImages?.DL)
      .map((color) => abs(color.printImages!.DL!)),
    ...shotUrls(VOUCHER_SHOTS),
  ],
  '/koperty-premium': [
    ...['zloty', 'biala-perlowa', 'taupe', 'srebrna-perlowa', 'czarny', 'granatowy', 'matcha', 'ciemnozielony']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.images?.DL)
      .map((color) => abs(color.images!.DL!)),
    ...shotUrls([
      shotByFile('zlota-koperta-dl-nadruk-logo-studia-tatuazu'),
      shotByFile('granatowa-koperta-dl-nadruk-logo-kancelarii'),
      shotByFile('taupe-koperta-dl-nadruk-logo-salonu-spa'),
      shotByFile('biala-perlowa-koperta-dl-nadruk-logo-salonu-fryzjerskiego'),
      shotByFile('niebieska-koperta-dl-personalizacja-odreczna'),
      shotByFile('czerwona-koperta-dl-nadruk-logo-restauracji'),
    ]),
  ],
  /* Trzy kadry, które strona „O nas" faktycznie renderuje — te same pliki
     co na filarach, więc zgłoszenie nie obiecuje wyszukiwarce nic ponad to,
     co jest w HTML-u. */
  '/o-nas': shotUrls(ABOUT_SHOTS),
  /* Supporting LP poz. 19 — jedyny realny kadr aranżacyjny dla SPA (Taupe)
     plus próbki katalogowe trzech jasnych odcieni pokazanych obok niego. */
  '/koperty-dla-salonow-spa': [
    ...shotUrls([shotByFile('taupe-koperta-dl-nadruk-logo-salonu-spa')]),
    ...['biala-perlowa', 'ecru', 'bialy']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.images?.DL)
      .map((color) => abs(color.images!.DL!)),
  ],
  /* Supporting LP poz. 23 — jedyny realny kadr aranżacyjny dla restauracji
     (Czerwony) plus próbki katalogowe dwóch odcieni stonowanych z F4. */
  '/koperty-dla-restauracji': [
    ...shotUrls([shotByFile('czerwona-koperta-dl-nadruk-logo-restauracji')]),
    ...['ciemnozielony', 'czarny']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.images?.DL)
      .map((color) => abs(color.images!.DL!)),
  ],
  /* Supporting LP poz. 50 — jedyny realny kadr aranżacyjny z tej branży (Biała
     Perłowa, znak salonu fryzjerskiego) plus dwie próbki katalogowe odcieni
     ciemnych z zaznaczonym polem nadruku. Strona renderuje je przez
     `EnvelopePlaceholder` z `hasPrint`, więc do sitemapy idą `printImages`. */
  '/koperty-dla-salonow-fryzjerskich': [
    ...shotUrls([shotByFile('biala-perlowa-koperta-dl-nadruk-logo-salonu-fryzjerskiego')]),
    ...['czarny', 'ciemnozielony']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.printImages?.DL)
      .map((color) => abs(color.printImages!.DL!)),
  ],
  /* Supporting LP poz. 18 — kadr personalizacji imiennej przy karcie powitalnej
     plus próbki katalogowe pięciu
     odcieni z trzech kierunków kolorystycznych tej strony. */
  '/koperty-dla-hoteli': [
    ...shotUrls([shotByFile('niebieska-koperta-dl-personalizacja-odreczna')]),
    ...['ecru', 'biala-perlowa', 'zloty', 'ciemnozielony', 'blekit-lupkowy']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.images?.DL)
      .map((color) => abs(color.images!.DL!)),
  ],
  /* Supporting LP poz. 22 — kadr koperty gładkiej przy sekcji o braku okienka
     plus próbki katalogowe
     czterech odcieni z dwóch rodzin jasnych tej strony. */
  '/koperty-dla-klinik': [
    ...shotUrls([PLAIN_ENVELOPE_SHOT]),
    ...['bialy', 'jasnoniebieska', 'biala-perlowa', 'srebrna-perlowa']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.images?.DL)
      .map((color) => abs(color.images!.DL!)),
  ],
  /* Supporting LP poz. 21 — kadr koperty gładkiej przy sekcji o budowie
     koperty plus dwa
     kadry katalogowe z zaznaczonym polem nadruku: Biały i Ecru. Strona
     renderuje je przez `EnvelopePlaceholder` z `hasPrint`, więc do sitemapy
     idą `printImages`, a nie zdjęcia kopert gładkich. */
  '/koperty-dla-biur-rachunkowych': [
    ...shotUrls([PLAIN_ENVELOPE_SHOT]),
    ...['bialy', 'ecru']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.printImages?.DL)
      .map((color) => abs(color.printImages!.DL!)),
  ],
  /* Supporting LP poz. 25 — trzy kadry aranżacyjne, które ta strona faktycznie
     renderuje: nadruk słowa „Zaproszenie" na czerni, zaproszenie instytucji
     kultury na granacie i adresowanie imienne krojem odręcznym. Do tego trzy
     kadry katalogowe z zaznaczonym polem nadruku (`EnvelopePlaceholder`
     z `hasPrint`), więc idą `printImages`, a nie zdjęcia kopert gładkich. */
  '/koperty-dla-agencji-eventowych': [
    ...shotUrls([
      shotByFile('czarna-koperta-dl-nadruk-zaproszenie'),
      shotByFile('granatowa-koperta-dl-nadruk-logo-orkiestry'),
      shotByFile('niebieska-koperta-dl-personalizacja-odreczna'),
    ]),
    ...['czarny', 'granatowy', 'zloty']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.printImages?.DL)
      .map((color) => abs(color.printImages!.DL!)),
  ],
  /* Supporting LP poz. 26 — kadr personalizacji imiennej przy sekcji
     o nazwisku nabywcy
     plus trzy kadry katalogowe z zaznaczonym polem nadruku. Strona renderuje je
     przez `EnvelopePlaceholder` z `hasPrint`, więc do sitemapy idą `printImages`,
     a nie zdjęcia kopert gładkich. */
  '/koperty-dla-nieruchomosci': [
    ...shotUrls([shotByFile('czarna-koperta-dl-personalizacja-imienna')]),
    ...['taupe', 'szara', 'blekit-lupkowy']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.printImages?.DL)
      .map((color) => abs(color.printImages!.DL!)),
  ],
  /* Supporting LP poz. 27 — trzy kadry aranżacyjne (Matcha „Z wyrazami uznania",
     logo orkiestry i personalizacja imienna) plus trzy kadry katalogowe
     z zaznaczonym polem nadruku (Granatowy, Matcha, Złoty). */
  '/koperty-na-certyfikaty': [
    ...shotUrls([
      shotByFile('matcha-koperta-dl-nadruk-wyrazy-uznania'),
      shotByFile('granatowa-koperta-dl-nadruk-logo-orkiestry'),
      shotByFile('czarna-koperta-dl-personalizacja-imienna'),
    ]),
    ...['granatowy', 'matcha', 'zloty']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.printImages?.DL)
      .map((color) => abs(color.printImages!.DL!)),
  ],
  /* Supporting LP poz. 17 — jedyny realny kadr aranżacyjny dla kancelarii
     (Granatowy) plus próbki katalogowe dwóch odcieni stonowanych. */
  '/koperty-dla-kancelarii': [
    ...shotUrls([shotByFile('granatowa-koperta-dl-nadruk-logo-kancelarii')]),
    ...['czarny', 'taupe']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.images?.DL)
      .map((color) => abs(color.images!.DL!)),
  ],
  /* Pillar poz. 39 — jedyny realny kadr aranżacyjny (kadr ślubny na Białej
     Perłowej z USE_CASE_SHOTS) plus próbki katalogowe dwóch odcieni odświętnych. */
  '/koperty-na-pieniadze': [
    ...shotUrls([shotByFile('biala-perlowa-koperta-dl-nadruk-w-dniu-slubu')]),
    ...['zloty', 'srebrna-perlowa']
      .map((id) => COLOR_MAP[id])
      .filter((color) => color?.images?.DL)
      .map((color) => abs(color.images!.DL!)),
  ],
};

/** Kadry strony i zdjęcia kopert z logo (`LOGO_SHOTS_BY_PAGE` czyta też sama strona). */
function pageImages(path: string): string[] {
  return [
    ...(PAGE_IMAGES[path] ?? []),
    ...(LOGO_SHOTS_BY_PAGE[path] ?? []).map((shot) => abs(logoShotSrc(shot))),
  ];
}

/**
 * Kadr nagłówkowy wpisu — zdjęcie aranżacyjne z `public/images/zastosowania/`
 * lub kadr produktowy `EnvelopePlaceholder`. Do tego obraz wyróżniający
 * z `public/images/og/`, bo to on idzie w podgląd odnośnika.
 */
function postImages(post: BlogPost): string[] {
  const showcaseImage = post.showcaseFile
    ? abs(showcaseSrc(shotByFile(post.showcaseFile)))
    : undefined;

  const color = COLOR_MAP[post.colorId];
  const header =
    post.imageVariant === 'nadruk'
      ? color?.printImages?.DL
      : post.imageVariant === 'personalizacja'
        ? color?.personalizedImages?.DL
        : color?.images?.DL;

  return [
    ...(showcaseImage ? [showcaseImage] : header ? [abs(header)] : []),
    abs(ogImage(post.ogImageSlug ?? 'blog', post.title).url),
    ...post.sections
      .flatMap((section) => section.logoShotFiles ?? [])
      .map((file) => abs(logoShotSrc(logoShotByFile(file)))),
  ];
}

export default function sitemap(): MetadataRoute.Sitemap {
  const page = (
    path: string,
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'],
    priority: number,
    lastModified?: string
  ): MetadataRoute.Sitemap[number] => ({
    url: `${SITE_URL}${path === '/' ? '/' : path}`,
    lastModified: lastModified ?? PAGE_UPDATED[path],
    changeFrequency,
    priority,
    ...(pageImages(path).length ? { images: pageImages(path) } : {}),
  });

  const staticPages: MetadataRoute.Sitemap = [
    page('/', 'weekly', 1),
    /* Filar K1 — strona ofertowa nadruku (content-plan.md poz. 1) */
    page('/koperty-z-nadrukiem', 'monthly', 0.9),
    /* Filar K2 — personalizacja i adresowanie (content-plan.md poz. 2) */
    page('/koperty-personalizowane', 'monthly', 0.9),
    /* Filar K4 — wymiary i specyfikacja formatu DL (content-plan.md poz. 3) */
    page('/koperty-dl', 'monthly', 0.9),
    /* Filar K7 — koperty na vouchery i bony podarunkowe (content-plan.md poz. 4) */
    page('/koperty-na-vouchery', 'monthly', 0.9),
    /* Filar K6 — eleganckie koperty premium (content-plan.md poz. 37) */
    page('/koperty-premium', 'monthly', 0.9),
    /* Supporting LP pod F4 — koperty dla salonów SPA (content-plan.md poz. 19) */
    page('/koperty-dla-salonow-spa', 'monthly', 0.8),
    /* Supporting LP pod F4 — koperty dla restauracji (content-plan.md poz. 23) */
    page('/koperty-dla-restauracji', 'monthly', 0.8),
    /* Supporting LP pod F4 — koperty na bony do salonu fryzjerskiego (content-plan.md poz. 50) */
    page('/koperty-dla-salonow-fryzjerskich', 'monthly', 0.8),
    /* Supporting LP pod F1 — koperty dla kancelarii (content-plan.md poz. 17) */
    page('/koperty-dla-kancelarii', 'monthly', 0.8),
    /* Supporting LP pod F4 — koperty firmowe dla hotelu (content-plan.md poz. 18) */
    page('/koperty-dla-hoteli', 'monthly', 0.8),
    /* Supporting LP pod F4 — koperty na vouchery dla kliniki (content-plan.md poz. 22) */
    page('/koperty-dla-klinik', 'monthly', 0.8),
    /* Supporting LP pod F1 — koperty dla biur rachunkowych (content-plan.md poz. 21) */
    page('/koperty-dla-biur-rachunkowych', 'monthly', 0.8),
    /* Supporting LP pod F1 — koperty na zaproszenia firmowe (content-plan.md poz. 25) */
    page('/koperty-dla-agencji-eventowych', 'monthly', 0.8),
    /* Supporting LP pod F1 — koperty dla biur nieruchomości (content-plan.md poz. 26) */
    page('/koperty-dla-nieruchomosci', 'monthly', 0.8),
    /* Supporting LP pod F1 — koperty na certyfikaty (content-plan.md poz. 27) */
    page('/koperty-na-certyfikaty', 'monthly', 0.8),
    /* Pillar K8 — koperty na pieniądze (content-plan.md poz. 39) */
    page('/koperty-na-pieniadze', 'monthly', 0.9),
    /* Konfigurator jednej koperty z własnym projektem, od 1 sztuki */
    page('/koperta-indywidualna', 'monthly', 0.9),
    page('/blog', 'weekly', 0.8),
    page('/kontakt', 'monthly', 0.7),
    /* Strona podmiotu — encja firmy dla wyszukiwarki i modeli (AboutPage) */
    page('/o-nas', 'yearly', 0.5),
    /* Dokumenty prawne niosą własną datę obowiązywania — bierzemy ją stamtąd,
       więc zmiana regulaminu przepisuje sitemapę bez wpisu w `PAGE_UPDATED`. */
    page('/regulamin', 'yearly', 0.3, TERMS.updated),
    page('/polityka-prywatnosci', 'yearly', 0.3, PRIVACY.updated),
    page('/pliki-cookies', 'yearly', 0.3, COOKIES.updated),
  ];

  /*
   * Strony kolorów (Faza 3). Lista pochodzi z `color-pages.ts`, czyli
   * z jedynego rejestru opublikowanych odcieni — sitemapa nie może wyprzedzić
   * treści. Zdjęcia to trzy kadry katalogowe tego koloru w DL (gładki,
   * z nadrukiem, z personalizacją), po cztery kadry z sekcji `#format-c6` i `#format-k4`,
   * jeśli odcień jest w tym formacie, i kadry aranżacyjne, które strona renderuje.
   */
  const colorPageEntries: MetadataRoute.Sitemap = colorPages().map(({ color, content }) => {
    const path = colorPagePath(color.id);
    return {
      url: `${SITE_URL}${path}`,
      lastModified: PAGE_UPDATED[path],
      changeFrequency: 'monthly',
      priority: 0.7,
      images: [
        color.images?.DL,
        color.printImages?.DL,
        color.personalizedImages?.DL,
        color.images?.C6,
        color.printImages?.C6,
        color.flapPrintImages?.C6,
        color.personalizedImages?.C6,
        color.images?.K4,
        color.printImages?.K4,
        color.flapPrintImages?.K4,
        color.personalizedImages?.K4,
        ...content.shotFiles.map((file) => showcaseSrc(shotByFile(file))),
        ...logoShotsForColor(color.id).map(logoShotSrc),
      ]
        .filter((image): image is string => Boolean(image))
        .map(abs),
    };
  });

  const posts: MetadataRoute.Sitemap = getAllPosts().map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.updated ?? post.date),
    changeFrequency: 'monthly',
    priority: 0.6,
    images: postImages(post),
  }));

  return [...staticPages, ...colorPageEntries, ...posts];
}
