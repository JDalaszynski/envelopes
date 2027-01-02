import type { Metadata } from 'next';
import Link from 'next/link';

import { ConfigureLink } from '@/components/home/ConfigureLink';
import { EnvelopePlaceholder } from '@/components/ui/EnvelopePlaceholder';
import { ParallaxBackground } from '@/components/ui/ParallaxBackground';
import { ShowcaseGrid } from '@/components/ui/ShowcaseGrid';
import { StickyCta } from '@/components/ui/StickyCta';
import { JsonLd } from '@/components/seo/JsonLd';
import { getPost } from '@/lib/blog';
import { colorPagePath, hasColorPage } from '@/lib/color-pages';
import { DL_COLORS, COLOR_MAP, FORMAT_MAP, maxInsertSize } from '@/lib/catalog';
import { MONEY_FAQ_ITEMS } from '@/lib/faq';
import { DEFAULT_PRICING, DELIVERY_COST, calculatePrice, formatPrice } from '@/lib/pricing';
import {
  breadcrumbJsonLd,
  faqJsonLd,
  moneyEnvelopeProductJsonLd,
  ogImage,
  productId,
  webPageJsonLd,
} from '@/lib/seo';
import { shotByFile } from '@/lib/showcase';
import type { EnvelopeConfig } from '@/lib/types';

/**
 * Pillar (LP) klastra K8 — „koperty na pieniądze" (keywords.md K8,
 * content-plan.md poz. 39, Faza 4 — wykonana wyprzedzająco we wrześniu).
 *
 * **Wyprzedzenie kolejki planu.** K8 ma duży wolumen i szczyt sezonowy
 * w grudniu; domena potrzebuje 3–6 miesięcy dojrzewania w indeksie (ta sama
 * zasada, która przesunęła poz. 19 i 23 przed poz. 17). Prerekwizyt planu —
 * wdrożenie K1, K2, K7 — jest spełniony: wszystkie trzy filary istnieją.
 *
 * **Jedyny pillar z dominującym klientem detalicznym.** W przeciwieństwie do
 * pozostałych filarów, klient kupuje koperty pod uroczystości rodzinne
 * (wesele, komunia, chrzciny), nie serię pod jedno zamówienie firmowe. Do
 * 12 października 2026 głównym argumentem strony było MOQ 1 sztuka; od tego
 * dnia koperta gładka ma minimum `moqWithoutPrint` sztuk, więc strona mówi
 * o komplecie na kilka okazji. Od 30 grudnia 2026 gość z jednym prezentem ma
 * drugą drogę: kopertę indywidualną od 1 sztuki (`/koperta-indywidualna`).
 * Stoi w leadzie, w pasku faktów, w sekcji `#nadruk` i w tabeli cen.
 *
 * **Termin realizacji podany nad CTA — decyzja z content-plan.md, nie
 * stylistyczna.** Klient detaliczny szuka koperty „na już". Koperta gładka
 * idzie w 2 dni robocze — to szybko, ale nie tego samego dnia. Zdanie o tym
 * stoi w leadzie hero, w pasku faktów i w sekcji kosztowej, zawsze przed
 * przyciskiem CTA, żeby nie generować odbić i reklamacji.
 *
 * **Własny `Product` i własny `FAQPage`** — pierwszy raz od czasu poz. 17/19/23,
 * które pożyczały węzeł produktu filara. Ten pillar stoi bezpośrednio pod
 * Hub `/`, ma własną frazę główną i własną, niepowtarzalną intencję
 * detaliczną, więc zasługuje na pełny komplet danych strukturalnych.
 *
 * **Rozgraniczenie wobec F3 (`/koperty-dl`).** `DL_FAQ_ITEMS` ma już pytanie
 * „Czy w kopercie DL zmieści się banknot?" z wymiarami trzech nominałów —
 * ten pillar go nie powtarza, tylko odsyła i dokłada pytanie o dwa banknoty
 * naraz, którego F3 nie ma.
 *
 * **Jedyny realny kadr to kadr ślubny „W dniu Ślubu"** na Białej Perłowej
 * (`biala-perlowa-koperta-dl-nadruk-w-dniu-slubu`, `USE_CASE_SHOTS`). Treść
 * wokół niego musi trzymać się pieniędzy, nie zaproszeń — kadr pokazuje
 * kopertę na prezent pieniężny wręczaną na weselu, a zaproszenie kwadratowe
 * wymagałoby formatu K4 (ostrzeżenie
 * w `showcase.ts`).
 */

const DL = FORMAT_MAP.DL;
const MAX_INSERT = maxInsertSize(DL);

const BASE_CONFIG: EnvelopeConfig = {
  format: 'DL',
  color: '',
  quantity: 1,
  print: false,
  printFiles: [],
  personalization: false,
  shippingSpeed: 'standard',
};

const plain = calculatePrice({ ...BASE_CONFIG });
const printed = calculatePrice({ ...BASE_CONFIG, print: true });
const personalized = calculatePrice({ ...BASE_CONFIG, personalization: true });
/** Koperta indywidualna: pierwsza sztuka wzoru z nadrukiem po jednej stronie */
const singleFirst = DEFAULT_PRICING.individual.first;

const WEDDING_SHOT = shotByFile('biala-perlowa-koperta-dl-nadruk-w-dniu-slubu');

/** Dwa odcienie odświętne obok Białej Perłowej — złoty i srebrny połysk. */
const FESTIVE_COLOR_IDS = ['zloty', 'srebrna-perlowa'];

/** Sześć okazji, w których gotówka w kopercie jest normą — keywords.md K8. */
const OCCASIONS: { name: string; text: string }[] = [
  {
    name: 'Wesele',
    text: 'Gość wręcza kopertę przy życzeniach albo wkłada ją do skrzynki na prezenty. W kopercie DL obok banknotów mieści się kartka z życzeniami i podpisem.',
  },
  {
    name: 'Komunia',
    text: 'Koperta na komunię jest zwykle jasna: Biała Perłowa, Ecru albo Biały. Na matowym Ecru i Białym długopis nie zostawia smug, więc imię dziecka można dopisać ręcznie.',
  },
  {
    name: 'Chrzciny',
    text: 'Kopertę na chrzest odbierają rodzice, więc podpis na kartce w środku przyda się im po latach. Pasuje Błękitna, Różowa, Ecru albo Biała Perłowa.',
  },
  {
    name: 'Urodziny, także osiemnaste',
    text: 'Koperta na 18 urodziny nie musi być pastelowa: czarna albo granatowa wygląda poważniej. Długopis jest na niej nieczytelny, więc życzenia i podpis zostają na kartce w środku.',
  },
  {
    name: 'Święta Bożego Narodzenia',
    text: 'Koperta na pieniądze pod choinkę dla starszych dzieci i dalszej rodziny. Czerwony, Zielony i Złoty pasują do opakowań pozostałych prezentów.',
  },
  {
    name: 'Premie i nagrody firmowe',
    text: 'Nagroda w konkursie pracowniczym albo premia wręczana do ręki, w kopercie z logo firmy. Od 10 sztuk na każdej kopercie może być inne imię.',
  },
];

/**
 * Treści wspierające filar K8 — zasada z content-plan.md: „filar linkuje
 * w dół do 3–6 treści wspierających". Do 14 września 2026 ta strona nie
 * linkowała w dół do żadnej, bo wpisy dedykowane klastrowi nie istniały.
 * Filar nie czeka na własne wpisy — linkuje do tych, które odpowiadają na
 * pytania zadawane **na tej stronie**, choć w górę linkują do innych filarów
 * (ten sam wzorzec co `filesPost` na F4):
 * - dobór odcienia → sekcja koloru pokazuje 3 z 19 odcieni,
 * - próg 10 sztuk → najostrzejsze tarcie tej strony: klient detaliczny
 *   potrzebuje jednej lub kilku kopert, a minimum serii wynosi 10 (pytanie stoi już
 *   w `MONEY_FAQ_ITEMS`, ale odpowiedź „bo tyle wynosi minimalny nakład" nie
 *   tłumaczy, skąd ten nakład się bierze),
 * - imię na kopercie → karta personalizacji; od 24 września 2026 prowadzi do
 *   wpisu z poz. 40, który rozstrzyga, kiedy ta usługa się opłaca,
 * - termin realizacji → uroczystość ma datę, a licznik rusza po wpłacie.
 *
 * Poz. 40 wypchnęła z listy poradnik o liście imion
 * (`koperty-z-imieniem-i-nazwiskiem-jak-przygotowac-liste`) — przegląd
 * zapowiedziany 14 września. Przygotowanie danych jest krokiem po decyzji,
 * o której mówi ta strona, a wpis z poz. 40 sam do tego poradnika odsyła.
 * Siatka była 2 × 2.
 * - dobór koperty do wesela → od 8 października 2026 (poz. 44) pierwsza karta
 *   listy: ślub jest najczęstszą okazją w tym klastrze (sekcja `#okazje`),
 *   a wpis odpowiada gościowi na pytania, których ta strona nie zadaje —
 *   kartka z życzeniami obok banknotów, podpis i odcień do zaproszenia.
 *   Pięć kart układało się w siatkę 3 + 2, jak na F2.
 * - co napisać na kopercie → od 22 grudnia 2026 druga karta listy. Karty
 *   okazji mówią, gdzie złożyć podpis, a wpis daje gotowe formuły na komunię,
 *   chrzest, urodziny i dla księdza. Sześć kart to siatka 3 + 3 i górna
 *   granica z briefu (3-6 treści wspierających).
 *
 * Świadomie **pominięte**: `jak-wreczyc-bon-podarunkowy...` i
 * `koperta-ozdobna-na-voucher...`. Oba opisują wydanie bonu przez firmę
 * usługową, czyli intencję klastra K7 — wciągnięcie ich tutaj rozmyłoby
 * granicę między prezentem pieniężnym a voucherem.
 */
const paletteGuide = getPost('paleta-19-kolorow-jak-wybrac-odcien');
const moqGuide = getPost('dlaczego-koperty-z-nadrukiem-od-10-sztuk');
const namedEnvelopeGuide = getPost('personalizowana-koperta-na-pieniadze-kiedy-warto');
const leadTimeGuide = getPost('szybka-realizacja-kopert-terminy-i-ekspres');
const weddingGuide = getPost('koperty-na-pieniadze-na-slub-format-i-kolor');
const signGuide = getPost('jak-podpisac-koperte');
const GUIDES = [
  weddingGuide,
  signGuide,
  namedEnvelopeGuide,
  paletteGuide,
  moqGuide,
  leadTimeGuide,
].filter((post) => post !== undefined);

const moneyTitle = `Koperty na pieniądze — ozdobne, w ${DL_COLORS.length} kolorach`;
const moneyDescription = `Ozdobna koperta na pieniądze na wesele, komunię lub chrzciny. Gładka od ${DEFAULT_PRICING.moqWithoutPrint} sztuk po ${formatPrice(plain.unitTotal)} brutto albo jedna z własnym tekstem lub zdjęciem.`;

export const metadata: Metadata = {
  title: moneyTitle,
  description: moneyDescription,
  keywords: [
    'koperty na pieniądze',
    'ozdobna koperta na pieniądze',
    'koperta ozdobna na pieniądze',
    'kolorowe koperty na pieniądze',
    /* `personalizowana koperta na pieniądze` przeszła 24 września 2026 do
       wpisu z poz. 40 — jedna fraza ma jednego właściciela w serwisie.
       Strona nadal opisuje usługę w karcie personalizacji i linkuje stamtąd
       do wpisu; zmiana dotyczy wyłącznie rejestru fraz. */
  ],
  alternates: { canonical: '/koperty-na-pieniadze' },
  openGraph: {
    type: 'website',
    title: `${moneyTitle} — Envelopes`,
    description: moneyDescription,
    url: '/koperty-na-pieniadze',
    images: [
      ogImage(
        'koperty-na-pieniadze',
        'Koperta DL Biała Perłowa z czarnym nadrukiem „W dniu Ślubu" pismem odręcznym, na białych deskach'
      ),
    ],
  },
};

export default function MoneyEnvelopesPage() {
  return (
    <>
      <JsonLd
        data={webPageJsonLd({
          path: '/koperty-na-pieniadze',
          type: 'ItemPage',
          name: moneyTitle,
          description: moneyDescription,
          mainEntityId: productId('/koperty-na-pieniadze'),
          image: ogImage('koperty-na-pieniadze', '').url,
          breadcrumb: true,
        })}
      />
      <JsonLd data={moneyEnvelopeProductJsonLd()} />
      <JsonLd data={faqJsonLd(MONEY_FAQ_ITEMS)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Strona główna', url: '/' },
          { name: 'Koperty na pieniądze', url: '/koperty-na-pieniadze' },
        ])}
      />

      {/* ── Hero — blok odpowiedzi GEO, minimum i termin realizacji nad CTA ── */}
      <section className="hero hero-with-bg">
        <div className="hero-main-content">
          <ParallaxBackground imageUrl="/images/hero-tlo-2015.webp" />
          <div className="container">
            <nav
              aria-label="Ścieżka nawigacji"
              className="small muted"
              style={{ marginBottom: 'var(--space-4)' }}
            >
              <Link href="/">Strona główna</Link> <span aria-hidden="true">›</span> Koperty na
              pieniądze
            </nav>

            <span className="eyebrow">Prezent pieniężny</span>
            <h1>Koperty na pieniądze</h1>
            <p className="hero-lead">
              Koperta na pieniądze w formacie DL {DL.dimensions}: na wesele, komunię, chrzciny,
              urodziny albo jako nagroda w firmie. Banknot wchodzi płasko, bez składania. Koperta
              gładka kosztuje {formatPrice(plain.unitTotal)} brutto za sztukę, a zamawia się ją od{' '}
              {DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze. Jedną kopertę, z własnym
              tekstem albo zdjęciem, za {formatPrice(singleFirst)} brutto{' '}
              <Link href="/koperta-indywidualna">zaprojektują Państwo sami</Link>.{' '}
              <strong>
                Kopertę gładką wysyłamy w {DEFAULT_PRICING.leadDaysPlain} dni robocze — to najszybsza opcja
                w naszej ofercie, ale nie jest to wysyłka tego samego dnia.
              </strong>
            </p>

            <div className="row">
              <ConfigureLink format="DL" color="biala-perlowa" className="btn btn-lg">
                Wybierz kopertę na pieniądze
              </ConfigureLink>
              <Link href="#kolory" className="btn btn-secondary">
                Zobacz kolory
              </Link>
            </div>
            <p className="small muted" style={{ marginTop: 'var(--space-3)' }}>
              Do każdego zamówienia wystawiamy fakturę VAT, także bez numeru NIP. Koperty gładkie
              podlegają zwrotowi w ciągu 14 dni na zasadach ogólnych.
            </p>
          </div>
        </div>

        <div className="hero-usp-section">
          <div className="container">
            <div className="usp-bar" style={{ flexWrap: 'wrap' }}>
              {[
                {
                  title: 'Od 1 sztuki',
                  note: `Z własnym projektem, a gładkie od ${DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym kolorze`,
                },
                {
                  title: `${formatPrice(plain.unitTotal)} brutto/szt.`,
                  note: 'Koperta gładka, cena niezależna od koloru i ilości',
                },
                {
                  title: `${DEFAULT_PRICING.leadDaysPlain} dni robocze`,
                  note: 'Najszybsza opcja — nie wysyłka tego samego dnia',
                },
                {
                  title: '19 kolorów',
                  note: 'Perła i metalik w tej samej cenie co odcienie podstawowe',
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

      {/* ── Dlaczego koperta ozdobna zamiast zwykłej pocztowej ── */}
      <section className="section section-surface" id="dlaczego">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Po co koperta</span>
            <h2>Dlaczego pieniądze w prezencie wręcza się w kopercie ozdobnej</h2>
          </div>

          <div className="grid grid-3" style={{ gap: 'var(--space-5)' }}>
            <div className="card">
              <h3 style={{ fontSize: 19 }}>Banknot dociera płaski</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Największa wkładka mieszcząca się w kopercie DL to {MAX_INSERT.short} ×{' '}
                {MAX_INSERT.long} mm — każdy nominał wchodzi bez składania, a koperta nie robi się
                nieporęczna w torebce czy kieszeni marynarki.
              </p>
            </div>
            <div className="card">
              <h3 style={{ fontSize: 19 }}>Opakowanie jest częścią prezentu</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Gotówka wręczona w zwykłej, białej kopercie pocztowej wygląda przypadkowo. Papier
                barwiony w masie i brak okienka adresowego sprawiają, że prezent wygląda na
                przemyślany, zanim ktokolwiek zajrzy do środka.
              </p>
            </div>
            <div className="card">
              <h3 style={{ fontSize: 19 }}>Jedno zamówienie na kilka uroczystości</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                Koperty gładkie zamawia się od {DEFAULT_PRICING.moqWithoutPrint} sztuk w jednym
                kolorze. Koperta bez nadruku nie ma daty ani napisu, więc to samo zamówienie
                obsługuje wesela, komunie i urodziny przez cały rok.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Okazje — sześć sytuacji z keywords.md K8 ── */}
      <section className="section" id="okazje">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Okazje</span>
            <h2>Koperta na pieniądze na wesele, komunię, chrzest i urodziny</h2>
            <p>
              Koperta jest ta sama, zmienia się kolor i to, kto ją otwiera. Przy każdej okazji
              podpowiadamy odcień i sposób podpisania.
            </p>
          </div>

          <div className="grid grid-3" style={{ gap: 'var(--space-5)' }}>
            {OCCASIONS.map((occasion) => (
              <div className="card" key={occasion.name}>
                <h3 style={{ fontSize: 19 }}>{occasion.name}</h3>
                <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                  {occasion.text}
                </p>
                {/* Linki w dół: karta o weselu prowadzi do wpisu z poz. 44 (kartka,
                    podpis i odcień do zaproszenia), karta o komunii do wzorów
                    podpisu. Pozostałe okazje zostają przy tekście strony. */}
                {occasion.name === 'Wesele' && weddingGuide && (
                  <p className="small muted" style={{ margin: 'var(--space-2) 0 0' }}>
                    Jaki format i kolor wybrać na ślub, opisujemy w poradniku{' '}
                    <Link href={`/blog/${weddingGuide.slug}`}>koperty na pieniądze na ślub</Link>.
                  </p>
                )}
                {occasion.name === 'Komunia' && signGuide && (
                  <p className="small muted" style={{ margin: 'var(--space-2) 0 0' }}>
                    Gotowe wzory do przepisania są w poradniku{' '}
                    <Link href={`/blog/${signGuide.slug}`}>jak podpisać kopertę</Link>.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Kolor — realny kadr ślubny + odcienie odświętne ── */}
      <section className="section section-surface" id="kolory">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Kolor</span>
            <h2>Jaki kolor koperty wybrać na prezent pieniężny</h2>
            <p>
              Każdy z 19 kolorów w katalogu kosztuje tyle samo. Do prezentów pieniężnych najczęściej
              wybierane są odcienie jasne i odświętne.
            </p>
          </div>

          <div className="grid grid-2" style={{ gap: 'var(--space-5)', alignItems: 'start' }}>
            <div>
              <h3 style={{ fontSize: 19 }}>Biała Perłowa — odcień uniwersalny</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)' }}>
                Delikatny połysk pasuje zarówno do wesela, jak i do komunii czy chrzcin. Poniżej
                realny kadr: koperta z odręcznym nadrukiem „W dniu Ślubu", wręczana gościom
                weselnym.
              </p>
              <div style={{ marginTop: 'var(--space-4)', maxWidth: 320 }}>
                <ShowcaseGrid shots={[WEDDING_SHOT]} columns={3} spec="full" />
              </div>
              {hasColorPage('biala-perlowa') && (
                <p className="small" style={{ marginTop: 'var(--space-3)' }}>
                  <Link href={colorPagePath('biala-perlowa')}>
                    Zobacz stronę koloru Biała Perłowa →
                  </Link>
                </p>
              )}
            </div>

            <div>
              <h3 style={{ fontSize: 19 }}>Złoty i Srebrna Perłowa — akcent odświętny</h3>
              <p className="small" style={{ marginTop: 'var(--space-2)' }}>
                Wykończenie metaliczne i perłowe nie podnosi ceny — kosztują tyle samo, co odcienie
                matowe. Połysk dobrze komponuje się z okazjami świątecznymi i jubileuszowymi, gdzie
                prezent ma się wyróżniać na stole. Pełną kolekcję odcieni szlachetnych opisaliśmy
                na stronie <Link href="/koperty-premium">koperty premium</Link>.
              </p>
              <div
                className="grid grid-2"
                style={{ gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}
              >
                {FESTIVE_COLOR_IDS.map((id) => {
                  const color = COLOR_MAP[id];
                  if (!color) return null;
                  return (
                    <div key={id} className="card" style={{ padding: 'var(--space-3)' }}>
                      <EnvelopePlaceholder
                        format="DL"
                        colorId={color.id}
                        ratio="photo"
                        hideCaption
                        size="sm"
                      />
                      <strong
                        style={{ display: 'block', fontSize: 14, marginTop: 'var(--space-2)' }}
                      >
                        {color.name}
                      </strong>
                      {hasColorPage(color.id) && (
                        <Link href={colorPagePath(color.id)} className="small">
                          Szczegóły →
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="small muted" style={{ marginTop: 'var(--space-5)', maxWidth: '68ch' }}>
            Pozostałe kolory z palety 19 odcieni wybiorą Państwo{' '}
            <Link href="/#kolory">w pełnej palecie na stronie głównej</Link>.
            {/* Link w dół do treści wspierającej. Ta sekcja podaje trzy odcienie
                najczęstsze przy prezencie pieniężnym; różnica między perłą
                a barwieniem w masie i cały podział palety należą do poradnika. */}
            {paletteGuide && (
              <>
                {' '}
                Czym połysk perłowy różni się od matowego barwienia w masie i jak dobrać odcień do
                charakteru uroczystości, wyjaśniamy w poradniku{' '}
                <Link href={`/blog/${paletteGuide.slug}`}>
                  paleta 19 kolorów — jak wybrać odcień
                </Link>
                .
              </>
            )}
            {/* Link w dół do wpisu z poz. 44. Sekcja podaje trzy odcienie
                odświętne dla każdej okazji; dobór odcienia do wesela —
                z podpisem i kartką z życzeniami — jest w poradniku. */}
            {weddingGuide && (
              <>
                {' '}
                Do wesela odcień dobiera się do zaproszenia, a o jego wyborze rozstrzyga też
                sposób podpisania koperty — opisujemy to w poradniku{' '}
                <Link href={`/blog/${weddingGuide.slug}`}>koperty na pieniądze na ślub</Link>.
              </>
            )}
          </p>

          <div className="row" style={{ marginTop: 'var(--space-6)' }}>
            <ConfigureLink format="DL" color="biala-perlowa" className="btn">
              Wybierz kopertę na pieniądze
            </ConfigureLink>
          </div>
        </div>
      </section>

      {/* ── Nadruk i personalizacja — opcje dodatkowe, nie wymagane ── */}
      <section className="section" id="nadruk">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Opcje dodatkowe</span>
            <h2>Nadruk okolicznościowy i personalizacja imienia</h2>
            <p>
              Koperta gładka wystarczy w większości przypadków. Dwie usługi poniżej mają sens
              przy większej liczbie obdarowanych naraz. Przy pojedynczym prezencie imię, życzenia
              albo zdjęcie dodają Państwo sami w{' '}
              <Link href="/koperta-indywidualna">konfiguratorze koperty indywidualnej</Link>.
            </p>
          </div>

          <div className="grid grid-2" style={{ gap: 'var(--space-5)' }}>
            <div className="card">
              <h3 style={{ fontSize: 20 }}>Nadruk okolicznościowy</h3>
              <p className="mono-sm muted" style={{ margin: '2px 0 var(--space-3)' }}>
                {formatPrice(printed.unitTotal)} brutto/szt. · od {DEFAULT_PRICING.moqWithPrint}{' '}
                sztuk
              </p>
              <p className="small">
                Zamiast logo firmy drukujemy jedno hasło — „W dniu Ślubu", „Wszystkiego
                najlepszego" albo imię jubilata. Ten sam projekt wraca przy każdej kolejnej serii.
                Pełną specyfikację i proces akceptacji opisaliśmy na stronie{' '}
                <Link href="/koperty-z-nadrukiem">koperty z nadrukiem</Link>.
              </p>
              {/* Link w dół do najostrzejszego tarcia tej strony: klient detaliczny
                  potrzebuje kilku kopert, a minimum wynosi 10.
                  `MONEY_FAQ_ITEMS` stwierdza próg, wpis tłumaczy, skąd się bierze. */}
              {moqGuide && (
                <p className="small muted" style={{ marginBottom: 0 }}>
                  Skąd bierze się próg {DEFAULT_PRICING.moqWithPrint} sztuk przy obu usługach
                  i co zrobić, gdy potrzebują Państwo mniej, wyjaśniamy w poradniku{' '}
                  <Link href={`/blog/${moqGuide.slug}`}>
                    dlaczego koperty z nadrukiem są od {DEFAULT_PRICING.moqWithPrint} sztuk
                  </Link>
                  .
                </p>
              )}
            </div>

            <div className="card">
              <h3 style={{ fontSize: 20 }}>Personalizacja imienia obdarowanego</h3>
              <p className="mono-sm muted" style={{ margin: '2px 0 var(--space-3)' }}>
                {formatPrice(personalized.unitTotal)} brutto/szt. · od {DEFAULT_PRICING.moqWithPrint}{' '}
                sztuk
              </p>
              <p className="small">
                Każda koperta z serii dostaje inne imię — sprawdza się przy nagrodach dla wielu
                pracowników albo kopertach dla całej rodziny na święta. Mechanizm wgrywania listy
                opisaliśmy na stronie{' '}
                <Link href="/koperty-personalizowane">personalizowane koperty</Link>.
              </p>
              {/* Link w dół do wpisu z poz. 40. Karta mówi, że usługa ma sens
                  przy wielu obdarowanych; wpis liczy dopłatę dla całej serii
                  i pokazuje, co zrobić, gdy osób jest mniej niż minimum. */}
              {namedEnvelopeGuide && (
                <p className="small muted" style={{ marginBottom: 0 }}>
                  Kiedy imię na kopercie się opłaca, ile kosztuje dla całej serii i co zrobić przy
                  kilku obdarowanych, liczymy w poradniku{' '}
                  <Link href={`/blog/${namedEnvelopeGuide.slug}`}>
                    personalizowana koperta na pieniądze
                  </Link>
                  .
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── Koszt i termin — sekcja obowiązkowa nad CTA (keywords.md K8) ── */}
      <section className="section section-surface" id="cena-i-terminy">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Cena i termin</span>
            <h2>Ile kosztuje i kiedy dotrze koperta na pieniądze</h2>
          </div>

          <div className="table-wrap" style={{ marginTop: 'var(--space-4)' }}>
            <table className="data">
              <caption className="sr-only">
                Cena, minimalna ilość i czas realizacji koperty na pieniądze w czterech wariantach
              </caption>
              <thead>
                <tr>
                  <th scope="col">Wariant</th>
                  <th scope="col">Cena brutto/szt.</th>
                  <th scope="col">Minimalna ilość</th>
                  <th scope="col">Czas realizacji</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Koperta gładka</td>
                  <td className="mono-sm">{formatPrice(plain.unitTotal)}</td>
                  <td>{DEFAULT_PRICING.moqWithoutPrint} sztuk</td>
                  <td>{DEFAULT_PRICING.leadDaysPlain} dni robocze</td>
                </tr>
                <tr>
                  <td>Z nadrukiem okolicznościowym</td>
                  <td className="mono-sm">{formatPrice(printed.unitTotal)}</td>
                  <td>{DEFAULT_PRICING.moqWithPrint} sztuk</td>
                  <td>
                    {DEFAULT_PRICING.leadDaysStandard} dni roboczych (ekspres{' '}
                    {DEFAULT_PRICING.leadDaysExpress})
                  </td>
                </tr>
                <tr>
                  <td>Z personalizacją imienia</td>
                  <td className="mono-sm">{formatPrice(personalized.unitTotal)}</td>
                  <td>{DEFAULT_PRICING.moqWithPrint} sztuk</td>
                  <td>
                    {DEFAULT_PRICING.leadDaysStandard} dni roboczych (ekspres{' '}
                    {DEFAULT_PRICING.leadDaysExpress})
                  </td>
                </tr>
                <tr>
                  <td>
                    <Link href="/koperta-indywidualna">Koperta indywidualna</Link>, z własnym
                    projektem
                  </td>
                  <td className="mono-sm">
                    {formatPrice(singleFirst)}, kolejne {formatPrice(printed.unitTotal)}
                  </td>
                  <td>1 sztuka</td>
                  <td>{DEFAULT_PRICING.leadDaysStandard} dni roboczych</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="small muted" style={{ marginTop: 'var(--space-4)', maxWidth: '68ch' }}>
            Dostawa kurierem {formatPrice(DELIVERY_COST)} brutto, naliczana raz na całe zamówienie.
            Termin liczymy od zaksięgowania wpłaty — <strong>koperta gładka nie trafia do
            produkcji, więc {DEFAULT_PRICING.leadDaysPlain} dni robocze jest realnym, a nie
            optymistycznym terminem</strong>. Przy uroczystości za dzień lub dwa polecamy sprawdzić
            dostępność kuriera w Państwa okolicy przed złożeniem zamówienia.
          </p>

          {/* Link w dół do treści wspierającej. Tabela podaje liczbę dni;
              poradnik odpowiada na pytanie, od kiedy je liczyć i kiedy dopłata
              za ekspres faktycznie skraca oczekiwanie. */}
          {leadTimeGuide && (
            <p className="small muted" style={{ marginTop: 'var(--space-3)', maxWidth: '68ch' }}>
              Przy wariancie z nadrukiem lub personalizacją licznik rusza po późniejszym z dwóch
              zdarzeń — wpłacie i akceptacji wizualizacji. Koperta indywidualna czeka tylko na
              wpłatę. Jak policzyć datę wysyłki wstecz od dnia
              uroczystości i kiedy dopłata za ekspres coś realnie kupuje, pokazujemy w poradniku{' '}
              <Link href={`/blog/${leadTimeGuide.slug}`}>
                szybka realizacja kopert — terminy i ekspres
              </Link>
              .
            </p>
          )}

          <div className="row" style={{ marginTop: 'var(--space-6)' }}>
            <ConfigureLink format="DL" color="biala-perlowa" className="btn btn-lg">
              Wybierz kopertę na pieniądze
            </ConfigureLink>
          </div>
        </div>
      </section>

      {/* ── FAQ — zasila FAQPage (JSON-LD wyżej) ── */}
      <section className="section" id="faq">
        <div className="container container-narrow">
          <div className="section-head">
            <span className="eyebrow">Pytania</span>
            <h2>Najczęstsze pytania o koperty na pieniądze</h2>
          </div>
          {MONEY_FAQ_ITEMS.map((item) => (
            <details className="faq-item" key={item.question}>
              <summary>
                <h3 style={{ display: 'inline', fontSize: 17, fontFamily: 'inherit' }}>
                  {item.question}
                </h3>
              </summary>
              <div className="faq-answer">{item.answer}</div>
            </details>
          ))}
          <p className="small muted" style={{ marginTop: 'var(--space-5)' }}>
            Wymiary poszczególnych nominałów i pełną tabelę dopasowań wkładek opisaliśmy na
            stronie <Link href="/koperty-dl">wymiary kopert DL</Link>.
          </p>
        </div>
      </section>

      {/* ── Treści wspierające filar ──────────────────────────────────────
          Filar linkuje w dół do 3–6 poradników (zasada z content-plan.md).
          Przy jednym wpisie pojedyncza karta zamiast siatki — ten sam wybór
          co na F2 i F3. */}
      {GUIDES.length > 0 && (
        <section className="section section-surface" id="poradniki">
          <div className="container">
            <div className="section-head">
              <span className="eyebrow">Poradniki</span>
              <h2>Zanim zamówią Państwo kopertę na prezent pieniężny</h2>
              <p>
                Przy kopertach gładkich wystarczy wybrać kolor. Poniższe poradniki
                przydają się wtedy, gdy kopertę dobiera się do wesela, gdy kopert jest więcej
                albo gdy uroczystość ma twardą datę.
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

      {/* ── Finalne CTA ── */}
      <section className="section-tight">
        <div className="container">
          <div className="final-cta">
            <div>
              <h2>Gotowi na kopertę pod prezent pieniężny?</h2>
              <p>
                Konfigurator otworzy się z formatem DL i kolorem Biała Perłowa —{' '}
                {formatPrice(plain.unitTotal)} brutto za sztukę, od {DEFAULT_PRICING.moqWithoutPrint}{' '}
                sztuk, z wysyłką w {DEFAULT_PRICING.leadDaysPlain} dni robocze.
              </p>
            </div>
            <ConfigureLink format="DL" color="biala-perlowa" className="btn btn-lg">
              Wybierz kopertę na pieniądze
            </ConfigureLink>
          </div>
        </div>
      </section>
      <StickyCta format="DL" color="biala-perlowa" label="Zamów kopertę na pieniądze" />
    </>
  );
}
