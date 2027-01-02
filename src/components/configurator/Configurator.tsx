'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { ConfigProgress } from '@/components/configurator/ConfigProgress';
import type { StepNumber } from '@/components/configurator/ConfigProgress';
import { SummaryBar } from '@/components/configurator/SummaryBar';

import { useTrackView } from '@/components/analytics/useTrackView';
import {
  trackAddToCart,
  trackConfiguratorError,
  trackConfiguratorStart,
  trackConfiguratorStep,
  trackConfiguratorView,
  trackViewItem,
} from '@/lib/analytics';
import type { ConfiguratorStep } from '@/lib/analytics';
import { StepFormat } from '@/components/configurator/steps/StepFormat';
import { StepColor } from '@/components/configurator/steps/StepColor';
import { StepPrint } from '@/components/configurator/steps/StepPrint';
import { StepPersonalization } from '@/components/configurator/steps/StepPersonalization';
import { useCart, EDIT_KEY } from '@/components/providers/CartProvider';

import {
  calculatePrice,
  DEFAULT_PRICING,
  formatPrice,
  minimumQuantity,
  needsProduction,
} from '@/lib/pricing';
import { buildProductName } from '@/lib/product-name';
import {
  COLOR_MAP,
  DEFAULT_PERSONALIZATION_SCOPE,
  FORMAT_MAP,
  PERSONALIZATION_SCOPES,
  isColorOffered,
  isColorOrderable,
  isColorOutOfStock,
} from '@/lib/catalog';
import type { FormatId, PersonalizationScope } from '@/lib/catalog';
import type { EnvelopeConfig } from '@/lib/types';

const DEFAULT_CONFIG: EnvelopeConfig = {
  format: 'DL' as FormatId,
  color: '',
  quantity: 100,
  print: false,
  printFiles: [],
  printNotes: '',
  backPrint: false,
  backPrintFiles: [],
  backPrintNotes: '',
  personalization: false,
  personalizationScope: DEFAULT_PERSONALIZATION_SCOPE,
  personalizationMethod: undefined,
  personalizationText: '',
  personalizationFile: null,
  shippingSpeed: 'standard',
};

interface Problem {
  ref: React.RefObject<HTMLDivElement | null>;
  message: string;
  /** Kod do pomiaru — treść komunikatu bywa zmieniana, a raport ma ją przeżyć */
  code: string;
}

/** Preselekcja konfiguratora — ze zdarzenia `envelopes:configure` albo z adresu. */
interface Preselect {
  format?: FormatId;
  color?: string;
  step?: number;
  print?: boolean;
  /** Nadruk na zamknięciu — `?zamkniecie=1` */
  backPrint?: boolean;
  personalization?: boolean;
  personalizationScope?: PersonalizationScope;
}

export function Configurator() {
  const router = useRouter();
  const { addItem, updateItem } = useCart();

  const [config, setConfig] = useState<EnvelopeConfig>(DEFAULT_CONFIG);
  const [toast, setToast] = useState<string | null>(null);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showProblem, setShowProblem] = useState(false);
  
  const formatRef = useRef<HTMLDivElement>(null);
  const colorRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [showScrollBack, setShowScrollBack] = useState(false);

  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  /* Stan dla pomiaru. `started` zapala się przy pierwszym działaniu klienta
     w konfiguratorze. Samo wejście z preselekcją nim nie jest: przyciski na
     stronach ofertowych zawsze niosą format, więc każde kliknięcie w nie
     udawałoby korzystanie z konfiguratora. */
  const [started, setStarted] = useState(false);
  const [preselected, setPreselected] = useState(false);
  const [openedForEdit, setOpenedForEdit] = useState(false);

  const patch = useCallback(
    (changes: Partial<EnvelopeConfig>) => {
      setStarted(true);
      setConfig((prev) => ({ ...prev, ...changes }));
    },
    []
  );

  const scrollToRef = useCallback((ref: React.RefObject<HTMLDivElement | null>) => {
    setTimeout(() => {
      ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
  }, []);

  const applyPreselect = useCallback(
    (detail: Preselect) => {
      const format =
        detail.format && !FORMAT_MAP[detail.format]?.disabled ? detail.format : undefined;
      /* Odcienia bez stanu magazynowego albo spoza oferty danego formatu nie
         zaznaczamy — wejście ze strony takiego koloru kończy się w kroku 2. */
      const targetFormat = format ?? configRef.current.format;
      const color =
        detail.color && isColorOrderable(detail.color, targetFormat) ? detail.color : undefined;
      const scope = PERSONALIZATION_SCOPES.some((option) => option.id === detail.personalizationScope)
        ? detail.personalizationScope
        : undefined;

      if (!format && !color && !detail.print && !detail.backPrint && !detail.personalization) {
        return;
      }

      /* Sam format DL niczego nie ustawia — konfigurator i tak się z nim
         otwiera. */
      if (color || detail.print || detail.backPrint || detail.personalization) {
        setPreselected(true);
      }

      setConfig((prev) => ({
        ...prev,
        ...(format ? { format } : {}),
        /* Odcień wybrany wcześniej mógł nie istnieć w nowym formacie. */
        ...(color
          ? { color }
          : prev.color && !isColorOrderable(prev.color, targetFormat)
            ? { color: '' }
            : {}),
        ...(detail.print ? { print: true } : {}),
        ...(detail.backPrint ? { backPrint: true } : {}),
        ...(detail.personalization ? { personalization: true } : {}),
        ...(detail.personalization && scope ? { personalizationScope: scope } : {}),
      }));

      /* Sekcja nadruku pojawia się dopiero po wyborze koloru — bez koloru
         przewijamy do kroku, który użytkownik ma faktycznie do wykonania. */
      if (color) {
        scrollToRef(printRef);
      } else {
        scrollToRef(colorRef);
      }
    },
    [scrollToRef]
  );

  useEffect(() => {
    function handlePreselect(event: Event) {
      const detail = (event as CustomEvent<Preselect>).detail;
      if (!detail) return;
      applyPreselect(detail);
    }
    window.addEventListener('envelopes:configure', handlePreselect);

    try {
      const raw = window.sessionStorage.getItem(EDIT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { itemId?: string; config: EnvelopeConfig };
        setConfig({ ...DEFAULT_CONFIG, ...parsed.config });
        setEditingItemId(parsed.itemId ?? null);
        setOpenedForEdit(true);
        window.sessionStorage.removeItem(EDIT_KEY);
        setToast('Wczytano konfigurację do edycji.');
        return () => window.removeEventListener('envelopes:configure', handlePreselect);
      }
    } catch {
      /* brak zapisanej konfiguracji */
    }

    /* Wejście z podstrony ofertowej: `/?format=DL&kolor=czarny&nadruk=1#konfigurator`.
       Preselekcja z adresu jest jedynym sposobem na zachowanie intencji przy
       przejściu między trasami — zdarzenie działa tylko w obrębie jednej strony. */
    const params = new URLSearchParams(window.location.search);
    applyPreselect({
      format: (params.get('format') as FormatId | null) ?? undefined,
      color: params.get('kolor') ?? undefined,
      print: params.get('nadruk') === '1',
      backPrint: params.get('zamkniecie') === '1',
      personalization: params.get('personalizacja') === '1',
      personalizationScope: (params.get('zakres') as PersonalizationScope | null) ?? undefined,
    });

    return () => window.removeEventListener('envelopes:configure', handlePreselect);
  }, [applyPreselect]);

  const price = useMemo(() => calculatePrice(config), [config]);
  const minimum = minimumQuantity(needsProduction(config));

  const problem = useMemo<Problem | null>(() => {
    /* Pozycja wczytana z koszyka do edycji może nieść kolor, który od tamtej
       pory zniknął z magazynu — preselekcja go odrzuca, edycja już nie. */
    if (config.color && !isColorOffered(config.color, config.format)) {
      return {
        ref: colorRef,
        code: 'kolor_poza_formatem',
        message: `Koloru ${COLOR_MAP[config.color]?.name ?? config.color} nie ma w formacie ${config.format}. Prosimy wybrać inny kolor albo inny format.`,
      };
    }
    if (isColorOutOfStock(config.color, config.format)) {
      return {
        ref: colorRef,
        code: 'kolor_niedostepny',
        message: `Kolor ${COLOR_MAP[config.color].name} jest chwilowo niedostępny. Prosimy wybrać inny kolor.`,
      };
    }
    if (!config.quantity || config.quantity < 1) {
      return { ref: colorRef, code: 'brak_ilosci', message: 'Prosimy podać liczbę kopert.' };
    }
    if (config.quantity < minimum) {
      if (!needsProduction(config)) {
        return {
          ref: colorRef,
          code: 'ponizej_minimum',
          message: `Minimalna ilość to ${minimum} szt. Prosimy zwiększyć ilość.`,
        };
      }
      /* Wyłączenie usług pomaga tylko wtedy, gdy koperta gładka ma niższy
         próg — przy równych progach ta rada prowadziłaby donikąd. */
      const plainHelps = config.quantity >= minimumQuantity(false);
      return {
        ref: printRef,
        code: 'ponizej_minimum',
        message: `Minimalna ilość dla koperty z nadrukiem lub personalizacją to ${minimum} szt. Prosimy zwiększyć ilość${
          plainHelps ? ' albo wyłączyć te opcje' : ''
        }.`,
      };
    }
    if (config.print && config.printFiles.filter((f) => f.status === 'przeslano').length === 0) {
      return {
        ref: printRef,
        code: 'brak_pliku_przod',
        message:
          'Do nadruku na przodzie potrzebujemy pliku z grafiką. Prosimy dodać go w sekcji Nadruk.',
      };
    }
    if (
      config.backPrint &&
      (config.backPrintFiles ?? []).filter((f) => f.status === 'przeslano').length === 0
    ) {
      return {
        ref: printRef,
        code: 'brak_pliku_zamkniecie',
        message:
          'Do nadruku na zamknięciu potrzebujemy pliku z grafiką. Prosimy dodać go w sekcji Nadruk.',
      };
    }
    if (config.personalization && !config.personalizationMethod) {
      return {
        ref: printRef,
        code: 'brak_metody_personalizacji',
        message: 'Prosimy wybrać, w jaki sposób przekażą Państwo treść personalizacji.',
      };
    }
    if (
      config.personalization &&
      config.personalizationMethod === 'reczna' &&
      !(config.personalizationText ?? '').trim()
    ) {
      return {
        ref: printRef,
        code: 'brak_tresci_personalizacji',
        message: 'Prosimy wpisać treść, którą mamy nadrukować na kopertach.',
      };
    }
    if (
      config.personalization &&
      config.personalizationMethod === 'szablon' &&
      config.personalizationFile?.status !== 'przeslano'
    ) {
      return {
        ref: printRef,
        code: 'brak_pliku_personalizacji',
        message: 'Prosimy wgrać uzupełniony szablon z danymi do personalizacji.',
      };
    }
    return null;
  }, [config, minimum]);

  /* ── Pomiar ──────────────────────────────────────────────── */

  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = containerRef.current;
    if (!node || seen) return;
    /* Sekcja liczy się jako obejrzana, gdy sięgnie środka ekranu — sama jej
       krawędź widoczna pod nagłówkiem strony głównej to za mało. */
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setSeen(true),
      { rootMargin: '-50% 0px -50% 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [seen]);

  useTrackView(seen, trackConfiguratorView);
  useTrackView(started && !openedForEdit, () =>
    trackConfiguratorStart(config.format, preselected ? 'po_preselekcji' : 'od_zera')
  );

  /* Każda włączona opcja i każdy obejrzany produkt — raz na wizytę
     w konfiguratorze. Przy edycji pozycji z koszyka wszystkie opcje są już
     włączone, więc policzyłyby się bez udziału klienta. */
  const reported = useRef(new Set<string>());
  useEffect(() => {
    if (openedForEdit) return;
    const once = (key: string, send: () => boolean) => {
      if (!reported.current.has(key) && send()) reported.current.add(key);
    };

    const steps: [ConfiguratorStep, boolean, string][] = [
      ['kolor', Boolean(config.color), COLOR_MAP[config.color]?.name ?? ''],
      ['ilosc', config.quantity !== DEFAULT_CONFIG.quantity, 'zmieniona'],
      ['nadruk_przod', config.print, 'tak'],
      ['nadruk_zamkniecie', Boolean(config.backPrint), 'tak'],
      ['personalizacja', config.personalization, 'tak'],
    ];
    for (const [step, used, value] of steps) {
      if (started && used) once(step, () => trackConfiguratorStep(step, value));
    }
    if (config.color) {
      once(`produkt:${config.format}:${config.color}`, () =>
        trackViewItem(config, price, buildProductName(config))
      );
    }
  }, [config, price, openedForEdit, started]);

  function handleAdd() {
    /* Klient z gotową preselekcją może od razu kliknąć „Dodaj do koszyka".
       `flushSync` wysyła wtedy początek konfiguracji przed `add_to_cart` —
       w odwrotnej kolejności wypadłby z lejka. */
    if (!started) flushSync(() => setStarted(true));
    if (problem) {
      trackConfiguratorError(problem.code);
      setShowProblem(true);
      scrollToRef(problem.ref);
      return;
    }
    setShowProblem(false);
    if (editingItemId) {
      updateItem(editingItemId, config);
      setEditingItemId(null);
      setToast('Zaktualizowano pozycję w koszyku.');
    } else {
      /* `addItem` zwraca gotową pozycję — z utrwaloną nazwą i przeliczoną
         ceną — więc zdarzenie opisuje dokładnie to, co wylądowało w koszyku,
         a nie konfigurację odtworzoną drugi raz obok. */
      trackAddToCart([addItem(config)], 'konfigurator');
      setToast('Dodano do koszyka.');
    }
    router.push('/koszyk');
  }



  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!problem) setShowProblem(false);
  }, [problem]);

  useEffect(() => {
    function handleScroll() {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.bottom < -100) {
        setShowScrollBack(true);
      } else {
        setShowScrollBack(false);
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  
  const hasFormat = Boolean(config.format);
  const hasColor = Boolean(config.color);

  /* Krok bieżący = pierwszy niewykonany. Format jest wstępnie wybrany (DL),
     więc konfigurator otwiera się na kroku 2 — pasek mówi to wprost, zamiast
     udawać, że użytkownik ma przed sobą trzy decyzje. */
  const currentStep: StepNumber = !hasFormat ? 1 : !hasColor ? 2 : 3;

  const goToStep = useCallback(
    (step: StepNumber) => {
      const target = step === 1 ? formatRef : step === 2 ? colorRef : printRef;
      target.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    []
  );

  return (
    <div ref={containerRef}>
      <ConfigProgress current={currentStep} onGoToStep={goToStep} />

      <div className="config-card" ref={formatRef}>
        <div className="config-body">
          <StepFormat
            value={config.format}
            colorId={config.color}
            onChange={(format) => {
              /* Paleta zależy od formatu: Matcha jest w DL, a w C6 jej nie ma.
                 Zamiast po cichu trzymać kolor, którego nie da się zamówić,
                 odznaczamy go i mówimy dlaczego. */
              const lost = Boolean(
                format && config.color && !isColorOrderable(config.color, format)
              );
              patch({ format: format || undefined, ...(lost ? { color: '' } : {}) });
              if (lost) {
                setToast(
                  `Koloru ${COLOR_MAP[config.color].name} nie ma w formacie ${format}. Prosimy wybrać inny.`
                );
              }
              if (!hasFormat || lost) scrollToRef(colorRef);
            }}
            onNextStep={() => scrollToRef(colorRef)}
          />
        </div>
      </div>

      {hasFormat && (
        <div className="config-card" style={{ marginTop: 'var(--space-4)' }} ref={colorRef}>
          <div className="config-body">
            <StepColor
              value={config.color}
              format={config.format}
              onChange={(color) => {
                patch({ color });
                if (!hasColor) scrollToRef(printRef);
              }}
            />
          </div>
        </div>
      )}

      {hasFormat && hasColor && (
        <div className="config-card" style={{ marginTop: 'var(--space-4)' }} ref={printRef}>
          <div className="config-body">
            <div className="stack" style={{ gap: 'var(--space-5)' }}>
              <div>
                <span className="eyebrow">Krok 3 z 3 · opcjonalnie</span>
                <h3>Nadruk i personalizacja</h3>
                <p className="muted" style={{ marginTop: 'var(--space-2)' }}>
                  Nadruk z przodu, nadruk na zamknięciu i personalizację można łączyć dowolnie albo
                  pominąć — koperta bez zadruku jest gotowa do wysyłki od ręki.
                </p>
              </div>

              <StepPrint config={config} minimum={minimumQuantity(true)} onChange={patch} />

              <hr />

              <StepPersonalization
                enabled={config.personalization}
                scope={config.personalizationScope}
                method={config.personalizationMethod}
                text={config.personalizationText ?? ''}
                file={config.personalizationFile ?? null}
                quantity={config.quantity}
                minimum={minimumQuantity(true)}
                onToggle={(personalization) =>
                  patch({
                    personalization,
                    ...(personalization
                      ? {}
                      : {
                          personalizationScope: DEFAULT_PERSONALIZATION_SCOPE,
                          personalizationMethod: undefined,
                          personalizationText: '',
                          personalizationFile: null,
                        }),
                  })
                }
                /* Zmiana zakresu zmienia kolumny szablonu, więc wgrany wcześniej
                   arkusz przestaje pasować — usuwamy go razem z wyborem. */
                onScopeChange={(personalizationScope) =>
                  patch({ personalizationScope, personalizationFile: null })
                }
                onMethodChange={(personalizationMethod) => patch({ personalizationMethod })}
                onTextChange={(personalizationText) => patch({ personalizationText })}
                onFileChange={(personalizationFile) => patch({ personalizationFile })}
                onSetQuantity={(quantity) => patch({ quantity })}
                format={config.format}
                colorId={config.color}
              />

            </div>
          </div>
        </div>
      )}

      <p className="individual-entry">
        <span>
          <strong>Potrzebna jedna albo kilka kopert z własnym projektem?</strong> Od{' '}
          {formatPrice(DEFAULT_PRICING.individual.first)}, bez minimum 10 sztuk.
        </span>
        <Link href="/koperta-indywidualna">Zaprojektuj kopertę i zobacz ją w 3D</Link>
      </p>

      {hasFormat && hasColor && (
        <SummaryBar
          config={config}
          price={price}
          problem={showProblem && problem ? problem.message : null}
          onAdd={handleAdd}
          onQuantityChange={(quantity) => patch({ quantity })}
          minimumQuantity={minimum}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast}</span>
          <Link href="/koszyk">Przejdź do koszyka</Link>
        </div>
      )}

      {showScrollBack && (
        <button
          type="button"
          className="btn scroll-back-btn"
          onClick={() => {
            containerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        >
          Powrót do konfiguratora <span>↑</span>
        </button>
      )}
    </div>
  );
}
