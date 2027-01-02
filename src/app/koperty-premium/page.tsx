import type { Metadata } from 'next';
import Link from 'next/link';

import { ConfigureLink } from '@/components/home/ConfigureLink';
import { EnvelopePlaceholder } from '@/components/ui/EnvelopePlaceholder';
import { LogoShotGrid } from '@/components/ui/LogoShotGrid';
import { ParallaxBackground } from '@/components/ui/ParallaxBackground';
import { ShowcaseGrid } from '@/components/ui/ShowcaseGrid';
import { StickyCta } from '@/components/ui/StickyCta';
import { JsonLd } from '@/components/seo/JsonLd';
import { getPost } from '@/lib/blog';
import {
  BULK_QUOTE_THRESHOLD,
  DL_COLORS,
  COLOR_MAP,
  FORMAT_MAP,
  PRINT_SAFE_MARGIN_MM,
  hasSurfaceFinish,
  weightLabel,
} from '@/lib/catalog';
import { colorPagePath, hasColorPage } from '@/lib/color-pages';
import { PREMIUM_FAQ_ITEMS } from '@/lib/faq';
import { LOGO_SHOTS_BY_PAGE } from '@/lib/logo-shots';
import { DEFAULT_PRICING, DELIVERY_COST, calculatePrice, formatPrice, round2 } from '@/lib/pricing';
import {
  SITE_URL,
  breadcrumbJsonLd,
  faqJsonLd,
  ogImage,
  premiumEnvelopeProductJsonLd,
  webPageJsonLd,
} from '@/lib/seo';
import { shotByFile } from '@/lib/showcase';
import type { EnvelopeConfig } from '@/lib/types';

/**
 * Filar klastra K6 — „koperty premium" (keywords.md K6, content-plan.md poz. 37).
 *
 * Strona ofertowo-wizerunkowa dla klientów B2B oraz organizatorów uroczystości
 * poszukujących kopert o najwyższej jakości wykonania. Wartość „premium"
 * udowadniamy twardymi parametrami poligraficznymi:
 * - gramatura 115–140 g/m² (w tym najgrubszy papier Taupe 140 g/m²),
 * - papier barwiony w masie na wylot (jednolity kolor na zgięciach i krawędziach),
 * - szlachetne wykończenia perłowe i metaliczne w cenie odcieni matowych (2,58 zł brutto/szt.),
 * - brak foliowego okienka adresowego — pełna płaszczyzna papieru ozdobnego,
 * - nadruk logo i personalizacja imienna realizowane już od 10 sztuk.
 *
 * Rozgraniczenia klastrowe (brief SEO/GEO pkt 5.1 i 8):
 * 1. Wobec `/` (Hub): strona główna prezentuje całościowy katalog; tutaj skupiamy
 *    się na fizycznych cechach jakościowych papieru i dowodach klasy premium.
 * 2. Wobec `/koperty-z-nadrukiem` (F1): specyfikacja plików i proces akceptacji
 *    zostają na F1; tutaj akcentujemy dobór kontrastu nadruku na podłożach szlachetnych.
 * 3. Wobec `/koperty-dl` (F3): geometria formatu i tabela dopasowań wkładek
 *    należą do F3; tutaj wymiary DL są jednym wierszem specyfikacji.
 * 4. Wobec stron kolorów `/koperty/[kolor]`: strony kolorów opisują pojedyncze
 *    odcienie; ten filar grupuje całą kolekcję premium i linkuje do nich w dół.
 */

const DL = FORMAT_MAP.DL;
const BASE_PRICE = DEFAULT_PRICING.base.DL;

/** Podstawowa konfiguracja do kalkulacji cenowych na stronie. */
const BASE_CONFIG: EnvelopeConfig = {
  format: 'DL',
  color: 'zloty',
  quantity: 1,
  print: false,
  printFiles: [],
  personalization: false,
  shippingSpeed: 'standard',
};

const plain = calculatePrice({ ...BASE_CONFIG });
const printed = calculatePrice({ ...BASE_CONFIG, print: true });
const personalized = calculatePrice({ ...BASE_CONFIG, print: true, personalization: true });

/** Wyselekcjonowane odcienie o unikalnych cechach materiałowych klasy premium. */
const PREMIUM_HERO_COLOR_IDS = [
  'zloty',
  'biala-perlowa',
  'taupe',
  'srebrna-perlowa',
  'czarny',
  'granatowy',
  'matcha',
  'ciemnozielony',
];

/** Wybrane kadry aranżacyjne pokazujące zastosowania premium. */
const PREMIUM_SHOT_FILES = [
  'zlota-koperta-dl-nadruk-logo-studia-tatuazu',
  'granatowa-koperta-dl-nadruk-logo-kancelarii',
  'taupe-koperta-dl-nadruk-logo-salonu-spa',
  'biala-perlowa-koperta-dl-nadruk-logo-salonu-fryzjerskiego',
  'niebieska-koperta-dl-personalizacja-odreczna',
  'czerwona-koperta-dl-nadruk-logo-restauracji',
];

const PREMIUM_SHOTS = PREMIUM_SHOT_FILES.map(shotByFile);

/**
 * Treści wspierające filar K6 — zasada z content-plan.md: „filar linkuje
 * w dół do 3–6 treści wspierających". Do 14 września 2026 ta strona nie
 * linkowała w dół do żadnej, bo wpis dedykowany klastrowi jeszcze nie
 * powstał, a filar nie mógł na niego czekać: linkował do treści, które
 * odpowiadają na pytania zadawane **na tej stronie**, nawet jeśli w górę
 * linkują do innego filara (ten sam wzorzec co `filesPost` na F4):
 * - brak okienka → wiersz „Przednia ścianka" w tabeli porównawczej i USP hero,
 * - dobór odcienia → sekcja palety, która pokazuje 8 z 19 kolorów,
 * - plik do druku → sekcja kontrastu na podłożach perłowych i metalicznych,
 * - termin realizacji → korespondencja premium ma zwykle twardą datę.
 *
 * 25 września 2026 doszedł wpis dedykowany klastrowi — poz. 38, gramatura
 * papieru — jedyny z tej listy, który linkuje w górę właśnie do tej strony.
 * Odpowiada na pytania z wiersza „Gramatura arkusza" w tabeli porównawczej
 * i z karty Taupe, więc stoi pierwszy i ma dwa odnośniki kontekstowe.
 *
 * `filter` zostawia listę pustą, gdyby wpis zniknął z bazy — nagłówek nie
 * renderuje się wtedy nad pustą siatką.
 */
const weightGuide = getPost('gramatura-papieru-na-koperty');
const noWindowGuide = getPost('koperty-bez-okienka-kiedy-je-wybrac');
const paletteGuide = getPost('paleta-19-kolorow-jak-wybrac-odcien');
const printFilesGuide = getPost('jak-przygotowac-pliki-do-druku-na-kopertach');
const leadTimeGuide = getPost('szybka-realizacja-kopert-terminy-i-ekspres');
const GUIDES = [weightGuide, noWindowGuide, paletteGuide, printFilesGuide, leadTimeGuide].filter(
  (post) => post !== undefined
);

/** Jeden opis dla wyniku wyszukiwania, podglądu odnośnika i danych strukturalnych. */
const PREMIUM_DESCRIPTION =
  'Eleganckie koperty premium DL: papier 115–140 g/m² barwiony w masie, perłowy albo metaliczny, bez okienka. Nadruk logo i adresy odbiorców od 10 sztuk.';

export const metadata: Metadata = {
  title: 'Eleganckie koperty premium DL z nadrukiem logo',
  description: PREMIUM_DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/koperty-premium` },
  openGraph: {
    type: 'website',
    title: 'Eleganckie koperty premium DL z nadrukiem logo',
    description: PREMIUM_DESCRIPTION,
    url: `${SITE_URL}/koperty-premium`,
    images: [
      ogImage(
        'koperty-premium',
        'Eleganckie koperty ozdobne premium DL z papieru barwionego w masie z nadrukiem logo'
      ),
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Eleganckie koperty premium DL z nadrukiem logo',
    description: PREMIUM_DESCRIPTION,
    images: [`${SITE_URL}/images/og/koperty-premium.jpg`],
  },
};

export default function KopertyPremiumPage() {
  const jsonLdData = [
    webPageJsonLd({
      path: '/koperty-premium',
      name: 'Eleganckie koperty premium DL z nadrukiem logo',
      description: PREMIUM_DESCRIPTION,
      type: 'ItemPage',
    }),
    breadcrumbJsonLd([
      { name: 'Strona główna', url: '/' },
      { name: 'Koperty premium', url: '/koperty-premium' },
    ]),
    premiumEnvelopeProductJsonLd(),
    faqJsonLd(PREMIUM_FAQ_ITEMS),
  ];

  return (
    <>
      <JsonLd data={jsonLdData} />

      {/* ── 1. Hero ──────────────────────────────────────────────────────── */}
      <section className="hero hero-with-bg">
        <div className="hero-main-content">
          <ParallaxBackground imageUrl="/images/hero-tlo-2015.webp" />
          <div className="container">
            <nav
              aria-label="Ścieżka nawigacji"
              className="small muted"
              style={{ marginBottom: 'var(--space-4)' }}
            >
              <Link href="/">Strona główna</Link> <span aria-hidden="true">›</span> Koperty premium
            </nav>

            <span className="eyebrow">Kolekcja Premium B2B</span>
            <h1>Eleganckie koperty premium DL 110 × 220 mm</h1>

            {/* Blok odpowiedzi GEO — ekstrahowalny bez kontekstu */}
            <p className="hero-lead">
              Koperty premium w Envelopes to seria ozdobnych kopert DL 110 × 220 mm o gramaturze
              115–140 g/m², z papieru barwionego w masie oraz z wykończeniem perłowym i metalicznym.
              Nie mają okienka adresowego ani wewnętrznego poddruku. Wszystkie 19 kolorów
              oferujemy w równej cenie, z nadrukiem logo już od 10 sztuk.
            </p>

            <div className="row">
              <ConfigureLink format="DL" className="btn btn-lg">
                Skonfiguruj koperty premium
              </ConfigureLink>
              <a href="#wykonczenia" className="btn btn-secondary">
                Zobacz wykończenia i gramatury
              </a>
            </div>
            <p className="small muted" style={{ marginTop: 'var(--space-3)' }}>
              Od {DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze, gładkie albo z logo ·
              Cyfrowa wizualizacja grafika do akceptacji
            </p>
          </div>
        </div>

        {/* ── 2. Pasek faktów ──────────────────────────────────────────────── */}
        <div className="hero-usp-section">
          <div className="container">
            <div className="usp-bar" style={{ flexWrap: 'wrap' }}>
              {[
                {
                  title: 'Gramatura 115–140 g/m²',
                  note: 'Sztywny, mięsisty arkusz gwarantujący pełną dyskrecję i brak prześwitywania',
                },
                {
                  title: 'Szlachetne wykończenia',
                  note: 'Złoty metalik, perła biała i srebrna oraz barwienie w masie — w jednej cenie',
                },
                {
                  title: `Nadruk logo od ${DEFAULT_PRICING.moqWithPrint} sztuk`,
                  note: 'Precyzyjny druk firmowy i adresowanie imienne z akceptacją projektu',
                },
                {
                  title: 'Brak okienka foliowego',
                  note: 'Jednolita przednia ścianka z papieru ozdobnego, bez folii i poddruku',
                },
              ].map((usp) => (
                <div className="usp" key={usp.title}>
                  <span style={{ textAlign: 'left' }}>
                    <strong>{usp.title}</strong>
                    <small>{usp.note}</small>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 3. Tabela porównawcza: Premium vs Standard ───────────────────── */}
      <section className="section" id="porownanie">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Twarde parametry</span>
            <h2>Czym koperta premium różni się od standardowej koperty biurowej</h2>
            <p>
              Różnicę między masową kopertą pocztową a kopertą premium widać w pierwszym kontakcie
              z dłonią. Zamiast wiotkiego papieru biurowego i foliowego okna otrzymują Państwo
              szlachetny arkusz o podwyższonej gramaturze.
            </p>
          </div>

          <div className="table-wrap" style={{ marginTop: 'var(--space-5)' }}>
            <table className="data">
              <caption className="sr-only">
                Porównanie właściwości technicznych kopert premium Envelopes ze standardową kopertą pocztową
              </caption>
              <thead>
                <tr>
                  <th scope="col">Cecha produktu</th>
                  <th scope="col">Koperty premium Envelopes</th>
                  <th scope="col">Standardowa koperta pocztowa</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Gramatura arkusza</th>
                  <td>
                    <strong>115–140 g/m²</strong> (sztywna, wyczuwalnie gruba w dłoni)
                  </td>
                  <td>75–80 g/m² (cienka, podatna na zagniecenia)</td>
                </tr>
                <tr>
                  <th scope="row">Struktura barwienia</th>
                  <td>
                    <strong>Barwienie w masie na wylot</strong> lub perła / metalik
                  </td>
                  <td>Biały papier masowy, często z szarym nadrukiem wewnątrz</td>
                </tr>
                <tr>
                  <th scope="row">Przednia ścianka</th>
                  <td>
                    <strong>Pełna płaszczyzna papieru ozdobnego</strong> (bez okienka)
                  </td>
                  <td>Foliowe okienko adresowe dzielące powierzchnię</td>
                </tr>
                <tr>
                  <th scope="row">Krawędzie i zgięcia</th>
                  <td>
                    <strong>Jednolity kolor na całej grubości</strong> (brak białych przetarć)
                  </td>
                  <td>Biały rdzeń widoczny przy każdym nacięciu i zgięciu</td>
                </tr>
                <tr>
                  <th scope="row">Znakowanie i branding</th>
                  <td>
                    <strong>Nadruk logo i adresowanie imienne od {DEFAULT_PRICING.moqWithPrint} sztuk</strong>
                  </td>
                  <td>Druk masowy opłacalny zazwyczaj od 500–1000 sztuk</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Link w dół do treści wspierającej. Wiersz „Przednia ścianka"
              stwierdza sam fakt — że okienka nie ma. Pytanie „czy brak okienka
              mi nie przeszkodzi" jest pytaniem o obieg korespondencji, więc
              odpowiedź należy do poradnika, nie do tabeli specyfikacji. */}
          {noWindowGuide && (
            <p className="small muted" style={{ marginTop: 'var(--space-4)', maxWidth: '68ch' }}>
              Wiersz „Przednia ścianka" jest jedyną pozycją w tej tabeli, w której standardowa
              koperta ma nad premium przewagę praktyczną: okienko adresowe oszczędza pracę przy
              masowej wysyłce. Kiedy brak okienka jest atutem, a kiedy realnym utrudnieniem,
              rozstrzygamy w poradniku{' '}
              <Link href={`/blog/${noWindowGuide.slug}`}>koperty bez okienka — kiedy je wybrać</Link>
              .
            </p>
          )}

          {/* Link w dół do treści wspierającej K6. Wiersz „Gramatura arkusza"
              podaje sam przedział; to, który odcień ma którą gramaturę i co
              ona zmienia, jest pytaniem o wybór, więc odpowiedź stoi we wpisie. */}
          {weightGuide && (
            <p className="small muted" style={{ marginTop: 'var(--space-3)', maxWidth: '68ch' }}>
              Wiersz „Gramatura arkusza" podaje przedział. Który odcień ma którą gramaturę, ile
              więcej papieru daje każda z nich i czego gramatura nie zmienia, wyjaśniamy w
              poradniku{' '}
              <Link href={`/blog/${weightGuide.slug}`}>gramatura papieru na koperty</Link>.
            </p>
          )}
        </div>
      </section>

      {/* ── 4. Cztery filary materiałowe kolekcji premium ────────────────── */}
      <section className="section section-surface" id="wykonczenia">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Szlachetne papiery</span>
            <h2>Cztery filary materiałowe kolekcji premium</h2>
            <p>
              Wszystkie odcienie w katalogu Envelopes kosztują dokładnie tyle samo —{' '}
              {formatPrice(BASE_PRICE)} brutto za sztukę. Wybór podłoża jest więc decyzją
              o estetyce i charakterze korespondencji, a nie kompromisem budżetowym.
            </p>
          </div>

          <div className="grid grid-2" style={{ gap: 'var(--space-5)' }}>
            <div className="card">
              <span className="eyebrow" style={{ color: 'var(--color-primary)' }}>
                Wykończenie metaliczne
              </span>
              <h3 style={{ fontSize: 20, marginTop: 'var(--space-2)' }}>Złoty z metalicznym połyskiem</h3>
              <p className="small">
                Papier o spektakularnym wykończeniu metalicznym na całej powierzchni arkusza.
                Zmienia jasność pod kątem padania światła, stanowiąc niezastąpioną oprawę dla
                voucherów podarunkowych, zaproszeń na jubileusze oraz korespondencji świątecznej.
              </p>
              <div className="row" style={{ marginTop: 'var(--space-4)' }}>
                <Link href="/koperty/zloty" className="small" style={{ fontWeight: 600 }}>
                  Zobacz stronę koloru Złotego →
                </Link>
              </div>
            </div>

            <div className="card">
              <span className="eyebrow" style={{ color: 'var(--color-primary)' }}>
                Wykończenie perłowe
              </span>
              <h3 style={{ fontSize: 20, marginTop: 'var(--space-2)' }}>Biała i Srebrna Perłowa</h3>
              <p className="small">
                Subtelna, satynowa poświata odbijająca światło bez efektu jaskrawego brokatu.
                Dedykowana dla branży beauty, salonów medycyny estetycznej, marek motoryzacyjnych
                oraz zaproszeń ślubnych.
              </p>
              <div className="row" style={{ marginTop: 'var(--space-4)' }}>
                <span className="small muted">Biała Perłowa · Srebrna Perłowa</span>
              </div>
            </div>

            <div className="card">
              <span className="eyebrow" style={{ color: 'var(--color-primary)' }}>
                Gramatura 140 g/m²
              </span>
              <h3 style={{ fontSize: 20, marginTop: 'var(--space-2)' }}>Taupe (Szarobrązowy)</h3>
              <p className="small">
                Najgrubszy i najsztywniejszy papier w całym katalogu. Ziemisty, szarobrązowy
                odcień w połączeniu z gramaturą 140 g/m² tworzy bezkompromisowy standard dla
                pism zarządczych, aktów notarialnych oraz ofert deweloperskich.
                {weightGuide && (
                  <>
                    {' '}
                    Podział wszystkich odcieni na gramatury opisujemy w poradniku{' '}
                    <Link href={`/blog/${weightGuide.slug}`}>gramatura papieru na koperty</Link>.
                  </>
                )}
              </p>
              <div className="row" style={{ marginTop: 'var(--space-4)' }}>
                <Link href="/koperty/taupe" className="small" style={{ fontWeight: 600 }}>
                  Zobacz stronę koloru Taupe →
                </Link>
              </div>
            </div>

            <div className="card">
              <span className="eyebrow" style={{ color: 'var(--color-primary)' }}>
                Barwienie w masie
              </span>
              <h3 style={{ fontSize: 20, marginTop: 'var(--space-2)' }}>Głębokie maty (Czarny, Granat, Matcha)</h3>
              <p className="small">
                Pigment wprowadzany do struktury papieru na etapie produkcji masy celulozowej.
                Zapewnia aksamitną, nieodbijającą światła płaszczyznę i stuprocentową jednolitość
                koloru na krawędziach po rozcięciu i zgięciu klapki.
              </p>
              <div className="row" style={{ marginTop: 'var(--space-4)' }}>
                <Link href="/koperty/czarny" className="small" style={{ fontWeight: 600 }}>
                  Zobacz czarne koperty →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 5. Galeria realizacji i kadrów aranżacyjnych ─────────────────── */}
      <section className="section" id="galeria">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Realizacje i inspiracje</span>
            <h2>Koperty premium w użyciu biznesowym i okolicznościowym</h2>
            <p>
              Poniższe kadry przedstawiają rzeczywisty wygląd kopert DL z nadrukiem firmowym
              oraz personalizacją imienną na wybranych papierach ozdobnych.
            </p>
          </div>

          <ShowcaseGrid
            shots={PREMIUM_SHOTS}
            columns={3}
            spec="full"
          />

          <h3 style={{ marginTop: 'var(--space-7)' }}>
            Logo na papierze czarnym, metalicznym i perłowym
          </h3>
          <p style={{ maxWidth: '68ch' }}>
            Na czarnej kopercie złote logo drukujemy farbami CMYK, więc jest matowe i nie błyszczy jak
            folia. Na Złotej i Srebrnej Perłowej połysk daje sam papier, a znak w ciemnym kolorze
            zostaje na nim wyraźny. Na Granatowej Perłowej sprawdza się logo w bieli.
          </p>
          <LogoShotGrid shots={LOGO_SHOTS_BY_PAGE['/koperty-premium']} />
        </div>
      </section>

      {/* ── 6. Paleta wybranych odcieni premium ──────────────────────────── */}
      <section className="section section-surface" id="kolory">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Paleta 19 odcieni</span>
            <h2>Najczęściej wybierane odcienie w segmencie premium</h2>
            <p>
              Wszystkie odcienie są dostępne od ręki w formacie DL. Każda koperta kosztuje tyle
              samo — bez dopłat za wykończenia specjalne.
            </p>
          </div>

          <div className="grid grid-4" style={{ gap: 'var(--space-4)' }}>
            {PREMIUM_HERO_COLOR_IDS.map((colorId) => {
              const color = COLOR_MAP[colorId];
              if (!color) return null;
              const hasPage = hasColorPage(color.id);

              return (
                <div key={color.id} className="card" style={{ padding: 'var(--space-4)' }}>
                  <EnvelopePlaceholder
                    format="DL"
                    colorId={color.id}
                    ratio="photo"
                    hideCaption
                    size="sm"
                  />
                  <strong style={{ display: 'block', fontSize: 16, marginTop: 'var(--space-3)' }}>
                    Koperta DL {color.name}
                  </strong>
                  <span className="small muted" style={{ display: 'block', marginBottom: 'var(--space-3)' }}>
                    {color.weight ? weightLabel(color.weight) : '115 g/m²'}
                    {/* Warunek schodzi z `hasSurfaceFinish()`, a nie z samego
                        `finish`: papier eko ma wpisane wykończenie, ale **jest**
                        barwiony w masie, więc gałąź na sam `finish` powiedziałaby
                        o nim co innego niż tabela specyfikacji na stronie koloru. */}
                    {hasSurfaceFinish(color.finish) ? ` · ${color.finish}` : ' · barwiony w masie'}
                  </span>
                  <div className="row" style={{ gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                    <ConfigureLink
                      format="DL"
                      color={color.id}
                      className="btn btn-sm"
                    >
                      Wybierz
                    </ConfigureLink>
                    {hasPage && (
                      <Link
                        href={colorPagePath(color.id)}
                        className="small"
                        style={{ alignSelf: 'center' }}
                      >
                        Szczegóły →
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="small muted" style={{ marginTop: 'var(--space-5)', textAlign: 'center' }}>
            W ofercie posiadamy łącznie {DL_COLORS.length} kolorów.{' '}
            <Link href="/#kolory">Zobacz pełną paletę na stronie głównej</Link>.
          </p>

          {/* Link w dół: ta sekcja pokazuje, które odcienie wybierane są
              najczęściej. Metoda doboru — podział palety, kontrast pod nadruk,
              perła a barwienie w masie — należy do poradnika. */}
          {paletteGuide && (
            <p className="small muted" style={{ marginTop: 'var(--space-3)', textAlign: 'center' }}>
              Jeżeli odcień ma wynikać z identyfikacji wizualnej marki, a nie z upodobania, cały
              podział palety i dobór tła pod logo opisaliśmy w poradniku{' '}
              <Link href={`/blog/${paletteGuide.slug}`}>
                paleta 19 kolorów — jak wybrać odcień
              </Link>
              .
            </p>
          )}
        </div>
      </section>

      {/* ── 7. Sekcja „Dla kogo" — 8 zastosowań B2B i VIP ───────────────── */}
      <section className="section" id="zastosowania">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Zastosowania</span>
            <h2>Dla kogo projektujemy koperty klasy premium</h2>
            <p>
              Koperty premium zamawiają firmy i instytucje, dla których korespondencja jest
              częścią obsługi klienta: list, umowa albo karta powitalna trafia prosto do jego rąk.
            </p>
          </div>

          <div className="grid grid-2" style={{ gap: 'var(--space-5)' }}>
            <div className="card">
              <h3 style={{ fontSize: 19 }}>Kancelarie prawne i notarialne</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Akty notarialne, opinie prawne i poufne umowy. Sztywny arkusz 115–140 g/m² w odcieniach
                Czarnym, Granatowym lub Taupe chroni dokument przed zagnieceniami i wzmacnia powagę pisma.
                Typologię pism i adresowanie wielu klientów naraz opisaliśmy na stronie{' '}
                <Link href="/koperty-dla-kancelarii">koperty dla kancelarii</Link>.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Zarządy spółek i relacje inwestorskie</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Raporty roczne, listy gratulacyjne, powołania na stanowiska i korespondencja z kluczowymi
                akcjonariuszami. Koperta bez okienka zapewnia dyskrecję przed otwarciem. Sprawozdanie
                i raport z audytu wysyła zwykle obsługujące spółkę biuro — jego kalendarz wysyłek
                opisaliśmy na stronie{' '}
                <Link href="/koperty-dla-biur-rachunkowych">koperty dla biur rachunkowych</Link>.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Hotele boutique i resorty 5*</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Karty powitalne dla gości VIP, vouchery pobytowe i rachunki w eleganckiej oprawie.
                Wykończenia Złote i Perłowe pasują do sali galowej i recepcji z ciepłym światłem. Dobór
                odcienia do pokoju, sali galowej i obiektu w naturze opisaliśmy na stronie{' '}
                <Link href="/koperty-dla-hoteli">koperty firmowe dla hotelu</Link>.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Kliniki medycyny estetycznej i SPA</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Bony podarunkowe na zabiegi i zaproszenia na konsultacje. Koperta staje się
                integralną częścią prezentu wręczanego bliskiej osobie. Dobór koloru i kalendarz
                sezonowy sprzedaży bonów opisaliśmy na stronie{' '}
                <Link href="/koperty-dla-salonow-spa">koperty dla salonów SPA</Link>, a wybór
                między bielą a perłą w gabinecie zabiegowym — na stronie{' '}
                <Link href="/koperty-dla-klinik">koperty na vouchery dla kliniki</Link>.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Salony jubilerskie i marki modowe</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Certyfikaty autentyczności kamieni szlachetnych, podziękowania za zakup biżuterii
                i karty stałego klienta dołączane do paczek z zamówieniem.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Agencje eventowe i PR</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Zaproszenia na premiery marek, gale jubileuszowe i pokazy mody. Możliwość wykonania
                personalizacji imiennej sprawia, że każde zaproszenie zyskuje indywidualny
                charakter. Kalendarz kampanii zapraszającej i nakład liczony listą gości stoją na
                stronie{' '}
                <Link href="/koperty-dla-agencji-eventowych">koperty na zaproszenia firmowe</Link>.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Pracownie architektoniczne i deweloperzy</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Koncepcje projektowe, umowy rezerwacyjne apartamentów i zaproszenia na odbiory lokali.
                Minimalistyczna Szarość i Błękit Łupkowy oddają nowoczesną stylistykę designu. Ścieżkę
                transakcji i dobór odcienia do palety inwestycji opisaliśmy na stronie{' '}
                <Link href="/koperty-dla-nieruchomosci">koperty dla biur nieruchomości</Link>.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Uroczystości ślubne i jubileusze VIP</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Podziękowania dla gości, zaproszenia podłużne oraz eleganckie wręczanie upominków
                finansowych bez konieczności składania banknotów. Ofertę kopert pod prezent
                pieniężny opisaliśmy na stronie{' '}
                <Link href="/koperty-na-pieniadze">koperty na pieniądze</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── 8. Znakowanie i kontrast na podłożach premium ────────────────── */}
      <section className="section section-surface" id="nadruk">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Precyzja druku</span>
            <h2>Znakowanie logo i personalizacja na papierach szlachetnych</h2>
            <p>
              Druk na papierze barwionym w masie oraz na powierzchniach perłowych i metalicznych
              wymaga rygorystycznego doboru kontrastu barwnego.
            </p>
          </div>

          <div className="grid grid-3" style={{ gap: 'var(--space-5)' }}>
            <div className="card">
              <h3 style={{ fontSize: 19 }}>Druk jasny na ciemnych papierach</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Na odcieniach Czarnym, Granatowym i Butelkowej Zieleni drukujemy czystą bielą,
                srebrem lub ciepłym kremem. Jasny nadruk zachowuje pełną ostrość drobnych detali
                i czytelność logotypu z dużej odległości.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Druk ciemny na złocie i perle</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Na papierze Złotym metalicznym oraz na Białej i Srebrnej Perle stosujemy głęboką
                czerń, ciemny grafit lub granat. Ciemny znak tworzy szlachetny, wyrazisty kontrast
                z mieniącą się płaszczyzną podłoża.
              </p>
            </div>

            <div className="card">
              <h3 style={{ fontSize: 19 }}>Wizualizacja do akceptacji przed drukiem</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Po złożeniu zamówienia nasz grafik przygotowuje cyfrową wizualizację na tle
                wybranego koloru papieru. Do produkcji trafia wyłącznie wersja jednoznacznie
                zaakceptowana przez Państwa.
              </p>
            </div>
          </div>

          {/* Link w dół. Specyfikacja pliku i proces akceptacji zostają na F1
              (rozgraniczenie 2 w nagłówku pliku) — poradnik jest treścią
              wspierającą, więc odsyłamy do niego, a nie powtarzamy wymagań.
              Hak jest tutejszy: na papierze barwionym w masie JPG z białym
              tłem daje widoczny prostokąt wokół logo. */}
          {printFilesGuide && (
            <p className="small muted" style={{ marginTop: 'var(--space-5)', maxWidth: '68ch' }}>
              Kontrast zaczyna się od pliku. Logo w JPG zawsze niesie tło, najczęściej białe —
              na papierze Granatowym czy Ecru wokół znaku wyjdzie wtedy widoczny prostokąt. Znak
              wektorowy albo PNG z przezroczystym tłem tego nie robi, a na ciemnych odcieniach
              najczystszy efekt daje jednokolorowa wersja logo w bieli. Komplet wymagań, włącznie
              z marginesem {PRINT_SAFE_MARGIN_MM} mm od krawędzi, zebraliśmy w poradniku{' '}
              <Link href={`/blog/${printFilesGuide.slug}`}>
                jak przygotować pliki do druku na kopertach
              </Link>
              .
            </p>
          )}
        </div>
      </section>

      {/* ── 9. Kiedy koperta premium nie jest potrzebna (Caution) ────────── */}
      <section className="section">
        <div className="container container-narrow">
          <div className="plate" style={{ borderLeft: '3px solid var(--color-gold, #c5a880)' }}>
            <h3 style={{ fontSize: 18, marginTop: 0 }}>
              Kiedy koperta premium nie jest najlepszym wyborem
            </h3>
            <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
              Gdy celem jest masowa, zautomatyzowana wysyłka korespondencji transakcyjnej w tysiącach
              sztuk (np. masowe faktury papierowe do klientów indywidualnych lub wyciągi bankowe).
              W takich scenariuszach tańszym i bardziej funkcjonalnym rozwiązaniem jest masowa koperta
              biurowa z okienkiem adresowym przystosowana do maszynowego pakowania.
            </p>
            <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
              Koperty premium projektujemy pod sytuacje, w których przesyłka ma budować bezpośrednią
              relację: przy wręczeniu albo po wyjęciu ze skrzynki ma się odróżniać od rachunków i reklam.
            </p>
          </div>
        </div>
      </section>

      {/* ── 10. FAQ ──────────────────────────────────────────────────────── */}
      <section className="section section-surface" id="faq">
        <div className="container container-narrow">
          <div className="section-head">
            <span className="eyebrow">Pytania</span>
            <h2>Najczęstsze pytania o koperty premium</h2>
          </div>

          {PREMIUM_FAQ_ITEMS.map((item) => (
            <details className="faq-item" key={item.question}>
              <summary>
                <h3 style={{ display: 'inline', fontSize: 17, fontFamily: 'inherit' }}>
                  {item.question}
                </h3>
              </summary>
              <div className="faq-answer">{item.answer}</div>
            </details>
          ))}
        </div>
      </section>

      {/* ── 10b. Treści wspierające filar ────────────────────────────────
          Filar linkuje w dół do 3–6 poradników (zasada z content-plan.md).
          Przy jednym wpisie renderujemy pojedynczą kartę zamiast siatki,
          żeby nie zostawiać pustych kolumn — ten sam wybór co na F2 i F3. */}
      {GUIDES.length > 0 && (
        <section className="section" id="poradniki">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Poradniki</span>
              <h2>Zanim zamówią Państwo koperty premium</h2>
              <p>
                Ta strona odpowiada na pytanie, czym koperta premium różni się od biurowej.
                Poniższe poradniki prowadzą przez decyzje, które podejmują Państwo przed
                otwarciem konfiguratora: gramatura papieru, brak okienka, odcień papieru, plik
                z logo i termin liczony wstecz od dnia wydarzenia.
              </p>
            </div>

            <div
              className={
                GUIDES.length > 4 ? 'grid grid-3' : GUIDES.length > 1 ? 'grid grid-2' : undefined
              }
              style={{ gap: 'var(--space-5)' }}
            >
              {GUIDES.map((post) => (
                <article className="card card-lg" key={post.slug}>
                  <span className="badge">{post.category}</span>
                  <h3 style={{ fontSize: 21, marginTop: 'var(--space-3)' }}>
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h3>
                  <p className="small" style={{ marginTop: 'var(--space-2)' }}>
                    {post.lead}
                  </p>
                  <p className="small muted" style={{ marginBottom: 0 }}>
                    {post.readingMinutes} min czytania
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── 11. Podsumowanie i linkowanie ────────────────────────────────── */}
      <section className="section">
        <div className="container">
          <div className="card" style={{ padding: 'var(--space-6)', textAlign: 'center' }}>
            <h2 style={{ fontSize: 24, margin: '0 0 var(--space-3)' }}>
              Koperty premium dopasowane do identyfikacji Państwa firmy
            </h2>
            <p className="muted" style={{ maxWidth: '64ch', margin: '0 auto var(--space-5)' }}>
              Koperty gładkie wysyłamy w {DEFAULT_PRICING.leadDaysPlain} dni robocze, a wersje z logo
              i personalizacją realizujemy od {DEFAULT_PRICING.moqWithPrint} sztuk w{' '}
              {DEFAULT_PRICING.leadDaysStandard} dni roboczych.
            </p>
            <div className="row" style={{ justifyContent: 'center', gap: 'var(--space-4)' }}>
              <ConfigureLink format="DL" className="btn btn-lg">
                Przejdź do konfiguratora
              </ConfigureLink>
              <Link href="/koperty-z-nadrukiem" className="btn btn-secondary">
                Więcej o nadruku logo
              </Link>
            </div>
          </div>
        </div>
      </section>

      <StickyCta
        label="Skonfiguruj koperty premium DL"
        format="DL"
      />
    </>
  );
}
