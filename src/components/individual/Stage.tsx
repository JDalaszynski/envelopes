'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import { COLOR_MAP } from '@/lib/catalog';
import { editorView, envelopeSize, printArea, printOutline } from '@/lib/individual/geometry';
import { paperHex } from '@/lib/individual/paper';
import type { DesignElement, DesignSide } from '@/lib/types';

import { drawElements, drawEnvelope, elementCorners, elementSize } from './render';
import { plainImage, printedElements, printedImage } from './stage-ink';
import type { EditorDoc } from './use-editor';

/**
 * Koperta na płasko. Płótno rysuje dokładnie to, co pójdzie do druku, a nad nim
 * leżą przezroczyste elementy HTML, które łapią mysz, dotyk i klawiaturę.
 */

const PAD = 30;
/** Odległość w pikselach, z której element przyciąga się do osi i krawędzi */
const SNAP_PX = 7;
const SNAP_DEG = 4;
export const TEXT_SIZE = { min: 6, max: 160 };
export const IMAGE_WIDTH = { min: 4, max: 400 };

export type ChangeElement = (id: string, patch: Partial<DesignElement>, key?: string | null) => void;

interface Props {
  doc: EditorDoc;
  side: DesignSide;
  selectedId: string | null;
  /** Rośnie, gdy doczyta się czcionka albo zdjęcie */
  revision: number;
  onSelect: (id: string | null) => void;
  onChange: ChangeElement;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
  onEditText: () => void;
  children?: ReactNode;
}

interface Point {
  x: number;
  y: number;
}

type Gesture =
  | { kind: 'move'; id: string; key: string; from: Point; start: DesignElement; moved: boolean }
  | { kind: 'scale'; id: string; key: string; distance: number; start: DesignElement }
  | { kind: 'rotate'; id: string; key: string; angle: number; start: DesignElement }
  | { kind: 'pinch'; id: string; key: string; distance: number; angle: number; start: DesignElement };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number, step = 100) => Math.round(value * step) / step;
const degrees = (from: Point, to: Point) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;

export function normalizeAngle(value: number): number {
  const angle = ((((value + 180) % 360) + 360) % 360) - 180;
  return round(angle === -180 ? 180 : angle, 10);
}

function snapAngle(value: number): number {
  const nearest = Math.round(value / 45) * 45;
  return normalizeAngle(Math.abs(value - nearest) < SNAP_DEG ? nearest : value);
}

/** Zmiana rozmiaru z zachowaniem proporcji. */
export function scaled(el: DesignElement, factor: number): Partial<DesignElement> {
  if (el.kind === 'text') {
    return { size: clamp(round(el.size * factor, 2), TEXT_SIZE.min, TEXT_SIZE.max) };
  }
  const width = clamp(el.width * factor, IMAGE_WIDTH.min, IMAGE_WIDTH.max);
  return { width: round(width), height: round((width * el.height) / el.width) };
}

export function elementLabel(el: DesignElement): string {
  if (el.kind === 'image') return `Zdjęcie: ${el.name}`;
  return el.text.trim() ? `Tekst: ${el.text.trim().replace(/\s+/g, ' ')}` : 'Pusty tekst';
}

let gestureCount = 0;

export function Stage({
  doc,
  side,
  selectedId,
  revision,
  onSelect,
  onChange,
  onRemove,
  onDuplicate,
  onEditText,
  children,
}: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const [width, setWidth] = useState(0);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [busy, setBusy] = useState(false);

  const elements = doc[side];
  const selected = elements.find((el) => el.id === selectedId) ?? null;

  useLayoutEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => setWidth(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const view = useMemo(() => editorView(doc.format, side), [doc.format, side]);
  const area = useMemo(() => printArea(doc.format, side), [doc.format, side]);
  /* Wysokość dopasowana do koperty, żeby długa DL nie miała nad sobą pustego pola */
  const box = useMemo(() => {
    const ideal = ((width - 2 * PAD) * view.height) / view.width + 2 * PAD + 24;
    return { width, height: Math.round(clamp(ideal, 230, 480)) };
  }, [width, view]);
  const scale =
    box.width > 0
      ? Math.min((box.width - 2 * PAD) / view.width, (box.height - 2 * PAD) / view.height)
      : 0;
  const offset = {
    x: (box.width - view.width * scale) / 2 - view.x * scale,
    y: (box.height - view.height * scale) / 2 - view.y * scale,
  };
  const toPx = (point: Point) => ({
    left: offset.x + point.x * scale,
    top: offset.y + point.y * scale,
  });
  const dark = Boolean(COLOR_MAP[doc.color]?.dark);

  /* ── Rysowanie ── */
  useLayoutEffect(() => {
    const node = canvasRef.current;
    if (!node || scale <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const [pxWidth, pxHeight] = [Math.round(box.width * dpr), Math.round(box.height * dpr)];
    if (node.width !== pxWidth || node.height !== pxHeight) {
      node.width = pxWidth;
      node.height = pxHeight;
    }
    const ctx = node.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pxWidth, pxHeight);
    const unit = scale * dpr;
    ctx.setTransform(unit, 0, 0, unit, offset.x * dpr, offset.y * dpr);

    const size = envelopeSize(doc.format);
    ctx.save();
    ctx.shadowColor = 'rgba(31,36,48,.22)';
    ctx.shadowBlur = 18 * dpr;
    ctx.shadowOffsetY = 6 * dpr;
    ctx.fillStyle = paperHex(doc.color);
    ctx.fillRect(0.4, 0.4, size.width - 0.8, size.height - 0.8);
    ctx.restore();
    drawEnvelope(ctx, { format: doc.format, side, colorId: doc.color });

    const outline = printOutline(doc.format, side);
    const trace = () => {
      ctx.beginPath();
      outline.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
    };

    /* Margines bez farby: delikatne kreskowanie, żeby było widać, że to strefa,
       a nie ozdobna ramka na kopercie. */
    if (side === 'front') {
      ctx.save();
      trace();
      ctx.rect(size.width, 0, -size.width, size.height);
      ctx.clip('evenodd');
      ctx.strokeStyle = dark ? 'rgba(255,255,255,.13)' : 'rgba(31,36,48,.09)';
      ctx.lineWidth = 0.9 / scale;
      ctx.beginPath();
      const step = 7 / scale;
      for (let x = -size.height; x < size.width; x += step) {
        ctx.moveTo(x, size.height);
        ctx.lineTo(x + size.height, 0);
      }
      ctx.stroke();
      ctx.restore();
    }

    /* Część wystająca poza pole zostaje widoczna jak cień, więc klient widzi,
       co zostanie ucięte. */
    ctx.save();
    ctx.globalAlpha = 0.2;
    drawElements(ctx, elements, plainImage);
    ctx.restore();
    if (elements.length > 0) {
      ctx.save();
      trace();
      ctx.clip();
      /* Pod nadrukiem kładziemy czysty papier: przygaszona kopia nie może
         przyciemniać półprzezroczystych krawędzi. */
      drawEnvelope(ctx, { format: doc.format, side, colorId: doc.color });
      drawElements(ctx, printedElements(elements, doc.color), printedImage(doc.color));
      ctx.restore();
    }

    ctx.save();
    trace();
    ctx.setLineDash([5 / scale, 4 / scale]);
    ctx.lineWidth = 1.2 / scale;
    ctx.strokeStyle = dark ? 'rgba(255,255,255,.55)' : 'rgba(42,78,126,.5)';
    ctx.stroke();
    ctx.restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, side, box, scale, revision, area, dark, elements]);

  /* ── Wskaźnik ── */
  const toMm = useCallback(
    (event: { clientX: number; clientY: number }): Point => {
      const rect = stageRef.current!.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left - offset.x) / scale,
        y: (event.clientY - rect.top - offset.y) / scale,
      };
    },
    [offset.x, offset.y, scale]
  );

  const begin = (event: PointerEvent, next: Gesture) => {
    gesture.current = next;
    setBusy(true);
    try {
      stageRef.current?.setPointerCapture(event.pointerId);
    } catch {
      /* wskaźnik zdążył zniknąć */
    }
  };

  const nextKey = (kind: string) => {
    gestureCount += 1;
    return `${kind}-${gestureCount}`;
  };

  const startMove = (event: PointerEvent, el: DesignElement) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const point = toMm(event);
    pointers.current.set(event.pointerId, point);
    onSelect(el.id);
    begin(event, { kind: 'move', id: el.id, key: nextKey('move'), from: point, start: el, moved: false });
  };

  const startHandle = (event: PointerEvent, kind: 'scale' | 'rotate') => {
    if (!selected || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const point = toMm(event);
    pointers.current.set(event.pointerId, point);
    begin(
      event,
      kind === 'scale'
        ? {
            kind,
            id: selected.id,
            key: nextKey(kind),
            distance: Math.max(1, Math.hypot(point.x - selected.x, point.y - selected.y)),
            start: selected,
          }
        : { kind, id: selected.id, key: nextKey(kind), angle: degrees(selected, point), start: selected }
    );
  };

  const onStagePointerDown = (event: PointerEvent) => {
    const point = toMm(event);
    pointers.current.set(event.pointerId, point);
    /* Drugi palec na kopercie: rozmiar i obrót gestem, jak na zdjęciu w telefonie */
    if (pointers.current.size === 2 && selected) {
      const [a, b] = [...pointers.current.values()];
      begin(event, {
        kind: 'pinch',
        id: selected.id,
        key: nextKey('pinch'),
        distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        angle: degrees(a, b),
        start: selected,
      });
      return;
    }
    if (pointers.current.size === 1) onSelect(null);
  };

  function moveElement(current: Extract<Gesture, { kind: 'move' }>, point: Point, free: boolean) {
    let x = current.start.x + point.x - current.from.x;
    let y = current.start.y + point.y - current.from.y;
    const found: { x?: number; y?: number } = {};
    if (!free) {
      const corners = elementCorners(current.start);
      const halfX = Math.max(...corners.map(([cx]) => cx)) - current.start.x;
      const halfY = Math.max(...corners.map(([, cy]) => cy)) - current.start.y;
      const near = SNAP_PX / scale;
      const others = elements.filter((el) => el.id !== current.id);
      const pick = (value: number, targets: { at: number; line: number }[]) =>
        targets
          .map((target) => ({ ...target, gap: Math.abs(target.at - value) }))
          .filter((target) => target.gap < near)
          .sort((a, b) => a.gap - b.gap)[0];
      const hitX = pick(x, [
        { at: area.x + area.width / 2, line: area.x + area.width / 2 },
        ...others.map((el) => ({ at: el.x, line: el.x })),
        { at: area.x + halfX, line: area.x },
        { at: area.x + area.width - halfX, line: area.x + area.width },
      ]);
      const hitY = pick(y, [
        ...(side === 'front' ? [{ at: area.y + area.height / 2, line: area.y + area.height / 2 }] : []),
        ...others.map((el) => ({ at: el.y, line: el.y })),
        { at: area.y + halfY, line: area.y },
        ...(side === 'front'
          ? [{ at: area.y + area.height - halfY, line: area.y + area.height }]
          : []),
      ]);
      if (hitX) {
        x = hitX.at;
        found.x = hitX.line;
      }
      if (hitY) {
        y = hitY.at;
        found.y = hitY.line;
      }
    }
    setGuides(found);
    /* Środek zostaje w polu nadruku, więc elementu nie da się zgubić za kopertą */
    onChange(
      current.id,
      {
        x: round(clamp(x, area.x, area.x + area.width)),
        y: round(clamp(y, area.y, area.y + area.height)),
      },
      current.key
    );
  }

  const onPointerMove = (event: PointerEvent) => {
    const current = gesture.current;
    if (!current || !pointers.current.has(event.pointerId)) return;
    const point = toMm(event);
    pointers.current.set(event.pointerId, point);

    if (current.kind === 'move') {
      if (!current.moved) {
        /* Próg odróżnia przesunięcie od stuknięcia lekko drżącym palcem */
        const distance = Math.hypot(point.x - current.from.x, point.y - current.from.y) * scale;
        if (distance < 3) return;
        current.moved = true;
      }
      moveElement(current, point, event.altKey);
    } else if (current.kind === 'scale') {
      const distance = Math.hypot(point.x - current.start.x, point.y - current.start.y);
      onChange(current.id, scaled(current.start, distance / current.distance), current.key);
    } else if (current.kind === 'rotate') {
      const angle = current.start.rotation + degrees(current.start, point) - current.angle;
      onChange(
        current.id,
        { rotation: event.altKey ? normalizeAngle(angle) : snapAngle(normalizeAngle(angle)) },
        current.key
      );
    } else if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const factor = Math.hypot(b.x - a.x, b.y - a.y) / current.distance;
      const turn = degrees(a, b) - current.angle;
      onChange(
        current.id,
        {
          ...scaled(current.start, factor),
          rotation: snapAngle(normalizeAngle(current.start.rotation + turn)),
        },
        current.key
      );
    }
  };

  const onPointerEnd = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size > 0 && gesture.current?.kind !== 'pinch') return;
    gesture.current = null;
    setBusy(false);
    setGuides({});
  };

  /* ── Klawiatura ── */
  const onItemKey = (event: KeyboardEvent, el: DesignElement) => {
    const step = event.shiftKey ? 5 : 1;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      onSelect(el.id);
      onChange(
        el.id,
        {
          x: round(clamp(el.x + move[0], area.x, area.x + area.width)),
          y: round(clamp(el.y + move[1], area.y, area.y + area.height)),
        },
        `klawisze-${el.id}`
      );
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      onRemove(el.id);
      stageRef.current?.focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(el.id);
      if (el.kind === 'text') onEditText();
    } else if (event.key === 'Escape') {
      onSelect(null);
    }
  };

  /* Upuszczenie wskaźnika poza oknem nie wysyła `pointerup` do sceny */
  useEffect(() => {
    const reset = () => {
      pointers.current.clear();
      gesture.current = null;
      setBusy(false);
      setGuides({});
    };
    window.addEventListener('blur', reset);
    return () => window.removeEventListener('blur', reset);
  }, []);

  const frame = selected && scale > 0 ? { ...elementSize(selected), ...toPx(selected) } : null;
  const bounds = selected && scale > 0 ? elementCorners(selected).map(([x, y]) => toPx({ x, y })) : null;
  const toolbar = bounds
    ? {
        left: clamp(
          (Math.min(...bounds.map((p) => p.left)) + Math.max(...bounds.map((p) => p.left))) / 2,
          78,
          Math.max(78, box.width - 78)
        ),
        top: clamp(Math.min(...bounds.map((p) => p.top)) - 12, 46, box.height - 8),
      }
    : null;

  return (
    <div
      ref={stageRef}
      className="ind-stage"
      style={{ height: box.height || undefined }}
      tabIndex={-1}
      onPointerDown={onStagePointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      <canvas
        ref={canvasRef}
        className="ind-stage-canvas"
        role="img"
        aria-label={`Projekt: ${side === 'front' ? 'przód koperty' : 'zamknięcie koperty'} ${doc.format}, kolor ${COLOR_MAP[doc.color]?.name ?? doc.color}`}
      />

      {scale > 0 &&
        elements.map((el) => {
          const size = elementSize(el);
          const width = Math.max(26, size.width * scale);
          const height = Math.max(26, size.height * scale);
          return (
            <div
              key={el.id}
              role="button"
              tabIndex={0}
              className="ind-item"
              data-selected={el.id === selectedId}
              aria-pressed={el.id === selectedId}
              aria-label={`${elementLabel(el)}. Strzałki przesuwają, Delete usuwa.`}
              style={{ ...toPx(el), width, height, transform: `translate(-50%, -50%) rotate(${el.rotation}deg)` }}
              onPointerDown={(event) => {
                if (pointers.current.size === 0) startMove(event, el);
              }}
              onDoubleClick={() => el.kind === 'text' && onEditText()}
              onKeyDown={(event) => onItemKey(event, el)}
            />
          );
        })}

      {guides.x !== undefined && (
        <span className="ind-guide" data-axis="x" style={{ left: offset.x + guides.x * scale }} />
      )}
      {guides.y !== undefined && (
        <span className="ind-guide" data-axis="y" style={{ top: offset.y + guides.y * scale }} />
      )}

      {frame && selected && (
        <div
          className="ind-frame"
          style={{
            left: frame.left,
            top: frame.top,
            width: Math.max(26, frame.width * scale),
            height: Math.max(26, frame.height * scale),
            transform: `translate(-50%, -50%) rotate(${selected.rotation}deg)`,
          }}
        >
          {(['nw', 'ne', 'se', 'sw'] as const).map((corner) => (
            <span
              key={corner}
              className="ind-handle"
              data-corner={corner}
              onPointerDown={(event) => startHandle(event, 'scale')}
            />
          ))}
          <span
            className="ind-handle ind-handle-rotate"
            title="Obróć"
            onPointerDown={(event) => startHandle(event, 'rotate')}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 11a8 8 0 1 0-2.3 6.6M20 4v7h-7" />
            </svg>
          </span>
        </div>
      )}

      {toolbar && selected && !busy && (
        <div
          className="ind-quick"
          style={toolbar}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {selected.kind === 'text' && (
            <button type="button" onClick={onEditText}>
              Edytuj
            </button>
          )}
          <button type="button" onClick={() => onDuplicate(selected.id)}>
            Powiel
          </button>
          <button type="button" onClick={() => onRemove(selected.id)}>
            Usuń
          </button>
        </div>
      )}

      {children}
    </div>
  );
}
