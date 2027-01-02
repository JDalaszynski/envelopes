import type { Metadata } from 'next';
import Link from 'next/link';

import { DesignLink } from '@/components/individual/DesignLink';
import { DESIGN_FONTS } from '@/components/individual/fonts';
import { IndividualConfigurator } from '@/components/individual/IndividualConfigurator';
import { JsonLd } from '@/components/seo/JsonLd';
import { getPost } from '@/lib/blog';
import {
  AVAILABLE_FORMATS,
  COLORS,
  DESIGN_IMAGE_FORMATS_LABEL,
  DESIGN_IMAGE_MAX_MB,
  FORMAT_MAP,
  PRINT_SAFE_MARGIN_MM,
  joinPl,
  needsWhiteUnderprint,
} from '@/lib/catalog';
import { INDIVIDUAL_FAQ_ITEMS } from '@/lib/faq';
import {
  DESIGN_IDEAS,
  FLAP_EXAMPLE,
  IDEA_SIZE,
  ideaSrc,
  ideaSrcSet,
  MAIN_IDEA,
} from '@/lib/individual/ideas';
import { DEFAULT_PRICING, DELIVERY_COST, formatPrice, priceItems, round2 } from '@/lib/pricing';
import {
  breadcrumbJsonLd,
  faqJsonLd,
  howToJsonLd,
  individualEnvelopeProductJsonLd,
  ogImage,
  productId,
  webPageJsonLd,
} from '@/lib/seo';

import './individual.css';

/**
 * Konfigurator jednej koperty i strona, która na niego sprowadza ruch.
 * `tresci/rejestr.json`, id `koperta-indywidualna`, fraza `zaprojektuj kopertę`.
 *
 * Konfigurator stoi na górze, treść pod nim. Kto przyszedł zaprojektować
 * kopertę, nie przewija, a wyszukiwarka i asystent AI i tak dostają całość
 * w HTML z serwera.
 *
 * Granice wobec sąsiadów: seria z logo to `/koperty-z-nadrukiem`, lista nazwisk
 * to `/koperty-personalizowane`, gładka koperta na prezent to
 * `/koperty-na-pieniadze`. O trybie ekspresowym ta strona nie mówi (decyzja
 * właściciela): wybiera się go w koszyku.
 */
const PATH = '/koperta-indywidualna';
const { individual, base, print, leadDaysStandard, moqWithPrint, moqWithoutPrint } = DEFAULT_PRICING;
const { DL, C6, K4 } = FORMAT_MAP;
const nextDesign = round2(individual.first - individual.nextDesignDiscount);
const nextPiece = (format: 'DL' | 'C6' | 'K4') => formatPrice(round2(base[format] + print));

const FORMAT_NAMES = joinPl(AVAILABLE_FORMATS.map((format) => format.id));
const DIRECT_COLORS = joinPl(
  COLORS.filter((color) => !needsWhiteUnderprint(color.id)).map((color) => color.name)
);

const PRICE_ROWS = [1, 2, 5, 10].map((quantity) => {
  const total = (backPrint: boolean) =>
    priceItems([
      {
        format: 'DL',
        color: 'bialy',
        quantity,
        print: true,
        printFiles: [],
        backPrint,
        personalization: false,
        shippingSpeed: 'standard',
        design: { front: [], flap: [] },
      },
    ])[0].gross;
  return { quantity, oneSide: total(false), bothSides: total(true) };
});

const STEPS = [
  {
    name: 'Format i kolor koperty',
    text: `DL ${DL.dimensions} mieści banknoty i kartkę A4 złożoną na trzy, C6 ${C6.dimensions} kartkę A6, a kwadratowa K4 ${K4.dimensions} zaproszenie. Kolory papieru widać od razu na podglądzie.`,
  },
  {
    name: 'Napis, zdjęcie albo rysunek',
    text: 'Element dodaje się przyciskiem nad kopertą, a potem przesuwa, obraca i powiększa. Można też zacząć od gotowego układu i zmienić w nim tekst.',
  },
  {
    name: 'Sprawdzenie w 3D',
    text: 'Kopertę obraca się myszą albo palcem, z przodu i z tyłu. Kolory nadruku są pokazane tak, jak wyjdą na wybranym papierze.',
  },
  {
    name: 'Zamówienie i druk',
    text: 'Dodanie do koszyka zatwierdza projekt. Płatność to przelew na podstawie dokumentu pro forma, a druk zaczyna się po zaksięgowaniu wpłaty.',
  },
];

const ELEMENTS = [
  {
    what: 'Napis',
    how: `${DESIGN_FONTS.length} czcionek z polskimi literami: ozdobne, klasyczne i nowoczesne. Dowolny kolor, kilka linii tekstu.`,
    mind: 'Małe litery zlewają się po wydruku. Konfigurator ostrzega, gdy tekst jest za mały.',
  },
  {
    what: 'Zdjęcie',
    how: 'Plik z dysku albo z galerii telefonu.',
    mind: 'Najlepiej oryginał, a nie zrzut ekranu ani obraz przesłany komunikatorem.',
  },
  {
    what: 'Rysunek albo skan',
    how: 'Zdjęcie kartki zrobione z góry, w dziennym świetle, przycięte do rysunku.',
    mind: 'Tło kartki też się drukuje. Na kolorowej kopercie widać jego prostokąt, na białej prawie znika.',
  },
  {
    what: 'Logo, ikona, ornament',
    how: 'SVG albo PNG z przezroczystym tłem.',
    mind: 'Przezroczyste tło pozwala położyć grafikę wprost na kolorze koperty.',
  },
];

const GUIDES = [
  getPost('jak-podpisac-koperte'),
  getPost('personalizowana-koperta-na-pieniadze-kiedy-warto'),
  getPost('koperty-na-pieniadze-na-slub-format-i-kolor'),
].filter((post) => post !== undefined);

const title = 'Zaprojektuj kopertę z własnym nadrukiem od 1 sztuki';
const description = `Zaprojektuj kopertę w przeglądarce: napis, zdjęcie albo rysunek na papierze DL, C6 lub K4. Podgląd w 3D, druk od 1 sztuki, bez zakładania konta.`;
const OG_ALT =
  'Błękitna koperta urodzinowa DL z napisem „Sto lat!”, przód i tył z zamknięciem';

export const metadata: Metadata = {
  title,
  description,
  keywords: [
    'zaprojektuj kopertę',
    'kreator kopert',
    'koperta ze zdjęciem',
    'koperta z imieniem',
    'koperta z dedykacją',
    'personalizowana koperta na 18 urodziny',
  ],
  alternates: { canonical: PATH },
  /* Duży podgląd zdjęć w wynikach Google; bez tego może być domyślny */
  robots: { index: true, follow: true, 'max-image-preview': 'large' },
  openGraph: {
    type: 'website',
    title: `${title} — Envelopes`,
    description,
    url: PATH,
    images: [ogImage('koperta-indywidualna', OG_ALT)],
  },
};

export default function IndividualEnvelopePage() {
  return (
    <>
      <JsonLd
        data={webPageJsonLd({
          path: PATH,
          type: 'ItemPage',
          name: title,
          description,
          mainEntityId: productId(PATH),
          image: ideaSrc(MAIN_IDEA.file),
          breadcrumb: true,
        })}
      />
      <JsonLd data={individualEnvelopeProductJsonLd()} />
      <JsonLd
        data={howToJsonLd({
          name: 'Jak zaprojektować kopertę i zamówić ją od 1 sztuki',
          description:
            'Projekt koperty z własnym napisem, zdjęciem albo rysunkiem w konfiguratorze koperty indywidualnej Envelopes.',
          steps: STEPS,
        })}
      />
      <JsonLd data={faqJsonLd(INDIVIDUAL_FAQ_ITEMS)} />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: 'Strona główna', url: '/' },
          { name: 'Koperta indywidualna', url: PATH },
        ])}
      />

      <section className="section" style={{ paddingTop: 'var(--space-5)' }}>
        <div className="container">
          <nav aria-label="Ścieżka nawigacji" className="small muted ind-crumbs">
            <Link href="/">Strona główna</Link> <span aria-hidden="true">›</span> Koperta
            indywidualna
          </nav>
          <div className="ind-intro">
            <h1>Zaprojektuj własną kopertę od 1 sztuki</h1>
            <p>
              Tutaj zaprojektują Państwo kopertę z napisem, zdjęciem albo rysunkiem, na przodzie i
              na zamknięciu. Przed zamówieniem widać ją w 3D, w kolorach po wydruku.
            </p>
          </div>

          <IndividualConfigurator />
        </div>
      </section>

      {/* ── Odpowiedź na „gdzie” i kroki (HowTo) ── */}
      <section className="section section-surface" id="jak-to-dziala">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Jak to działa</span>
            <h2>Gdzie zamówić jedną kopertę z własnym nadrukiem</h2>
            <p>
              Jedną kopertę z własnym nadrukiem zamówią Państwo w Envelopes, w konfiguratorze na
              górze tej strony. Działa w przeglądarce, bez instalacji i bez zakładania konta.
              Pokazuje projekt na płasko i w 3D, a nadrukiem może być napis, zdjęcie albo rysunek.
              Gotową kopertę wysyłamy na terenie Polski, kurierem albo do paczkomatu.
            </p>
          </div>

          <h3 style={{ fontSize: 22, marginBottom: 'var(--space-5)' }}>
            Kreator kopert krok po kroku
          </h3>
          <div className="how-steps">
            {STEPS.map((step) => (
              <div className="how-step" key={step.name}>
                <h4 style={{ fontSize: 18 }}>{step.name}</h4>
                <p className="small muted">{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Pomysły: każda karta otwiera konfigurator z tym samym układem ── */}
      <section className="section" id="pomysly">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Pomysły</span>
            <h2>Personalizowana koperta na 18 urodziny, ślub i inne okazje</h2>
            <p>
              Osiem projektów na start, na zdjęciach przód koperty i tył z zamknięciem. Przycisk
              otwiera konfigurator z tym samym układem, a każde słowo można w nim zmienić. Imiona i
              rysunek są przykładowe.
            </p>
          </div>

          <ul className="ind-ideas">
            {DESIGN_IDEAS.map((idea) => (
              <li className="ind-idea" key={idea.file}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ideaSrc(idea.file)}
                  srcSet={ideaSrcSet(idea.file)}
                  sizes="(max-width: 560px) 74vw, (max-width: 900px) 46vw, 280px"
                  {...IDEA_SIZE}
                  alt={idea.alt}
                  loading="lazy"
                  decoding="async"
                />
                <div className="ind-idea-text">
                  <h3>{idea.name}</h3>
                  <p>
                    {idea.text}
                    {idea.link && (
                      <>
                        {' '}
                        <Link href={idea.link.href}>{idea.link.label}</Link>.
                      </>
                    )}
                  </p>
                  <DesignLink preset={idea.preset} className="ind-idea-action">
                    {idea.action}
                  </DesignLink>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Co można dodać ── */}
      <section className="section section-surface" id="zdjecie">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Zdjęcie i napis</span>
            <h2>Jak zrobić kopertę ze zdjęciem</h2>
            <p>
              Kopertę ze zdjęciem robi się przyciskiem „Dodaj zdjęcie” w konfiguratorze. Przyjmuje
              on pliki {DESIGN_IMAGE_FORMATS_LABEL} do {DESIGN_IMAGE_MAX_MB} MB, także przeciągnięte
              myszą albo wklejone ze schowka. Zdjęcie prosto z telefonu ma zwykle dość pikseli na
              całą kopertę. Gdy jest ich za mało, konfigurator uprzedza, że wydruk wyjdzie nieostry.
            </p>
          </div>

          <div className="table-wrap ind-stack">
            <table className="data">
              <caption className="sr-only">
                Co można umieścić na kopercie z własnym projektem i na co uważać
              </caption>
              <thead>
                <tr>
                  <th scope="col">Element</th>
                  <th scope="col">Jak go dodać</th>
                  <th scope="col">O czym pamiętać</th>
                </tr>
              </thead>
              <tbody>
                {ELEMENTS.map((row) => (
                  <tr key={row.what}>
                    <td>
                      <strong>{row.what}</strong>
                    </td>
                    <td>{row.how}</td>
                    <td>{row.mind}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ── Strona koperty i papier ── */}
      <section className="section" id="dedykacja">
        <div className="container">
          <div className="ind-split">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ideaSrc(FLAP_EXAMPLE.file)}
              srcSet={ideaSrcSet(FLAP_EXAMPLE.file)}
              sizes="(max-width: 900px) 92vw, 560px"
              {...IDEA_SIZE}
              alt={FLAP_EXAMPLE.alt}
              loading="lazy"
              decoding="async"
            />
            <div>
              <h2>Koperta z dedykacją na przodzie albo na zamknięciu</h2>
              <p>
                Dedykacja może stanąć na przodzie koperty, na zamknięciu, czyli klapce z tyłu, albo
                po obu stronach. Przód mieści dłuższe życzenia i zdjęcie, bo od krawędzi zostaje
                tylko {PRINT_SAFE_MARGIN_MM} mm wolnego papieru. Zamknięcie jest mniejsze, więc
                pasują do niego inicjały, data albo podpis nadawcy.
              </p>
              <h2>Jak wygląda nadruk na kolorowym papierze</h2>
              <p>
                Na kolorach {DIRECT_COLORS} drukujemy wprost na papierze i barwy są zbliżone do
                projektu. Na pozostałych pod nadrukiem leży biała warstwa, przez którą papier lekko
                prześwituje, dlatego barwy wychodzą bledsze. Podgląd pokazuje je właśnie takie. Do
                zdjęć najlepiej wybrać papier biały.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Cena ── */}
      <section className="section section-surface" id="cena">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Cena</span>
            <h2>Ile kosztuje jedna koperta z własnym projektem</h2>
            <p>
              Jedna koperta DL z własnym projektem kosztuje {formatPrice(individual.first)} brutto z
              nadrukiem po jednej stronie albo {formatPrice(individual.firstBothSides)} z nadrukiem
              po obu. Cena obejmuje papier i druk. Nie zależy od koloru koperty ani od liczby
              napisów i zdjęć. Dostawa to {formatPrice(DELIVERY_COST)} za całe zamówienie,
              niezależnie od liczby kopert.
            </p>
          </div>

          <div className="table-wrap ind-prices">
            <table className="data">
              <caption className="sr-only">
                Cena brutto kopert DL z jednym projektem według liczby sztuk, bez dostawy
              </caption>
              <thead>
                <tr>
                  <th scope="col">Sztuk tego wzoru</th>
                  <th scope="col">Nadruk po jednej stronie</th>
                  <th scope="col">Nadruk po obu stronach</th>
                </tr>
              </thead>
              <tbody>
                {PRICE_ROWS.map((row) => (
                  <tr key={row.quantity}>
                    <td>{row.quantity}</td>
                    <td>{formatPrice(row.oneSide)}</td>
                    <td>{formatPrice(row.bothSides)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ marginTop: 'var(--space-4)', maxWidth: '68ch' }}>
            W formatach C6 i K4 pierwsza sztuka kosztuje tyle samo. Każda kolejna z nadrukiem po
            jednej stronie to {nextPiece('DL')} w DL, {nextPiece('C6')} w C6 i {nextPiece('K4')} w
            K4. Drugi i każdy następny wzór w tym samym zamówieniu zaczyna się od{' '}
            {formatPrice(nextDesign)}.
          </p>
        </div>
      </section>

      {/* ── Granice oferty i sąsiednie strony ── */}
      <section className="section" id="ktory-sposob">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Wybór</span>
            <h2>Jedna koperta czy seria: który sposób zamówienia wybrać</h2>
            <p>
              Konfigurator koperty indywidualnej jest dla osoby, która potrzebuje jednej albo kilku
              kopert i sama układa projekt. Przy większej liczbie kopert, przy logo firmy i przy
              liście nazwisk lepsza jest seria. Projekt przygotowujemy wtedy z przesłanego pliku i
              przed drukiem wysyłamy wizualizację do akceptacji.
            </p>
          </div>

          <div className="table-wrap ind-stack">
            <table className="data">
              <caption className="sr-only">
                Sposób zamówienia kopert w Envelopes w zależności od potrzeby
              </caption>
              <thead>
                <tr>
                  <th scope="col">Potrzeba</th>
                  <th scope="col">Sposób zamówienia</th>
                  <th scope="col">Najmniejsza ilość</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Jedna koperta z własnym napisem albo zdjęciem</td>
                  <td>
                    <DesignLink>konfigurator koperty indywidualnej</DesignLink>
                  </td>
                  <td>1 sztuka</td>
                </tr>
                <tr>
                  <td>To samo logo na wszystkich kopertach</td>
                  <td>
                    <Link href="/koperty-z-nadrukiem">koperty z nadrukiem</Link>
                  </td>
                  <td>{moqWithPrint} sztuk</td>
                </tr>
                <tr>
                  <td>Inne nazwisko albo adres na każdej kopercie</td>
                  <td>
                    <Link href="/koperty-personalizowane">koperty personalizowane</Link>
                  </td>
                  <td>{moqWithPrint} sztuk</td>
                </tr>
                <tr>
                  <td>Koperta bez nadruku, do podpisania ręcznie</td>
                  <td>
                    <Link href="/koperty-na-pieniadze">gładkie koperty na pieniądze</Link>
                  </td>
                  <td>{moqWithoutPrint} sztuk w jednym kolorze</td>
                </tr>
              </tbody>
            </table>
          </div>

          <h3 style={{ fontSize: 22, marginTop: 'var(--space-7)' }}>
            Kiedy konfigurator się nie sprawdzi
          </h3>
          <ul style={{ maxWidth: '68ch', marginTop: 'var(--space-3)' }}>
            <li>Koperta ma dotrzeć następnego dnia: druk i dostawa zajmują dłużej.</li>
            <li>Projekt ma narysować grafik: tutaj układają go Państwo sami.</li>
            <li>
              Nadruk musi dokładnie trafić w barwę firmową na ciemnym papierze: kolory wychodzą na
              nim jaśniejsze.
            </li>
          </ul>
        </div>
      </section>

      {/* ── FAQ: zasila FAQPage wyżej ── */}
      <section className="section section-surface" id="faq">
        <div className="container container-narrow">
          <div className="section-head">
            <span className="eyebrow">Pytania</span>
            <h2>Najczęstsze pytania o kopertę z własnym projektem</h2>
          </div>
          {INDIVIDUAL_FAQ_ITEMS.map((item) => (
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

      <section className="section" id="poradniki">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Poradniki</span>
            <h2>Co napisać na kopercie i jaki kolor wybrać</h2>
          </div>
          <div className="grid grid-3" style={{ gap: 'var(--space-5)' }}>
            {GUIDES.map((post) => (
              <article className="card card-lg" key={post.slug}>
                <span className="badge">{post.category}</span>
                <h3 style={{ fontSize: 21, marginTop: 'var(--space-3)' }}>
                  <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                </h3>
                <p className="small" style={{ marginTop: 'var(--space-2)', marginBottom: 0 }}>
                  {post.lead}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section-tight">
        <div className="container">
          <div className="final-cta">
            <div>
              <h2>Jedna koperta, własny projekt</h2>
              <p>
                Formaty {FORMAT_NAMES}, od {formatPrice(individual.first)} brutto za pierwszą
                sztukę, wysyłka standardowo w {leadDaysStandard} dni roboczych od wpłaty.
              </p>
            </div>
            <DesignLink className="btn btn-lg">Zaprojektuj kopertę</DesignLink>
          </div>
        </div>
      </section>
    </>
  );
}
