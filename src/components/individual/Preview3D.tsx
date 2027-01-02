'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { COLOR_MAP } from '@/lib/catalog';
import type { DesignSide } from '@/lib/types';

import { cachedImage } from './image-store';
import { acceptedImage, type DesignContent } from './render';
import { EnvelopeScene, type Look } from './scene';

interface Props {
  design: DesignContent;
  look: Look;
  side: DesignSide;
  zoomed: boolean;
  /** Rośnie, gdy doczyta się czcionka albo zdjęcie */
  revision: number;
  onSideChange: (side: DesignSide) => void;
}

/** Podgląd 3D koperty. Bez WebGL pokazuje ten sam projekt jako obraz na płasko. */
export default function Preview3D({ design, look, side, zoomed, revision, onSideChange }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scene = useRef<EnvelopeScene | null>(null);
  const seenSide = useRef<DesignSide>('front');
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const report = useRef(onSideChange);
  report.current = onSideChange;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    const node = canvasRef.current;
    if (!wrap || !node) return;
    let current: EnvelopeScene;
    try {
      current = new EnvelopeScene(node, {
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onSide: (next) => {
          seenSide.current = next;
          report.current(next);
        },
      });
    } catch {
      setFailed(true);
      return;
    }
    scene.current = current;
    const lost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
    };
    node.addEventListener('webglcontextlost', lost);
    const observer = new ResizeObserver(() => current.resize(wrap.clientWidth, wrap.clientHeight));
    observer.observe(wrap);
    current.resize(wrap.clientWidth, wrap.clientHeight);
    return () => {
      node.removeEventListener('webglcontextlost', lost);
      observer.disconnect();
      current.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.update(design, look);
  }, [design, look, revision]);

  /* Obrót palcem też zmienia stronę. Wtedy koperta już jest obrócona i nie
     wolno jej odciągać z powrotem do pozycji spoczynkowej. */
  useEffect(() => {
    if (side !== seenSide.current) scene.current?.turnTo(side);
  }, [side]);

  useEffect(() => {
    scene.current?.setZoom(zoomed ? 1.75 : 1);
  }, [zoomed]);

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    wrapRef.current?.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent) => {
    const last = pointer.current;
    if (!last || last.id !== event.pointerId) return;
    scene.current?.rotateBy(
      (event.clientX - last.x) * 0.009,
      event.pointerType === 'mouse' ? (event.clientY - last.y) * 0.004 : 0
    );
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onPointerEnd = () => {
    pointer.current = null;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const turn: Record<string, [number, number]> = {
      ArrowLeft: [-0.25, 0],
      ArrowRight: [0.25, 0],
      ArrowUp: [0, 0.1],
      ArrowDown: [0, -0.1],
    };
    const step = turn[event.key];
    if (!step) return;
    event.preventDefault();
    scene.current?.rotateBy(...step);
  };

  const label = `Koperta ${design.format}, ${COLOR_MAP[design.colorId]?.name ?? design.colorId}. Strzałki obracają kopertę.`;

  if (failed) return <FlatFallback design={design} revision={revision} />;

  return (
    <div
      ref={wrapRef}
      className="ind-scene"
      role="application"
      aria-label={label}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
    >
      <canvas ref={canvasRef} />
    </div>
  );
}

function FlatFallback({ design, revision }: { design: DesignContent; revision: number }) {
  const source = useMemo(
    () => acceptedImage(design, cachedImage).toDataURL('image/jpeg', 0.9),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [design, revision]
  );
  return (
    <div className="ind-scene ind-scene-flat">
      <img src={source} alt="Projekt koperty w kolorach po wydruku" />
      <p className="small">
        Ta przeglądarka nie pokazuje grafiki 3D, więc projekt widać na płasko. Kolory są takie, jak
        po wydruku.
      </p>
    </div>
  );
}
