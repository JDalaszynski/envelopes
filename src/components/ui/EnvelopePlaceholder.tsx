import { COLOR_MAP, colorImageSrcSet, formatImageScale } from '@/lib/catalog';
import { buildImageAlt } from '@/lib/product-name';

/**
 * Placeholder produktowy — w serwisie nie ma żadnych prawdziwych zdjęć.
 * Prostokąt w proporcjach realnego zdjęcia produktowego (4:3), z rysunkiem
 * koperty i podpisem tekstowym. Tło przyjmuje subtelny odcień wybranego
 * koloru, żeby konfigurator dawał namiastkę podglądu.
 *
 * Wymiary są zawsze jawne (aspect-ratio + width/height) — unikamy CLS,
 * co jest bezpośrednim czynnikiem Core Web Vitals (pkt 8.3).
 */

interface Props {
  format: string;
  colorId: string;
  /** Proporcje ramki — 'photo' 4:3, 'wide' 16:9, 'portrait' 3:4 */
  ratio?: 'photo' | 'wide' | 'portrait' | 'square';
  /** Ukryj podpis pod rysunkiem (np. w gęstym gridzie) */
  hideCaption?: boolean;
  size?: 'sm' | 'md' | 'lg';
  /** Czy pokazywać zdjęcie z podglądem nadruku */
  hasPrint?: boolean;
  /** Czy pokazywać zdjęcie z podglądem personalizacji */
  hasPersonalization?: boolean;
  /**
   * Czy pokazywać zdjęcie z polem nadruku na zamknięciu (klapce). Ma
   * najniższy priorytet: przód koperty z nadrukiem albo z adresem mówi
   * o konfiguracji więcej, więc kadr klapki pokazujemy dopiero wtedy, gdy
   * zamknięcie jest jedyną zadrukowaną stroną.
   */
  hasFlapPrint?: boolean;
  /**
   * Dopasowanie zdjęcia do ramki. `cover` przycina puste białe tło wokół
   * kopert — przydaje się w szerokich kafelkach, gdzie `contain`
   * zmniejszałby koperty do paska na środku kadru.
   */
  fit?: 'contain' | 'cover';
  /**
   * Zdjęcie w skali wspólnej dla wszystkich formatów: C6 i K4 są wtedy tyle
   * mniejsze od DL, ile w rzeczywistości. Włączać tam, gdzie klient zmienia
   * format i porównuje kadry. Zdjęcie zajmuje wtedy szerokość ramki razy skala
   * i jest wyśrodkowane, więc `fit` nie ma znaczenia.
   */
  trueScale?: boolean;
  /**
   * Znacznik ramki. `span` pozwala umieścić kadr wewnątrz `<label>` albo
   * `<button>`, które przyjmują wyłącznie treść frazową.
   */
  as?: 'figure' | 'span';
  /**
   * Realna szerokość kadru w układzie. Domyślna wartość opisuje kartę
   * w siatce czterokolumnowej — najczęstsze użycie komponentu. Podgląd
   * w konfiguratorze jest szerszy i podaje własną wartość.
   */
  sizes?: string;
  /**
   * Kadr w pierwszym ekranie — ładuje się od razu i dostaje `fetchPriority`.
   *
   * Domyślnie każdy kadr jest leniwy, bo komponent stoi głównie w siatkach
   * poniżej zgięcia. Zdjęcie w hero strony koloru jest jednak kandydatem na
   * LCP: leniwe ładowanie opóźniałoby wtedy największy element widoku, czyli
   * dokładnie to, co mierzy Core Web Vitals (pkt 5.6.5 briefu).
   */
  eager?: boolean;
}

const RATIOS = { photo: '4 / 3', wide: '16 / 9', portrait: '3 / 4', square: '1 / 1' };

/** Karta w siatce `grid-4`: kontener 1200 px, padding 24 px, gap 24 px. */
const DEFAULT_SIZES =
  '(max-width: 620px) calc(100vw - 48px), (max-width: 900px) calc(50vw - 36px), (max-width: 1248px) calc(25vw - 30px), 270px';

export function EnvelopePlaceholder({
  format,
  colorId,
  ratio = 'photo',
  hideCaption = false,
  size = 'md',
  hasPrint = false,
  hasPersonalization = false,
  hasFlapPrint = false,
  fit = 'contain',
  trueScale = false,
  as: Frame = 'figure',
  sizes = DEFAULT_SIZES,
  eager = false,
}: Props) {
  const color = COLOR_MAP[colorId];
  const hex = color?.hex ?? '#EADFC8';
  const name = color?.name ?? colorId;
  const caption = `[Koperta — ${format}, ${name}]`;
  const strokeColor = color?.dark ? 'rgba(255,255,255,.55)' : 'rgba(31,36,48,.45)';
  const captionSize = size === 'sm' ? 11 : size === 'lg' ? 14 : 13;

  const personalizedUrl = hasPersonalization
    ? color?.personalizedImages?.[format as keyof typeof color.personalizedImages]
    : undefined;
  const printUrl = hasPrint
    ? color?.printImages?.[format as keyof typeof color.printImages]
    : undefined;
  const flapPrintUrl = hasFlapPrint
    ? color?.flapPrintImages?.[format as keyof typeof color.flapPrintImages]
    : undefined;
  const imageUrl =
    personalizedUrl ||
    printUrl ||
    flapPrintUrl ||
    color?.images?.[format as keyof typeof color.images];

  /* Alt opisuje to, co faktycznie widać na kadrze — nadruk i personalizacja
     mają własne zdjęcia, więc muszą mieć własny opis (pkt 8.3). */
  const alt = buildImageAlt(
    format,
    colorId,
    personalizedUrl
      ? 'personalizacja'
      : printUrl
        ? 'nadruk'
        : flapPrintUrl
          ? 'zamkniecie'
          : undefined
  );

  if (imageUrl) {
    return (
      <Frame
        className="placeholder"
        style={{
          aspectRatio: RATIOS[ratio],
          padding: 0,
          background: '#fff',
          overflow: 'hidden',
          ...(trueScale ? { position: 'relative' as const } : {}),
        }}
      >
        {/* Zdjęcia gładkich kopert leżą w trzech szerokościach, więc karta
            o szerokości ~270 px pobiera wariant 320 lub 640 px zamiast 1200.
            `colorImageSrcSet` zwraca `undefined` dla zdjęć nadruku
            i personalizacji, które są jeszcze pojedynczymi plikami PNG —
            wtedy `<img>` zostaje przy samym `src`.

            Leniwe ładowanie zdejmuje kadry z krytycznej ścieżki renderowania;
            ramka ma jawny `aspect-ratio`, więc nie powoduje to CLS (pkt 5.5). */}
        <img
          src={imageUrl}
          srcSet={colorImageSrcSet(imageUrl)}
          sizes={sizes}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          decoding="async"
          style={
            trueScale
              ? {
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: `${formatImageScale(format) * 100}%`,
                  height: 'auto',
                  aspectRatio: '1 / 1',
                  transform: 'translate(-50%, -50%)',
                }
              : { width: '100%', height: '100%', objectFit: fit }
          }
        />
      </Frame>
    );
  }

  return (
    <Frame
      className="placeholder"
      role="img"
      aria-label={alt}
      style={{
        aspectRatio: RATIOS[ratio],
        // Subtelny odcień wybranego koloru jako tło kadru
        background: `linear-gradient(160deg, ${hex}2E 0%, ${hex}5C 100%), var(--color-paper)`,
      }}
    >
      <svg
        viewBox="0 0 120 84"
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
        style={{ maxWidth: size === 'sm' ? 72 : size === 'lg' ? 168 : 120 }}
      >
        {/* Korpus koperty w wybranym kolorze */}
        <rect
          x="6"
          y="10"
          width="108"
          height="64"
          rx="3"
          fill={hex}
          stroke={strokeColor}
          strokeWidth="1.5"
        />
        {/* Klapka */}
        <path
          d="M6 13 L60 48 L114 13"
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Pieczęć lakowa — sygnatura marki */}
        <circle cx="60" cy="52" r="7" fill="var(--color-seal)" opacity="0.9" />
        <circle cx="60" cy="52" r="4" fill="none" stroke="rgba(255,255,255,.4)" strokeWidth="1" />
      </svg>
      {!hideCaption && Frame === 'figure' && (
        <figcaption className="mono-sm placeholder-caption" style={{ fontSize: captionSize }}>
          {caption}
        </figcaption>
      )}
    </Frame>
  );
}
