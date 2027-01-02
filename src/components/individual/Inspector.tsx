'use client';

import { useId, useState, type ReactNode, type RefObject } from 'react';

import { needsWhiteUnderprint, type FormatId } from '@/lib/catalog';
import { printArea } from '@/lib/individual/geometry';
import { blendsIntoPaper, hexToRgb, paperHex, printedColor } from '@/lib/individual/paper';
import type { DesignElement, DesignImage, DesignSide, DesignText } from '@/lib/types';

import { DESIGN_FONTS, designFont } from './fonts';
import { imageDpi, imageIsSoft } from './render';
import { IMAGE_WIDTH, normalizeAngle, scaled, TEXT_SIZE, type ChangeElement } from './Stage';

const COLORS = [
  { hex: '#ffffff', name: 'Biały' },
  { hex: '#1f2430', name: 'Grafitowy' },
  { hex: '#000000', name: 'Czarny' },
  { hex: '#575e6e', name: 'Szary' },
  { hex: '#1c3859', name: 'Granatowy' },
  { hex: '#2f7a9c', name: 'Morski' },
  { hex: '#2f5d45', name: 'Butelkowa zieleń' },
  { hex: '#8a6a2f', name: 'Stare złoto' },
  { hex: '#c9983a', name: 'Złoty' },
  { hex: '#b3344d', name: 'Malinowy' },
  { hex: '#7a1f2e', name: 'Bordowy' },
  { hex: '#d98a8f', name: 'Pudrowy róż' },
];

/** Barwa po wydruku na wybranym papierze, zapisana dla CSS. */
export function printedCss(hex: string, colorId: string): string {
  const rgb = printedColor(hexToRgb(hex), hexToRgb(paperHex(colorId)), needsWhiteUnderprint(colorId));
  return `rgb(${rgb.map(Math.round).join(' ')})`;
}

interface Props {
  element: DesignElement;
  format: FormatId;
  side: DesignSide;
  colorId: string;
  /** Miejsce w kolejności warstw i ich liczba */
  position: { index: number; count: number };
  textRef: RefObject<HTMLTextAreaElement | null>;
  onChange: ChangeElement;
  onRemove: () => void;
  onDuplicate: () => void;
  onReorder: (step: 1 | -1) => void;
  onReplaceImage: () => void;
  onClose: () => void;
}

export function Inspector(props: Props) {
  const { element, onChange, onRemove, onDuplicate, onReorder, position, onClose } = props;
  const change = (patch: Partial<DesignElement>, key: string | null = null) =>
    onChange(element.id, patch, key && `${key}-${element.id}`);

  return (
    <section className="ind-inspector" aria-label="Ustawienia zaznaczonego elementu">
      <header className="ind-inspector-head">
        <h2>{element.kind === 'text' ? 'Tekst' : 'Zdjęcie lub grafika'}</h2>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
          Gotowe
        </button>
      </header>

      {element.kind === 'text' ? (
        <TextFields {...props} element={element} change={change} />
      ) : (
        <ImageFields {...props} element={element} change={change} />
      )}

      <Slider
        label="Obrót"
        value={element.rotation}
        min={-180}
        max={180}
        step={1}
        unit="°"
        onChange={(rotation) => change({ rotation: normalizeAngle(rotation) }, 'obrot')}
        onReset={element.rotation !== 0 ? () => change({ rotation: 0 }) : undefined}
      />

      <PositionButtons {...props} change={change} />

      <div className="ind-actions">
        {position.count > 1 && (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={position.index === position.count - 1}
              onClick={() => onReorder(1)}
            >
              Na wierzch
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={position.index === 0}
              onClick={() => onReorder(-1)}
            >
              Pod spód
            </button>
          </>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDuplicate}>
          Powiel
        </button>
        <button type="button" className="btn btn-ghost btn-sm ind-danger" onClick={onRemove}>
          Usuń
        </button>
      </div>
    </section>
  );
}

type Change = (patch: Partial<DesignElement>, key?: string | null) => void;

function TextFields({
  element,
  colorId,
  textRef,
  change,
}: Props & { element: DesignText; change: Change }) {
  const [fontsOpen, setFontsOpen] = useState(false);
  const fontsId = useId();
  const font = designFont(element.font);

  return (
    <>
      <label className="field">
        <span className="field-label">Treść</span>
        <textarea
          ref={textRef}
          className="textarea ind-text"
          rows={2}
          maxLength={400}
          value={element.text}
          placeholder="Wpisz tekst"
          onChange={(event) => change({ text: event.target.value }, 'tresc')}
        />
      </label>

      <div className="field">
        <span className="field-label">Czcionka</span>
        <button
          type="button"
          className="ind-font-current"
          aria-expanded={fontsOpen}
          aria-controls={fontsId}
          onClick={() => setFontsOpen((open) => !open)}
        >
          <span style={{ fontFamily: font.family }}>{font.label}</span>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        {fontsOpen && (
          <div className="ind-fonts" id={fontsId} role="group" aria-label="Lista czcionek">
            {(['Ozdobne', 'Klasyczne', 'Nowoczesne'] as const).map((group) => (
              <div key={group}>
                <span className="ind-fonts-group">{group}</span>
                {DESIGN_FONTS.filter((option) => option.group === group).map((option) => (
                  <button
                    type="button"
                    key={option.id}
                    aria-pressed={option.id === element.font}
                    style={{ fontFamily: option.family }}
                    onClick={() => {
                      change({ font: option.id });
                      setFontsOpen(false);
                    }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      <Slider
        label="Wielkość"
        value={element.size}
        min={TEXT_SIZE.min}
        max={TEXT_SIZE.max}
        step={1}
        unit="pt"
        onChange={(size) => change({ size }, 'wielkosc')}
      />

      <div className="ind-row">
        <div className="ind-toggles" role="group" aria-label="Styl tekstu">
          <IconToggle
            label="Pogrubienie"
            pressed={element.bold && font.bold}
            disabled={!font.bold}
            hint={font.bold ? undefined : `${font.label} nie ma pogrubienia`}
            onClick={() => change({ bold: !element.bold })}
          >
            <strong>B</strong>
          </IconToggle>
          <IconToggle
            label="Kursywa"
            pressed={element.italic && font.italic}
            disabled={!font.italic}
            hint={font.italic ? undefined : `${font.label} nie ma kursywy`}
            onClick={() => change({ italic: !element.italic })}
          >
            <em style={{ fontFamily: 'Georgia, serif' }}>I</em>
          </IconToggle>
        </div>
        <div className="ind-toggles" role="group" aria-label="Wyrównanie wierszy">
          {(
            [
              ['left', 'Do lewej', 'M4 6h16M4 12h10M4 18h13'],
              ['center', 'Do środka', 'M4 6h16M7 12h10M5.5 18h13'],
              ['right', 'Do prawej', 'M4 6h16M10 12h10M7 18h13'],
            ] as const
          ).map(([align, label, path]) => (
            <IconToggle
              key={align}
              label={label}
              pressed={element.align === align}
              onClick={() => change({ align })}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d={path} />
              </svg>
            </IconToggle>
          ))}
        </div>
      </div>

      <ColorField value={element.color} colorId={colorId} change={change} />
    </>
  );
}

function ColorField({
  value,
  colorId,
  change,
}: {
  value: string;
  colorId: string;
  change: Change;
}) {
  const custom = !COLORS.some((color) => color.hex === value);
  return (
    <div className="field">
      <span className="field-label">Kolor</span>
      <div className="ind-colors" role="group" aria-label="Kolor tekstu">
        {COLORS.map((color) => (
          <button
            type="button"
            key={color.hex}
            className="ind-color"
            aria-pressed={color.hex === value}
            aria-label={color.name}
            title={color.name}
            style={{ background: color.hex }}
            onClick={() => change({ color: color.hex })}
          />
        ))}
        <label className="ind-color ind-color-custom" data-active={custom} title="Własny kolor">
          <span className="sr-only">Własny kolor</span>
          <input
            type="color"
            value={value}
            onChange={(event) => change({ color: event.target.value }, 'kolor')}
          />
        </label>
      </div>
      {needsWhiteUnderprint(colorId) && (
        <p className="ind-tone">
          <span style={{ background: value }} aria-hidden="true" />
          na ekranie
          <span style={{ background: printedCss(value, colorId) }} aria-hidden="true" />
          na tej kopercie
        </p>
      )}
      {blendsIntoPaper(value, colorId) && (
        <p className="field-error">Ten kolor będzie słabo widoczny na wybranej kopercie.</p>
      )}
    </div>
  );
}

function ImageFields({
  element,
  format,
  side,
  onReplaceImage,
  change,
}: Props & { element: DesignImage; change: Change }) {
  const dpi = imageDpi(element);
  const soft = imageIsSoft(element);
  const area = printArea(format, side);
  const fit = (cover: boolean) => {
    const ratio = [area.width / element.width, area.height / element.height];
    const factor = cover ? Math.max(...ratio) : Math.min(...ratio);
    change({
      ...scaled(element, factor),
      x: area.x + area.width / 2,
      y: area.y + area.height / 2,
      rotation: 0,
    });
  };

  return (
    <>
      <p className="ind-file">
        <span>{element.name}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onReplaceImage}>
          Podmień
        </button>
      </p>
      <Slider
        label="Szerokość"
        value={Math.round(element.width)}
        min={IMAGE_WIDTH.min}
        max={Math.max(240, Math.ceil(element.width))}
        step={1}
        unit="mm"
        onChange={(width) => change(scaled(element, width / element.width), 'szerokosc')}
      />
      <div className="ind-actions">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => fit(false)}>
          Zmieść w całości
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => fit(true)}>
          Wypełnij pole
        </button>
      </div>
      <p className="ind-quality" data-soft={soft}>
        {soft
          ? `Zdjęcie jest za małe na ten rozmiar (${dpi} dpi) i wyjdzie nieostre. Pomoże zmniejszenie albo większy plik.`
          : `Jakość druku: ${dpi >= 220 ? 'bardzo dobra' : 'dobra'} (${dpi} dpi).`}
      </p>
    </>
  );
}

function PositionButtons({ element, format, side, change }: Props & { change: Change }) {
  const area = printArea(format, side);
  return (
    <div className="field">
      <span className="field-label">Położenie</span>
      <div className="ind-actions">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => change({ x: area.x + area.width / 2 })}
        >
          Wyśrodkuj w poziomie
        </button>
        {side === 'front' && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => change({ y: area.y + area.height / 2 })}
          >
            Wyśrodkuj w pionie
          </button>
        )}
      </div>
      <span className="field-hint">
        Od lewej {Math.round(element.x)} mm, od góry {Math.round(element.y)} mm (środek elementu)
      </span>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  onReset,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
  onReset?: () => void;
}) {
  const id = useId();
  /* Pole liczbowe trzyma własny tekst w trakcie pisania: „1” w drodze do „12”
     nie może zostać poprawione na minimum. */
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = Number((draft ?? '').replace(',', '.'));
    if (draft?.trim() && Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)));
    setDraft(null);
  };
  return (
    <div className="ind-slider">
      <div className="ind-slider-head">
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
        {onReset && (
          <button type="button" className="ind-link" onClick={onReset}>
            Wyzeruj
          </button>
        )}
        <span className="ind-slider-number">
          <input
            inputMode="decimal"
            aria-label={`${label} (${unit})`}
            value={draft ?? String(value)}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => event.key === 'Enter' && commit()}
          />
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

function IconToggle({
  label,
  pressed,
  disabled,
  hint,
  onClick,
  children,
}: {
  label: string;
  pressed: boolean;
  disabled?: boolean;
  hint?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="ind-toggle"
      aria-label={label}
      aria-pressed={pressed}
      title={hint ?? label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
