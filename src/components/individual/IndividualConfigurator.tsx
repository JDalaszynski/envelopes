'use client';

import dynamic from 'next/dynamic';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from 'react';

import { DESIGN_KEY, useCart } from '@/components/providers/CartProvider';
import { trackAddToCart } from '@/lib/analytics';
import { COLOR_MAP, isColorOrderable, needsWhiteUnderprint, type FormatId } from '@/lib/catalog';
import { sameDesign } from '@/lib/individual/design';
import { printArea } from '@/lib/individual/geometry';
import { blendsIntoPaper } from '@/lib/individual/paper';
import {
  DESIGN_ANCHOR,
  LAYOUT_LABELS,
  PRESET_EVENT,
  readPreset,
  withoutPreset,
  type DesignPreset,
} from '@/lib/individual/preset';
import {
  DEFAULT_PRICING,
  DELIVERY_COST,
  formatPrice,
  isIndividual,
  plural,
  priceItems,
  round2,
} from '@/lib/pricing';
import { buildProductName } from '@/lib/product-name';
import type {
  DesignElement,
  DesignImage,
  DesignSide,
  EnvelopeConfig,
  ShippingSpeed,
} from '@/lib/types';

import { AddedDialog, type Added } from './AddedDialog';
import { EnvelopeOptions } from './EnvelopeOptions';
import { forgetOldImages, IMAGE_ACCEPT, ImageError, loadImages, storeImage } from './image-store';
import { Inspector } from './Inspector';
import { fontString, imageIsSoft, loadFonts, textIsCut } from './render';
import { draftConfig, finishDesign } from './save';
import type { Look } from './scene';
import { elementLabel, Stage } from './Stage';
import { DARK_INK, inkedFor, newText, presetDoc, STARTERS } from './starters';
import { LookSwitch, UnderprintInfo } from './UnderprintInfo';
import { docFrom, emptyDoc, newId, useEditor, type EditorDoc } from './use-editor';

const Preview3D = dynamic(() => import('./Preview3D'), {
  ssr: false,
  loading: () => <div className="ind-scene ind-scene-loading">Składamy kopertę w 3D…</div>,
});

const DRAFT_KEY = 'envelopes.designDraft';
const MAX_QUANTITY = 1000;

type Mode = 'edit' | '3d';

/** Poniżej tego stopnia litery na papierze zlewają się, zwłaszcza na poddruku */
const MIN_READABLE_PT = 6;

const SIDE_LABEL: Record<DesignSide, string> = { front: 'Przód', flap: 'Zamknięcie' };

/** Projekt przekazany z koszyka: poprawka pozycji albo jej kopia. */
interface Handoff {
  itemId: string | null;
  config: EnvelopeConfig;
}

function readHandoff(): Handoff | null {
  try {
    const raw = window.sessionStorage.getItem(DESIGN_KEY);
    window.sessionStorage.removeItem(DESIGN_KEY);
    const handoff = raw ? (JSON.parse(raw) as Handoff) : null;
    return handoff?.config?.design ? handoff : null;
  } catch {
    return null;
  }
}

function readDraft(): { doc: EditorDoc; quantity: number } | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    const draft = raw ? (JSON.parse(raw) as { doc: EditorDoc; quantity: number }) : null;
    return draft?.doc?.front && draft.doc.flap ? draft : null;
  } catch {
    return null;
  }
}

const images = (elements: DesignElement[]) =>
  elements.filter((el): el is DesignImage => el.kind === 'image');

export function IndividualConfigurator() {
  const { items, addItem, updateItem, ready, shippingSpeed } = useCart();
  const { doc, canUndo, canRedo, actions } = useEditor();

  const [mode, setMode] = useState<Mode>('edit');
  const [side, setSide] = useState<DesignSide>('front');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [quantityText, setQuantityText] = useState<string | null>(null);
  const [look, setLook] = useState<Look>('print');
  const [zoomed, setZoomed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [added, setAdded] = useState<Added | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);
  const knownFonts = useRef(new Set<string>());

  const elements = doc[side];
  const selected = elements.find((el) => el.id === selectedId) ?? null;
  const empty = doc.front.length + doc.flap.length === 0;
  const underprint = needsWhiteUnderprint(doc.color);

  /* ── Wczytanie projektu z koszyka albo ostatniego szkicu ── */
  const open = useCallback(
    async (source: EditorDoc) => {
      const missing = await loadImages(
        images([...source.front, ...source.flap]).map((el) => el.imageId)
      );
      const present = (el: DesignElement) => el.kind === 'text' || !missing.includes(el.imageId);
      actions.load(
        docFrom(source.format, source.color, source.front.filter(present), source.flap.filter(present))
      );
      if (missing.length > 0) {
        setNotice(
          'Zdjęć z tego projektu nie ma na tym urządzeniu, bo przechowuje je przeglądarka, w której powstał. Prosimy dodać je ponownie.'
        );
      }
      setRevision((value) => value + 1);
    },
    [actions]
  );

  /* ── Ustawienie z linku albo z karty z pomysłem ── */
  const docRef = useRef(doc);
  docRef.current = doc;
  const applyPreset = useCallback(
    (preset: DesignPreset, current: EditorDoc) => {
      const next = presetDoc(preset, current);
      setMode('edit');
      setSide('front');
      if (!next) {
        const format = preset.format ?? current.format;
        const color = preset.color ?? current.color;
        const paper = isColorOrderable(color, format) ? color : 'bialy';
        actions.setFormat(format, paper);
        actions.setColor(paper);
        return;
      }
      const kept = current.front.length + current.flap.length > 0;
      actions.replace(next);
      setSelectedId(next.front[0]?.id ?? null);
      /* Nowy układ to nowy wzór, a nie poprawka pozycji z koszyka */
      setEditingId(null);
      setRestored(false);
      setNotice(
        kept ? 'Wstawiliśmy gotowy układ. Poprzedni projekt przywraca przycisk „Cofnij”.' : null
      );
    },
    [actions]
  );

  useEffect(() => {
    const onPreset = (event: Event) =>
      applyPreset((event as CustomEvent<DesignPreset>).detail, docRef.current);
    window.addEventListener(PRESET_EVENT, onPreset);
    return () => window.removeEventListener(PRESET_EVENT, onPreset);
  }, [applyPreset]);

  /* Projekt z koszyka da się odczytać tylko raz, a tryb ścisły Reacta
     uruchamia efekty dwukrotnie: drugi przebieg zastąpiłby go szkicem. */
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void forgetOldImages();
    const handoff = readHandoff();
    const draft = handoff ? null : readDraft();
    const preset = handoff ? null : readPreset(window.location.search);
    const start = async () => {
      if (handoff) {
        const { format, color, design } = handoff.config;
        await open(docFrom(format, color, design!.front, design!.flap));
        setQuantity(handoff.itemId ? handoff.config.quantity : 1);
        setEditingId(handoff.itemId);
        if (design!.front.length === 0) setSide('flap');
      } else if (draft && draft.doc.front.length + draft.doc.flap.length > 0) {
        await open(draft.doc);
        setQuantity(draft.quantity || 1);
        setNotice((current) => current ?? 'Wczytaliśmy ostatni projekt z tego urządzenia.');
        setRestored(true);
      }
      if (preset) applyPreset(preset, draft?.doc ?? emptyDoc());
      setLoaded(true);
    };
    void start();
  }, [open, applyPreset]);

  /* Odświeżenie strony ma wczytać szkic klienta, a nie ten sam link od nowa.
     Osobny efekt, bo router Next śledzi `replaceState` dopiero po zamontowaniu
     strony. Wywołany wcześniej przywróciłby parametry przy następnej nawigacji. */
  useEffect(() => {
    if (!loaded || !readPreset(window.location.search)) return;
    window.history.replaceState(null, '', withoutPreset(window.location.href));
  }, [loaded]);

  useEffect(() => {
    if (!loaded || editingId) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ doc, quantity }));
      } catch {
        /* brak miejsca — projekt żyje dalej w tej karcie */
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [doc, quantity, loaded, editingId]);

  /* Pozycja usunięta z koszyka w innej karcie: zapis utworzy nową */
  useEffect(() => {
    if (ready && editingId && !items.some((item) => item.id === editingId)) setEditingId(null);
  }, [ready, editingId, items]);

  /* ── Czcionki: po doczytaniu rysujemy jeszcze raz ── */
  useEffect(() => {
    const wanted = [...doc.front, ...doc.flap].filter((el) => {
      if (el.kind !== 'text') return false;
      /* Polskie litery leżą w osobnym pliku czcionki */
      const key = `${fontString(el, 40)}|${/[^\u0000-\u00ff]/.test(el.text)}`;
      if (knownFonts.current.has(key)) return false;
      knownFonts.current.add(key);
      return true;
    });
    if (wanted.length > 0) void loadFonts(wanted).then(() => setRevision((value) => value + 1));
  }, [doc]);

  /* ── Cena razem z tym, co już jest w koszyku ──
     Czas realizacji wybiera się w koszyku i tu o nim nie mówimy. Cena koperty
     jest więc bez dopłaty ekspresowej, a suma koszyka taka, jaką klient zobaczy
     w koszyku. */
  const { price, cartGross, repeated } = useMemo(() => {
    const config = draftConfig(doc, quantity);
    const index = items.findIndex((item) => item.id === editingId);
    const configs = items.map((item) => ({
      ...item.config,
      shippingSpeed: 'standard' as ShippingSpeed,
    }));
    const cartTotal = (list: EnvelopeConfig[]) =>
      round2(
        priceItems(list.map((entry) => ({ ...entry, shippingSpeed }))).reduce(
          (total, entry) => total + entry.gross,
          0
        )
      );
    /* Ten sam wzór to kolejne sztuki, a nie nowy wzór z rabatem */
    const twin = index < 0 ? configs.findIndex((other) => sameDesign(other, config)) : -1;
    if (twin >= 0) {
      const before = priceItems(configs);
      configs[twin] = { ...configs[twin], quantity: configs[twin].quantity + quantity };
      const after = priceItems(configs);
      return {
        price: {
          ...after[twin],
          gross: round2(after[twin].gross - before[twin].gross),
          individual: { ...after[twin].individual!, discount: 0 },
        },
        cartGross: cartTotal(configs),
        repeated: true,
      };
    }
    if (index >= 0) configs[index] = config;
    else configs.push(config);
    const prices = priceItems(configs);
    return {
      price: prices[index >= 0 ? index : configs.length - 1],
      cartGross: cartTotal(configs),
      repeated: false,
    };
  }, [doc, quantity, items, editingId, shippingSpeed]);

  const otherItems = items.filter((item) => item.id !== editingId).length;
  const designsInCart = items.filter((item) => isIndividual(item.config)).length;
  const { individual, backPrint } = DEFAULT_PRICING;
  const flapSurcharge = round2(individual.firstBothSides - individual.first);
  const nextDesignPrice = round2(individual.first - individual.nextDesignDiscount);

  /* ── Uwagi do projektu ── */
  const issuesRef = useRef<HTMLUListElement>(null);
  const checkedDoc = useDeferredValue(doc);
  const issues = useMemo(() => {
    if (typeof document === 'undefined') return [];
    return (['front', 'flap'] as const).flatMap((where) =>
      checkedDoc[where].flatMap((el) => {
        const found: { id: string; side: DesignSide; text: string; fix?: string }[] = [];
        const place = where === 'flap' ? ' (zamknięcie)' : '';
        if (el.kind === 'image') {
          if (imageIsSoft(el)) {
            found.push({ id: el.id, side: where, text: `Zdjęcie „${el.name}”${place} wyjdzie nieostre w tym rozmiarze.` });
          }
          return found;
        }
        if (!el.text.trim()) return found;
        const label = el.text.trim().split('\n')[0].slice(0, 28);
        if (textIsCut(el, checkedDoc.format, where)) {
          found.push({ id: el.id, side: where, text: `Tekst „${label}”${place} wychodzi poza pole nadruku i zostanie ucięty.` });
        }
        if (el.size < MIN_READABLE_PT) {
          found.push({ id: el.id, side: where, text: `Tekst „${label}”${place} ma ${String(Math.round(el.size * 10) / 10).replace('.', ',')} pt i po wydruku będzie nieczytelny.` });
        }
        if (blendsIntoPaper(el.color, checkedDoc.color)) {
          found.push({
            id: el.id,
            side: where,
            text: `Tekst „${label}”${place} będzie słabo widoczny na tym kolorze koperty.`,
            fix: COLOR_MAP[checkedDoc.color]?.dark ? '#ffffff' : DARK_INK,
          });
        }
        return found;
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkedDoc, revision]);

  /* ── Dodawanie treści ── */
  const inkFor = (color: string) => (COLOR_MAP[color]?.dark ? '#ffffff' : DARK_INK);

  const editText = useCallback(() => {
    /* Pole pojawia się dopiero po przerysowaniu panelu */
    window.requestAnimationFrame(() => {
      textRef.current?.focus({ preventScroll: window.innerWidth > 900 });
      textRef.current?.select();
    });
  }, []);

  const addText = () => {
    const text = newText(doc.format, side, { color: inkFor(doc.color) });
    /* Kolejny tekst ląduje niżej, a nie dokładnie na poprzednim */
    const area = printArea(doc.format, side);
    const taken = elements.filter((el) => Math.hypot(el.x - text.x, el.y - text.y) < 3).length;
    text.y = Math.min(area.y + area.height - 4, text.y + taken * (side === 'front' ? 16 : 8));
    actions.add(side, [text]);
    setSelectedId(text.id);
    editText();
  };

  const applyStarter = (build: (format: FormatId) => ReturnType<typeof newText>[]) => {
    const texts = inkedFor(build(doc.format), doc.color);
    actions.add('front', texts);
    setSelectedId(texts[0].id);
    editText();
  };

  const addImage = useCallback(
    async (file: File) => {
      setError(null);
      const target = replacing.current;
      replacing.current = null;
      try {
        const stored = await storeImage(file);
        const area = printArea(doc.format, side);
        const old = target ? doc[side].find((el) => el.id === target) : null;
        if (old?.kind === 'image') {
          actions.change(side, old.id, {
            ...stored,
            height: Math.round(((old.width * stored.pxHeight) / stored.pxWidth) * 100) / 100,
          });
          setRevision((value) => value + 1);
          return;
        }
        /* Na start tyle, żeby zmieściło się w polu i nie straciło ostrości */
        const box = side === 'front' ? { width: area.width * 0.62, height: area.height * 0.72 } : { width: 34, height: 26 };
        const sharp = Math.max(15, (stored.pxWidth / 200) * 25.4);
        const width = Math.min(box.width, sharp, (box.height * stored.pxWidth) / stored.pxHeight);
        const element: DesignImage = {
          kind: 'image',
          id: newId(),
          ...stored,
          x: area.x + area.width / 2,
          y: side === 'front' ? area.y + area.height / 2 : area.y + 18,
          rotation: 0,
          width: Math.round(width * 100) / 100,
          height: Math.round(((width * stored.pxHeight) / stored.pxWidth) * 100) / 100,
        };
        actions.add(side, [element]);
        setSelectedId(element.id);
        setRevision((value) => value + 1);
      } catch (cause) {
        setError(cause instanceof ImageError ? cause.message : 'Nie udało się dodać zdjęcia.');
      }
    },
    [actions, doc, side]
  );

  const pickImage = (replace: string | null = null) => {
    replacing.current = replace;
    fileRef.current?.click();
  };

  const imageFrom = (list: FileList | undefined) =>
    [...(list ?? [])].find((file) => file.type.startsWith('image/'));

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDropping(false);
    const file = imageFrom(event.dataTransfer.files);
    if (file) void addImage(file);
  };

  const onPaste = (event: ClipboardEvent) => {
    const file = imageFrom(event.clipboardData.files);
    if (!file || mode !== 'edit') return;
    event.preventDefault();
    void addImage(file);
  };

  /* ── Działania na elementach ── */
  const change = useCallback(
    (id: string, patch: Partial<DesignElement>, key: string | null = null) =>
      actions.change(side, id, patch, key),
    [actions, side]
  );

  const remove = useCallback(
    (id: string) => {
      actions.remove(side, id);
      setSelectedId(null);
    },
    [actions, side]
  );

  const duplicate = useCallback(
    (id: string) => {
      const source = doc[side].find((el) => el.id === id);
      if (!source) return;
      const copy = { ...source, id: newId(), x: source.x + 5, y: source.y + 5 };
      actions.add(side, [copy]);
      setSelectedId(copy.id);
    },
    [actions, doc, side]
  );

  const select = (id: string | null) => {
    if (id === null) actions.tidy();
    setSelectedId(id);
  };

  const setFormat = (format: FormatId) => {
    const kept = isColorOrderable(doc.color, format);
    actions.setFormat(format, kept ? doc.color : 'bialy');
    if (!kept) {
      setNotice(
        `Koperty ${format} nie ma teraz w kolorze ${COLOR_MAP[doc.color]?.name}. Ustawiliśmy białą, inny kolor można wybrać z palety.`
      );
    }
  };

  const changeSide = (next: DesignSide) => {
    if (next !== side) select(null);
    setSide(next);
  };

  /* ── Skróty klawiszowe ── */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const { target } = event;
      if (target instanceof Element && target.closest('input:not([type=range]), textarea, select, dialog')) return;
      if (!(event.ctrlKey || event.metaKey) || mode !== 'edit') return;
      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        if (event.shiftKey) actions.redo();
        else actions.undo();
      } else if (key === 'y') {
        event.preventDefault();
        actions.redo();
      } else if (key === 'd' && selectedId) {
        event.preventDefault();
        duplicate(selectedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actions, duplicate, mode, selectedId]);

  /* ── Tryby i koszyk ── */
  const show = (next: Mode) => {
    if (next === mode) return;
    select(null);
    setError(null);
    setLook('print');
    setZoomed(false);
    if (next === '3d' && doc[side].length === 0) setSide(doc.front.length > 0 ? 'front' : 'flap');
    setMode(next);
    /* Na telefonie przycisk jest na dole, a koperta u góry */
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) rootRef.current?.scrollIntoView({ block: 'start' });
  };

  const accept = async () => {
    setSaving(true);
    setError(null);
    try {
      const config = await finishDesign(doc, quantity);
      if (editingId) {
        updateItem(editingId, config);
        const index = items.findIndex((item) => item.id === editingId);
        setAdded({
          kind: 'zmiana',
          item: { ...items[index], config, name: buildProductName(config), price },
        });
        return;
      }
      const twin = items.find((item) => sameDesign(item.config, config));
      if (twin) {
        const merged = { ...config, quantity: Math.min(MAX_QUANTITY, twin.config.quantity + quantity) };
        updateItem(twin.id, merged);
        const prices = priceItems(items.map((item) => (item.id === twin.id ? merged : item.config)));
        setAdded({
          kind: 'dolozone',
          item: { ...twin, config: merged, price: prices[items.indexOf(twin)] },
        });
        return;
      }
      const item = addItem(config);
      window.localStorage.removeItem(DRAFT_KEY);
      trackAddToCart([item], 'koperta_indywidualna');
      setAdded({ kind: 'nowy', item });
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message && !(cause instanceof TypeError)
          ? cause.message
          : 'Nie udało się zapisać projektu. Prosimy sprawdzić połączenie i spróbować ponownie.'
      );
    } finally {
      setSaving(false);
    }
  };

  const continueWith = (next: 'nowy' | 'kopia') => {
    setAdded(null);
    setEditingId(null);
    setQuantity(1);
    setNotice(null);
    setMode('edit');
    if (next === 'nowy') {
      actions.load(emptyDoc(doc.format, doc.color));
      setSide('front');
      setSelectedId(null);
    } else {
      const where: DesignSide = doc.front.length > 0 ? 'front' : 'flap';
      const text = doc[where].find((el) => el.kind === 'text');
      setSide(where);
      setSelectedId(text?.id ?? null);
      setNotice('To kopia poprzedniego wzoru. Po zmianie dodają ją Państwo jako nowy wzór, już z rabatem.');
      if (text) editText();
    }
    rootRef.current?.scrollIntoView({ block: 'start' });
  };

  const commitQuantity = () => {
    const value = Math.floor(Number(quantityText));
    if (quantityText?.trim() && Number.isFinite(value)) {
      setQuantity(Math.min(MAX_QUANTITY, Math.max(1, value)));
    }
    setQuantityText(null);
  };

  const design = useMemo(
    () => ({ format: doc.format, colorId: doc.color, front: doc.front, flap: doc.flap }),
    [doc]
  );

  const position = selected
    ? { index: elements.indexOf(selected), count: elements.length }
    : { index: 0, count: 0 };

  return (
    <div className="ind" id={DESIGN_ANCHOR} ref={rootRef} onPaste={onPaste}>
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_ACCEPT}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void addImage(file);
        }}
      />

      <div className="ind-top">
        <div className="ind-segment ind-modes" role="group" aria-label="Tryb pracy">
          <button type="button" aria-pressed={mode === 'edit'} onClick={() => show('edit')}>
            Edycja
          </button>
          <button
            type="button"
            aria-pressed={mode === '3d'}
            disabled={empty}
            title={empty ? 'Najpierw prosimy dodać tekst albo zdjęcie' : undefined}
            onClick={() => show('3d')}
          >
            Wizualizacja 3D
          </button>
        </div>
        <div className="ind-segment" role="group" aria-label="Strona koperty">
          {(['front', 'flap'] as const).map((option) => (
            <button
              type="button"
              key={option}
              aria-pressed={side === option}
              onClick={() => changeSide(option)}
            >
              {SIDE_LABEL[option]}
              {option === 'flap' && doc.front.length > 0 && (
                <small>+{formatPrice(flapSurcharge)}</small>
              )}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <p className="notice ind-notice" role="status">
          <span>{notice}</span>
          {restored && (
            <button
              type="button"
              className="ind-link"
              onClick={() => {
                setRestored(false);
                continueWith('nowy');
              }}
            >
              Zacznij od nowa
            </button>
          )}
          <button
            type="button"
            className="ind-link"
            onClick={() => {
              setNotice(null);
              setRestored(false);
            }}
          >
            Zamknij
          </button>
        </p>
      )}

      <div className="ind-work">
        <div className="ind-canvas">
          {mode === 'edit' ? (
            <>
              <div className="ind-tools">
                <button type="button" className="btn btn-secondary btn-sm" onClick={addText}>
                  <Icon path="M5 6V4h14v2M12 4v16M9 20h6" />
                  <span><span className="ind-wide">Dodaj </span>tekst</span>
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => pickImage()}>
                  <Icon path="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01" />
                  <span><span className="ind-wide">Dodaj </span>zdjęcie</span>
                </button>
                <span className="ind-tools-gap" />
                <button type="button" className="ind-toggle" aria-label="Cofnij" title="Cofnij" disabled={!canUndo} onClick={actions.undo}>
                  <Icon path="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
                </button>
                <button type="button" className="ind-toggle" aria-label="Ponów" title="Ponów" disabled={!canRedo} onClick={actions.redo}>
                  <Icon path="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
                </button>
              </div>
              <div
                className="ind-drop"
                data-active={dropping}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDropping(true);
                }}
                onDragLeave={() => setDropping(false)}
                onDrop={onDrop}
              >
                <Stage
                  doc={doc}
                  side={side}
                  selectedId={selectedId}
                  revision={revision}
                  onSelect={select}
                  onChange={change}
                  onRemove={remove}
                  onDuplicate={duplicate}
                  onEditText={editText}
                />
              </div>
              <p className="ind-caption">
                {side === 'front'
                  ? 'Linia przerywana to pole nadruku. Pasek 5 mm przy krawędziach zostaje bez druku.'
                  : `Nadruk na zamknięciu ma najwyżej 5 × 5 cm i kończy się 5 mm przed krawędzią klapki.${
                      doc.front.length > 0
                        ? ` Dopłata: ${formatPrice(flapSurcharge)} do pierwszej sztuki i ${formatPrice(backPrint)} do każdej kolejnej.`
                        : ''
                    }`}
              </p>
            </>
          ) : (
            <>
              <div className="ind-tools">
                {underprint && <LookSwitch look={look} onLook={setLook} />}
                <span className="ind-tools-gap" />
                <button
                  type="button"
                  className="ind-toggle"
                  aria-label="Przybliż"
                  title="Przybliż"
                  aria-pressed={zoomed}
                  onClick={() => setZoomed((value) => !value)}
                >
                  <Icon path="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-4-4M11 8v6M8 11h6" />
                </button>
              </div>
              <div className="ind-scene-wrap">
                <Preview3D
                  design={design}
                  look={look}
                  side={side}
                  zoomed={zoomed}
                  revision={revision}
                  onSideChange={setSide}
                />
                {look !== 'print' && underprint && (
                  <p className="ind-badge">
                    {look === 'screen'
                      ? 'Kolory z ekranu. Druk wyjdzie jaśniejszy.'
                      : 'Od koperty: papier, biały poddruk, projekt.'}
                  </p>
                )}
              </div>
              <p className="ind-caption">Kopertę można obracać, przeciągając ją w bok.</p>
            </>
          )}
        </div>

        <div className="ind-panel">
          {mode === 'edit' && selected ? (
            <Inspector
              key={selected.id}
              element={selected}
              format={doc.format}
              side={side}
              colorId={doc.color}
              position={position}
              textRef={textRef}
              onChange={change}
              onRemove={() => remove(selected.id)}
              onDuplicate={() => duplicate(selected.id)}
              onReorder={(step) => actions.reorder(side, selected.id, step)}
              onReplaceImage={() => pickImage(selected.id)}
              onClose={() => select(null)}
            />
          ) : (
            <>
              {mode === '3d' && (
                <UnderprintInfo
                  colorId={doc.color}
                  elements={[...doc.front, ...doc.flap]}
                />
              )}

              {mode === 'edit' && side === 'front' && elements.length === 0 && (
                <section className="ind-group" aria-labelledby="ind-start">
                  <h2 id="ind-start">Gotowe układy na start</h2>
                  <div className="ind-starters">
                    {STARTERS.map((starter) => (
                      <button type="button" key={starter.id} onClick={() => applyStarter(starter.build)}>
                        {LAYOUT_LABELS[starter.id]}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {mode === 'edit' && elements.length > 0 && (
                <section className="ind-group" aria-labelledby="ind-elementy">
                  <h2 id="ind-elementy">Na tej stronie</h2>
                  <ul className="ind-elements">
                    {[...elements].reverse().map((el) => (
                      <li key={el.id}>
                        <button type="button" onClick={() => setSelectedId(el.id)}>
                          <Icon path={el.kind === 'text' ? 'M5 6V4h14v2M12 4v16M9 20h6' : 'M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5'} />
                          <span>{elementLabel(el)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    className="ind-link"
                    onClick={() => {
                      actions.clear(side);
                      setSelectedId(null);
                    }}
                  >
                    Wyczyść tę stronę
                  </button>
                </section>
              )}

              <EnvelopeOptions
                format={doc.format}
                color={doc.color}
                onFormat={setFormat}
                onColor={actions.setColor}
              />
            </>
          )}
        </div>
      </div>

      {issues.length > 0 && (
        <ul className="ind-issues" ref={issuesRef} tabIndex={-1} aria-label="Uwagi do projektu">
          {issues.map((issue) => (
            <li key={`${issue.id}-${issue.text}`}>
              <span>{issue.text}</span>
              {issue.fix && (
                <button type="button" className="ind-link" onClick={() => actions.change(issue.side, issue.id, { color: issue.fix })}>
                  Zmień kolor tekstu
                </button>
              )}
              <button
                type="button"
                className="ind-link"
                onClick={() => {
                  setMode('edit');
                  setSide(issue.side);
                  setSelectedId(issue.id);
                }}
              >
                Pokaż
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="ind-buy" aria-label="Cena i koszyk" role="region">
        <div className="ind-buy-quantity">
          <span className="field-label" id="ind-ilosc">
            Sztuk tego wzoru
          </span>
          <div className="qty-block-control">
            <button type="button" className="qty-block-btn" aria-label="Mniej" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}>
              −
            </button>
            <input
              className="qty-block-input"
              inputMode="numeric"
              aria-labelledby="ind-ilosc"
              value={quantityText ?? String(quantity)}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setQuantityText(event.target.value.replace(/\D/g, ''))}
              onBlur={commitQuantity}
              onKeyDown={(event) => event.key === 'Enter' && commitQuantity()}
            />
            <button type="button" className="qty-block-btn" aria-label="Więcej" disabled={quantity >= MAX_QUANTITY} onClick={() => setQuantity((value) => Math.min(MAX_QUANTITY, value + 1))}>
              +
            </button>
          </div>
          <span className="field-hint">
            Kolejna sztuka: {formatPrice(price.individual!.next)}
          </span>
        </div>

        <dl className="ind-buy-price" aria-live="polite">
          <div>
            <dt>
              {quantity === 1 ? 'Koperta' : `${quantity} szt.`}
              {repeated && <span className="ind-discount">ten wzór jest już w koszyku</span>}
              {price.individual!.discount > 0 && (
                <span className="ind-discount">−{formatPrice(price.individual!.discount)} za kolejny wzór</span>
              )}
            </dt>
            <dd>
              {quantity === 1 && price.individual!.discount > 0 && (
                <s>{formatPrice(price.individual!.first)}</s>
              )}{' '}
              {formatPrice(price.gross)}
            </dd>
          </div>
          <div>
            <dt>Dostawa</dt>
            <dd>{formatPrice(DELIVERY_COST)}</dd>
          </div>
          <div className="ind-buy-total">
            <dt>{otherItems > 0 ? 'Razem z koszykiem' : 'Razem'}</dt>
            <dd>{formatPrice(round2(cartGross + DELIVERY_COST))}</dd>
          </div>
        </dl>

        <div className="ind-buy-action">
          {issues.length > 0 && (
            <button
              type="button"
              className="ind-buy-issues"
              onClick={() => {
                issuesRef.current?.scrollIntoView({ block: 'center' });
                issuesRef.current?.focus({ preventScroll: true });
              }}
            >
              {issues.length} {plural(issues.length, 'uwaga', 'uwagi', 'uwag')} do projektu. <u>Zobacz</u>
            </button>
          )}
          {mode === 'edit' ? (
            <button type="button" className="btn btn-lg btn-block" disabled={empty} onClick={() => show('3d')}>
              Zobacz kopertę w 3D
            </button>
          ) : look !== 'print' && underprint ? (
            <button type="button" className="btn btn-lg btn-block" onClick={() => setLook('print')}>
              Pokaż kolory po wydruku
            </button>
          ) : (
            <button type="button" className="btn btn-lg btn-block" disabled={saving || empty} onClick={() => void accept()}>
              {saving ? 'Zapisujemy projekt…' : editingId ? 'Akceptuję i zapisuję zmiany' : repeated ? 'Dołóż do koszyka' : 'Akceptuję i dodaję do koszyka'}
            </button>
          )}
          <p className="field-hint">
            {mode === '3d' ? (
              'Drukujemy to, co widać na wizualizacji. Nie wysyłamy osobnego projektu do akceptacji.'
            ) : empty ? (
              'Najpierw prosimy dodać tekst albo zdjęcie.'
            ) : repeated ? (
              'Ten wzór jest już w koszyku, więc liczymy kolejne sztuki.'
            ) : (
              <>
                <span className="ind-wide">
                  Kolejny wzór w tym zamówieniu od {formatPrice(nextDesignPrice)}, dostawa bez zmian.
                </span>
                <span className="ind-narrow">
                  Kolejna sztuka {formatPrice(price.individual!.next)}, kolejny wzór od{' '}
                  {formatPrice(nextDesignPrice)}
                </span>
              </>
            )}
          </p>
        </div>

        {error && (
          <p className="notice notice-error ind-buy-error" role="alert">
            {error}
          </p>
        )}
      </div>

      <AddedDialog
        added={added}
        designs={designsInCart}
        onNew={() => continueWith('nowy')}
        onCopy={() => continueWith('kopia')}
        onClose={() => setAdded(null)}
      />
    </div>
  );
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
