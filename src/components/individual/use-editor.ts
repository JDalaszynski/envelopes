'use client';

import { useCallback, useMemo, useReducer } from 'react';

import type { FormatId } from '@/lib/catalog';
import { envelopeSize, printArea } from '@/lib/individual/geometry';
import type { DesignElement, DesignSide } from '@/lib/types';

/** Projekt w trakcie edycji. */
export interface EditorDoc {
  format: FormatId;
  color: string;
  front: DesignElement[];
  flap: DesignElement[];
  /**
   * Układ przodu z ostatniej ręcznej zmiany. Przełączanie formatu liczy pozycje
   * od niego, więc DL → C6 → DL wraca do punktu wyjścia, a nie zmniejsza
   * projektu przy każdym kliknięciu.
   */
  base: { format: FormatId; front: DesignElement[] };
}

export function emptyDoc(format: FormatId = 'DL', color = 'bialy'): EditorDoc {
  return { format, color, front: [], flap: [], base: { format, front: [] } };
}

export function docFrom(
  format: FormatId,
  color: string,
  front: DesignElement[],
  flap: DesignElement[]
): EditorDoc {
  return { format, color, front, flap, base: { format, front } };
}

export function newId(): string {
  return `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const HISTORY_LIMIT = 80;

interface History {
  past: EditorDoc[];
  present: EditorDoc;
  future: EditorDoc[];
  /** Zmiany z tym samym kluczem (przeciąganie, pisanie) to jeden krok cofania */
  key: string | null;
}

type Action =
  | { type: 'edit'; change: (doc: EditorDoc) => EditorDoc; key: string | null }
  | { type: 'load'; doc: EditorDoc }
  | { type: 'undo' }
  | { type: 'redo' };

function reduce(state: History, action: Action): History {
  switch (action.type) {
    case 'edit': {
      const present = action.change(state.present);
      if (present === state.present) return state;
      const sameStep = action.key !== null && action.key === state.key;
      return {
        past: sameStep ? state.past : [...state.past, state.present].slice(-HISTORY_LIMIT),
        present,
        future: [],
        key: action.key,
      };
    }
    case 'load':
      return { past: [], present: action.doc, future: [], key: null };
    case 'undo': {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;
      return {
        past: state.past.slice(0, -1),
        present: previous,
        future: [state.present, ...state.future],
        key: null,
      };
    }
    case 'redo': {
      const [next, ...rest] = state.future;
      if (!next) return state;
      return { past: [...state.past, state.present], present: next, future: rest, key: null };
    }
  }
}

function rescale(front: DesignElement[], from: FormatId, to: FormatId): DesignElement[] {
  if (from === to) return front;
  const a = envelopeSize(from);
  const b = envelopeSize(to);
  const factor = Math.min(b.width / a.width, b.height / a.height);
  return front.map((el) => {
    const moved = {
      x: b.width / 2 + (el.x - a.width / 2) * factor,
      y: b.height / 2 + (el.y - a.height / 2) * factor,
    };
    return el.kind === 'image'
      ? { ...el, ...moved, width: el.width * factor, height: el.height * factor }
      : { ...el, ...moved, size: Math.max(6, Math.round(el.size * factor * 2) / 2) };
  });
}

function withSide(doc: EditorDoc, side: DesignSide, elements: DesignElement[]): EditorDoc {
  return side === 'front'
    ? { ...doc, front: elements, base: { format: doc.format, front: elements } }
    : { ...doc, flap: elements };
}

export function useEditor() {
  const [state, dispatch] = useReducer(reduce, null, () => ({
    past: [],
    present: emptyDoc(),
    future: [],
    key: null,
  }));

  const edit = useCallback(
    (change: (doc: EditorDoc) => EditorDoc, key: string | null = null) =>
      dispatch({ type: 'edit', change, key }),
    []
  );

  const actions = useMemo(
    () => ({
      load: (doc: EditorDoc) => dispatch({ type: 'load', doc }),
      undo: () => dispatch({ type: 'undo' }),
      redo: () => dispatch({ type: 'redo' }),

      /** Podmienia cały projekt, ale „Cofnij” przywraca poprzedni. */
      replace: (doc: EditorDoc) => edit(() => doc),

      setColor: (color: string) => edit((doc) => ({ ...doc, color }), 'kolor'),

      setFormat: (format: FormatId, color: string) =>
        edit((doc) => {
          if (doc.format === format) return doc;
          const from = printArea(doc.format, 'flap');
          const to = printArea(format, 'flap');
          return {
            ...doc,
            format,
            color,
            front: rescale(doc.base.front, doc.base.format, format),
            flap: doc.flap.map((el) => ({
              ...el,
              x: el.x - from.x + to.x,
              y: el.y - from.y + to.y,
            })),
          };
        }),

      add: (side: DesignSide, added: DesignElement[]) =>
        edit((doc) => withSide(doc, side, [...doc[side], ...added])),

      change: (
        side: DesignSide,
        id: string,
        patch: Partial<DesignElement>,
        key: string | null = null
      ) =>
        edit(
          (doc) =>
            withSide(
              doc,
              side,
              doc[side].map((el) => (el.id === id ? ({ ...el, ...patch } as DesignElement) : el))
            ),
          key
        ),

      remove: (side: DesignSide, id: string) =>
        edit((doc) => withSide(doc, side, doc[side].filter((el) => el.id !== id))),

      clear: (side: DesignSide) => edit((doc) => withSide(doc, side, [])),

      /** Zmienia kolejność: `1` bliżej wierzchu, `-1` głębiej. */
      reorder: (side: DesignSide, id: string, step: 1 | -1) =>
        edit((doc) => {
          const list = [...doc[side]];
          const from = list.findIndex((el) => el.id === id);
          const to = from + step;
          if (from < 0 || to < 0 || to >= list.length) return doc;
          [list[from], list[to]] = [list[to], list[from]];
          return withSide(doc, side, list);
        }),

      /** Usuwa puste teksty, które klient zostawił po drodze. */
      tidy: () =>
        edit((doc) => {
          const filled = (el: DesignElement) => el.kind === 'image' || el.text.trim() !== '';
          if (doc.front.every(filled) && doc.flap.every(filled)) return doc;
          const front = doc.front.filter(filled);
          return { ...doc, front, flap: doc.flap.filter(filled), base: { format: doc.format, front } };
        }),
    }),
    [edit]
  );

  return {
    doc: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    actions,
  };
}
