'use client';

import {
  AVAILABLE_FORMATS,
  COLOR_MAP,
  colorsInFormat,
  FORMAT_MAP,
  isColorOutOfStock,
  needsWhiteUnderprint,
  OUT_OF_STOCK_LABEL,
  type FormatId,
} from '@/lib/catalog';
import { envelopeSize } from '@/lib/individual/geometry';
import { paperHex } from '@/lib/individual/paper';

/** Format i kolor koperty — dostępne w obu trybach. */
export function EnvelopeOptions({
  format,
  color,
  onFormat,
  onColor,
}: {
  format: FormatId;
  color: string;
  onFormat: (format: FormatId) => void;
  onColor: (color: string) => void;
}) {
  const palette = colorsInFormat(format);
  const groups = [
    {
      title: 'Kolory druku najbliższe projektowi',
      colors: palette.filter((option) => !needsWhiteUnderprint(option.id)),
    },
    {
      title: 'Nadruk na białym poddruku, jaśniejszy',
      colors: palette.filter((option) => needsWhiteUnderprint(option.id)),
    },
  ];

  return (
    <>
      <section className="ind-group" aria-labelledby="ind-format">
        <h2 id="ind-format">Format</h2>
        <div className="ind-formats" role="group" aria-labelledby="ind-format">
          {AVAILABLE_FORMATS.map((option) => {
            const size = envelopeSize(option.id);
            return (
              <button
                type="button"
                key={option.id}
                className="ind-format"
                aria-pressed={option.id === format}
                onClick={() => onFormat(option.id)}
              >
                {/* Wspólna skala: DL jest naprawdę o tyle dłuższa od C6 i K4 */}
                <span className="ind-format-shape" aria-hidden="true">
                  <span style={{ width: size.width * 0.27, height: size.height * 0.27 }} />
                </span>
                <strong>{option.id}</strong>
                <small>{FORMAT_MAP[option.id].dimensions}</small>
              </button>
            );
          })}
        </div>
      </section>

      <section className="ind-group" aria-labelledby="ind-kolor">
        <h2 id="ind-kolor">
          Kolor koperty <span>{COLOR_MAP[color]?.name}</span>
        </h2>
        {groups.map((group) => (
          <div key={group.title}>
            <p className="ind-palette-title">{group.title}</p>
            <div className="ind-palette" role="group" aria-label={group.title}>
              {group.colors.map((option) => {
                const missing = isColorOutOfStock(option.id, format);
                return (
                  <button
                    type="button"
                    key={option.id}
                    className="ind-paper"
                    data-finish={option.finish}
                    aria-pressed={option.id === color}
                    aria-label={missing ? `${option.name}. ${OUT_OF_STOCK_LABEL}` : option.name}
                    title={missing ? `${option.name}. ${OUT_OF_STOCK_LABEL}` : option.name}
                    disabled={missing}
                    style={{ backgroundColor: paperHex(option.id) }}
                    onClick={() => onColor(option.id)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </section>
    </>
  );
}
